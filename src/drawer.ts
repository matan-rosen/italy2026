import { type Booking, type Leg, type Row, type Trip, dirUrl, hasCoords, mins, searchUrl, wazeUrl } from './data';
import { esc, STATUS, type Live } from './list';
import { icon, WAZE } from './icons';
import type { RouteResult } from './routes';

const btn = (href: string, label: string, sec = false) =>
  href ? `<a class="${sec ? 'sec' : ''}" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>` : '';

/** A small round Waze button, shown on phones only. */
export const wazeBtn = (r: { lat: string; lng: string }) => {
  const u = wazeUrl(r);
  return u ? `<a class="wz" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Open in Waze" title="Open in Waze">${WAZE}</a>` : '';
};

const dl = (rows: [string, string][]) => {
  const r = rows.filter(([, v]) => v);
  return r.length ? `<dl>${r.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>` : '';
};

/** The close button, the day and time, then the title with its kind icon in front. */
const head = (meta: string, title: string, kind = '') =>
  `<button class="x" type="button" data-close aria-label="Close">${icon('x')}</button><div class="meta">${esc(meta)}</div>`
  + `<h3>${kind ? icon(kind) : ''}<span>${esc(title)}</span></h3>`;

const km = (k: number) => (k < 1 ? `${Math.round(k * 1000)} m` : `${Math.round(k)} km`);

/** A toll booth: where it is, the motorway, the price and the note. The time is only roughly when you pass. */
function tollDetails(r: Row, meta: string): string {
  return head(meta + (r.time ? ` · about ${r.time}` : ''), r.title, 'toll')
    + dl([['Motorway', esc(r.note)], ['Price', r.price ? esc(r.price) : 'No price yet']])
    + (r.more ? `<p>${esc(r.more)}</p>` : '')
    + `<div class="links">${btn(searchUrl(r), 'Open in Google Maps')}${wazeBtn(r)}`
    + `<button class="sec" type="button" data-showmap="${esc(r.id)}">Show on map</button></div>`;
}

/** Details for one row of the plan. */
export function rowDetails(trip: Trip, r: Row, live: Live, bookings: Map<string, Booking>): string {
  const day = trip.days.find(d => d.n === +r.day);
  const place = trip.places.get(r.place);
  if (r.kind === 'toll') return tollDetails(r, day ? `${day.label} - Day ${day.n}` : 'Not on a day yet');
  const meta = r.kind === 'fuel' ? 'Fuel station' : [day ? `${day.label} - Day ${day.n}` : '', r.time, place?.name].filter(Boolean).join(' · ');
  const lv = r.go_mode === 'cable' ? undefined : live.get(r.id);
  const how = r.go_mode === 'walk' ? 'on foot' : r.go_mode === 'metro' ? 'by metro' : r.go_mode === 'cable' ? 'by cable car' : r.go_mode ? 'by car' : '';
  const times = lv ? `${mins(lv.min)} · ${km(lv.km)}` : [r.go_time, r.go_dist].filter(Boolean).join(' · ');
  const go = [times && `${times}${how ? ' ' + how : ''}`, r.go_note].filter(Boolean).join(', ');
  const b = r.booking ? bookings.get(r.booking) : undefined;
  let booking = '';
  if (b) {
    booking = `<div class="bk"><b>${esc(b.label)}</b>${b.details ? `<p>${esc(b.details)}</p>` : ''}</div>`;
  } else if (r.booking) {
    booking = '<p class="mute">Booking details show here once the bookings file is loaded on this phone.</p>';
  }
  return head(meta, r.title, r.kind)
    + (STATUS[r.status] ? `<span class="st s-${esc(r.status)}">${STATUS[r.status]}</span>` : '')
    // Photos from Google Maps, filled in once the details are on screen.
    + (hasCoords(r) ? `<div class="ph wait" data-photos="${esc(r.id)}"></div>` : '')
    + (r.note ? `<p>${esc(r.note)}</p>` : '')
    + (r.more ? `<p>${esc(r.more)}</p>` : '')
    + dl([['Getting there', esc(go)], ['Hours', esc(r.hours)], ['Price', esc(r.price)],
      ['Website', r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(new URL(r.url).hostname.replace(/^www\./, ''))}</a>` : '']])
    + booking
    + `<div class="links">${btn(searchUrl(r), 'Open in Google Maps')}${wazeBtn(r)}`
    + `<button class="sec" type="button" data-showmap="${esc(r.id)}">Show on map</button>`
    + (b?.doc ? btn(b.doc, 'Confirmation', true) : '')
    + (b?.email ? btn(b.email, 'Email', true) : '')
    + '</div>';
}

/** Details for a drive between two places. */
export function legDetails(trip: Trip, leg: Leg, from: Row, to: Row, res: RouteResult | undefined): string {
  const a = trip.places.get(leg.from)?.name ?? leg.from, b = trip.places.get(leg.to)?.name ?? leg.to;
  const day = trip.days.find(d => d.n === +leg.dep_day);
  const meta = [day ? `${day.label} - Day ${day.n}` : '', leg.dep_time && `leave ${leg.dep_time}`].filter(Boolean).join(' · ');
  const csv = `${mins(+leg.min_est)} · ${leg.km_est} km`;
  return head(meta, `${a} to ${b}`)
    + dl([
      ['Google now', res ? `${mins(res.min)} · ${km(res.km)}${Math.round(res.min) !== Math.round(res.staticMin) ? ` (${mins(res.staticMin)} without traffic)` : ''}` : ''],
      ['No traffic', esc(csv) + ' <span class="mute">(checked 5 Dec)</span>'],
    ])
    + (leg.note ? `<p>${esc(leg.note)}</p>` : '')
    + `<div class="links">${btn(dirUrl(from, to), 'Directions')}${wazeBtn(to)}<button class="sec" type="button" data-showleg>Show on map</button></div>`;
}

/** Everything confirmed, from bookings.csv on this phone. */
export function bookingsDetails(bookings: Map<string, Booking>): string {
  const list = [...bookings.values()];
  const body = list.length
    ? `<ul class="bks">${list.map(b => `<li><b>${esc(b.label)}</b>${b.details ? `<p>${esc(b.details)}</p>` : ''}<div class="links">${btn(b.doc, 'Confirmation', true)}${btn(b.email, 'Email', true)}</div></li>`).join('')}</ul>`
      + '<div class="links"><button class="sec" type="button" data-loadbk>Load a new file</button><button class="sec" type="button" data-clearbk>Remove from this phone</button></div>'
    : '<p>Load bookings.csv on this phone to see them. It stays on this phone only.</p><div class="links"><button type="button" data-loadbk>Load file</button></div>';
  return `<button class="x" type="button" data-close aria-label="Close">${icon('x')}</button><h3>Bookings</h3>`
    + '<p class="mute sub">From bookings.csv on this phone.</p>' + body;
}
