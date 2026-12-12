import {
  Plane, TrainFront, Car, BedDouble, Utensils, Coffee, Landmark, Church, Pyramid, TreePine,
  MountainSnow, Waves, Milk, Ticket, Footprints, CableCar, TrainFrontTunnel, Castle, Wine, ChevronDown, SquareParking, X, MapPin, ListChecks, Settings,
  ChevronsDownUp, ChevronsUpDown, Euro, Layers, Search, LocateFixed, Fuel,
  type IconNode,
} from 'lucide';

/** Row kinds (stops.csv `kind`) to Lucide icons, as in the reference page. */
const ICONS: Record<string, IconNode> = {
  plane: Plane, train: TrainFront, car: Car, bed: BedDouble, food: Utensils, cafe: Coffee,
  museum: Landmark, church: Church, ruins: Pyramid, market: TreePine, view: MountainSnow,
  spa: Waves, farm: Milk, activity: Ticket, walk: Footprints, cable: CableCar, metro: TrainFrontTunnel, castle: Castle, wine: Wine,
  chev: ChevronDown, park: SquareParking, x: X, pin: MapPin, checks: ListChecks, settings: Settings, fold: ChevronsDownUp, unfold: ChevronsUpDown, toll: Euro,
  layers: Layers, search: Search, locate: LocateFixed, fuel: Fuel,
};

/** The row kinds of stops.csv. */
export const KINDS = ['plane', 'train', 'car', 'bed', 'food', 'cafe', 'museum', 'church', 'ruins', 'market', 'view', 'spa', 'farm', 'activity', 'walk', 'cable', 'castle', 'wine', 'toll', 'park'];

const attr = (a: Record<string, string | number | undefined>) =>
  Object.entries(a).map(([k, v]) => `${k}="${String(v)}"`).join(' ');

/** The Waze logo, from Simple Icons (CC0): a white face with a black outline, as in the app icon. */
export const WAZE = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" stroke="none" d="M13.218 1.217c2.558 0 4.967.994 6.78 2.807a9.525 9.525 0 0 1 2.807 6.78A9.526 9.526 0 0 1 20 17.585a9.647 9.647 0 0 1-6.78 2.807h-2.46a3.008 3.008 0 0 0-2.93-2.41 3.03 3.03 0 0 0-2.534 1.367v.024a8.945 8.945 0 0 1-2.41-1.788c-.844-.844-1.316-1.614-1.515-2.11a2.858 2.858 0 0 0 1.441-.846 2.959 2.959 0 0 0 .795-2.036v-1.789c0-2.11.696-4.197 2.012-5.861 1.863-2.385 4.62-3.726 7.6-3.726z"/><path fill="#000" stroke="none" d="M13.218 0C9.915 0 6.835 1.49 4.723 4.148c-1.515 1.913-2.31 4.272-2.31 6.706v1.739c0 .894-.62 1.738-1.862 1.813-.298.025-.547.224-.547.522-.05.82.82 2.31 2.012 3.502.82.844 1.788 1.515 2.832 2.036a3 3 0 0 0 2.955 3.528 2.966 2.966 0 0 0 2.931-2.385h2.509c.323 1.689 2.086 2.856 3.974 2.21 1.64-.546 2.36-2.409 1.763-3.924a12.84 12.84 0 0 0 1.838-1.465 10.73 10.73 0 0 0 3.18-7.65c0-2.882-1.118-5.589-3.155-7.625A10.899 10.899 0 0 0 13.218 0zm0 1.217c2.558 0 4.967.994 6.78 2.807a9.525 9.525 0 0 1 2.807 6.78A9.526 9.526 0 0 1 20 17.585a9.647 9.647 0 0 1-6.78 2.807h-2.46a3.008 3.008 0 0 0-2.93-2.41 3.03 3.03 0 0 0-2.534 1.367v.024a8.945 8.945 0 0 1-2.41-1.788c-.844-.844-1.316-1.614-1.515-2.11a2.858 2.858 0 0 0 1.441-.846 2.959 2.959 0 0 0 .795-2.036v-1.789c0-2.11.696-4.197 2.012-5.861 1.863-2.385 4.62-3.726 7.6-3.726zm-2.41 5.986a1.192 1.192 0 0 0-1.191 1.192 1.192 1.192 0 0 0 1.192 1.193A1.192 1.192 0 0 0 12 8.395a1.192 1.192 0 0 0-1.192-1.192zm7.204 0a1.192 1.192 0 0 0-1.192 1.192 1.192 1.192 0 0 0 1.192 1.193 1.192 1.192 0 0 0 1.192-1.193 1.192 1.192 0 0 0-1.192-1.192zm-7.377 4.769a.596.596 0 0 0-.546.845 4.813 4.813 0 0 0 4.346 2.757 4.77 4.77 0 0 0 4.347-2.757.596.596 0 0 0-.547-.845h-.025a.561.561 0 0 0-.521.348 3.59 3.59 0 0 1-3.254 2.061 3.591 3.591 0 0 1-3.254-2.061.64.64 0 0 0-.546-.348z"/></svg>`;

export function icon(kind: string, cls = 'ic'): string {
  const node = ICONS[kind] ?? ICONS.pin;
  const inner = node.map(([tag, a]) => `<${tag} ${attr(a)}/>`).join('');
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}
