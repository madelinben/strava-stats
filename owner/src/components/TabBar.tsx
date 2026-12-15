export type ViewId = 'home' | 'sports' | 'maps' | 'parkrun' | 'plan';

export const VIEWS: { id: ViewId; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'sports', label: 'Sports', icon: '◔' },
  { id: 'maps', label: 'Maps', icon: '◎' },
  { id: 'parkrun', label: 'Parkrun', icon: '★' },
  { id: 'plan', label: 'Plan', icon: '▤' },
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
