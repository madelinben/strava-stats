// Copies every photo listed in public/data/photos.json onto this site, so the browser can draw them on a canvas
// (Strava's image host does not allow that for other sites) and the gallery keeps working if Strava links expire.
// Remote https urls are downloaded and rewritten to "photos/<activity>-<n>.jpg" (relative to data/).
// Already-relative urls are fetched from the live site when the file is not here yet (builds that reuse live data).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = process.cwd();
const FILE = join(ROOT, 'public', 'data', 'photos.json');
const LIVE = process.env.LIVE_DATA_BASE ?? 'https://madelinben.github.io/strava-stats/data/';

if (!existsSync(FILE)) {
  console.log('No photos.json, nothing to mirror');
  process.exit(0);
}
const data = JSON.parse(readFileSync(FILE, 'utf8'));
const jobs = [];
for (const [id, list] of Object.entries(data.byActivity ?? {})) {
  list.forEach((p, n) => jobs.push({ list, p, name: `photos/${id}-${n}.jpg` }));
}

async function run({ p, name }) {
  const local = join(ROOT, 'public', 'data', name);
  if (existsSync(local)) {
    p.url = name;
    return true;
  }
  const src = /^https:\/\//.test(p.url) ? p.url : LIVE + p.url;
  try {
    const res = await fetch(src);
    if (!res.ok) throw new Error(String(res.status));
    mkdirSync(dirname(local), { recursive: true });
    writeFileSync(local, Buffer.from(await res.arrayBuffer()));
    p.url = name;
    return true;
  } catch (e) {
    console.warn(`Could not copy ${src}: ${e.message}`);
    return false;
  }
}

let copied = 0;
const failed = new Set();
for (let i = 0; i < jobs.length; i += 8) {
  const batch = jobs.slice(i, i + 8);
  const results = await Promise.all(batch.map(run));
  results.forEach((ok, k) => {
    if (ok) copied++;
    else failed.add(batch[k].p);
  });
}
// A relative url that could not be fetched points at nothing: drop it. Remote ones stay as they were.
for (const list of Object.values(data.byActivity ?? {})) {
  for (let k = list.length - 1; k >= 0; k--) if (failed.has(list[k]) && !/^https:\/\//.test(list[k].url)) list.splice(k, 1);
}
writeFileSync(FILE, JSON.stringify(data) + '\n', 'utf8');
console.log(`Mirrored ${copied} of ${jobs.length} photos`);
