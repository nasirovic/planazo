import type {
  FilterState,
  MediaItem,
  MediaType,
  MoodId,
  RecommendationResult,
  TasteProfile,
  TimeWindowId,
} from '../types/media';

export function getEffectiveSessionMinutes(item: MediaItem): number {
  if (item.sessionMinutes && item.sessionMinutes > 0) return item.sessionMinutes;
  if (item.type === 'series') {
    return item.seriesProgress?.episodeMinutes || item.durationMinutes || 50;
  }
  if (item.type === 'movie') {
    if (item.status === 'empezado' && item.movieProgress?.watchedMinutes && item.durationMinutes) {
      return Math.max(20, item.durationMinutes - item.movieProgress.watchedMinutes);
    }
    return item.durationMinutes || 115;
  }
  if (item.type === 'audiobook') {
    return 40; // Sesión típica de escucha
  }
  return 60; // Sesión típica de videojuego
}

export function getPrimaryCriticScore(item: MediaItem): {
  score: number;
  source: 'FilmAffinity' | 'IMDb';
  shortSource: 'FA' | 'IMDb';
} | null {
  if (item.type === 'movie') {
    if (item.filmAffinityVerified && typeof item.filmAffinityScore === 'number') {
      return { score: item.filmAffinityScore, source: 'FilmAffinity', shortSource: 'FA' };
    }
    return null;
  }
  if (item.type === 'series') {
    if (item.imdbVerified && typeof item.imdbScore === 'number') {
      return { score: item.imdbScore, source: 'IMDb', shortSource: 'IMDb' };
    }
    if (item.filmAffinityVerified && typeof item.filmAffinityScore === 'number') {
      return { score: item.filmAffinityScore, source: 'FilmAffinity', shortSource: 'FA' };
    }
    return null;
  }
  return null;
}

export interface CriticReferenceLink {
  source: 'FilmAffinity' | 'IMDb';
  shortSource: 'FA' | 'IMDb';
  label: string;
  url: string;
}

