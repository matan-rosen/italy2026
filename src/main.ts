import './style.css';
import { buildTrip, loadRaw, romeToday, searchUrl, type Trip } from './data';
import { buildItems, esc, renderList, STATUS, type Item } from './list';
import { icon } from './icons';
import { initMap, type TripMap } from './map';
import { initSheet } from './sheet';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const listEl = $('#list'), card = $('#card'), msg = $('#msg');
const sheet = initSheet($('#sheet'), $('#grab'), listEl);

let trip: Trip;
let items: Item[] = [];
let open = new Set<number>();
let sel: string | null = null;
let map: TripMap | null = null;

function draw() {
  listEl.innerHTML = renderList(items, open, sel);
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

function select(id: string | null, from: 'list' | 'map') {
  sel = id;
  const r = id ? trip.byId.get(id) : undefined;
  if (r?.day) open.add(+r.day);
  draw();
  if (from === 'map') showCard(); else card.hidden = true;
  if (from === 'list' && sheet.isPhone()) sheet.snap(25);
  map?.select(id, from === 'list');
}

function showInPlan(id: string) {
  const r = trip.byId.get(id);
  if (!r) return;
  if (r.day) open.add(+r.day);
  draw();
  if (sheet.isPhone()) sheet.snap(55);
  requestAnimationFrame(() => {
    const el = listEl.querySelector<HTMLElement>(`.row[data-id="${CSS.escape(id)}"]`);
    el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el?.focus({ preventScroll: true });
  });
}

listEl.addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('.dt');
  if (t) {
    const n = +t.dataset.day!;
    const op = t.getAttribute('aria-expanded') !== 'true';
    if (op) open.add(n); else open.delete(n);
    t.setAttribute('aria-expanded', String(op));
    $(`#db${n}`).hidden = !op;
    return;
  }
  const b = (e.target as HTMLElement).closest<HTMLElement>('.row');
  if (b) select(b.dataset.id!, 'list');
});
listEl.addEventListener('pointerover', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.row');
  map?.hover(b?.dataset.id ?? null);
});
listEl.addEventListener('pointerleave', () => map?.hover(null));

card.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.closest('.x')) { sel = null; card.hidden = true; draw(); map?.select(null, false); return; }
  const s = t.closest<HTMLElement>('[data-show]');
  if (s) showInPlan(s.dataset.show!);
});

async function start() {
  try {
    trip = buildTrip(await loadRaw(import.meta.env.BASE_URL));
  } catch (err) {
    listEl.innerHTML = `<p class="pl">Could not load the plan. ${esc((err as Error).message)}</p>`;
    return;
  }
  const today = romeToday();
  items = buildItems(trip, today);
  open = new Set(items.flatMap(i => (i.t === 'day' && i.open ? [i.n] : [])));
  draw();
  const todaySection = listEl.querySelector<HTMLElement>(`#d${trip.days.find(d => d.date === today)?.n ?? 0}`);
  if (todaySection) listEl.scrollTop = todaySection.offsetTop - listEl.offsetTop;

  try {
    map = await initMap($('#gmap'), trip, {
      onPin: id => select(id, 'map'),
      onPinHover: id => {
        listEl.querySelectorAll('.row.hov').forEach(x => x.classList.remove('hov'));
        if (id) listEl.querySelector(`.row[data-id="${CSS.escape(id)}"]`)?.classList.add('hov');
      },
      bottomInset: () => sheet.inset(),
    });
    msg.hidden = true;
    const todayN = trip.days.find(d => d.date === today)?.n;
    if (todayN) map.showDay(todayN);
  } catch (err) {
    msg.textContent = (err as Error).message === 'nokey' ? 'The map needs a Google Maps key.' : 'The map could not load. The plan still works.';
    msg.hidden = false;
  }
}

start();
