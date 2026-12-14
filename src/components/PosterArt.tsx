import { useState } from 'react';
import { MEDIA_TYPE_META } from '../data/sampleCatalog';
import type { MediaItem } from '../types/media';

interface PosterArtProps {
  item: MediaItem;
  className?: string;
}

const TONES: NonNullable<MediaItem['posterTone']>[] = [
  'crimson',
  'slate',
  'amber',
  'monochrome',
  'copper',
  'emerald',
];

function pickDeterministicTone(item: MediaItem): NonNullable<MediaItem['posterTone']> {
  if (item.posterTone) return item.posterTone;
  let hash = 0;
  for (let i = 0; i < item.title.length; i++) {
    hash = (hash * 31 + item.title.charCodeAt(i)) >>> 0;
  }
  return TONES[hash % TONES.length];
}

function resolveCoverUrl(url: string): string {
  if (url.startsWith('/art/')) {
    return `${import.meta.env.BASE_URL}${url.slice(1)}`;
  }
  return url;
}

export function PosterArt({ item, className = '' }: PosterArtProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (item.coverImage && !imgFailed) {
    return (
      <img
        src={resolveCoverUrl(item.coverImage)}
        alt={`Portada de ${item.title}`}
        loading="lazy"
        decoding="async"
        className={className}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        onError={() => setImgFailed(true)}
      />
    );
  }

  const tone = pickDeterministicTone(item);
  const typeLabel = MEDIA_TYPE_META[item.type].label;
  const kicker = [typeLabel, item.year ? String(item.year) : null].filter(Boolean).join(' · ');

  return (
    <div
      className={`editorial-poster tone-${tone} ${className}`}
      aria-label={`Portada editorial de ${item.title}`}
    >
      <div className="editorial-poster-frame" />
      <div className="editorial-poster-motif" />

      {/* Contenido centrado dentro de zona segura para nunca chocar con insignias superior/inferior */}
      <div className="editorial-poster-center">
        <div className="editorial-poster-type">{kicker}</div>
        <h4 className="editorial-poster-title">{item.title}</h4>
        {item.creator && <div className="editorial-poster-creator">{item.creator}</div>}
        {item.genres[0] && item.genres[0] !== 'Sin clasificar' && (
          <div className="editorial-poster-genre">{item.genres[0]}</div>
        )}
      </div>
    </div>
  );
}
