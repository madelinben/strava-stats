/** Trim the start/end of every route at sync time, so a home or work start never reaches the public data. Re-sync after changing. */
export const TRIM_ROUTES = false;
/** How far from the first/last point (metres) a route is cut when TRIM_ROUTES is on. */
export const TRIM_METRES = 200;

/** Show the "make a post or story" banner on Home (the user can also dismiss it). */
export const SHOW_EDITOR_BANNER = true;

/** Save Strava activity photos (parkrun, groups, tracked events) into the public data. Set false to keep them private. */
export const SYNC_PHOTOS = true;
/** Most photo requests per sync, newest activities first (Strava allows 100 requests per 15 minutes). */
export const MAX_PHOTO_REQUESTS = 60;
