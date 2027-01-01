import { useId, useMemo, useRef, useState } from 'react';
import { searchPlaces, type PlaceResult, type TownRow } from '../lib/place-search';
import type { ParkrunLocation } from '../lib/parkrun';
import towns from '../data/towns.json';

/** Type a town or parkrun course and pick it (ARIA combobox with a listbox; arrows, Enter, Escape). */
export function PlaceSearch({
  locations,
  onPick,
  clearOnPick = false,
}: {
  locations: ParkrunLocation[];
  onPick: (place: PlaceResult) => void;
  /** Empty the box after a pick, ready for another place. */
  clearOnPick?: boolean;
}) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchPlaces(text, towns as TownRow[], locations), [text, locations]);
  const showList = open && text.trim().length >= 2;

  function choose(p: PlaceResult) {
    onPick(p);
    setText(clearOnPick ? '' : p.label);
    setOpen(false);
  }

  return (
    <div className="place-search">
      <label htmlFor={`${listId}-input`} className="place-search-label">
        Search a town or parkrun
      </label>
      <input
        id={`${listId}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        value={text}
        placeholder="e.g. Chester"
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && showList && results[active]) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      <ul id={listId} role="listbox" aria-label="Matching places" className="place-list" hidden={!showList}>
        {results.map((r, i) => (
          <li
            key={`${r.label}-${r.lat}-${r.lng}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            className={i === active ? 'is-active' : ''}
            onMouseDown={(e) => {
              e.preventDefault();
              choose(r);
            }}
          >
            <strong>{r.label}</strong>
            <span>{r.sub}</span>
          </li>
        ))}
        {showList && results.length === 0 ? <li role="option" aria-selected="false" aria-disabled="true">No match yet</li> : null}
      </ul>
      <p className="visually-hidden" role="status">
        {showList ? `${results.length} suggestion${results.length === 1 ? '' : 's'}` : ''}
      </p>
    </div>
  );
}
