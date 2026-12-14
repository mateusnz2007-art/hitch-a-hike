import type { NodeId } from '@/types';

export const NODES: Record<NodeId, [string, number, number]> = {
  RO: ['Rolleston', -43.5918, 172.383],
  LI: ['Lincoln', -43.6403, 172.4829],
  PR: ['Prebbleton', -43.585, 172.5083],
  TE: ['Templeton', -43.5547, 172.4767],
  HO: ['Hornby', -43.5333, 172.5333],
  AP: ['Airport', -43.4894, 172.5322],
  WI: ['Wigram', -43.553, 172.556],
  HA: ['Halswell', -43.59, 172.56],
  AD: ['Addington', -43.541, 172.615],
  CB: ['Christchurch Centre', -43.5321, 172.6362],
};

export const EDGES: [NodeId, NodeId][] = [
  ['RO', 'TE'],
  ['TE', 'HO'],
  ['HO', 'WI'],
  ['WI', 'AD'],
  ['AD', 'CB'],
  ['RO', 'LI'],
  ['LI', 'PR'],
  ['PR', 'HA'],
  ['HA', 'AD'],
  ['RO', 'PR'],
  ['HO', 'AP'],
];

export const ADJACENCY: Record<string, string[]> = (() => {
  const adj: Record<string, string[]> = {};
  for (const [a, b] of EDGES) {
    (adj[a] = adj[a] || []).push(b);
    (adj[b] = adj[b] || []).push(a);
  }
  return adj;
})();

export const ROUTE_COLORS = ['#1f8a5b', '#d4770b', '#7b4ed8', '#c2396b', '#2a7298', '#b03434'];

export const LL = (k: string): [number, number] => [NODES[k as NodeId][1], NODES[k as NodeId][2]];

export const pk = (o: { path: string[] }): string => o.path.join('-');

export function haversineKm(a: string, b: string): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const [, la, lo] = NODES[a as NodeId];
  const [, lb, ob] = NODES[b as NodeId];
  const h =
    Math.sin(r(lb - la) / 2) ** 2 +
    Math.cos(r(la)) * Math.cos(r(lb)) * Math.sin(r(ob - lo) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h)) * 1.25;
}

export function route(a: string, b: string): string[] {
  const d: Record<string, number> = { [a]: 0 };
  const pv: Record<string, string> = {};
  const q = new Set(Object.keys(NODES));
  while (q.size) {
    let u: string | null = null;
    q.forEach((k) => {
      if (d[k] !== undefined && (u === null || d[k] < d[u as string])) u = k;
    });
    if (u === null) break;
    q.delete(u);
    if (u === b) break;
    for (const v of ADJACENCY[u] || []) {
      const t = d[u] + haversineKm(u, v);
      if (d[v] === undefined || t < d[v]) {
        d[v] = t;
        pv[v] = u;
      }
    }
  }
  const p = [b];
  while (p[0] !== a && pv[p[0]]) p.unshift(pv[p[0]]);
  return p[0] === a ? p : [a, b];
}

export function totalDistance(p: string[]): number {
  return p.slice(1).reduce((s, k, i) => s + haversineKm(p[i], k), 0);
}

export function nodeName(k: string): string {
  return NODES[k as NodeId] ? NODES[k as NodeId][0] : k;
}

export function nodeCodeOptions(): { code: string; name: string }[] {
  return (Object.keys(NODES) as NodeId[]).map((k) => ({
    code: k,
    name: NODES[k][0],
  }));
}

export function ratingDisplay(d?: { n: number; sum: number }): string {
  if (!d || !d.n) return 'New driver';
  return `${(d.sum / d.n).toFixed(1)}★ (${d.n})`;
}

export function fuelContribution(km: number): string {
  return (km * 0.09 * 2.9).toFixed(2);
}

export function formatMeters(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

export function turnText(maneuver: { type: string; modifier?: string }, name: string): string {
  const t = maneuver.type;
  const mod = maneuver.modifier || '';
  if (t === 'depart') return name ? `Head along ${name}` : 'Head off';
  if (t === 'arrive') return 'Arrive at your destination';
  if (t === 'roundabout' || t === 'rotary') return name ? `Take the roundabout onto ${name}` : 'Take the roundabout';
  return `${mod ? `Turn ${mod}` : 'Continue'}${name ? ` onto ${name}` : ''}`;
}

export function calcAge(dob: string): number | null {
  const b = new Date(dob);
  if (isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) age--;
  return age;
}
