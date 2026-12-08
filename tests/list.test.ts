import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, dayMapsUrl, dayPoints, parseCsv, romeToday, type Raw } from '../src/data';
import { buildItems, renderList } from '../src/list';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const raw: Raw = {
  places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const trip = buildTrip(raw);
const items = buildItems(trip, '2026-12-05');

describe('acceptance 1: counts', () => {
  it('has 7 day sections', () => expect(items.filter(i => i.t === 'day')).toHaveLength(7));
  it('shows 62 rows and hides the 5 skipped', () => {
    const rows = items.filter(i => i.t === 'row');
    expect(rows).toHaveLength(62);
    expect(trip.all.filter(r => r.status === 'skip')).toHaveLength(5);
    expect(rows.some(i => i.t === 'row' && i.row.status === 'skip')).toBe(false);
  });
  it('has 17 drive lines, one per leg', () => {
    const drives = items.filter(i => i.t === 'drive');
    expect(drives).toHaveLength(17);
    expect(new Set(drives.map(i => i.t === 'drive' && `${i.leg.from}>${i.leg.to}`)).size).toBe(17);
  });
  it('row ids are unique and the next free id is r68', () => {
    const ids = trip.all.map(r => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids.map(i => +i.slice(1))) + 1).toBe(68);
  });
});

describe('acceptance 2: today', () => {
  it('on Fri 18 Dec only Day 3 is open and marked today', () => {
    const days = buildItems(trip, '2026-12-18').filter(i => i.t === 'day');
    expect(days.filter(d => d.t === 'day' && d.open).map(d => d.t === 'day' && d.n)).toEqual([3]);
    expect(days.filter(d => d.t === 'day' && d.today).map(d => d.t === 'day' && d.n)).toEqual([3]);
  });
  it('on 5 Dec all days are open', () => {
    const days = items.filter(i => i.t === 'day');
    expect(days.every(d => d.t === 'day' && d.open && !d.today)).toBe(true);
  });
  it('uses Europe/Rome for today', () => {
    expect(romeToday(new Date('2026-12-17T23:30:00Z'))).toBe('2026-12-18');
  });
});

describe('acceptance 3: Day 3 route', () => {
  it('goes from Kaiserkrone through the driving stops to Gruberhof Burgstall', () => {
    expect(dayPoints(trip, 3).map(r => r.title)).toEqual([
      'Kaiserkrone Chalet & Spa, Dimaro', 'Caseificio Sociale Presanella', 'Caseificio Cercen',
      'Lake view terrace, Cles', 'Santuario di San Romedio', 'Parkplatz Wasserfall von St. Felix',
      'Merano 2000 cable car and Alpin Bob', 'Terme Merano', 'LUMAGICA light park, Trauttmansdorff Gardens',
      'Gruberhof Burgstall, Postal',
    ]);
  });
});

describe('acceptance 4: go lines', () => {
  it('Cles terrace shows 18 min · 14 km', () => {
    const i = items.findIndex(x => x.t === 'row' && x.row.id === 'r44');
    expect(items[i - 1]).toMatchObject({ t: 'go', text: '18 min · 14 km' });
  });
  it('the first drive reads 1 h 33 · 116 km', () => {
    expect(items.find(i => i.t === 'drive')).toMatchObject({ text: '1 h 33 · 116 km' });
  });
});

describe('parity with the reference page', () => {
  const ref = readFileSync(new URL('../reference/spots-page.html', import.meta.url), 'utf8');
  const line = ref.split('\n').find(l => l.startsWith('const D='))!;
  const days = JSON.parse(line.match(/"days": (\[.*?\]), "legs"/)![1]) as { n: number; gm: string }[];
  // The reference is frozen at the 5 Dec plan. Days 3 to 6 changed on 6 Dec (San Romedio, Riva Krampus).
  it('builds the same Day in Google Maps links for the days that did not change', () => {
    for (const d of days.filter(x => [1, 2, 7].includes(x.n))) expect(dayMapsUrl(trip, d.n)).toBe(d.gm);
  });
  it('lists the same hotel options', () => {
    const opts = Object.fromEntries(items.flatMap(i => (i.t === 'row' && i.opts.length ? [[i.row.id, i.opts.map(o => o.name)]] : [])));
    expect(opts).toEqual({
      r18: ['Hotel Garni Villa Fontana'],
      r23: ['Hotel Olivo', 'On The Rock'],
    });
  });
});

describe('privacy', () => {
  it('bookings.csv is not in the repo', () => {
    // It may exist locally, but must be ignored by git; checked in CI by git ls-files too.
    const gi = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
    expect(gi.split('\n')).toContain('data/bookings.csv');
    expect(existsSync(new URL('../src/bookings.csv', import.meta.url))).toBe(false);
  });
});

