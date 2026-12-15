import type { OrderedTab } from '../lib/sports';

/** Top-level sport filter: a native select (OS picker on phones, accessible by default). */
export function SportSelect({
  tabs,
  value,
  onChange,
}: {
  tabs: OrderedTab[];
  value: string;
  onChange: (sport: string) => void;
}) {
  return (
    <label className="sport-select">
      <span className="sport-select-label">Sport</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">All sports</option>
        {tabs.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label} ({t.count})
          </option>
        ))}
      </select>
    </label>
  );
}
