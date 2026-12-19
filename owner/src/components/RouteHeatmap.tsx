import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Polyline, useMap } from 'react-leaflet';
import type { SportRoute } from '../types';
import { decodePolyline } from '../lib/polyline';
import { Slider } from './export/ExportControls';

const OPACITY_KEY = 'strava-route-opacity';
const DEFAULT_OPACITY = 15;

function readOpacity(): number {
  try {
    const n = Number(localStorage.getItem(OPACITY_KEY));
    return n >= 5 && n <= 100 ? n : DEFAULT_OPACITY;
  } catch {
    return DEFAULT_OPACITY;
  }
}

function FitRoutes({ routes }: { routes: [number, number][][] }) {
  const map = useMap();
  useEffect(() => {
    const all = routes.flat();
    if (!all.length) return;
    map.fitBounds(all, { padding: [30, 30] });
  }, [map, routes]);
  return null;
}

/** Every logged route for a sport, overlaid as translucent orange lines —
 * paths run more often naturally look brighter as the overlapping opacity
 * stacks, giving a rough coverage heatmap without any grid/binning code. */
export function RouteHeatmap({ routes }: { routes: SportRoute[] }) {
  const decoded = useMemo(
    () => routes.map((r) => decodePolyline(r.polyline)).filter((pts) => pts.length > 1),
    [routes],
  );

  const [opacity, setOpacity] = useState(readOpacity);
  const changeOpacity = (v: number) => {
    setOpacity(v);
    try {
      localStorage.setItem(OPACITY_KEY, String(v));
    } catch {
      /* the slider still works for this visit */
    }
  };

  if (!decoded.length) return null;

  return (
    <>
      <MapContainer
      className="map-box route-heatmap-map"
      center={decoded[0][0]}
      zoom={11}
      scrollWheelZoom={false}
      style={{ height: 420, width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        crossOrigin="anonymous"
      />
      <FitRoutes routes={decoded} />
      {decoded.map((pts, i) => (
        <Polyline
          key={i}
          positions={pts}
          pathOptions={{ color: '#f97316', weight: 4, opacity: opacity / 100, lineCap: 'round' }}
        />
      ))}
    </MapContainer>
    <div className="route-opacity">
      <Slider label="Route opacity" value={opacity} min={5} max={100} step={5} format={(v) => `${v}%`} onChange={changeOpacity} />
    </div>
    </>
  );
}
