import type { MediaItem, TasteProfile } from '../types/media';

const STORAGE_KEYS = {
  ITEMS: 'planazo_items_v1',
  TASTE: 'planazo_taste_v1',
  BANNER_DISMISSED: 'planazo_sample_banner_dismissed_v1',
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
