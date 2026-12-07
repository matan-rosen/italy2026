import './style.css';
import {
  type Booking, type Check, type Edits, type Raw, type Trip, applyEdits, buildTrip, clearBookings, editCount, loadBookings, loadChecks,
  loadEdits, loadRaw, loadShowDropped, loadTicks, parseCsv, romeToday, saveBookings, saveEdits, saveShowDropped, saveTicks,
  searchUrl, setCell, stopsCsv,
} from './data';
import { buildItems, esc, renderList, STATUS, type Item, type Live } from './list';
import { icon } from './icons';
import { initMap, type TripMap } from './map';
import { initSheet } from './sheet';
import { MAPS_KEY } from './config';
import { buildPlan, liveTimes, loadRoutes, type Plan, type RouteResult } from './routes';
import { bookingsDetails, legDetails, rowDetails } from './drawer';
import { checklistsHtml, groupChecks, settingsHtml, tickCount } from './screens';
import { mountTable } from './table';
import { mountAddStop } from './addstop';
import { myMapsCsv } from './mymaps';
import { saveFile } from './files';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const listEl = $('#list'), card = $('#card'), msg = $('#msg'), drawer = $('#drawer'), whole = $('#whole');
const fileIn = $<HTMLInputElement>('#bkfile');
const sheet = initSheet($('#sheet'), $('#grab'), listEl);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

let raw: Raw;
let edits: Edits = loadEdits();
let trip: Trip;
let today = romeToday();
let items: Item[] = [];
let open = new Set<number>();
let sel: string | null = null;
let map: TripMap | null = null;
let plan: Plan | null = null;
let routes = new Map<string, RouteResult>();
let live: Live = new Map();
let bookings: Map<string, Booking> = loadBookings();
let checks: Check[] = [];
let ticks = loadTicks();
let showDropped = loadShowDropped();
let sent: Date | null = null;
let routesDone = false;
/** what the drawer shows, so it can be redrawn when live times arrive */
let shown: { t: 'row'; id: string } | { t: 'leg'; id: string } | { t: 'bookings' } | { t: 'checks' } | { t: 'settings' } | { t: 'add' } | null = null;

const isPhone = () => sheet.isPhone();
const inset = () => (isPhone() && !drawer.hidden ? drawer.offsetHeight : sheet.inset());

function draw() {
  const n = bookings.size;
  listEl.innerHTML = '<nav class="tools" aria-label="More">'
    + `<button type="button" data-bookings>${icon('activity')}Bookings${n ? ` (${n})` : ''}</button>`
    + `<button type="button" data-checklists>${icon('checks')}Checklists</button>`
    + `<button type="button" data-settings>${icon('settings')}Settings</button></nav>`
    + renderList(items, open, sel);
}

function rebuild() {
  const top = listEl.scrollTop;
  items = buildItems(trip, today, live, showDropped);
  draw();
  listEl.scrollTop = top;
}

function settings() {
  return settingsHtml({
    source: location.host + import.meta.env.BASE_URL + 'data/',
    sent, rows: items.filter(i => i.t === 'row').length, days: trip.days.length,
    dropped: trip.all.filter(r => r.status === 'skip').length,
    hasKey: !!MAPS_KEY, online: navigator.onLine,
    routes: { done: routesDone, ok: plan ? [...plan.segs.keys()].filter(k => routes.has(k)).length : 0, total: plan?.segs.size ?? 0 },
    bookings: bookings.size, showDropped, checks: ticks.size,
    edits: { changed: Object.keys(edits.changed).length, added: edits.added.length },
  });
}
function openScreen(t: 'bookings' | 'checks' | 'settings' | 'add') {
  shown = { t };
  if (t === 'add') {
    openDrawer('');
    mountAddStop(drawer, { trip, key: MAPS_KEY, day: map?.day() ?? null, onAdd: row => {
      edits = { ...edits, added: [...edits.added, row] };
      saveEdits(edits);
      applyPlan();
      table.close();
      if (row.day) { open.add(+row.day); map?.setDay(+row.day, false); }
      select(row.id, 'list');
      requestAnimationFrame(() => listEl.querySelector(`.row[data-id="${CSS.escape(row.id)}"]`)?.scrollIntoView({ block: 'center' }));
    } });
    return;
  }
  openDrawer(t === 'bookings' ? bookingsDetails(bookings) : t === 'checks' ? checklistsHtml(checks, ticks) : settings());
}

/* ---------- edits on this phone ---------- */

