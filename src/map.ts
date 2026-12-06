import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { MAP_ID, MAPS_KEY } from './config';
import { type Trip, type Row, dayPoints, hasCoords } from './data';
import { icon } from './icons';

/** One colour per day, used for the day lines. */
export const DAY_COLOURS = ['#d9480f', '#1c7ed6', '#2b8a3e', '#ae3ec9', '#e8590c', '#0c8599', '#c92a2a'];

export interface TripMap {
  select(id: string | null, pan: boolean): void;
  hover(id: string | null): void;
  showDay(n: number | null): void;
}

export interface MapHandlers {
  onPin(id: string): void;
  onPinHover(id: string | null): void;
  /** pixels the bottom sheet covers, to keep the selected pin in view */
  bottomInset(): number;
}

export async function initMap(el: HTMLElement, trip: Trip, h: MapHandlers): Promise<TripMap> {
  if (!MAPS_KEY) throw new Error('nokey');
  setOptions({ key: MAPS_KEY, v: 'weekly' });
  const [{ Map: GMap, Polyline }, { AdvancedMarkerElement }, core] = await Promise.all([
    importLibrary('maps'), importLibrary('marker'), importLibrary('core'),
  ]);
  const rows = trip.days.flatMap(d => d.rows).filter(hasCoords);

  const map = new GMap(el, {
    mapId: MAP_ID,
    colorScheme: core.ColorScheme.FOLLOW_SYSTEM,
    disableDefaultUI: true,
    zoomControl: false,
    clickableIcons: false,
    gestureHandling: 'greedy',
    center: { lat: 46.1, lng: 10.4 },
    zoom: 8,
  });

  // Pins sharing a spot are spread in a small circle so each can be tapped.
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const k = `${(+r.lat).toFixed(4)},${(+r.lng).toFixed(4)}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const pins = new Map<string, { m: google.maps.marker.AdvancedMarkerElement; el: HTMLElement }>();
  for (const group of groups.values()) {
    group.forEach((r, i) => {
      const pin = document.createElement('div');
      pin.className = `pin st-${r.status}`;
      pin.dataset.id = r.id;
      pin.innerHTML = `${icon(r.kind)}<span class="lb">${escapeHtml(r.title)}</span>`;
      if (group.length > 1) {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / group.length, rad = group.length > 3 ? 22 : 17;
        pin.style.setProperty('--dx', `${Math.round(Math.cos(a) * rad)}px`);
        pin.style.setProperty('--dy', `${Math.round(Math.sin(a) * rad)}px`);
      }
      const m = new AdvancedMarkerElement({
        map, position: { lat: +r.lat, lng: +r.lng }, content: pin, title: r.title,
        zIndex: r.status === 'booked' ? 3 : r.status === 'opt' ? 1 : 2, gmpClickable: true,
      });
      m.addListener('gmp-click', () => h.onPin(r.id));
      pin.addEventListener('pointerenter', () => h.onPinHover(r.id));
      pin.addEventListener('pointerleave', () => h.onPinHover(null));
      pins.set(r.id, { m, el: pin });
    });
  }

  // P pins for places with a car park.
  for (const p of trip.places.values()) {
    if (!p.park_lat || !p.park_lng) continue;
    const el = document.createElement('div');
    el.className = 'pin park';
    el.innerHTML = `<b style="font:700 15px/1 Barlow,sans-serif">P</b><span class="lb">${escapeHtml(p.park_name)}</span>`;
    new AdvancedMarkerElement({ map, position: { lat: +p.park_lat, lng: +p.park_lng }, content: el, title: p.park_name, zIndex: 0 });
  }

  // Day lines. Straight between stops for now; roads come from the Routes API in M2.
  const lines = trip.days.map(d => {
    const path = dayPoints(trip, d.n).map(r => ({ lat: +r.lat, lng: +r.lng }));
    return new Polyline({ map, path, strokeColor: DAY_COLOURS[(d.n - 1) % DAY_COLOURS.length], strokeOpacity: 0.85, strokeWeight: 4, zIndex: 1 });
  });

  const fit = (rs: Row[]) => {
    if (!rs.length) return;
    const b = new core.LatLngBounds();
    for (const r of rs) b.extend({ lat: +r.lat, lng: +r.lng });
    map.fitBounds(b, { top: 40, left: 40, right: 40, bottom: 40 + h.bottomInset() });
  };
  fit(rows);

  const zoomClass = () => el.classList.toggle('zoomed', (map.getZoom() ?? 0) >= 12);
  map.addListener('zoom_changed', zoomClass);
  zoomClass();

  let sel: string | null = null;
  let hov: string | null = null;
  return {
    select(id, pan) {
      if (sel) pins.get(sel)?.el.classList.remove('on');
      sel = id;
      const p = id ? pins.get(id) : undefined;
      if (!p) return;
      p.el.classList.add('on');
      p.m.zIndex = 10;
      if (pan) {
        const pos = p.m.position as google.maps.LatLngLiteral;
        if ((map.getZoom() ?? 0) < 12) map.setZoom(13);
        map.panTo(pos);
        const inset = h.bottomInset();
        if (inset) map.panBy(0, inset / 2);
      }
    },
    hover(id) {
      if (hov) pins.get(hov)?.el.classList.remove('hov');
      hov = id;
      if (id) pins.get(id)?.el.classList.add('hov');
    },
    showDay(n) {
      lines.forEach((l, i) => l.setOptions({
        strokeWeight: n === null || i + 1 === n ? 5 : 2,
        strokeOpacity: n === null || i + 1 === n ? 0.9 : 0.35,
        zIndex: i + 1 === n ? 2 : 1,
      }));
      fit(n === null ? rows : dayPoints(trip, n));
    },
  };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
