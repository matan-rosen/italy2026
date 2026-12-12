import { type Trip, type Row, dayPoints, hasCoords, ll, parseMins } from './data';
import type { Item, Live } from './list';

/** One drive or walk between two points, shared by every place that needs it. */
export interface Seg {
  key: string;
  from: Row;
  to: Row;
  /** on foot or by metro: drawn dashed, never part of the day's drive */
  walk: boolean;
  /** by metro: routed as public transport */
  transit?: boolean;
  /** planned departure, only when it is in the future (for traffic) */
  depart?: Date;
}

export interface RouteResult {
  /** minutes, with traffic when a departure time was sent */
  min: number;
  /** minutes without traffic */
  staticMin: number;
  km: number;
  /** decoded path */
  path: { lat: number; lng: number }[];
}

export interface Plan {
  segs: Map<string, Seg>;
  /** day number to its route segment keys, in order */
  days: Map<number, string[]>;
  /** row id to the segment of its go line */
  go: Map<string, string>;
  /** "from>to" place ids to the segment of the drive line */
  drive: Map<string, string>;
  /** cable car rides: no route, a straight line from the station before */
  cable: { day: number; from: Row; to: Row }[];
}

const segKey = (a: Row, b: Row, walk: boolean, transit = false) => `${ll(a)}>${ll(b)}|${transit ? 't' : walk ? 'w' : 'd'}`;

/** "18 min", "1 h 33", "1 h" to minutes. */
export { parseMins };

/** "1281s" to minutes. */
export const durMins = (d: string | undefined) => (d ? parseFloat(d) / 60 : NaN);

/** Offset of Europe/Rome on a date, as "+01:00". */
export function romeOffset(date: string): string {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Rome', timeZoneName: 'longOffset' })
    .formatToParts(new Date(date + 'T12:00:00Z')).find(p => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  return name === 'GMT' ? '+00:00' : name.replace('GMT', '');
}

/** A date and time in Italy, as a Date. */
export function romeTime(date: string, time: string): Date | undefined {
  if (!date || !/^\d{1,2}:\d{2}$/.test(time)) return undefined;
  const t = new Date(`${date}T${time.padStart(5, '0')}:00${romeOffset(date)}`);
  return isNaN(+t) ? undefined : t;
}

/** Every drive and walk the app needs, with the planned departure for traffic. */
export function buildPlan(trip: Trip, items: Item[], now = new Date()): Plan {
  const segs = new Map<string, Seg>();
  const future = (d?: Date) => (d && d > now ? d : undefined);
  const add = (from: Row, to: Row, walk: boolean, depart?: Date, transit = false) => {
    const key = segKey(from, to, walk, transit);
    const s = segs.get(key);
    if (!s) segs.set(key, { key, from, to, walk, transit, depart: future(depart) });
    else if (!s.depart) s.depart = future(depart);
    return key;
  };
  /** leave so as to arrive at the row's time */
  const arriveBy = (r: Row) => {
    const t = romeTime(r.date, r.time);
    return t && new Date(+t - parseMins(r.go_time || '0 min') * 60000);
  };

  const go = new Map<string, string>(), drive = new Map<string, string>();
  const cable: Plan['cable'] = [];
  let prev: Row | null = null;
  for (const it of items) {
    if (it.t === 'drive') {
      const d = trip.days.find(x => x.n === +it.leg.dep_day);
      drive.set(`${it.leg.from}>${it.leg.to}`, add(it.from, it.to, false, d && romeTime(d.date, it.leg.dep_time)));
    }
    // Cable car hops have no road route: the CSV time stays.
    if (it.t === 'go' && prev && hasCoords(it.row) && ll(prev) !== ll(it.row)) {
      if (it.cable) cable.push({ day: it.day, from: prev, to: it.row });
      else go.set(it.row.id, add(prev, it.row, it.walk || it.metro, arriveBy(it.row), it.metro));
    }
    if (it.t === 'row' && hasCoords(it.row) && it.row.status !== 'opt') prev = it.row;
  }

  const days = new Map<number, string[]>();
  for (const d of trip.days) {
    const pts = dayPoints(trip, d.n);
    days.set(d.n, pts.slice(1).map((to, i) => add(pts[i], to, false, arriveBy(to))));
  }
  return { segs, days, go, drive, cable };
}

/** Google's encoded polyline format. */
export function decodePolyline(s: string): { lat: number; lng: number }[] {
  const out: { lat: number; lng: number }[] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < s.length) {
    for (const which of [0, 1]) {
      let b, shift = 0, res = 0;
      do { b = s.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const v = res & 1 ? ~(res >> 1) : res >> 1;
      if (which === 0) lat += v; else lng += v;
    }
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

const CACHE = 'italy2026.routes.v1';
const TTL = 6 * 3600 * 1000;
/** Older routes are kept as a fallback: offline, the roads still draw, with the last known times. */
const KEEP = 14 * 24 * 3600 * 1000;
type Cache = Record<string, { at: number } & RouteResult>;
const cacheId = (s: Seg) => `${s.key}@${s.depart ? s.depart.toISOString() : 'now'}`;

function readCache(): Cache {
  try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; }
}

export async function compute(s: Pick<Seg, 'from' | 'to' | 'walk' | 'transit' | 'depart'>, key: string): Promise<RouteResult> {
  const body: Record<string, unknown> = {
    origin: { location: { latLng: { latitude: +s.from.lat, longitude: +s.from.lng } } },
    destination: { location: { latLng: { latitude: +s.to.lat, longitude: +s.to.lng } } },
    travelMode: s.transit ? 'TRANSIT' : s.walk ? 'WALK' : 'DRIVE',
  };
  if (s.transit) {
    body.transitPreferences = { allowedTravelModes: ['SUBWAY'] };
    if (s.depart) body.departureTime = s.depart.toISOString();
  } else if (!s.walk) {
    body.routingPreference = s.depart ? 'TRAFFIC_AWARE' : 'TRAFFIC_UNAWARE';
    if (s.depart) body.departureTime = s.depart.toISOString();
  }
  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline',
    },
    body: JSON.stringify(body),
    // The key allows https://matan-rosen.github.io/italy2026/*. By default a browser sends only
    // the origin to another site, which the key refuses, so send the full page address.
    referrerPolicy: 'no-referrer-when-downgrade',
  });
  if (!res.ok) throw new Error(`Routes ${res.status}`);
  const r = (await res.json()).routes?.[0];
  if (!r) throw new Error('No route');
  const min = durMins(r.duration);
  return {
    min, staticMin: isNaN(durMins(r.staticDuration)) ? min : durMins(r.staticDuration),
    km: (r.distanceMeters ?? 0) / 1000, path: decodePolyline(r.polyline?.encodedPolyline ?? ''),
  };
}

