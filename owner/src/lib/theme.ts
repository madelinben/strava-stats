import { useCallback, useEffect, useState } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'strava-theme';

/**
 * Per-sport accent. `primary` holds white text at 7:1 (WCAG AAA) and is the button/stripe colour;
 * `onDark` holds 7:1 as text on the dark card colour (both checked in theme.test.ts).
 */
export const SPORT_THEMES: Record<
  string,
  { primary: string; secondary: string; onDark: string }
> = {
  home: { primary: '#9a3412', secondary: '#fc5200', onDark: '#fdba74' },
  run: { primary: '#065f46', secondary: '#10b981', onDark: '#6ee7b7' },
  ride: { primary: '#1e40af', secondary: '#3b82f6', onDark: '#bfdbfe' },
  walk: { primary: '#9a3412', secondary: '#f97316', onDark: '#fdba74' },
  hike: { primary: '#6b21a8', secondary: '#a855f7', onDark: '#e9d5ff' },
  rowing: { primary: '#155e75', secondary: '#06b6d4', onDark: '#a5f3fc' },
  soccer: { primary: '#713f12', secondary: '#eab308', onDark: '#fde047' },
  padel: { primary: '#9d174d', secondary: '#ec4899', onDark: '#fbcfe8' },
  triathlon: { primary: '#5b21b6', secondary: '#8b5cf6', onDark: '#ddd6fe' },
  other: { primary: '#475569', secondary: '#64748b', onDark: '#e2e8f0' },
};

export function sportTheme(id: string): { primary: string; secondary: string; onDark: string } {
  return SPORT_THEMES[id] ?? SPORT_THEMES.other;
}

function resolve(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'system') return choice;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function read(): ThemeChoice {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

/** Theme choice saved on this device; sets `data-theme` on <html> (index.html sets it before first paint). */
export function useTheme(): { choice: ThemeChoice; set: (c: ThemeChoice) => void } {
  const [choice, setChoice] = useState<ThemeChoice>(read);

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = resolve(choice);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [choice]);

  const set = useCallback((next: ThemeChoice) => {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
    setChoice(next);
  }, []);

  return { choice, set };
}
