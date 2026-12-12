import './style.css';
import {
  type Booking, type Check, type Edits, type Raw, type Row, type Trip, applyEdits, buildTrip, clearBookings, editCount, hasCoords, loadBookings, loadChecks,
  loadEdits, loadHiddenDays, loadNotes, type Note, loadRaw, loadShowDropped, loadTicks, parseCsv, romeToday, saveBookings, saveEdits, saveHiddenDays, saveShowDropped, saveTicks,
  searchUrl, setCell, stopsCsv,
} from './data';
import { buildItems, esc, renderList, STATUS, tollInfoHtml, type Item, type Live } from './list';
import { icon } from './icons';
import { initMap, type TripMap } from './map';
import { loadMapOpts, mountMapMenu } from './mapmenu';
import { initSheet } from './sheet';
import { MAPS_KEY } from './config';
import { buildPlan, liveTimes, loadRoutes, type Plan, type RouteResult } from './routes';
import { bookingsDetails, legDetails, rowDetails, wazeBtn } from './drawer';
import { checklistsHtml, groupChecks, settingsHtml, tickCount } from './screens';
import { mountTable } from './table';
import { mountAddStop } from './addstop';
import { myMapsCsv } from './mymaps';
import { saveFile } from './files';
import { fillPhotos, stepPhotos } from './photos';
import { fuelRow } from './fuel';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const mapEl = $('main.map'), listEl = $('#list'), card = $('#card'), msg = $('#msg'), drawer = $('#drawer'), whole = $('#whole');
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
let menu: ReturnType<typeof mountMapMenu> | null = null;
let plan: Plan | null = null;
let routes = new Map<string, RouteResult>();
let live: Live = new Map();
let bookings: Map<string, Booking> = loadBookings();
let checks: Check[] = [];
let notes: Note[] = [];
/** the toll summary at the bottom of the list stays open across redraws */
let tollOpen = false;
let ticks = loadTicks();
let showDropped = loadShowDropped();
/** days taken off the map */
let hiddenDays = loadHiddenDays();
/** the travel line shown on the map: "go:<row id>" or "drive:<from>><to>" */
let legSel: string | null = null;
let sent: Date | null = null;
let routesDone = false;
/** fuel stations tapped on the map, kept as rows so the card and details can show them */
const fuelRows = new Map<string, Row>();
/** The plan's rows and the fuel stations tapped on the map. */
const withFuel = (t: Trip) => { for (const [id, r] of fuelRows) t.byId.set(id, r); return t; };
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
    + renderList(items, open, sel, hiddenDays, legSel)
    + tollInfoHtml(trip, notes, tollOpen);
}

/** The days are an accordion: opening one closes the others. */
const openOnly = (n: number) => { open = new Set([n]); };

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
      if (row.day) { openOnly(+row.day); map?.setDay(+row.day, false); }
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
  trip = withFuel(buildTrip(raw, edits));
  if (sel && !trip.byId.has(sel)) sel = null;
  rebuild();
  plan = buildPlan(trip, items);
  if (legSel && !legPath(legSel)) { legSel = null; draw(); }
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
    if (!hovLeg) restoreHop();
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
  if (cardBig && !card.hidden) { const top = card.scrollTop; showCard(); card.scrollTop = top; }
  if (!shown || drawer.hidden) return;
  if (shown.t === 'row') { const r = trip.byId.get(shown.id); if (r) { drawer.innerHTML = rowDetails(trip, r, live, bookings); fillPhotos(drawer, r, MAPS_KEY); } }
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

/** The segment that reaches a row: its go line, or the drive line just before it. A toll shows the drive it is on. */
function hopKey(id: string): string | undefined {
  if (!plan) return undefined;
  if (plan.go.has(id)) return plan.go.get(id);
  let i = items.findIndex(x => (x.t === 'row' || x.t === 'toll') && x.row.id === id);
  while (i > 0 && items[i - 1].t === 'toll') i--;
  const before = items[i - 1];
  if (before?.t === 'go' && items[i]?.t === 'toll') return plan.go.get(before.row.id);
  if (before?.t === 'drive') return plan.drive.get(`${before.leg.from}>${before.leg.to}`);
  return undefined;
}
function segPath(k: string | undefined) {
  const s = k ? plan?.segs.get(k) : undefined;
  if (!s) return null;
  const r = routes.get(s.key);
  return { walk: s.walk, path: r?.path.length ? r.path : [{ lat: +s.from.lat, lng: +s.from.lng }, { lat: +s.to.lat, lng: +s.to.lng }] };
}

const pos = (r: { lat: string; lng: string }) => ({ lat: +r.lat, lng: +r.lng });

