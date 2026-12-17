/**
 * Writes public/data/running-pbs.json (5k / 10k / 21.1k best efforts) from dashboard.json.
 * It makes no network calls: the data was already fetched by the daily Strava sync (or reused from the live site).
 * The Android home-screen widget reads this tiny file instead of the full dashboard.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runningPbs } from '../src/lib/running-pbs.ts';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const source = join(DATA, 'dashboard.json');

if (!existsSync(source)) {
  console.log('running-pbs: no dashboard.json, skipped');
} else {
  const out = runningPbs(JSON.parse(readFileSync(source, 'utf8')));
  if (!out) console.log('running-pbs: no best efforts in dashboard.json, skipped');
  else {
    writeFileSync(join(DATA, 'running-pbs.json'), JSON.stringify(out) + '\n');
    console.log(`running-pbs: wrote ${out.pbs.map((p) => `${p.label} ${p.value}`).join(', ')}`);
  }
}
