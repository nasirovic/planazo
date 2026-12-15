import {
  Ban,
  BookmarkPlus,
  Check,
  Clock,
  Dices,
  ExternalLink,
  Film,
  Gamepad2,
  Headphones,
  Heart,
  Info,
  RefreshCw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { MEDIA_TYPE_META, MOOD_OPTIONS, TIME_OPTIONS } from '../data/sampleCatalog';
import type { MediaItem, MediaType, MoodId, RecommendationResult, TimeWindowId } from '../types/media';
import {
  formatDuration,
  formatScoreEs,
  getCriticReferenceLink,
  getEffectiveSessionMinutes,
  getPrimaryCriticScore,
} from '../utils/recommendations';
import { PosterArt } from './PosterArt';

interface HeroTonightProps {
  mood: MoodId;
  timeWindow: TimeWindowId;
  preferredType: MediaType | 'all';
  onChangeMood: (mood: MoodId) => void;
  onChangeTime: (time: TimeWindowId) => void;
  onChangeType: (type: MediaType | 'all') => void;
  recommendation: RecommendationResult | null;
  isSurpriseMode: boolean;
  isShuffling: boolean;
  onPlanTonight: () => void;
  onSurprisePick: () => void;
  onNextAlternative: () => void;
  onOpenDetail: (item: MediaItem) => void;
  onQuickAction: (item: MediaItem, action: 'seen' | 'liked' | 'save' | 'dismiss') => void;
}

export function HeroTonight({
  mood,
  timeWindow,
  preferredType,
  onChangeMood,
  onChangeTime,
  onChangeType,
  recommendation,
  isSurpriseMode,
  isShuffling,
  onPlanTonight,
  onSurprisePick,
  onNextAlternative,
  onOpenDetail,
  onQuickAction,
}: HeroTonightProps) {
  const recItem = recommendation?.item ?? null;
  const critic = recItem ? getPrimaryCriticScore(recItem) : null;
  const refLink = recItem ? getCriticReferenceLink(recItem) : null;
  const showQuickRegister = Boolean(
    recItem &&
      (recItem.isDiscovery ||
        ((recItem.type === 'movie' || recItem.type === 'series') && recItem.status === 'sin_registrar'))
  );
  const doneLabel =
    recItem?.type === 'game'
      ? 'Ya lo jugué'
      : recItem?.type === 'audiobook'
        ? 'Ya lo escuché'
        : 'Ya la vi';

  const typeChips: { id: MediaType | 'all'; label: string; icon?: React.ReactNode }[] = [
    { id: 'all', label: 'Todo' },
    { id: 'movie', label: 'Película', icon: <Film size={13} /> },
    { id: 'series', label: 'Serie', icon: <Tv size={13} /> },
    { id: 'game', label: 'Videojuego', icon: <Gamepad2 size={13} /> },
    { id: 'audiobook', label: 'Audiolibro', icon: <Headphones size={13} /> },
  ];

  return (
    <section className="hero-stage" aria-label="Recomendador principal de Planazo">
      <div className="hero-backdrop-wrap" aria-hidden="true">
        <img
          src={`${import.meta.env.BASE_URL}art/hero-noir-cinema.jpg`}
          alt=""
          className="hero-backdrop-img"
        />
        <div className="hero-vignette" />
      </div>

      <div className="hero-content">
        {/* Columna izquierda: pregunta principal + selectores de ánimo y tiempo */}
        <div>
          <p className="hero-kicker">Sesión nocturna · Selector inteligente</p>
          <h1 className="hero-title">¿Qué veo, juego o escucho ahora?</h1>
          <p className="hero-subtitle">
            Elige cómo te sientes y cuánto tiempo tienes. Planazo cruza tus bibliotecas, tus gustos de
            misterio, ciencia ficción y fotografía cuidada, usando FilmAffinity para cine e IMDb para series.
          </p>

          <div className="selector-group">
            <div className="selector-label">
              <span>1 · Qué te apetece hoy</span>
              <span>Formato</span>
            </div>
            <div className="chip-row">
              {typeChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  id={`hero-type-${chip.id}`}
                  className={`chip ${preferredType === chip.id ? 'active' : ''}`}
                  onClick={() => onChangeType(chip.id)}
                >
                  {chip.icon}
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="selector-group">
            <div className="selector-label">
              <span>2 · Tu ánimo</span>
            </div>
            <div className="chip-row">
              {MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`hero-mood-${opt.id}`}
                  className={`chip ${mood === opt.id ? 'active' : ''}`}
                  onClick={() => onChangeMood(opt.id)}
                  title={opt.hint}
                >
                  <span>{opt.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="selector-group">
            <div className="selector-label">
              <span>3 · Tiempo disponible</span>
            </div>
            <div className="chip-row">
              {TIME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`hero-time-${opt.id}`}
                  className={`chip ${timeWindow === opt.id ? 'active' : ''}`}
                  onClick={() => onChangeTime(opt.id)}
                >
                  <Clock size={13} />
                  <span>{opt.label}</span>
                  {opt.id !== 'cualquiera' && <span className="chip-sub">{opt.range}</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="hero-cta-row">
            <button
              type="button"
              id="btn-plan-tonight"
              className="btn btn-primary"
              onClick={onPlanTonight}
            >
              <Sparkles size={16} />
              <span>Plan de esta noche</span>
            </button>

            <button
              type="button"
              id="btn-surprise-pick"
              className="btn"
              onClick={onSurprisePick}
            >
              <Dices size={16} />
              <span>Elección sorpresa</span>
            </button>
          </div>
        </div>

        {/* Columna derecha: tarjeta cinematográfica de «Plan de esta noche» / «Sorpresa» */}
        <div>
          {recommendation && recItem ? (
            <article className={`tonight-card ${isShuffling ? 'shuffling' : ''}`} aria-live="polite">
              <div
                className="tonight-poster-slot"
                onClick={() => onOpenDetail(recItem)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onOpenDetail(recItem)}
              >
                <PosterArt item={recItem} />
                {recItem.isSample && (
                  <span
                    className="poster-sample-pill"
                    style={{ position: 'absolute', top: 10, left: 10 }}
                  >
                    Ejemplo
                  </span>
                )}
                {!recItem.isSample && recItem.isDiscovery && (
                  <span
                    className="poster-sample-pill"
                    style={{ position: 'absolute', top: 10, left: 10 }}
                  >
                    Sugerencia
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <div className="tonight-meta-top">
                  <span className="tonight-mode-label">
                    {isSurpriseMode ? <Dices size={13} /> : <Sparkles size={13} />}
                    {isSurpriseMode ? 'Elección sorpresa' : 'Plan de esta noche'}
                  </span>

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {critic &&
                      (refLink ? (
                        <a
                          href={refLink.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`score-badge ${critic.shortSource === 'FA' ? 'score-fa' : 'score-imdb'}`}
                          title={`Abrir en ${refLink.source} (nota verificada: ${formatScoreEs(critic.score)})`}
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
                    <span className="tag-pill">{MEDIA_TYPE_META[recItem.type].label}</span>
                  </div>
                </div>

                <h2 className="tonight-title" onClick={() => onOpenDetail(recItem)}>
                  {recItem.title}
                </h2>

                <p className="tonight-byline">
                  {[
                    recItem.year,
                    recItem.creator,
                    recItem.platform,
                    `~${formatDuration(getEffectiveSessionMinutes(recItem))}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                <p className="tonight-headline">{recommendation.headline}</p>

                <ul className="tonight-reasons">
                  {recommendation.reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>

                <div className="tonight-actions">
                  <button
                    type="button"
                    id="tonight-open-detail"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenDetail(recItem)}
                  >
                    <Info size={14} />
                    <span>Ver ficha</span>
                  </button>

                  {refLink && (
                    <a
                      href={refLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      id="tonight-external-ref"
                      className={`btn btn-sm ${refLink.shortSource === 'FA' ? 'btn-ref-fa' : 'btn-ref-imdb'}`}
                      title={`Abrir «${recItem.title}» en ${refLink.source}`}
                    >
                      <span>{refLink.source}</span>
                      <ExternalLink size={13} />
                    </a>
                  )}

                  <button
                    type="button"
                    id="tonight-next-alt"
                    className="btn btn-sm"
                    onClick={onNextAlternative}
                  >
                    <RefreshCw size={14} />
                    <span>Otra propuesta</span>
                  </button>
                </div>

                {showQuickRegister && (
                  <div className="quick-unknown-strip">
                    <span className="quick-unknown-label">
                      {recItem.type === 'game' || recItem.type === 'audiobook'
                        ? 'Fuera de tus listas · ¿La conoces?'
                        : 'Sin historial · ¿La conoces?'}
                    </span>
                    <div className="quick-unknown-btns">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onQuickAction(recItem, 'seen')}
                        title={`Marcar como «${doneLabel}» y mostrar otra sugerencia`}
                      >
                        <Check size={13} />
                        <span>{doneLabel}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onQuickAction(recItem, 'liked')}
                        title="Registrar como completada y que te gustó"
                      >
                        <Heart size={13} />
                        <span>Me gustó</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onQuickAction(recItem, 'save')}
                        title="Guardar en pendientes de tu biblioteca"
                      >
                        <BookmarkPlus size={13} />
                        <span>Guardar</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onQuickAction(recItem, 'dismiss')}
                        title="Descartar: no creo que me guste y prefiero que no me la sugieras"
                      >
                        <Ban size={13} />
                        <span>No me interesa</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ) : (
            <div className="tonight-card" style={{ gridTemplateColumns: '1fr' }}>
              <div>
                <span className="tonight-mode-label">Sin coincidencias exactas</span>
                <h2 className="tonight-title" style={{ marginTop: 8 }}>
                  No hay títulos pendientes con esos filtros
                </h2>
                <p className="tonight-byline">
                  Prueba a ampliar el tiempo disponible, cambiar de formato o añadir nuevos títulos a tu biblioteca.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onChangeMood('cualquiera');
                    onChangeTime('cualquiera');
                    onChangeType('all');
                  }}
                >
                  Restablecer filtros
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
