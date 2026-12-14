import { Dices, RotateCcw, Search } from 'lucide-react';
import { MOOD_OPTIONS, TIME_OPTIONS } from '../data/sampleCatalog';
import type { FilterState, MediaStatus, MediaType, MoodId, TimeWindowId } from '../types/media';

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: Partial<FilterState>) => void;
  onReset: () => void;
  lockedType?: MediaType;
  genres: string[];
  platforms: string[];
  totalMatched: number;
  hasSamples: boolean;
  onSurpriseFromFilters: () => void;
}

export function FilterBar({
  filters,
  onChange,
  onReset,
  lockedType,
  genres,
  platforms,
  totalMatched,
  hasSamples,
  onSurpriseFromFilters,
}: FilterBarProps) {
  const hasActiveFilters =
    filters.search.trim() !== '' ||
    (!lockedType && filters.type !== 'all') ||
    filters.status !== 'all' ||
    filters.genre !== 'all' ||
    filters.duration !== 'cualquiera' ||
    filters.mood !== 'cualquiera' ||
    filters.platform !== 'all' ||
    filters.minRating > 0 ||
    filters.hideSamples;

  const ratingLabel =
    lockedType === 'movie'
      ? 'Nota mínima (FA)'
      : lockedType === 'series'
        ? 'Nota mínima (IMDb)'
        : 'Valoración mínima';

  return (
    <div className="filter-panel" role="region" aria-label="Filtros de biblioteca">
      <div className="filter-top-row">
        <div className="search-box">
          <Search size={16} />
          <input
            type="search"
            id="library-search-input"
            className="search-input"
            placeholder="Buscar por título, director, autor, estudio, plataforma o notas..."
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
          />
        </div>

        <button
          type="button"
          id="btn-filter-surprise"
          className="btn btn-primary btn-sm"
          onClick={onSurpriseFromFilters}
          disabled={totalMatched === 0}
        >
          <Dices size={15} />
          <span>Sorpresa con estos filtros</span>
        </button>

        {hasActiveFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
            <RotateCcw size={14} />
            <span>Limpiar</span>
          </button>
        )}
      </div>

      <div className="filter-selects">
        {!lockedType && (
          <div className="filter-field">
            <label htmlFor="filter-type">Tipo</label>
            <select
              id="filter-type"
              className="select-input"
              value={filters.type}
              onChange={(e) => onChange({ type: e.target.value as MediaType | 'all' })}
            >
              <option value="all">Todos los tipos</option>
              <option value="movie">Películas</option>
              <option value="series">Series</option>
              <option value="game">Videojuegos</option>
              <option value="audiobook">Audiolibros</option>
            </select>
          </div>
        )}

        <div className="filter-field">
          <label htmlFor="filter-status">Estado</label>
          <select
            id="filter-status"
            className="select-input"
            value={filters.status}
            onChange={(e) => onChange({ status: e.target.value as MediaStatus | 'all' })}
          >
            <option value="all">Todos los estados</option>
            <option value="empezado">Empezado</option>
            <option value="pendiente">Pendiente</option>
            <option value="terminado">Terminado / Visto</option>
            <option value="sin_registrar">Sin registrar (desconocido)</option>
            <option value="descartado">No me interesa (descartada)</option>
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-genre">Género</label>
          <select
            id="filter-genre"
            className="select-input"
            value={filters.genre}
            onChange={(e) => onChange({ genre: e.target.value })}
          >
            <option value="all">Todos los géneros</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-mood">Ánimo</label>
          <select
            id="filter-mood"
            className="select-input"
            value={filters.mood}
            onChange={(e) => onChange({ mood: e.target.value as MoodId })}
          >
            {MOOD_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-duration">Duración / sesión</label>
          <select
            id="filter-duration"
            className="select-input"
            value={filters.duration}
            onChange={(e) => onChange({ duration: e.target.value as TimeWindowId })}
          >
            {TIME_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id === 'cualquiera' ? 'Cualquier duración' : `${t.label} (${t.range})`}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-platform">Plataforma</label>
          <select
            id="filter-platform"
            className="select-input"
            value={filters.platform}
            onChange={(e) => onChange({ platform: e.target.value })}
          >
            <option value="all">Todas las plataformas</option>
            {platforms.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-rating">{ratingLabel}</label>
          <select
            id="filter-rating"
            className="select-input"
            value={filters.minRating}
            onChange={(e) => onChange({ minRating: Number(e.target.value) })}
          >
            <option value={0}>Cualquiera</option>
            <option value={7}>7,0 o más</option>
            <option value={7.5}>7,5 o más</option>
            <option value={8}>8,0 o más</option>
            <option value={8.5}>8,5 o más</option>
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-sort">Ordenar por</label>
          <select
            id="filter-sort"
            className="select-input"
            value={filters.sortBy}
            onChange={(e) => onChange({ sortBy: e.target.value as FilterState['sortBy'] })}
          >
            <option value="recommended">Afinidad contigo</option>
            <option value="critic_desc">Mayor nota crítica (FA / IMDb)</option>
            <option value="personal_desc">Tu valoración</option>
            <option value="duration_asc">Menor duración</option>
            <option value="recent">Más recientes</option>
            <option value="title_asc">Alfabético (A–Z)</option>
          </select>
        </div>
      </div>

      <div className="filter-footer">
        <span>
          Mostrando <strong style={{ color: 'var(--text-primary)' }}>{totalMatched}</strong>{' '}
          {totalMatched === 1 ? 'título' : 'títulos'}
        </span>

        {hasSamples && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={filters.hideSamples}
              onChange={(e) => onChange({ hideSamples: e.target.checked })}
            />
            <span>Ocultar contenido de ejemplo</span>
          </label>
        )}
      </div>
    </div>
  );
}
