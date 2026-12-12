import {
  type Trip, type Row, type Place, type Leg, type Option, type Note,
  euros, findLeg, isToll, money, hasCoords, hotelOptions, mins, notByCar, parseMins, romeToday,
} from './data';
import { icon } from './icons';

export const STATUS: Record<string, string> = {
  booked: 'Booked', list: 'Your list', sugg: 'Suggested', opt: 'Optional', skip: 'Dropped',
};

export type Item =
  | { t: 'day'; n: number; label: string; date: string; today: boolean; open: boolean; km: number; min: number; toll: number }
  | { t: 'place'; day: number; place: Place; summary: string; park?: Row }
  | { t: 'drive'; day: number; leg: Leg; from: Row; to: Row; text: string }
  | { t: 'go'; day: number; row: Row; walk: boolean; metro: boolean; cable: boolean; text: string }
  /** a toll booth on the drive just above it */
  | { t: 'toll'; day: number; row: Row }
  | { t: 'row'; day: number; row: Row; opts: Option[] }
  /** rows dropped from the plan, at the end of the list when Settings asks for them */
  | { t: 'dropped'; rows: Row[] };

/** Live times from the Routes API, keyed by row id (go lines) or "from>to" (drive lines). */
export type Live = Map<string, { min: number; km: number }>;

/** "14 km" or "400 m" to km. */
const goKm = (s: string) => {
  const m = /([\d.,]+)\s*(km|m)\b/.exec(s);
  if (!m) return 0;
  const v = parseFloat(m[1].replace(',', '.'));
  return m[2] === 'km' ? v : v / 1000;
};

const km = (k: number) => (k < 1 ? `${Math.round(k * 1000)} m` : `${Math.round(k)} km`);

/** The whole list as a flat sequence, following the reference page. */
export function buildItems(trip: Trip, today = romeToday(), live: Live = new Map(), showDropped = false): Item[] {
  const todayN = trip.days.find(d => d.date === today)?.n ?? 0;
  const items: Item[] = [];
  let prevPlace: string | null = null;
  // Drives start from the last main row of the place we leave. Optional rows are side trips,
  // so they are a start only when the whole place is optional (Lana).
  let prevRow: Row | null = null;
  let prevAny: Row | null = null;
  for (const d of trip.days) {
    const day: Extract<Item, { t: 'day' }> = {
      t: 'day', n: d.n, label: d.label, date: d.date, today: d.n === todayN,
      open: todayN ? d.n === todayN : false, km: 0, min: 0, toll: 0,
    };
    items.push(day);
    let cur: string | null = null;
    let afterLeg = false;
    const seen = new Set<string>();
    // Toll rows wait for the next stop and show under the drive that reaches it.
    // They are not stops: the route, the places and the go lines skip them.
    let tolls: Row[] = [];
    const flush = () => {
      for (const t of tolls) { items.push({ t: 'toll', day: d.n, row: t }); day.toll += euros(t.price); }
      tolls = [];
    };
    for (const r of d.rows) {
      if (isToll(r)) { tolls.push(r); continue; }
      if (r.place !== cur) {
        if (prevPlace && r.place !== prevPlace) {
          const leg = findLeg(trip, prevPlace, r.place);
          const from = prevRow?.place === prevPlace ? prevRow : prevAny;
          if (leg && from) {
            const lv = live.get(`${prevPlace}>${r.place}`);
            const text = lv
              ? `${mins(lv.min)} · ${km(lv.km)}`
              : `${mins(+leg.min_est)} · ${leg.km_est} km`;
            items.push({ t: 'drive', day: d.n, leg, from, to: r, text });
            day.km += lv ? lv.km : +leg.km_est;
            day.min += lv ? lv.min : +leg.min_est;
            afterLeg = true;
            flush();
          }
        }
        const place = trip.places.get(r.place);
        if (place) {
          // A place visited twice in a day (out and back) shows its summary the first time only.
          const s = seen.has(r.place) ? undefined : trip.sums.find(x => x.place === r.place && +x.day === d.n);
          items.push({ t: 'place', day: d.n, place, summary: s?.summary ?? '', park: trip.parks.get(place.id) });
          seen.add(r.place);
        }
        cur = r.place;
      }
      const cable = r.go_mode === 'cable';
      const lv = cable ? undefined : live.get(r.id);
      const hop = lv ? `${mins(lv.min)} · ${km(lv.km)}` : [r.go_time, r.go_dist].filter(Boolean).join(' · ');
      if (hop && !afterLeg) {
        items.push({ t: 'go', day: d.n, row: r, walk: r.go_mode === 'walk', metro: r.go_mode === 'metro', cable, text: hop });
        // The day's driving: drive lines and car go lines of the main plan, not walks, the metro, cable cars or optional side trips.
        if (!notByCar(r.go_mode) && r.status !== 'opt') {
          day.km += lv ? lv.km : goKm(r.go_dist);
          day.min += lv ? lv.min : parseMins(r.go_time);
        }
      }
      flush();
      items.push({ t: 'row', day: d.n, row: r, opts: hotelOptions(trip, r) });
      afterLeg = false;
      prevPlace = r.place;
      if (hasCoords(r)) prevAny = r;
      if (hasCoords(r) && r.status !== 'opt') prevRow = r;
    }
    flush();
  }
  const dropped = trip.all.filter(r => r.status === 'skip');
  if (showDropped && dropped.length) items.push({ t: 'dropped', rows: dropped });
  return items;
}

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** "Paid" or "Booked", shown small under the time, and the price without the word paid. */
/** Not booked yet, and a night or a row whose text says to book it. */
export function toBook(r: Pick<Row, 'status' | 'kind' | 'note' | 'more' | 'hours'>): boolean {
  if (r.status === 'booked' || r.status === 'skip') return false;
  return r.kind === 'bed' || /\bbook/i.test(`${r.note} ${r.more} ${r.hours}`);
}

