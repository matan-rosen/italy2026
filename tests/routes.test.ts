import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, parseCsv, type Raw } from '../src/data';
import { buildItems } from '../src/list';
import { buildPlan, decodePolyline, durMins, liveTimes, parseMins, romeTime, type RouteResult } from '../src/routes';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const raw: Raw = {
  places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const trip = buildTrip(raw);
const items = buildItems(trip, '2026-12-06');
const plan = buildPlan(trip, items, new Date('2026-12-06T12:00:00Z'));

describe('times', () => {
  it('parses CSV times', () => {
    expect(parseMins('18 min')).toBe(18);
    expect(parseMins('1 h 33')).toBe(93);
    expect(parseMins('1 h')).toBe(60);
    expect(durMins('1281s')).toBeCloseTo(21.35);
  });
  it('reads Italian time, which is UTC+1 in December', () => {
    expect(romeTime('2026-12-18', '10:05')?.toISOString()).toBe('2026-12-18T09:05:00.000Z');
    expect(romeTime('2026-12-18', '')).toBeUndefined();
  });
});

describe('plan of drives', () => {
  it('Day 3 has 9 driving hops from Kaiserkrone to Falkenstein', () => {
    const keys = plan.days.get(3)!;
    expect(keys).toHaveLength(9);
    expect(keys.every(k => !plan.segs.get(k)!.walk)).toBe(true);
    expect(plan.segs.get(keys[0])!.from.id).toBe('r07');
    expect(plan.segs.get(keys[8])!.to.id).toBe('r12');
  });
  it('the Tret waterfall is a walk from the car park', () => {
    const s = plan.segs.get(plan.go.get('r48')!)!;
    expect(s.walk).toBe(true);
    expect(s.from.id).toBe('r47');
  });
  it('drive lines are keyed by place, one per leg', () => {
    expect(plan.drive.size).toBe(19);
    expect(plan.drive.has('moz>lov')).toBe(true);
  });
  it('drives leave at the planned time, for traffic', () => {
    expect(plan.segs.get(plan.drive.get('moz>lov')!)!.depart?.toISOString()).toBe('2026-12-17T08:00:00.000Z');
    // Cles at 10:05, 18 min drive: leave 09:47 Italian time
    expect(plan.segs.get(plan.go.get('r44')!)!.depart?.toISOString()).toBe('2026-12-18T08:47:00.000Z');
  });
  it('sends no departure time once the trip is over', () => {
    const late = buildPlan(trip, items, new Date('2027-01-01T00:00:00Z'));
    expect([...late.segs.values()].some(s => s.depart)).toBe(false);
  });
  it('shares segments between the day route and the go lines', () => {
    expect(plan.days.get(3)).toContain(plan.go.get('r44'));
    expect(plan.segs.size).toBeLessThan(80);
  });
});

describe('live times', () => {
  it('replace the CSV text in the list', () => {
    const res = new Map<string, RouteResult>([
      [plan.go.get('r44')!, { min: 21.3, staticMin: 18.7, km: 14.06, path: [] }],
      [plan.drive.get('moz>lov')!, { min: 105, staticMin: 93, km: 116.2, path: [] }],
    ]);
    const li = buildItems(trip, '2026-12-06', liveTimes(plan, res));
    const i = li.findIndex(x => x.t === 'row' && x.row.id === 'r44');
    expect(li[i - 1]).toMatchObject({ t: 'go', text: '21 min · 14 km' });
    expect(li.find(x => x.t === 'drive')).toMatchObject({ text: '1 h 45 · 116 km' });
  });
});

describe('polyline', () => {
  it('decodes Google polylines', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 }, { lat: 40.7, lng: -120.95 }, { lat: 43.252, lng: -126.453 },
    ]);
  });
});

describe('optional rows are side trips', () => {
  it('the Krampus walk is replaced by the drive from the hotel', () => {
    expect(plan.go.has('r56')).toBe(false);
    expect(plan.segs.get(plan.drive.get('com>riv')!)!.from.id).toBe('r18');
  });
  it('the drive back to the hotel leaves from the lakefront walk after dinner', () => {
    expect(plan.segs.get(plan.drive.get('riv>com')!)!.from.id).toBe('r25');
  });
  it('the drive to Santa Massenza leaves from the car park, not from an optional waterfall', () => {
    expect(plan.segs.get(plan.drive.get('sop>vdl')!)!.from.id).toBe('r66');
  });
  it('cable car hops get no road route, only a straight line between the stations', () => {
    expect(plan.go.has('r53')).toBe(false);
    expect(plan.go.has('r95')).toBe(false);
    expect(plan.go.has('r14')).toBe(true);
    // The ride up ends at the upper station, then a walk to the car park.
    expect(plan.cable.map(c => `${c.day} ${c.from.id}>${c.to.id}`)).toEqual(['4 r64>r53', '4 r65>r95']);
    expect(plan.segs.get(plan.go.get('r66')!)!.walk).toBe(true);
  });
  it('metro rides are routed as public transport and drawn like walks', () => {
    for (const id of ['r92', 'r32']) {
      const s = plan.segs.get(plan.go.get(id)!)!;
      expect(s.transit).toBe(true);
      expect(s.walk).toBe(true);
    }
    expect(plan.segs.get(plan.go.get('r31')!)!.transit).toBe(false);
  });
  it('the drive on from Lana still starts at Lana, the optional place itself', () => {
    expect(plan.segs.get(plan.drive.get('lan>mer')!)!.from.id).toBe('r09');
  });
});
