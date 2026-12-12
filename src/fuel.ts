/**
 * Fuel stations near the driving routes, from Google Places' search along a route.
 * Only stations within 1 km of the route are kept. They are not part of the plan.
 */

import type { Row, Status } from './data';

type LatLng = { lat: number; lng: number };

export interface Station { id: string; name: string; addr: string; lat: number; lng: number; /** metres from the route */ m: number }

/** How far from the route a station may be. */
export const NEAR_M = 1000;
/** Long routes are searched in parts, so each part gets its own results. */
const PART_KM = 40;
const PAGES = 3;
const CACHE = 'italy2026.fuel.v1';
const TTL = 7 * 24 * 3600 * 1000;

/** Google's encoded polyline format. */
export function encodePolyline(pts: LatLng[]): string {
  let out = '', plat = 0, plng = 0;
  const enc = (v: number) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    while (n >= 0x20) { out += String.fromCharCode((0x20 | (n & 0x1f)) + 63); n >>>= 5; }
    out += String.fromCharCode(n + 63);
  };
  for (const p of pts) {
    const lat = Math.round(p.lat * 1e5), lng = Math.round(p.lng * 1e5);
    enc(lat - plat); enc(lng - plng);
    plat = lat; plng = lng;
  }
  return out;
}

const R = 6371000;
/** Metres between two points, flat Earth: plenty for a few kilometres. */
const xy = (p: LatLng, o: LatLng) => ({
  x: ((p.lng - o.lng) * Math.PI / 180) * R * Math.cos((o.lat * Math.PI) / 180),
  y: ((p.lat - o.lat) * Math.PI / 180) * R,
});
export const metres = (a: LatLng, b: LatLng) => { const d = xy(b, a); return Math.hypot(d.x, d.y); };

/** The shortest distance in metres from a point to a path. */
export function distToPath(p: LatLng, path: LatLng[]): number {
  if (!path.length) return Infinity;
  let best = metres(p, path[0]);
  for (let i = 1; i < path.length; i++) {
    const a = xy(path[i - 1], p), b = xy(path[i], p);
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return best;
}

/** Drops points closer than `min` metres to the last one kept. The ends stay. */
export function thin(path: LatLng[], min = 150): LatLng[] {
  if (path.length < 3) return path;
  const out = [path[0]];
  for (let i = 1; i < path.length - 1; i++) if (metres(out[out.length - 1], path[i]) >= min) out.push(path[i]);
  out.push(path[path.length - 1]);
  return out;
}

/** Cuts a path into parts of about `km`, each starting where the last one ended. */
export function parts(path: LatLng[], km = PART_KM): LatLng[][] {
  const out: LatLng[][] = [];
  let cur: LatLng[] = [], len = 0;
  for (const p of path) {
    if (cur.length) len += metres(cur[cur.length - 1], p);
    cur.push(p);
    if (len >= km * 1000) { out.push(cur); cur = [p]; len = 0; }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

type Cache = Record<string, { at: number; st: Station[] }>;
const read = (): Cache => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
const sig = (p: LatLng[]) => [p[0], p[p.length - 1]].map(q => `${q.lat.toFixed(4)},${q.lng.toFixed(4)}`).join('>') + `#${p.length}`;

/** One part of a route: up to three pages of stations, those within 1 km kept. */
async function searchPart(part: LatLng[], key: string): Promise<Station[]> {
  const found = new Map<string, Station>();
  let token = '';
  for (let page = 0; page < PAGES; page++) {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      // The key allows only this site's pages: send the full page address, as for the routes.
      referrerPolicy: 'no-referrer-when-downgrade', method: 'POST',
      headers: {
        'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.shortFormattedAddress,nextPageToken',
      },
      body: JSON.stringify({
        textQuery: 'gas station', includedType: 'gas_station', strictTypeFiltering: true, pageSize: 20, languageCode: 'en',
        searchAlongRouteParameters: { polyline: { encodedPolyline: encodePolyline(part) } },
        ...(token ? { pageToken: token } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Places ${res.status}`);
    const j = await res.json() as {
      places?: { id: string; displayName?: { text: string }; location?: { latitude: number; longitude: number }; shortFormattedAddress?: string }[];
      nextPageToken?: string;
    };
    for (const p of j.places ?? []) {
      if (!p.location) continue;
      const at = { lat: p.location.latitude, lng: p.location.longitude };
      const m = Math.round(distToPath(at, part));
      if (m <= NEAR_M) found.set(p.id, { id: p.id, name: p.displayName?.text || 'Fuel station', addr: p.shortFormattedAddress ?? '', ...at, m });
    }
    token = j.nextPageToken ?? '';
    if (!token) break;
  }
  return [...found.values()];
}

/** Stations within 1 km of a route, from this phone's copy when it is under a week old. */
export async function stationsAlong(path: LatLng[], key: string): Promise<Station[]> {
  if (!key || path.length < 2) return [];
  const all = new Map<string, Station>();
  for (const part of parts(thin(path))) {
    const k = sig(part);
    const c = read()[k];
    let st = c && Date.now() - c.at < TTL ? c.st : undefined;
    if (!st) {
      st = await searchPart(part, key);
      const cache = read();
      cache[k] = { at: Date.now(), st };
      try { localStorage.setItem(CACHE, JSON.stringify(cache)); } catch { /* full: show them this time only */ }
    }
    for (const s of st) { const had = all.get(s.id); if (!had || s.m < had.m) all.set(s.id, s); }
  }
  // Distance to the whole route, since a part's neighbour may pass closer.
  return [...all.values()].map(s => ({ ...s, m: Math.min(s.m, Math.round(distToPath(s, path))) }));
}

/** A station as a row of its own, for the card and the details. It is never part of the plan or the list. */
export function fuelRow(s: Station, days: string[]): Row {
  const away = s.m < 50 ? 'On the route' : `${s.m < 1000 ? `${Math.round(s.m / 10) * 10} m` : '1 km'} from the route`;
  return {
    id: `g-${s.id}`, place: '', track: '', day: '', date: '', time: '', kind: 'fuel', title: s.name,
    note: days.length ? `${away}, ${days.join(', ')}` : away, more: s.addr,
    // No status: a station is not a plan stop, so it gets no chip.
    status: '' as Status,
    go_mode: '', go_dist: '', go_time: '', go_note: '', lat: String(s.lat), lng: String(s.lng),
    query: [s.name, s.addr].filter(Boolean).join(', '), url: '', hours: '', price: '', source: '', booking: '', idx: 1e6,
  };
}
