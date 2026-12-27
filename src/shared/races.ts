import { PLACES } from './city';
import { route, length, Pt } from './jobs';

const DEFS: Record<string, string[]> = {
  route0: ['Central', 'Phool Bagh', 'Bada Chauraha', 'Parade', 'Green Park', 'Swaroop'],
  route1: ['Gumti', 'Rawatpur', 'Kakadeo', 'Kalyanpur'],
  route2: ['Phool Bagh', 'Bada Chauraha', 'Z Square', 'Naveen', 'Parade', 'Moti Jheel'],
  route3: ['Central', 'Moti Jheel', 'Rawatpur', 'Kalyanpur'],
  route4: ['Kalyanpur', 'Central', 'Jajmau'],
  route5: ['Rawatpur', 'Panki', 'Gumti'],
  route6: ['IIT', 'Gumti', 'Parade', 'Central'],
  route7: ['Kidwai', 'Parade', 'Swaroop'],
  route8: ['Govind', 'Swaroop', 'Rawatpur', 'IIT'],
  route9: ['Jajmau', 'Central', 'Kidwai'],
  route10: ['Panki', 'Bada Chauraha', 'Jajmau'],
};
/** Each stop is the kerb on the road just south of the landmark. */
const stop = (key: string) => { const [name, x, z] = PLACES.find(p => p[0].includes(key))!; return { name, x, z }; };
export const RACES = Object.fromEntries(Object.entries(DEFS).map(([id, keys]) => [id, keys.map(stop)]));
/** The only open road for a race. */
export const course = (id: string): Pt[] => RACES[id].slice(1).flatMap((s, i) => route(RACES[id][i], s));
/** Powerup spots in the side of the road (alternating), about every 400 m, so they can be driven past. */
export function boxSpots(id: string): Pt[] {
  const path = course(id), out: Pt[] = [];
  let next = 120, done = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (; l && next <= done + l; next += 400) {
      const k = (next - done) / l, side = out.length % 2 ? -3.5 : 3.5;
      out.push({ x: a.x + (b.x - a.x) * k + (b.z - a.z) / l * side, z: a.z + (b.z - a.z) * k - (b.x - a.x) / l * side });
    }
    done += l;
  }
  return out;
}
