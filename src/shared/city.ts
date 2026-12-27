// Real Kanpur roads. Data © OpenStreetMap contributors (ODbL). 1 unit = 1 m, east is -x, north is +z.
import data from './roads.json';
export type Pt = { x: number; z: number };
export const LIMIT = 17000;
export const NODES: Pt[] = [];
for (let i = 0; i < data.n.length; i += 2) NODES.push({ x: data.n[i], z: data.n[i + 1] });
export type Seg = { a: number; b: number; half: number; len: number; name: string; one: boolean };
export const SEGS: Seg[] = [], ADJ: Seg[][] = NODES.map(() => []);
const cells = new Map<string, Seg[]>(), C = 100;
for (let i = 0; i < data.e.length; i += 5) {
  const a = data.e[i], b = data.e[i + 1], p = NODES[a], q = NODES[b];
  const s = { a, b, half: data.e[i + 2] === 2 ? 9 : 7, name: data.names[data.e[i + 3]], len: Math.hypot(q.x - p.x, q.z - p.z), one: !!data.e[i + 4] };
  SEGS.push(s); ADJ[a].push(s); ADJ[b].push(s);
  for (let x = Math.floor(Math.min(p.x, q.x) / C); x <= Math.floor(Math.max(p.x, q.x) / C); x++)
    for (let z = Math.floor(Math.min(p.z, q.z) / C); z <= Math.floor(Math.max(p.z, q.z) / C); z++) {
      const k = `${x},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(s);
    }
}
/** Real crossroads of main roads get a traffic signal. */
export const SIGNALS = new Set(NODES.map((_, i) => i).filter(i => ADJ[i].filter(s => s.half > 4).length >= 4));
export function segsAround(p: Pt, r: number) {
  const out = new Set<Seg>();
  for (let x = Math.floor((p.x - r) / C); x <= Math.floor((p.x + r) / C); x++)
    for (let z = Math.floor((p.z - r) / C); z <= Math.floor((p.z + r) / C); z++) cells.get(`${x},${z}`)?.forEach(s => out.add(s));
  return [...out];
}
export function project(p: Pt, s: Seg) {
  const a = NODES[s.a], b = NODES[s.b], dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (s.len * s.len || 1)));
  const x = a.x + dx * t, z = a.z + dz * t;
  return { x, z, t, d: Math.hypot(p.x - x, p.z - z), s };
}
export function nearest(p: Pt) {
  for (let r = 60; ; r *= 3) {
    let best: ReturnType<typeof project> | undefined;
    for (const s of segsAround(p, r)) { const q = project(p, s); if (!best || q.d < best.d) best = q; }
    if (best && (best.d <= r || r > LIMIT)) return best;
  }
}
// approximate landmark coordinates [name, latitude, longitude], snapped to the nearest real road
const SPOTS: [string, number, number][] = [
  ['IIT कानपुर', 26.5115, 80.2350], ['काकादेव · Kakadeo', 26.4780, 80.2930], ['रावतपुर · Rawatpur', 26.4823, 80.2975],
  ['स्वरूप नगर · Swaroop Nagar', 26.4850, 80.3170], ['मोती झील · Moti Jheel', 26.4790, 80.3140], ['गुमटी नं. 5 · Gumti', 26.4690, 80.3060],
  ['परेड · Parade', 26.4755, 80.3465], ['नवीन मार्केट · Naveen Market', 26.4745, 80.3500], ['Z Square Mall', 26.473239, 80.352802],
  ['बड़ा चौराहा · Bada Chauraha', 26.4715, 80.3545], ['फूल बाग़ · Phool Bagh', 26.4685, 80.3565], ['कानपुर सेंट्रल · Central', 26.4539, 80.3512],
  ['जाजमऊ · Jajmau', 26.4350, 80.4050], ['गोविंद नगर · Govind Nagar', 26.4450, 80.3000], ['किदवई नगर · Kidwai Nagar', 26.4320, 80.3320], ['JK Temple', 26.4730, 80.3070], ['Green Park Stadium', 26.4819, 80.3479], ['कल्याणपुर · Kalyanpur', 26.5060, 80.2500], ['पनकी · Panki', 26.4650, 80.2420]];
const world = (lat: number, lon: number) => ({ x: -(lon - 80.3545) * 111320 * Math.cos(26.4715 * Math.PI / 180), z: (lat - 26.4715) * 110574 });
/** True landmark positions; PLACES are the closest points on a main road. */
export const SITES = SPOTS.map(([, lat, lon]) => world(lat, lon));
export const PLACES: [string, number, number][] = SPOTS.map(([n, lat, lon]) => {
  const q = nearest({ x: -(lon - 80.3545) * 111320 * Math.cos(26.4715 * Math.PI / 180), z: (lat - 26.4715) * 110574 });
  const end = NODES[q.t < 0.5 ? q.s.a : q.s.b];
  return [n, end.x, end.z];
});
