import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, parseCsv, type Booking, type Raw } from '../src/data';
import { bookingsDetails, rowDetails } from '../src/drawer';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const raw: Raw = {
  places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const trip = buildTrip(raw);
const bk = new Map(parseCsv<Booking>(readFileSync(new URL('./fixtures/bookings.csv', import.meta.url), 'utf8')).map(b => [b.key, b]));
const row = (id: string) => rowDetails(trip, trip.all.find(r => r.id === id)!, new Map(), bk);

describe('booking buttons', () => {
  it('a booked row links its PDF as Confirmation and its thread as Email', () => {
    const h = row('r01');
    expect(h).toContain('href="https://example.com/doc/1"');
    expect(h).toMatch(/>Confirmation<\/a>/);
    expect(h).toMatch(/>Email<\/a>/);
    expect(h).not.toContain('Ticket');
  });
  it('a booking with no file shows only Email', () => {
    const h = row('r02');
    expect(h).not.toMatch(/>Confirmation<\/a>/);
    expect(h).toMatch(/>Email<\/a>/);
  });
  it('the Bookings drawer uses the same names', () => {
    const h = bookingsDetails(bk);
    expect(h).toMatch(/>Confirmation<\/a>/);
    expect(h).not.toContain('Ticket');
  });
  it('Gruberhof links to the stay3 booking', () => {
    expect(trip.all.find(r => r.id === 'r12')!.booking).toBe('stay3');
  });
});
