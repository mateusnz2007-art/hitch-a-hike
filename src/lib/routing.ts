import { NODES, LL } from '@/lib/graph';

interface OsrmStep {
  maneuver: { type: string; modifier?: string };
  name: string;
  distance: number;
}

interface OsrmResponse {
  routes?: {
    geometry: { coordinates: [number, number][] };
    legs: { steps: OsrmStep[] }[];
  }[];
}

export interface RouteCache {
  line?: [number, number][];
  steps?: { t: string; d: string }[] | null;
  pending?: boolean;
}

let cache: Record<string, RouteCache> = {};

export function getRouteCache(): Record<string, RouteCache> {
  return cache;
}

export function resetRouteCache(): void {
  cache = {};
}

export function routeKey(path: string[]): string {
  return path.join('-');
}

export async function fetchRoute(
  path: string[],
  onResult: () => void
): Promise<void> {
  const key = routeKey(path);
  if (cache[key]) return;
  cache[key] = { pending: true };
  try {
    const coords = path.map((x) => `${NODES[x as keyof typeof NODES][2]},${NODES[x as keyof typeof NODES][1]}`).join(';');
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`
    );
    const json = (await res.json()) as OsrmResponse;
    const rt = json.routes?.[0];
    if (!rt) throw new Error('No route');
    cache[key] = {
      line: rt.geometry.coordinates.map((c) => [c[1], c[0]] as [number, number]),
      steps: rt.legs.flatMap((l) =>
        l.steps.map((x) => ({
          t: maneuverText(x.maneuver, x.name),
          d: formatMeters(x.distance),
        }))
      ),
    };
  } catch {
    // Fallback: straight lines between nodes
    cache[key] = {
      line: path.map(LL),
      steps: null,
    };
  }
  onResult();
}

function formatMeters(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

function maneuverText(m: { type: string; modifier?: string }, name: string): string {
  const t = m.type;
  const mod = m.modifier || '';
  if (t === 'depart') return name ? `Head along ${name}` : 'Head off';
  if (t === 'arrive') return 'Arrive at your destination';
  if (t === 'roundabout' || t === 'rotary')
    return name ? `Take the roundabout onto ${name}` : 'Take the roundabout';
  return `${mod ? `Turn ${mod}` : 'Continue'}${name ? ` onto ${name}` : ''}`;
}
