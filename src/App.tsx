import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Film,
  Gamepad2,
  Headphones,
  Plus,
  RefreshCw,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { DetailModal } from './components/DetailModal';
import { FilterBar } from './components/FilterBar';
import { HeroTonight } from './components/HeroTonight';
import { ImportExportModal } from './components/ImportExportModal';
import { ItemFormModal } from './components/ItemFormModal';
import { MediaCard } from './components/MediaCard';
import { Navbar } from './components/Navbar';
import { SyncModal } from './components/SyncModal';
import { TasteProfileModal } from './components/TasteProfileModal';
import { DISCOVERY_CATALOG } from './data/discoveryCatalog';
import { MEDIA_TYPE_META, SAMPLE_CATALOG } from './data/sampleCatalog';
import type {
  ActiveView,
  CloudSyncPayload,
  FilterState,
  ImportSummary,
  MediaItem,
  MediaStatus,
  MediaType,
  MoodId,
  SyncConfig,
  SyncStatus,
  TasteProfile,
  TimeWindowId,
} from './types/media';
import {
  connectWithPairingCode,
  connectWithToken,
  syncBidirectional,
} from './utils/cloudSync';
import { normalizeTitleKey } from './utils/importer';
import {
  advanceShelfCycle,
  applyLibraryFilters,
  getTonightRecommendations,
  pickSurpriseRecommendation,
  selectDiverseRotatedItems,
} from './utils/recommendations';
import {
  DEFAULT_TASTE_PROFILE,
  getOrCreateDeviceId,
  loadBannerDismissed,
  loadDeletedIds,
  loadRotationState,
  loadStoredItems,
  loadSyncConfig,
  loadTasteProfile,
  saveBannerDismissed,
  saveDeletedIds,
  saveRotationState,
  saveStoredItems,
  saveSyncConfig,
  saveTasteProfile,
} from './utils/storage';

const INITIAL_FILTERS: FilterState = {
  search: '',
  type: 'all',
  status: 'all',
  genre: 'all',
  duration: 'cualquiera',
  mood: 'cualquiera',
  platform: 'all',
  minRating: 0,
  sortBy: 'recommended',
  hideSamples: false,
};

const ROTATION_INTERVAL_MS = 2 * 60 * 60 * 1000; // 2 horas sin interacción

