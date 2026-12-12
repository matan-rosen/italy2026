import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { MAP_ID, MAPS_KEY } from './config';
import { type Trip, type Row, dayPoints, hasCoords } from './data';
import { icon } from './icons';
import { type Station, stationsAlong } from './fuel';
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
  /** fuel stations within 1 km of the day routes */
  fuel: boolean;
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
export const MAP_OPTS: MapOpts = { style: 'map', me: false, traffic: false, fuel: false, places: false, tilt: false, street: false, zoom: false, scale: false };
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
  /** a tap on a fuel station, with the days whose route passes it */
  onFuel(s: Station, days: number[]): void;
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

  /** One pin per row with coordinates and per car park, with the days it belongs to. */
  const pins = new Map<string, { m: google.maps.marker.AdvancedMarkerElement; el: HTMLElement; z: number; days: number[]; at: LatLng }>();
  const dayPaths = new Map<number, LatLng[]>();
  const lines = new Map<number, google.maps.Polyline>();
  /** a white edge under each day's route, so a line that crosses another stays readable */
  const edges = new Map<number, google.maps.Polyline>();
  const walks = new Map<number, google.maps.Polyline[]>();

  /*
   * Every travel line is drawn a few pixels to the right of its direction of travel.
   * A road taken there and back shows two lines side by side. The shift is in pixels,
   * so the paths are worked out again when the zoom changes.
   */
  const shifted = new Map<google.maps.Polyline, { path: LatLng[]; off: number }>();
  const place = (pl: google.maps.Polyline, path: LatLng[], off: number) => {
    shifted.set(pl, { path, off });
    pl.setPath(offsetPath(path, off, map.getZoom() ?? 8));
  };
  const drop = (pl: google.maps.Polyline) => { pl.setMap(null); shifted.delete(pl); };
  const OFF_DAY = 4, OFF_WALK = 3;
  /** days whose whole route came back from the Routes API, so it follows the roads */
  const routed = new Set<number>();

  /** Pins, car parks and straight day lines for a version of the plan. */
  function build(trip: Trip) {
    for (const p of pins.values()) p.m.map = null;
    for (const l of [...lines.values(), ...edges.values()]) drop(l);
    pins.clear(); lines.clear(); edges.clear(); dayPaths.clear(); routed.clear();
    const planRows = trip.days.flatMap(d => d.rows).filter(hasCoords);
    // Car parks of places (places.csv) that are not a row of the plan get a pin too.
    const parkRows = [...trip.parks.values()].filter(r => r.id.startsWith('p-'));
    rows = [...planRows, ...parkRows];

    for (const r of rows) {
      const pin = document.createElement('div');
      pin.className = r.kind === 'toll' ? 'pin toll' : r.kind === 'park' ? `pin park st-${r.status}` : `pin st-${r.status}`;
      pin.dataset.id = r.id;
      pin.innerHTML = `${r.kind === 'park' ? '<b>P</b>' : icon(r.kind)}<span class="lb">${escapeHtml(r.title)}</span>`;
      const z = r.kind === 'toll' ? 1 : r.status === 'booked' ? 3 : r.status === 'opt' ? 1 : 2;
      const m = new AdvancedMarkerElement({ map, position: pos(r), content: pin, title: r.title, zIndex: z, gmpClickable: true });
      m.addEventListener('gmp-click', () => h.onPin(r.id));
      pin.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') h.onPinHover(r.id); });
      pin.addEventListener('pointerleave', () => h.onPinHover(null));
      const days = r.id.startsWith('p-') ? [...new Set(planRows.filter(x => x.place === r.place).map(x => +x.day))] : [+r.day];
      pins.set(r.id, { m, el: pin, z, days, at: pos(r) });
    }

    // Day routes: straight between stops until the Routes API answers.
    for (const d of trip.days) {
      dayPaths.set(d.n, dayPoints(trip, d.n).map(pos));
      const edge = new Polyline({ map, strokeColor: '#ffffff', strokeOpacity: 0.9, strokeWeight: 7, clickable: false });
      const line = new Polyline({ map, strokeColor: DAY_COLOURS[(d.n - 1) % DAY_COLOURS.length], strokeOpacity: 0.9, strokeWeight: 4, clickable: false });
      place(edge, dayPaths.get(d.n)!, OFF_DAY);
      place(line, dayPaths.get(d.n)!, OFF_DAY);
      edges.set(d.n, edge);
      lines.set(d.n, line);
    }
  }
  build(trip);

  // The hop to the selected row: solid for drives, dotted for walks.
  // A white edge keeps it apart from the orange day routes.
  const hopEdge = new Polyline({ map, zIndex: 60, strokeColor: '#ffffff', strokeWeight: 9, strokeOpacity: 0.95, clickable: false });
  const hop = new Polyline({ map, zIndex: 61, strokeColor: '#f29a0d', strokeWeight: 5, strokeOpacity: 0.95, clickable: false });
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

  const zoomClass = () => {
    el.classList.toggle('zoomed', (map.getZoom() ?? 0) >= 12);
    // Further out, fuel stations are small dots.
    el.classList.toggle('fz', (map.getZoom() ?? 0) >= 11);
  };
  map.addListener('zoom_changed', zoomClass);
  map.addListener('zoom_changed', () => {
    spread();
    const z = map.getZoom() ?? 8;
    for (const [pl, s] of shifted) pl.setPath(offsetPath(s.path, s.off, z));
  });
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

  /* ---------- fuel stations along the day routes, off until the map menu turns them on ---------- */
  const fuel = new Map<string, { m: google.maps.marker.AdvancedMarkerElement; el: HTMLElement; days: number[] }>();
  let fuelOn = false, fuelGen = 0, fuelTimer = 0;
  const fuelPin = (s: Station) => {
    const pin = document.createElement('div');
    pin.className = 'pin fuel';
    pin.innerHTML = `${icon('fuel')}<span class="lb">${escapeHtml(s.name)}</span>`;
    const m = new AdvancedMarkerElement({ position: s, content: pin, title: s.name, zIndex: 0, gmpClickable: true });
    m.addEventListener('gmp-click', () => h.onFuel(s, fuel.get(s.id)?.days ?? []));
    return { m, el: pin, days: [] as number[] };
  };
  /** Looks up the stations of every day that follows the roads, all days at once, and shows each day as it comes. */
  const loadFuel = async () => {
    const my = ++fuelGen;
    const got = new Map<string, number[]>();
    const add = (n: number, st: Station[]) => {
      for (const s of st) {
        got.set(s.id, [...(got.get(s.id) ?? []), n].sort((a, b) => a - b));
        const f = fuel.get(s.id) ?? fuelPin(s);
        // Until every day is in, a pin keeps the days it had.
        f.days = [...new Set([...f.days, ...got.get(s.id)!])];
        fuel.set(s.id, f);
      }
      applyHidden();
    };
    await Promise.all([...routed].map(async n => {
      try {
        const st = await stationsAlong(dayPaths.get(n) ?? [], MAPS_KEY);
        if (my === fuelGen && fuelOn) add(n, st);
      } catch { /* that day shows no stations this time */ }
    }));
    if (my !== fuelGen || !fuelOn) return;
    // Every day is in: stations no route passes any more go, the rest keep only their days.
    for (const [id, f] of fuel) {
      const days = got.get(id);
      if (days) f.days = days; else { f.m.map = null; fuel.delete(id); }
    }
    applyHidden();
  };
  /** The routes come in a few at a time: look up the stations once they have settled. */
  const refreshFuel = () => {
    clearTimeout(fuelTimer);
    if (fuelOn) fuelTimer = window.setTimeout(loadFuel, 700);
  };

  /** Hidden days lose their line and pins. The selected pin always shows. */
  const applyHidden = () => {
    for (const [n, l] of lines) l.setMap(hidden.has(n) ? null : map);
    for (const [n, l] of edges) l.setMap(hidden.has(n) ? null : map);
    for (const [n, ws] of walks) for (const w of ws) w.setMap(hidden.has(n) ? null : map);
    for (const [id, p] of pins) { const on = p.days.some(n => !hidden.has(n)) || id === sel; if ((p.m.map != null) !== on) p.m.map = on ? map : null; }
    for (const [id, f] of fuel) { const on = (fuelOn && f.days.some(n => !hidden.has(n))) || `g-${id}` === sel; if ((f.m.map != null) !== on) f.m.map = on ? map : null; }
    spread();
  };

  /**
   * Pins that would cover each other at this zoom spread in a ring around their middle,
   * each label on the outside: right, left, above or below its pin.
   */
  const spread = () => {
    const zoom = map.getZoom() ?? 8;
    const scale = 256 * 2 ** zoom;
    // Labels show from zoom 12. Further out only pins on almost the same spot spread,
    // so the whole trip keeps every pin where it is.
    const near = zoom >= 12 ? 30 : 6;
    const px = (p: LatLng) => {
      const s = Math.sin((p.lat * Math.PI) / 180);
      return { x: ((p.lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
    };
    const vis = [...pins.values()].filter(p => p.m.map).map(p => ({ p, ...px(p.at) }));
    const up = vis.map((_, i) => i);
    const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
    for (let i = 0; i < vis.length; i++)
      for (let j = i + 1; j < vis.length; j++)
        if (Math.hypot(vis[i].x - vis[j].x, vis[i].y - vis[j].y) < near) up[root(i)] = root(j);
    const groups = new Map<number, typeof vis>();
    vis.forEach((v, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), v]));
    for (const g of groups.values()) {
      const cx = g.reduce((a, v) => a + v.x, 0) / g.length, cy = g.reduce((a, v) => a + v.y, 0) / g.length;
      const rad = g.length === 1 ? 0 : g.length === 2 ? 18 : g.length <= 4 ? 22 : Math.min(60, 14 + g.length * 3);
      // Keep the ring in the order the pins lie around the middle, starting from the top.
      g.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
      g.forEach((v, i) => {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / g.length;
        const dx = g.length === 1 ? 0 : cx + Math.cos(a) * rad - v.x, dy = g.length === 1 ? 0 : cy + Math.sin(a) * rad - v.y;
        v.p.el.style.setProperty('--dx', `${Math.round(dx)}px`);
        v.p.el.style.setProperty('--dy', `${Math.round(dy)}px`);
        const c = Math.cos(a), side = g.length === 1 || c > 0.38 ? 'r' : c < -0.38 ? 'l' : Math.sin(a) < 0 ? 't' : 'b';
        v.p.el.classList.remove('lb-l', 'lb-t', 'lb-b');
        if (side !== 'r') v.p.el.classList.add(`lb-${side}`);
      });
    }
  };
  spread();
  const shownRows = () => rows.filter(r => !hidden.has(+r.day));

  /** Walks drawn dashed in their day's colour, faded like the day's route when another day is shown. */
  const walkIcons = (colour: string, opacity: number, weight: number): google.maps.IconSequence[] =>
    [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: opacity, strokeWeight: weight, strokeColor: colour, scale: 2 }, offset: '0', repeat: '10px' }];
  const styleLines = () => {
    // Each day sits on its own white edge; later days over earlier ones, the chosen day over all.
    for (const [n, l] of lines) {
      const on = day === null || n === day;
      const w = day === n ? 6 : on ? 4 : 2, z = day === n ? 40 : 2 * n;
      l.setOptions({ strokeWeight: w, strokeOpacity: on ? 0.9 : 0.3, zIndex: z + 1 });
      edges.get(n)?.setOptions({ strokeWeight: w + 3, strokeOpacity: on ? 0.9 : 0.25, zIndex: z });
    }
    for (const [n, ws] of walks) {
      const on = day === null || n === day;
      const c = DAY_COLOURS[(n - 1) % DAY_COLOURS.length];
      for (const w of ws) w.setOptions({ icons: walkIcons(c, on ? 0.95 : 0.3, day === n ? 4 : on ? 3 : 2), zIndex: day === n ? 43 : 30 });
    }
  };

  const api: TripMap = {
    select(id, pan) {
      if (sel) { const p = pins.get(sel); if (p) { p.el.classList.remove('on'); p.m.zIndex = p.z; } }
      if (sel?.startsWith('g-')) { const f = fuel.get(sel.slice(2)); if (f) { f.el.classList.remove('on'); f.m.zIndex = 0; } }
      sel = id;
      applyHidden();
      const p = id ? pins.get(id) ?? fuel.get(id.slice(2)) : undefined;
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
      for (const ws of walks.values()) for (const w of ws) drop(w);
      walks.clear();
      for (const key of new Set(plan.go.values())) {
        const s = plan.segs.get(key);
        if (!s?.walk || !s.to.day) continue;
        const n = +s.to.day;
        const r = res.get(key);
        const w = new Polyline({ strokeOpacity: 0, clickable: false });
        place(w, r?.path.length ? r.path : [pos(s.from), pos(s.to)], OFF_WALK);
        walks.set(n, [...(walks.get(n) ?? []), w]);
      }
      // Cable car rides: a straight dashed line between the stations.
      for (const c of plan.cable) {
        const w = new Polyline({ strokeOpacity: 0, clickable: false });
        place(w, [pos(c.from), pos(c.to)], OFF_WALK);
        walks.set(c.day, [...(walks.get(c.day) ?? []), w]);
      }
      styleLines();
      applyHidden();
      for (const [n, keys] of plan.days) {
        const path: LatLng[] = [];
        let roads = true;
        for (const k of keys) {
          const s = plan.segs.get(k)!;
          const r = res.get(k);
          if (!r?.path.length) roads = false;
          path.push(...(r?.path.length ? r.path : [pos(s.from), pos(s.to)]));
        }
        if (roads && path.length) routed.add(n); else routed.delete(n);
        if (path.length) {
          dayPaths.set(n, path);
          const l = lines.get(n), e = edges.get(n);
          if (l) place(l, path, OFF_DAY);
          if (e) place(e, path, OFF_DAY);
        }
      }
      refreshFuel();
    },
    showHop(path, walk) {
      place(hop, path ?? [], walk ? OFF_WALK : OFF_DAY);
      place(hopEdge, walk ? [] : path ?? [], OFF_DAY);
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
      if (o.fuel !== fuelOn) {
        fuelOn = o.fuel;
        if (fuelOn) loadFuel(); else { fuelGen++; clearTimeout(fuelTimer); }
        applyHidden();
      }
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

/**
 * A path moved `off` pixels to the right of its direction of travel at a zoom level,
 * in Web Mercator pixels. Points closer than 2 px are merged first, so small wiggles
 * in a road do not make the shifted line jagged.
 */
export function offsetPath(path: LatLng[], off: number, zoom: number): LatLng[] {
  if (path.length < 2 || !off) return path;
  const scale = 256 * 2 ** zoom;
  const pts: [number, number][] = [];
  for (const p of path) {
    const s = Math.sin((p.lat * Math.PI) / 180);
    const q: [number, number] = [((p.lng + 180) / 360) * scale, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale];
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= 2) pts.push(q);
  }
  const end = path[path.length - 1];
  if (pts.length < 2) return path;
  // The last point stays the true end, even when it was close to the one before.
  const s = Math.sin((end.lat * Math.PI) / 180);
  pts[pts.length - 1] = [((end.lng + 180) / 360) * scale, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale];
  // The right-hand normal of each segment, with y pointing down the screen.
  const nrm = pts.slice(1).map((q, i) => {
    const dx = q[0] - pts[i][0], dy = q[1] - pts[i][1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l] as [number, number];
  });
  return pts.map((p, i) => {
    const a = nrm[Math.max(0, i - 1)], b = nrm[Math.min(nrm.length - 1, i)];
    let mx = a[0] + b[0], my = a[1] + b[1];
    const ml = Math.hypot(mx, my);
    if (ml < 1e-6) { mx = b[0]; my = b[1]; } else { mx /= ml; my /= ml; }
    // A sharp bend needs a longer shift at its corner, up to twice the offset.
    const k = off / Math.max(0.5, mx * a[0] + my * a[1]);
    const x = p[0] + mx * k, y = p[1] + my * k;
    return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / scale))) * 180) / Math.PI, lng: (x / scale) * 360 - 180 };
  });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
