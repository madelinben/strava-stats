import type { ActivityLite, SportRoute } from '../types';
import { bucketForSport } from './sports';
import { decodePolyline } from './polyline';

/** One colour per activity type on the dark "wrapped" cards (bright enough for a near-black ground). */
export const YEAR_COLOURS: Record<string, string> = {
  ride: '#fb7a3c',
  run: '#e6ef5e',
  hike: '#5eead4',
  walk: '#f9a8d4',
  rowing: '#7dd3fc',
  padel: '#f472b6',
  soccer: '#facc15',
  triathlon: '#c4b5fd',
  other: '#94a3b8',
};
export const yearColour = (bucketId: string): string => YEAR_COLOURS[bucketId] ?? YEAR_COLOURS.other;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface SportShare {
  id: string;
  label: string;
  count: number;
  km: number;
}

export interface MonthSummary {
  month: number;
  activities: number;
  km: number;
  seconds: number;
  elevationM: number;
  activeDays: number;
  longest: ActivityLite | null;
  topSport: SportShare | null;
  sports: SportShare[];
}

export interface YearSummary {
  activities: number;
  km: number;
  seconds: number;
  elevationM: number;
  activeDays: number;
  longestStreak: number;
  longest: ActivityLite | null;
  biggestClimb: ActivityLite | null;
  busiestMonth: MonthSummary | null;
  busiestWeekday: { name: string; count: number } | null;
  topSport: SportShare | null;
  sports: SportShare[];
}

const monthOf = (iso: string) => Number(iso.slice(5, 7)) - 1;

function shares(log: ActivityLite[]): SportShare[] {
  const by = new Map<string, SportShare>();
  for (const a of log) {
    const b = bucketForSport(a.type);
    const s = by.get(b.id) ?? { id: b.id, label: b.label, count: 0, km: 0 };
    s.count += 1;
    s.km += a.distanceKm;
    by.set(b.id, s);
  }
  return [...by.values()].sort((x, y) => y.count - x.count || y.km - x.km);
}

const longestOf = (log: ActivityLite[]) =>
  log.reduce<ActivityLite | null>((m, a) => (!m || a.distanceKm > m.distanceKm ? a : m), null);

export function summariseMonth(log: ActivityLite[], month: number): MonthSummary {
  const inMonth = log.filter((a) => monthOf(a.date) === month);
  const sports = shares(inMonth);
  return {
    month,
    activities: inMonth.length,
    km: inMonth.reduce((s, a) => s + a.distanceKm, 0),
    seconds: inMonth.reduce((s, a) => s + a.movingTimeSec, 0),
    elevationM: inMonth.reduce((s, a) => s + (a.elevationM ?? 0), 0),
    activeDays: new Set(inMonth.map((a) => a.date)).size,
    longest: longestOf(inMonth),
    topSport: sports[0] ?? null,
    sports,
  };
}