/** The path of a travel line. Cable car hops have no route: a straight line from the row before. */
function legPath(k: string) {
  if (k.startsWith('drive:')) return segPath(plan?.drive.get(k.slice(6)));
  const id = k.slice(3);
  const p = segPath(plan?.go.get(id));
  if (p) return p;
  const r = trip.byId.get(id);
  const i = items.findIndex(x => x.t === 'go' && x.row.id === id);
  if (!r || !hasCoords(r) || i < 0) return null;
  for (let j = i - 1; j >= 0; j--) {
    const x = items[j];
    if (x.t === 'row' && x.row.status !== 'opt' && hasCoords(x.row)) {
      // Same spot: nothing to draw.
      return x.row.lat === r.lat && x.row.lng === r.lng ? null : { walk: true, path: [pos(x.row), pos(r)] };
    }
  }
  return null;
}
function legDay(k: string) {
  if (k.startsWith('drive:')) { const it = driveItem(k.slice(6)); return it ? it.day : 0; }
  return +(trip.byId.get(k.slice(3))?.day ?? 0);
}
/** The hop the map shows when nothing is hovered: the chosen travel line, or the hop to the chosen row. */
function restoreHop() {
  const h = legSel ? legPath(legSel) : sel ? segPath(hopKey(sel)) : null;
  map?.showHop(h?.path ?? null, h?.walk ?? false);
}

/** After a redraw: focus the travel line again, and once the sheet has settled, scroll it into view. */
function keepInView(k: string) {
  const sel = k.startsWith('drive:') ? `[data-leg="${CSS.escape(k.slice(6))}"]` : `[data-go="${CSS.escape(k.slice(3))}"]`;
  listEl.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  setTimeout(() => listEl.querySelector<HTMLElement>(sel)?.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' }), 300);
}

/** Shows a travel line on the map. A drive line also opens its details. A second tap clears it. */
function selectLeg(k: string) {
  if (legSel === k) {
    legSel = null;
    draw();
    keepInView(k);
    restoreHop();
    if (shown?.t === 'leg') closeDrawer();
    return;
  }
  legSel = k; sel = null;
  card.hidden = true;
  map?.select(null, false);
  const day = legDay(k);
  if (day && map && map.day() !== null && map.day() !== day) map.setDay(day, false);
  draw();
  keepInView(k);
  const h = legPath(k);
  map?.showHop(h?.path ?? null, h?.walk ?? false);
  if (k.startsWith('drive:')) {
    const id = k.slice(6);
    shown = { t: 'leg', id };
    openDrawer(legHtml(id));
    if (isPhone()) sheet.snap(25);
  } else {
    if (!drawer.hidden) closeDrawer();
    if (isPhone() && sheet.pct() > 55) sheet.snap(55);
  }
  if (h && map) map.fitTo(h.path);
}

/** Opens or closes a day. Its header comes to the top of the list, so the next tap is in the same place. */
function toggleDay(n: number, op: boolean) {
  if (op) openOnly(n); else open.delete(n);
  for (const dt of listEl.querySelectorAll<HTMLElement>('.dt[data-day]')) {
    const d = +dt.dataset.day!, on = open.has(d);
    dt.setAttribute('aria-expanded', String(on));
    const db = listEl.querySelector<HTMLElement>(`#db${d}`);
    if (db) db.hidden = !on;
  }
  const secEl = listEl.querySelector<HTMLElement>(`#d${n}`);
  if (secEl) {
    const d = secEl.getBoundingClientRect().top - listEl.getBoundingClientRect().top;
    if (d < 0 || (op && d > listEl.clientHeight / 2)) listEl.scrollTo({ top: listEl.scrollTop + d, behavior: op && !reduced.matches ? 'smooth' : 'auto' });
  }
  // A day off the map leaves the map where it is.
  if (op && n && !hiddenDays.has(n)) map?.setDay(n, true);
  if (op && isPhone() && sheet.pct() < 55) sheet.snap(55);
}

/** `pan` moves the map to the item: rows from the list do, car parks from the list wait for Show on map. */
function select(id: string | null, from: 'list' | 'map', pan = from === 'list') {
  sel = id;
  legSel = null;
  const r = id ? trip.byId.get(id) : undefined;
  if (r?.day) openOnly(+r.day);
  draw();
  if (r?.day && map && map.day() !== +r.day && map.day() !== null) map.setDay(+r.day, false);
  restoreHop();
  // Map or list, the item opens in the same floating card.
  setBig(false);
  showCard();
  if (shown?.t === 'row' || shown?.t === 'leg') closeDrawer();
  if (from === 'map') { if (r) scrollToRow(r.id); } else if (isPhone()) sheet.snap(25);
  map?.select(id, pan);
}

/** Nothing selected: no row or travel line, no pin card, no hop on the map. Other drawers stay open. */
function clearSelection() {
  if (!sel && !legSel && card.hidden) return;
  sel = null; legSel = null;
  setBig(false);
  card.hidden = true;
  if (shown?.t === 'row' || shown?.t === 'leg') closeDrawer();
  draw();
  map?.select(null, false);
  map?.showHop(null, false);
}

/** The card's details view: full screen on phones, grown downwards on desktop. */
let cardBig = false;
function setBig(on: boolean) {
  cardBig = on;
  card.classList.toggle('big', on);
  if (on) mapEl.classList.add('raised');
}

/** Opens or closes the card's details, easing from one size to the other. */
function morphCard(big: boolean) {
  const r = sel ? trip.byId.get(sel) : undefined;
  if (!r || card.hidden || big === cardBig) return;
  const from = card.getBoundingClientRect(), fromRadius = getComputedStyle(card).borderRadius;
  setBig(big);
  showCard();
  card.scrollTop = 0;
  const to = card.getBoundingClientRect(), toRadius = getComputedStyle(card).borderRadius;
  const done = () => { if (!cardBig) mapEl.classList.remove('raised'); };
  if (reduced.matches) { done(); } else {
    // The card is fixed when it fills a phone screen, otherwise placed inside the map.
    const o = getComputedStyle(card).position === 'fixed' ? { left: 0, top: 0 } : mapEl.getBoundingClientRect();
    const box = (b: DOMRect, radius: string) => ({ left: `${b.left - o.left}px`, top: `${b.top - o.top}px`, width: `${b.width}px`, height: `${b.height}px`, borderRadius: radius });
    const a = card.animate([box(from, fromRadius), box(to, toRadius)], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    a.onfinish = a.oncancel = done;
    // The new content fades in while the card grows or shrinks, so nothing jumps.
    for (const c of card.children) (c as HTMLElement).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 90, easing: 'ease-out', fill: 'backwards' });
  }
  card.querySelector<HTMLElement>(big ? '[data-close]' : '[data-expand]')?.focus({ preventScroll: true });
}

