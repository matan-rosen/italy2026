import { type Row, type StopRow, type Trip, hasCoords, mins, nextId, prevBed } from './data';
import { esc, STATUS } from './list';
import { icon, KINDS } from './icons';
import { compute } from './routes';

/** What the Places API (New) returns for one place, the fields asked for. */
export interface Place {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude: number; longitude: number };
  websiteUri?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  primaryType?: string;
  types?: string[];
}

/** The trip area, so the search prefers places there. */
const AREA = { rectangle: { low: { latitude: 45.2, longitude: 8.4 }, high: { latitude: 47.0, longitude: 12.2 } } };

const api = (key: string, url: string, init: RequestInit = {}, mask?: string) => fetch(url, {
  ...init,
  headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, ...(mask ? { 'X-Goog-FieldMask': mask } : {}) },
  // The key allows only this site's pages: send the full page address, as for the routes.
  referrerPolicy: 'no-referrer-when-downgrade',
});

export async function autocomplete(key: string, input: string, session: string) {
  const res = await api(key, 'https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST', body: JSON.stringify({ input, sessionToken: session, languageCode: 'en', locationBias: AREA }),
  });
  if (!res.ok) throw new Error(`Places ${res.status}`);
  const j = await res.json();
  return ((j.suggestions ?? []) as { placePrediction?: { placeId: string; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }; text?: { text: string } } }[])
    .flatMap(s => s.placePrediction ? [{
      id: s.placePrediction.placeId,
      main: s.placePrediction.structuredFormat?.mainText?.text ?? s.placePrediction.text?.text ?? '',
      sub: s.placePrediction.structuredFormat?.secondaryText?.text ?? '',
    }] : []);
}

export async function getPlace(key: string, id: string, session: string): Promise<Place> {
  const res = await api(key, `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=en&sessionToken=${session}`, {},
    'id,displayName,formattedAddress,shortFormattedAddress,location,websiteUri,regularOpeningHours.weekdayDescriptions,primaryType,types');
  if (!res.ok) throw new Error(`Places ${res.status}`);
  return res.json();
}

/* ---------- from a Google place to a row ---------- */

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Saturday: 9:00 AM – 12:30 PM, 2:00 – 5:00 PM" on a Saturday to "Sat 9:00-12:30, 14:00-17:00". */
export function hoursOn(desc: string[] | undefined, date: string): string {
  if (!desc?.length || !date) return '';
  const dow = new Date(date + 'T12:00:00Z').getUTCDay();
  const line = desc.find(d => d.startsWith(LONG[dow] + ':'));
  if (!line) return '';
  const body = line.slice(line.indexOf(':') + 1).replace(/[   ]/g, ' ').trim();
  if (/closed/i.test(body)) return `${DOW[dow]} closed`;
  if (/24 hours/i.test(body)) return 'Open 24 hours';
  const t24 = (h: number, m: string, ap: string) => `${(h % 12) + (ap === 'PM' ? 12 : 0)}:${m}`;
  const ranges = body.split(/,\s*/).map(r => {
    const [a, b] = r.split(/\s*[–—-]\s*/);
    const re = /(\d{1,2}):(\d{2})\s*(AM|PM)?/i;
    const ma = re.exec(a ?? ''), mb = re.exec(b ?? '');
    if (!ma || !mb) return r;
    const apB = (mb[3] ?? 'AM').toUpperCase();
    let apA = (ma[3] ?? apB).toUpperCase();
    // "11:00 – 2:00 PM": the start is in the morning.
    if (!ma[3] && apA === 'PM' && +ma[1] !== 12 && +ma[1] > +mb[1] % 12) apA = 'AM';
    return `${t24(+ma[1], ma[2], apA)}-${t24(+mb[1], mb[2], apB)}`;
  });
  return `${DOW[dow]} ${ranges.join(', ')}`;
}

