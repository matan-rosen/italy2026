import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { MAP_ID, MAPS_KEY } from './config';
import { type Trip, type Row, dayPoints, hasCoords } from './data';
import { icon } from './icons';
import type { Plan, RouteResult } from './routes';

/** One colour per day, used for the day routes. */
export const DAY_COLOURS = ['#d9480f', '#1c7ed6', '#2b8a3e', '#ae3ec9', '#e8590c', '#0c8599', '#c92a2a'];

type LatLng = { lat: number; lng: number };

export type MapStyle = 'map' | 'satellite' | 'terrain';
/** What the map menu sets. */
export interface MapOpts {
  style: MapStyle;
  /** the blue dot where the phone is */
  me: boolean;
  traffic: boolean;
  /** Google's own shops and restaurants open their details on a tap */
  places: boolean;
  /** turn and tilt with two fingers, with Google's compass */
  tilt: boolean;
  street: boolean;
  /** desktop only */
  zoom: boolean;
  /** desktop only */
  scale: boolean;
}
export const MAP_OPTS: MapOpts = { style: 'map', me: false, traffic: false, places: false, tilt: false, street: false, zoom: false, scale: false };
export type LocState = 'wait' | 'on' | 'denied' | 'none' | 'off';

export interface TripMap {
  select(id: string | null, pan: boolean): void;
  hover(id: string | null): void;
  /** null shows the whole trip */
  setDay(n: number | null, fit: boolean): void;
  day(): number | null;
  /** road routes from the Routes API; segments without a result stay straight */
  setRoutes(plan: Plan, res: Map<string, RouteResult>): void;
  /** the hop to a row from the row before it, or null to clear */
  showHop(path: LatLng[] | null, walk: boolean): void;
  fitTo(points: LatLng[]): void;
  /** redraw pins and day lines after the plan changed on this phone */
  setTrip(trip: Trip): void;
  /** days whose route and pins stay off the map */
  setHidden(days: Set<number>): void;
  setOpts(o: MapOpts): void;
  /** brings the map to the blue dot, now or as soon as the phone knows where it is */
  centerOnMe(): void;
  /** a place found by the map search, or null to clear it */
  showFound(p: { lat: number; lng: number; name: string } | null): void;
  /** puts an element at the map's top right, before Google's own buttons */
  addTopRight(el: HTMLElement): void;
}

export interface MapHandlers {
  onPin(id: string): void;
  onPinHover(id: string | null): void;
  /** pixels at the bottom covered by the sheet or the drawer */
  bottomInset(): number;
  /** called when the map's day changes */
  onDay(n: number | null): void;
  /** a tap on the map itself, not on a pin */
  onMapClick(): void;
  /** where the blue dot stands */
  onLocation(s: LocState): void;
}

