import { useEffect, useState } from 'react';
import {
  Ban,
  BookmarkPlus,
  Check,
  Edit3,
  ExternalLink,
  Heart,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { MEDIA_TYPE_META, STATUS_LABELS } from '../data/sampleCatalog';
import type { MediaItem, MediaStatus } from '../types/media';
import {
  formatDuration,
  formatScoreEs,
  getCriticReferenceLink,
  getProgressSummary,
} from '../utils/recommendations';
import { PosterArt } from './PosterArt';

interface DetailModalProps {
  item: MediaItem | null;
  onClose: () => void;
  onUpdate: (updated: MediaItem) => void;
  onEdit: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
  onQuickAction: (item: MediaItem, action: 'seen' | 'liked' | 'save' | 'dismiss') => void;
}

export function DetailModal({
  item,
  onClose,
  onUpdate,
  onEdit,
  onDelete,
  onQuickAction,
}: DetailModalProps) {
  const [notesDraft, setNotesDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (item) {
      setNotesDraft(item.notes || '');
      setConfirmDelete(false);
    }
  }, [item]);

  if (!item) return null;

  const progress = getProgressSummary(item);
  const typeMeta = MEDIA_TYPE_META[item.type];
  const refLink = getCriticReferenceLink(item);
  const showQuickRegister =
    Boolean(item.isDiscovery) ||
    ((item.type === 'movie' || item.type === 'series') && item.status === 'sin_registrar');
  const doneLabel =
    item.type === 'game' ? 'Ya lo jugué' : item.type === 'audiobook' ? 'Ya lo escuché' : 'Ya la vi';
  const likedLabel =
    item.type === 'game'
      ? 'Lo jugué y me gustó'
      : item.type === 'audiobook'
        ? 'Lo escuché y me gustó'
        : 'La vi y me gustó';

  const commitPatch = (patch: Partial<MediaItem>) => {
    onUpdate({
      ...item,
      ...patch,
      isSample: false, // Al modificar o registrar progreso pasa a tu biblioteca personal
      isDiscovery: false,
    });
  };

  const handleStatusChange = (status: MediaStatus) => {
    const patch: Partial<MediaItem> = { status };
    if (status === 'terminado') {
      patch.dateCompleted = item.dateCompleted || new Date().toISOString().slice(0, 10);
      if (item.type === 'game') {
        patch.gameProgress = { ...item.gameProgress, percent: 100 };
      } else if (item.type === 'audiobook' && item.durationMinutes) {
        patch.audiobookProgress = {
          ...item.audiobookProgress,
          listenedMinutes: item.audiobookProgress?.totalMinutes || item.durationMinutes,
          totalMinutes: item.audiobookProgress?.totalMinutes || item.durationMinutes,
        };
      }
    }
    commitPatch(patch);
  };

  const stepSeries = (field: 'season' | 'episode', delta: number) => {
    const current = item.seriesProgress || { season: 1, episode: 1 };
    const nextVal = Math.max(1, (current[field] || 1) + delta);
    commitPatch({
      status: item.status === 'pendiente' || item.status === 'sin_registrar' ? 'empezado' : item.status,
      seriesProgress: { ...current, [field]: nextVal },
    });
  };

  const handleNotesSave = () => {
    commitPatch({ notes: notesDraft.trim() || undefined });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="tag-pill">{typeMeta.label}</span>
            <span className={`status-badge ${item.isDiscovery ? 'sin_registrar' : item.status}`}>
              {item.isDiscovery
                ? 'Sugerencia'
                : item.status === 'terminado' && item.type === 'movie'
                  ? 'Vista'
                  : STATUS_LABELS[item.status]}
            </span>
            {item.isSample && <span className="sample-tag">Contenido de ejemplo</span>}
            {item.isDiscovery && <span className="sample-tag">Sugerencia para descubrir</span>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!item.isDiscovery && (
              <button type="button" className="btn btn-sm" onClick={() => onEdit(item)}>
                <Edit3 size={14} />
                <span>Editar</span>
              </button>
            )}
            <button
              type="button"
              id="detail-modal-close"
              className="btn btn-icon btn-ghost"
              onClick={onClose}
              aria-label="Cerrar ficha"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          <div className="detail-grid">
            {/* Portada + resumen crítico */}
            <div>
              <div className="detail-poster-wrap">
                <PosterArt item={item} />
              </div>

              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {refLink && (
                  <a
                    href={refLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    id="detail-external-ref-btn"
                    className={`btn btn-sm ${refLink.shortSource === 'FA' ? 'btn-ref-fa' : 'btn-ref-imdb'}`}
                    style={{ width: '100%', justifyContent: 'center' }}
                    title={`Abrir «${item.title}» en ${refLink.source} (nueva pestaña)`}
                  >
                    <span>{refLink.label}</span>
                    <ExternalLink size={14} />
                  </a>
                )}

                {item.type === 'movie' && (
                  <div className="summary-bar" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>FilmAffinity</span>
                    {item.filmAffinityVerified && typeof item.filmAffinityScore === 'number' ? (
                      <span className="score-badge score-fa">FA {formatScoreEs(item.filmAffinityScore)}</span>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Sin nota verificada</span>
                    )}
                  </div>
                )}

                {item.type === 'series' && (
                  <>
                    <div className="summary-bar" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>IMDb (referencia)</span>
                      {item.imdbVerified && typeof item.imdbScore === 'number' ? (
                        <span className="score-badge score-imdb">IMDb {formatScoreEs(item.imdbScore)}</span>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Sin nota verificada</span>
                      )}
                    </div>
                    {item.filmAffinityVerified && typeof item.filmAffinityScore === 'number' && (
                      <div className="summary-bar" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>FilmAffinity</span>
                        <span className="score-badge score-fa">FA {formatScoreEs(item.filmAffinityScore)}</span>
                      </div>
                    )}
                  </>
                )}

                {item.platform && (
                  <div className="summary-bar" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Plataforma</span>
                    <strong style={{ fontSize: '0.82rem' }}>{item.platform}</strong>
                  </div>
                )}

                {item.dateCompleted && (
                  <div className="summary-bar" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Completado</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                      {item.dateCompleted}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Columna de información e interacción */}
            <div>
              <h2
                id="detail-modal-title"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.85rem, 3vw, 2.6rem)',
                  lineHeight: 1.06,
                  margin: '0 0 6px',
                }}
              >
                {item.title}
              </h2>

              <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                {[
                  item.originalTitle && item.originalTitle !== item.title ? item.originalTitle : null,
                  item.year,
                  item.creator,
                  item.type === 'series'
                    ? `${formatDuration(item.seriesProgress?.episodeMinutes || item.durationMinutes)} / episodio`
                    : formatDuration(item.durationMinutes),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                {item.genres.map((g) => (
                  <span key={g} className="tag-pill">
                    {g}
                  </span>
                ))}
              </div>

              <p style={{ margin: '0 0 14px', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                {item.description}
              </p>

              {item.visualCraft && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(255,255,255,0.03)',
                    borderLeft: '2px solid var(--crimson)',
                    fontSize: '0.86rem',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    gap: 10,
                    alignItems: 'flex-start',
                  }}
                >
                  <Sparkles size={15} style={{ color: 'var(--crimson-hover)', marginTop: 3, flexShrink: 0 }} />
                  <span>{item.visualCraft}</span>
                </div>
              )}

              {/* Acción rápida si es sugerencia o película/serie sin historial */}
              {showQuickRegister && (
                <div className="detail-section">
                  <p className="detail-label">
                    {item.isDiscovery
                      ? 'Sugerencia fuera de tu biblioteca · Registro en un toque'
                      : 'Historial desconocido · Registro en un toque'}
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onQuickAction(item, 'seen')}
                    >
                      <Check size={14} />
                      <span>{doneLabel}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onQuickAction(item, 'liked')}
                    >
                      <Heart size={14} />
                      <span>{likedLabel}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onQuickAction(item, 'save')}
                    >
                      <BookmarkPlus size={14} />
                      <span>Guardar para después</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onQuickAction(item, 'dismiss')}
                      title="Descartar: no creo que me vaya a gustar (no volver a sugerir)"
                    >
                      <Ban size={14} />
                      <span>No me interesa</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Estado */}
              <div className="detail-section">
                <p className="detail-label">Estado en tu biblioteca</p>
                <div className="chip-row">
                  {(['pendiente', 'empezado', 'terminado', 'descartado', 'sin_registrar'] as MediaStatus[])
                    .filter((st) => st !== 'sin_registrar' || item.type === 'movie' || item.type === 'series')
                    .map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`chip ${item.status === st ? 'active' : ''}`}
                        onClick={() => handleStatusChange(st)}
                      >
                        {st === 'terminado' && item.type === 'movie'
                          ? 'Vista'
                          : st === 'terminado' && item.type === 'audiobook'
                            ? 'Escuchado'
                            : STATUS_LABELS[st]}
                      </button>
                    ))}
                </div>
              </div>

              {/* Progreso adaptado a cada formato */}
              <div className="detail-section">
                <p className="detail-label">Progreso · {progress.label}</p>

                {item.type === 'movie' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Minutos vistos:
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={item.durationMinutes || 400}
                      className="text-input"
                      style={{ width: 96 }}
                      value={item.movieProgress?.watchedMinutes ?? 0}
                      onChange={(e) => {
                        const mins = Math.max(0, Number(e.target.value) || 0);
                        commitPatch({
                          status: mins > 0 && item.status !== 'terminado' ? 'empezado' : item.status,
                          movieProgress: { watchedMinutes: mins },
                        });
                      }}
                    />
                    {item.status !== 'terminado' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleStatusChange('terminado')}
                      >
                        <Check size={14} />
                        <span>Marcar película como vista</span>
                      </button>
                    )}
                  </div>
                )}

                {item.type === 'series' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Temporada</span>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        onClick={() => stepSeries('season', -1)}
                        aria-label="Restar temporada"
                      >
                        <Minus size={13} />
                      </button>
                      <strong style={{ fontFamily: 'var(--font-mono)', minWidth: 24, textAlign: 'center' }}>
                        {item.seriesProgress?.season || 1}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        onClick={() => stepSeries('season', 1)}
                        aria-label="Sumar temporada"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Episodio</span>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        onClick={() => stepSeries('episode', -1)}
                        aria-label="Restar episodio"
                      >
                        <Minus size={13} />
                      </button>
                      <strong style={{ fontFamily: 'var(--font-mono)', minWidth: 24, textAlign: 'center' }}>
                        {item.seriesProgress?.episode || 1}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        onClick={() => stepSeries('episode', 1)}
                        aria-label="Siguiente episodio"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                )}

                {item.type === 'game' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={item.gameProgress?.percent ?? 0}
                        style={{ flex: 1, accentColor: 'var(--crimson)' }}
                        onChange={(e) => {
                          const pct = Number(e.target.value);
                          commitPatch({
                            status: pct === 100 ? 'terminado' : pct > 0 ? 'empezado' : 'pendiente',
                            gameProgress: { ...item.gameProgress, percent: pct },
                          });
                        }}
                      />
                      <span style={{ fontFamily: 'var(--font-mono)', width: 44, textAlign: 'right' }}>
                        {item.gameProgress?.percent ?? 0}%
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Horas jugadas:
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        className="text-input"
                        style={{ width: 96 }}
                        value={item.gameProgress?.hoursPlayed ?? 0}
                        onChange={(e) => {
                          const hrs = Math.max(0, Number(e.target.value) || 0);
                          commitPatch({
                            status: hrs > 0 && item.status === 'pendiente' ? 'empezado' : item.status,
                            gameProgress: { ...item.gameProgress, hoursPlayed: hrs },
                          });
                        }}
                      />
                    </div>
                  </div>
                )}

                {item.type === 'audiobook' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <input
                        type="range"
                        min={0}
                        max={item.audiobookProgress?.totalMinutes || item.durationMinutes || 600}
                        step={10}
                        value={item.audiobookProgress?.listenedMinutes ?? 0}
                        style={{ flex: 1, accentColor: 'var(--crimson)' }}
                        onChange={(e) => {
                          const listened = Number(e.target.value);
                          const total =
                            item.audiobookProgress?.totalMinutes || item.durationMinutes || 600;
                          commitPatch({
                            status:
                              listened >= total
                                ? 'terminado'
                                : listened > 0
                                  ? 'empezado'
                                  : 'pendiente',
                            audiobookProgress: {
                              ...item.audiobookProgress,
                              listenedMinutes: listened,
                              totalMinutes: total,
                            },
                          });
                        }}
                      />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', minWidth: 96 }}>
                        {formatDuration(item.audiobookProgress?.listenedMinutes ?? 0)}
                      </span>
                    </div>
                    {item.audiobookProgress?.narrator && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Narración: <strong style={{ color: 'var(--text-secondary)' }}>{item.audiobookProgress.narrator}</strong>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Valoración personal */}
              <div className="detail-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <p className="detail-label" style={{ margin: 0 }}>
                    Tu valoración personal (1–10)
                  </p>
                  <button
                    type="button"
                    className={`chip ${item.liked ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                    onClick={() => commitPatch({ liked: !item.liked })}
                  >
                    <Heart size={12} fill={item.liked ? 'currentColor' : 'none'} />
                    <span>{item.liked ? 'Me gustó' : 'Marcar favorita'}</span>
                  </button>
                </div>
                <div className="rating-strip">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`rating-num-btn ${item.personalRating === n ? 'active' : ''}`}
                      onClick={() =>
                        commitPatch({
                          personalRating: item.personalRating === n ? null : n,
                          liked: n >= 8 ? true : item.liked,
                        })
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notas personales */}
              <div className="detail-section">
                <p className="detail-label">Tus notas</p>
                <textarea
                  className="textarea-input"
                  rows={3}
                  placeholder="Impresiones, fotografía, capítulo pendiente, quién te la recomendó..."
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  onBlur={handleNotesSave}
                />
                <div
                  style={{
                    marginTop: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <button type="button" className="btn btn-sm" onClick={handleNotesSave}>
                    Guardar nota
                  </button>

                  {!item.isDiscovery && (!confirmDelete ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 size={14} />
                      <span>Borrar título</span>
                    </button>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.8rem', color: '#ff9da4' }}>¿Seguro?</span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onDelete(item)}
                      >
                        Confirmar borrado
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
