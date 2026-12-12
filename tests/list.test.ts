import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTrip, dayMapsUrl, dayPoints, parseCsv, romeToday, type Raw } from '../src/data';
import { buildItems, renderList } from '../src/list';
import { icon } from '../src/icons';

const read = (f: string) => readFileSync(new URL(`../data/${f}.csv`, import.meta.url), 'utf8');
const raw: Raw = {
  places: parseCsv(read('places')), stops: parseCsv(read('stops')), days: parseCsv(read('days')),
  legs: parseCsv(read('legs')), options: parseCsv(read('options')),
};
const trip = buildTrip(raw);
const items = buildItems(trip, '2026-12-05');

describe('acceptance 1: counts', () => {
  it('has 7 day sections', () => expect(items.filter(i => i.t === 'day')).toHaveLength(7));
  it('shows 79 rows and hides the 11 skipped', () => {
    const rows = items.filter(i => i.t === 'row');
    expect(rows).toHaveLength(79);
    expect(trip.all.filter(r => r.status === 'skip')).toHaveLength(11);
    expect(rows.some(i => i.t === 'row' && i.row.status === 'skip')).toBe(false);
  });
  it('has 19 drive lines, one per leg', () => {
    const drives = items.filter(i => i.t === 'drive');
    expect(drives).toHaveLength(19);
    expect(new Set(drives.map(i => i.t === 'drive' && `${i.leg.from}>${i.leg.to}`)).size).toBe(19);
  });
  it('row ids are unique and the next free id is r97', () => {
    const ids = trip.all.map(r => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids.map(i => +i.slice(1))) + 1).toBe(97);
  });
});

