import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, dayPoints, euros, isDrivingStop, parseCsv, type Note, type Raw } from '../src/data';
import { buildItems, renderList, tollInfoHtml } from '../src/list';
import { buildPlan } from '../src/routes';
import { rowDetails } from '../src/drawer';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const raw: Raw = {
  places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const trip = buildTrip(raw);
const items = buildItems(trip, '2026-12-05');
const notes = parseCsv<Note>(read('notes'));
const seq = (n: number) => items.filter(i => i.t !== 'day' && 'day' in i && i.day === n).map(i =>
  i.t === 'drive' ? `${i.leg.from}>${i.leg.to}` : i.t === 'place' ? `@${i.place.id}` : i.t === 'go' ? `go:${i.row.id}` : i.t === 'toll' ? `toll:${i.row.id}` : i.t === 'row' ? i.row.id : '');

describe('tolls', () => {
  it('reads prices', () => {
    expect(euros('€1.90')).toBe(1.9);
    expect(euros('10,30')).toBe(10.3);
    expect(euros('')).toBe(0);
  });
  it('are never a stop of the route', () => {
    for (const r of trip.all.filter(x => x.kind === 'toll')) expect(isDrivingStop(r)).toBe(false);
    for (const d of trip.days) expect(dayPoints(trip, d.n).some(r => r.kind === 'toll')).toBe(false);
    const plan = buildPlan(trip, items, new Date('2026-12-06T12:00:00Z'));
    for (const s of plan.segs.values()) expect([s.from.kind, s.to.kind]).not.toContain('toll');
  });
  it('show under the drive or go line they are on', () => {
    expect(seq(2).slice(0, 4)).toEqual(['moz>lov', 'toll:r78', 'toll:r79', '@lov']);
    expect(seq(1).slice(-3)).toEqual(['go:r03', 'toll:r83', 'r03']);
    const d6 = seq(6);
    expect(d6.slice(d6.indexOf('ver>mil'), d6.indexOf('ver>mil') + 3)).toEqual(['ver>mil', 'toll:r80', '@mil']);
    const d7 = seq(7);
    expect(d7.slice(d7.indexOf('mil>mxp'), d7.indexOf('mil>mxp') + 2)).toEqual(['mil>mxp', 'toll:r81']);
  });
  it('add up per day and for the trip, with the one not on a day listed', () => {
    const days = Object.fromEntries(items.flatMap(i => (i.t === 'day' ? [[i.n, +i.toll.toFixed(2)]] : [])));
    expect(days).toEqual({ 1: 0, 2: 5.7, 3: 0, 4: 0, 5: 0, 6: 11.9, 7: 1.9 });
    const html = renderList(items, new Set([2]), null);
    expect(html).toContain('€5.70 tolls');
    expect(html).toContain('data-id="r78"');
    const info = tollInfoHtml(trip, notes);
    expect(info).toContain('€29.80 for the trip');
    expect(info).toContain('Bolzano Sud, exit Verona Nord, A22 <span class="mute">(not on a day yet)</span>');
    expect(info).toContain('A36 price to check');
    expect(info).toContain('yellow Telepass sign');
    expect(info).toContain('16 Dec 23:00 to 22 Dec 11:00');
  });
  it('open their own details', () => {
    const html = rowDetails(trip, trip.byId.get('r79')!, new Map(), new Map());
    expect(html).toContain('<dt>Motorway</dt><dd>A4</dd>');
    expect(html).toContain('<dt>Price</dt><dd>€3.80</dd>');
    expect(html).not.toContain('Your list');
  });
});
