/** Phone bottom sheet with snap points at 25%, 55% and 92% of the screen height. */
export const SNAPS = [25, 55, 92];

export interface Sheet {
  snap(pct: number): void;
  /** the current height in percent of the screen */
  pct(): number;
  /** pixels of the map the sheet covers, 0 on desktop */
  inset(): number;
  isPhone(): boolean;
}

/**
 * The sheet moves with a drag on the handle, or with a vertical swipe anywhere on it
 * while it is below the top. At the top the list scrolls, and a pull down from the
 * start of the list moves the sheet down.
 */
export function initSheet(sheet: HTMLElement, grab: HTMLElement, list: HTMLElement): Sheet {
  const phone = matchMedia('(max-width: 899px)');
  const top = SNAPS[SNAPS.length - 1];
  let cur = SNAPS[0];
  // Below the top the sheet takes every vertical swipe (touch-action none in the CSS).
  // At the top the list scrolls, and a pull down from its start moves the sheet (pan-down only).
  const set = (pct: number) => { cur = pct; sheet.style.setProperty('--sheet', String(pct)); sheet.classList.toggle('full', pct >= top); };
  set(cur);
  const atStart = () => sheet.classList.toggle('atstart', list.scrollTop <= 0);
  list.addEventListener('scroll', atStart, { passive: true });
  atStart();

  let startY = 0, startPct = cur, lastY = 0, lastT = 0, vel = 0;
  const vh = () => window.innerHeight / 100;

  const begin = (y: number, t: number) => { startY = lastY = y; startPct = cur; lastT = t; vel = 0; sheet.classList.add('drag'); };
  const follow = (y: number, t: number) => {
    const dt = t - lastT;
    if (dt > 0) vel = (y - lastY) / dt;
    lastY = y; lastT = t;
    set(Math.min(96, Math.max(12, startPct - (y - startY) / vh())));
  };
  /** Settles on a snap point. A tap on the handle steps up, and from the top back down. */
  const release = (tap: boolean) => {
    sheet.classList.remove('drag');
    let target: number;
    if (tap) {
      target = SNAPS[(SNAPS.indexOf(startPct) + 1) % SNAPS.length];
    } else if (Math.abs(vel) > 0.5) {
      const i = SNAPS.findIndex(s => s >= startPct);
      target = vel < 0 ? SNAPS[Math.min(SNAPS.length - 1, Math.max(0, i) + 1)] : SNAPS[Math.max(0, i - 1)];
      if (vel < 0 && cur > target) target = top;
    } else {
      target = SNAPS.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a));
    }
    set(target);
  };

  // The handle: mouse and pen, and touch too (it never scrolls).
  let grabbing = false;
  grab.addEventListener('pointerdown', e => {
    if (!phone.matches) return;
    grabbing = true;
    begin(e.clientY, e.timeStamp);
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', e => { if (grabbing) follow(e.clientY, e.timeStamp); });
  const grabUp = () => { if (!grabbing) return; grabbing = false; release(Math.abs(lastY - startY) <= 6); };
  grab.addEventListener('pointerup', grabUp);
  grab.addEventListener('pointercancel', grabUp);

  // The rest of the sheet: touch only, deciding on the first few pixels between moving the sheet and scrolling.
  let mode: 'wait' | 'sheet' | 'scroll' = 'scroll', tx = 0, ty = 0;
  sheet.addEventListener('touchstart', e => {
    if (!phone.matches || e.touches.length !== 1 || grab.contains(e.target as Node)) { mode = 'scroll'; return; }
    mode = 'wait';
    tx = e.touches[0].clientX; ty = e.touches[0].clientY;
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (mode === 'scroll') return;
    const t = e.touches[0];
    if (mode === 'wait') {
      const dx = t.clientX - tx, dy = t.clientY - ty;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) {
        // Where pan-down is not supported, keep the list from starting its own pull at the top.
        if (cur >= top && dy > 0 && list.scrollTop <= 0) e.preventDefault();
        return;
      }
      const up = dy < 0;
      mode = Math.abs(dy) > Math.abs(dx) && (cur < top || (!up && list.scrollTop <= 0)) ? 'sheet' : 'scroll';
      if (mode === 'scroll') return;
      begin(ty, e.timeStamp);
    }
    e.preventDefault();
    follow(t.clientY, e.timeStamp);
  }, { passive: false });
  const touchEnd = () => { if (mode === 'sheet') release(false); mode = 'scroll'; };
  sheet.addEventListener('touchend', touchEnd);
  sheet.addEventListener('touchcancel', touchEnd);

  // Scrolling the list from the smallest size opens the sheet further.
  list.addEventListener('wheel', e => { if (phone.matches && cur === SNAPS[0] && e.deltaY > 0) set(SNAPS[1]); }, { passive: true });

  return {
    snap: set,
    pct: () => cur,
    inset: () => (phone.matches ? (cur / 100) * window.innerHeight : 0),
    isPhone: () => phone.matches,
  };
}
