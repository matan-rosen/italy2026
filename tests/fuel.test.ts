import { describe, expect, it } from 'vitest';
import { distToPath, encodePolyline, fuelRow, metres, parts, thin } from '../src/fuel';

describe('fuel stations', () => {
  it('encodes a polyline as Google does', () => {
    // The example in Google's polyline format docs.
    expect(encodePolyline([{ lat: 38.5, lng: -120.2 }, { lat: 40.7, lng: -120.95 }, { lat: 43.252, lng: -126.453 }]))
      .toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  });

  it('measures the distance to a route', () => {
    // A road going east along a parallel near Bolzano.
    const road = [{ lat: 46.5, lng: 11.3 }, { lat: 46.5, lng: 11.4 }];
    // 0.009 degrees of latitude is about 1 km.
    expect(distToPath({ lat: 46.509, lng: 11.35 }, road)).toBeGreaterThan(990);
    expect(distToPath({ lat: 46.509, lng: 11.35 }, road)).toBeLessThan(1010);
    expect(distToPath({ lat: 46.5, lng: 11.35 }, road)).toBeLessThan(1);
    // Past the end, the distance is to the end point.
    expect(Math.round(distToPath({ lat: 46.5, lng: 11.41 }, road))).toBe(Math.round(metres({ lat: 46.5, lng: 11.4 }, { lat: 46.5, lng: 11.41 })));
  });

  it('thins a path and cuts it into parts that join up', () => {
    const path = Array.from({ length: 1001 }, (_, i) => ({ lat: 46, lng: 11 + i * 0.001 }));
    const t = thin(path, 150);
    expect(t[0]).toEqual(path[0]);
    expect(t[t.length - 1]).toEqual(path[1000]);
    // Points 77 m apart: every second one stays.
    expect(t.length).toBe(501);
    const ps = parts(t, 20);
    // About 77 km east to west, so four parts of 20 km.
    expect(ps.length).toBe(4);
    for (let i = 1; i < ps.length; i++) expect(ps[i][0]).toEqual(ps[i - 1][ps[i - 1].length - 1]);
  });

  it('makes a card row that is not a plan stop', () => {
    const r = fuelRow({ id: 'abc', name: 'Eni', addr: 'Via Roma 1, Trento', lat: 46.07, lng: 11.12, m: 437 }, ['Sat 19 Dec']);
    expect(r.id).toBe('g-abc');
    expect(r.kind).toBe('fuel');
    expect(r.day).toBe('');
    expect(r.note).toBe('440 m from the route, Sat 19 Dec');
    expect(r.query).toBe('Eni, Via Roma 1, Trento');
    expect(fuelRow({ id: 'x', name: 'Q8', addr: '', lat: 46, lng: 11, m: 12 }, []).note).toBe('On the route');
  });
});
