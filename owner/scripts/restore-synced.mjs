// Brings back what earlier syncs already fetched from Strava (route streams, best efforts) from the live site, so
// `pnpm run sync` only asks Strava for what is new. A CI checkout starts empty, and Strava allows a limited number of
// requests per 15 minutes. Nothing here is required: whatever cannot be restored is simply fetched again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DATA = join(process.cwd(), 'public', 'data');
const LIVE = process.env.LIVE_DATA_BASE ?? 'https://madelinben.github.io/strava-stats/data/';

async function getJson(name) {
  try {
    const res = await fetch(LIVE + name);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

mkdirSync(join(DATA, 'streams'), { recursive: true });

const efforts = await getJson('effort-sources.json');
if (efforts) writeFileSync(join(DATA, 'effort-sources.json'), JSON.stringify(efforts) + '\n', 'utf8');

// With route trimming on, routes already on the site may be untrimmed: fetch them again instead of restoring them.
const trimming = /TRIM_ROUTES\s*=\s*true/.test(readFileSync(join(process.cwd(), 'src', 'lib', 'constants.ts'), 'utf8'));
const dashboard = trimming ? null : await getJson('dashboard.json');
const ids = new Set(Object.values(dashboard?.years ?? {}).flatMap((y) => (y.activityLog ?? []).map((a) => a.id)));
const todo = [...ids].filter((id) => !existsSync(join(DATA, 'streams', `${id}.json`)));
let restored = 0;
for (let i = 0; i < todo.length; i += 8) {
  await Promise.all(
    todo.slice(i, i + 8).map(async (id) => {
      const stream = await getJson(`streams/${id}.json`);
      if (!stream) return;
      writeFileSync(join(DATA, 'streams', `${id}.json`), JSON.stringify(stream) + '\n', 'utf8');
      restored += 1;
    }),
  );
}
console.log(`Restored ${restored} of ${ids.size} route streams and ${Object.keys(efforts ?? {}).length} runs' best efforts from the live site`);
