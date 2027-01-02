import type { GroupId } from '../lib/groups';

interface Props {
  groups: readonly { id: GroupId; name: string }[];
  value: GroupId | null;
  onChange: (group: GroupId | null) => void;
}

/** Limits the Stats page to one recurring group. */
export function GroupFilter({ groups, value, onChange }: Props) {
  return (
    <div className="chips gallery-filters" role="group" aria-label="Activity group">
      {[{ id: null, name: 'Everything' }, ...groups].map((g) => (
        <button
          key={g.name}
          type="button"
          className={`gallery-chip${value === g.id ? ' is-active' : ''}`}
          aria-pressed={value === g.id}
          onClick={() => onChange(g.id)}
        >
          {g.name}
        </button>
      ))}
    </div>
  );
}
