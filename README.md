# Strava Stats

Two things live in this repo:

| | Path | What |
|---|---|---|
| **Strava Stats app** (generic) | `src/`, `demo/` | Anyone connects **their own** Strava API app; all processing happens in the browser (no server, keys stay in local storage). Published at `madelinben.github.io/strava-stats/app/` and embedded in get-out-there as `@get-out-there/strava` (`StravaApp`). |
| **Owner dashboard** | `owner/` | The original personal dashboard (training plan, compliance, events) built from a daily GitHub Action sync. Published at the Pages root `madelinben.github.io/strava-stats/`. Setup instructions below. |

```bash
pnpm install
pnpm dev          # generic app at http://localhost:3104/strava-stats/app/
pnpm test         # OAuth/summary logic tests
pnpm build:demo   # -> owner/dist/app (run after the owner build, see .github/workflows/pages.yml)
```

Strava allows browser calls to its token and API endpoints (CORS `*`), so no proxy is needed. Create an API app at strava.com/settings/api and set its *Authorization Callback Domain* to the host serving the page (`madelinben.github.io`, `get-out-there.app`, or `localhost`).

Sticker handoff: the activity list stores a `Handoff` JSON in `sessionStorage["gotc:sticker-handoff"]` for the sticker maker (`@get-out-there/stickers`).

---

# Owner dashboard (`owner/`)


Public SPA dashboard for personal Strava stats and Liverpool Half Marathon plan compliance. Hosted on GitHub Pages.

**Security model:** the browser never talks to Strava. A GitHub Action (Saturdays 10:00 UK) syncs activities into a static `dashboard.json`. Credentials live only in local `.env` / GitHub Actions Secrets.

Live URL (after Pages is enabled): https://madelinben.github.io/strava-stats/

## Quick start (local)

```bash
cp .env.example .env
# Fill STRAVA_CLIENT_ID + STRAVA_CLIENT_SECRET from https://www.strava.com/settings/api
# Authorization Callback Domain: localhost
# Redirect URI used by the script: http://localhost:8787/callback

pnpm install
pnpm run auth          # opens OAuth; paste STRAVA_REFRESH_TOKEN into .env
pnpm run sync          # writes public/data/dashboard.json (gitignored)
pnpm run dev
```

Without Strava credentials, seed the UI from the sample snapshot:

```bash
pnpm run seed
pnpm run dev
```

## GitHub Pages + Secrets

1. Repo **Settings → Pages → Source: Deploy from a branch → `gh-pages` / `(root)`** (the deploy workflow creates the branch on its first run). Settings → Actions → General → Workflow permissions: **Read and write**.
2. **Settings → Secrets and variables → Actions** — add:
   - `STRAVA_CLIENT_ID`
   - `STRAVA_CLIENT_SECRET`
   - `STRAVA_REFRESH_TOKEN` (from `pnpm run auth`)
   - `SECRETS_PAT` — fine-grained personal access token with **Secrets: Read and write** on this repo (Strava rotates refresh tokens; the sync job writes the new value back)
3. Push to `master` or run **Actions → Sync & Deploy Pages → Run workflow**.
4. Cron runs daily at 10:00 UTC (after Saturday 9am parkrun).

## Guardrails

| Layer | Behaviour |
| --- | --- |
| Credentials | Never in git, never `VITE_*`, never in the SPA bundle |
| Strava API | Only `scripts/sync.ts` in CI/local — max ~1 run/day |
| Rate limits | 429 → short backoff then abort (no retry storm) |
| TanStack Query | 24h client cache of static JSON; cron writes `version.json` so each deploy busts sessionStorage (no Pages revalidate API) |
| Prototype | `prototype/` is gitignored (local reference only) |

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm run auth` | One-time OAuth; print refresh token |
| `pnpm run sync` | Fetch Strava → reduce stats → `dashboard.json` + `version.json` (cache buster) |
| `pnpm run parkruns:update` | Refresh hardcoded UK/IE parkrun lat/lng list (free, no key) |
| `pnpm run dev` | Vite dev server |
| `pnpm run build` | Production build (`base: /strava-stats/`) |

## Training plan checks

Weekly compliance is deterministic (no AI): easy-run count, speed session detection, long-run km vs plan week target, rest-day count. Plan data lives in `src/data/trainingPlan.ts`.

## PR previews (optional)

Add the **preview** label to a pull request from this repo and the *PR preview* workflow builds it against the live data and publishes it at `https://madelinben.github.io/strava-stats/pr-preview/pr-<number>/`, with a link (and QR code for your phone) posted on the PR. It updates on each push and is removed when you remove the label or close the PR. Without the label nothing is deployed.

## Christmas Day / New Year's Day parkruns

The Alphabeteer festive cells read `owner/public/data/festive.json`, a snapshot of parkrun's [special events table](https://www.parkrun.org.uk/special-events/). parkrun blocks automated requests to that page, so it is not fetched in CI. To refresh it (clubs keep confirming through December), copy the table from your browser into a text file and run, from `owner/`:

```
pnpm run festive:import path/to/table.txt 2026/27
```

Only senior events already in `parkruns.json` are kept; it prints any running events it couldn't match (usually new events, so run `pnpm run parkruns:update` too). That page covers the UK only, so Irish events would need the equivalent table from parkrun.ie.
