import { type Row, hasCoords } from './data';
import { esc } from './list';
import { icon } from './icons';

/** One photo from Google Maps, with the person Google says took it. */
export interface Photo { uri: string; by: string }

const CACHE = 'italy2026.photos.v1';
/** Google's photo addresses last a while; look again after a week. */
const TTL = 7 * 24 * 3600 * 1000;
const MAX = 6;

type Cache = Record<string, { at: number; photos: Photo[] }>;
const read = (): Cache => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
const cacheKey = (r: Row) => `${r.query || r.title}@${r.lat},${r.lng}`;

/** Photos already fetched for a row, or undefined when they still need fetching. */
export function cachedPhotos(r: Row): Photo[] | undefined {
  const c = read()[cacheKey(r)];
  return c && Date.now() - c.at < TTL ? c.photos : undefined;
}

const pending = new Map<string, Promise<Photo[]>>();

/** Finds the row's place on Google Maps and the addresses of its first photos. */
export function fetchPhotos(r: Row, key: string): Promise<Photo[]> {
  const k = cacheKey(r);
  const have = cachedPhotos(r);
  if (have) return Promise.resolve(have);
  if (!pending.has(k)) pending.set(k, load(r, key).finally(() => pending.delete(k)));
  return pending.get(k)!;
}

async function load(r: Row, key: string): Promise<Photo[]> {
  if (!key || !hasCoords(r)) return [];
  // The key allows only this site's pages: send the full page address, as for the routes.
  const init = { referrerPolicy: 'no-referrer-when-downgrade' as const };
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    ...init, method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.photos' },
    body: JSON.stringify({
      textQuery: r.query || r.title, maxResultCount: 1, languageCode: 'en',
      locationBias: { circle: { center: { latitude: +r.lat, longitude: +r.lng }, radius: 500 } },
    }),
  });
  if (!res.ok) throw new Error(`Places ${res.status}`);
  const shots = ((await res.json()).places?.[0]?.photos ?? []) as { name: string; authorAttributions?: { displayName?: string }[] }[];
  const photos = (await Promise.all(shots.slice(0, MAX).map(async p => {
    const m = await fetch(`https://places.googleapis.com/v1/${p.name}/media?maxWidthPx=900&skipHttpRedirect=true&key=${encodeURIComponent(key)}`, init);
    if (!m.ok) return null;
    const uri = (await m.json()).photoUri as string | undefined;
    return uri ? { uri, by: p.authorAttributions?.[0]?.displayName ?? '' } : null;
  }))).filter((p): p is Photo => !!p);
  const c = read();
  c[cacheKey(r)] = { at: Date.now(), photos };
  try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* full: show them this time only */ }
  return photos;
}

/** The carousel: photos side by side, swiped on phones, arrows on a computer. */
export function photosHtml(r: Row, photos: Photo[]): string {
  if (!photos.length) return '';
  return `<div class="phs" tabindex="0" aria-label="Photos of ${esc(r.title)} from Google Maps">${photos.map((p, i) =>
    `<figure><img src="${esc(p.uri)}" alt="${esc(r.title)}, photo ${i + 1} of ${photos.length}" loading="${i ? 'lazy' : 'eager'}" referrerpolicy="no-referrer">`
    + `${p.by ? `<figcaption>Photo: ${esc(p.by)}</figcaption>` : ''}</figure>`).join('')}</div>`
    + (photos.length > 1 ? `<button class="phb prev" type="button" data-ph="-1" aria-label="Previous photo">${icon('chev')}</button>`
      + `<button class="phb next" type="button" data-ph="1" aria-label="Next photo">${icon('chev')}</button>` : '');
}

/**
 * Fills the photo box of a details view: at once from the cache, otherwise once Google answers.
 * No photos, no key or no connection: the box goes away.
 */
export function fillPhotos(root: HTMLElement, r: Row, key: string) {
  const box = root.querySelector<HTMLElement>(`.ph[data-photos="${CSS.escape(r.id)}"]`);
  if (!box) return;
  const put = (photos: Photo[]) => {
    if (!box.isConnected) return;
    const html = photosHtml(r, photos);
    if (html) { box.innerHTML = html; box.classList.remove('wait'); } else box.remove();
  };
  const have = cachedPhotos(r);
  if (have) { put(have); return; }
  if (!navigator.onLine) { box.remove(); return; }
  fetchPhotos(r, key).then(put, () => box.isConnected && box.remove());
}

/** The arrows move one photo at a time. */
export function stepPhotos(btn: HTMLElement) {
  const track = btn.parentElement?.querySelector<HTMLElement>('.phs');
  const fig = track?.querySelector<HTMLElement>('figure');
  if (!track || !fig) return;
  track.scrollBy({ left: +btn.dataset.ph! * (fig.offsetWidth + 8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
