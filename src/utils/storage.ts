import type { MediaItem, SyncConfig, TasteProfile } from '../types/media';

const STORAGE_KEYS = {
  ITEMS: 'planazo_items_v1',
  TASTE: 'planazo_taste_v1',
  BANNER_DISMISSED: 'planazo_sample_banner_dismissed_v1',
  SYNC_CONFIG: 'planazo_sync_config_v1',
  DELETED_IDS: 'planazo_deleted_ids_v1',
  DEVICE_ID: 'planazo_device_id_v1',
  ROTATION: 'planazo_discovery_rotation_v1',
};

export const DEFAULT_TASTE_PROFILE: TasteProfile = {
  favoriteGenres: ['Misterio', 'Ciencia ficción', 'Thriller', 'Neo-noir', 'Espionaje'],
  referenceExamples: ['Breaking Bad', 'Los Soprano', 'The Wire', 'True Detective'],
  valuesCinematography: true,
  valuesArtDirection: true,
  valuesStrongWriting: true,
  preferHighFilmAffinityForMovies: true,
  preferHighImdbForSeries: true,
  maxMovieAgeYears: 30,
  maxSeriesAgeYears: 5,
  limitAudiobooksInHero: true,
  customNote:
    'Historias con guion afilado, misterio y ciencia ficción inteligente, fotografía memorable y dirección de arte cuidada. Referencia IMDb para series y FilmAffinity para películas.',
};

export function loadStoredItems(): MediaItem[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ITEMS);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed as MediaItem[];
  } catch {
    return null;
  }
}

export function saveStoredItems(items: MediaItem[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function loadTasteProfile(): TasteProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TASTE);
    if (!raw) return DEFAULT_TASTE_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_TASTE_PROFILE,
      ...parsed,
    };
  } catch {
    return DEFAULT_TASTE_PROFILE;
  }
}

export function saveTasteProfile(profile: TasteProfile): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TASTE, JSON.stringify(profile));
  } catch {
    // Graceful no-op if storage unavailable
  }
}

export function loadBannerDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.BANNER_DISMISSED) === '1';
  } catch {
    return false;
  }
}

export function saveBannerDismissed(dismissed: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.BANNER_DISMISSED, dismissed ? '1' : '0');
  } catch {
    // Ignore storage error
  }
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (existing) return existing;
    const created = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_KEYS.DEVICE_ID, created);
    return created;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SYNC_CONFIG);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    if (!parsed || typeof parsed.token !== 'string' || typeof parsed.gistId !== 'string') {
      return null;
    }
    return {
      token: parsed.token,
      gistId: parsed.gistId,
      username: parsed.username,
      deviceId: parsed.deviceId || getOrCreateDeviceId(),
      autoSync: parsed.autoSync ?? true,
      lastSyncedAt: parsed.lastSyncedAt,
    };
  } catch {
    return null;
  }
}

export function saveSyncConfig(config: SyncConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(STORAGE_KEYS.SYNC_CONFIG);
    } else {
      localStorage.setItem(STORAGE_KEYS.SYNC_CONFIG, JSON.stringify(config));
    }
  } catch {
    // Ignore storage error
  }
}

export function loadDeletedIds(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_IDS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveDeletedIds(deletedIds: Record<string, string>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(deletedIds));
  } catch {
    // Ignore storage error
  }
}

export interface DiscoveryRotationState {
  slot: number;
  lastActivityAt: number;
  seenByShelf: Record<string, string[]>;
}

export function loadRotationState(): DiscoveryRotationState {
  const now = Date.now();
  const defaultSlot = Math.floor(now / (2 * 60 * 60 * 1000));
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ROTATION);
    if (!raw) return { slot: defaultSlot, lastActivityAt: now, seenByShelf: {} };
    const parsed = JSON.parse(raw) as Partial<DiscoveryRotationState>;
    if (typeof parsed.slot === 'number' && typeof parsed.lastActivityAt === 'number') {
      const seenByShelf: Record<string, string[]> = {};
      if (parsed.seenByShelf && typeof parsed.seenByShelf === 'object' && !Array.isArray(parsed.seenByShelf)) {
        for (const [k, v] of Object.entries(parsed.seenByShelf)) {
          if (Array.isArray(v)) {
            seenByShelf[k] = v.filter((id): id is string => typeof id === 'string');
          }
        }
      }
      return { slot: parsed.slot, lastActivityAt: parsed.lastActivityAt, seenByShelf };
    }
    return { slot: defaultSlot, lastActivityAt: now, seenByShelf: {} };
  } catch {
    return { slot: defaultSlot, lastActivityAt: now, seenByShelf: {} };
  }
}

export function saveRotationState(state: DiscoveryRotationState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ROTATION, JSON.stringify(state));
  } catch {
    // Ignore storage error
  }
}
