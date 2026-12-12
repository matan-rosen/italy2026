import Papa from 'papaparse';

export type Status = 'booked' | 'list' | 'sugg' | 'opt' | 'skip';

export interface Place {
  id: string; name: string; kind: string; stay: string; dates: string;
  lat: string; lng: string; blurb: string;
  park_name: string; park_note: string; park_lat: string; park_lng: string; park_query: string;
}

export interface Row {
  id: string; place: string; track: string; day: string; date: string; time: string;
  kind: string; title: string; note: string; more: string; status: Status;
  go_mode: string; go_dist: string; go_time: string; go_note: string;
  lat: string; lng: string; query: string; url: string; hours: string; price: string;
  source: string; booking: string;
  /** position in stops.csv, for stable ordering */
  idx: number;
  /** changed or added on this phone, not in the CSV yet */
  edited?: boolean;
}

/** The columns of stops.csv, in file order. */
export const STOP_COLS = [
  'id', 'place', 'track', 'day', 'date', 'time', 'kind', 'title', 'note', 'more', 'status',
  'go_mode', 'go_dist', 'go_time', 'go_note', 'lat', 'lng', 'query', 'url', 'hours', 'price', 'source', 'booking',
] as const;
export type StopCol = typeof STOP_COLS[number];
export type StopRow = Record<StopCol, string>;

export interface DaySum { place: string; day: string; track: string; title: string; summary: string }
export interface Leg { from: string; to: string; dep_day: string; dep_time: string; mode: string; note: string; km_est: string; min_est: string }
export interface Option {
  type: string; for_date: string; nights: string; name: string; area: string; price_total: string;
  currency: string; rating: string; reviews: string; breakfast: string; free_cancellation: string;
  notes: string; url: string; checked: string;
}
export interface Booking { key: string; label: string; details: string; email: string; doc: string }

export interface Raw {
  places: Place[]; stops: StopRow[]; days: DaySum[]; legs: Leg[]; options: Option[];
  /** when the server sent stops.csv (its Date header). Old when it came from the offline copy. */
  sent?: Date | null;
}

/** A short note shown in the app, from notes.csv, grouped by topic. */
export interface Note { id: string; topic: string; text: string }

/** One item of a checklist, from checklists.csv. */
export interface Check { id: string; list: string; item: string; note: string }

export const FILES = ['places', 'stops', 'days', 'legs', 'options'] as const;

export function parseCsv<T>(text: string): T[] {
  const res = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), {
    header: true, skipEmptyLines: 'greedy', transformHeader: h => h.trim(),
  });
  return res.data.map(r => {
    const o: Record<string, string> = {};
    for (const k in r) o[k] = (r[k] ?? '').trim();
    return o as T;
  });
}