/** The plan from the CSVs and this phone's edits: list, map pins, routes and totals all follow. */
function applyPlan() {
  const fixed = applyEdits(raw.stops, edits).edits;
  // An added row whose id a pushed CSV took has a new id now: keep it.
  if (fixed.added.some((r, i) => r.id !== edits.added[i].id)) { edits = fixed; saveEdits(edits); }
  trip = buildTrip(raw, edits);
  if (sel && !trip.byId.has(sel)) sel = null;
  rebuild();
  plan = buildPlan(trip, items);
  map?.setTrip(trip);
  startRoutes();
  redrawDrawer();
}

let gen = 0;
function startRoutes() {
  if (!MAPS_KEY || !plan) return;
  const p = plan, my = ++gen;
  routesDone = false;
  loadRoutes(p, MAPS_KEY, res => {
    if (my !== gen) return;
    routes = res;
    live = liveTimes(p, res);
    rebuild();
    map?.setRoutes(p, res);
    redrawDrawer();
  }).finally(() => { if (my === gen) { routesDone = true; redrawDrawer(); } });
}

let applyTimer = 0;
const table = mountTable($('#tablev'), {
  onEdit(id, col, value) {
    edits = setCell(edits, raw.stops, id, col, value);
    saveEdits(edits);
    clearTimeout(applyTimer);
    applyTimer = window.setTimeout(applyPlan, 150);
  },
  onExport: () => exportStops(),
  onClose: () => table.close(),
});

const exportStops = () => saveFile('stops.csv', stopsCsv(applyEdits(raw.stops, edits).stops));
const exportMyMaps = () => saveFile('google-my-maps.csv', myMapsCsv(trip, bookings));

/* ---------- drawer ---------- */

function openDrawer(html: string) {
  drawer.innerHTML = html;
  drawer.hidden = false;
  drawer.scrollTop = 0;
  (drawer.querySelector('[data-close]') as HTMLElement | null)?.focus({ preventScroll: true });
}
function closeDrawer() {
  drawer.hidden = true;
  shown = null;
}
function redrawDrawer() {
  if (!shown || drawer.hidden) return;
  if (shown.t === 'row') { const r = trip.byId.get(shown.id); if (r) drawer.innerHTML = rowDetails(trip, r, live, bookings); }
  if (shown.t === 'leg') { const h = legHtml(shown.id); if (h) drawer.innerHTML = h; }
  if (shown.t === 'bookings') drawer.innerHTML = bookingsDetails(bookings);
  if (shown.t === 'settings') { const top = drawer.scrollTop; drawer.innerHTML = settings(); drawer.scrollTop = top; }
}

function driveItem(id: string) {
  return items.find((i): i is Extract<Item, { t: 'drive' }> => i.t === 'drive' && `${i.leg.from}>${i.leg.to}` === id);
}
function legHtml(id: string) {
  const it = driveItem(id);
  if (!it) return '';
  const k = plan?.drive.get(id);
  return legDetails(trip, it.leg, it.from, it.to, k ? routes.get(k) : undefined);
}

/* ---------- selection and map sync ---------- */

/** The segment that reaches a row: its go line, or the drive line just before it. */
function hopKey(id: string): string | undefined {
  if (!plan) return undefined;
  if (plan.go.has(id)) return plan.go.get(id);
  const i = items.findIndex(x => x.t === 'row' && x.row.id === id);
  const before = items[i - 1];
  if (before?.t === 'drive') return plan.drive.get(`${before.leg.from}>${before.leg.to}`);
  return undefined;
}
function segPath(k: string | undefined) {
  const s = k ? plan?.segs.get(k) : undefined;
  if (!s) return null;
  const r = routes.get(s.key);
  return { walk: s.walk, path: r?.path.length ? r.path : [{ lat: +s.from.lat, lng: +s.from.lng }, { lat: +s.to.lat, lng: +s.to.lng }] };
}

function select(id: string | null, from: 'list' | 'map') {
  sel = id;
  const r = id ? trip.byId.get(id) : undefined;
  if (r?.day) open.add(+r.day);
  draw();
  if (r && map && map.day() !== +r.day && map.day() !== null) map.setDay(+r.day, false);
  const hop = id ? segPath(hopKey(id)) : null;
  map?.showHop(hop?.path ?? null, hop?.walk ?? false);
  if (from === 'map') {
    showCard();
  } else {
    card.hidden = true;
    if (r) { shown = { t: 'row', id: r.id }; openDrawer(rowDetails(trip, r, live, bookings)); }
    if (isPhone()) sheet.snap(25);
  }
  map?.select(id, from === 'list');
}