describe('acceptance 2: today', () => {
  it('on Fri 18 Dec only Day 3 is open and marked today', () => {
    const days = buildItems(trip, '2026-12-18').filter(i => i.t === 'day');
    expect(days.filter(d => d.t === 'day' && d.open).map(d => d.t === 'day' && d.n)).toEqual([3]);
    expect(days.filter(d => d.t === 'day' && d.today).map(d => d.t === 'day' && d.n)).toEqual([3]);
  });
  it('on 5 Dec all days are closed, so the list is an overview', () => {
    const days = items.filter(i => i.t === 'day');
    expect(days.every(d => d.t === 'day' && !d.open && !d.today)).toBe(true);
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
  // The reference is frozen at the 5 Dec plan. Days 3 to 6 changed on 6 Dec (San Romedio, Riva Krampus), day 7 on 12 Dec (it starts at the Gambara car park).
  it('builds the same Day in Google Maps links for the days that did not change', () => {
    for (const d of days.filter(x => [1, 2].includes(x.n))) expect(dayMapsUrl(trip, d.n)).toBe(d.gm);
  });
  it('hides the hotel options once a night is booked', () => {
    const opts = items.filter(i => i.t === 'row' && i.opts.length);
    expect(opts).toEqual([]);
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
    // Day 1: MXP to Mozzate only. Day 7: the Gambara car park to MXP only.
    expect(Math.round(day(1).km)).toBe(29);
    expect(Math.round(day(7).km)).toBe(48);
  });
  it('leaves out walks and optional side trips', () => {
    // Sat 19: Postal 45, pyramids to Soprabolzano 9, Soprabolzano to Santa Massenza 95, Castel Toblino 2, Comano Terme 13, Riva and back 54. No cable car, walks, Bressanone or Reinbach.
    expect(Math.round(day(4).km)).toBe(218);
  });
  it('shows the total in the day header', () => {
    expect(renderList(items, new Set([4]), null)).toContain('218 km · 4 h 13 driving');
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
    expect(due.sort()).toEqual(['r11', 'r32', 'r46']);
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
    expect(cable).toEqual(['r53', 'r95']);
    expect(html).toContain('<path d="M10 3h.01"');
  });
  it('the day route skips the cable car and the walks in Bolzano', () => {
    expect(dayPoints(trip, 4).map(r => r.id).slice(0, 5)).toEqual(['r12', 'r52', 'r96', 'r69', 'r70']);
  });
  it('the drive to Santa Massenza leaves from the Soprabolzano car park', () => {
    const drive = d4.find(i => i.t === 'drive' && i.leg.to === 'vdl');
    expect(drive?.t === 'drive' && drive.from.id).toBe('r66');
  });
});

describe('Sat 19 night at Vital Hotel Flora, Sun 20 Rango', () => {
  const html = renderList(items, new Set([4, 5]), null);
  const d4 = items.filter(i => 'day' in i && i.day === 4);
  const d5 = items.filter(i => 'day' in i && i.day === 5);
  const seq = (d: typeof items) => d.flatMap(i => i.t === 'row' ? [i.row.id] : i.t === 'drive' ? [`${i.leg.from}>${i.leg.to}`] : []);
  it('Saturday checks in at Flora on the way to Riva, then comes back', () => {
    const o = seq(d4);
    expect(o.slice(o.indexOf('r66'))).toEqual(['r66', 'sop>vdl', 'r69', 'r70', 'vdl>com', 'r18', 'com>riv', 'r56', 'r76', 'r77', 'r58', 'r25', 'riv>com', 'r67']);
  });
  it('the distillery and Castel Toblino get their own icons, 5 min apart', () => {
    expect(icon('wine')).not.toBe(icon('pin'));
    expect(icon('castle')).not.toBe(icon('pin'));
    expect(html).toMatch(/<span>5 min · 2.3 km<\/span><\/button><button class="row" data-id="r70"/);
  });
  it('the drive to Riva leaves from the hotel', () => {
    const drive = d4.find(i => i.t === 'drive' && i.leg.to === 'riv');
    expect(drive?.t === 'drive' && drive.from.id).toBe('r18');
  });
  it('Comano Terme shows its Saturday summary once, at the check-in', () => {
    const com = d4.filter(i => i.t === 'place' && i.place.id === 'com').map(i => i.t === 'place' && i.summary);
    expect(com).toHaveLength(2);
    expect(com[0]).toMatch(/^Check in at Vital Hotel Flora before 19:00/);
    expect(com[1]).toBe('');
  });
  it('the check-in shows Paid and the return shows Booked', () => {
    expect(html).toMatch(/data-id="r18"[^]*?<small class="pd">Paid<\/small>/);
    expect(html).toMatch(/data-id="r67"[^]*?<small class="pd">Booked<\/small>/);
  });
  it('Sunday goes Flora, Rango, the Trento car park, Rovereto, Arco', () => {
    expect(seq(d5)).toEqual(['r20', 'r71', 'r74', 'com>tre', 'r68', 'r72', 'r73', 'r19', 'tre>rov', 'r60', 'r22', 'rov>arc', 'r23', 'r24']);
    expect(dayPoints(trip, 5).map(r => r.id)).toEqual(['r67', 'r20', 'r68', 'r60', 'r23']);
  });
  it('Verona is a loop on foot from the Cittadella car park, and only the car park is on the drive', () => {
    const d6 = seq(items.filter(i => 'day' in i && i.day === 6));
    expect(d6.slice(d6.indexOf('arc>ver'), d6.indexOf('ver>mil') + 1))
      .toEqual(['arc>ver', 'r84', 'r85', 'r86', 'r87', 'r88', 'r26', 'r89', 'r27', 'r90', 'r28', 'r29', 'ver>mil']);
    const pts = dayPoints(trip, 6).map(r => r.id);
    expect(pts).toContain('r84');
    expect(pts.filter(id => ['r85', 'r86', 'r87', 'r88', 'r26', 'r89', 'r27', 'r90'].includes(id))).toEqual([]);
  });
  it('Milan: Prada, the Gambara car park, then the hotel and the evening on foot and by metro', () => {
    const d6 = seq(items.filter(i => 'day' in i && i.day === 6));
    expect(d6.slice(d6.indexOf('ver>mil'))).toEqual(['ver>mil', 'r30', 'r91', 'r31', 'r92', 'r32', 'r93']);
    expect(dayPoints(trip, 6).slice(-2).map(r => r.id)).toEqual(['r30', 'r91']);
    // The metro ride is not driving, and its go line has the metro icon.
    const go = items.find(i => i.t === 'go' && i.row.id === 'r92');
    expect(go && go.t === 'go' && go.metro).toBe(true);
    expect(renderList(items, new Set([6]), null)).toContain(`data-go="r92"><span></span>${icon('metro')}`);
  });
  it('Tue 22 starts at the car park, where the car spent the night, then a walk to it', () => {
    expect(dayPoints(trip, 7).map(r => r.id)).toEqual(['r91', 'r34']);
    const d7 = seq(items.filter(i => 'day' in i && i.day === 7));
    expect(d7[0]).toBe('r94');
  });
});


describe('travel lines and the Map box', () => {
  const items = buildItems(trip, '2026-12-05');
  it('go lines are buttons tied to their row, and the chosen line is marked', () => {
    const html = renderList(items, new Set([4]), null, new Set(), 'go:r70');
    expect(html).toContain('<button class="leg on" type="button" aria-pressed="true" data-go="r70">');
    expect(html).toContain('data-leg="sop>vdl"');
  });
  it('each day header has a Map box instead of the Google Maps link', () => {
    const html = renderList(items, new Set([1]), null, new Set([2]));
    expect(html).not.toContain('Google Maps</a>');
    expect(html).toContain('<input type="checkbox" data-mapday="1" aria-label="Day 1 on the map" checked>');
    expect(html).toContain('<input type="checkbox" data-mapday="2" aria-label="Day 2 on the map">');
  });
});

describe('Waze', () => {
  it('opens Waze driving to the row, and only for rows with coordinates', async () => {
    const { wazeUrl } = await import('../src/data');
    const { rowDetails } = await import('../src/drawer');
    const r = trip.byId.get('r70')!;
    expect(wazeUrl(r)).toBe(`https://www.waze.com/ul?ll=${+r.lat}%2C${+r.lng}&navigate=yes&zoom=17`);
    expect(wazeUrl({ lat: '', lng: '' })).toBe('');
    expect(rowDetails(trip, r, new Map(), new Map())).toContain('aria-label="Open in Waze"');
  });
});

describe('car parks', () => {
  it('car park rows use the parking icon, the rental car rows keep the car', () => {
    for (const id of ['r47', 'r66', 'r68', 'r84', 'r90', 'r91', 'r94', 'r96']) expect(trip.byId.get(id)?.kind).toBe('park');
    for (const id of ['r02', 'r34']) expect(trip.byId.get(id)?.kind).toBe('car');
  });
  it('each place car park is the parking row at that spot, or its own row for the map', () => {
    expect(trip.parks.get('sop')?.id).toBe('r96');
    expect(trip.parks.get('tre')?.id).toBe('r68');
    expect(trip.parks.get('tret')?.id).toBe('r47');
    const ren = trip.parks.get('ren')!;
    expect(ren.id).toBe('p-ren');
    expect(ren.kind).toBe('park');
    expect(trip.byId.get('p-ren')).toBe(ren);
    // Not a row of the plan: the list and the day routes do not change.
    expect(trip.days.flatMap(d => d.rows).some(r => r.id.startsWith('p-'))).toBe(false);
  });
  it('the parking line is a button for the card, not a link to Google Maps', () => {
    const html = renderList(buildItems(trip, '2026-12-05'), new Set([4]), 'p-ren');
    expect(html).toContain('<button class="leg park on" type="button" aria-pressed="true" data-park="p-ren">');
    expect(html).not.toMatch(/<a class="leg park"/);
    // Soprabolzano's car park is a row of the plan, so no second line for it.
    expect(html).not.toContain('data-park="r96"');
  });
});