function cleanTitleForSearch(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Devuelve el enlace externo de referencia según el formato:
 * - Películas -> FilmAffinity España
 * - Series -> IMDb (filtrado a series de TV)
 * - Videojuegos / Audiolibros -> null
 */
export function getCriticReferenceLink(item: MediaItem): CriticReferenceLink | null {
  if (item.type === 'movie') {
    const query = cleanTitleForSearch(item.title) || item.title.trim();
    const url =
      item.filmAffinityUrl ||
      `https://www.filmaffinity.com/es/search.php?stype=title&stext=${encodeURIComponent(query)}`;
    return {
      source: 'FilmAffinity',
      shortSource: 'FA',
      label: 'Ver en FilmAffinity',
      url,
    };
  }
  if (item.type === 'series') {
    const baseTitle = item.originalTitle || item.title;
    const query = cleanTitleForSearch(baseTitle) || baseTitle.trim();
    const url =
      item.imdbUrl ||
      `https://www.imdb.com/find/?q=${encodeURIComponent(query)}&s=tt&ttype=tv`;
    return {
      source: 'IMDb',
      shortSource: 'IMDb',
      label: 'Ver en IMDb',
      url,
    };
  }
  return null;
}

export function formatScoreEs(score: number): string {
  return score.toFixed(1).replace('.', ',');
}

export function formatDuration(minutes?: number): string {
  if (!minutes || minutes <= 0) return 'Duración sin definir';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export function getProgressSummary(item: MediaItem): {
  label: string;
  percent: number;
} {
  if (item.status === 'terminado') {
    if (item.type === 'movie') return { label: 'Vista', percent: 100 };
    if (item.type === 'audiobook') return { label: 'Escuchado', percent: 100 };
    if (item.type === 'game') return { label: 'Completado', percent: 100 };
    return { label: 'Terminada', percent: 100 };
  }

  if (item.status === 'descartado') {
    return { label: 'No me interesa (descartada)', percent: 0 };
  }

  if (item.status === 'sin_registrar') {
    return { label: 'Sin historial registrado', percent: 0 };
  }

  if (item.type === 'series' && item.seriesProgress) {
    const { season, episode, totalEpisodes } = item.seriesProgress;
    if (item.status === 'pendiente') {
      return {
        label: totalEpisodes ? `Pendiente · ${totalEpisodes} ep.` : 'Pendiente',
        percent: 0,
      };
    }
    const approxDone = Math.max(1, (season - 1) * 8 + episode);
    const pct = totalEpisodes ? Math.min(96, Math.round((approxDone / totalEpisodes) * 100)) : 35;
    return {
      label: `T${season} · E${String(episode).padStart(2, '0')}`,
      percent: pct,
    };
  }

  if (item.type === 'movie') {
    const watched = item.movieProgress?.watchedMinutes || 0;
    const total = item.durationMinutes || 0;
    if (item.status === 'empezado' && watched > 0 && total > 0) {
      const pct = Math.min(98, Math.round((watched / total) * 100));
      return { label: `${watched} / ${total} min`, percent: pct };
    }
    return {
      label: total ? `Pendiente · ${formatDuration(total)}` : 'Pendiente',
      percent: item.status === 'empezado' ? 25 : 0,
    };
  }

  if (item.type === 'game' && item.gameProgress) {
    const { percent, hoursPlayed, estimatedHours } = item.gameProgress;
    if (item.status === 'empezado') {
      const pct =
        typeof percent === 'number'
          ? percent
          : hoursPlayed && estimatedHours
            ? Math.min(98, Math.round((hoursPlayed / estimatedHours) * 100))
            : 25;
      const hrsText = hoursPlayed ? ` · ${hoursPlayed} h` : '';
      return { label: `${pct}%${hrsText}`, percent: pct };
    }
    return {
      label: estimatedHours ? `Pendiente · ~${estimatedHours} h` : 'Pendiente',
      percent: 0,
    };
  }

  if (item.type === 'audiobook' && item.audiobookProgress) {
    const { listenedMinutes = 0, totalMinutes = item.durationMinutes || 0 } = item.audiobookProgress;
    if (item.status === 'empezado' && totalMinutes > 0) {
      const pct = Math.min(98, Math.round((listenedMinutes / totalMinutes) * 100));
      return {
        label: `${formatDuration(listenedMinutes)} / ${formatDuration(totalMinutes)}`,
        percent: pct,
      };
    }
    return {
      label: totalMinutes ? `Pendiente · ${formatDuration(totalMinutes)}` : 'Pendiente',
      percent: item.status === 'empezado' ? 20 : 0,
    };
  }

  return { label: item.status === 'empezado' ? 'En curso' : 'Pendiente', percent: item.status === 'empezado' ? 30 : 0 };
}

export function matchesTimeWindow(item: MediaItem, timeWindow: TimeWindowId): boolean {
  if (timeWindow === 'cualquiera') return true;
  const session = getEffectiveSessionMinutes(item);
  if (timeWindow === 'corto') return session <= 58;
  if (timeWindow === 'medio') return session >= 40 && session <= 130;
  if (timeWindow === 'largo') return session >= 100 && session <= 210;
  if (timeWindow === 'maraton') {
    if (item.type === 'movie') return (item.durationMinutes || 0) >= 120;
    return true;
  }
  return true;
}

export function scoreItemForContext(
  item: MediaItem,
  profile: TasteProfile,
  mood: MoodId,
  timeWindow: TimeWindowId,
  preferredType: MediaType | 'all' = 'all'
): RecommendationResult {
  let score = 38;
  const reasons: string[] = [];
  const fitTags: string[] = [];

  // Nunca priorizar algo ya terminado o descartado en recomendaciones activas
  if (item.status === 'descartado') {
    score -= 120;
  } else if (item.status === 'terminado') {
    score -= 90;
  }

  // Impulso natural si ya está empezado o guardado en tu propia biblioteca
  if (item.isDiscovery) {
    score += 4;
    fitTags.push('Sugerencia editorial');
  } else if (item.status === 'empezado') {
    score += 18;
    fitTags.push('Ya empezado');
    reasons.push('Ya la tienes en marcha en tu biblioteca, perfecta para retomarla sin perder el hilo.');
  } else if (item.status === 'pendiente') {
    score += 14;
    fitTags.push('En tus pendientes');
  } else if (item.status === 'sin_registrar') {
    score += 6;
    fitTags.push('Sin registrar aún');
  }

  // Coincidencia de tipo seleccionado
  if (preferredType !== 'all') {
    if (item.type === preferredType) {
      score += 18;
    } else {
      score -= 40;
    }
  }

  // Coincidencia de ánimo
  if (mood !== 'cualquiera') {
    if (item.moods.includes(mood)) {
      score += 24;
      fitTags.push('Encaja con tu ánimo');
    } else {
      score -= 12;
    }
  }

  // Coincidencia de tiempo disponible
  const sessionMins = getEffectiveSessionMinutes(item);
  if (timeWindow !== 'cualquiera') {
    if (matchesTimeWindow(item, timeWindow)) {
      score += 20;
      fitTags.push(`~${formatDuration(sessionMins)}`);
      if (item.type === 'series') {
        reasons.push(`Un episodio ronda los ${sessionMins} min, encajando con el tiempo que tienes.`);
      } else if (item.type === 'movie') {
        reasons.push(`Dura ${formatDuration(sessionMins)}, ideal para tu ventana disponible.`);
      } else {
        reasons.push(`Se disfruta muy bien en sesiones de ~${sessionMins} min.`);
      }
    } else {
      score -= 22;
    }
  }

  // Géneros favoritos del perfil
  const matchedGenres = item.genres.filter((g) =>
    profile.favoriteGenres.some((fav) => fav.toLowerCase() === g.toLowerCase())
  );
  if (matchedGenres.length > 0) {
    score += Math.min(20, matchedGenres.length * 8);
    fitTags.push(matchedGenres[0]);
  }

  // Regla de oro del usuario:
  // - Películas: nota verificada de FilmAffinity
  // - Series: nota verificada de IMDb
  if (item.type === 'movie' && profile.preferHighFilmAffinityForMovies) {
    if (item.filmAffinityVerified && typeof item.filmAffinityScore === 'number') {
      if (item.filmAffinityScore >= 8.0) {
        score += 22;
        fitTags.push(`FilmAffinity ${formatScoreEs(item.filmAffinityScore)}`);
        reasons.push(
          `Cuenta con un ${formatScoreEs(item.filmAffinityScore)} verificado en FilmAffinity, muy alineado con tu listón para cine.`
        );
      } else if (item.filmAffinityScore >= 7.4) {
        score += 14;
        fitTags.push(`FilmAffinity ${formatScoreEs(item.filmAffinityScore)}`);
        reasons.push(
          `Tiene una nota verificada de ${formatScoreEs(item.filmAffinityScore)} en FilmAffinity y una propuesta cuidada.`
        );
      } else if (item.filmAffinityScore >= 7.0) {
        score += 8;
        fitTags.push(`FilmAffinity ${formatScoreEs(item.filmAffinityScore)}`);
      }
    }
  }

  if (item.type === 'series' && profile.preferHighImdbForSeries) {
    if (item.imdbVerified && typeof item.imdbScore === 'number') {
      if (item.imdbScore >= 8.5) {
        score += 24;
        fitTags.push(`IMDb ${formatScoreEs(item.imdbScore)}`);
        reasons.push(
          `Alcanza un ${formatScoreEs(item.imdbScore)} verificado en IMDb, a la altura de las series de referencia que disfrutas.`
        );
      } else if (item.imdbScore >= 8.0) {
        score += 16;
        fitTags.push(`IMDb ${formatScoreEs(item.imdbScore)}`);
        reasons.push(
          `Tiene un sólido ${formatScoreEs(item.imdbScore)} verificado en IMDb y una trama muy bien armada.`
        );
      }
    }
  }

  // Valoración visual / fotografía / dirección de arte / narrativa
  if (item.visualCraft && (profile.valuesCinematography || profile.valuesArtDirection)) {
    score += 10;
    reasons.push(item.visualCraft);
  }

  // Honestidad epistémica: nunca afirmar que el usuario NO vio una película/serie sin registrar
  if ((item.type === 'movie' || item.type === 'series') && item.status === 'sin_registrar') {
    reasons.push(
      'Todavía no aparece registrada en tu historial: si ya la viste, puedes marcarla en un toque y paso a la siguiente propuesta.'
    );
  } else if (item.isDiscovery) {
    reasons.push(
      item.type === 'game'
        ? 'No figura en tu lista de juegos registrados: puedes marcarlo como jugado o guardarlo en pendientes en un toque.'
        : 'No figura en tu lista de audiolibros registrados: puedes marcarlo como escuchado o guardarlo en pendientes en un toque.'
    );
  }

  // Construir titular natural
  const headline = buildHeadline(item, matchedGenres, mood);

  return {
    item,
    score: Math.max(0, Math.round(score)),
    headline,
    reasons: reasons.slice(0, 3),
    fitTags: Array.from(new Set(fitTags)).slice(0, 4),
  };
}

function buildHeadline(item: MediaItem, matchedGenres: string[], mood: MoodId): string {
  if (item.status === 'empezado') {
    if (item.type === 'series' && item.seriesProgress) {
      return `Retoma en T${item.seriesProgress.season} · E${String(item.seriesProgress.episode).padStart(2, '0')} y sigue el pulso de la trama`;
    }
    if (item.type === 'audiobook') {
      return 'Ponte los auriculares y continúa tu escucha donde la dejaste';
    }
    if (item.type === 'game') {
      return 'Vuelve a la partida y sigue tirando del hilo';
    }
    return 'Tienes esta película a medias: buen momento para terminarla';
  }

  if (mood === 'atmosferico_visual') {
    return 'Fotografía y dirección de arte para disfrutar en pantalla grande';
  }
  if (mood === 'scifi_cerebral') {
    return 'Ciencia ficción inteligente con misterio de los que dejan pensando';
  }
  if (mood === 'misterio_tenso') {
    return 'Tensión medida, pistas precisas y narrativa sin artificios';
  }
  if (matchedGenres.length > 0) {
    return `Encaja en tu radar de ${matchedGenres.slice(0, 2).join(' y ').toLowerCase()}`;
  }
  return 'Propuesta afinada según tu perfil y tiempo disponible';
}

function stableCirclePos(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 1000;
}

function diversifyCoverOrder(items: MediaItem[]): MediaItem[] {
  const picked: MediaItem[] = [];
  const deferred: MediaItem[] = [];
  const usedCovers = new Set<string>();

  for (const item of items) {
    if (!item.coverImage || !usedCovers.has(item.coverImage)) {
      picked.push(item);
      if (item.coverImage) usedCovers.add(item.coverImage);
    } else {
      deferred.push(item);
    }
  }
  return [...picked, ...deferred];
}

/**
 * Selecciona `count` títulos rotando por rondas sin repetir los mostrados recientemente:
 * - Dentro de la misma ronda (`slot` y `seenCycleIds` sin cambios), marcar una obra mantiene las demás fijas y solo rellena su hueco.
 * - Al avanzar de ronda («Rotar ahora» o tras 2 h sin actividad), prioriza SIEMPRE obras no vistas en la vuelta actual.
 * - Solo cuando se completa la vuelta entera vuelven obras anteriores no marcadas, evitando repetir la ronda inmediatamente anterior.
 * - Prioriza portadas visualmente distintas (`coverImage`) dentro de la misma fila.
 */
export function selectDiverseRotatedItems(
  items: MediaItem[],
  count: number,
  slot: number,
  seenCycleIds: string[] = []
): MediaItem[] {
  if (items.length <= count) {
    // Nunca reordenar en el sitio las mismas tarjetas cuando no quedan otras sugerencias
    return diversifyCoverOrder(items);
  }

  const seenIndex = new Map<string, number>();
  seenCycleIds.forEach((id, idx) => {
    if (!seenIndex.has(id)) seenIndex.set(id, idx);
  });

  const cursor = ((slot % 1000) * 167) % 1000;
  const sortByCircle = (arr: MediaItem[]) =>
    [...arr].sort((a, b) => {
      const da = (stableCirclePos(a.id) - cursor + 1000) % 1000;
      const db = (stableCirclePos(b.id) - cursor + 1000) % 1000;
      return da - db;
    });

  // 1. Priorizar SIEMPRE obras que todavía no han aparecido en esta vuelta del ciclo
  const unseen = sortByCircle(items.filter((it) => !seenIndex.has(it.id)));

  // 2. Si faltan para completar `count`, rellenar con las que salieron hace más rondas (más antiguas primero)
  const seenOldestFirst = items
    .filter((it) => seenIndex.has(it.id))
    .sort((a, b) => (seenIndex.get(a.id) ?? 0) - (seenIndex.get(b.id) ?? 0));

  const picked: MediaItem[] = [];
  const deferredUnseen: MediaItem[] = [];
  const deferredSeen: MediaItem[] = [];
  const usedCovers = new Set<string>();

  const takeUniqueCovers = (pool: MediaItem[], deferredBucket: MediaItem[]) => {
    for (const item of pool) {
      if (picked.length >= count) break;
      if (!item.coverImage || !usedCovers.has(item.coverImage)) {
        picked.push(item);
        if (item.coverImage) usedCovers.add(item.coverImage);
      } else {
        deferredBucket.push(item);
      }
    }
  };

  // Primero no vistas con portadas distintas
  takeUniqueCovers(unseen, deferredUnseen);
  // Si aún faltan huecos, usar el resto de no vistas antes de repetir alguna ya vista
  for (const item of deferredUnseen) {
    if (picked.length >= count) break;
    picked.push(item);
  }
  // Solo si ya no quedan suficientes no vistas, completar con las vistas hace más tiempo
  if (picked.length < count) {
    takeUniqueCovers(seenOldestFirst, deferredSeen);
  }
  for (const item of deferredSeen) {
    if (picked.length >= count) break;
    picked.push(item);
  }

  return picked;
}

/**
 * Calcula el siguiente estado de `seenCycleIds` al rotar una estantería:
 * - Si no hay más obras elegibles que `count`, devuelve `rotated: false` (evita barajar en falso las mismas tarjetas).
 * - Si aún quedan obras sin ver en la vuelta actual, añade las actuales a `seenCycleIds`.
 * - Si ya se mostraron todas, inicia una vuelta nueva conservando solo las actuales como vistas para no repetir la última ronda.
 */
export function advanceShelfCycle(
  prevSeenIds: string[],
  currentVisibleIds: string[],
  eligibleIds: string[],
  count: number
): {
  nextSeenIds: string[];
  rotated: boolean;
  cycleRestarted: boolean;
  remainingUnseenAfter: number;
} {
  if (eligibleIds.length <= count) {
    return {
      nextSeenIds: prevSeenIds.filter((id) => eligibleIds.includes(id)),
      rotated: false,
      cycleRestarted: false,
      remainingUnseenAfter: 0,
    };
  }

  const eligibleSet = new Set(eligibleIds);
  const mergedSet = new Set<string>();
  const merged: string[] = [];

  for (const id of [...prevSeenIds, ...currentVisibleIds]) {
    if (eligibleSet.has(id) && !mergedSet.has(id)) {
      mergedSet.add(id);
      merged.push(id);
    }
  }

  const unseenCount = eligibleIds.filter((id) => !mergedSet.has(id)).length;
  if (unseenCount > 0) {
    return {
      nextSeenIds: merged,
      rotated: true,
      cycleRestarted: false,
      remainingUnseenAfter: unseenCount,
    };
  }

  // Se completó la vuelta entera: empezamos una nueva recordando únicamente las que estaban en pantalla ahora mismo
  const freshSeen = currentVisibleIds.filter((id) => eligibleSet.has(id));
  const freshSet = new Set(freshSeen);
  return {
    nextSeenIds: freshSeen,
    rotated: true,
    cycleRestarted: true,
    remainingUnseenAfter: eligibleIds.filter((id) => !freshSet.has(id)).length,
  };
}

export function isAllowedByMovieAge(item: MediaItem, profile: TasteProfile): boolean {
  if (typeof item.year !== 'number') return true;
  // Aplicar el límite de antigüedad a sugerencias y obras sin registrar
  // (si el usuario guarda una obra antigua manualmente como pendiente/empezada, se respeta)
  const isUnownedOrSuggestion = item.isDiscovery || item.isSample || item.status === 'sin_registrar';
  if (!isUnownedOrSuggestion) return true;

  const currentYear = new Date().getFullYear();

  if (item.type === 'movie') {
    if (!profile.maxMovieAgeYears || profile.maxMovieAgeYears <= 0) return true;
    return item.year >= currentYear - profile.maxMovieAgeYears;
  }

  if (item.type === 'series') {
    const maxSeriesAge = profile.maxSeriesAgeYears ?? 5;
    if (maxSeriesAge <= 0) return true;
    return item.year >= currentYear - maxSeriesAge;
  }

  return true;
}

export function getTonightRecommendations(
  items: MediaItem[],
  profile: TasteProfile,
  mood: MoodId,
  timeWindow: TimeWindowId,
  preferredType: MediaType | 'all' = 'all',
  excludeIds: string[] = []
): RecommendationResult[] {
  const candidates = items.filter(
    (item) =>
      item.status !== 'terminado' &&
      item.status !== 'descartado' &&
      isAllowedByMovieAge(item, profile) &&
      !excludeIds.includes(item.id)
  );

  const shouldDeferAudiobooks =
    preferredType === 'all' && mood !== 'escucha_relajada' && profile.limitAudiobooksInHero;

  const scored = candidates
    .map((item) => {
      const res = scoreItemForContext(item, profile, mood, timeWindow, preferredType);
      if (shouldDeferAudiobooks && item.type === 'audiobook' && item.status !== 'empezado') {
        return { ...res, score: Math.max(0, res.score - 24) };
      }
      return res;
    })
    .sort((a, b) => b.score - a.score);

  if (!shouldDeferAudiobooks) {
    return scored;
  }

  // En modo general («Todo»), priorizar películas, series y videojuegos y espaciar los audiolibros (solo ocasionales)
  const primary = scored.filter((r) => r.item.type !== 'audiobook');
  const audiobooks = scored.filter((r) => r.item.type === 'audiobook');
  if (primary.length === 0 || audiobooks.length === 0) return scored;

  const mixed: RecommendationResult[] = [];
  let aIdx = 0;
  primary.forEach((entry, idx) => {
    mixed.push(entry);
    if ((idx + 1) % 6 === 0 && aIdx < audiobooks.length) {
      mixed.push(audiobooks[aIdx++]);
    }
  });
  while (aIdx < audiobooks.length) {
    mixed.push(audiobooks[aIdx++]);
  }
  return mixed;
}

export function pickSurpriseRecommendation(
  items: MediaItem[],
  profile: TasteProfile,
  mood: MoodId,
  timeWindow: TimeWindowId,
  preferredType: MediaType | 'all' = 'all',
  lastId?: string
): RecommendationResult | null {
  const ranked = getTonightRecommendations(
    items,
    profile,
    mood,
    timeWindow,
    preferredType,
    lastId ? [lastId] : []
  );

  if (ranked.length === 0) {
    const fallback = getTonightRecommendations(items, profile, 'cualquiera', 'cualquiera', preferredType);
    return fallback[0] || null;
  }

  const shouldDeferAudiobooks =
    preferredType === 'all' && mood !== 'escucha_relajada' && profile.limitAudiobooksInHero;

  let selectionSource = ranked;
  if (shouldDeferAudiobooks) {
    const primary = ranked.filter((r) => r.item.type !== 'audiobook');
    const audiobooks = ranked.filter((r) => r.item.type === 'audiobook');
    if (primary.length > 0) {
      // ~88 % cine/series/juegos y ~12 % audiolibro ocasional
      selectionSource = audiobooks.length > 0 && Math.random() < 0.12 ? audiobooks : primary;
    }
  }

  // Selección ponderada entre el top 8 para que siempre sea relevante pero sorprendente
  const pool = selectionSource.slice(0, Math.min(8, selectionSource.length));
  const totalWeight = pool.reduce((sum, entry, idx) => sum + Math.max(10, entry.score - idx * 4), 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= Math.max(10, pool[i].score - i * 4);
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

export function applyLibraryFilters(
  items: MediaItem[],
  filters: FilterState,
  profile: TasteProfile
): MediaItem[] {
  const q = filters.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filters.hideSamples && item.isSample) return false;
    if (filters.type !== 'all' && item.type !== filters.type) return false;
    if (filters.status !== 'all' && item.status !== filters.status) return false;

    if (filters.genre && filters.genre !== 'all') {
      const hasGenre = item.genres.some((g) => g.toLowerCase() === filters.genre.toLowerCase());
      if (!hasGenre) return false;
    }

    if (filters.mood !== 'cualquiera' && !item.moods.includes(filters.mood)) {
      return false;
    }

    if (filters.duration !== 'cualquiera' && !matchesTimeWindow(item, filters.duration)) {
      return false;
    }

    if (filters.platform && filters.platform !== 'all') {
      if ((item.platform || '').toLowerCase() !== filters.platform.toLowerCase()) return false;
    }

    if (filters.minRating > 0) {
      const critic = getPrimaryCriticScore(item)?.score ?? 0;
      const personal = item.personalRating ?? 0;
      if (Math.max(critic, personal) < filters.minRating) return false;
    }

    if (q) {
      const haystack = [
        item.title,
        item.originalTitle,
        item.creator,
        item.platform,
        item.description,
        item.notes,
        ...item.genres,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (filters.sortBy === 'title_asc') {
      return a.title.localeCompare(b.title, 'es');
    }
    if (filters.sortBy === 'recent') {
      return (b.dateAdded || '').localeCompare(a.dateAdded || '');
    }
    if (filters.sortBy === 'duration_asc') {
      return getEffectiveSessionMinutes(a) - getEffectiveSessionMinutes(b);
    }
    if (filters.sortBy === 'personal_desc') {
      return (b.personalRating ?? -1) - (a.personalRating ?? -1);
    }
    if (filters.sortBy === 'critic_desc') {
      const scoreA = getPrimaryCriticScore(a)?.score ?? -1;
      const scoreB = getPrimaryCriticScore(b)?.score ?? -1;
      return scoreB - scoreA;
    }
    // recommended
    const recA = scoreItemForContext(a, profile, filters.mood, filters.duration, filters.type).score;
    const recB = scoreItemForContext(b, profile, filters.mood, filters.duration, filters.type).score;
    return recB - recA;
  });

  return sorted;
}
