import { useEffect, useState } from 'react';
import { RotateCcw, Trash2, X } from 'lucide-react';
import { MEDIA_TYPE_META } from '../data/sampleCatalog';
import type { MediaType, TasteProfile } from '../types/media';

interface TasteProfileModalProps {
  isOpen: boolean;
  profile: TasteProfile;
  sampleCount: number;
  counts: Record<MediaType, number>;
  onClose: () => void;
  onSave: (profile: TasteProfile) => void;
  onClearSamples: () => void;
  onRestoreSamples: () => void;
  onClearLibrary: (type: MediaType) => void;
  onResetAll: () => void;
}

export function TasteProfileModal({
  isOpen,
  profile,
  sampleCount,
  counts,
  onClose,
  onSave,
  onClearSamples,
  onRestoreSamples,
  onClearLibrary,
  onResetAll,
}: TasteProfileModalProps) {
  const [genresText, setGenresText] = useState('');
  const [refsText, setRefsText] = useState('');
  const [valuesCinematography, setValuesCinematography] = useState(true);
  const [valuesArtDirection, setValuesArtDirection] = useState(true);
  const [valuesStrongWriting, setValuesStrongWriting] = useState(true);
  const [preferFA, setPreferFA] = useState(true);
  const [preferImdb, setPreferImdb] = useState(true);
  const [onlyRecentMovies, setOnlyRecentMovies] = useState(true);
  const [onlyRecentSeries, setOnlyRecentSeries] = useState(true);
  const [limitAudiobooksInHero, setLimitAudiobooksInHero] = useState(true);
  const [customNote, setCustomNote] = useState('');
  const [confirmClearType, setConfirmClearType] = useState<MediaType | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setGenresText(profile.favoriteGenres.join(', '));
    setRefsText(profile.referenceExamples.join(', '));
    setValuesCinematography(profile.valuesCinematography);
    setValuesArtDirection(profile.valuesArtDirection);
    setValuesStrongWriting(profile.valuesStrongWriting);
    setPreferFA(profile.preferHighFilmAffinityForMovies);
    setPreferImdb(profile.preferHighImdbForSeries);
    setOnlyRecentMovies((profile.maxMovieAgeYears ?? 30) > 0);
    setOnlyRecentSeries((profile.maxSeriesAgeYears ?? 5) > 0);
    setLimitAudiobooksInHero(profile.limitAudiobooksInHero ?? true);
    setCustomNote(profile.customNote);
    setConfirmClearType(null);
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      favoriteGenres: genresText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      referenceExamples: refsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      valuesCinematography,
      valuesArtDirection,
      valuesStrongWriting,
      preferHighFilmAffinityForMovies: preferFA,
      preferHighImdbForSeries: preferImdb,
      maxMovieAgeYears: onlyRecentMovies ? 30 : 0,
      maxSeriesAgeYears: onlyRecentSeries ? 5 : 0,
      limitAudiobooksInHero,
      customNote: customNote.trim(),
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="taste-modal-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-panel narrow">
        <div className="modal-header">
          <h2 id="taste-modal-title" className="modal-title">
            Tu perfil de gustos
          </h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Planazo usa este perfil para afinar «Plan de esta noche» y la «Elección sorpresa». Lo que no
            hayas registrado en tus bibliotecas se trata siempre como <strong>desconocido</strong>, nunca como
            no visto.
          </p>

          <div className="form-grid">
            <div className="form-field full">
              <label htmlFor="taste-genres">Géneros prioritarios (separados por comas)</label>
              <input
                id="taste-genres"
                className="text-input"
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="taste-refs">
                Ejemplos orientativos de tu gusto (no se asume que sean tus únicas favoritas)
              </label>
              <input
                id="taste-refs"
                className="text-input"
                value={refsText}
                onChange={(e) => setRefsText(e.target.value)}
              />
            </div>

            <div className="form-field full" style={{ gap: 10 }}>
              <label>Criterios de recomendación</label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input type="checkbox" checked={preferFA} onChange={(e) => setPreferFA(e.target.checked)} />
                <span>Priorizar películas con buena nota verificada en FilmAffinity</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input type="checkbox" checked={preferImdb} onChange={(e) => setPreferImdb(e.target.checked)} />
                <span>Priorizar series con buena nota verificada en IMDb</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={onlyRecentMovies}
                  onChange={(e) => setOnlyRecentMovies(e.target.checked)}
                />
                <span>
                  No sugerir películas de hace más de 30 años (solo desde {new Date().getFullYear() - 30} en adelante)
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={onlyRecentSeries}
                  onChange={(e) => setOnlyRecentSeries(e.target.checked)}
                />
                <span>
                  Solo sugerir series de los últimos 5 años (desde {new Date().getFullYear() - 5} en adelante)
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={limitAudiobooksInHero}
                  onChange={(e) => setLimitAudiobooksInHero(e.target.checked)}
                />
                <span>
                  Priorizar películas, series y juegos en «Todo» (sugerir audiolibros solo ocasionalmente)
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={valuesCinematography}
                  onChange={(e) => setValuesCinematography(e.target.checked)}
                />
                <span>Valorar fotografía e imagen visualmente impactante</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={valuesArtDirection}
                  onChange={(e) => setValuesArtDirection(e.target.checked)}
                />
                <span>Valorar dirección de arte y atmósfera</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 400, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={valuesStrongWriting}
                  onChange={(e) => setValuesStrongWriting(e.target.checked)}
                />
                <span>Priorizar tramas y guiones bien escritos</span>
              </label>
            </div>

            <div className="form-field full">
              <label htmlFor="taste-note">Nota personal de estilo</label>
              <textarea
                id="taste-note"
                className="textarea-input"
                rows={2}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
              />
            </div>
          </div>

          <div className="detail-section">
            <p className="detail-label">Vaciar una biblioteca concreta (sin tocar las demás)</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {(['movie', 'series', 'game', 'audiobook'] as MediaType[]).map((tp) => {
                const count = counts[tp];
                const label = MEDIA_TYPE_META[tp].plural;
                if (confirmClearType === tp) {
                  return (
                    <div
                      key={tp}
                      style={{
                        display: 'inline-flex',
                        gap: 6,
                        alignItems: 'center',
                        padding: '4px 8px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'rgba(217,30,42,0.14)',
                        border: '1px solid rgba(217,30,42,0.45)',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: '#ffb4b9' }}>
                        ¿Vaciar {count} {label.toLowerCase()}?
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          onClearLibrary(tp);
                          setConfirmClearType(null);
                        }}
                      >
                        Sí, vaciar
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setConfirmClearType(null)}
                      >
                        No
                      </button>
                    </div>
                  );
                }
                return (
                  <button
                    key={tp}
                    type="button"
                    className="btn btn-sm"
                    disabled={count === 0}
                    onClick={() => setConfirmClearType(tp)}
                  >
                    <Trash2 size={13} />
                    <span>
                      Vaciar {label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="detail-section">
            <p className="detail-label">Gestión de ejemplos y reinicio</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {sampleCount > 0 ? (
                <button
                  type="button"
                  id="taste-clear-samples-btn"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    onClearSamples();
                    onClose();
                  }}
                >
                  <Trash2 size={14} />
                  <span>Quitar los {sampleCount} ejemplos (conservar mis datos)</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="taste-restore-samples-btn"
                  className="btn btn-sm"
                  onClick={() => {
                    onRestoreSamples();
                    onClose();
                  }}
                >
                  <RotateCcw size={14} />
                  <span>Cargar catálogo de ejemplo</span>
                </button>
              )}

              <button
                type="button"
                id="taste-reset-all-btn"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  onResetAll();
                  onClose();
                }}
              >
                <RotateCcw size={14} />
                <span>Restablecer todo al inicio</span>
              </button>
            </div>
          </div>

          <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Guardar preferencias
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
