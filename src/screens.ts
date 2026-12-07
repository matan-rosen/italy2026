import type { Check } from './data';
import { esc } from './list';
import { icon } from './icons';

const head = (title: string, sub: string) =>
  `<button class="x" type="button" data-close aria-label="Close">${icon('x')}</button><h3>${esc(title)}</h3><p class="mute sub">${esc(sub)}</p>`;

/** Lists in the order of checklists.csv. */
export function groupChecks(checks: Check[]): Map<string, Check[]> {
  const lists = new Map<string, Check[]>();
  for (const c of checks) {
    if (!lists.has(c.list)) lists.set(c.list, []);
    lists.get(c.list)!.push(c);
  }
  return lists;
}

export const tickCount = (items: Check[], ticks: Set<string>) =>
  `${items.filter(c => ticks.has(c.id)).length} of ${items.length}`;

/** The checklists, ticks kept on this phone. The first list with something left is open. */
export function checklistsHtml(checks: Check[], ticks: Set<string>, openList?: string): string {
  const lists = groupChecks(checks);
  if (!lists.size) return head('Checklists', 'The checklists could not load.');
  const first = openList ?? [...lists].find(([, items]) => items.some(c => !ticks.has(c.id)))?.[0];
  let i = 0;
  const body = [...lists].map(([name, items]) => {
    const id = `cl${i++}`;
    return `<details class="cl" data-list="${esc(name)}"${name === first ? ' open' : ''}>`
      + `<summary><span>${esc(name)}</span><span class="cnt" id="${id}">${tickCount(items, ticks)}</span></summary><ul>`
      + items.map(c => `<li><label><input type="checkbox" data-check="${esc(c.id)}"${ticks.has(c.id) ? ' checked' : ''}>`
        + `<span><b>${esc(c.item)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</span></label></li>`).join('')
      + `</ul><button class="clr" type="button" data-clearlist="${esc(name)}">Clear ticks</button></details>`;
  }).join('');
  return head('Checklists', 'Ticks stay on this phone.') + body;
}

export interface SettingsInfo {
  source: string;
  sent: Date | null;
  rows: number;
  days: number;
  dropped: number;
  hasKey: boolean;
  online: boolean;
  routes: { done: boolean; ok: number; total: number };
  bookings: number;
  showDropped: boolean;
  checks: number;
  edits: { changed: number; added: number };
}

const when = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .format(d);

/** "Loaded 7 Dec, 21:04" for a fresh download, "Offline copy from ..." for the saved one. */
export function loadedText(sent: Date | null, now = new Date(), online = true): string {
  if (!sent) return online ? 'Loaded, time unknown' : 'Offline copy';
  return online && Math.abs(+now - +sent) < 5 * 60000 ? `Loaded ${when(sent)}` : `Offline copy from ${when(sent)}`;
}

function routesText(i: SettingsInfo): string {
  if (!i.hasKey) return 'No Google Maps key in this build. The map and road times are off.';
  const { done, ok, total } = i.routes;
  if (!done && !ok) return i.online ? 'Key set. Road routes are loading.' : 'Key set. Offline, so road routes wait for a connection.';
  const n = `Key set. ${ok} of ${total} road routes loaded`;
  return ok < total ? `${n}. The rest show as straight lines with the planned times.` : `${n}.`;
}

function editsText(e: SettingsInfo['edits']): string {
  if (!e.changed && !e.added) return '<p>None. Change rows in the Table or add a stop.</p>';
  const parts = [e.changed && `${e.changed} row${e.changed > 1 ? 's' : ''} changed`, e.added && `${e.added} added`].filter(Boolean).join(', ');
  return `<p>${parts}. They show only on this phone until you export stops.csv and commit it to data/ on GitHub.</p>`;
}

const section = (title: string, body: string) => `<section class="set"><h4>${esc(title)}</h4>${body}</section>`;

export function settingsHtml(i: SettingsInfo): string {
  return head('Settings', 'Everything here stays on this phone.')
    + section('Plan', `<p>${esc(loadedText(i.sent, new Date(), i.online))}. ${i.rows} rows over ${i.days} days.</p><p class="mute">From ${esc(i.source)}</p>`)
    + section('Google Maps', `<p>${esc(routesText(i))}</p>`)
    + section('Bookings', i.bookings
      ? `<p>${i.bookings} bookings on this phone.</p><div class="links"><button class="sec" type="button" data-loadbk>Load a new file</button><button class="sec" type="button" data-clearbk>Remove from this phone</button></div>`
      : '<p>Not loaded on this phone.</p><div class="links"><button type="button" data-loadbk>Load bookings.csv</button></div>')
    + section('List', `<label class="sw"><input type="checkbox" role="switch" data-dropped${i.showDropped ? ' checked' : ''}><span>Show dropped rows (${i.dropped})</span></label>`)
    + section('Edits on this phone', editsText(i.edits)
      + '<div class="links"><button type="button" data-table>Table</button><button type="button" data-addstop>Add stop</button>'
      + (i.edits.changed + i.edits.added ? '<button class="sec" type="button" data-exportstops>Export stops.csv</button><button class="sec" type="button" data-discard>Discard edits</button>' : '')
      + '</div>')
    + section('Google My Maps', '<p>A file for the "Italy Christmas 2026" My Map, with the bookings on this phone. In My Maps: the spots layer menu, Reimport and merge, Reimport, Replace all items.</p>'
      + '<div class="links"><button class="sec" type="button" data-exportmm>Export for My Maps</button></div>')
    + section('Checklists', `<p>${i.checks} ticks on this phone.</p><div class="links"><button class="sec" type="button" data-checklists>Open checklists</button></div>`);
}
