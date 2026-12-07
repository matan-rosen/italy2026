import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, parseCsv, type Raw } from '../src/data';
import { hoursOn, kindFor, nearest, rowBefore } from '../src/addstop';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const raw: Raw = {
  places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const trip = buildTrip(raw);
const week = (sat: string) => ['Monday: Closed', 'Tuesday: 10:00 AM – 6:00 PM', 'Wednesday: Open 24 hours', 'Thursday: x', 'Friday: x', `Saturday: ${sat}`, 'Sunday: x'];

describe('Add stop helpers', () => {
  it('hours on the trip date, in the CSV style', () => {
    expect(hoursOn(week('9:00 AM – 12:30 PM, 2:00 – 5:00 PM'), '2026-12-19')).toBe('Sat 9:00-12:30, 14:00-17:00');
    expect(hoursOn(week('11:00 AM – 2:00 PM'), '2026-12-19')).toBe('Sat 11:00-14:00');
    expect(hoursOn(week('11:00 – 2:00 PM'), '2026-12-19')).toBe('Sat 11:00-14:00');
    expect(hoursOn(week('12:00 – 7:00 PM'), '2026-12-19')).toBe('Sat 12:00-19:00');
    expect(hoursOn(week('x'), '2026-12-21')).toBe('Mon closed');
    expect(hoursOn(week('x'), '2026-12-16')).toBe('Open 24 hours');
    expect(hoursOn(undefined, '2026-12-19')).toBe('');
  });
  it('a kind from the Google type', () => {
    expect(kindFor({ primaryType: 'cafe' })).toBe('cafe');
    expect(kindFor({ primaryType: 'chocolate_shop' })).toBe('cafe');
    expect(kindFor({ primaryType: 'museum' })).toBe('museum');
    expect(kindFor({ primaryType: 'lodging' })).toBe('bed');
    expect(kindFor({ types: ['point_of_interest', 'christmas_market'] })).toBe('market');
    expect(kindFor({ primaryType: 'bowling_alley' })).toBe('activity');
  });
  it('the nearest day and place for a spot', () => {
    // Waltherplatz, Bolzano: Sat 19.
    expect(nearest(trip, { lat: 46.498, lng: 11.354 })).toEqual({ day: 4, place: 'boz' });
    // The same spot asked for Sun 20 gives a place of that day.
    expect(nearest(trip, { lat: 46.498, lng: 11.354 }, 5).day).toBe(5);
  });
  it('the row a new stop is reached from', () => {
    expect(rowBefore(trip, 4, '12:45')?.id).toBe('r15');
    // Before the first stop of the day: last night's bed.
    expect(rowBefore(trip, 4, '07:00')?.kind).toBe('bed');
  });
});
