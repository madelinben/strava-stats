export type ViewId = 'home' | 'stats' | 'maps' | 'events' | 'gallery' | 'target';

export const VIEWS: { id: ViewId; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'stats', label: 'Stats', icon: '◔' },
  { id: 'maps', label: 'Maps', icon: '◎' },
  { id: 'events', label: 'Events', icon: '★' },
  { id: 'gallery', label: 'Gallery', icon: '▣' },
  { id: 'target', label: 'Target', icon: '⚑' },
];

/** Bottom bar on phones, left rail on wide screens (see .tabbar in index.css). */
export function TabBar({ view, onChange }: { view: ViewId; onChange: (v: ViewId) => void }) {
  return (
    <nav className="tabbar" aria-label="Sections">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          className={`tabbar-btn${view === v.id ? ' is-active' : ''}`}
          aria-current={view === v.id ? 'page' : undefined}
          onClick={() => onChange(v.id)}
        >
          <span className="tabbar-icon" aria-hidden="true">
            {v.icon}
          </span>
          <span>{v.label}</span>
        </button>
      ))}
    </nav>
  );
}
