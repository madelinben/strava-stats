import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Seg, Slider } from './export/ExportControls';
import {
  DEFAULT_RADIUS_MI,
  KM_PER_MILE,
  MAX_RADIUS_MI,
  formatMiles,
  rankNearby,
  type LatLng,
  type NearbyItem,
  type NearbySort,
  type RankedNearby,
} from '../lib/parkrun';

type View = 'list' | 'map';
const VIEW_KEY = 'parkrun-nearby-view';
const RADIUS_KEY = 'parkrun-nearby-radius-mi';

function load<T extends string | number>(key: string, ok: (v: string) => T | null, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    const v = raw === null ? null : ok(raw);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: string | number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {}
}

function pinIcon(text: string, nearest: boolean) {
  return L.divIcon({
    className: `pk-pin${nearest ? ' is-nearest' : ''}`,
    html: `<span>${text}</span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -14],
  });
}

function FitRadius({ origin, radiusKm }: { origin: LatLng; radiusKm: number }) {
  const map = useMap();
  useEffect(() => {
    const dLat = radiusKm / 111.32;
    const dLng = radiusKm / (111.32 * Math.max(0.2, Math.cos((origin.lat * Math.PI) / 180)));
    map.fitBounds(
      [
        [origin.lat - dLat, origin.lng - dLng],
        [origin.lat + dLat, origin.lng + dLng],
      ],
      { padding: [12, 12], animate: false },
    );
  }, [map, origin, radiusKm]);
  return null;
}

interface Props {
  /** Every candidate with its distance from the origin. */
  items: NearbyItem[];
  origin: LatLng;
  /** Offer "by letter" ordering (letters only mean something across several letters). */
  allowLetterSort?: boolean;
  /** Second line under each name. */
  note: (loc: RankedNearby) => string;
  /** What to say when nothing is inside the radius. */
  emptyHint?: string;
}

/** Results within a distance of the search origin, as a list or as numbered pins on a map. */
export function ParkrunNearby({ items, origin, allowLetterSort = false, note, emptyHint }: Props) {
  const [view, setView] = useState<View>(() => load<View>(VIEW_KEY, (v) => (v === 'map' || v === 'list' ? v : null), 'list'));
  const [radiusMi, setRadiusMi] = useState(() =>
    load(RADIUS_KEY, (v) => (Number.isFinite(Number(v)) && Number(v) >= 5 && Number(v) <= MAX_RADIUS_MI ? Number(v) : null), DEFAULT_RADIUS_MI),
  );
  const [sort, setSort] = useState<NearbySort>('distance');
  const effectiveSort: NearbySort = allowLetterSort ? sort : 'distance';

  const ranked = useMemo(() => rankNearby([...items], radiusMi, effectiveSort), [items, radiusMi, effectiveSort]);
  const closest = useMemo(() => [...items].sort((a, b) => a.distanceKm - b.distanceKm)[0], [items]);

  return (
    <div className="pk-nearby">
      <div className="pk-nearby-controls">
        <Seg<View>
          label="Show as"
          value={view}
          options={[
            ['list', 'List'],
            ['map', 'Map'],
          ]}
          onChange={(v) => {
            setView(v);
            save(VIEW_KEY, v);
          }}
        />
        {allowLetterSort ? (
          <Seg<NearbySort>
            label="Number pins by"
            value={sort}
            options={[
              ['distance', 'Distance'],
              ['letter', 'Letter'],
            ]}
            onChange={setSort}
          />
        ) : null}
        <Slider
          label="Within"
          value={radiusMi}
          min={5}
          max={MAX_RADIUS_MI}
          step={5}
          format={(v) => `${v} miles`}
          onChange={(v) => {
            setRadiusMi(v);
            save(RADIUS_KEY, v);
          }}
        />
      </div>

      <p className="muted pk-nearby-count" aria-live="polite">
        {ranked.length} within {radiusMi} miles
        {ranked.length === 40 ? ' (nearest 40 shown)' : ''}
      </p>

      {ranked.length === 0 ? (
        <p className="muted">
          {emptyHint ?? 'Nothing in range.'}
          {closest ? ` Nearest is ${closest.name}, ${formatMiles(closest.distanceKm)} away — widen the slider.` : ''}
        </p>
      ) : null}

      {view === 'map' && (ranked.length > 0 || closest) ? (
        <MapContainer className="map-box pk-nearby-map" center={[origin.lat, origin.lng]} zoom={9} scrollWheelZoom={false} style={{ height: 380, width: '100%' }}>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <FitRadius origin={origin} radiusKm={radiusMi * KM_PER_MILE} />
          <Circle center={[origin.lat, origin.lng]} radius={radiusMi * KM_PER_MILE * 1000} pathOptions={{ color: '#fc5200', weight: 2, fillOpacity: 0.05, dashArray: '6 6' }} />
          <CircleMarker center={[origin.lat, origin.lng]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 }}>
            <Popup>Searching from here</Popup>
          </CircleMarker>
          {ranked.map((loc) => (
            <Marker key={loc.slug} position={[loc.lat, loc.lng]} icon={pinIcon(loc.pin, loc.rank === 1)} title={`${loc.pin} ${loc.name}`}>
              <Popup>
                <strong>
                  {loc.rank}. {loc.name}
                </strong>
                <br />
                {note(loc)} · {formatMiles(loc.distanceKm)}
                <br />
                <a href={loc.url} target="_blank" rel="noreferrer">
                  Open event page
                </a>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      ) : null}

      {ranked.length > 0 ? (
        <ul className="alphabeteer-list pk-nearby-list">
          {ranked.map((loc) => (
            <li key={loc.slug}>
              <div className="alphabeteer-rank">{effectiveSort === 'letter' ? loc.letter : loc.rank}</div>
              <div className="alphabeteer-meta">
                <a href={loc.url} target="_blank" rel="noreferrer">
                  {loc.name}
                </a>
                <div className="muted">
                  {note(loc)}
                  {effectiveSort === 'letter' ? ` · #${loc.rank} nearest overall` : ''}
                </div>
              </div>
              <div className="alphabeteer-dist">{formatMiles(loc.distanceKm)}</div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
