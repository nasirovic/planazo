import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MOOD_OPTIONS } from '../data/sampleCatalog';
import type { MediaItem, MediaStatus, MediaType, MoodId } from '../types/media';

interface ItemFormModalProps {
  isOpen: boolean;
  editingItem: MediaItem | null;
  defaultType: MediaType;
  onClose: () => void;
  onSave: (item: MediaItem, isEdit: boolean) => void;
}

export function ItemFormModal({
  isOpen,
  editingItem,
  defaultType,
  onClose,
  onSave,
}: ItemFormModalProps) {
  const [title, setTitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [type, setType] = useState<MediaType>(defaultType);
  const [status, setStatus] = useState<MediaStatus>('pendiente');
  const [year, setYear] = useState('');
  const [creator, setCreator] = useState('');
  const [platform, setPlatform] = useState('');
  const [genresText, setGenresText] = useState('Misterio, Ciencia ficción');
  const [moods, setMoods] = useState<MoodId[]>(['misterio_tenso']);
  const [durationMinutes, setDurationMinutes] = useState('');
  const [personalRating, setPersonalRating] = useState('');
  const [filmAffinityScore, setFilmAffinityScore] = useState('');
  const [imdbScore, setImdbScore] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [description, setDescription] = useState('');
  const [visualCraft, setVisualCraft] = useState('');
  const [notes, setNotes] = useState('');
  const [season, setSeason] = useState('1');
  const [episode, setEpisode] = useState('1');
  const [gamePercent, setGamePercent] = useState('0');
  const [gameHours, setGameHours] = useState('');
  const [audioListened, setAudioListened] = useState('0');
  const [narrator, setNarrator] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setTitle(editingItem.title);
      setOriginalTitle(editingItem.originalTitle || '');
      setType(editingItem.type);
      setStatus(editingItem.status);
      setYear(editingItem.year ? String(editingItem.year) : '');
      setCreator(editingItem.creator || '');
      setPlatform(editingItem.platform || '');
      setGenresText(editingItem.genres.join(', '));
      setMoods(editingItem.moods.length > 0 ? editingItem.moods : ['trama_profunda']);
      setDurationMinutes(editingItem.durationMinutes ? String(editingItem.durationMinutes) : '');
      setPersonalRating(
        typeof editingItem.personalRating === 'number' ? String(editingItem.personalRating) : ''
      );
      setFilmAffinityScore(
        editingItem.filmAffinityVerified && typeof editingItem.filmAffinityScore === 'number'
          ? String(editingItem.filmAffinityScore)
          : ''
      );
      setImdbScore(
        editingItem.imdbVerified && typeof editingItem.imdbScore === 'number'
          ? String(editingItem.imdbScore)
          : ''
      );
      setCoverImage(editingItem.coverImage || '');
      setDescription(editingItem.description || '');
      setVisualCraft(editingItem.visualCraft || '');
      setNotes(editingItem.notes || '');
      setSeason(String(editingItem.seriesProgress?.season || 1));
      setEpisode(String(editingItem.seriesProgress?.episode || 1));
      setGamePercent(String(editingItem.gameProgress?.percent ?? 0));
      setGameHours(
        editingItem.gameProgress?.hoursPlayed ? String(editingItem.gameProgress.hoursPlayed) : ''
      );
      setAudioListened(String(editingItem.audiobookProgress?.listenedMinutes ?? 0));
      setNarrator(editingItem.audiobookProgress?.narrator || '');
    } else {
      setTitle('');
      setOriginalTitle('');
      setType(defaultType);
      setStatus('pendiente');
      setYear('');
      setCreator('');
      setPlatform(defaultType === 'audiobook' ? 'Audible' : '');
      setGenresText('Misterio, Ciencia ficción');
      setMoods(['misterio_tenso']);
      setDurationMinutes('');
      setPersonalRating('');
      setFilmAffinityScore('');
      setImdbScore('');
      setCoverImage('');
      setDescription('');
      setVisualCraft('');
      setNotes('');
      setSeason('1');
      setEpisode('1');
      setGamePercent('0');
      setGameHours('');
      setAudioListened('0');
      setNarrator('');
    }
  }, [isOpen, editingItem, defaultType]);

  if (!isOpen) return null;

  const toggleMood = (id: MoodId) => {
    setMoods((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedDur = durationMinutes ? Math.max(1, Math.round(Number(durationMinutes))) : undefined;
    const parsedPersonal = personalRating ? Number(personalRating.replace(',', '.')) : null;
    const parsedFa = filmAffinityScore ? Number(filmAffinityScore.replace(',', '.')) : null;
    const parsedImdb = imdbScore ? Number(imdbScore.replace(',', '.')) : null;

    const genres = genresText
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);

    const nextItem: MediaItem = {
      id: editingItem?.id || `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      originalTitle: originalTitle.trim() || undefined,
      type,
      status,
      year: year ? Number(year) : undefined,
      creator: creator.trim() || undefined,
      platform: platform.trim() || undefined,
      genres: genres.length > 0 ? genres : ['Sin género'],
      moods: moods.length > 0 ? moods : ['trama_profunda'],
      durationMinutes: parsedDur,
      sessionMinutes: type === 'audiobook' ? 40 : type === 'game' ? 60 : parsedDur,
      personalRating:
        parsedPersonal !== null && !Number.isNaN(parsedPersonal)
          ? Math.min(10, Math.max(1, parsedPersonal))
          : null,
      liked:
        editingItem?.liked ??
        (parsedPersonal !== null && !Number.isNaN(parsedPersonal) ? parsedPersonal >= 8 : undefined),
      filmAffinityScore:
        parsedFa !== null && !Number.isNaN(parsedFa) ? Math.min(10, Math.max(1, parsedFa)) : null,
      filmAffinityVerified: parsedFa !== null && !Number.isNaN(parsedFa),
      imdbScore:
        parsedImdb !== null && !Number.isNaN(parsedImdb)
          ? Math.min(10, Math.max(1, parsedImdb))
          : null,
      imdbVerified: parsedImdb !== null && !Number.isNaN(parsedImdb),
      coverImage: coverImage.trim() || undefined,
      posterTone: editingItem?.posterTone,
      description:
        description.trim() || 'Añadido manualmente a tu biblioteca personal de Planazo.',
      visualCraft: visualCraft.trim() || undefined,
      notes: notes.trim() || undefined,
      dateAdded: editingItem?.dateAdded || new Date().toISOString().slice(0, 10),
      dateCompleted:
        status === 'terminado'
          ? editingItem?.dateCompleted || new Date().toISOString().slice(0, 10)
          : editingItem?.dateCompleted,
      isSample: false,
    };

    if (type === 'series') {
      nextItem.seriesProgress = {
        ...editingItem?.seriesProgress,
        season: Math.max(1, Number(season) || 1),
        episode: Math.max(1, Number(episode) || 1),
        episodeMinutes: parsedDur || editingItem?.seriesProgress?.episodeMinutes,
      };
    } else if (type === 'game') {
      nextItem.gameProgress = {
        ...editingItem?.gameProgress,
        percent: Math.min(100, Math.max(0, Number(gamePercent) || 0)),
        hoursPlayed: gameHours ? Math.max(0, Number(gameHours)) : undefined,
        estimatedHours: parsedDur ? Math.round(parsedDur / 60) : editingItem?.gameProgress?.estimatedHours,
      };
    } else if (type === 'audiobook') {
      nextItem.audiobookProgress = {
        ...editingItem?.audiobookProgress,
        listenedMinutes: Math.max(0, Number(audioListened) || 0),
        totalMinutes: parsedDur,
        narrator: narrator.trim() || undefined,
      };
    }

    onSave(nextItem, Boolean(editingItem));
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-form-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-panel narrow">
        <div className="modal-header">
          <h2 id="item-form-title" className="modal-title">
            {editingItem ? 'Editar título' : 'Añadir a Planazo'}
          </h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field full">
              <label htmlFor="form-title">Título *</label>
              <input
                id="form-title"
                className="text-input"
                required
                placeholder="Ej. Prisoners, Dark, Outer Wilds, Proyecto Hail Mary..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="form-type">Biblioteca</label>
              <select
                id="form-type"
                className="select-input"
                value={type}
                onChange={(e) => setType(e.target.value as MediaType)}
              >
                <option value="movie">Película</option>
                <option value="series">Serie</option>
                <option value="game">Videojuego</option>
                <option value="audiobook">Audiolibro</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="form-status">Estado</label>
              <select
                id="form-status"
                className="select-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as MediaStatus)}
              >
                <option value="pendiente">Pendiente</option>
                <option value="empezado">Empezado</option>
                <option value="terminado">Terminado / Visto</option>
                <option value="descartado">No me interesa (descartada)</option>
                {(type === 'movie' || type === 'series') && (
                  <option value="sin_registrar">Sin registrar (desconocido)</option>
                )}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="form-creator">
                {type === 'game'
                  ? 'Estudio / Desarrollador'
                  : type === 'audiobook'
                    ? 'Autor'
                    : type === 'series'
                      ? 'Creador / Showrunner'
                      : 'Director'}
              </label>
              <input
                id="form-creator"
                className="text-input"
                placeholder="Ej. Denis Villeneuve, Remedy, Andy Weir..."
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="form-platform">Plataforma</label>
              <input
                id="form-platform"
                className="text-input"
                placeholder={
                  type === 'audiobook'
                    ? 'Audible, Storytel...'
                    : type === 'game'
                      ? 'PS5, PC, Steam, Switch...'
                      : 'Filmin, Max, Apple TV+, Netflix...'
                }
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="form-year">Año</label>
              <input
                id="form-year"
                type="number"
                min={1900}
                max={2035}
                className="text-input"
                placeholder="2024"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="form-duration">
                {type === 'series' ? 'Duración por episodio (min)' : 'Duración total (min)'}
              </label>
              <input
                id="form-duration"
                type="number"
                min={1}
                className="text-input"
                placeholder={type === 'series' ? '50' : type === 'movie' ? '125' : '600'}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="form-genres">Géneros (separados por comas)</label>
              <input
                id="form-genres"
                className="text-input"
                placeholder="Misterio, Ciencia ficción, Neo-noir"
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
              />
            </div>

            {/* Campos específicos de progreso */}
            {type === 'series' && (
              <>
                <div className="form-field">
                  <label htmlFor="form-season">Temporada actual</label>
                  <input
                    id="form-season"
                    type="number"
                    min={1}
                    className="text-input"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="form-episode">Episodio actual</label>
                  <input
                    id="form-episode"
                    type="number"
                    min={1}
                    className="text-input"
                    value={episode}
                    onChange={(e) => setEpisode(e.target.value)}
                  />
                </div>
              </>
            )}

            {type === 'game' && (
              <>
                <div className="form-field">
                  <label htmlFor="form-game-pct">Avance (%)</label>
                  <input
                    id="form-game-pct"
                    type="number"
                    min={0}
                    max={100}
                    className="text-input"
                    value={gamePercent}
                    onChange={(e) => setGamePercent(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="form-game-hrs">Horas jugadas</label>
                  <input
                    id="form-game-hrs"
                    type="number"
                    min={0}
                    step={0.5}
                    className="text-input"
                    value={gameHours}
                    onChange={(e) => setGameHours(e.target.value)}
                  />
                </div>
              </>
            )}

            {type === 'audiobook' && (
              <>
                <div className="form-field">
                  <label htmlFor="form-audio-min">Minutos escuchados</label>
                  <input
                    id="form-audio-min"
                    type="number"
                    min={0}
                    className="text-input"
                    value={audioListened}
                    onChange={(e) => setAudioListened(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="form-narrator">Narrador (opcional)</label>
                  <input
                    id="form-narrator"
                    className="text-input"
                    value={narrator}
                    onChange={(e) => setNarrator(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* Valoraciones */}
            <div className="form-field">
              <label htmlFor="form-personal">Mi valoración (1–10)</label>
              <input
                id="form-personal"
                type="number"
                min={1}
                max={10}
                step={0.5}
                className="text-input"
                placeholder="Ej. 9"
                value={personalRating}
                onChange={(e) => setPersonalRating(e.target.value)}
              />
            </div>

            {type === 'movie' && (
              <div className="form-field">
                <label htmlFor="form-fa">Nota FilmAffinity (solo si la conoces)</label>
                <input
                  id="form-fa"
                  type="number"
                  min={1}
                  max={10}
                  step={0.1}
                  className="text-input"
                  placeholder="Ej. 8.1"
                  value={filmAffinityScore}
                  onChange={(e) => setFilmAffinityScore(e.target.value)}
                />
              </div>
            )}

            {type === 'series' && (
              <div className="form-field">
                <label htmlFor="form-imdb">Nota IMDb (solo si la conoces)</label>
                <input
                  id="form-imdb"
                  type="number"
                  min={1}
                  max={10}
                  step={0.1}
                  className="text-input"
                  placeholder="Ej. 8.7"
                  value={imdbScore}
                  onChange={(e) => setImdbScore(e.target.value)}
                />
              </div>
            )}

            <div className="form-field full">
              <label>Ánimos que encajan</label>
              <div className="chip-row">
                {MOOD_OPTIONS.filter((m) => m.id !== 'cualquiera').map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`chip ${moods.includes(m.id) ? 'active' : ''}`}
                    onClick={() => toggleMood(m.id)}
                  >
                    {m.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field full">
              <label htmlFor="form-cover">URL de portada en alta resolución (opcional)</label>
              <input
                id="form-cover"
                className="text-input"
                placeholder="Si se deja vacío o falla la carga, Planazo genera un póster editorial limpio"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="form-desc">Descripción / Sinopsis</label>
              <textarea
                id="form-desc"
                className="textarea-input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="form-visual">Fotografía, dirección de arte o gancho narrativo (opcional)</label>
              <input
                id="form-visual"
                className="text-input"
                placeholder="Ej. Fotografía en blanco y negro espectacular, guion de misterio cerrado..."
                value={visualCraft}
                onChange={(e) => setVisualCraft(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label htmlFor="form-notes">Notas personales</label>
              <textarea
                id="form-notes"
                className="textarea-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" id="item-form-submit" className="btn btn-primary">
              {editingItem ? 'Guardar cambios' : 'Añadir título'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