/** Longest run of consecutive calendar days with at least one activity. */
export function longestStreak(dates: Iterable<string>): number {
  const days = [...new Set(dates)].map((d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] - days[i - 1] === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export function summariseYear(log: ActivityLite[]): YearSummary {
  const months = Array.from({ length: 12 }, (_, m) => summariseMonth(log, m));
  const weekdays = new Array<number>(7).fill(0);
  for (const a of log) weekdays[new Date(`${a.date}T12:00:00Z`).getUTCDay()] += 1;
  const topDay = weekdays.indexOf(Math.max(...weekdays));
  const sports = shares(log);
  const busiest = months.reduce<MonthSummary | null>((m, x) => (x.activities > 0 && (!m || x.km > m.km) ? x : m), null);
  return {
    activities: log.length,
    km: log.reduce((s, a) => s + a.distanceKm, 0),
    seconds: log.reduce((s, a) => s + a.movingTimeSec, 0),
    elevationM: log.reduce((s, a) => s + (a.elevationM ?? 0), 0),
    activeDays: new Set(log.map((a) => a.date)).size,
    longestStreak: longestStreak(log.map((a) => a.date)),
    longest: longestOf(log),
    biggestClimb: log.reduce<ActivityLite | null>((m, a) => ((a.elevationM ?? 0) > (m?.elevationM ?? 0) ? a : m), null),
    busiestMonth: busiest,
    busiestWeekday: log.length ? { name: WEEKDAYS[topDay], count: weekdays[topDay] } : null,
    topSport: sports[0] ?? null,
    sports,
  };
}

/** Months to show for "so far": January to the latest month with an activity (this year: to today's month). */
export function monthsSoFar(log: ActivityLite[], year: number, today: Date = new Date()): number[] {
  const last = log.length ? Math.max(...log.map((a) => monthOf(a.date))) : -1;
  const upto = year === today.getFullYear() ? Math.max(last, today.getMonth()) : last;
  return Array.from({ length: upto + 1 }, (_, i) => i);
}

export function formatHours(seconds: number): string {
  const h = seconds / 3600;
  return h >= 100 ? `${Math.round(h)}` : h.toFixed(1);
}

export interface Glyph {
  d: string;
  bucketId: string;
  id: number;
}

const toXY = (pts: Array<[number, number]>): Array<[number, number]> => {
  const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  return pts.map(([lat, lng]) => [lng * k, -lat]);
};

/** A route as an SVG path scaled to sit centred in a `size` square at (x, y): the shape of the
 * activity with no map. Long routes are thinned to about `maxPoints` so a year of them stays light. */
export function glyphPath(polyline: string, x: number, y: number, size: number, maxPoints = 48): string | null {
  const raw = decodePolyline(polyline);
  if (raw.length < 2) return null;
  const stride = Math.max(1, Math.floor(raw.length / maxPoints));
  const pts = raw.filter((_, i) => i % stride === 0 || i === raw.length - 1);
  const xy = toXY(pts);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX;
  const h = Math.max(...ys) - minY;
  const span = Math.max(w, h);
  if (span === 0) return null;
  const scale = size / span;
  const offX = x + (size - w * scale) / 2;
  const offY = y + (size - h * scale) / 2;
  return xy
    .map(([px, py], i) => `${i ? 'L' : 'M'}${(offX + (px - minX) * scale).toFixed(1)} ${(offY + (py - minY) * scale).toFixed(1)}`)
    .join('');
}

export interface PosterLayout {
  glyphs: Glyph[];
  cols: number;
  rows: number;
  cell: number;
}

export const POSTER = { w: 1080, h: 1350, margin: 72, gridTop: 250, gridBottom: 1130 };

/** Lay out one glyph per route in a grid that fills the poster, oldest first. */
export function layoutPoster(routes: Array<SportRoute & { bucketId: string }>, maxRoutes = 420): PosterLayout {
  const list = [...routes].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).slice(-maxRoutes);
  const gridW = POSTER.w - 2 * POSTER.margin;
  const gridH = POSTER.gridBottom - POSTER.gridTop;
  const n = Math.max(list.length, 1);
  // The fewest columns (so the largest cells) whose rows all fit above the title.
  let cols = Math.ceil(gridW / 150);
  while (Math.ceil(n / cols) * (gridW / cols) > gridH) cols += 1;
  const cellW = gridW / cols;
  const cell = cellW;
  const glyphs: Glyph[] = [];
  list.forEach((r, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const size = Math.min(cellW, cell) * 0.78;
    const d = glyphPath(r.polyline, POSTER.margin + col * cellW + (cellW - size) / 2, POSTER.gridTop + row * cell + (cell - size) / 2, size);
    if (d) glyphs.push({ d, bucketId: r.bucketId, id: r.id });
  });
  return { glyphs, cols, rows: Math.ceil(list.length / cols), cell };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The "shape of my year" poster as an SVG string: one source for the page and the PNG download. */
export function posterSvg(opts: {
  layout: PosterLayout;
  /** A year, or a span such as "2024–27". */
  year: number | string;
  km: number;
  title?: string;
  legend: Array<{ id: string; label: string }>;
}): string {
  const { layout, year, km, legend } = opts;
  const { w, h, margin } = POSTER;
  const mono = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
  const sans = "'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
  const lines = layout.glyphs
    .map((g) => `<path d="${g.d}" stroke="${yearColour(g.bucketId)}" />`)
    .join('');
  let lx = margin;
  const key = legend
    .map((l) => {
      const out = `<circle cx="${lx + 9}" cy="172" r="9" fill="${yearColour(l.id)}"/><text x="${lx + 28}" y="180" font-size="26" fill="#e5e7eb" font-family="${mono}" letter-spacing="2">${esc(l.label.toUpperCase())}</text>`;
      lx += 70 + l.label.length * 17;
      return out;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(opts.title ?? `The shape of my ${year}`)}: ${layout.glyphs.length} routes">
<rect width="${w}" height="${h}" fill="#0b0b0d"/>
<text x="${margin}" y="104" font-size="26" fill="#e5e7eb" font-family="${mono}" letter-spacing="3">STRAVA STATS</text>
<text x="${w - margin}" y="104" font-size="26" fill="#e5e7eb" font-family="${mono}" letter-spacing="3" text-anchor="end">FIELD REPORT / ${year}</text>
<rect x="${margin}" y="126" width="${w - 2 * margin}" height="2" fill="#4b5563"/>
${key}
<g fill="none" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${lines}</g>
<rect x="${margin}" y="1160" width="${w - 2 * margin}" height="2" fill="#4b5563"/>
<text x="${margin}" y="1262" font-size="104" font-weight="800" fill="#ffffff" font-family="${sans}" textLength="${w - 2 * margin}" lengthAdjust="spacingAndGlyphs">${esc(opts.title ?? 'THE SHAPE OF MY YEAR')}</text>
<text x="${margin}" y="1322" font-size="26" fill="#9ca3af" font-family="${mono}" letter-spacing="2">${layout.glyphs.length} GPS ROUTES / ${km.toLocaleString('en-GB', { maximumFractionDigits: 1 })} KM / ${year}</text>
</svg>`;
}

const dayOfYear = (iso: string) =>
  Math.floor((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(+iso.slice(0, 4), 0, 1)) / 86_400_000) + 1;

/** Activities up to and including a month/day (month 0-11), so two periods are compared like for like. */
export function upTo(log: ActivityLite[], month: number, day: number): ActivityLite[] {
  return log.filter((a) => {
    const m = monthOf(a.date);
    return m < month || (m === month && Number(a.date.slice(8, 10)) <= day);
  });
}

/** The cut-off for comparing a year with the one before: today in the current year, else the year's end. */
export function yearCutoff(year: number, today: Date = new Date()): { month: number; day: number } {
  return year === today.getFullYear() ? { month: today.getMonth(), day: today.getDate() } : { month: 11, day: 31 };
}

/** Running kilometres by day (index 0 = day 1) across `length` days; `dayOf` maps an activity to its day. */
export function cumulativeKm(log: ActivityLite[], dayOf: (a: ActivityLite) => number, length: number): number[] {
  const perDay = new Array<number>(length).fill(0);
  for (const a of log) {
    const d = dayOf(a);
    if (d >= 1 && d <= length) perDay[d - 1] += a.distanceKm;
  }
  let run = 0;
  return perDay.map((v) => (run += v));
}

export interface Comparison {
  title: string;
  thisLabel: string;
  lastLabel: string;
  /** What the like-for-like window is, e.g. "1 Jan – 22 Dec". */
  window: string;
  thisTotals: YearSummary;
  lastTotals: YearSummary;
  /** Last period in full, for the footnote. */
  lastFull: YearSummary;
  thisSeries: number[];
  lastSeries: number[];
  /** x-axis end labels for the chart. */
  axis: [string, string];
}

const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** This year so far against the same days of last year. */
export function compareYears(thisLog: ActivityLite[], lastLog: ActivityLite[], year: number, today: Date = new Date()): Comparison {
  const { month, day } = yearCutoff(year, today);
  const cutoffDoy = dayOfYear(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  const lastDays = year % 4 === 1 ? 366 : 365;
  const dayOf = (a: ActivityLite) => dayOfYear(a.date);
  const thisPart = upTo(thisLog, month, day);
  const lastPart = upTo(lastLog, month, day);
  return {
    title: `${year} vs ${year - 1}`,
    thisLabel: String(year),
    lastLabel: String(year - 1),
    window: `1 Jan – ${day} ${MONTHS[month]}`,
    thisTotals: summariseYear(thisPart),
    lastTotals: summariseYear(lastPart),
    lastFull: summariseYear(lastLog),
    thisSeries: cumulativeKm(thisPart, dayOf, cutoffDoy),
    lastSeries: cumulativeKm(lastLog, dayOf, lastDays),
    axis: ['1 Jan', '31 Dec'],
  };
}

/** A month so far against the month before it, over the same days. January compares with last December. */
export function compareMonths(
  thisLog: ActivityLite[],
  lastYearLog: ActivityLite[],
  year: number,
  month: number,
  today: Date = new Date(),
): Comparison {
  const prevMonth = month === 0 ? 11 : month - 1;
  const prevLog = (month === 0 ? lastYearLog : thisLog).filter((a) => monthOf(a.date) === prevMonth);
  const cur = thisLog.filter((a) => monthOf(a.date) === month);
  const isNow = year === today.getFullYear() && month === today.getMonth();
  const day = isNow ? today.getDate() : daysInMonth(year, month);
  const prevYear = month === 0 ? year - 1 : year;
  const prevLen = daysInMonth(prevYear, prevMonth);
  const dayOf = (a: ActivityLite) => Number(a.date.slice(8, 10));
  const within = (log: ActivityLite[]) => log.filter((a) => dayOf(a) <= day);
  return {
    title: `${MONTH_NAMES[month]} vs ${MONTH_NAMES[prevMonth]}`,
    thisLabel: MONTH_NAMES[month],
    lastLabel: MONTH_NAMES[prevMonth],
    window: `1 – ${day} ${MONTHS[month]} against 1 – ${Math.min(day, prevLen)} ${MONTHS[prevMonth]}`,
    thisTotals: summariseYear(within(cur)),
    lastTotals: summariseYear(prevLog.filter((a) => dayOf(a) <= Math.min(day, prevLen))),
    lastFull: summariseYear(prevLog),
    thisSeries: cumulativeKm(within(cur), dayOf, day),
    lastSeries: cumulativeKm(prevLog, dayOf, prevLen),
    axis: ['1', String(Math.max(daysInMonth(year, month), prevLen))],
  };
}

/** Change from last to this as a short label: "▲ 12%", "▼ 8%", "no change", or "new" when there was nothing before. */
export function deltaLabel(now: number, before: number): { text: string; dir: 'up' | 'down' | 'flat' } {
  if (before === 0) return now > 0 ? { text: 'new', dir: 'up' } : { text: '–', dir: 'flat' };
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return { text: 'no change', dir: 'flat' };
  return { text: `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`, dir: pct > 0 ? 'up' : 'down' };
}

/** "2024–27" for activities over several years, "2026" within one. */
export function spanOf(log: ActivityLite[]): string {
  const years = log.map((a) => a.date.slice(0, 4)).sort();
  const [first = '', last = ''] = [years[0], years.at(-1)];
  return first === last ? first : `${first}–${last.slice(2)}`;
}
