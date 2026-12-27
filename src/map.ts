import { PLACES, NODES, SEGS, segsAround, Seg } from './shared/city';
import type { Pt } from './shared/jobs';

const c = document.createElement('canvas');
c.style.cssText = 'position:fixed;top:12px;right:12px;border:3px solid #f5c518;border-radius:8px;background:#123c2e';
document.body.append(c);
let big = false, whole: HTMLCanvasElement | undefined;
export const toggleMap = () => (big = !big);
const xs = NODES.map(p => p.x), zs = NODES.map(p => p.z);
const min = (l: number[]) => l.reduce((a, b) => Math.min(a, b)), max = (l: number[]) => l.reduce((a, b) => Math.max(a, b));
const mid = { x: (min(xs) + max(xs)) / 2, z: (min(zs) + max(zs)) / 2 }, span = Math.max(max(xs) - min(xs), max(zs) - min(zs)) + 500;

export function drawMap(x: number, z: number, heading: number, dots: Pt[], path: Pt[], drops: Pt[] = []) {
  const size = big ? Math.min(innerWidth, innerHeight) - 90 : innerWidth < 700 ? 120 : 180;
  if (c.width !== size) { c.width = c.height = size; whole = undefined; }
  const g = c.getContext('2d')!, at = big ? mid : { x, z }, k = size / (big ? span : 500);
  const X = (wx: number) => size / 2 - (wx - at.x) * k, Y = (wz: number) => size / 2 - (wz - at.z) * k; // north up, east right
  const roads = (g: CanvasRenderingContext2D, list: Seg[]) => {
    g.strokeStyle = '#9a9aa2';
    for (const s of list) {
      g.lineWidth = Math.max(big ? (s.half > 4 ? 1.5 : 0.3) : 1, s.half * 2 * k);
      g.beginPath(); g.moveTo(X(NODES[s.a].x), Y(NODES[s.a].z)); g.lineTo(X(NODES[s.b].x), Y(NODES[s.b].z)); g.stroke();
    }
  };
  g.clearRect(0, 0, size, size);
  if (big) {
    if (!whole) { whole = document.createElement('canvas'); whole.width = whole.height = size; roads(whole.getContext('2d')!, SEGS); }
    g.drawImage(whole, 0, 0);
  } else roads(g, segsAround(at, 360));
  g.strokeStyle = '#33ff88'; g.lineWidth = 3; g.beginPath();
  path.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z)))); g.stroke();
  g.font = 'bold 11px sans-serif'; g.textAlign = 'center';
  for (const [name, px, pz] of PLACES) {
    g.fillStyle = '#f5c518'; g.fillRect(X(px) - 3, Y(pz) - 3, 6, 6);
    g.fillStyle = '#fff'; g.fillText(name.split(' · ').pop()!, X(px), Y(pz) - 6);
  }
  g.fillStyle = '#ff5ca8';
  for (const d of dots) { g.beginPath(); g.arc(X(d.x), Y(d.z), 4, 0, 7); g.fill(); }
  g.fillStyle = '#1e90ff'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  const edge = (n: number) => Math.max(8, Math.min(size - 8, n)); // far drop points stick to the map's edge
  for (const d of drops) { g.beginPath(); g.arc(edge(X(d.x)), edge(Y(d.z)), 7, 0, 7); g.fill(); g.stroke(); }
  g.save(); g.translate(X(x), Y(z)); g.rotate(-heading);
  g.fillStyle = '#ff4d4d'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.fill(); g.restore();
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('© OpenStreetMap', 4, size - 5);
}
