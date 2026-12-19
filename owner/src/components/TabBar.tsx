export type ViewId = 'home' | 'stats' | 'maps' | 'parkrun' | 'summits' | 'events' | 'gallery' | 'target';

export interface ViewDef {
  id: ViewId;
  label: string;
  icon: string;
}

/** Tabs every activity type has. */
const BASE_VIEWS: ViewDef[] = [
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'stats', label: 'Stats', icon: '◔' },
  { id: 'maps', label: 'Maps', icon: '◎' },
  { id: 'events', label: 'Events', icon: '★' },
  { id: 'gallery', label: 'Gallery', icon: '▣' },
  { id: 'target', label: 'Target', icon: '⚑' },
];

/** Extra tabs that only exist while one activity type is selected (key = sport bucket id). */
export const SPORT_VIEWS: Record<string, ViewDef[]> = {
  run: [{ id: 'parkrun', label: 'Parkrun', icon: '◉' }],
  hike: [{ id: 'summits', label: 'Summits', icon: '▲' }],
};

/** Every tab there can be, for routing and page titles. */
export const ALL_VIEWS: ViewDef[] = [...BASE_VIEWS, ...Object.values(SPORT_VIEWS).flat()];

/** The tabs for the selected activity type: the base tabs, with its own tabs after Maps. */
export function viewsFor(sport: string): ViewDef[] {
  const after = BASE_VIEWS.findIndex((v) => v.id === 'maps') + 1;
  return [...BASE_VIEWS.slice(0, after), ...(SPORT_VIEWS[sport] ?? []), ...BASE_VIEWS.slice(after)];
}

/** Bottom bar on phones, left rail on wide screens (see .tabbar in index.css). */
export function TabBar({
  views,
  view,
  onChange,
}: {
  views: ViewDef[];
  view: ViewId;
  onChange: (v: ViewId) => void;
}) {
  return (
    <nav className="tabbar" aria-label="Sections">
      {views.map((v) => (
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
