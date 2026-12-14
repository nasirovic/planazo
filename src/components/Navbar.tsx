import {
  Clapperboard,
  Film,
  Gamepad2,
  Headphones,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Tv,
  Upload,
} from 'lucide-react';
import type { ActiveView, MediaType } from '../types/media';

interface NavbarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  counts: Record<MediaType, number>;
  onOpenAdd: () => void;
  onOpenImport: () => void;
  onOpenTaste: () => void;
}

export function Navbar({
  activeView,
  onSelectView,
  counts,
  onOpenAdd,
  onOpenImport,
  onOpenTaste,
}: NavbarProps) {
  const tabs: { id: ActiveView; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'home', label: 'Ahora', icon: <Sparkles size={15} /> },
    { id: 'movie', label: 'Películas', icon: <Film size={15} />, count: counts.movie },
    { id: 'series', label: 'Series', icon: <Tv size={15} />, count: counts.series },
    { id: 'game', label: 'Videojuegos', icon: <Gamepad2 size={15} />, count: counts.game },
    { id: 'audiobook', label: 'Audiolibros', icon: <Headphones size={15} />, count: counts.audiobook },
  ];

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button
          type="button"
          className="brand-btn"
          id="nav-brand-home"
          onClick={() => onSelectView('home')}
        >
          <span className="brand-mark" aria-hidden="true">
            <Clapperboard size={18} />
          </span>
          <span>
            <span className="brand-wordmark">Planazo</span>
            <span className="brand-sub">Tu archivo de ficción</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Bibliotecas de Planazo">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              id={`nav-tab-${tab.id}`}
              className={`nav-tab ${activeView === tab.id ? 'active' : ''}`}
              onClick={() => onSelectView(tab.id)}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && <span className="tab-count">{tab.count}</span>}
            </button>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            id="nav-btn-taste"
            className="btn btn-ghost btn-sm"
            onClick={onOpenTaste}
            title="Tus gustos y referencias"
          >
            <SlidersHorizontal size={15} />
            <span>Mis gustos</span>
          </button>

          <button
            type="button"
            id="nav-btn-import"
            className="btn btn-sm"
            onClick={onOpenImport}
          >
            <Upload size={15} />
            <span>Importar / Exportar</span>
          </button>

          <button
            type="button"
            id="nav-btn-add"
            className="btn btn-primary btn-sm"
            onClick={onOpenAdd}
          >
            <Plus size={15} />
            <span>Añadir título</span>
          </button>
        </div>
      </div>
    </header>
  );
}
