import { useEffect, useId, useRef, useState } from 'react';
import type { ThemeChoice } from '../lib/theme';

const THEMES: [ThemeChoice, string][] = [
  ['system', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

/** Account button with a disclosure panel for site preferences (theme today). */
export function AccountMenu({
  name,
  initials,
  updated,
  theme,
  onTheme,
}: {
  name: string;
  initials: string;
  updated: string;
  theme: ThemeChoice;
  onTheme: (t: ThemeChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div className="account" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="account-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="account-name">{name}</span>
        <span className="account-caret" aria-hidden="true">
          {open ? '▴' : '▾'}
        </span>
        <span className="visually-hidden">, site preferences</span>
      </button>
      {open ? (
        <div id={panelId} className="account-panel">
          <h2 className="account-panel-title">Site preferences</h2>
          <fieldset className="theme-fieldset">
            <legend>Colour theme</legend>
            <div className="export-seg" role="radiogroup" aria-label="Colour theme">
              {THEMES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={theme === id}
                  className={theme === id ? 'is-active' : ''}
                  onClick={() => onTheme(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="muted">Auto follows your phone's light or dark setting.</p>
          </fieldset>
          <p className="muted">Data updated {updated}</p>
        </div>
      ) : null}
    </div>
  );
}