function showCard() {
  const r = sel ? trip.byId.get(sel) : undefined;
  if (!r) { card.hidden = true; return; }
  const day = trip.days.find(d => d.n === +r.day);
  const place = trip.places.get(r.place);
  const meta = [day ? `${day.label} - Day ${day.n}` : '', r.time, place?.name].filter(Boolean).join(' · ');
  const gm = searchUrl(r);
  card.innerHTML = `<button class="x" type="button" aria-label="Close">${icon('x')}</button>
    <div class="meta">${esc(meta)}</div><h3>${esc(r.title)}</h3>
    <span class="st s-${esc(r.status)}">${icon(r.kind)}${STATUS[r.status] ?? ''}</span>
    ${r.note || r.price ? `<p>${esc(r.note)}${r.note && r.price ? ' · ' : ''}${esc(r.price)}</p>` : ''}
    <div class="links">${gm ? `<a href="${esc(gm)}" target="_blank" rel="noopener">Google Maps</a>` : ''}<button class="sec" type="button" data-show="${esc(r.id)}">Show in the plan</button></div>`;
  card.hidden = false;
}

function showInPlan(id: string) {
  const r = trip.byId.get(id);
  if (!r) return;
  if (r.day) open.add(+r.day);
  draw();
  closeDrawer();
  if (isPhone()) sheet.snap(55);
  requestAnimationFrame(() => {
    const el = listEl.querySelector<HTMLElement>(`.row[data-id="${CSS.escape(id)}"]`);
    el?.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' });
    el?.focus({ preventScroll: true });
  });
}

/* ---------- events ---------- */

listEl.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  const dt = t.closest<HTMLElement>('.dt');
  if (dt) {
    const n = +dt.dataset.day!;
    const op = dt.getAttribute('aria-expanded') !== 'true';
    if (op) open.add(n); else open.delete(n);
    dt.setAttribute('aria-expanded', String(op));
    $(`#db${n}`).hidden = !op;
    if (op && n) map?.setDay(n, true);
    return;
  }
  const row = t.closest<HTMLElement>('.row');
  if (row) { select(row.dataset.id!, 'list'); return; }
  const leg = t.closest<HTMLElement>('[data-leg]');
  if (leg) {
    const id = leg.dataset.leg!;
    shown = { t: 'leg', id };
    openDrawer(legHtml(id));
    return;
  }
  if (t.closest('[data-bookings]')) openScreen('bookings');
  if (t.closest('[data-checklists]')) openScreen('checks');
  if (t.closest('[data-settings]')) openScreen('settings');
});
listEl.addEventListener('pointerover', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.row');
  map?.hover(b?.dataset.id ?? null);
});
listEl.addEventListener('pointerleave', () => map?.hover(null));

card.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.closest('.x')) { sel = null; card.hidden = true; draw(); map?.select(null, false); map?.showHop(null, false); return; }
  const s = t.closest<HTMLElement>('[data-show]');
  if (s) showInPlan(s.dataset.show!);
});

drawer.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-close]')) { closeDrawer(); return; }
  const sm = t.closest<HTMLElement>('[data-showmap]');
  if (sm) { closeDrawer(); if (isPhone()) sheet.snap(25); map?.select(sm.dataset.showmap!, true); return; }
  if (t.closest('[data-showleg]') && shown?.t === 'leg') {
    const it = driveItem(shown.id);
    const p = segPath(plan?.drive.get(shown.id));
    closeDrawer();
    if (isPhone()) sheet.snap(25);
    if (it && map) { map.setDay(+it.leg.dep_day, false); map.showHop(p?.path ?? null, false); if (p) map.fitTo(p.path); }
    return;
  }
  if (t.closest('[data-loadbk]')) { fileIn.value = ''; fileIn.click(); return; }
  if (t.closest('[data-clearbk]')) { clearBookings(); bookings = new Map(); draw(); redrawDrawer(); return; }
  if (t.closest('[data-checklists]')) { openScreen('checks'); return; }
  if (t.closest('[data-table]')) { closeDrawer(); table.open(trip); return; }
  if (t.closest('[data-addstop]')) { openScreen('add'); return; }
  if (t.closest('[data-exportstops]')) { exportStops(); return; }
  if (t.closest('[data-exportmm]')) { exportMyMaps(); return; }
  if (t.closest('[data-discard]')) {
    if (confirm(`Discard the ${editCount(edits)} edits on this phone? The plan goes back to the CSV files.`)) {
      edits = { added: [], changed: {} };
      saveEdits(edits);
      applyPlan();
    }
    return;
  }
  const clr = t.closest<HTMLElement>('[data-clearlist]');
  if (clr) {
    const name = clr.dataset.clearlist!;
    for (const c of checks) if (c.list === name) ticks.delete(c.id);
    saveTicks(ticks);
    const top = drawer.scrollTop;
    drawer.innerHTML = checklistsHtml(checks, ticks, name);
    drawer.scrollTop = top;
  }
});
drawer.addEventListener('change', e => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.check) {
    if (t.checked) ticks.add(t.dataset.check); else ticks.delete(t.dataset.check);
    saveTicks(ticks);
    const box = t.closest('details');
    const list = groupChecks(checks).get(box?.dataset.list ?? '');
    const cnt = box?.querySelector('.cnt');
    if (list && cnt) cnt.textContent = tickCount(list, ticks);
    return;
  }
  if ('dropped' in t.dataset) {
    showDropped = t.checked;
    saveShowDropped(showDropped);
    if (showDropped) open.add(0);
    rebuild();
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!drawer.hidden) closeDrawer();
  else if (table.isOpen()) table.close(); else if (!card.hidden) card.hidden = true;
});