export async function initMap(el: HTMLElement, trip: Trip, h: MapHandlers): Promise<TripMap> {
  if (!MAPS_KEY) throw new Error('nokey');
  setOptions({ key: MAPS_KEY, v: 'weekly' });
  const [{ Map: GMap, Polyline, TrafficLayer, Circle }, { AdvancedMarkerElement }, core] = await Promise.all([
    importLibrary('maps'), importLibrary('marker'), importLibrary('core'),
  ]);
  let rows: Row[] = [];
  const pos = (r: Row): LatLng => ({ lat: +r.lat, lng: +r.lng });

  const map = new GMap(el, {
    mapId: MAP_ID,
    colorScheme: core.ColorScheme.FOLLOW_SYSTEM,
    disableDefaultUI: true,
    clickableIcons: false,
    gestureHandling: 'greedy',
    center: { lat: 46.1, lng: 10.4 },
    zoom: 8,
  });

  const pins = new Map<string, { m: google.maps.marker.AdvancedMarkerElement; el: HTMLElement; z: number; day: number }>();
  /** car parks, with the days their place is visited */
  const parks: { m: google.maps.marker.AdvancedMarkerElement; days: number[] }[] = [];
  const dayPaths = new Map<number, LatLng[]>();
  const lines = new Map<number, google.maps.Polyline>();
  const walks = new Map<number, google.maps.Polyline[]>();

  /** Pins, car parks and straight day lines for a version of the plan. */
  function build(trip: Trip) {
    for (const p of pins.values()) p.m.map = null;
    for (const p of parks) p.m.map = null;
    for (const l of lines.values()) l.setMap(null);
    pins.clear(); parks.length = 0; lines.clear(); dayPaths.clear();
    rows = trip.days.flatMap(d => d.rows).filter(hasCoords);
    // Pins sharing a spot are spread in a small circle so each can be tapped.
    const groups = new Map<string, Row[]>();
    for (const r of rows) {
      const k = `${(+r.lat).toFixed(4)},${(+r.lng).toFixed(4)}`;
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }

    for (const group of groups.values()) {
      group.forEach((r, i) => {
        const pin = document.createElement('div');
        pin.className = r.kind === 'toll' ? 'pin toll' : `pin st-${r.status}`;
        pin.dataset.id = r.id;
        pin.innerHTML = `${icon(r.kind)}<span class="lb">${escapeHtml(r.title)}</span>`;
        if (group.length > 1) {
          const a = -Math.PI / 2 + (2 * Math.PI * i) / group.length, rad = group.length > 3 ? 22 : 17;
          pin.style.setProperty('--dx', `${Math.round(Math.cos(a) * rad)}px`);
          pin.style.setProperty('--dy', `${Math.round(Math.sin(a) * rad)}px`);
        }
        const z = r.kind === 'toll' ? 1 : r.status === 'booked' ? 3 : r.status === 'opt' ? 1 : 2;
        const m = new AdvancedMarkerElement({ map, position: pos(r), content: pin, title: r.title, zIndex: z, gmpClickable: true });
        m.addEventListener('gmp-click', () => h.onPin(r.id));
        pin.addEventListener('pointerenter', () => h.onPinHover(r.id));
        pin.addEventListener('pointerleave', () => h.onPinHover(null));
        pins.set(r.id, { m, el: pin, z, day: +r.day });
      });
    }

    // P pins for places with a car park.
    for (const p of trip.places.values()) {
      if (!p.park_lat || !p.park_lng) continue;
      const pe = document.createElement('div');
      pe.className = 'pin park';
      pe.innerHTML = `<b>P</b><span class="lb">${escapeHtml(p.park_name)}</span>`;
      const days = [...new Set(rows.filter(r => r.place === p.id).map(r => +r.day))];
      parks.push({ m: new AdvancedMarkerElement({ map, position: { lat: +p.park_lat, lng: +p.park_lng }, content: pe, title: p.park_name, zIndex: 0 }), days });
    }

    // Day routes: straight between stops until the Routes API answers.
    for (const d of trip.days) {
      dayPaths.set(d.n, dayPoints(trip, d.n).map(pos));
      lines.set(d.n, new Polyline({
        map, path: dayPaths.get(d.n), strokeColor: DAY_COLOURS[(d.n - 1) % DAY_COLOURS.length], strokeOpacity: 0.9, strokeWeight: 4, zIndex: 1, clickable: false,
      }));
    }
  }
  build(trip);

  // The hop to the selected row: solid for drives, dotted for walks.
  // A white edge keeps it apart from the orange day routes.
  const hopEdge = new Polyline({ map, zIndex: 4, strokeColor: '#ffffff', strokeWeight: 9, strokeOpacity: 0.95, clickable: false });
  const hop = new Polyline({ map, zIndex: 5, strokeColor: '#f29a0d', strokeWeight: 5, strokeOpacity: 0.95, clickable: false });
  const dots: google.maps.IconSequence[] = [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeWeight: 5, strokeColor: '#f29a0d', scale: 2 }, offset: '0', repeat: '12px' }];

  const fitTo = (pts: LatLng[]) => {
    if (!pts.length) return;
    // A single spot would zoom all the way in.
    if (pts.every(p => p.lat === pts[0].lat && p.lng === pts[0].lng)) { map.setZoom(Math.max(map.getZoom() ?? 0, 14)); map.panTo(pts[0]); return; }
    const b = new core.LatLngBounds();
    for (const p of pts) b.extend(p);
    map.fitBounds(b, { top: 56, left: 40, right: 40, bottom: 40 + h.bottomInset() });
  };
  fitTo(rows.map(pos));

  const zoomClass = () => el.classList.toggle('zoomed', (map.getZoom() ?? 0) >= 12);
  map.addListener('zoom_changed', zoomClass);
  map.addListener('click', () => h.onMapClick());
  zoomClass();

  /* ---------- the map menu's options ---------- */
  // On phones the sheet covers the bottom, so Google's buttons go top right, under the menu button.
  const phone = matchMedia('(max-width: 899px)').matches;
  const at = { position: phone ? core.ControlPosition.RIGHT_TOP : core.ControlPosition.RIGHT_BOTTOM };
  let traffic: google.maps.TrafficLayer | null = null;
  let meMark: google.maps.marker.AdvancedMarkerElement | null = null;
  let meAcc: google.maps.Circle | null = null;
  let mePos: LatLng | null = null;
  let watchId: number | null = null;
  let centerSoon = false;
  let found: google.maps.marker.AdvancedMarkerElement | null = null;

  const panInView = (p: LatLng, zoom: number) => {
    if ((map.getZoom() ?? 0) < zoom) map.setZoom(zoom);
    map.panTo(p);
    const inset = h.bottomInset();
    if (inset) map.panBy(0, inset / 2);
  };
  const centerOnMe = () => {
    if (mePos) { centerSoon = false; panInView(mePos, 15); } else centerSoon = true;
  };
  const locate = (on: boolean) => {
    if (on === (watchId !== null)) return;
    if (!on) {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null; mePos = null; centerSoon = false;
      if (meMark) meMark.map = null;
      meAcc?.setMap(null);
      h.onLocation('off');
      return;
    }
    if (!('geolocation' in navigator)) { h.onLocation('none'); return; }
    h.onLocation('wait');
    watchId = navigator.geolocation.watchPosition(p => {
      mePos = { lat: p.coords.latitude, lng: p.coords.longitude };
      if (!meMark) {
        const dot = document.createElement('div');
        dot.className = 'me';
        meMark = new AdvancedMarkerElement({ content: dot, zIndex: 20, title: 'You are here' });
      }
      meMark.position = mePos;
      meMark.map = map;
      meAcc ??= new Circle({ clickable: false, strokeOpacity: 0, fillColor: '#1a73e8', fillOpacity: 0.12, zIndex: 0 });
      meAcc.setCenter(mePos);
      meAcc.setRadius(p.coords.accuracy);
      meAcc.setMap(p.coords.accuracy < 3000 ? map : null);
      h.onLocation('on');
      if (centerSoon) centerOnMe();
    }, e => {
      if (e.code === e.PERMISSION_DENIED) { locate(false); h.onLocation('denied'); } else if (!mePos) h.onLocation('none');
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
  };

  let sel: string | null = null;
  let hov: string | null = null;
  let day: number | null = null;
  let hidden = new Set<number>();

  /** Hidden days lose their line and pins. The selected pin always shows. */
  const applyHidden = () => {
    for (const [n, l] of lines) l.setMap(hidden.has(n) ? null : map);
    for (const [n, ws] of walks) for (const w of ws) w.setMap(hidden.has(n) ? null : map);
    for (const [id, p] of pins) { const on = !hidden.has(p.day) || id === sel; if ((p.m.map != null) !== on) p.m.map = on ? map : null; }
    for (const p of parks) { const on = p.days.some(n => !hidden.has(n)); if ((p.m.map != null) !== on) p.m.map = on ? map : null; }
  };
  const shownRows = () => rows.filter(r => !hidden.has(+r.day));

  /** Walks drawn dashed in their day's colour, faded like the day's route when another day is shown. */
  const walkIcons = (colour: string, opacity: number, weight: number): google.maps.IconSequence[] =>
    [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: opacity, strokeWeight: weight, strokeColor: colour, scale: 2 }, offset: '0', repeat: '10px' }];
  const styleLines = () => {
    for (const [n, l] of lines) {
      const on = day === null || n === day;
      l.setOptions({ strokeWeight: day === n ? 6 : on ? 4 : 2, strokeOpacity: on ? 0.9 : 0.3, zIndex: day === n ? 3 : 1 });
    }
    for (const [n, ws] of walks) {
      const on = day === null || n === day;
      const c = DAY_COLOURS[(n - 1) % DAY_COLOURS.length];
      for (const w of ws) w.setOptions({ icons: walkIcons(c, on ? 0.95 : 0.3, day === n ? 4 : on ? 3 : 2), zIndex: day === n ? 3 : 2 });
    }
  };

  const api: TripMap = {
    select(id, pan) {
      if (sel) { const p = pins.get(sel); if (p) { p.el.classList.remove('on'); p.m.zIndex = p.z; } }
      sel = id;
      applyHidden();
      const p = id ? pins.get(id) : undefined;
      if (!p) return;
      p.el.classList.add('on');
      p.m.zIndex = 10;
      if (pan) {
        if ((map.getZoom() ?? 0) < 12) map.setZoom(13);
        map.panTo(p.m.position as LatLng);
        const inset = h.bottomInset();
        if (inset) map.panBy(0, inset / 2);
      }
    },
    hover(id) {
      if (hov) pins.get(hov)?.el.classList.remove('hov');
      hov = id;
      if (id) pins.get(id)?.el.classList.add('hov');
    },
    setDay(n, fit) {
      day = n;
      styleLines();
      if (fit) fitTo(n === null ? (shownRows().length ? shownRows() : rows).map(pos) : dayPaths.get(n) ?? []);
      h.onDay(n);
    },
    day: () => day,
    setRoutes(plan, res) {
      // The walks and metro rides of every day, from the go lines not by car.
      for (const ws of walks.values()) for (const w of ws) w.setMap(null);
      walks.clear();
      for (const key of new Set(plan.go.values())) {
        const s = plan.segs.get(key);
        if (!s?.walk || !s.to.day) continue;
        const n = +s.to.day;
        const r = res.get(key);
        const w = new Polyline({ path: r?.path.length ? r.path : [pos(s.from), pos(s.to)], strokeOpacity: 0, clickable: false, zIndex: 2 });
        walks.set(n, [...(walks.get(n) ?? []), w]);
      }
      // Cable car rides: a straight dashed line between the stations.
      for (const c of plan.cable) {
        const w = new Polyline({ path: [pos(c.from), pos(c.to)], strokeOpacity: 0, clickable: false, zIndex: 2 });
        walks.set(c.day, [...(walks.get(c.day) ?? []), w]);
      }
      styleLines();
      applyHidden();
      for (const [n, keys] of plan.days) {
        const path: LatLng[] = [];
        for (const k of keys) {
          const s = plan.segs.get(k)!;
          const r = res.get(k);
          path.push(...(r?.path.length ? r.path : [pos(s.from), pos(s.to)]));
        }
        if (path.length) { dayPaths.set(n, path); lines.get(n)?.setPath(path); }
      }
    },
    showHop(path, walk) {
      hop.setPath(path ?? []);
      hopEdge.setPath(walk ? [] : path ?? []);
      hop.setOptions(walk ? { strokeOpacity: 0, icons: dots } : { strokeOpacity: 0.95, icons: [] });
    },
    fitTo,
    setTrip(t) {
      build(t);
      styleLines();
      applyHidden();
      const was = sel;
      sel = null;
      if (was) api.select(was, false);
    },
    setHidden(days) {
      hidden = new Set(days);
      applyHidden();
    },
    setOpts(o) {
      map.setMapTypeId(o.style === 'satellite' ? 'hybrid' : o.style === 'terrain' ? 'terrain' : 'roadmap');
      if (o.traffic) traffic ??= new TrafficLayer();
      traffic?.setMap(o.traffic ? map : null);
      map.setOptions({
        clickableIcons: o.places,
        headingInteractionEnabled: o.tilt, tiltInteractionEnabled: o.tilt,
        rotateControl: o.tilt, rotateControlOptions: at,
        streetViewControl: o.street, streetViewControlOptions: at,
        zoomControl: o.zoom && !phone, zoomControlOptions: at,
        scaleControl: o.scale && !phone,
      });
      if (!o.tilt) { map.setHeading(0); map.setTilt(0); }
      locate(o.me);
    },
    centerOnMe,
    showFound(p) {
      if (found) found.map = null;
      found = null;
      if (!p) return;
      const pin = document.createElement('div');
      pin.className = 'pin found';
      pin.innerHTML = `${icon('search')}<span class="lb">${escapeHtml(p.name)}</span>`;
      found = new AdvancedMarkerElement({ map, position: p, content: pin, title: p.name, zIndex: 15 });
      panInView(p, 15);
    },
    addTopRight(el) {
      // A negative index puts it before Google's own buttons in the same corner.
      Object.assign(el, { index: -1 });
      map.controls[core.ControlPosition.RIGHT_TOP].push(el);
    },
  };
  return api;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
