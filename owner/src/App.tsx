import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { DashboardData } from './types';
import { HomeSummary } from './components/HomeSummary';
import { ALL_VIEWS, SPORT_VIEWS, TabBar, viewsFor, type ViewId } from './components/TabBar';
import { AccountMenu } from './components/AccountMenu';
import { ActivityGallery } from './components/ActivityGallery';
import { SportSelect } from './components/SportSelect';
import { sportTheme, useTheme } from './lib/theme';
import { Heatmap } from './components/Heatmap';
import { StatCard } from './components/StatCard';
import { GroupCards } from './components/GroupCards';
import { GroupFilter } from './components/GroupFilter';
import { GroupPanel } from './components/GroupPanel';
import { groupsIn, inGroup, routesOf } from './lib/group-filter';
import type { GroupId } from './lib/groups';
import { TrainingPlan } from './components/TrainingPlan';
import { ComplianceCard } from './components/ComplianceCard';
import { ParkrunChallenges } from './components/ParkrunChallenges';
import { ParkrunCompare } from './components/ParkrunCompare';
import { AlphabeteerFinder } from './components/AlphabeteerFinder';
import { ParkrunNext } from './components/ParkrunNext';
import { ParkrunSpecialEvents } from './components/ParkrunSpecialEvents';
import { SearchLocation } from './components/SearchLocation';
import { SearchLocationProvider } from './hooks/useSearchLocation';
import { AchievementBadges } from './components/AchievementBadges';
import { DevToolbar } from './components/DevToolbar';
import { RouteExportProvider } from './components/export/RouteExportProvider';

// Export UI + canvas renderers only load when someone opens a download dialog.
const HeatmapExport = lazy(() =>
  import('./components/export/HeatmapExport').then((m) => ({ default: m.HeatmapExport })),
);
import { StravaConnectButton } from './components/StravaConnectButton';
import { UpcomingEventsCarousel, PastEventsCarousel } from './components/EventsCarousel';
import { SportPanel } from './components/SportPanel';
import { MedalCabinet } from './components/MedalCabinet';
import { LifetimeHighlights } from './components/LifetimeHighlights';
import { YearSoFar } from './components/YearSoFar';
import { SummitsPanel } from './components/SummitsPanel';
import { MapAndHeatmapSection } from './components/MapAndHeatmapSection';
import { YearNav } from './components/YearNav';
import { useEvents } from './hooks/useEvents';
import { eventRegions, matchedActivityIds, sortEvents } from './lib/events';
import {
  aggregateByIds,
  aggregateSport,
  filterBySport,
  bucketForSport,
  MAP_BUCKET_IDS,
  pointsForIds,
  routesForIds,
  tabsFromActivityLog,
} from './lib/sports';
import { buildTrainingPlan, pickMilestone } from './lib/trainingPlan';

const SPORT_COLORS = {
  Run: '#10b981',
  Ride: '#3b82f6',
  Hike: '#a855f7',
} as const;

// Leaflet's renderer doesn't resolve CSS custom properties, so map pins need
// literal hex — mirrors the --<bucket> values in index.css.
const BUCKET_HEX: Record<string, string> = {
  run: '#10b981',
  ride: '#3b82f6',
  walk: '#f97316',
  hike: '#a855f7',
  rowing: '#06b6d4',
  soccer: '#eab308',
  padel: '#ec4899',
  triathlon: '#8b5cf6',
  other: '#64748b',
};

const VIEW_IDS = ALL_VIEWS.map((v) => v.id);

function readView(): ViewId {
  const h = window.location.hash.replace(/^#\/?/, '');
  // Old links: the tabs were renamed (Sports -> Stats, Plan -> Target).
  const old: Record<string, ViewId> = { sports: 'stats', plan: 'target' };
  if (old[h]) return old[h];
  return VIEW_IDS.includes(h as ViewId) ? (h as ViewId) : 'home';
}

async function fetchDashboard(): Promise<DashboardData> {
  const url = `${import.meta.env.BASE_URL}data/dashboard.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Could not load dashboard data (${res.status}). Run npm run sync (or copy public/data/dashboard.sample.json → dashboard.json).`,
    );
  }
  return res.json() as Promise<DashboardData>;
}

