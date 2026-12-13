import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_EDITS, applyEdits, buildTrip, nextId, parseCsv, setCell, stopsCsv, type Edits, type Raw, type StopRow,
} from '../src/data';
import { buildItems } from '../src/list';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const text = read('stops');
const csv = parseCsv<StopRow>(text);
const raw: Raw = {
  places: parseCsv(read('places')), stops: csv, days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const blank = (o: Partial<StopRow>): StopRow => ({
  id: '', place: '', track: 'both', day: '', date: '', time: '', kind: '', title: '', note: '', more: '', status: 'list',
  go_mode: '', go_dist: '', go_time: '', go_note: '', lat: '', lng: '', query: '', url: '', hours: '', price: '', source: '', booking: '', ...o,
});

describe('stops.csv export', () => {
  it('with no edits, the export is the file itself', () => expect(stopsCsv(csv)).toBe(text));
  it('round trip: parse, edit, export, parse', () => {
    const e = setCell(EMPTY_EDITS, csv, 'r14', 'title', 'Ötzi, the "Iceman"');
    const out = parseCsv<StopRow>(stopsCsv(applyEdits(csv, e).stops));
    expect(out).toHaveLength(csv.length);
    expect(out.find(r => r.id === 'r14')!.title).toBe('Ötzi, the "Iceman"');
    expect(out.filter(r => r.id !== 'r14')).toEqual(csv.filter(r => r.id !== 'r14'));
  });
});

describe('edits on this phone', () => {
  it('next free id is r98', () => expect(nextId(csv)).toBe('r98'));
  it('a changed cell shows in the list and is marked', () => {
    const e = setCell(EMPTY_EDITS, csv, 'r14', 'title', 'Ötzi museum, early');
    const trip = buildTrip(raw, e);
    expect(trip.byId.get('r14')!.title).toBe('Ötzi museum, early');
    expect(trip.byId.get('r14')!.edited).toBe(true);
    expect(trip.byId.get('r15')!.edited).toBeUndefined();
  });
  it('setting a cell back to the CSV value drops the change', () => {
    let e = setCell(EMPTY_EDITS, csv, 'r14', 'time', '11:30');
    e = setCell(e, csv, 'r14', 'time', csv.find(r => r.id === 'r14')!.time);
    expect(e.changed).toEqual({});
  });
  it('an added row lands on its day, in time order', () => {
    const e: Edits = { added: [blank({ id: 'r98', place: 'boz', day: '4', date: '2026-12-19', time: '12:00', kind: 'food', title: 'Lunch', lat: '46.4983', lng: '11.3548' })], changed: {} };
    const trip = buildTrip(raw, e);
    const sat = trip.days.find(d => d.n === 4)!.rows.map(r => r.id);
    expect(sat.indexOf('r98')).toBe(sat.indexOf('r15') - 1);
    expect(buildItems(trip, '2026-12-05').filter(i => i.t === 'row')).toHaveLength(80);
  });
  it('an added row whose id the CSV now has is renumbered', () => {
    const pushed = [...csv, blank({ id: 'r98', title: 'Pushed from GitHub', status: 'skip' })];
    const e: Edits = { added: [blank({ id: 'r98', title: 'Mine' }), blank({ id: 'r99', title: 'Also mine' })], changed: {} };
    const { stops, edits } = applyEdits(pushed, e);
    expect(stops.slice(-3).map(r => `${r.id} ${r.title}`)).toEqual(['r98 Pushed from GitHub', 'r99 Mine', 'r100 Also mine']);
    expect(edits.added.map(r => r.id)).toEqual(['r99', 'r100']);
  });
  it('editing an added row changes it in place', () => {
    const e = setCell({ added: [blank({ id: 'r98', title: 'A' })], changed: {} }, csv, 'r98', 'title', 'B');
    expect(e.added[0].title).toBe('B');
    expect(e.changed).toEqual({});
  });
});
