import type { CloudSyncPayload, MediaItem, SyncConfig, TasteProfile } from '../types/media';
import { mergeMediaItems, normalizeTitleKey } from './importer';
import { DEFAULT_TASTE_PROFILE, getOrCreateDeviceId } from './storage';

export const SYNC_FILENAME = 'planazo-sync.json';
export const SYNC_GIST_DESCRIPTION = 'Planazo — Sincronización privada de bibliotecas';
export const GITHUB_TOKEN_CREATE_URL =
  'https://github.com/settings/tokens/new?description=Planazo+Sync&scopes=gist';

const PAIRING_PREFIX = 'PLANAZO-SYNC-';

interface GitHubGistFile {
  filename?: string;
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GitHubGistResponse {
  id: string;
  description?: string;
  updated_at?: string;
  files?: Record<string, GitHubGistFile>;
}

function githubHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export function encodePairingCode(config: Pick<SyncConfig, 'token' | 'gistId' | 'username'>): string {
  const raw = JSON.stringify({
    t: config.token.trim(),
    g: config.gistId.trim(),
    u: config.username || '',
  });
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${PAIRING_PREFIX}${b64}`;
}

export function decodePairingCode(code: string): { token: string; gistId: string; username?: string } {
  const cleaned = code.trim().replace(/\s+/g, '');
  const body = cleaned.startsWith(PAIRING_PREFIX) ? cleaned.slice(PAIRING_PREFIX.length) : cleaned;
  if (!body) {
    throw new Error('Pega el código de conexión completo copiado desde tu otro dispositivo.');
  }
  try {
    const padded = body.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((body.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      t?: string;
      g?: string;
      u?: string;
    };
    if (!parsed.t || !parsed.g) {
      throw new Error('Código incompleto.');
    }
    return {
      token: parsed.t.trim(),
      gistId: parsed.g.trim(),
      username: parsed.u?.trim() || undefined,
    };
  } catch {
    throw new Error('El código de conexión no es válido. Cópialo de nuevo completo desde el ordenador.');
  }
}

function itemTimestamp(item: MediaItem): number {
  const raw = item.updatedAt || item.dateCompleted || item.dateAdded || '';
  const ts = Date.parse(raw);
  return Number.isFinite(ts) ? ts : 0;
}

function pruneDeletedIds(deletedIds: Record<string, string>): Record<string, string> {
  const cutoff = Date.now() - 120 * 24 * 60 * 60 * 1000;
  const entries = Object.entries(deletedIds)
    .filter(([, iso]) => {
      const ts = Date.parse(iso);
      return Number.isFinite(ts) && ts >= cutoff;
    })
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
    .slice(0, 2000);
  return Object.fromEntries(entries);
}

/**
 * Fusiona los datos locales y remotos respetando la última modificación (LWW)
 * y los borrados (tombstones) para que un título borrado en un dispositivo no resucite en otro.
 * Si el dispositivo local es nuevo (solo tiene ejemplos intactos), adopta directamente la nube.
 */
export function mergeCloudPayloads(
  local: CloudSyncPayload,
  remote: CloudSyncPayload
): { merged: CloudSyncPayload; localChanged: boolean; remoteNeedsPush: boolean } {
  const localIsFreshSampleOnly =
    local.items.length > 0 &&
    local.items.every((it) => Boolean(it.isSample)) &&
    Object.keys(local.deletedIds || {}).length === 0;

  if (localIsFreshSampleOnly && (remote.items.length > 0 || Object.keys(remote.deletedIds || {}).length > 0)) {
    const cleanRemote: CloudSyncPayload = {
      app: 'Planazo',
      version: 2,
      updatedAt: remote.updatedAt || new Date().toISOString(),
      deviceId: remote.deviceId || local.deviceId,
      items: remote.items.map((it) => ({ ...it, isDiscovery: false })),
      tasteProfile: { ...DEFAULT_TASTE_PROFILE, ...remote.tasteProfile },
      deletedIds: pruneDeletedIds(remote.deletedIds || {}),
    };
    return { merged: cleanRemote, localChanged: true, remoteNeedsPush: false };
  }

  // 1. Unir tombstones conservando el timestamp más reciente de borrado
  const mergedDeleted: Record<string, string> = { ...(remote.deletedIds || {}) };
  for (const [id, iso] of Object.entries(local.deletedIds || {})) {
    if (!mergedDeleted[id] || Date.parse(iso) > Date.parse(mergedDeleted[id])) {
      mergedDeleted[id] = iso;
    }
  }
  const prunedDeleted = pruneDeletedIds(mergedDeleted);

  // 2. Unir elementos por id usando última modificación y respetando borrados
  const byId = new Map<string, MediaItem>();
  const addCandidate = (candidate: MediaItem) => {
    const clean: MediaItem = { ...candidate, isDiscovery: false };
    const delIso = prunedDeleted[clean.id];
    if (delIso && Date.parse(delIso) >= itemTimestamp(clean)) {
      return;
    }
    const existing = byId.get(clean.id);
    if (!existing) {
      byId.set(clean.id, clean);
    } else {
      byId.set(clean.id, itemTimestamp(clean) >= itemTimestamp(existing) ? clean : existing);
    }
  };

  remote.items.forEach(addCandidate);
  local.items.forEach(addCandidate);

  // 3. Deduplicación de seguridad por tipo + título normalizado (p. ej. mismo título añadido offline en 2 dispositivos)
  const byTitleKey = new Map<string, MediaItem>();
  for (const item of byId.values()) {
    const key = `${item.type}::${normalizeTitleKey(item.title)}`;
    const prev = byTitleKey.get(key);
    if (!prev) {
      byTitleKey.set(key, item);
    } else {
      const newer = itemTimestamp(item) >= itemTimestamp(prev) ? item : prev;
      const older = newer === item ? prev : item;
      const combined = mergeMediaItems(newer, older);
      combined.status = newer.status;
      combined.updatedAt = newer.updatedAt || older.updatedAt;
      combined.isSample = Boolean(newer.isSample && older.isSample);
      byTitleKey.set(key, combined);
    }
  }

  const mergedItems = Array.from(byTitleKey.values()).sort(
    (a, b) => itemTimestamp(b) - itemTimestamp(a)
  );

  // 4. Perfil de gustos: gana el payload con marca temporal más reciente
  const localTs = Date.parse(local.updatedAt || '') || 0;
  const remoteTs = Date.parse(remote.updatedAt || '') || 0;
  const winningTaste: TasteProfile = {
    ...DEFAULT_TASTE_PROFILE,
    ...(localTs >= remoteTs ? local.tasteProfile : remote.tasteProfile),
  };

  const merged: CloudSyncPayload = {
    app: 'Planazo',
    version: 2,
    updatedAt: new Date(Math.max(localTs, remoteTs, Date.now())).toISOString(),
    deviceId: local.deviceId,
    items: mergedItems,
    tasteProfile: winningTaste,
    deletedIds: prunedDeleted,
  };

  const localFingerprint = JSON.stringify({
    items: local.items,
    tasteProfile: local.tasteProfile,
    deletedIds: pruneDeletedIds(local.deletedIds || {}),
  });
  const remoteFingerprint = JSON.stringify({
    items: remote.items,
    tasteProfile: { ...DEFAULT_TASTE_PROFILE, ...remote.tasteProfile },
    deletedIds: pruneDeletedIds(remote.deletedIds || {}),
  });
  const mergedFingerprint = JSON.stringify({
    items: merged.items,
    tasteProfile: merged.tasteProfile,
    deletedIds: merged.deletedIds,
  });

  return {
    merged,
    localChanged: mergedFingerprint !== localFingerprint,
    remoteNeedsPush: mergedFingerprint !== remoteFingerprint,
  };
}

async function verifyGitHubToken(token: string): Promise<string> {
  const res = await fetch('https://api.github.com/user', {
    headers: githubHeaders(token),
    cache: 'no-store',
  });
  if (res.status === 401) {
    throw new Error('El token de GitHub no es válido o ha caducado. Genera uno nuevo con permiso «gist».');
  }
  if (!res.ok) {
    throw new Error(`No se pudo conectar con GitHub (HTTP ${res.status}).`);
  }
  const scopes = res.headers.get('x-oauth-scopes');
  if (scopes !== null && !scopes.toLowerCase().split(',').map((s) => s.trim()).includes('gist')) {
    throw new Error('A este token le falta el permiso «gist». Crea un token clásico marcando la casilla «gist».');
  }
  const user = (await res.json()) as { login?: string };
  return user.login || 'github';
}

async function readPayloadFromGistObject(gist: GitHubGistResponse): Promise<CloudSyncPayload | null> {
  const file = gist.files?.[SYNC_FILENAME];
  if (!file) return null;

  let text = file.content || '';
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, { cache: 'no-store' });
    if (!rawRes.ok) {
      throw new Error(`No se pudo descargar el archivo completo del Gist (HTTP ${rawRes.status}).`);
    }
    text = await rawRes.text();
  }

  if (!text.trim()) return null;
  const parsed = JSON.parse(text) as Partial<CloudSyncPayload>;
  if (!parsed || !Array.isArray(parsed.items)) return null;

  return {
    app: 'Planazo',
    version: 2,
    updatedAt: parsed.updatedAt || gist.updated_at || new Date().toISOString(),
    deviceId: parsed.deviceId || 'remote',
    items: parsed.items,
    tasteProfile: { ...DEFAULT_TASTE_PROFILE, ...(parsed.tasteProfile || {}) },
    deletedIds: parsed.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {},
  };
}

export async function pullFromGist(config: Pick<SyncConfig, 'token' | 'gistId'>): Promise<CloudSyncPayload | null> {
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(config.gistId)}`, {
    headers: githubHeaders(config.token),
    cache: 'no-store',
  });
  if (res.status === 401) {
    throw new Error('Token de sincronización inválido o revocado. Reconecta desde «Sincronizar».');
  }
  if (res.status === 404) {
    throw new Error('No se encontró el Gist privado de sincronización (puede haberse borrado en GitHub).');
  }
  if (!res.ok) {
    throw new Error(`Error al leer desde GitHub Gist (HTTP ${res.status}).`);
  }
  const gist = (await res.json()) as GitHubGistResponse;
  return readPayloadFromGistObject(gist);
}

