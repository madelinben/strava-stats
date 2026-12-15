import { useCallback, useEffect, useState } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'strava-theme';

/** Per-sport accent. Every `primary` keeps white text at 4.5:1 or better (checked in theme.test.ts). */
export const SPORT_THEMES: Record<string, { primary: string; secondary: string }> = {
  home: { primary: '#c2410c', secondary: '#fc5200' },
  run: { primary: '#047857', secondary: '#10b981' },
  ride: { primary: '#1d4ed8', secondary: '#3b82f6' },
  walk: { primary: '#c2410c', secondary: '#f97316' },
  hike: { primary: '#7e22ce', secondary: '#a855f7' },
  rowing: { primary: '#0e7490', secondary: '#06b6d4' },
  soccer: { primary: '#a16207', secondary: '#eab308' },
  padel: { primary: '#be185d', secondary: '#ec4899' },
  triathlon: { primary: '#6d28d9', secondary: '#8b5cf6' },
  other: { primary: '#475569', secondary: '#64748b' },
};

export function sportTheme(id: string): { primary: string; secondary: string } {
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
export function useTheme(): { choice: ThemeChoice; cycle: () => void } {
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

  const cycle = useCallback(() => {
    setChoice((c) => {
      const next: ThemeChoice = c === 'system' ? 'light' : c === 'light' ? 'dark' : 'system';
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
      return next;
    });
  }, []);

  return { choice, cycle };
}
