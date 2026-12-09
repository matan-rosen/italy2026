import {
  Plane, TrainFront, Car, BedDouble, Utensils, Coffee, Landmark, Church, Pyramid, TreePine,
  MountainSnow, Waves, Milk, Ticket, Footprints, CableCar, Castle, Wine, ChevronDown, SquareParking, X, MapPin, ListChecks, Settings,
  ChevronsDownUp, ChevronsUpDown,
  type IconNode,
} from 'lucide';

/** Row kinds (stops.csv `kind`) to Lucide icons, as in the reference page. */
const ICONS: Record<string, IconNode> = {
  plane: Plane, train: TrainFront, car: Car, bed: BedDouble, food: Utensils, cafe: Coffee,
  museum: Landmark, church: Church, ruins: Pyramid, market: TreePine, view: MountainSnow,
  spa: Waves, farm: Milk, activity: Ticket, walk: Footprints, cable: CableCar, castle: Castle, wine: Wine,
  chev: ChevronDown, park: SquareParking, x: X, pin: MapPin, checks: ListChecks, settings: Settings, fold: ChevronsDownUp, unfold: ChevronsUpDown,
};

/** The row kinds of stops.csv. */
export const KINDS = ['plane', 'train', 'car', 'bed', 'food', 'cafe', 'museum', 'church', 'ruins', 'market', 'view', 'spa', 'farm', 'activity', 'walk', 'cable', 'castle', 'wine'];

const attr = (a: Record<string, string | number | undefined>) =>
  Object.entries(a).map(([k, v]) => `${k}="${String(v)}"`).join(' ');

export function icon(kind: string, cls = 'ic'): string {
  const node = ICONS[kind] ?? ICONS.pin;
  const inner = node.map(([tag, a]) => `<${tag} ${attr(a)}/>`).join('');
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}
