import { Ban, BookmarkPlus, Check, ExternalLink, Heart, Star } from 'lucide-react';
import { MEDIA_TYPE_META, STATUS_LABELS } from '../data/sampleCatalog';
import type { MediaItem } from '../types/media';
import {
  formatDuration,
  formatScoreEs,
  getCriticReferenceLink,
  getEffectiveSessionMinutes,
  getPrimaryCriticScore,
  getProgressSummary,
} from '../utils/recommendations';
import { PosterArt } from './PosterArt';

interface MediaCardProps {
  item: MediaItem;
  showTypeTag?: boolean;
  onSelect: (item: MediaItem) => void;
  onQuickAction: (item: MediaItem, action: 'seen' | 'liked' | 'save' | 'dismiss') => void;
}

export function MediaCard({ item, showTypeTag = false, onSelect, onQuickAction }: MediaCardProps) {
  const critic = getPrimaryCriticScore(item);
  const refLink = getCriticReferenceLink(item);
  const progress = getProgressSummary(item);
  const showQuickRegister =
    Boolean(item.isDiscovery) ||
    ((item.type === 'movie' || item.type === 'series') && item.status === 'sin_registrar');
  const doneLabel =
    item.type === 'game' ? 'Ya lo jugué' : item.type === 'audiobook' ? 'Ya lo escuché' : 'Ya la vi';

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
          <span className={`status-badge ${item.isDiscovery ? 'sin_registrar' : item.status}`}>
            {item.isDiscovery
              ? 'Descubrir'
              : item.status === 'terminado' && item.type === 'movie'
                ? 'Vista'
                : STATUS_LABELS[item.status]}
          </span>
          {item.isSample && <span className="poster-sample-pill">Ejemplo</span>}
        </div>

        <div className="poster-overlay-bottom">
          <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
            {critic &&
              (refLink ? (
                <a
                  href={refLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`score-badge ${critic.shortSource === 'FA' ? 'score-fa' : 'score-imdb'}`}
                  title={`Abrir en ${refLink.source} (nota verificada: ${formatScoreEs(critic.score)})`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span>
                    {critic.shortSource} {formatScoreEs(critic.score)}
                  </span>
                  <ExternalLink size={10} />
                </a>
              ) : (
                <span
                  className={`score-badge ${critic.shortSource === 'FA' ? 'score-fa' : 'score-imdb'}`}
                  title={`Nota verificada en ${critic.source}`}
                >
                  {critic.shortSource} {formatScoreEs(critic.score)}
                </span>
              ))}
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

        {showQuickRegister ? (
          <div className="card-quick-triage" aria-label="Registrar historial en un toque">
            <button
              type="button"
              className="triage-btn"
              onClick={() => onQuickAction(item, 'seen')}
              title={`Marcar como «${doneLabel}»`}
            >
              <Check size={12} />
              <span>{doneLabel}</span>
            </button>
            <button
              type="button"
              className="triage-btn love"
              onClick={() => onQuickAction(item, 'liked')}
              title="Registrar como completada y que te gustó"
            >
              <Heart size={12} />
              <span>Me gustó</span>
            </button>
            <button
              type="button"
              className="triage-btn save"
              onClick={() => onQuickAction(item, 'save')}
              title="Guardar en pendientes de tu biblioteca"
            >
              <BookmarkPlus size={12} />
              <span>Guardar</span>
            </button>
            <button
              type="button"
              className="triage-btn dismiss"
              onClick={() => onQuickAction(item, 'dismiss')}
              title="Descartar: no creo que me vaya a gustar (dejar de sugerir)"
            >
              <Ban size={12} />
              <span>No me interesa</span>
            </button>
            {refLink && (
              <a
                href={refLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`card-ref-link ${refLink.shortSource === 'FA' ? 'fa' : 'imdb'}`}
                onClick={(e) => e.stopPropagation()}
                title={`Abrir «${item.title}» en ${refLink.source}`}
              >
                <span>{refLink.label}</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        ) : (
          refLink && (
            <div style={{ marginTop: 'auto', paddingTop: 8 }}>
              <a
                href={refLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`card-ref-link ${refLink.shortSource === 'FA' ? 'fa' : 'imdb'}`}
                style={{ width: '100%' }}
                onClick={(e) => e.stopPropagation()}
                title={`Abrir «${item.title}» en ${refLink.source}`}
              >
                <span>{refLink.label}</span>
                <ExternalLink size={12} />
              </a>
            </div>
          )
        )}
      </div>
    </article>
  );
}
