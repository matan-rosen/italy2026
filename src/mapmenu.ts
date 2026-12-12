import { autocomplete, getPlace } from './addstop';
import { MAPS_KEY } from './config';
import { icon } from './icons';
import { esc } from './list';
import { MAP_OPTS, type LocState, type MapOpts, type MapStyle } from './map';

const KEY = 'italy2026.mapopts';

export function loadMapOpts(): MapOpts {
  try { return { ...MAP_OPTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...MAP_OPTS }; }
}
const saveMapOpts = (o: MapOpts) => localStorage.setItem(KEY, JSON.stringify(o));

type Switch = Exclude<keyof MapOpts, 'style'>;
const STYLES: [MapStyle, string][] = [['map', 'Map'], ['satellite', 'Satellite'], ['terrain', 'Terrain']];
const SWITCHES: [Switch, string, string, boolean?][] = [
  ['traffic', 'Traffic', 'Live traffic on the roads'],
  ['fuel', 'Fuel stations', 'Within 1 km of the driving routes'],
  ['places', 'Google places', 'Tap a shop or restaurant on the map for its details'],
  ['tilt', 'Tilt and rotate', 'Turn and tilt with two fingers, with a compass to reset'],
  ['street', 'Street View', 'Drag the little person onto a road'],
  ['zoom', 'Zoom buttons', 'Plus and minus on the map', true],
  ['scale', 'Scale bar', 'Distances at the bottom of the map', true],
];
const LOC: Record<LocState, string> = {
  off: 'A blue dot where you are',
  wait: 'Finding you',
  on: 'Showing where you are',
  denied: 'Location is blocked for this site. Allow it in the browser settings, then try again.',
  none: 'Your location is not available right now',
};

export interface MapMenuCtx {
  opts: MapOpts;
  apply(o: MapOpts): void;
  centerOnMe(): void;
  showFound(p: { lat: number; lng: number; name: string } | null): void;
  isPhone(): boolean;
  onOpen(): void;
}

/** The map button and its menu: search, map style, your location and Google's layers and buttons. */
export function mountMapMenu(host: HTMLElement, ctx: MapMenuCtx) {
  let opts = ctx.opts;
  let loc: LocState = 'off';
  let found = '';
  let session = '';
  let timer = 0;
  let closedAt = 0;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mapbtn';
  btn.setAttribute('aria-label', 'Map options');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'mapmenu');
  btn.innerHTML = icon('layers');

  const panel = document.createElement('section');
  panel.className = 'mapmenu';
  panel.id = 'mapmenu';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Map options');
  host.append(panel);

  const sw = (k: Switch, label: string, sub: string) =>
    `<label class="msw"><span><b>${label}</b><small${k === 'me' ? ' class="loc"' : ''}>${esc(sub)}</small></span>`
    + `<input type="checkbox" role="switch" data-opt="${k}"${opts[k] ? ' checked' : ''}></label>`;

  const render = () => {
    const desk = !ctx.isPhone();
    panel.innerHTML = `<div class="srch">${icon('search')}<input type="search" placeholder="Search the map" aria-label="Search the map" autocomplete="off" enterkeyhint="search"></div>`
      + '<ul class="res" hidden></ul>'
      + (found ? `<p class="fnd"><span>${esc(found)}</span><button type="button" class="lnk" data-clearfound>Clear</button></p>` : '')
      + `<div class="seg" role="radiogroup" aria-label="Map style">${STYLES.map(([k, t]) => `<button type="button" role="radio" aria-checked="${opts.style === k}" data-style="${k}">${t}</button>`).join('')}</div>`
      + sw('me', 'My location', LOC[loc])
      + (opts.me && loc === 'on' ? `<button type="button" class="go" data-center>${icon('locate')}Go to my location</button>` : '')
      + SWITCHES.filter(([, , , d]) => !d || desk).map(([k, l, s]) => sw(k, l, s)).join('');
  };

  const open = () => {
    render();
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    ctx.onOpen();
  };
  const close = () => {
    if (panel.hidden) return false;
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    closedAt = Date.now();
    return true;
  };
  const set = (o: MapOpts) => { opts = o; saveMapOpts(o); ctx.apply(o); };

  btn.addEventListener('click', () => { if (!close()) open(); });

  panel.addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    const k = t.dataset.opt as Switch | undefined;
    if (!k) return;
    set({ ...opts, [k]: t.checked });
    if (k === 'me' && t.checked) ctx.centerOnMe();
  });

  panel.addEventListener('click', async e => {
    const t = e.target as HTMLElement;
    const st = t.closest<HTMLElement>('[data-style]');
    if (st) {
      set({ ...opts, style: st.dataset.style as MapStyle });
      panel.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-checked', String(b === st)));
      return;
    }
    if (t.closest('[data-center]')) { ctx.centerOnMe(); close(); return; }
    if (t.closest('[data-clearfound]')) { found = ''; ctx.showFound(null); render(); return; }
    const pick = t.closest<HTMLButtonElement>('[data-place]');
    if (pick) {
      pick.setAttribute('aria-busy', 'true');
      try {
        const p = await getPlace(MAPS_KEY, pick.dataset.place!, session);
        session = '';
        if (!p.location) throw new Error('no location');
        found = p.displayName?.text ?? pick.dataset.name ?? '';
        ctx.showFound({ lat: p.location.latitude, lng: p.location.longitude, name: found });
        close();
      } catch {
        pick.removeAttribute('aria-busy');
        const res = panel.querySelector<HTMLElement>('.res');
        if (res) res.innerHTML = '<li class="mute">That place could not be loaded. Try again.</li>';
      }
    }
  });

  panel.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.type !== 'search') return;
    clearTimeout(timer);
    const q = t.value.trim();
    const res = panel.querySelector<HTMLElement>('.res')!;
    if (q.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
    timer = window.setTimeout(async () => {
      if (!navigator.onLine) { res.hidden = false; res.innerHTML = '<li class="mute">Search needs a connection.</li>'; return; }
      session ||= crypto.randomUUID();
      try {
        const list = await autocomplete(MAPS_KEY, q, session);
        if (t.value.trim() !== q) return;
        res.hidden = false;
        res.innerHTML = list.length
          ? list.slice(0, 5).map(r => `<li><button type="button" data-place="${esc(r.id)}" data-name="${esc(r.main)}"><b>${esc(r.main)}</b><small>${esc(r.sub)}</small></button></li>`).join('')
          : '<li class="mute">Nothing found.</li>';
      } catch {
        res.hidden = false;
        res.innerHTML = '<li class="mute">Search did not work. Try again.</li>';
      }
    }, 300);
  });

  // A tap outside closes the menu, and that tap does nothing else on the map.
  document.addEventListener('pointerdown', e => {
    const t = e.target as Node;
    if (!panel.hidden && !panel.contains(t) && !btn.contains(t)) close();
  }, true);

  return {
    button: btn,
    close,
    /** true right after a tap outside closed the menu */
    justClosed: () => Date.now() - closedAt < 500,
    setLocation(s: LocState) {
      loc = s;
      if (s === 'denied' && opts.me) { opts = { ...opts, me: false }; saveMapOpts(opts); }
      if (panel.hidden) return;
      const top = panel.scrollTop;
      const q = panel.querySelector<HTMLInputElement>('input[type=search]');
      // Keep what is typed in the search box.
      if (q && document.activeElement === q) { const small = panel.querySelector('.loc'); if (small) small.textContent = LOC[s]; return; }
      render();
      panel.scrollTop = top;
    },
  };
}
