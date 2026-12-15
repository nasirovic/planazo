export type MediaType = 'movie' | 'series' | 'game' | 'audiobook';

export type MediaStatus = 'sin_registrar' | 'pendiente' | 'empezado' | 'terminado' | 'descartado';

export type MoodId =
  | 'cualquiera'
  | 'misterio_tenso'
  | 'scifi_cerebral'
  | 'atmosferico_visual'
  | 'trama_profunda'
  | 'inmersivo_largo'
  | 'escucha_relajada';

export type TimeWindowId =
  | 'cualquiera'
  | 'corto'       // <= 55 min
  | 'medio'       // 55 - 125 min
  | 'largo'       // 125 - 210 min
  | 'maraton';    // > 210 min o campaña/audiolibro largo

export interface SeriesProgress {
  season: number;
  episode: number;
  totalSeasons?: number;
  totalEpisodes?: number;
  episodeMinutes?: number;
}

export interface MovieProgress {
  watchedMinutes?: number;
}

export interface GameProgress {
  percent?: number;
  hoursPlayed?: number;
  estimatedHours?: number;
}

export interface AudiobookProgress {
  listenedMinutes?: number;
  totalMinutes?: number;
  narrator?: string;
}

export interface MediaItem {
  id: string;
  title: string;
  originalTitle?: string;
  type: MediaType;
  year?: number;
  creator?: string; // Director, creador, estudio o autor
  genres: string[];
  moods: MoodId[];
  status: MediaStatus;
  liked?: boolean;
  /** Duración de una sesión típica o total en minutos (película: total; serie: episodio; juego/audiolibro: total) */
  durationMinutes?: number;
  /** Duración recomendada para una sesión individual (útil para series, juegos y audiolibros) */
  sessionMinutes?: number;
  platform?: string;
  description: string;
  visualCraft?: string; // Destacado de fotografía / dirección de arte / narrativa
  coverImage?: string;
  posterTone?: 'crimson' | 'slate' | 'amber' | 'monochrome' | 'emerald' | 'copper';
  /** Nota personal del usuario (1 a 10) */
  personalRating?: number | null;
  /** Nota verificada de FilmAffinity (solo si se conoce con alta confianza, nunca inventada) */
  filmAffinityScore?: number | null;
  filmAffinityVerified?: boolean;
  /** Enlace directo opcional a la ficha de FilmAffinity */
  filmAffinityUrl?: string;
  /** Nota verificada de IMDb (referencia principal para series, solo si se conoce con alta confianza) */
  imdbScore?: number | null;
  imdbVerified?: boolean;
  /** Enlace directo opcional a la ficha de IMDb */
  imdbUrl?: string;
  notes?: string;
  dateAdded: string; // ISO date
  dateCompleted?: string;
  /** Marca temporal ISO de la última modificación para sincronización multidispositivo */
  updatedAt?: string;
  movieProgress?: MovieProgress;
  seriesProgress?: SeriesProgress;
  gameProgress?: GameProgress;
  audiobookProgress?: AudiobookProgress;
  /** Indica claramente si proviene del catálogo de ejemplo inicial */
  isSample?: boolean;
  /** Sugerencia del motor de descubrimiento aún no añadida a las bibliotecas del usuario */
  isDiscovery?: boolean;
}

export interface SyncConfig {
  token: string;
  gistId: string;
  username?: string;
  deviceId: string;
  autoSync: boolean;
  lastSyncedAt?: string;
}

export type SyncStatus = 'disconnected' | 'synced' | 'syncing' | 'pending' | 'error';

export interface CloudSyncPayload {
  app: 'Planazo';
  version: 2;
  updatedAt: string;
  deviceId: string;
  items: MediaItem[];
  tasteProfile: TasteProfile;
  deletedIds: Record<string, string>;
}

export interface TasteProfile {
  favoriteGenres: string[];
  referenceExamples: string[];
  valuesCinematography: boolean;
  valuesArtDirection: boolean;
  valuesStrongWriting: boolean;
  preferHighFilmAffinityForMovies: boolean;
  preferHighImdbForSeries: boolean;
  /** Antigüedad máxima en años para sugerencias automáticas de películas (0 = sin límite) */
  maxMovieAgeYears: number;
  /** Antigüedad máxima en años para sugerencias automáticas de series (0 = sin límite) */
  maxSeriesAgeYears: number;
  /** En sugerencias generales ("Todo"), prioriza cine/series/juegos y muestra audiolibros solo ocasionalmente */
  limitAudiobooksInHero: boolean;
  customNote: string;
}

export interface FilterState {
  search: string;
  type: MediaType | 'all';
  status: MediaStatus | 'all';
  genre: string;
  duration: TimeWindowId;
  mood: MoodId;
  platform: string;
  minRating: number; // 0 = cualquiera
  sortBy: 'recommended' | 'critic_desc' | 'personal_desc' | 'title_asc' | 'recent' | 'duration_asc';
  hideSamples: boolean;
}

export type ActiveView = 'home' | 'movie' | 'series' | 'game' | 'audiobook';

export interface RecommendationResult {
  item: MediaItem;
  score: number;
  headline: string;
  reasons: string[];
  fitTags: string[];
}

export type ImportFieldKey =
  | 'ignore'
  | 'title'
  | 'type'
  | 'status'
  | 'platform'
  | 'year'
  | 'creator'
  | 'genres'
  | 'duration'
  | 'dateCompleted'
  | 'personalRating'
  | 'filmAffinityScore'
  | 'imdbScore'
  | 'progress'
  | 'notes'
  | 'description';

export interface ParsedImportData {
  sourceName: string;
  format: 'csv' | 'excel' | 'json' | 'keep_json' | 'keep_text';
  headers: string[];
  rows: Record<string, string>[];
  suggestedType?: MediaType;
  suggestedPlatform?: string;
}

export interface ImportSummary {
  added: number;
  merged: number;
  skippedExact: number;
}
