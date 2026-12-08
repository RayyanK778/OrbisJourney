// The view a URL describes, e.g. ?year=-323&lat=33&lon=44&zoom=3&sel=macedonian-empire
// Anything missing or malformed falls back to a default, so any link opens something.
import { clampYear } from '../../../shared/years.ts';

export interface View {
  year: number;
  lat: number;
  lon: number;
  zoom: number;
  /** Selected entity ID */
  sel?: string;
}

export const ZOOM = { min: 1, max: 6 };
export const DEFAULT_VIEW: View = { year: 1500, lat: 30, lon: 25, zoom: 1.6 };

const number = (params: URLSearchParams, key: string): number | undefined => {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** Longitude in [-180, 180) */
const wrap = (lon: number) => (lon >= -180 && lon < 180 ? lon : ((((lon + 180) % 360) + 360) % 360) - 180);

export function parseView(search: string): View {
  const params = new URLSearchParams(search);
  const year = number(params, 'year');
  const lat = number(params, 'lat');
  const lon = number(params, 'lon');
  const zoom = number(params, 'zoom');
  const sel = params.get('sel');
  return {
    year: year === undefined ? DEFAULT_VIEW.year : clampYear(Math.round(year)),
    lat: lat === undefined ? DEFAULT_VIEW.lat : clamp(lat, -85, 85),
    lon: lon === undefined ? DEFAULT_VIEW.lon : wrap(lon),
    zoom: zoom === undefined ? DEFAULT_VIEW.zoom : clamp(zoom, ZOOM.min, ZOOM.max),
    ...(sel && /^[a-z0-9][a-z0-9-]*$/.test(sel) ? { sel } : {}),
  };
}

export function formatView(view: View): string {
  const round = (n: number) => String(Math.round(n * 100) / 100);
  const params = new URLSearchParams({
    year: String(view.year),
    lat: round(view.lat),
    lon: round(wrap(view.lon)),
    zoom: round(view.zoom),
  });
  if (view.sel) params.set('sel', view.sel);
  return `?${params}`;
}