export function App() {
  const [items, setItems] = useState<MediaItem[]>(() => {
    const stored = loadStoredItems();
    return stored !== null ? stored : SAMPLE_CATALOG;
  });
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>(() => loadTasteProfile());
  const [deletedIds, setDeletedIds] = useState<Record<string, string>>(() => loadDeletedIds());
  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(() => loadSyncConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadSyncConfig() ? 'synced' : 'disconnected'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [localDirtyVersion, setLocalDirtyVersion] = useState(0);
  const [rotationState, setRotationState] = useState(() => loadRotationState());
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => loadBannerDismissed());
  const [confirmClearView, setConfirmClearView] = useState<MediaType | null>(null);

  const shelvesRef = useRef<{
    home: { visibleIds: string[]; eligibleIds: string[]; count: number };
    library: { key: MediaType; visibleIds: string[]; eligibleIds: string[]; count: number } | null;
  }>({
    home: { visibleIds: [], eligibleIds: [], count: 6 },
    library: null,
  });

  // Persistir y rotar automáticamente cada 2 horas si no se marca ninguna sugerencia
  useEffect(() => {
    saveRotationState(rotationState);
  }, [rotationState]);

  useEffect(() => {
    const checkAutoRotate = () => {
      const now = Date.now();
      setRotationState((prev) => {
        const elapsed = now - prev.lastActivityAt;
        if (elapsed < ROTATION_INTERVAL_MS) return prev;
        const steps = Math.max(1, Math.floor(elapsed / ROTATION_INTERVAL_MS));
        const nextSeenByShelf = { ...prev.seenByShelf };

        const homeInfo = shelvesRef.current.home;
        if (homeInfo.eligibleIds.length > homeInfo.count && homeInfo.visibleIds.length > 0) {
          const res = advanceShelfCycle(
            prev.seenByShelf.home || [],
            homeInfo.visibleIds,
            homeInfo.eligibleIds,
            homeInfo.count
          );
          if (res.rotated) nextSeenByShelf.home = res.nextSeenIds;
        }

        const libInfo = shelvesRef.current.library;
        if (libInfo && libInfo.eligibleIds.length > libInfo.count && libInfo.visibleIds.length > 0) {
          const res = advanceShelfCycle(
            prev.seenByShelf[libInfo.key] || [],
            libInfo.visibleIds,
            libInfo.eligibleIds,
            libInfo.count
          );
          if (res.rotated) nextSeenByShelf[libInfo.key] = res.nextSeenIds;
        }

        return {
          slot: prev.slot + steps,
          lastActivityAt: now,
          seenByShelf: nextSeenByShelf,
        };
      });
    };

    checkAutoRotate();
    const interval = window.setInterval(checkAutoRotate, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkAutoRotate();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Estado del selector principal «¿Qué veo, juego o escucho ahora?»
  const [heroMood, setHeroMood] = useState<MoodId>('cualquiera');
  const [heroTime, setHeroTime] = useState<TimeWindowId>('cualquiera');
  const [heroType, setHeroType] = useState<MediaType | 'all'>('all');
  const [altIndex, setAltIndex] = useState(0);
  const [surpriseItemId, setSurpriseItemId] = useState<string | null>(null);
  const [isShuffling, setIsShuffling] = useState(false);

  // Filtros de biblioteca
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);

  // Modales
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [tasteOpen, setTasteOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  // Refs para sincronización segura sin bucles ni cierres obsoletos
  const itemsRef = useRef(items);
  const tasteRef = useRef(tasteProfile);
  const deletedIdsRef = useRef(deletedIds);
  const syncConfigRef = useRef(syncConfig);
  const isSyncingRef = useRef(false);
  const lastSyncAttemptRef = useRef(0);
  const lastLocalChangeAtRef = useRef<string>(new Date().toISOString());

  itemsRef.current = items;
  tasteRef.current = tasteProfile;
  deletedIdsRef.current = deletedIds;
  syncConfigRef.current = syncConfig;

  const markLocalDirty = useCallback(() => {
    lastLocalChangeAtRef.current = new Date().toISOString();
    setLocalDirtyVersion((v) => v + 1);
  }, []);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persistencia automática en localStorage
  useEffect(() => {
    saveStoredItems(items);
  }, [items]);

  useEffect(() => {
    saveTasteProfile(tasteProfile);
  }, [tasteProfile]);

  useEffect(() => {
    saveDeletedIds(deletedIds);
  }, [deletedIds]);

  useEffect(() => {
    saveSyncConfig(syncConfig);
  }, [syncConfig]);

  const buildLocalSyncPayload = useCallback((): CloudSyncPayload => {
    return {
      app: 'Planazo',
      version: 2,
      updatedAt: lastLocalChangeAtRef.current,
      deviceId: syncConfigRef.current?.deviceId || getOrCreateDeviceId(),
      items: itemsRef.current,
      tasteProfile: tasteRef.current,
      deletedIds: deletedIdsRef.current,
    };
  }, []);

  const applyMergedPayload = useCallback((merged: CloudSyncPayload) => {
    setItems(merged.items);
    setTasteProfile(merged.tasteProfile);
    setDeletedIds(merged.deletedIds || {});
  }, []);

  const runCloudSync = useCallback(
    async (opts?: { silent?: boolean; force?: boolean }) => {
      const cfg = syncConfigRef.current;
      if (!cfg) return;
      if (isSyncingRef.current) return;
      if (!opts?.force && Date.now() - lastSyncAttemptRef.current < 12000) return;

      isSyncingRef.current = true;
      lastSyncAttemptRef.current = Date.now();
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const result = await syncBidirectional(cfg, buildLocalSyncPayload());
        if (result.localChanged) {
          applyMergedPayload(result.merged);
        }
        setSyncConfig((prev) => (prev ? { ...prev, lastSyncedAt: result.syncedAt } : null));
        setSyncStatus('synced');
        if (!opts?.silent) {
          if (result.localChanged && result.pushed) {
            notify('Sincronizado: cambios fusionados con la nube');
          } else if (result.localChanged) {
            notify('Bibliotecas actualizadas desde tu nube privada');
          } else if (result.pushed) {
            notify('Cambios subidos a tu nube privada');
          } else {
            notify('Todo está ya al día entre tus dispositivos');
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error de sincronización con GitHub.';
        setSyncError(msg);
        setSyncStatus('error');
        if (!opts?.silent) {
          notify(msg);
        }
        throw err;
      } finally {
        isSyncingRef.current = false;
      }
    },
    [applyMergedPayload, buildLocalSyncPayload, notify]
  );

  // Sincronización automática al abrir la app, al volver a la pestaña o al recuperar conexión
  useEffect(() => {
    if (!syncConfig) return;
    void runCloudSync({ silent: true, force: true }).catch(() => {});

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && syncConfigRef.current?.autoSync) {
        void runCloudSync({ silent: true }).catch(() => {});
      }
    };
    const onOnline = () => {
      if (syncConfigRef.current?.autoSync) {
        void runCloudSync({ silent: true, force: true }).catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [syncConfig?.gistId, runCloudSync]);

  // Subida automática con debounce (2,2 s) cuando haces cambios locales
  useEffect(() => {
    if (localDirtyVersion === 0) return;
    if (!syncConfig || !syncConfig.autoSync) return;
    setSyncStatus('pending');
    const timer = window.setTimeout(() => {
      void runCloudSync({ silent: true, force: true }).catch(() => {});
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [localDirtyVersion, syncConfig?.gistId, syncConfig?.autoSync, runCloudSync]);

  // Cerrar modales con Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedId(null);
        setFormOpen(false);
        setImportOpen(false);
        setTasteOpen(false);
        setSyncOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const counts = useMemo<Record<MediaType, number>>(
    () => ({
      movie: items.filter((i) => i.type === 'movie').length,
      series: items.filter((i) => i.type === 'series').length,
      game: items.filter((i) => i.type === 'game').length,
      audiobook: items.filter((i) => i.type === 'audiobook').length,
    }),
    [items]
  );

  const sampleCount = useMemo(() => items.filter((i) => i.isSample).length, [items]);

  // Motor de descubrimiento independiente: siempre disponible aunque quites los ejemplos,
  // excluyendo automáticamente cualquier obra que ya exista en tus bibliotecas reales.
  const discoveryCandidates = useMemo(() => {
    const ownedKeys = new Set<string>();
    items.forEach((it) => {
      ownedKeys.add(`${it.type}::${normalizeTitleKey(it.title)}`);
      if (it.originalTitle) {
        ownedKeys.add(`${it.type}::${normalizeTitleKey(it.originalTitle)}`);
      }
    });
    return DISCOVERY_CATALOG.filter((cand) => {
      const k1 = `${cand.type}::${normalizeTitleKey(cand.title)}`;
      const k2 = cand.originalTitle ? `${cand.type}::${normalizeTitleKey(cand.originalTitle)}` : null;
      return !ownedKeys.has(k1) && (!k2 || !ownedKeys.has(k2));
    });
  }, [items]);

  const recommendationPool = useMemo(
    () => [...items, ...discoveryCandidates],
    [items, discoveryCandidates]
  );

  const selectedItem = useMemo(() => {
    if (!selectedId) return null;
    return (
      items.find((i) => i.id === selectedId) ||
      discoveryCandidates.find((i) => i.id === selectedId) ||
      null
    );
  }, [items, discoveryCandidates, selectedId]);

  // Recomendaciones para «Plan de esta noche» (prioriza tus empezados/pendientes y completa con descubrimiento)
  const rankedTonight = useMemo(
    () => getTonightRecommendations(recommendationPool, tasteProfile, heroMood, heroTime, heroType),
    [recommendationPool, tasteProfile, heroMood, heroTime, heroType]
  );

  const activeRecommendation = useMemo(() => {
    if (surpriseItemId) {
      const found = rankedTonight.find((r) => r.item.id === surpriseItemId);
      if (found) return found;
      const anyFound = getTonightRecommendations(
        recommendationPool,
        tasteProfile,
        heroMood,
        heroTime,
        'all'
      ).find((r) => r.item.id === surpriseItemId);
      if (anyFound) return anyFound;
    }
    if (rankedTonight.length === 0) return null;
    return rankedTonight[altIndex % rankedTonight.length];
  }, [rankedTonight, altIndex, surpriseItemId, recommendationPool, tasteProfile, heroMood, heroTime]);

  const triggerShuffleAnimation = (callback: () => void) => {
    setIsShuffling(true);
    window.setTimeout(() => {
      callback();
      setIsShuffling(false);
    }, 170);
  };

  const handlePlanTonight = () => {
    triggerShuffleAnimation(() => {
      setSurpriseItemId(null);
      setAltIndex(0);
    });
    notify('Plan de esta noche recalculado según tu ánimo y tiempo');
  };

  const handleSurprisePick = () => {
    const pick = pickSurpriseRecommendation(
      recommendationPool,
      tasteProfile,
      heroMood,
      heroTime,
      heroType,
      activeRecommendation?.item.id
    );
    if (!pick) {
      notify('No hay opciones pendientes con esos criterios');
      return;
    }
    triggerShuffleAnimation(() => {
      setSurpriseItemId(pick.item.id);
    });
    notify(`Elección sorpresa: ${pick.item.title}`);
  };

  const handleNextAlternative = () => {
    triggerShuffleAnimation(() => {
      setSurpriseItemId(null);
      setAltIndex((prev) => prev + 1);
    });
  };

  // Opciones dinámicas para filtros
  const viewItemsBase = useMemo(
    () => (activeView === 'home' ? items : items.filter((i) => i.type === activeView)),
    [items, activeView]
  );

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    viewItemsBase.forEach((i) => i.genres.forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [viewItemsBase]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>();
    viewItemsBase.forEach((i) => {
      if (i.platform) set.add(i.platform);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [viewItemsBase]);

  const effectiveFilters: FilterState = useMemo(
    () => ({
      ...filters,
      type: activeView === 'home' ? filters.type : activeView,
    }),
    [filters, activeView]
  );

  const filteredItems = useMemo(
    () => applyLibraryFilters(items, effectiveFilters, tasteProfile),
    [items, effectiveFilters, tasteProfile]
  );

  const startedItems = useMemo(
    () => items.filter((i) => i.status === 'empezado'),
    [items]
  );

  const unknownEligible = useMemo(
    () =>
      getTonightRecommendations(
        recommendationPool.filter(
          (i) => (i.type === 'movie' || i.type === 'series') && i.status === 'sin_registrar'
        ),
        tasteProfile,
        'cualquiera',
        'cualquiera',
        'all'
      ).map((r) => r.item),
    [recommendationPool, tasteProfile]
  );

  const unknownShowcase = useMemo(
    () =>
      selectDiverseRotatedItems(
        unknownEligible,
        6,
        rotationState.slot,
        rotationState.seenByShelf.home || []
      ),
    [unknownEligible, rotationState.slot, rotationState.seenByShelf.home]
  );

  const discoveryEligibleForActiveView = useMemo(() => {
    if (activeView === 'home') return [];
    return getTonightRecommendations(
      discoveryCandidates.filter((i) => i.type === activeView),
      tasteProfile,
      'cualquiera',
      'cualquiera',
      activeView
    ).map((r) => r.item);
  }, [activeView, discoveryCandidates, tasteProfile]);

  const discoveryForActiveView = useMemo(() => {
    if (activeView === 'home') return [];
    return selectDiverseRotatedItems(
      discoveryEligibleForActiveView,
      8,
      rotationState.slot,
      rotationState.seenByShelf[activeView] || []
    );
  }, [activeView, discoveryEligibleForActiveView, rotationState.slot, rotationState.seenByShelf]);

  shelvesRef.current = {
    home: {
      visibleIds: unknownShowcase.map((i) => i.id),
      eligibleIds: unknownEligible.map((i) => i.id),
      count: 6,
    },
    library:
      activeView !== 'home'
        ? {
            key: activeView,
            visibleIds: discoveryForActiveView.map((i) => i.id),
            eligibleIds: discoveryEligibleForActiveView.map((i) => i.id),
            count: 8,
          }
        : null,
  };

  const handleRotateDiscoveryNow = (shelfKey: 'home' | MediaType) => {
    const isHome = shelfKey === 'home';
    const visibleIds = isHome
      ? unknownShowcase.map((i) => i.id)
      : discoveryForActiveView.map((i) => i.id);
    const eligibleIds = isHome
      ? unknownEligible.map((i) => i.id)
      : discoveryEligibleForActiveView.map((i) => i.id);
    const count = isHome ? 6 : 8;

    const result = advanceShelfCycle(
      rotationState.seenByShelf[shelfKey] || [],
      visibleIds,
      eligibleIds,
      count
    );

    if (!result.rotated) {
      notify(
        `Ya estás viendo todas las sugerencias disponibles aquí (${eligibleIds.length}).`
      );
      return;
    }

    setRotationState((prev) => ({
      slot: prev.slot + 1,
      lastActivityAt: Date.now(),
      seenByShelf: {
        ...prev.seenByShelf,
        [shelfKey]: result.nextSeenIds,
      },
    }));

    if (result.cycleRestarted) {
      notify('Nueva vuelta del catálogo: mostrando otras sugerencias');
    } else {
      const incomingCount = Math.min(count, result.remainingUnseenAfter);
      const leftAfter = Math.max(0, result.remainingUnseenAfter - incomingCount);
      notify(
        leftAfter > 0
          ? `Mostrando ${incomingCount} obras nuevas (quedan ${leftAfter} más en esta vuelta)`
          : `Mostrando las últimas ${incomingCount} obras nuevas de esta vuelta`
      );
    }
  };

  // Acciones CRUD y registro en 1 toque (también promueve sugerencias de descubrimiento a tu biblioteca real)
  const recordDeletions = useCallback((ids: string[], iso: string) => {
    if (ids.length === 0) return;
    setDeletedIds((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        next[id] = iso;
      });
      return next;
    });
  }, []);

  const handleQuickAction = (item: MediaItem, action: 'seen' | 'liked' | 'save' | 'dismiss') => {
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    // Reiniciar el contador de inactividad de 2 h sin mover el slot actual:
    // así solo se reemplaza la tarjeta pulsada mientras las demás siguen estables.
    setRotationState((prev) => ({ ...prev, lastActivityAt: Date.now() }));
    const applyPatch = (base: MediaItem): MediaItem => {
      const cleaned: MediaItem = {
        ...base,
        isSample: false,
        isDiscovery: false,
        updatedAt: nowIso,
      };
      if (action === 'dismiss') {
        return {
          ...cleaned,
          status: 'descartado',
          liked: false,
        };
      }
      if (action === 'seen') {
        return {
          ...cleaned,
          status: 'terminado',
          dateCompleted: cleaned.dateCompleted || today,
          gameProgress: cleaned.type === 'game' ? { ...cleaned.gameProgress, percent: 100 } : cleaned.gameProgress,
        };
      }
      if (action === 'liked') {
        return {
          ...cleaned,
          status: 'terminado',
          liked: true,
          personalRating: cleaned.personalRating ?? 8.5,
          dateCompleted: cleaned.dateCompleted || today,
          gameProgress: cleaned.type === 'game' ? { ...cleaned.gameProgress, percent: 100 } : cleaned.gameProgress,
        };
      }
      return { ...cleaned, status: 'pendiente' };
    };

    const isInLibrary = items.some((it) => it.id === item.id);
    if (isInLibrary) {
      setItems((prev) => prev.map((it) => (it.id === item.id ? applyPatch(it) : it)));
    } else {
      const promotedId = `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const promoted = applyPatch({ ...item, id: promotedId, dateAdded: today });
      setItems((prev) => [promoted, ...prev]);
      if (selectedId === item.id) {
        setSelectedId(promotedId);
      }
    }
    markLocalDirty();

    if (action === 'dismiss') {
      notify(`Descartada (no volverá a sugerirse): ${item.title}`);
    } else if (action === 'seen') {
      const verb =
        item.type === 'game'
          ? 'Marcado como jugado'
          : item.type === 'audiobook'
            ? 'Marcado como escuchado'
            : 'Marcada como vista';
      notify(`${verb}: ${item.title}`);
    } else if (action === 'liked') {
      notify(`Guardada como completada y favorita: ${item.title}`);
    } else {
      notify(`Añadida a pendientes: ${item.title}`);
    }
  };

  const handleUpdateItem = (updated: MediaItem) => {
    const nowIso = new Date().toISOString();
    const stamped: MediaItem = { ...updated, updatedAt: nowIso };
    const exists = items.some((it) => it.id === updated.id);
    if (exists) {
      setItems((prev) => prev.map((it) => (it.id === updated.id ? stamped : it)));
    } else {
      const promotedId = `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const promoted: MediaItem = {
        ...stamped,
        id: promotedId,
        isSample: false,
        isDiscovery: false,
        dateAdded: nowIso.slice(0, 10),
      };
      setItems((prev) => [promoted, ...prev]);
      if (selectedId === updated.id) {
        setSelectedId(promotedId);
      }
      notify(`Añadido a tu biblioteca: ${promoted.title}`);
    }
    markLocalDirty();
  };

  const handleSaveForm = (saved: MediaItem, isEdit: boolean) => {
    const nowIso = new Date().toISOString();
    const stamped: MediaItem = { ...saved, updatedAt: nowIso };
    if (isEdit) {
      setItems((prev) => prev.map((it) => (it.id === saved.id ? stamped : it)));
      notify(`Actualizado: ${saved.title}`);
    } else {
      setItems((prev) => [stamped, ...prev]);
      notify(`Añadido a ${MEDIA_TYPE_META[saved.type].plural}: ${saved.title}`);
    }
    setEditingItem(null);
    markLocalDirty();
  };

  const handleDeleteItem = (item: MediaItem) => {
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    recordDeletions([item.id], nowIso);
    setSelectedId(null);
    markLocalDirty();
    notify(`Eliminado: ${item.title}`);
  };

  const handleCommitImport = (
    updatedItems: MediaItem[],
    summary: ImportSummary,
    removedSamples: number
  ) => {
    const nowIso = new Date().toISOString();
    const nextIds = new Set(updatedItems.map((it) => it.id));
    const removedIds = items.filter((it) => !nextIds.has(it.id)).map((it) => it.id);
    const stamped = updatedItems.map((it) => ({
      ...it,
      updatedAt: it.updatedAt || nowIso,
    }));
    setItems(stamped);
    recordDeletions(removedIds, nowIso);
    markLocalDirty();
    const parts = [`${summary.added} nuevos`];
    if (summary.merged > 0) parts.push(`${summary.merged} fusionados sin duplicar`);
    if (removedSamples > 0) parts.push(`${removedSamples} ejemplos reemplazados`);
    notify(`Importación lista: ${parts.join(' · ')}`);
  };

  const handleClearLibrary = (type: MediaType) => {
    const removedIds = items.filter((i) => i.type === type).map((i) => i.id);
    if (removedIds.length === 0) return;
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.filter((i) => i.type !== type));
    recordDeletions(removedIds, nowIso);
    setConfirmClearView(null);
    markLocalDirty();
    notify(
      `Biblioteca de ${MEDIA_TYPE_META[type].plural} vaciada (${removedIds.length} eliminados; el resto sigue intacto)`
    );
  };

  const handleClearSamples = () => {
    const nowIso = new Date().toISOString();
    const removedIds = items.filter((i) => i.isSample).map((i) => i.id);
    const kept = items.filter((i) => !i.isSample);
    setItems(kept);
    recordDeletions(removedIds, nowIso);
    markLocalDirty();
    notify('Ejemplos retirados (el recomendador sigue activo con sugerencias editoriales)');
  };

  const handleRestoreSamples = () => {
    const nowIso = new Date().toISOString();
    setItems((prev) => {
      const existingIds = new Set(prev.map((i) => i.id));
      const existingKeys = new Set<string>();
      prev.forEach((it) => {
        existingKeys.add(`${it.type}::${normalizeTitleKey(it.title)}`);
        if (it.originalTitle) existingKeys.add(`${it.type}::${normalizeTitleKey(it.originalTitle)}`);
      });
      const toAdd = SAMPLE_CATALOG.filter((s) => {
        const k1 = `${s.type}::${normalizeTitleKey(s.title)}`;
        const k2 = s.originalTitle ? `${s.type}::${normalizeTitleKey(s.originalTitle)}` : null;
        return !existingIds.has(s.id) && !existingKeys.has(k1) && (!k2 || !existingKeys.has(k2));
      }).map((s) => ({ ...s, updatedAt: nowIso }));
      return [...prev, ...toAdd];
    });
    setBannerDismissed(false);
    saveBannerDismissed(false);
    markLocalDirty();
    notify('Catálogo de ejemplo restaurado sin duplicar tus títulos');
  };

  const handleResetAll = () => {
    const nowIso = new Date().toISOString();
    const removedIds = items.map((i) => i.id);
    setItems(SAMPLE_CATALOG.map((s) => ({ ...s, updatedAt: nowIso })));
    setTasteProfile(DEFAULT_TASTE_PROFILE);
    recordDeletions(removedIds, nowIso);
    setBannerDismissed(false);
    saveBannerDismissed(false);
    setFilters(INITIAL_FILTERS);
    setHeroMood('cualquiera');
    setHeroTime('cualquiera');
    setHeroType('all');
    setSurpriseItemId(null);
    setAltIndex(0);
    markLocalDirty();
    notify('Planazo restablecido al catálogo de ejemplo inicial');
  };

  // Manejadores de sincronización en la nube (GitHub Gist privado)
  const handleConnectToken = async (token: string) => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const { config, merged, createdNew } = await connectWithToken(token, buildLocalSyncPayload());
      applyMergedPayload(merged);
      setSyncConfig(config);
      setSyncStatus('synced');
      lastSyncAttemptRef.current = Date.now();
      notify(
        createdNew
          ? 'Nube privada creada en GitHub Gist · Tus listas ya están sincronizadas'
          : 'Conectado a tu nube privada · Bibliotecas sincronizadas'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar con GitHub.';
      setSyncError(msg);
      setSyncStatus('error');
      throw err;
    }
  };

  const handleConnectPairingCode = async (code: string) => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const { config, merged } = await connectWithPairingCode(code, buildLocalSyncPayload());
      applyMergedPayload(merged);
      setSyncConfig(config);
      setSyncStatus('synced');
      lastSyncAttemptRef.current = Date.now();
      notify('Dispositivo conectado · Tus bibliotecas se han descargado y quedan sincronizadas');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo emparejar con ese código.';
      setSyncError(msg);
      setSyncStatus('error');
      throw err;
    }
  };

  const handleToggleAutoSync = (enabled: boolean) => {
    setSyncConfig((prev) => (prev ? { ...prev, autoSync: enabled } : null));
    notify(enabled ? 'Sincronización automática activada' : 'Sincronización automática en pausa');
  };

  const handleDisconnectSync = () => {
    setSyncConfig(null);
    setSyncStatus('disconnected');
    setSyncError(null);
    notify('Dispositivo desconectado de la nube (tus datos locales se conservan)');
  };

  const handleSurpriseFromFilters = () => {
    const candidates = filteredItems.filter(
      (i) => i.status !== 'terminado' && i.status !== 'descartado'
    );
    const nonDiscarded = filteredItems.filter((i) => i.status !== 'descartado');
    const pool =
      candidates.length > 0
        ? candidates
        : nonDiscarded.length > 0
          ? nonDiscarded
          : activeView === 'home'
            ? discoveryCandidates
            : discoveryForActiveView;
    if (pool.length === 0) return;
    const chosen = pool[Math.floor(Math.random() * Math.min(pool.length, 8))];
    setSelectedId(chosen.id);
    notify(`Sorpresa según tus filtros: ${chosen.title}`);
  };

  const handleSelectView = (view: ActiveView) => {
    setActiveView(view);
    setConfirmClearView(null);
    setFilters((prev) => ({
      ...prev,
      type: view === 'home' ? 'all' : view,
      genre: 'all',
      platform: 'all',
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const libraryTiles: {
    type: MediaType;
    label: string;
    hint: string;
    icon: React.ReactNode;
  }[] = [
    {
      type: 'movie',
      label: 'Películas',
      hint: 'Referencia FilmAffinity · Cine 4K',
      icon: <Film size={20} />,
    },
    {
      type: 'series',
      label: 'Series',
      hint: 'Referencia IMDb · Progreso T·E',
      icon: <Tv size={20} />,
    },
    {
      type: 'game',
      label: 'Videojuegos',
      hint: 'Avance, horas y lista Keep «Games»',
      icon: <Gamepad2 size={20} />,
    },
    {
      type: 'audiobook',
      label: 'Audiolibros',
      hint: 'Audible y lista Keep «audiolibros»',
      icon: <Headphones size={20} />,
    },
  ];

  const activeTypeForNew: MediaType = activeView === 'home' ? 'movie' : activeView;

  return (
    <div className="app-shell">
      <Navbar
        activeView={activeView}
        onSelectView={handleSelectView}
        counts={counts}
        syncStatus={syncStatus}
        onOpenSync={() => setSyncOpen(true)}
        onOpenAdd={() => {
          setEditingItem(null);
          setFormOpen(true);
        }}
        onOpenImport={() => setImportOpen(true)}
        onOpenTaste={() => setTasteOpen(true)}
      />

      {/* Aviso transparente sobre el contenido de ejemplo */}
      {sampleCount > 0 && !bannerDismissed && (
        <div className="sample-banner" role="status">
          <div className="sample-banner-inner">
            <div className="sample-banner-copy">
              <span className="sample-tag">Modo ejemplo</span>
              <span>
                Incluye <strong>{sampleCount}</strong> títulos de ejemplo para explorar Planazo. Importa tus
                listas de Keep, Audible, CSV o Excel o retíralos cuando quieras.
              </span>
            </div>
            <div className="sample-banner-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setImportOpen(true)}
              >
                <Upload size={13} />
                <span>Traer mis listas</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={handleClearSamples}>
                <Trash2 size={13} />
                <span>Quitar ejemplos</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                aria-label="Ocultar aviso"
                onClick={() => {
                  setBannerDismissed(true);
                  saveBannerDismissed(true);
                }}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PANTALLA PRINCIPAL — INICIO */}
      {activeView === 'home' ? (
        <>
          <HeroTonight
            mood={heroMood}
            timeWindow={heroTime}
            preferredType={heroType}
            onChangeMood={(m) => {
              setHeroMood(m);
              setSurpriseItemId(null);
              setAltIndex(0);
            }}
            onChangeTime={(t) => {
              setHeroTime(t);
              setSurpriseItemId(null);
              setAltIndex(0);
            }}
            onChangeType={(tp) => {
              setHeroType(tp);
              setSurpriseItemId(null);
              setAltIndex(0);
            }}
            recommendation={activeRecommendation}
            isSurpriseMode={Boolean(surpriseItemId)}
            isShuffling={isShuffling}
            onPlanTonight={handlePlanTonight}
            onSurprisePick={handleSurprisePick}
            onNextAlternative={handleNextAlternative}
            onOpenDetail={(item) => setSelectedId(item.id)}
            onQuickAction={handleQuickAction}
          />

          <main className="main-content">
            <div className="container">
              {/* Acceso rápido a las 4 bibliotecas separadas */}
              <div className="library-strip" aria-label="Accesos rápidos a bibliotecas">
                {libraryTiles.map((tile) => {
                  const started = items.filter((i) => i.type === tile.type && i.status === 'empezado').length;
                  return (
                    <button
                      key={tile.type}
                      type="button"
                      id={`tile-library-${tile.type}`}
                      className="library-tile"
                      onClick={() => handleSelectView(tile.type)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                        <span className="library-tile-icon">{tile.icon}</span>
                        <div style={{ minWidth: 0 }}>
                          <div className="library-tile-title">{tile.label}</div>
                          <div className="library-tile-sub">
                            {started > 0 ? `${started} en curso · ` : ''}
                            {tile.hint}
                          </div>
                        </div>
                      </div>
                      <span className="library-tile-count">{counts[tile.type]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Seguir donde lo dejaste */}
              {startedItems.length > 0 && (
                <section className="section-block" aria-labelledby="heading-continue">
                  <div className="section-header">
                    <div>
                      <p className="section-kicker">En curso</p>
                      <h2 id="heading-continue" className="section-title">
                        Seguir donde lo dejaste
                      </h2>
                    </div>
                  </div>

                  <div className="media-grid">
                    {startedItems.map((item) => (
                      <MediaCard
                        key={item.id}
                        item={item}
                        showTypeTag
                        onSelect={(it) => setSelectedId(it.id)}
                        onQuickAction={handleQuickAction}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Cine y series sin historial — registro honesto en un toque */}
              {unknownShowcase.length > 0 && (
                <section className="section-block" aria-labelledby="heading-radar">
                  <div className="section-header">
                    <div>
                      <p className="section-kicker">
                        Cine FilmAffinity (últimos 30 años) · Series IMDb (últimos 5 años) · {unknownEligible.length} obras en el
                        radar · Rota cada 2 h
                      </p>
                      <h2 id="heading-radar" className="section-title">
                        ¿Ya conoces estas obras? Regístralas en un toque
                      </h2>
                      <p className="section-desc">
                        Al marcar una entra una nueva al instante; si pasan 2 horas sin tocar ninguna, se
                        renuevan automáticamente (las que no marques podrán volver más adelante).
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        id="btn-rotate-radar-now"
                        className="btn btn-sm"
                        onClick={() => handleRotateDiscoveryNow('home')}
                        title="Cambiar ahora a otro grupo de 6 obras nuevas"
                      >
                        <RefreshCw size={14} />
                        <span>Rotar ahora</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleSelectView('movie')}
                      >
                        <span>Ver filmoteca</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="media-grid">
                    {unknownShowcase.map((item) => (
                      <MediaCard
                        key={item.id}
                        item={item}
                        showTypeTag
                        onSelect={(it) => setSelectedId(it.id)}
                        onQuickAction={handleQuickAction}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Explorador completo con todos los filtros */}
              <section className="section-block" aria-labelledby="heading-explore">
                <div className="section-header">
                  <div>
                    <p className="section-kicker">Archivo unificado</p>
                    <h2 id="heading-explore" className="section-title">
                      Explora y filtra toda tu colección
                    </h2>
                  </div>
                </div>

                <FilterBar
                  filters={effectiveFilters}
                  onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
                  onReset={() => setFilters(INITIAL_FILTERS)}
                  genres={availableGenres}
                  platforms={availablePlatforms}
                  totalMatched={filteredItems.length}
                  hasSamples={sampleCount > 0}
                  onSurpriseFromFilters={handleSurpriseFromFilters}
                />

                {filteredItems.length > 0 ? (
                  <div className="media-grid">
                    {filteredItems.map((item) => (
                      <MediaCard
                        key={item.id}
                        item={item}
                        showTypeTag
                        onSelect={(it) => setSelectedId(it.id)}
                        onQuickAction={handleQuickAction}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <h3>No hay resultados con esos filtros</h3>
                    <p>
                      Ajusta los filtros activos, añade un nuevo título manualmente o importa tus listas de
                      CSV, Excel, JSON o Google Keep.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setFilters(INITIAL_FILTERS)}
                      >
                        Restablecer filtros
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setEditingItem(null);
                          setFormOpen(true);
                        }}
                      >
                        <Plus size={14} />
                        <span>Añadir título</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </main>
        </>
      ) : (
        /* VISTA DEDICADA DE BIBLIOTECA (PELÍCULAS / SERIES / VIDEOJUEGOS / AUDIOLIBROS) */
        <main className="main-content">
          <div className="container">
            <div className="section-header" style={{ marginBottom: 24 }}>
              <div>
                <p className="section-kicker">
                  Biblioteca ·{' '}
                  {activeView === 'movie'
                    ? 'Referencia crítica: FilmAffinity'
                    : activeView === 'series'
                      ? 'Referencia crítica: IMDb'
                      : activeView === 'audiobook'
                        ? 'Audible y escuchas registradas'
                        : 'Partidas, progreso y lista Keep'}
                </p>
                <h1
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'clamp(2.1rem, 3.6vw, 3.2rem)',
                    lineHeight: 1.05,
                    margin: 0,
                  }}
                >
                  {MEDIA_TYPE_META[activeView].plural}
                </h1>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                {viewItemsBase.length > 0 &&
                  (confirmClearView === activeView ? (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'rgba(217,30,42,0.14)',
                        border: '1px solid rgba(217,30,42,0.45)',
                      }}
                    >
                      <span style={{ fontSize: '0.8rem', color: '#ffb4b9' }}>
                        ¿Vaciar {viewItemsBase.length} {MEDIA_TYPE_META[activeView].plural.toLowerCase()}?
                      </span>
                      <button
                        type="button"
                        id="confirm-clear-library-btn"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleClearLibrary(activeView)}
                      >
                        Sí, vaciar
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setConfirmClearView(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      id="clear-library-btn"
                      className="btn btn-danger btn-sm"
                      onClick={() => setConfirmClearView(activeView)}
                      title={`Vaciar solo ${MEDIA_TYPE_META[activeView].plural} sin tocar el resto de bibliotecas`}
                    >
                      <Trash2 size={14} />
                      <span>Vaciar {MEDIA_TYPE_META[activeView].plural}</span>
                    </button>
                  ))}

                <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                  <Upload size={14} />
                  <span>
                    {activeView === 'game'
                      ? 'Importar lista «Games»'
                      : activeView === 'audiobook'
                        ? 'Importar lista «audiolibros» / Audible'
                        : 'Importar lista'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setEditingItem(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus size={14} />
                  <span>Añadir {MEDIA_TYPE_META[activeView].label.toLowerCase()}</span>
                </button>
              </div>
            </div>

            {/* Pestañas rápidas de estado */}
            <div className="chip-row" style={{ marginBottom: 18 }}>
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'empezado', label: 'Empezados' },
                  { id: 'pendiente', label: 'Pendientes' },
                  {
                    id: 'terminado',
                    label:
                      activeView === 'movie'
                        ? 'Vistas'
                        : activeView === 'audiobook'
                          ? 'Escuchados'
                          : 'Terminados',
                  },
                  ...(activeView === 'movie' || activeView === 'series'
                    ? [{ id: 'sin_registrar' as const, label: 'Sin registrar' }]
                    : []),
                  { id: 'descartado', label: 'No me interesa' },
                ] as { id: MediaStatus | 'all'; label: string }[]
              ).map((st) => {
                const n =
                  st.id === 'all'
                    ? viewItemsBase.length
                    : viewItemsBase.filter((i) => i.status === st.id).length;
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`chip ${filters.status === st.id ? 'active' : ''}`}
                    onClick={() => setFilters((prev) => ({ ...prev, status: st.id }))}
                  >
                    <span>{st.label}</span>
                    <span className="chip-sub">{n}</span>
                  </button>
                );
              })}
            </div>

            <FilterBar
              filters={effectiveFilters}
              onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onReset={() => setFilters({ ...INITIAL_FILTERS, type: activeView })}
              lockedType={activeView}
              genres={availableGenres}
              platforms={availablePlatforms}
              totalMatched={filteredItems.length}
              hasSamples={sampleCount > 0}
              onSurpriseFromFilters={handleSurpriseFromFilters}
            />

            {filteredItems.length > 0 ? (
              <div className="media-grid">
                {filteredItems.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    onSelect={(it) => setSelectedId(it.id)}
                    onQuickAction={handleQuickAction}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <h3>Esta vista de {MEDIA_TYPE_META[activeView].plural.toLowerCase()} está vacía</h3>
                <p>
                  Añade títulos manualmente, importa una lista desde CSV, Excel, JSON o Google Keep, o empieza
                  marcando sugerencias de abajo en un toque.
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setFilters({ ...INITIAL_FILTERS, type: activeView })}
                  >
                    Ver todos
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setImportOpen(true)}
                  >
                    <Upload size={14} />
                    <span>Importar lista</span>
                  </button>
                </div>
              </div>
            )}

            {/* Sugerencias curadas fuera de la biblioteca del usuario */}
            {discoveryForActiveView.length > 0 && (
              <section
                className="section-block"
                style={{ marginTop: 42 }}
                aria-labelledby="heading-library-discover"
              >
                <div className="section-header">
                  <div>
                    <p className="section-kicker">
                      Motor de descubrimiento · {discoveryEligibleForActiveView.length} obras disponibles · Rota cada 2 h
                    </p>
                    <h2 id="heading-library-discover" className="section-title">
                      Sugerencias para descubrir en {MEDIA_TYPE_META[activeView].plural.toLowerCase()}
                    </h2>
                    <p className="section-desc">
                      Marca en un toque si ya las conoces, si te gustaron o guárdalas en pendientes. Si no tocas
                      ninguna durante 2 horas, se sustituyen automáticamente por otras (pudiendo volver más adelante).
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleRotateDiscoveryNow(activeView)}
                    title="Ver otro grupo de sugerencias nuevas ahora"
                  >
                    <RefreshCw size={14} />
                    <span>Rotar ahora</span>
                  </button>
                </div>

                <div className="media-grid">
                  {discoveryForActiveView.map((item) => (
                    <MediaCard
                      key={item.id}
                      item={item}
                      onSelect={(it) => setSelectedId(it.id)}
                      onQuickAction={handleQuickAction}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      )}

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>Planazo</strong> · Guardado local en tu
            navegador, sin cuentas ni claves externas.
          </span>
          <span>
            Películas: referencia FilmAffinity · Series: referencia IMDb · Solo notas verificadas.
          </span>
        </div>
      </footer>

      {/* Modales */}
      <DetailModal
        item={selectedItem}
        onClose={() => setSelectedId(null)}
        onUpdate={handleUpdateItem}
        onEdit={(it) => {
          setSelectedId(null);
          setEditingItem(it);
          setFormOpen(true);
        }}
        onDelete={handleDeleteItem}
        onQuickAction={(it, action) => {
          handleQuickAction(it, action);
        }}
      />

      <ItemFormModal
        isOpen={formOpen}
        editingItem={editingItem}
        defaultType={activeTypeForNew}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveForm}
      />

      <ImportExportModal
        isOpen={importOpen}
        items={items}
        defaultType={activeTypeForNew}
        onClose={() => setImportOpen(false)}
        onCommitImport={handleCommitImport}
      />

      <TasteProfileModal
        isOpen={tasteOpen}
        profile={tasteProfile}
        sampleCount={sampleCount}
        counts={counts}
        onClose={() => setTasteOpen(false)}
        onSave={(next) => {
          setTasteProfile(next);
          markLocalDirty();
          notify('Perfil de gustos actualizado');
        }}
        onClearSamples={handleClearSamples}
        onRestoreSamples={handleRestoreSamples}
        onClearLibrary={handleClearLibrary}
        onResetAll={handleResetAll}
      />

      <SyncModal
        isOpen={syncOpen}
        config={syncConfig}
        status={syncStatus}
        errorMessage={syncError}
        counts={counts}
        onClose={() => setSyncOpen(false)}
        onConnectToken={handleConnectToken}
        onConnectPairingCode={handleConnectPairingCode}
        onSyncNow={async () => {
          await runCloudSync({ silent: false, force: true });
        }}
        onToggleAutoSync={handleToggleAutoSync}
        onDisconnect={handleDisconnectSync}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast-dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