function showCard() {
  const r = sel ? trip.byId.get(sel) : undefined;
  if (!r) { card.hidden = true; return; }
  card.hidden = false;
  if (cardBig) { card.innerHTML = rowDetails(trip, r, live, bookings); fillPhotos(card, r, MAPS_KEY); return; }
  const toll = r.kind === 'toll';
  const day = trip.days.find(d => d.n === +r.day);
  const place = trip.places.get(r.place);
  const meta = r.kind === 'fuel' ? 'Fuel station' : [day ? `${day.label} - Day ${day.n}` : '', r.time, place?.name].filter(Boolean).join(' · ');
  const gm = searchUrl(r);
  card.innerHTML = `<button class="x" type="button" aria-label="Close">${icon('x')}</button>
    <div class="meta">${esc(meta)}</div><h3>${icon(r.kind)}<span>${esc(r.title)}</span></h3>
    ${toll || !STATUS[r.status] ? '' : `<span class="st s-${esc(r.status)}">${STATUS[r.status]}</span>`}
    ${r.note || r.price ? `<p>${esc(r.note)}${r.note && r.price ? ' · ' : ''}${esc(r.price)}</p>` : ''}
    <div class="links">${r.kind === 'park'
      ? `<button type="button" data-showmap="${esc(r.id)}">Show on map</button>`
      : gm ? `<a href="${esc(gm)}" target="_blank" rel="noopener">Google Maps</a>` : ''}${wazeBtn(r)}<button class="sec" type="button" data-expand aria-expanded="false">Details</button></div>`;
}

/** Brings a row into the middle of the list without moving the sheet. */
function scrollToRow(id: string) {
  requestAnimationFrame(() => {
    const el = listEl.querySelector<HTMLElement>(`.row[data-id="${CSS.escape(id)}"], [data-park="${CSS.escape(id)}"]`);
    if (!el) return;
    const top = el.getBoundingClientRect().top - listEl.getBoundingClientRect().top;
    // The phone sheet shows only its top part, so there the row goes just under the sticky day header.
    const head = listEl.querySelector<HTMLElement>('.dh')?.offsetHeight ?? 0;
    const want = isPhone() ? head + 8 : Math.max(head + 8, (listEl.clientHeight - el.offsetHeight) / 2);
    listEl.scrollTo({ top: listEl.scrollTop + top - want });
  });
}

/* ---------- events ---------- */