export function paidState(r: Pick<Row, 'status' | 'price' | 'kind' | 'note' | 'more' | 'hours'>): { mark: string; price: string; due: boolean } {
  const paid = /\bpaid\b/i.test(r.price);
  const price = paid ? r.price.replace(/(^|,\s*)paid\.?\s*$/i, '').replace(/^paid\b[,.\s]*/i, '').trim() : r.price;
  const due = !paid && toBook(r);
  return { mark: paid ? 'Paid' : r.status === 'booked' ? 'Booked' : due ? 'To book' : '', price, due };
}

/** "Area. About €145, 9.0 from 472 reviews, breakfast. Notes", leaving out what the row does not have. */
export function optText(o: Option): string {
  const facts = [o.price_total && `About €${o.price_total}`, o.rating && `${o.rating} from ${o.reviews} reviews`,
    o.breakfast === 'yes' && 'breakfast', o.free_cancellation === 'yes' && 'free cancellation'].filter(Boolean).join(', ');
  return [o.area, facts, o.notes].filter(Boolean).join('. ');
}

function rowHtml(r: Row, opts: Option[], sel: string | null): string {
  const { mark, price, due } = paidState(r);
  const small = r.note || price
    ? `<small>${esc(r.note)}${r.note && price ? ' · ' : ''}${price ? `<span class="pr">${esc(price)}</span>` : ''}</small>`
    : '';
  // Booked rows say so under the time, so the chip after the title is only for the other statuses.
  const chip = r.status === 'booked' ? '' : `<span class="tag s-${esc(r.status)}">${STATUS[r.status] ?? ''}</span>`;
  let h = `<button class="row${r.id === sel ? ' on' : ''}" data-id="${esc(r.id)}" type="button">`
    + `<span class="t">${esc(r.time)}${mark ? `<small class="pd${due ? ' due' : ''}">${mark}</small>` : ''}</span>${icon(r.kind)}`
    + `<span><b>${esc(r.title)}${chip}${r.edited ? '<span class="tag ed">Edited here</span>' : ''}</b>${small}</span></button>`;
  if (opts.length) {
    h += `<details class="opts"><summary>${opts.length} other hotel${opts.length > 1 ? 's' : ''} for this night</summary><ul>`
      + opts.map(o => `<li><a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.name)}</a> <span>${esc(optText(o))}</span></li>`).join('')
      + '</ul></details>';
  }
  return h;
}

/** A toll booth: name, motorway and price, then the note. Compact, under the drive it belongs to. */
function tollHtml(r: Row, sel: string | null): string {
  const price = r.price ? `<span class="pr">${esc(r.price)}</span>` : 'no price yet';
  return `<button class="row toll${r.id === sel ? ' on' : ''}" data-id="${esc(r.id)}" type="button"><span class="t"></span>${icon('toll')}`
    + `<span><b>${esc(r.title)}${r.edited ? '<span class="tag ed">Edited here</span>' : ''}</b><small>${esc(r.note)}${r.note ? ' · ' : ''}${price}</small>`
    + `${r.more ? `<small>${esc(r.more)}</small>` : ''}</span></button>`;
}

const NOTE_TOPICS: [string, string][] = [['tolls', 'At the booths'], ['a36', 'A36 Pedemontana, no booths']];

/**
 * The toll row at the bottom of the list: the trip total, each day's subtotal, tolls not on a day yet,
 * and the notes from notes.csv. Empty when the plan has no tolls.
 */