fileIn.addEventListener('change', async () => {
  const f = fileIn.files?.[0];
  if (!f) return;
  const text = await f.text();
  const rows = parseCsv<Booking>(text);
  if (!rows.length || !('key' in rows[0]) || !('label' in rows[0])) {
    alert('That file does not look like bookings.csv. It needs the columns key, label, details, email, doc.');
    return;
  }
  saveBookings(text);
  bookings = loadBookings();
  draw();
  redrawDrawer();
});

whole.addEventListener('click', () => map?.setDay(null, true));

/* ---------- start ---------- */

/** The map needs a connection; the list does not. Offline, the list works and the map waits. */
async function startMap(todayN: number | null) {
  if (!navigator.onLine) { mapOffline(todayN); return; }
  try {
    map = await initMap($('#gmap'), trip, {
      onPin: id => select(id, 'map'),
      onPinHover: id => {
        listEl.querySelectorAll('.row.hov').forEach(x => x.classList.remove('hov'));
        if (id) listEl.querySelector(`.row[data-id="${CSS.escape(id)}"]`)?.classList.add('hov');
      },
      bottomInset: inset,
      onDay: n => { whole.hidden = n === null; },
    });
    msg.hidden = true;
    showNet();
    map.setDay(todayN, !!todayN);
    if (plan && routes.size) map.setRoutes(plan, routes);
  } catch (err) {
    if (!navigator.onLine) { mapOffline(todayN); return; }
    msg.textContent = (err as Error).message === 'nokey' ? 'The map needs a Google Maps key.' : 'The map could not load. The plan still works.';
    msg.hidden = false;
  }
}

// A quiet notice while offline. Map tiles need a connection even when the map itself loaded.
const net = $('#net');
// When the map has not loaded, the message in its place already says so.
const showNet = () => { net.hidden = navigator.onLine || !map; };
addEventListener('online', () => { showNet(); redrawDrawer(); });
addEventListener('offline', () => { showNet(); redrawDrawer(); });
showNet();

function mapOffline(todayN: number | null) {
  msg.textContent = 'Map needs a connection. The plan still works.';
  msg.hidden = false;
  // Back online: load the map then. A failed Maps script cannot be retried, so reload in that case.
  addEventListener('online', () => {
    if (map) return;
    if (document.querySelector('script[src*="maps.googleapis.com"]')) location.reload();
    else startMap(todayN);
  }, { once: true });
}

async function start() {
  try {
    raw = await loadRaw(import.meta.env.BASE_URL);
    sent = raw.sent ?? null;
    trip = buildTrip(raw, applyEdits(raw.stops, edits).edits);
  } catch (err) {
    listEl.innerHTML = `<p class="pl">Could not load the plan. ${esc((err as Error).message)}</p>`;
    return;
  }
  today = romeToday();
  loadChecks(import.meta.env.BASE_URL).then(c => { checks = c; });
  items = buildItems(trip, today, live, showDropped);
  open = new Set(items.flatMap(i => (i.t === 'day' && i.open ? [i.n] : [])));
  draw();
  const todayN = trip.days.find(d => d.date === today)?.n ?? null;
  const todaySection = todayN ? listEl.querySelector<HTMLElement>(`#d${todayN}`) : null;
  if (todaySection) listEl.scrollTop = todaySection.offsetTop - listEl.offsetTop;

  plan = buildPlan(trip, items);

  await startMap(todayN);

  startRoutes();
}

// Keep "today" right when the app stays open past midnight in Italy.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && trip && romeToday() !== today) location.reload();
});

start();