export default function App() {
  const [sport, setSportState] = useState(() => localStorage.getItem('strava-sport') ?? 'all');
  const setSport = (id: string) => {
    localStorage.setItem('strava-sport', id);
    setSportState(id);
  };
  const [rawView, setViewState] = useState<ViewId>(readView);
  const { choice: themeChoice, set: setTheme } = useTheme();
  useEffect(() => {
    const onHash = () => setViewState(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const setView = (v: ViewId) => {
    window.location.hash = `/${v}`;
    window.scrollTo({ top: 0 });
  };
  // A link to a tab that belongs to one activity type (#/parkrun) selects that type.
  useEffect(() => {
    const owner = Object.entries(SPORT_VIEWS).find(([, vs]) => vs.some((v) => v.id === rawView))?.[0];
    if (owner && sport !== owner) setSport(owner);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawView]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [allTime, setAllTime] = useState(false);
  const [groupChoice, setGroupState] = useState(() => localStorage.getItem('strava-group'));
  const setGroup = (id: GroupId | null) => {
    if (id) localStorage.setItem('strava-group', id);
    else localStorage.removeItem('strava-group');
    setGroupState(id);
  };
  const [heatmapExportOpen, setHeatmapExportOpen] = useState(false);
  const { events, addEvent, removeEvent, toggleMilestone } = useEvents();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboard,
  });

  const plan = useMemo(() => {
    const milestone = pickMilestone(events, new Date());
    const longestRunKm = data
      ? Math.max(
          0,
          ...(data.years.all?.activityLog ?? [])
            .filter((a) => bucketForSport(a.type).id === 'run')
            .map((a) => a.distanceKm),
        )
      : 0;
    return buildTrainingPlan(milestone, longestRunKm, new Date());
  }, [events, data]);

  if (isPending) {
    return (
      <div className="page-state">
        <h1>Loading dashboard…</h1>
        <p>Fetching the daily snapshot.</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="page-state">
        <StravaConnectButton />
        <h1>Strava not connected yet</h1>
        <p>{error instanceof Error ? error.message : 'Unknown error'}</p>
        <p className="muted">
          Click the profile icon (top left) to connect your Strava account and pull in your
          activity history.
        </p>
      </div>
    );
  }

  const generated = new Date(data.generatedAt).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const year = selectedYear ?? data.currentYear;
  const activeYear = allTime
    ? (data.years.all ?? data.years[String(data.currentYear)])
    : (data.years[String(year)] ?? data.years[String(data.currentYear)]);

  const activityLog = activeYear.activityLog ?? [];
  const allActivityLog = data.years.all?.activityLog ?? [];
  const allRunPoints = data.years.all?.pointsByBucket['run'] ?? [];
  const { upcoming, past } = sortEvents(events);
  const tabs = tabsFromActivityLog(activityLog, events, allActivityLog);
  const chosen = tabs.some((t) => t.id === sport) ? sport : 'all';
  // The panel/map need one concrete sport: "All sports" falls back to the most-logged one.
  const activeTab = chosen === 'all' ? (tabs[0]?.id ?? 'run') : chosen;
  // Tabs depend on the activity type; a tab the type doesn't have falls back to Home.
  const views = viewsFor(chosen);
  const view: ViewId = views.some((v) => v.id === rawView) ? rawView : 'home';
  // Events tab: completed events (and their photos) for the selected activity type, all years.
  const upcomingEvents = upcoming.filter((e) => chosen === 'all' || bucketForSport(e.activityType).id === chosen);
  const doneEvents = past.filter((e) => chosen === 'all' || bucketForSport(e.activityType).id === chosen);

  // Triathlon has no native Strava activity type — its tab is built from
  // whichever hike/ride/rowing legs match a Triathlon-tagged tracked event on
  // the same day, rather than filtering activityLog by type.
  const triathlonIds = matchedActivityIds('triathlon', events, activityLog);
  const otherAggregate =
    activeTab === 'triathlon'
      ? aggregateByIds(activityLog, triathlonIds)
      : aggregateSport(activityLog, activeTab);
  const otherPoints =
    activeTab === 'triathlon'
      ? pointsForIds(activeYear.pointsByBucket, triathlonIds)
      : (activeYear.pointsByBucket[activeTab] ?? []);
  const otherRoutes =
    activeTab === 'triathlon'
      ? routesForIds(activeYear.routesByBucket, triathlonIds)
      : (activeYear.routesByBucket[activeTab] ?? []);
  const otherRegions =
    activeTab === 'triathlon'
      ? eventRegions('triathlon', events, activityLog)
      : (activeYear.regionsByBucket[activeTab] ?? []);

  const allRoutes = Object.values(data.years.all?.routesByBucket ?? {}).flat();

  const accent = sportTheme(chosen === 'all' ? 'home' : chosen);
  const yearControls = (
    <div className="year-row">
      <YearNav
        year={year}
        availableYears={data.availableYears}
        onChange={setSelectedYear}
        allTime={allTime}
        onToggleAllTime={setAllTime}
      />
      <span className="muted">{activeYear.summary.dateRange}</span>
    </div>
  );
  // Stats can be limited to one recurring group; a group with nothing of this activity type is ignored.
  const groups = groupsIn(filterBySport(allActivityLog, chosen));
  const group = groups.find((g) => g.id === groupChoice);
  const groupId = group?.id ?? null;
  const sportName = tabs.find((t) => t.id === chosen)?.label ?? chosen;
  const yearLog = (y: number) => inGroup(data.years[String(y)]?.activityLog ?? [], groupId);
  const yearRoutes = (y: number | 'all', log: typeof activityLog) => {
    const routes = data.years[String(y)]?.routesByBucket ?? {};
    return groupId ? routesOf(routes, log) : routes;
  };
  const activeLabel = tabs.find((t) => t.id === activeTab)?.label ?? activeTab;
  const mapProps =
    activeTab === 'run' || activeTab === 'ride' || activeTab === 'hike'
      ? {
          points: activeYear.pointsByBucket[activeTab] ?? [],
          routes: activeYear.routesByBucket[activeTab] ?? [],
          regions: activeYear.regionsByBucket[activeTab] ?? [],
          markerColor: activeTab === 'run' ? SPORT_COLORS.Run : activeTab === 'ride' ? SPORT_COLORS.Ride : SPORT_COLORS.Hike,
        }
      : { points: otherPoints, routes: otherRoutes, regions: otherRegions, markerColor: BUCKET_HEX[activeTab] ?? BUCKET_HEX.other };
  const overview = (
    <section id="sport-overview">
      <h2>All sports</h2>
      <div className="grid grid-3">
        {tabs.map((t) => {
          const agg =
            t.id === 'triathlon'
              ? aggregateByIds(activityLog, triathlonIds)
              : aggregateSport(activityLog, t.id);
          return (
            <button
              key={t.id}
              type="button"
              className="card sport-card"
              style={{ '--card-accent': t.color } as React.CSSProperties}
              onClick={() => setSport(t.id)}
            >
              <span className="home-kicker">{t.label}</span>
              <span className="home-title">{agg.count} activities</span>
              <span className="home-figures">
                <span>{agg.totalDistanceKm} km</span>
                <span>{agg.totalTime}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
  const hasMap = ['run', 'ride', 'hike'].includes(activeTab) || MAP_BUCKET_IDS.has(activeTab);

  return (
    <RouteExportProvider routes={allRoutes}>
      <div
        className={`app view-${view}`}
        style={
          {
            '--accent': accent.primary,
            '--accent-2': accent.secondary,
            '--accent-text-dark': accent.onDark,
          } as React.CSSProperties
        }
      >
        <header className="topbar">
          <AccountMenu
            name={data.athlete.name}
            initials={data.athlete.initials}
            updated={generated}
            theme={themeChoice}
            onTheme={setTheme}
          />
          <SportSelect tabs={tabs} value={chosen} onChange={setSport} />
        </header>
        <TabBar views={views} view={view} onChange={setView} />

        <main className="wrap">
          <h1 className="visually-hidden">
            {ALL_VIEWS.find((v) => v.id === view)?.label} · Strava stats
          </h1>
          <DevToolbar onAddEvent={addEvent} />

          {view === 'home' ? (
            <>
              <HomeSummary
                activityLog={filterBySport(allActivityLog, chosen)}
                sportLabel={chosen === 'all' ? null : (tabs.find((t) => t.id === chosen)?.label ?? chosen)}
                nextEvent={upcoming[0]}
                plan={plan}
                compliance={data.compliance}
                summary={activeYear.summary}
              />
              <div className="jump-chips">
                {views
                  .filter((v) => v.id !== 'home')
                  .map((v) => (
                    <button key={v.id} type="button" onClick={() => setView(v.id)}>
                      {v.label}
                    </button>
                  ))}
              </div>
            </>
          ) : null}

          {view === 'stats' ? (
            <>
              {yearControls}
              {groups.length > 0 ? <GroupFilter groups={groups} value={groupId} onChange={setGroup} /> : null}
              {allTime ? (
                <LifetimeHighlights
                  events={events}
                  activityLog={inGroup(allActivityLog, groupId)}
                  routesByBucket={yearRoutes('all', inGroup(allActivityLog, groupId))}
                  sport={chosen}
                  sportLabel={sportName}
                  groupName={group?.name}
                />
              ) : (
                <YearSoFar
                  year={year}
                  finished={year < data.currentYear}
                  events={events}
                  onYear={setSelectedYear}
                  activityLog={yearLog(year)}
                  previousLog={data.years[String(year - 1)] ? yearLog(year - 1) : null}
                  routesByBucket={yearRoutes(year, yearLog(year))}
                  sport={chosen}
                  sportLabel={sportName}
                  groupName={group?.name}
                />
              )}
              <section id="heatmap-section">
                <h2>Activity heatmap</h2>
                <div className="card">
                  <Heatmap
                    days={
                      groupId
                        ? yearLog(year).map((a) => ({ date: a.date, sport: a.type }))
                        : (data.years[String(year)]?.heatmap ?? [])
                    }
                    year={year}
                    activityLog={yearLog(year)}
                  />
                  <p className="muted">
                    Lighter = 1 activity, darker = 2+ activities per day. Grey = none. Showing{' '}
                    {data.years[String(year)]?.summary.dateRange ?? '—'}.
                  </p>
                  <button type="button" className="export-trigger" onClick={() => setHeatmapExportOpen(true)}>
                    Download image
                  </button>
                </div>
              </section>
              {group ? (
                <GroupPanel
                  name={group.name}
                  log={filterBySport(inGroup(activeYear.activityLog ?? [], group.id), chosen)}
                />
              ) : (
                <>
                  <AchievementBadges
                    activityLog={allActivityLog}
                    events={events}
                    runPoints={allRunPoints}
                    categories={['strava', 'event']}
                    id="strava-achievements"
                  />
                  {chosen === 'all' ? overview : null}
                  {chosen !== 'all' ? (
                  <div role="tabpanel">
                    {activeTab === 'run' ? (
                      <>
                        <section id="running-stats">
                          <h2>Running stats</h2>
                          <div className="grid grid-3" style={{ marginBottom: 14 }}>
                            <StatCard label="Activities logged" value={String(activeYear.summary.runs)} sub="Runs" />
                            <StatCard label="Total distance" value={`${activeYear.summary.runDistanceKm} km`} sub={`${activeYear.summary.runs} runs`} />
                            <StatCard label="Total time running" value={activeYear.running.totalTime.value} sub={activeYear.running.totalTime.sub} />
                            {(activeYear.running.distancePbs ?? []).map((pb) => (
                              <StatCard key={pb.id} label={pb.label} value={pb.value} pace={pb.pace !== '—' ? pb.pace : undefined} sub={pb.sub} />
                            ))}
                            <StatCard label="Furthest run" value={activeYear.running.furthest.value} sub={activeYear.running.furthest.sub} />
                          </div>
                          <div className="card">
                            <h3 style={{ marginBottom: 10 }}>Trainer wear estimate</h3>
                            <div className="shoe-wear">
                              <div style={{ minWidth: 90, fontSize: 13, color: 'var(--text-secondary)' }}>{activeYear.running.shoeWear.loggedKm} km logged</div>
                              <div className="wear-bar-bg">
                                <div className="wear-bar-fill" style={{ width: `${activeYear.running.shoeWear.percent}%` }} />
                              </div>
                              <div style={{ minWidth: 130, fontSize: 13, color: 'var(--text-secondary)' }}>
                                ~{activeYear.running.shoeWear.percent}% of {activeYear.running.shoeWear.lifeKm} km life
                              </div>
                            </div>
                            <p className="muted">
                              Uses total logged running distance against a typical {activeYear.running.shoeWear.lifeKm} km road shoe lifespan as a proxy. Link a shoe in Strava gear settings for an exact reading.
                            </p>
                          </div>
                        </section>
                        <section id="group-stats">
                          <h2>Running group stats</h2>
                          <GroupCards groups={activeYear.groups} />
                        </section>
                      </>
                    ) : null}

                    {activeTab === 'ride' ? (
                      <section id="cycling-stats">
                        <h2>Cycling stats</h2>
                        <div className="grid grid-4">
                          <StatCard label="Activities logged" value={String(activeYear.summary.rides)} sub="Rides" />
                          <StatCard label="Furthest ride" value={activeYear.cycling.furthest.value} sub={activeYear.cycling.furthest.sub} />
                          <StatCard label="Longest ride (time)" value={activeYear.cycling.longestTime.value} sub={activeYear.cycling.longestTime.sub} />
                          <StatCard label="Total time on the bike" value={activeYear.cycling.totalTime.value} sub={activeYear.cycling.totalTime.sub} />
                          <StatCard label="Total distance" value={activeYear.cycling.totalDistance.value} sub={activeYear.cycling.totalDistance.sub} />
                        </div>
                      </section>
                    ) : null}

                    {activeTab === 'hike' ? (
                      <section id="hiking-stats">
                        <h2>Hiking stats</h2>
                        <div className="grid grid-4">
                          <StatCard label="Activities logged" value={String(activeYear.summary.hikes)} sub="Hikes" />
                          <StatCard label="Total distance" value={activeYear.hiking.totalDistance.value} sub={activeYear.hiking.totalDistance.sub} />
                          <StatCard label="Highest elevation gain" value={activeYear.hiking.highestElevation.value} sub={activeYear.hiking.highestElevation.sub} />
                          <StatCard label="Favourite location" value={activeYear.hiking.favouriteLocation.value} sub={activeYear.hiking.favouriteLocation.sub} />
                          <StatCard label="Furthest hike" value={activeYear.hiking.furthest.value} sub={activeYear.hiking.furthest.sub} />
                          <StatCard label="Total time hiking" value={activeYear.hiking.totalTime.value} sub={activeYear.hiking.totalTime.sub} />
                        </div>
                      </section>
                    ) : null}

                    {activeTab !== 'run' && activeTab !== 'ride' && activeTab !== 'hike' ? (
                      <SportPanel label={activeLabel} aggregate={otherAggregate} />
                    ) : null}
                  </div>
                  ) : null}
                </>
              )}
            </>
          ) : null}

          {view === 'maps' ? (
            <>
              {yearControls}
              {hasMap ? (
                <MapAndHeatmapSection idPrefix={activeTab} label={activeLabel} {...mapProps} />
              ) : (
                <p className="muted">No GPS maps for {activeLabel}.</p>
              )}
            </>
          ) : null}

          {view === 'parkrun' ? (
            <SearchLocationProvider>
              <section id="parkrun-next" aria-labelledby="next-title">
                <h2 id="next-title">Your next parkrun</h2>
                <ParkrunNext runPoints={allRunPoints} />
              </section>
              <section id="parkrun-location" aria-labelledby="location-title">
                <h2 id="location-title">Your location</h2>
                <SearchLocation />
              </section>
              <section id="parkrun-achievements" aria-labelledby="ach-title">
                <h2 id="ach-title">Parkrun achievements</h2>
                <AchievementBadges
                  activityLog={allActivityLog}
                  events={events}
                  runPoints={allRunPoints}
                  categories={['parkrun']}
                  title={null}
                />
              </section>
              <section id="parkrun-finder" aria-labelledby="finder-title">
                <h2 id="finder-title">Find your next parkrun letter</h2>
                <AlphabeteerFinder runPoints={allRunPoints} />
              </section>
              <section id="parkrun-compare" aria-labelledby="compare-title">
                <h2 id="compare-title">Compare places</h2>
                <ParkrunCompare runPoints={allRunPoints} />
              </section>
              <section id="parkrun-special-events" aria-labelledby="special-events-title">
                <h2 id="special-events-title">Parkrun special events</h2>
                <ParkrunSpecialEvents runPoints={allRunPoints} />
              </section>
              <ParkrunChallenges runPoints={allRunPoints} />
            </SearchLocationProvider>
          ) : null}

          {view === 'summits' ? (
            <SummitsPanel bundle={data.years.all} />
          ) : null}

          {view === 'events' ? (
            <>
              <UpcomingEventsCarousel
                events={upcomingEvents}
                activityLog={activityLog}
                onRemove={removeEvent}
                onToggleMilestone={toggleMilestone}
              />
              <MedalCabinet events={doneEvents} />
              <PastEventsCarousel
                events={doneEvents}
                activityLog={allActivityLog}
                onRemove={removeEvent}
                onToggleMilestone={toggleMilestone}
                title={chosen === 'all' ? 'Completed events' : `Completed events · ${tabs.find((t) => t.id === chosen)?.label ?? chosen}`}
              />
              {doneEvents.length === 0 ? (
                <p className="muted">
                  No completed events yet{chosen === 'all' ? '' : ' for this activity type'}. Big events you
                  finish appear here with their photos.
                </p>
              ) : null}
              <ActivityGallery activityLog={allActivityLog} events={doneEvents} eventsOnly />
            </>
          ) : null}

          {view === 'gallery' ? (
            <ActivityGallery activityLog={allActivityLog} events={events} />
          ) : null}

          {view === 'target' ? (
            <>
              <section id="compliance">
                <h2>This week vs plan</h2>
                <ComplianceCard compliance={data.compliance} />
              </section>
              <UpcomingEventsCarousel
                events={upcoming}
                activityLog={activityLog}
                onRemove={removeEvent}
                onToggleMilestone={toggleMilestone}
              />
              <TrainingPlan analysis={data.analysis} plan={plan} />
            </>
          ) : null}

          {heatmapExportOpen ? (
            <Suspense fallback={null}>
              <HeatmapExport
                years={(allTime ? data.availableYears : [year]).map((y) => ({
                  year: y,
                  days: groupId
                    ? yearLog(y).map((a) => ({ date: a.date, sport: a.type }))
                    : (data.years[String(y)]?.heatmap ?? []),
                }))}
                label={allTime ? 'all-time' : String(year)}
                onClose={() => setHeatmapExportOpen(false)}
              />
            </Suspense>
          ) : null}

          <footer>
            {allTime ? 'All time' : year}: {activeYear.summary.activities} activities · {activeYear.summary.dateRange}
            <br />
            Snapshot updated {generated}
          </footer>
        </main>
      </div>
    </RouteExportProvider>
  );
}
