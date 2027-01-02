# E2E coverage

Run against the production build with the seeded sample data, at desktop and 375 px mobile widths
(see `playwright.config.ts`). Every journey below has at least one test; a change that breaks one fails CI.

| Journey | Spec |
|---|---|
| Open each tab by click and by link; page title; no sideways scroll | `app-shell.spec.ts` (navigation) |
| Old links (`#/sports`, `#/plan`) and unknown links | `app-shell.spec.ts` (navigation) |
| Home: last activity, jump links open the tab | `app-shell.spec.ts` (home) |
| Stats holds the heatmap, Maps does not; All sports cards select a sport | `app-shell.spec.ts` (stats and maps) |
| Activity type sets the accent colour and is remembered; All time switch | `app-shell.spec.ts` (activity type and year) |
| Light/dark theme applies and persists | `app-shell.spec.ts` (site preferences) |
| Gallery, Events (upcoming above completed), Target (this week vs plan, upcoming events) | `app-shell.spec.ts` |
| Parkrun tab only for Run; deep link selects Run; sections; Events is completed events and photos | `activity-tabs.spec.ts` |
| Parkrun special events: Christmas Day and New Year's Day cells, done/not done, mobile fit | `parkrun-special-events.spec.ts` |
| Parkrun nearby: 20 mile default radius and slider, list/map toggle with numbered pins, every-new-letter scope and letter pins | `parkrun-special-events.spec.ts` |
| Compare places: add two towns, letters grouped by the nearer one, remove, remembered, mobile fit | `parkrun-compare.spec.ts` |
| Next parkrun: suggested from chosen places and challenge toggles, remembered | `parkrun-challenges.spec.ts` |
| Parkrun challenges: eight folding cards, nearest parkruns still to find, mobile fit | `parkrun-challenges.spec.ts` |
| Lifetime highlights (All time): group chips, posters without calendar designs, mobile fit | `year-so-far.spec.ts` |
| Year so far on Stats: totals, shape-of-my-year poster and download, monthly round-ups newest first, narrows by activity type, mobile fit | `year-so-far.spec.ts` |
| Stats limited to one activity group (Parkrun, CHSTR, RCIC): own figures, heatmap and highlights; Everything restores the page | `year-so-far.spec.ts` |
| Year posters and videos: photo year, photo month and big events posters, highlight choice, downloads, route and photo video players | `year-graphics.spec.ts` |
| New year: 2027 starts empty without errors, activity types stay, last year keeps its posters | `year-graphics.spec.ts` |
| Medal cabinet: scan a medal photo, cut it out, hang it in the honeycomb, survives a reload; mobile fit | `medal-cabinet.spec.ts` |
| Summits tab only for Hiking; deep link; Yorkshire Three Peaks ticked from a Strava route; hikes tagged with distance, ascent and peaks; grouped by location; mobile fit | `summits.spec.ts` |
| Photo recap + diagonal photo strips | `photo-art.spec.ts` | Gallery Recap view (photo-filled year and month labels, opens viewer), completed event card with three photos split by diagonal dividers |

Not covered yet (needs data or a Strava login that tests cannot use): connecting Strava, the export-image dialogs,
adding an event, the training plan, route heatmap rendering.