const KIND_BY_TYPE: [RegExp, string][] = [
  [/airport/, 'plane'], [/train_station|transit_station/, 'train'], [/parking/, 'park'], [/car_rental|gas_station/, 'car'],
  [/lodging|hotel|bed_and_breakfast|guest_house|hostel|inn|resort/, 'bed'], [/cafe|coffee|bakery|pastry|chocolate|confection|dessert|ice_cream/, 'cafe'],
  [/restaurant|food|bar|pizza|meal/, 'food'], [/museum|art_gallery|gallery/, 'museum'], [/church|place_of_worship|monastery|chapel/, 'church'],
  [/castle|fortress/, 'castle'], [/historical|monument|ruins/, 'ruins'], [/market|christmas/, 'market'], [/spa|thermal|sauna|swimming/, 'spa'],
  [/winery|distiller|wine|liquor/, 'wine'], [/farm|dairy/, 'farm'], [/park|natural_feature|hiking|lake|mountain|scenic|observation/, 'view'],
];
/** A row kind from the place's Google types. */
export function kindFor(p: Pick<Place, 'primaryType' | 'types'>): string {
  for (const t of [p.primaryType ?? '', ...(p.types ?? [])]) {
    const k = KIND_BY_TYPE.find(([re]) => re.test(t));
    if (k) return k[1];
  }
  return 'activity';
}

const dist = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const at = (r: { lat: string; lng: string }) => ({ lat: +r.lat, lng: +r.lng });

/** The day and place of the plan's row nearest to a spot. */
export function nearest(trip: Trip, p: { lat: number; lng: number }, day?: number): { day: number; place: string } {
  let best: Row | null = null, bd = Infinity;
  for (const d of trip.days) {
    if (day && d.n !== day) continue;
    for (const r of d.rows) {
      if (!hasCoords(r) || !r.place) continue;
      const x = dist(p, at(r));
      if (x < bd) { bd = x; best = r; }
    }
  }
  return best ? { day: +best.day, place: best.place } : { day: day ?? trip.days[0]?.n ?? 1, place: '' };
}

/** The row a new stop is reached from: the last main row before its time that day, or last night's bed. */
export function rowBefore(trip: Trip, day: number, time: string): Row | undefined {
  const rows = trip.days.find(d => d.n === day)?.rows ?? [];
  const before = rows.filter(r => hasCoords(r) && r.status !== 'opt' && (!time || !r.time || r.time <= time));
  return before.pop() ?? prevBed(trip, day);
}

const kmText = (k: number) => (k < 1 ? `${Math.round(k * 100) * 10} m` : `${Math.round(k)} km`);

/* ---------- the screen ---------- */

export interface AddStopCtx {
  trip: Trip;
  key: string;
  /** the day the map shows, if any */
  day: number | null;
  onAdd(row: StopRow): void;
}

const head = `<button class="x" type="button" data-close aria-label="Close">${icon('x')}</button><h3>Add stop</h3>`;

