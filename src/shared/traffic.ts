// Vehicle simulation with no graphics, so the server can run one copy for the whole room.
import { NODES, ADJ, SIGNALS, segsAround, Pt } from './city';
// length, width, height, top speed, colour
export const KINDS = [[3.6, 1.8, 1.4, 11, 0xdddddd], [8, 2.6, 2.8, 8, 0xc0392b], [6, 2.5, 2.6, 7, 0xe67e22],
  [1.8, 0.6, 1.2, 13, 0x222222], [2.6, 1.6, 1.9, 9, 0x1f7a3d]];
export const greenAt = (t: number) => Math.floor(t / 9) % 2;
export type Car = { a: number; b: number; s: number; v: number; x: number; z: number; h: number };
const pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
export const makeCars = (): Car[] => Array.from({ length: 70 }, () => ({ a: -1, b: -1, s: 0, v: 0, x: 0, z: 0, h: 0 }));

export function stepCars(cars: Car[], dt: number, t: number, players: Pt[]) {
  if (!players.length) return;
  cars.forEach((c, n) => {
    const k = KINDS[n % KINDS.length];
    if (c.a < 0 || players.every(p => Math.hypot(p.x - c.x, p.z - c.z) > 370)) {
      if (c.a >= 0) c.a = -2; // -1: first spawn may be close; -2: respawn only out of sight // recycle near a player
      const p = pick(players), s = pick(segsAround(p, 340));
      if (!s || Math.hypot(NODES[s.a].x - p.x, NODES[s.a].z - p.z) < 40 || (c.a === -2 && players.some(q => Math.hypot(NODES[s.a].x - q.x, NODES[s.a].z - q.z) < 250))) return;
      c.a = s.a; c.b = s.b; c.s = 0; c.v = 0;
    }
    const a = NODES[c.a], b = NODES[c.b], len = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    const ahead = (p: Pt) => {
      const f = (p.x - c.x) * dx + (p.z - c.z) * dz;
      return f > 0 && f < k[0] + 4 && Math.abs((p.x - c.x) * dz - (p.z - c.z) * dx) < 1.8;
    };
    const red = SIGNALS.has(c.b) && len - c.s < 12 && len - c.s > 7 && (Math.abs(dx) > Math.abs(dz) ? 0 : 1) !== greenAt(t);
    const stop = red || players.some(ahead) || cars.some(o => o !== c && ahead(o));
    c.v += ((stop ? 0 : k[3]) - c.v) * Math.min(1, (stop ? 6 : 1.5) * dt);
    c.s += c.v * dt;
    if (c.s >= len) {
      const ends = ADJ[c.b].filter(s => !s.one || s.a === c.b).map(s => (s.a === c.b ? s.b : s.a)), on = ends.filter(e => e !== c.a);
      if (!ends.length) { c.a = -2; return; }
      c.a = c.b; c.b = on.length ? pick(on) : pick(ends); c.s = 0;
      return;
    }
    c.x = a.x + dx * c.s + dz * 2; c.z = a.z + dz * c.s - dx * 2; c.h = Math.atan2(dx, dz); // keep left
  });
}
