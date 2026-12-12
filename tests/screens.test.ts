import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, parseCsv, type Check, type Raw } from '../src/data';
import { buildItems, renderList } from '../src/list';
import { checklistsHtml, groupChecks, loadedText, tickCount } from '../src/screens';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const checks = parseCsv<Check>(read('checklists'));

describe('checklists', () => {
  it('has the four lists of the PRD, in order', () => {
    expect([...groupChecks(checks).keys()]).toEqual(['Before the flight', 'After landing', 'Every day', 'Driving in Italy']);
  });
  it('ids are unique and every item has text', () => {
    expect(new Set(checks.map(c => c.id)).size).toBe(checks.length);
    expect(checks.every(c => /^c\d+$/.test(c.id) && c.item)).toBe(true);
  });
  it('driving covers ZTL, parking, tolls, the A36 and winter tyres', () => {
    const t = checks.filter(c => c.list === 'Driving in Italy').map(c => c.item + ' ' + c.note).join(' ');
    for (const w of ['ZTL', 'Parking', 'Toll', 'A36', 'Winter tyres']) expect(t).toContain(w);
  });
  it('no em dashes in the copy', () => expect(read('checklists')).not.toMatch(/—/));
  it('counts and draws ticks', () => {
    const ticks = new Set(['c01', 'c02']);
    const before = groupChecks(checks).get('Before the flight')!;
    expect(tickCount(before, ticks)).toBe(`2 of ${before.length}`);
    const html = checklistsHtml(checks, ticks);
    expect(html.match(/ checked>/g)).toHaveLength(2);
    // The first list still has items left, so it is the open one.
    expect(html).toMatch(/<details class="cl" data-list="Before the flight" open>/);
  });
});

describe('settings', () => {
  const now = new Date('2026-12-07T20:04:30Z');
  it('a fresh download says Loaded', () => expect(loadedText(new Date('2026-12-07T20:04:00Z'), now)).toMatch(/^Loaded 7 Dec, \d\d:04$/));
  it('an old response is the offline copy', () => expect(loadedText(new Date('2026-12-07T08:12:00Z'), now)).toMatch(/^Offline copy from 7 Dec, \d\d:12$/));
});

describe('dropped rows', () => {
  const raw: Raw = {
    places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
    legs: parseCsv(read('legs')), options: parseCsv(read('options')),
  };
  const trip = buildTrip(raw);
  it('are hidden by default', () => expect(buildItems(trip, '2026-12-05').some(i => i.t === 'dropped')).toBe(false));
  it('show at the end when asked, without changing the plan', () => {
    const on = buildItems(trip, '2026-12-05', new Map(), true);
    const last = on[on.length - 1];
    expect(last.t === 'dropped' && last.rows.length).toBe(11);
    expect(on.slice(0, -1)).toEqual(buildItems(trip, '2026-12-05'));
    expect(renderList(on, new Set([0]), null)).toContain('<h2>Dropped</h2>');
  });
});

describe('settings offline', () => {
  it('offline, even a new copy is the offline copy', () =>
    expect(loadedText(new Date('2026-12-07T20:04:00Z'), new Date('2026-12-07T20:04:30Z'), false)).toMatch(/^Offline copy from/));
});