export function mountAddStop(el: HTMLElement, ctx: AddStopCtx) {
  if (!ctx.key) { el.innerHTML = head + '<p>Add stop needs the Google Maps key.</p>'; return; }
  if (!navigator.onLine) { el.innerHTML = head + '<p>Add stop needs a connection.</p>'; return; }
  const session = crypto.randomUUID();
  let timer = 0, seq = 0;

  function search(q = '') {
    el.innerHTML = head + '<p class="mute sub">Search Google Maps. The stop stays on this phone until you export stops.csv.</p>'
      + `<input class="q" type="search" placeholder="Place or address" aria-label="Place or address" value="${esc(q)}" autocomplete="off">`
      + '<ul class="res" aria-live="polite"></ul>';
    const input = el.querySelector<HTMLInputElement>('.q')!;
    const ul = el.querySelector<HTMLUListElement>('.res')!;
    input.focus();
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const v = input.value.trim();
      if (v.length < 2) { ul.innerHTML = ''; return; }
      timer = window.setTimeout(async () => {
        const my = ++seq;
        try {
          const list = await autocomplete(ctx.key, v, session);
          if (my !== seq) return;
          ul.innerHTML = list.length
            ? list.map(s => `<li><button type="button" data-pid="${esc(s.id)}"><b>${esc(s.main)}</b><small>${esc(s.sub)}</small></button></li>`).join('')
            : '<li class="mute">Nothing found.</li>';
        } catch {
          if (my === seq) ul.innerHTML = '<li class="mute">The search did not answer. Try again.</li>';
        }
      }, 300);
    });
    ul.addEventListener('click', async e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pid]');
      if (!b) return;
      b.setAttribute('aria-busy', 'true');
      try { form(await getPlace(ctx.key, b.dataset.pid!, session), input.value); } catch {
        ul.insertAdjacentHTML('afterbegin', '<li class="mute">Could not open that place. Try again.</li>');
      }
    });
  }

  function form(p: Place, q: string) {
    const loc = p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null;
    if (!loc) { search(q); return; }
    const near = nearest(ctx.trip, loc, ctx.day ?? undefined);
    const firstDay = ctx.day ? near.day : nearest(ctx.trip, loc).day;
    const sel = (name: string, list: [string, string][], cur: string) =>
      `<select name="${name}">${list.map(([k, l]) => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const places = [...ctx.trip.places.values()].map(x => [x.id, x.name] as [string, string]);
    el.innerHTML = head
      + `<p class="mute sub">${esc(p.formattedAddress ?? '')}</p><form class="as">`
      + `<label>Title<input name="title" value="${esc(p.displayName?.text ?? '')}" required></label>`
      + `<div class="two"><label>Day${sel('day', ctx.trip.days.map(d => [String(d.n), `${d.label} - Day ${d.n}`]), String(firstDay))}</label>`
      + '<label>Time<input name="time" type="time"></label></div>'
      + `<div class="two"><label>Kind${sel('kind', KINDS.map(k => [k, k]), kindFor(p))}</label>`
      + `<label>Status${sel('status', Object.entries(STATUS).filter(([k]) => k !== 'skip'), 'list')}</label></div>`
      + `<label>Place${sel('place', places, nearest(ctx.trip, loc, firstDay).place)}</label>`
      + '<label>Note<input name="note" placeholder="Short, shows under the title"></label>'
      + '<p class="msg2 mute" aria-live="polite"></p>'
      + '<div class="links"><button type="submit">Add to the plan</button><button class="sec" type="button" data-back>Back to search</button></div></form>';
    const f = el.querySelector<HTMLFormElement>('form')!;
    // form.title is the form's own title attribute, so reach the field by name.
    const titleIn = f.elements.namedItem('title') as HTMLInputElement;
    let placeTouched = false;
    f.place.addEventListener('change', () => { placeTouched = true; });
    f.day.addEventListener('change', () => { if (!placeTouched) f.place.value = nearest(ctx.trip, loc, +f.day.value).place; });
    f.querySelector('[data-back]')!.addEventListener('click', () => search(q));
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = f.querySelector<HTMLButtonElement>('[type=submit]')!;
      btn.disabled = true;
      const msg = f.querySelector('.msg2')!;
      msg.textContent = 'Working out the way there.';
      const day = +f.day.value, time = f.time.value;
      const date = ctx.trip.days.find(d => d.n === day)?.date ?? '';
      const row: StopRow = {
        id: nextId(ctx.trip.all), place: f.place.value, track: 'both', day: String(day), date, time,
        kind: f.kind.value, title: titleIn.value.trim(), note: f.note.value.trim(), more: '', status: f.status.value,
        go_mode: '', go_dist: '', go_time: '', go_note: '',
        lat: String(loc.lat), lng: String(loc.lng),
        query: [p.displayName?.text, p.shortFormattedAddress?.split(', ').pop()].filter(Boolean).join(', '),
        url: p.websiteUri ?? '', hours: hoursOn(p.regularOpeningHours?.weekdayDescriptions, date), price: '', source: 'app', booking: '',
      };
      const from = rowBefore(ctx.trip, day, time);
      if (from) {
        const walk = dist(at(from), loc) < 1;
        try {
          const r = await compute({ from, to: { lat: row.lat, lng: row.lng } as Row, walk }, ctx.key);
          Object.assign(row, { go_mode: walk ? 'walk' : 'car', go_time: mins(r.min), go_dist: kmText(r.km) });
        } catch { row.go_mode = walk ? 'walk' : 'car'; }
      }
      ctx.onAdd(row);
    });
    titleIn.focus();
  }

  search();
}
