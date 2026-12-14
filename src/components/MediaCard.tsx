import { BookmarkPlus, Check, Heart, Star } from 'lucide-react';
import { MEDIA_TYPE_META, STATUS_LABELS } from '../data/sampleCatalog';
import type { MediaItem } from '../types/media';
import {
  formatDuration,
  formatScoreEs,
  getEffectiveSessionMinutes,
  getPrimaryCriticScore,
  getProgressSummary,
} from '../utils/recommendations';
import { PosterArt } from './PosterArt';

interface MediaCardProps {
  item: MediaItem;
  showTypeTag?: boolean;
  onSelect: (item: MediaItem) => void;
  onQuickAction: (item: MediaItem, action: 'seen' | 'liked' | 'save') => void;
}

export function MediaCard({ item, showTypeTag = false, onSelect, onQuickAction }: MediaCardProps) {
  const critic = getPrimaryCriticScore(item);
  const progress = getProgressSummary(item);
  const isUnknownMovieOrSeries =
    (item.type === 'movie' || item.type === 'series') && item.status === 'sin_registrar';

  return (
    <article className="media-card">
      <div
        className="media-card-poster"
        onClick={() => onSelect(item)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onSelect(item)}
      >
        <PosterArt item={item} />

        <div className="poster-overlay-top">
          <span className={`status-badge ${item.status}`}>
            {item.status === 'terminado' && item.type === 'movie'
              ? 'Vista'
              : STATUS_LABELS[item.status]}
          </span>
          {item.isSample && <span className="poster-sample-pill">Ejemplo</span>}
        </div>

        <div className="poster-overlay-bottom">
          <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
            {critic && (
              <span
                className={`score-badge ${critic.shortSource === 'FA' ? 'score-fa' : 'score-imdb'}`}
                title={`Nota verificada en ${critic.source}`}
              >
                {critic.shortSource} {formatScoreEs(critic.score)}
              </span>
            )}
            {typeof item.personalRating === 'number' && (
              <span className="score-badge score-personal" title="Tu valoración">
                <Star size={11} fill="currentColor" />
                {formatScoreEs(item.personalRating)}
              </span>
            )}
          </div>

          {showTypeTag && (
            <span
              className="status-badge"
              style={{ fontSize: '0.62rem', padding: '2px 6px' }}
            >
              {MEDIA_TYPE_META[item.type].label}
            </span>
          )}
        </div>
      </div>

      {item.status === 'empezado' && (
        <div className="card-progress-track" aria-label={`Progreso ${progress.percent}%`}>
          <div className="card-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      )}

      <div className="media-card-body">
        <h3 className="media-card-title" onClick={() => onSelect(item)}>
          {item.title}
        </h3>

        <div className="media-card-meta">
          {item.year && <span>{item.year}</span>}
          {item.platform && (
            <>
              {item.year && <span>·</span>}
              <span>{item.platform}</span>
            </>
          )}
          <span>·</span>
          <span>
            {item.type === 'series'
              ? `${formatDuration(getEffectiveSessionMinutes(item))}/ep`
              : formatDuration(item.durationMinutes)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {item.genres.slice(0, 2).map((genre) => (
            <span key={genre} className="tag-pill">
              {genre}
            </span>
          ))}
        </div>

        <div className="media-card-progress-text">{progress.label}</div>

        {isUnknownMovieOrSeries && (
          <div className="card-quick-triage" aria-label="Registrar historial en un toque">
            <button
              type="button"
              className="triage-btn"
              onClick={() => onQuickAction(item, 'seen')}
              title="Marcar como ya vista"
            >
              <Check size={12} />
              <span>Ya la vi</span>
            </button>
            <button
              type="button"
              className="triage-btn love"
              onClick={() => onQuickAction(item, 'liked')}
              title="Marcar como vista y que te gustó"
            >
              <Heart size={12} />
              <span>Me gustó</span>
            </button>
            <button
              type="button"
              className="triage-btn save"
              onClick={() => onQuickAction(item, 'save')}
              title="Guardar en pendientes"
            >
              <BookmarkPlus size={12} />
              <span>Guardar</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
