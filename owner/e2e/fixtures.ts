import type { Page } from '@playwright/test';

export const nav = (page: Page) => page.getByRole('navigation', { name: 'Sections' });

/** Pick the activity type before the app loads (it is remembered in localStorage). */
export async function chooseSport(page: Page, sport: string) {
  await page.addInitScript((id) => localStorage.setItem('strava-sport', id), sport);
}

/** Google/Strava polyline encoding (precision 5), so tests can describe a route as points. */
export function encodePolyline(points: Array<[number, number]>): string {
  let prevLat = 0;
  let prevLng = 0;
  let out = '';
  const enc = (v: number) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    let s = '';
    while (n >= 0x20) {
      s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    return s + String.fromCharCode(n + 63);
  };
  for (const [lat, lng] of points) {
    const la = Math.round(lat * 1e5);
    const lo = Math.round(lng * 1e5);
    out += enc(la - prevLat) + enc(lo - prevLng);
    prevLat = la;
    prevLng = lo;
  }
  return out;
}

interface Bundle {
  activityLog: unknown[];
  pointsByBucket: Record<string, unknown[]>;
  routesByBucket: Record<string, unknown[]>;
}

export interface TestHike {
  id: number;
  name: string;
  date: string;
  distanceKm: number;
  elevationM: number;
  start: [number, number];
  route: Array<[number, number]>;
}

/** Serve the seeded dashboard with hikes added to every year bundle (the seed has none). */
export async function mockHikes(page: Page, hikes: TestHike[]) {
  await page.route('**/data/dashboard.json', async (route) => {
    const res = await route.fetch();
    const data = (await res.json()) as { years: Record<string, Bundle> };
    for (const year of Object.values(data.years)) {
      for (const h of hikes) {
        year.activityLog.push({
          id: h.id,
          name: h.name,
          type: 'Hike',
          date: h.date,
          distanceKm: h.distanceKm,
          movingTime: '5h 10m',
          movingTimeSec: 18600,
          pace: '17:00 /km',
          elevationM: h.elevationM,
        });
        (year.pointsByBucket.hike ??= []).push({ id: h.id, lat: h.start[0], lng: h.start[1], name: h.name, date: h.date });
        (year.routesByBucket.hike ??= []).push({ id: h.id, date: h.date, polyline: encodePolyline(h.route) });
      }
    }
    await route.fulfill({ response: res, json: data });
  });
}

/** A hike in the Yorkshire Dales that passes over Pen-y-ghent (54.15601, -2.24874). */
export const PEN_Y_GHENT_HIKE: TestHike = {
  id: 8_100_001,
  name: 'Pen-y-ghent from Horton',
  date: '2026-03-14',
  distanceKm: 16.4,
  elevationM: 640,
  start: [54.1498, -2.2975],
  route: [
    [54.1498, -2.2975],
    [54.1535, -2.2705],
    [54.15601, -2.24874],
    [54.1535, -2.2705],
    [54.1498, -2.2975],
  ],
};

/** Serve the seeded dashboard with a 2025 year as a copy of 2026 with every date moved back a year. */
export async function mockPreviousYear(page: Page) {
  await page.route('**/data/dashboard.json', async (route) => {
    const res = await route.fetch();
    const data = (await res.json()) as { years: Record<string, unknown>; availableYears: number[] };
    data.years['2025'] = JSON.parse(JSON.stringify(data.years['2026']).replace(/2026-/g, '2025-'));
    data.availableYears = [...new Set([...data.availableYears, 2025])].sort((a, b) => b - a);
    await route.fulfill({ response: res, json: data });
  });
}

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

interface LogItem {
  id: number;
  date: string;
  type: string;
  name: string;
}

async function firstActivities(page: Page, url: string, count: number): Promise<LogItem[]> {
  const res = await page.request.get(url.replace(/data\/[^/]+$/, 'data/dashboard.json'));
  const data = (await res.json()) as { years: Record<string, { activityLog: LogItem[] }> };
  return data.years['2026'].activityLog.slice(0, count);
}

/** Give the first few 2026 activities `perActivity` synced photos each (tiny inline images). */
export async function mockPhotos(page: Page, activities = 4, perActivity = 1) {
  await page.route('**/data/photos.json', async (route) => {
    const log = await firstActivities(page, route.request().url(), activities);
    const byActivity: Record<string, Array<{ url: string }>> = {};
    for (const a of log) byActivity[String(a.id)] = Array.from({ length: perActivity }, () => ({ url: PIXEL }));
    await route.fulfill({ json: { generatedAt: new Date().toISOString(), byActivity } });
  });
}

/** One completed event on the day of the first 2026 activity, which has three synced photos. */
export async function mockEventWithPhotos(page: Page) {
  await page.route('**/data/events.json', async (route) => {
    const [a] = await firstActivities(page, route.request().url(), 1);
    await route.fulfill({
      json: [{ id: 'e2e-event', title: 'E2E Test Event', distanceKm: 5, activityType: a.type, date: a.date, officialTime: '25:00' }],
    });
  });
  await page.route('**/data/photos.json', async (route) => {
    const [a] = await firstActivities(page, route.request().url(), 1);
    await route.fulfill({
      json: { generatedAt: new Date().toISOString(), byActivity: { [String(a.id)]: [{ url: PIXEL }, { url: PIXEL }, { url: PIXEL }, { url: PIXEL }] } },
    });
  });
}

/** The first days of 2027: the sync has started a new year that has no activities yet, 2026 is complete. */
export async function mockNewYear(page: Page) {
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
  await page.route('**/data/dashboard.json', async (route) => {
    const res = await route.fetch();
    const data = (await res.json()) as { years: Record<string, Record<string, unknown>>; availableYears: number[]; currentYear: number };
    data.years['2027'] = { ...data.years['2026'], activityLog: [], heatmap: [], pointsByBucket: {}, routesByBucket: {}, regionsByBucket: {} };
    data.availableYears = [2026, 2027];
    data.currentYear = 2027;
    await route.fulfill({ response: res, json: data });
  });
}