listEl.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  // The whole day header opens and closes the day, except its Map box.
  if (t.closest('.onmap')) return;
  const dh = t.closest<HTMLElement>('.dh');
  if (dh) {
    const dt = dh.querySelector<HTMLElement>('.dt')!;
    toggleDay(+dt.dataset.day!, dt.getAttribute('aria-expanded') !== 'true');
    return;
  }
  const row = t.closest<HTMLElement>('.row');
  if (row) { select(row.dataset.id!, 'list'); return; }
  const pk = t.closest<HTMLElement>('[data-park]');
  if (pk) { select(pk.dataset.park!, 'list', false); return; }
  const go = t.closest<HTMLElement>('[data-go]');
  if (go) { selectLeg(`go:${go.dataset.go}`); return; }
  const leg = t.closest<HTMLElement>('[data-leg]');
  if (leg) { selectLeg(`drive:${leg.dataset.leg}`); return; }
  if (t.closest('[data-bookings]')) openScreen('bookings');
  if (t.closest('[data-checklists]')) openScreen('checks');
  if (t.closest('[data-settings]')) openScreen('settings');
});
listEl.addEventListener('toggle', e => {
  const t = e.target as HTMLElement;
  if (t.id === 'tollinfo') tollOpen = (t as HTMLDetailsElement).open;
}, true);
/** the travel line under the mouse, previewed on the map */
let hovLeg: string | null = null;
listEl.addEventListener('pointerover', e => {
  const t = e.target as HTMLElement;
  // Only a mouse hovers: a tap would leave a ring on the pin.
  if (e.pointerType !== 'mouse') return;
  map?.hover(t.closest<HTMLElement>('.row')?.dataset.id ?? null);
  const l = t.closest<HTMLElement>('[data-go],[data-leg]');
  const k = l ? (l.dataset.go ? `go:${l.dataset.go}` : `drive:${l.dataset.leg}`) : null;
  if (k === hovLeg) return;
  hovLeg = k;
  if (!k) { restoreHop(); return; }
  const h = legPath(k);
  map?.showHop(h?.path ?? null, h?.walk ?? false);
});
listEl.addEventListener('pointerleave', () => {
  map?.hover(null);
  if (hovLeg) { hovLeg = null; restoreHop(); }
});
listEl.addEventListener('change', e => {
  const t = e.target as HTMLInputElement;
  if (!t.dataset.mapday) return;
  const n = +t.dataset.mapday;
  if (t.checked) hiddenDays.delete(n); else hiddenDays.add(n);
  saveHiddenDays(hiddenDays);
  map?.setHidden(hiddenDays);
});

card.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-close]')) { morphCard(false); return; }
  if (t.closest('.x')) { clearSelection(); return; }
  if (t.closest('[data-expand]')) { morphCard(true); return; }
  const ph = t.closest<HTMLElement>('[data-ph]');
  if (ph) { stepPhotos(ph); return; }
  const sm = t.closest<HTMLElement>('[data-showmap]');
  if (sm) { morphCard(false); if (isPhone()) sheet.snap(25); map?.select(sm.dataset.showmap!, true); }
});

drawer.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-close]')) { closeDrawer(); return; }
  const ph = t.closest<HTMLElement>('[data-ph]');
  if (ph) { stepPhotos(ph); return; }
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
    if (showDropped) openOnly(0);
    rebuild();
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (menu?.close()) return;
  if (!drawer.hidden) closeDrawer();
  else if (table.isOpen()) table.close(); else if (cardBig) morphCard(false); else if (!card.hidden) clearSelection();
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
      onFuel: (s, days) => {
        const r = fuelRow(s, days.map(n => trip.days.find(d => d.n === n)?.label ?? '').filter(Boolean));
        fuelRows.set(r.id, r);
        trip.byId.set(r.id, r);
        select(r.id, 'map');
      },
      onPinHover: id => {
        listEl.querySelectorAll('.row.hov').forEach(x => x.classList.remove('hov'));
        if (id) listEl.querySelector(`.row[data-id="${CSS.escape(id)}"]`)?.classList.add('hov');
      },
      bottomInset: inset,
      onDay: n => { whole.hidden = n === null; },
      // The tap that closes the map menu only closes it.
      onMapClick: () => { if (!menu?.justClosed()) clearSelection(); },
      onLocation: s => menu?.setLocation(s),
    });
    const lowSheet = () => { if (isPhone() && sheet.pct() > 25) sheet.snap(25); };
    const opts = loadMapOpts();
    menu = mountMapMenu(mapEl, {
      opts,
      apply: o => map?.setOpts(o),
      centerOnMe: () => { lowSheet(); map?.centerOnMe(); },
      showFound: p => { if (p) lowSheet(); map?.showFound(p); },
      isPhone,
      onOpen: lowSheet,
    });
    map.addTopRight(menu.button);
    map.setOpts(opts);
    msg.hidden = true;
    showNet();
    map.setHidden(hiddenDays);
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
    trip = withFuel(buildTrip(raw, applyEdits(raw.stops, edits).edits));
  } catch (err) {
    listEl.innerHTML = `<p class="pl">Could not load the plan. ${esc((err as Error).message)}</p>`;
    return;
  }
  today = romeToday();
  loadChecks(import.meta.env.BASE_URL).then(c => { checks = c; });
  loadNotes(import.meta.env.BASE_URL).then(n => { notes = n; if (n.length && tollOpen) draw(); });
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
