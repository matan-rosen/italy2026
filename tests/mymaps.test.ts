import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildTrip, parseCsv, type Booking, type Raw } from '../src/data';
import { myMapsCsv } from '../src/mymaps';

const dataDir = new URL('../data/', import.meta.url).pathname;
const read = (f: string) => readFileSync(join(dataDir, `${f}.csv`), 'utf8');
const bkText = readFileSync(new URL('./fixtures/bookings.csv', import.meta.url), 'utf8');

describe('Export for My Maps', () => {
  it('matches tools/export_my_maps.py on the same data and bookings', () => {
    // The script reads data/bookings.csv: run it on a copy of data/ with the made-up bookings.
    const dir = mkdtempSync(join(tmpdir(), 'mm-'));
    for (const f of readdirSync(dataDir)) if (f.endsWith('.csv') && f !== 'bookings.csv') copyFileSync(join(dataDir, f), join(dir, f));
    copyFileSync(new URL('./fixtures/bookings.csv', import.meta.url), join(dir, 'bookings.csv'));
    execFileSync('python3', [new URL('../tools/export_my_maps.py', import.meta.url).pathname, dir, join(dir, 'out.csv')]);
    const py = readFileSync(join(dir, 'out.csv'), 'utf8');

    const raw: Raw = {
      places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
      legs: parseCsv(read('legs')), options: parseCsv(read('options')),
    };
    const bookings = new Map(parseCsv<Booking>(bkText).map(b => [b.key, b]));
    const js = myMapsCsv(buildTrip(raw), bookings);
    expect(js).toBe(py);
    expect(js).toContain('Confirmation email: https://example.com/mail/car');
  });
});