describe('driving per day', () => {
  const day = (n: number) => items.find(i => i.t === 'day' && i.n === n) as Extract<(typeof items)[number], { t: 'day' }>;
  it('adds up the drive lines and car go lines of the main plan', () => {
    // Day 1: MXP to Mozzate only. Day 7: Milan to MXP only.
    expect(Math.round(day(1).km)).toBe(29);
    expect(Math.round(day(7).km)).toBe(52);
  });
  it('leaves out walks and optional side trips', () => {
    // Sat 19: Postal 45, pyramids to Soprabolzano 9, Soprabolzano to Riva 127, Riva to Trento 48. No cable car, walks, Bressanone or Reinbach.
    expect(Math.round(day(4).km)).toBe(226);
  });
  it('shows the total in the day header', () => {
    expect(renderList(items, new Set([4]), null)).toContain('226 km · 4 h 07 driving');
  });
});

describe('Booked and Paid under the time', () => {
  const html = renderList(items, new Set([1, 2, 3, 4, 5, 6, 7]), null);
  const row = (id: string) => html.slice(html.indexOf(`data-id="${id}"`), html.indexOf('</button>', html.indexOf(`data-id="${id}"`)));
  it('a paid booking says Paid under the time, once', () => {
    const r = row('r02');
    expect(r).toContain('<span class="t">23:00<small class="pd">Paid</small></span>');
    expect(r).not.toContain('s-booked');
    expect(r).not.toContain('class="pr"');
  });
  it('a price with paid keeps the amount', () => {
    const r = row('r41');
    expect(r).toContain('<small class="pd">Paid</small>');
    expect(r).toContain('<span class="pr">€100</span>');
  });
  it('a booking with no price says Booked', () => expect(row('r01')).toContain('<small class="pd">Booked</small>'));
  it('other statuses keep their chip and no mark', () => {
    const r = row('r09');
    expect(r).toContain('class="tag s-opt"');
    expect(r).not.toContain('class="pd');
  });
  it('rows still to book say To book in red', () => {
    const due = [...html.matchAll(/data-id="(r\d+)"[^]*?<\/button>/g)].filter(m => m[0].includes('class="pd due">To book')).map(m => m[1]);
    expect(due.sort()).toEqual(['r11', 'r18', 'r23', 'r31', 'r46', 'r59']);
  });
  it('a booked night is not to book', () => expect(row('r07')).not.toContain('To book'));
  it('a paid night says Paid and has no other hotels', () => {
    expect(row('r12')).toContain('<small class="pd">Paid</small>');
    expect(row('r12')).toContain('€144');
    expect(row('r12')).not.toContain('other hotel');
  });
});

describe('Sat 19 by cable car', () => {
  const html = renderList(items, new Set([4]), null);
  const d4 = items.filter(i => 'day' in i && i.day === 4);
  it('cable car hops show the cable car and do not count as driving', () => {
    const cable = d4.filter(i => i.t === 'go' && i.cable).map(i => i.t === 'go' && i.row.id);
    expect(cable).toEqual(['r53', 'r66']);
    expect(html).toContain('<path d="M10 3h.01"');
  });
  it('the day route skips the cable car and the walks in Bolzano', () => {
    expect(dayPoints(trip, 4).map(r => r.id).slice(0, 5)).toEqual(['r12', 'r52', 'r64', 'r18', 'r25']);
  });
  it('the drive to Trento leaves from the Soprabolzano car park', () => {
    const drive = d4.find(i => i.t === 'drive' && i.leg.to === 'tre');
    expect(drive?.t === 'drive' && drive.from.id).toBe('r66');
  });
});

describe('Sat 19 check-in at Trento on the way to Riva', () => {
  const d4 = items.filter(i => 'day' in i && i.day === 4);
  const order = d4.flatMap(i => i.t === 'row' ? [i.row.id] : i.t === 'drive' ? [`${i.leg.from}>${i.leg.to}`] : []);
  it('goes Soprabolzano, Trento, Riva, then back to Trento', () => {
    expect(order.slice(order.indexOf('r66'))).toEqual(['r66', 'sop>tre', 'r18', 'tre>riv', 'r25', 'r57', 'r56', 'r58', 'riv>tre', 'r67']);
  });
  it('the drive to Riva leaves from the hotel', () => {
    const drive = d4.find(i => i.t === 'drive' && i.leg.to === 'riv');
    expect(drive?.t === 'drive' && drive.from.id).toBe('r18');
  });
  it('Trento shows its summary once, at the check-in', () => {
    const tre = d4.filter(i => i.t === 'place' && i.place.id === 'tre').map(i => i.t === 'place' && i.summary);
    expect(tre).toHaveLength(2);
    expect(tre[0]).toMatch(/^Park at Piazza Fiera/);
    expect(tre[1]).toBe('');
  });
  it('Sunday starts from the Trento hotel', () => {
    expect(dayPoints(trip, 5)[0].id).toBe('r18');
  });
  it('Soprabolzano shows its summary once, the first time', () => {
    const sop = d4.filter(i => i.t === 'place' && i.place.id === 'sop').map(i => i.t === 'place' && i.summary);
    expect(sop).toHaveLength(2);
    expect(sop[0]).toMatch(/^Park by the cable car/);
    expect(sop[1]).toBe('');
  });
});