export async function loadRaw(base: string): Promise<Raw> {
  let sent: Date | null = null;
  const texts = await Promise.all(FILES.map(async f => {
    const res = await fetch(`${base}data/${f}.csv`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Could not load ${f}.csv (${res.status})`);
    if (f === 'stops') { const d = new Date(res.headers.get('date') ?? ''); sent = isNaN(+d) ? null : d; }
    return res.text();
  }));
  const [places, stops, days, legs, options] = texts;
  return {
    places: parseCsv<Place>(places), stops: parseCsv<StopRow>(stops), days: parseCsv<DaySum>(days),
    legs: parseCsv<Leg>(legs), options: parseCsv<Option>(options), sent,
  };
}

/** The checklists. Not needed for the plan, so a failure leaves them empty. */
export async function loadChecks(base: string): Promise<Check[]> {
  try {
    const res = await fetch(`${base}data/checklists.csv`, { cache: 'no-cache' });
    return res.ok ? parseCsv<Check>(await res.text()).filter(c => c.id && c.list && c.item) : [];
  } catch { return []; }
}

/** Small settings and ticks kept on this phone only. */
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string | null) {
    try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode: fine */ }
  },
};
const TICKS_KEY = 'italy2026.checks';
export function loadTicks(): Set<string> {
  try { return new Set(JSON.parse(store.get(TICKS_KEY) || '[]')); } catch { return new Set(); }
}
export const saveTicks = (t: Set<string>) => store.set(TICKS_KEY, t.size ? JSON.stringify([...t]) : null);
const DROPPED_KEY = 'italy2026.showDropped';
export const loadShowDropped = () => store.get(DROPPED_KEY) === '1';
export const saveShowDropped = (on: boolean) => store.set(DROPPED_KEY, on ? '1' : null);
/** Notes such as how to pay tolls. Not needed for the plan, so a failure leaves them empty. */
export async function loadNotes(base: string): Promise<Note[]> {
  try {
    const res = await fetch(`${base}data/notes.csv`, { cache: 'no-cache' });
    return res.ok ? parseCsv<Note>(await res.text()).filter(n => n.id && n.topic && n.text) : [];
  } catch { return []; }
}

/** Days taken off the map with their Map box. */
const HIDDEN_KEY = 'italy2026.hiddenDays';
export function loadHiddenDays(): Set<number> {
  try { return new Set((JSON.parse(store.get(HIDDEN_KEY) || '[]') as unknown[]).map(Number)); } catch { return new Set(); }
}
export const saveHiddenDays = (d: Set<number>) => store.set(HIDDEN_KEY, d.size ? JSON.stringify([...d].sort()) : null);

export interface Day { n: number; date: string; label: string; rows: Row[] }

export interface Trip {
  places: Map<string, Place>;
  /** all rows from stops.csv, skipped included, in file order */
  all: Row[];
  byId: Map<string, Row>;
  days: Day[];
  legs: Leg[];
  sums: DaySum[];
  options: Option[];
  /**
   * The car park of each place with one (places.csv park_*), as a row the map and the card can show.
   * When a parking row of the plan stands at the same spot, it is that row.
   */
  parks: Map<string, Row>;
}

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dayLabel = (iso: string) => dayFmt.format(new Date(iso + 'T12:00:00Z')).replace(',', '');

/**
 * Order inside a day: rows with a time by time, then file order.
 * Rows with no time keep their place in the file, right after the row before them.
 */
export function orderDay(rows: Row[]): Row[] {
  const byFile = [...rows].sort((a, b) => a.idx - b.idx);
  const timed = byFile.filter(r => r.time).sort((a, b) => a.time.localeCompare(b.time) || a.idx - b.idx);
  const out = [...timed];
  for (const r of byFile) {
    if (r.time) continue;
    const prev = byFile.slice(0, byFile.indexOf(r)).reverse().find(x => out.includes(x));
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, r);
  }
  return out;
}

export function buildTrip(raw: Raw, edits: Edits = EMPTY_EDITS): Trip {
  const { stops, edited } = applyEdits(raw.stops, edits);
  const all: Row[] = stops.map((s, idx) => ({ ...s, status: (s.status || 'sugg') as Status, idx, ...(edited.has(s.id) ? { edited: true } : {}) }));
  const shown = all.filter(r => r.status !== 'skip' && r.day);
  const nums = [...new Set(shown.map(r => +r.day))].sort((a, b) => a - b);
  const days: Day[] = nums.map(n => {
    const rows = orderDay(shown.filter(r => +r.day === n));
    const date = rows.find(r => r.date)?.date ?? '';
    return { n, date, label: date ? dayLabel(date) : `Day ${n}`, rows };
  });
  const byId = new Map(all.map(r => [r.id, r]));
  const parks = new Map<string, Row>();
  for (const p of raw.places) {
    if (!hasCoords({ lat: p.park_lat, lng: p.park_lng })) continue;
    const near = (r: Row) => r.kind === 'park' && hasCoords(r) && Math.hypot(+r.lat - +p.park_lat, (+r.lng - +p.park_lng) * 0.7) < 0.0008;
    const same = shown.find(r => r.place === p.id && near(r)) ?? shown.find(near);
    if (same) { parks.set(p.id, same); continue; }
    const first = shown.find(r => r.place === p.id);
    const row: Row = {
      ...Object.fromEntries(STOP_COLS.map(c => [c, ''])) as unknown as StopRow,
      id: `p-${p.id}`, place: p.id, day: first?.day ?? '', date: first?.date ?? '', kind: 'park',
      title: p.park_name, note: p.park_note, lat: p.park_lat, lng: p.park_lng, query: p.park_query,
      status: '' as Status, idx: -1,
    };
    parks.set(p.id, row);
    byId.set(row.id, row);
  }
  return {
    places: new Map(raw.places.map(p => [p.id, p])),
    all, byId, days,
    legs: raw.legs, sums: raw.days, options: raw.options, parks,
  };
}

export const hasCoords = (r: { lat: string; lng: string }) => r.lat !== '' && r.lng !== '' && !isNaN(+r.lat) && !isNaN(+r.lng);
export const ll = (r: { lat: string; lng: string }) => `${r.lat},${r.lng}`;

/** Toll rows mark a booth on the way. They are never a stop of the route. */
export const isToll = (r: Pick<Row, 'kind'>) => r.kind === 'toll';

/** "€1.90" or "1,90" to 1.9. 0 when there is no price yet. */
export function euros(price: string): number {
  const m = /(\d+(?:[.,]\d+)?)/.exec(price);
  return m ? parseFloat(m[1].replace(',', '.')) : 0;
}
export const money = (v: number) => `€${v.toFixed(2)}`;

/** Go modes that are not by car: on foot, by metro or by cable car. */
export const notByCar = (mode: string) => mode === 'walk' || mode === 'metro' || mode === 'cable';

/** Rows that the day's drive goes through: booked, list or sugg, with coordinates, not reached on foot, by metro or by cable car. */
export const isDrivingStop = (r: Row) =>
  (r.status === 'booked' || r.status === 'list' || r.status === 'sugg') && hasCoords(r) && !notByCar(r.go_mode) && !isToll(r);

/**
 * Where the car spent the night before day n: the last bed row of the previous day that is on the route.
 * When the bed is reached on foot (the car is in a car park), the day's last driving stop.
 */
export function prevBed(trip: Trip, n: number): Row | undefined {
  const prev = trip.days.find(d => d.n === n - 1);
  return prev?.rows.filter(r => r.kind === 'bed' && isDrivingStop(r)).pop()
    ?? (prev?.rows.some(r => r.kind === 'bed') ? prev.rows.filter(isDrivingStop).pop() : undefined);
}

/** Points of the day's drive, in order: last night's bed, then the driving stops. Repeated points are merged. */
export function dayPoints(trip: Trip, n: number): Row[] {
  const day = trip.days.find(d => d.n === n);
  if (!day) return [];
  const pts: Row[] = [];
  const bed = prevBed(trip, n);
  for (const r of [...(bed ? [bed] : []), ...day.rows.filter(isDrivingStop)]) {
    if (!pts.length || ll(pts[pts.length - 1]) !== ll(r)) pts.push(r);
  }
  return pts;
}

/** Google Maps directions through the day's stops, at most 10 points (Google's limit). */
export function dayMapsUrl(trip: Trip, n: number): string {
  let pts = dayPoints(trip, n);
  if (pts.length < 2) return '';
  if (pts.length > 10) pts = [...pts.slice(0, 9), pts[pts.length - 1]];
  return 'https://www.google.com/maps/dir/' + pts.map(ll).join('/');
}

export const searchUrl = (r: Row) =>
  r.query || hasCoords(r)
    ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.query || ll(r))
    : '';

/**
 * Waze, driving to the spot. Empty when the row has no coordinates.
 * In the exact form of Google's Waze docs (www, encoded comma): the short waze.com form
 * only opened the app on a phone, without the destination.
 */
export const wazeUrl = (r: { lat: string; lng: string }) =>
  hasCoords(r) ? `https://www.waze.com/ul?ll=${+r.lat}%2C${+r.lng}&navigate=yes&zoom=17` : '';

export const dirUrl = (from: { lat: string; lng: string }, to: { lat: string; lng: string }, walk = false) =>
  `https://www.google.com/maps/dir/?api=1&origin=${ll(from)}&destination=${ll(to)}&travelmode=${walk ? 'walking' : 'driving'}`;

/** "1 h 33", "1 h", "53 min" */
export function mins(m: number): string {
  if (!isFinite(m)) return '';
  m = Math.round(m);
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : `${m} min`;
}

/** Today's date in Italy, as YYYY-MM-DD. */
export const romeToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(now);

/** Other hotels for the night of a bed row that is not booked yet. */
export function hotelOptions(trip: Trip, r: Row): Option[] {
  if (r.kind !== 'bed' || r.status === 'booked' || !r.date) return [];
  return trip.options.filter(o => o.type === 'stay' && o.for_date === r.date && o.url !== r.url);
}

export function findLeg(trip: Trip, from: string, to: string) {
  return trip.legs.find(l => l.from === from && l.to === to);
}

const BOOKINGS_KEY = 'italy2026.bookings';
export function loadBookings(): Map<string, Booking> {
  try {
    const text = localStorage.getItem(BOOKINGS_KEY);
    return new Map(text ? parseCsv<Booking>(text).map(b => [b.key, b]) : []);
  } catch { return new Map(); }
}
export function saveBookings(text: string) { localStorage.setItem(BOOKINGS_KEY, text); }
export function clearBookings() { localStorage.removeItem(BOOKINGS_KEY); }

/** "1 h 33" or "18 min" to minutes. */
export function parseMins(s: string): number {
  const h = /(\d+)\s*h/.exec(s), m = /(\d+)\s*min/.exec(s), hm = /(\d+)\s*h\s*(\d+)\s*$/.exec(s.trim());
  if (hm) return +hm[1] * 60 + +hm[2];
  return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
}

/* ---------- edits made on this phone (Table and Add stop) ---------- */

/** Changes on top of stops.csv, kept on this phone until stops.csv is exported and committed. */
export interface Edits {
  /** new rows, in the order they were added */
  added: StopRow[];
  /** row id to the fields changed */
  changed: Record<string, Partial<StopRow>>;
}
export const EMPTY_EDITS: Edits = { added: [], changed: {} };
const EDITS_KEY = 'italy2026.edits';

export function loadEdits(): Edits {
  try {
    const e = JSON.parse(store.get(EDITS_KEY) || 'null');
    return e && Array.isArray(e.added) && e.changed ? e : { added: [], changed: {} };
  } catch { return { added: [], changed: {} }; }
}
export const saveEdits = (e: Edits) => store.set(EDITS_KEY, editCount(e) ? JSON.stringify(e) : null);
export const editCount = (e: Edits) => e.added.length + Object.keys(e.changed).length;

const idNum = (id: string) => (/^r(\d+)$/.exec(id) ? +id.slice(1) : 0);
/** The next free row id after every row given: r64 now. */
export const nextId = (rows: { id: string }[]) => `r${String(Math.max(0, ...rows.map(r => idNum(r.id))) + 1).padStart(2, '0')}`;

/**
 * The CSV rows with this phone's edits on top. Changes to rows the CSV no longer has are ignored,
 * and an added row whose id the CSV now uses (someone pushed a new row) gets the next free id.
 */
export function applyEdits(csv: StopRow[], e: Edits): { stops: StopRow[]; edited: Set<string>; edits: Edits } {
  const ids = new Set(csv.map(r => r.id));
  const edited = new Set<string>();
  const stops = csv.map(r => {
    const c = e.changed[r.id];
    if (!c) return r;
    const out = { ...r, ...c };
    if (STOP_COLS.some(k => out[k] !== r[k])) edited.add(r.id);
    return out;
  });
  const taken: { id: string }[] = [...csv];
  const added = e.added.map(a => {
    const r = ids.has(a.id) || taken.some(t => t.id === a.id) ? { ...a, id: nextId(taken) } : a;
    taken.push(r);
    edited.add(r.id);
    return r;
  });
  return { stops: [...stops, ...added], edited, edits: { added, changed: e.changed } };
}

/** Record a change to one cell: on an added row directly, otherwise as a change over the CSV. */
export function setCell(e: Edits, csv: StopRow[], id: string, col: StopCol, value: string): Edits {
  const a = e.added.findIndex(r => r.id === id);
  if (a >= 0) {
    const added = [...e.added];
    added[a] = { ...added[a], [col]: value };
    return { ...e, added };
  }
  const orig = csv.find(r => r.id === id);
  if (!orig) return e;
  const c = { ...e.changed[id], [col]: value };
  if (orig[col] === value) delete c[col];
  const changed = { ...e.changed };
  if (Object.keys(c).length) changed[id] = c; else delete changed[id];
  return { ...e, changed };
}

/** stops.csv with the edits in it: the file's own row order, added rows at the end. */
export function stopsCsv(rows: StopRow[]): string {
  return Papa.unparse({ fields: [...STOP_COLS], data: rows.map(r => STOP_COLS.map(k => r[k] ?? '')) }, { newline: '\n' }) + '\n';
}