/**
 * Fetch every segment, 4 at a time, from cache when fresh.
 * Calls onUpdate as results arrive. Failed segments are left out: callers keep straight lines and CSV times.
 */
export async function loadRoutes(plan: Plan, key: string, onUpdate: (res: Map<string, RouteResult>) => void) {
  const out = new Map<string, RouteResult>();
  const cache = readCache();
  const now = Date.now();
  const todo: Seg[] = [];
  const stale = new Map<string, RouteResult>();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  for (const s of plan.segs.values()) {
    const c = cache[cacheId(s)];
    if (c && now - c.at < TTL) out.set(s.key, c);
    else {
      if (c) stale.set(s.key, c);
      todo.push(s);
    }
  }
  if (offline || !key) for (const [k, r] of stale) out.set(k, r);
  if (out.size) onUpdate(out);
  if (offline || !key || !todo.length) return out;

  let changed = false, timer = 0;
  const flush = () => { timer = 0; onUpdate(out); };
  const worker = async () => {
    for (let s = todo.shift(); s; s = todo.shift()) {
      try {
        const r = await compute(s, key);
        out.set(s.key, r);
        cache[cacheId(s)] = { at: Date.now(), ...r };
        changed = true;
        if (!timer) timer = window.setTimeout(flush, 250);
      } catch {
        // Keep the last known route if there is one, otherwise the straight line and the CSV time.
        const old = stale.get(s.key);
        if (old) { out.set(s.key, old); if (!timer) timer = window.setTimeout(flush, 250); }
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (timer) { clearTimeout(timer); flush(); }
  if (changed) {
    for (const k in cache) if (now - cache[k].at > KEEP) delete cache[k];
    try { localStorage.setItem(CACHE, JSON.stringify(cache)); } catch { /* storage full: fine */ }
  }
  return out;
}

/** Live times for the list: go lines by row id, drive lines by "from>to". */
export function liveTimes(plan: Plan, res: Map<string, RouteResult>): Live {
  const live: Live = new Map();
  for (const [id, k] of plan.go) { const r = res.get(k); if (r) live.set(id, { min: r.min, km: r.km }); }
  for (const [id, k] of plan.drive) { const r = res.get(k); if (r) live.set(id, { min: r.min, km: r.km }); }
  return live;
}
