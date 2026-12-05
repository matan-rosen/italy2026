/** Phone bottom sheet with snap points at 25%, 55% and 92% of the screen height. */
export const SNAPS = [25, 55, 92];

export interface Sheet {
  snap(pct: number): void;
  /** pixels of the map the sheet covers, 0 on desktop */
  inset(): number;
  isPhone(): boolean;
}

export function initSheet(sheet: HTMLElement, grab: HTMLElement, list: HTMLElement): Sheet {
  const phone = matchMedia('(max-width: 899px)');
  let cur = SNAPS[0];
  const set = (pct: number) => { cur = pct; sheet.style.setProperty('--sheet', String(pct)); };
  set(cur);

  let startY = 0, startPct = cur, lastY = 0, lastT = 0, vel = 0, dragging = false;
  const vh = () => window.innerHeight / 100;

  const down = (e: PointerEvent) => {
    if (!phone.matches) return;
    dragging = true; startY = lastY = e.clientY; startPct = cur; lastT = e.timeStamp; vel = 0;
    sheet.classList.add('drag');
    grab.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const dt = e.timeStamp - lastT;
    if (dt > 0) vel = (e.clientY - lastY) / dt;
    lastY = e.clientY; lastT = e.timeStamp;
    set(Math.min(96, Math.max(12, startPct - (e.clientY - startY) / vh())));
  };
  const up = () => {
    if (!dragging) return;
    dragging = false;
    sheet.classList.remove('drag');
    const moved = Math.abs(lastY - startY) > 6;
    let target: number;
    if (!moved) {
      // A tap on the handle steps up, and from the top back down to the smallest.
      const i = SNAPS.indexOf(startPct);
      target = SNAPS[(i + 1) % SNAPS.length];
    } else if (Math.abs(vel) > 0.5) {
      const i = SNAPS.findIndex(s => s >= startPct);
      target = vel < 0 ? SNAPS[Math.min(SNAPS.length - 1, Math.max(0, i) + 1)] : SNAPS[Math.max(0, i - 1)];
      if (vel < 0 && cur > target) target = SNAPS[SNAPS.length - 1];
    } else {
      target = SNAPS.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a));
    }
    set(target);
  };
  grab.addEventListener('pointerdown', down);
  grab.addEventListener('pointermove', move);
  grab.addEventListener('pointerup', up);
  grab.addEventListener('pointercancel', up);

  // Scrolling the list from the smallest size opens the sheet further.
  list.addEventListener('wheel', e => { if (phone.matches && cur === SNAPS[0] && e.deltaY > 0) set(SNAPS[1]); }, { passive: true });

  return {
    snap: set,
    inset: () => (phone.matches ? (cur / 100) * window.innerHeight : 0),
    isPhone: () => phone.matches,
  };
}
