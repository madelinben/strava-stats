/** Trim the start/end of every route at sync time, so a home or work start never reaches the public data. Re-sync after changing. */
export const TRIM_ROUTES = false;
/** How far from the first/last point (metres) a route is cut when TRIM_ROUTES is on. */
export const TRIM_METRES = 200;