export async function pushToGist(
  config: Pick<SyncConfig, 'token' | 'gistId'>,
  payload: CloudSyncPayload
): Promise<void> {
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(config.gistId)}`, {
    method: 'PATCH',
    headers: {
      ...githubHeaders(config.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: SYNC_GIST_DESCRIPTION,
      files: {
        [SYNC_FILENAME]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    }),
  });
  if (res.status === 401) {
    throw new Error('Token de sincronización inválido o revocado.');
  }
  if (res.status === 403) {
    throw new Error('Sin permisos para guardar en el Gist (verifica el permiso «gist»).');
  }
  if (!res.ok) {
    throw new Error(`No se pudo subir la sincronización a GitHub (HTTP ${res.status}).`);
  }
}

/**
 * Conecta un primer dispositivo con un token de GitHub (scope `gist`):
 * - Si ya existe un Gist privado de Planazo en la cuenta, se enlaza y fusiona automáticamente.
 * - Si no existe, crea uno nuevo privado (`public: false`) y sube las bibliotecas actuales.
 */
export async function connectWithToken(
  rawToken: string,
  localPayload: CloudSyncPayload
): Promise<{ config: SyncConfig; merged: CloudSyncPayload; createdNew: boolean }> {
  const token = rawToken.trim();
  if (!token) {
    throw new Error('Pega primero tu token de GitHub con permiso «gist».');
  }

  const username = await verifyGitHubToken(token);
  const deviceId = getOrCreateDeviceId();

  // Buscar si ya existe un Gist de Planazo en esta cuenta
  const listRes = await fetch('https://api.github.com/gists?per_page=100', {
    headers: githubHeaders(token),
    cache: 'no-store',
  });
  if (!listRes.ok) {
    throw new Error(`No se pudieron listar tus Gists (HTTP ${listRes.status}).`);
  }
  const gists = (await listRes.json()) as GitHubGistResponse[];
  const existing = gists.find((g) => Boolean(g.files?.[SYNC_FILENAME]));

  if (existing) {
    const remote = await pullFromGist({ token, gistId: existing.id });
    const nowIso = new Date().toISOString();
    const config: SyncConfig = {
      token,
      gistId: existing.id,
      username,
      deviceId,
      autoSync: true,
      lastSyncedAt: nowIso,
    };

    if (!remote) {
      await pushToGist(config, { ...localPayload, updatedAt: nowIso, deviceId });
      return { config, merged: { ...localPayload, updatedAt: nowIso, deviceId }, createdNew: false };
    }

    const { merged, remoteNeedsPush } = mergeCloudPayloads(localPayload, remote);
    if (remoteNeedsPush) {
      await pushToGist(config, merged);
    }
    return { config, merged, createdNew: false };
  }

  // Crear nuevo Gist privado (invisible para el resto del mundo)
  const nowIso = new Date().toISOString();
  const initialPayload: CloudSyncPayload = {
    ...localPayload,
    updatedAt: nowIso,
    deviceId,
  };
  const createRes = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: SYNC_GIST_DESCRIPTION,
      public: false,
      files: {
        [SYNC_FILENAME]: {
          content: JSON.stringify(initialPayload, null, 2),
        },
      },
    }),
  });
  if (!createRes.ok) {
    throw new Error(`No se pudo crear el Gist privado en GitHub (HTTP ${createRes.status}).`);
  }
  const created = (await createRes.json()) as GitHubGistResponse;
  const config: SyncConfig = {
    token,
    gistId: created.id,
    username,
    deviceId,
    autoSync: true,
    lastSyncedAt: nowIso,
  };
  return { config, merged: initialPayload, createdNew: true };
}

/**
 * Conecta un móvil o tablet usando el código `PLANAZO-SYNC-...` copiado desde el primer dispositivo.
 */
export async function connectWithPairingCode(
  pairingCode: string,
  localPayload: CloudSyncPayload
): Promise<{ config: SyncConfig; merged: CloudSyncPayload }> {
  const { token, gistId, username: hintedUser } = decodePairingCode(pairingCode);
  const username = (await verifyGitHubToken(token)) || hintedUser;
  const deviceId = getOrCreateDeviceId();

  const remote = await pullFromGist({ token, gistId });
  const nowIso = new Date().toISOString();
  const config: SyncConfig = {
    token,
    gistId,
    username,
    deviceId,
    autoSync: true,
    lastSyncedAt: nowIso,
  };

  if (!remote) {
    const initialPayload = { ...localPayload, updatedAt: nowIso, deviceId };
    await pushToGist(config, initialPayload);
    return { config, merged: initialPayload };
  }

  const { merged, remoteNeedsPush } = mergeCloudPayloads(localPayload, remote);
  if (remoteNeedsPush) {
    await pushToGist(config, merged);
  }
  return { config, merged };
}

/**
 * Sincronización bidireccional segura: descarga primero del Gist, fusiona sin perder cambios
 * ni resucitar borrados, y sube solo si hay diferencias.
 */
export async function syncBidirectional(
  config: SyncConfig,
  localPayload: CloudSyncPayload
): Promise<{ merged: CloudSyncPayload; localChanged: boolean; pushed: boolean; syncedAt: string }> {
  const remote = await pullFromGist(config);
  const syncedAt = new Date().toISOString();

  if (!remote) {
    const payload = { ...localPayload, updatedAt: syncedAt };
    await pushToGist(config, payload);
    return { merged: payload, localChanged: false, pushed: true, syncedAt };
  }

  const { merged, localChanged, remoteNeedsPush } = mergeCloudPayloads(localPayload, remote);
  if (remoteNeedsPush) {
    await pushToGist(config, merged);
  }
  return { merged, localChanged, pushed: remoteNeedsPush, syncedAt };
}
