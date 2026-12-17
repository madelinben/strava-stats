/**
 * Build public/data/festive.json (events running on Christmas Day / New Year's Day)
 * from a copy of parkrun's special-events table. parkrun blocks automated requests to
 * that page, so copy the table from your browser into a text file and run:
 *   pnpm run festive:import path/to/table.txt [season]
 * Each row is "Event name <tab> Region <tab> Christmas Day <tab> New Year's Day" where
 * ✅ = running, ❌ = not running, blank = not declared yet. Only senior events that
 * exist in parkruns.json are kept (junior events are skipped).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PARKRUNS = join(ROOT, 'public', 'data', 'parkruns.json');
const OUT = join(ROOT, 'public', 'data', 'festive.json');
const SOURCE = 'https://www.parkrun.org.uk/special-events/';

// Both days are a Friday in 2026/27 and the national start time is 9am. The table has no
// per-event times, so every event gets this; the app tells people to check the event page.
const START_TIME = '09:00';

interface Event {
  name: string;
  slug: string;
}

/** "Abbot’s Wood", "Abbot's Wood" and "Brighton & Hove" → comparable keys. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
}

function main(): void {
  const [file, season = '2026/27'] = process.argv.slice(2);
  if (!file) throw new Error('Usage: pnpm run festive:import <table.txt> [season]');

  const { events } = JSON.parse(readFileSync(PARKRUNS, 'utf8')) as { events: Event[] };
  const index = new Map<string, Event[]>();
  for (const e of events) {
    for (const key of new Set([norm(e.name), norm(e.slug)])) {
      index.set(key, [...(index.get(key) ?? []), e]);
    }
  }
  const unique = (key: string): Event | undefined => {
    const hits = [...new Set(index.get(key) ?? [])];
    return hits.length === 1 ? hits[0] : undefined;
  };
  // The page sometimes drops a word from the name ("Southwick Country" vs "Southwick Country Park").
  const uniquePrefix = (key: string): Event | undefined => {
    const hits = new Set(events.filter((e) => norm(e.name).startsWith(key)));
    return hits.size === 1 ? [...hits][0] : undefined;
  };

  const christmas: Record<string, string> = {};
  const newYear: Record<string, string> = {};
  const unmatched: string[] = [];
  let rows = 0;
  let junior = 0;

  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const cols = line.split('\t');
    if (cols.length < 4) continue;
    const [label, , xmas, nyd] = cols.map((c) => c.trim());
    if (!/parkrun/i.test(label) || (xmas + nyd !== '' && !/[✅❌]/.test(xmas + nyd))) continue;
    rows++;
    if (/\bjunior\b/i.test(label)) {
      junior++;
      continue;
    }
    const running = { xmas: xmas.includes('✅'), nyd: nyd.includes('✅') };
    if (!running.xmas && !running.nyd) continue;

    // "Albert parkrun, Middlesbrough": try the full "Albert, Middlesbrough", then just "Albert".
    const m = label.match(/^(.*?)\s+parkrun\b,?\s*(.*)$/i);
    const base = m?.[1] ?? label;
    const place = m?.[2] ?? '';
    const event = (place && unique(norm(`${base} ${place}`))) || unique(norm(base)) || uniquePrefix(norm(base));
    if (!event) {
      unmatched.push(`${label}  [${running.xmas ? 'Xmas ' : ''}${running.nyd ? 'NYD' : ''}]`);
      continue;
    }
    if (running.xmas) christmas[event.slug] = START_TIME;
    if (running.nyd) newYear[event.slug] = START_TIME;
  }

  if (rows === 0) throw new Error(`No table rows found in ${file}; expected tab-separated rows with ✅/❌.`);

  const out = {
    updatedAt: new Date().toISOString().slice(0, 10),
    season,
    source: SOURCE,
    christmas,
    newYear,
  };
  writeFileSync(OUT, JSON.stringify(out), 'utf8');
  console.log(`${rows} rows (${junior} junior skipped)`);
  console.log(`Wrote ${Object.keys(christmas).length} Christmas Day and ${Object.keys(newYear).length} New Year's Day events → ${OUT}`);
  if (unmatched.length) {
    console.log(`\n${unmatched.length} running events not in parkruns.json (abroad, or names that did not match):`);
    for (const u of unmatched) console.log(`  ${u}`);
  }
}

main();
