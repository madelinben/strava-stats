/**
 * Regenerate public/data/festive.json from parkrun's Christmas & New Year
 * special-events page: which events run on 25 Dec / 1 Jan, and at what time.
 *   pnpm run festive:update
 * Only events already in parkruns.json are kept (senior 5k, UK + Ireland).
 * Leaves the existing file alone if the page can't be read or parsed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PARKRUNS = join(ROOT, 'public', 'data', 'parkruns.json');
const OUT = join(ROOT, 'public', 'data', 'festive.json');
const SOURCE = 'https://www.parkrun.org.uk/special-events/';

interface Event {
  name: string;
  slug: string;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  apos: "'",
  quot: '"',
  ndash: '-',
  mdash: '-',
};

function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Abbot’s Wood" and "Abbot's Wood" → "abbotswood". */
function norm(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function timeIn(cell: string): string | null {
  return text(cell).match(/\b(\d{1,2}[:.]\d{2})\b/)?.[1]?.replace('.', ':').padStart(5, '0') ?? null;
}

async function main(): Promise<void> {
  const { events } = JSON.parse(readFileSync(PARKRUNS, 'utf8')) as { events: Event[] };
  const bySlug = new Map(events.map((e) => [e.slug, e]));
  const byName = new Map(events.map((e) => [norm(e.name), e]));

  const res = await fetch(SOURCE, { headers: { 'user-agent': 'strava-stats festive updater' } });
  if (!res.ok) throw new Error(`Failed to fetch ${SOURCE}: ${res.status}`);
  const html = await res.text();

  const season = text(html).match(/Compendium\s*[-–]\s*(\d{4}\s*\/\s*\d{2,4})/i)?.[1]?.replace(/\s/g, '') ?? null;
  const christmas: Record<string, string> = {};
  const newYear: Record<string, string> = {};
  let rows = 0;

  for (const [row] of html.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (cells.length < 3) continue;
    const label = text(cells[0]);
    if (/junior/i.test(label)) continue;
    rows++;

    const href = cells[0].match(/href="[^"]*?\/([a-z0-9-]+)\/?"/i)?.[1]?.toLowerCase();
    const shortName = label.replace(/\s*parkrun\b.*$/i, '');
    const event = (href && bySlug.get(href)) || byName.get(norm(shortName));
    if (!event) continue;

    // The last two columns are Christmas Day then New Year's Day.
    const xmas = timeIn(cells[cells.length - 2]);
    const nyd = timeIn(cells[cells.length - 1]);
    if (xmas) christmas[event.slug] = xmas;
    if (nyd) newYear[event.slug] = nyd;
  }

  const found = Object.keys(christmas).length + Object.keys(newYear).length;
  if (rows === 0 || found === 0) {
    throw new Error(`Parsed ${rows} rows and ${found} festive runs from ${SOURCE}; page layout may have changed. Keeping the old file.`);
  }

  const out = {
    updatedAt: new Date().toISOString().slice(0, 10),
    season,
    source: SOURCE,
    christmas,
    newYear,
  };
  writeFileSync(OUT, JSON.stringify(out), 'utf8');
  console.log(
    `Wrote ${Object.keys(christmas).length} Christmas Day and ${Object.keys(newYear).length} New Year's Day events → ${OUT}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