export function tollInfoHtml(trip: Trip, notes: Note[], open = false): string {
  const tolls = trip.all.filter(r => isToll(r) && r.status !== 'skip');
  if (!tolls.length) return '';
  const total = tolls.reduce((s, r) => s + euros(r.price), 0);
  const line = (label: string, value: string) => `<li><span>${label}</span><span class="pr">${value}</span></li>`;
  const days = trip.days.map(d => ({ d, rows: d.rows.filter(isToll) })).filter(x => x.rows.length).map(({ d, rows }) => {
    const sum = rows.reduce((s, r) => s + euros(r.price), 0);
    const todo = rows.filter(r => !euros(r.price)).map(r => r.note || r.title);
    return line(`${esc(d.label)} - Day ${d.n}${todo.length ? ` <span class="mute">(${esc(todo.join(', '))} price to check)</span>` : ''}`, sum ? money(sum) : '');
  });
  const loose = tolls.filter(r => !trip.days.some(d => d.rows.includes(r)))
    .map(r => line(`${esc(r.title)}${r.note ? `, ${esc(r.note)}` : ''} <span class="mute">(not on a day yet)</span>`, esc(r.price)));
  const groups = NOTE_TOPICS.map(([topic, head]) => {
    const ns = notes.filter(n => n.topic === topic);
    return ns.length ? `<h4>${head}</h4><ul class="tn">${ns.map(n => `<li>${esc(n.text)}</li>`).join('')}</ul>` : '';
  }).join('');
  return `<details class="tollinfo" id="tollinfo"${open ? ' open' : ''}><summary>${icon('toll')}<span><b>Motorway tolls</b> ${money(total)} for the trip</span>${icon('chev')}</summary>`
    + `<ul class="tsum">${days.join('')}${loose.join('')}</ul>${groups}</details>`;
}

/** The place's car park. A tap opens its card, like a row: Google Maps and Waze only from there. */
function parkHtml(p: Place, park: Row | undefined, sel: string | null): string {
  // A car park that is a row of the plan already shows as that row.
  if (!park || !park.id.startsWith('p-')) return '';
  const on = sel === park.id;
  return `<button class="leg park${on ? ' on' : ''}" type="button" aria-pressed="${on}" data-park="${esc(park.id)}"><span></span>${icon('park')}<span>${esc(p.park_name)}${p.park_note ? ' · ' + esc(p.park_note) : ''}</span></button>`;
}

/**
 * The list as HTML. `hidden` holds the days taken off the map, `leg` the travel line shown on it:
 * "go:<row id>" or "drive:<from>><to>".
 */
export function renderList(items: Item[], open: Set<number>, sel: string | null, hidden: Set<number> = new Set(), leg: string | null = null): string {
  let html = '';
  let inDay = false;
  for (const it of items) {
    switch (it.t) {
      case 'day': {
        if (inDay) html += '</div></section>';
        inDay = true;
        const op = open.has(it.n);
        html += `<section id="d${it.n}" class="day"><header class="dh"><button class="dt" type="button" aria-expanded="${op}" aria-controls="db${it.n}" data-day="${it.n}">${icon('chev')}<span><h2>${esc(it.label)} - Day ${it.n}</h2>${it.today || it.km || it.toll ? `<p>${it.today ? '<span class="today">Today</span> ' : ''}${it.km >= 1 ? `<span class="dk">${icon('car')}${Math.round(it.km)} km · ${mins(it.min)} driving</span>` : ''}${it.toll ? ` <span class="dk">${icon('toll')}${money(it.toll)} tolls</span>` : ''}</p>` : ''}</span></button>`
          + `<label class="onmap"><input type="checkbox" data-mapday="${it.n}" aria-label="Day ${it.n} on the map"${hidden.has(it.n) ? '' : ' checked'}>Map</label>`
          + `</header><div class="db" id="db${it.n}"${op ? '' : ' hidden'}>`;
        break;
      }
      case 'place':
        html += `<div class="pl"><h3>${esc(it.place.name)}</h3>${it.summary ? `<p>${esc(it.summary)}</p>` : ''}</div>${parkHtml(it.place, it.park, sel)}`;
        break;
      case 'drive':
        html += `<button class="leg drive${leg === `drive:${it.leg.from}>${it.leg.to}` ? ' on' : ''}" type="button" aria-pressed="${leg === `drive:${it.leg.from}>${it.leg.to}`}" data-leg="${esc(it.leg.from)}>${esc(it.leg.to)}"><span></span>${icon('car')}<span>${esc(it.text)}</span></button>`;
        break;
      case 'go':
        html += `<button class="leg${leg === `go:${it.row.id}` ? ' on' : ''}" type="button" aria-pressed="${leg === `go:${it.row.id}`}" data-go="${esc(it.row.id)}"><span></span>${icon(it.walk ? 'walk' : it.metro ? 'metro' : it.cable ? 'cable' : 'car')}<span>${esc(it.text)}</span></button>`;
        break;
      case 'row':
        html += rowHtml(it.row, it.opts, sel);
        break;
      case 'toll':
        html += tollHtml(it.row, sel);
        break;
      case 'dropped': {
        if (inDay) html += '</div></section>';
        inDay = false;
        // Section 0: dropped rows have no day.
        const op = open.has(0);
        html += `<section id="d0" class="day dropped"><header class="dh"><button class="dt" type="button" aria-expanded="${op}" aria-controls="db0" data-day="0">${icon('chev')}<span><h2>Dropped</h2><p>Not in the plan.</p></span></button></header>`
          + `<div class="db" id="db0"${op ? '' : ' hidden'}>${it.rows.map(r => rowHtml(r, [], sel)).join('')}</div></section>`;
        break;
      }
    }
  }
  if (inDay) html += '</div></section>';
  return html;
}
