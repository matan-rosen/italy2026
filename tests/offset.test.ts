import { describe, expect, it } from 'vitest';
import { offsetPath } from '../src/map';

describe('lines side by side', () => {
  const east = [{ lat: 46, lng: 11 }, { lat: 46, lng: 11.01 }];
  it('moves a line to the right of its direction: south when going east', () => {
    const o = offsetPath(east, 4, 14);
    expect(o[0].lat).toBeLessThan(46);
    expect(o[1].lat).toBeLessThan(46);
    expect(o[0].lng).toBeCloseTo(11, 6);
  });
  it('the way back lands on the other side, so the two do not overlap', () => {
    const back = offsetPath([...east].reverse(), 4, 14);
    expect(back[0].lat).toBeGreaterThan(46);
  });
  it('keeps the shift in pixels: smaller in degrees when zoomed in', () => {
    const d = (z: number) => 46 - offsetPath(east, 4, z)[0].lat;
    expect(d(16)).toBeCloseTo(d(14) / 4, 8);
  });
  it('leaves single points and a zero shift alone', () => {
    expect(offsetPath([east[0]], 4, 14)).toEqual([east[0]]);
    expect(offsetPath(east, 0, 14)).toEqual(east);
  });
});
