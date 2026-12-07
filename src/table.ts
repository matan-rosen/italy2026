import { STOP_COLS, type StopCol, type Trip } from './data';
import { esc, STATUS } from './list';
import { icon, KINDS } from './icons';

export interface TableHandlers {
  onEdit(id: string, col: StopCol, value: string): void;
  onExport(): void;
  onClose(): void;
}

/** Columns that never change here: ids stay stable, and places come from a search. */
const READ_ONLY = new Set<StopCol>(['id', 'lat', 'lng']);
const WIDE = new Set<StopCol>(['title', 'note', 'more', 'go_note', 'query', 'url', 'hours']);
const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;

const opt = (v: string, label: string, cur: string) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;

export function mountTable(el: HTMLElement, h: TableHandlers) {
  let trip: Trip;
  const f = { day: '', place: '', kind: '', status: '' };

  const choices = (col: StopCol): [string, string][] | null => {
    if (col === 'day') return [['', ''], ...trip.days.map(d => [String(d.n), `${d.n} · ${d.label}`] as [string, string])];
    if (col === 'place') return [['', ''], ...[...trip.places.values()].map(p => [p.id, p.name] as [string, string])];
    if (col === 'kind') return KINDS.map(k => [k, k]);
    if (col === 'status') return Object.entries(STATUS);
    return null;
  };

  function cell(col: StopCol, v: string) {
    if (READ_ONLY.has(col)) return col === 'id' ? `<th scope="row">${esc(v)}</th>` : `<td class="ro" data-col="${col}">${esc(v)}</td>`;
    const ch = choices(col);
    if (ch) {
      const list = ch.some(([k]) => k === v) ? ch : [...ch, [v, v] as [string, string]];
      return `<td><select data-col="${col}" aria-label="${col}">${list.map(([k, l]) => opt(k, l, v)).join('')}</select></td>`;
    }
    return `<td${WIDE.has(col) ? ' class="w"' : ''} contenteditable="plaintext-only" spellcheck="false" data-col="${col}" data-v="${esc(v)}">${esc(v)}</td>`;
  }

  function filterSel(key: keyof typeof f, label: string, list: [string, string][]) {
    return `<label><span class="vh">${label}</span><select data-f="${key}">${opt('', label, f[key])}${list.map(([k, l]) => opt(k, l, f[key])).join('')}</select></label>`;
  }

  function applyFilter() {
    let n = 0;
    el.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach(tr => {
      const show = (Object.keys(f) as (keyof typeof f)[]).every(k => !f[k] || tr.dataset[k] === f[k]);
      tr.hidden = !show;
      if (show) n++;
    });
    el.querySelector('#tcount')!.textContent = `${n} row${n === 1 ? '' : 's'}`;
  }

  function render(t: Trip) {
    trip = t;
    const used = (k: 'place' | 'kind') => [...new Set(trip.all.map(r => r[k]).filter(Boolean))];
    el.innerHTML = `<div class="tbar"><h2>Table</h2><span id="tcount" class="mute"></span>
      <div class="tf">${filterSel('day', 'All days', trip.days.map(d => [String(d.n), `Day ${d.n}`]))}
      ${filterSel('place', 'All places', used('place').map(p => [p, trip.places.get(p)?.name ?? p]))}
      ${filterSel('kind', 'All kinds', used('kind').map(k => [k, k]))}
      ${filterSel('status', 'All statuses', Object.entries(STATUS))}</div>
      <button type="button" class="tb" data-texport>Export stops.csv</button>
      <button class="x" type="button" data-tclose aria-label="Close">${icon('x')}</button></div>
      <p class="thint mute">Tap a cell to change it. Changes stay on this phone until you export stops.csv. Id, lat and lng do not change here.</p>
      <div class="twrap"><table><thead><tr>${STOP_COLS.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>`
      + trip.all.map(r => `<tr data-id="${esc(r.id)}" data-day="${esc(r.day)}" data-place="${esc(r.place)}" data-kind="${esc(r.kind)}" data-status="${esc(r.status)}"${r.edited ? ' class="ed"' : ''}>`
        // The sticky first column shows the title too, so a row is clear while scrolling sideways.
        + `<th scope="row">${esc(r.id)}<small>${esc(r.title)}</small></th>`
        + STOP_COLS.slice(1).map(c => cell(c, String(r[c] ?? ''))).join('') + '</tr>').join('')
      + '</tbody></table></div>';
    applyFilter();
  }

  function commit(tr: HTMLElement, col: StopCol, value: string) {
    const id = tr.dataset.id!;
    h.onEdit(id, col, value);
    tr.classList.add('ed');
    if (col === 'day') {
      // The date follows the day.
      const date = trip.days.find(d => String(d.n) === value)?.date ?? '';
      h.onEdit(id, 'date', date);
      const td = tr.querySelector<HTMLElement>('[data-col="date"]');
      if (td) { td.textContent = date; td.dataset.v = date; }
    }
    if (col in f) tr.dataset[col] = value;
    if (col === 'title') tr.querySelector('th small')!.textContent = value;
  }

  el.addEventListener('change', e => {
    const s = e.target as HTMLSelectElement;
    if (s.dataset.f) { f[s.dataset.f as keyof typeof f] = s.value; applyFilter(); return; }
    if (s.dataset.col) commit(s.closest('tr')!, s.dataset.col as StopCol, s.value);
  });
  el.addEventListener('focusout', e => {
    const td = e.target as HTMLElement;
    if (!td.isContentEditable || !td.dataset.col) return;
    const v = (td.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (v === td.dataset.v) return;
    if (td.dataset.col === 'time' && v && !TIME.test(v)) {
      td.textContent = td.dataset.v!;
      td.classList.add('bad');
      setTimeout(() => td.classList.remove('bad'), 1500);
      return;
    }
    td.textContent = v;
    td.dataset.v = v;
    commit(td.closest('tr')!, td.dataset.col as StopCol, v);
  });
  el.addEventListener('keydown', e => {
    const td = e.target as HTMLElement;
    if (!td.isContentEditable) return;
    if (e.key === 'Enter') { e.preventDefault(); td.blur(); }
    if (e.key === 'Escape') { e.stopPropagation(); td.textContent = td.dataset.v!; td.blur(); }
  });
  el.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-tclose]')) h.onClose();
    if (t.closest('[data-texport]')) h.onExport();
  });

  return {
    open(t: Trip) { render(t); el.hidden = false; (el.querySelector('[data-tclose]') as HTMLElement).focus(); },
    close() { el.hidden = true; },
    isOpen: () => !el.hidden,
  };
}
