import { PlaceSearch } from './PlaceSearch';
import { useParkrunLocations } from '../hooks/useParkrunData';
import { useSearchLocation } from '../hooks/useSearchLocation';

/** Where "nearest parkrun" searches start from; shared by the Alphabeteer and special events sections. */
export function SearchLocation() {
  const { origin, label, source, locating, error, locate, pick } = useSearchLocation();
  const { data } = useParkrunLocations();

  return (
    <div className="card search-location">
      <p className="muted" style={{ margin: '0 0 12px' }}>
        Every nearest-parkrun list on this page starts from here. Search for a town or parkrun,
        or use your phone&apos;s location.
      </p>
      <div className="alphabeteer-actions">
        <button type="button" className="btn-location" onClick={() => void locate()} disabled={locating}>
          {locating ? 'Locating…' : 'Use my location'}
        </button>
      </div>

      {data ? <PlaceSearch locations={data.locations} onPick={pick} /> : null}

      <p className="search-location-origin">
        {source === 'place'
          ? `Searching from ${label ?? 'chosen place'}`
          : source === 'browser'
            ? 'Your location'
            : 'Fallback · London'}{' '}
        · {origin.lat.toFixed(4)}, {origin.lng.toFixed(4)}
        {error ? (
          <>
            <br />
            <span className="alphabeteer-warn">{error}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}
