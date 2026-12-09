import Papa from 'papaparse';
import type { Booking, Trip } from './data';
import { STATUS } from './list';

/**
 * google-my-maps.csv for the "Italy Christmas 2026" My Map, the same file as tools/export_my_maps.py.
 * In My Maps: spots layer menu > Reimport and merge > Reimport > Replace all items.
 * Email links come from the bookings loaded on this phone, so the file is never committed.
 */
export function myMapsCsv(trip: Trip, bookings: Map<string, Booking>): string {
  const label = new Map(trip.days.map(d => [d.n, d.label]));
  const data = trip.all.filter(r => r.status !== 'skip' && r.day).map(s => {
    let d = s.more;
    if (s.price) d = (d ? d + ' ' : '') + 'Price: ' + s.price + (s.price.endsWith('.') ? '' : '.');
    const b = bookings.get(s.booking);
    if (b?.email) d = (d ? d + ' ' : '') + 'Confirmation email: ' + b.email;
    return [s.title, STATUS[s.status], `Day ${s.day}, ${label.get(+s.day) ?? ''}`, s.time,
      trip.places.get(s.place)?.name ?? '', s.note, d, s.lat, s.lng];
  });
  return Papa.unparse({ fields: ['Name', 'Status', 'Day', 'Time', 'Place', 'Note', 'Details', 'Latitude', 'Longitude'], data }) + '\r\n';
}
