import { PLACES, NODES, ADJ, nearest, Pt } from './city';
export type { Pt };
import { line } from './lines';

// name, patience (time multiplier), pay multiplier, fussiness about crashes and speed
export const TYPES = [
  { name: 'Train wala yatri', patience: 0.9, pay: 1.5, fussy: 0.6 },
  { name: 'Gussail uncle', patience: 1.1, pay: 1.1, fussy: 1.6 },
  { name: 'Aunty ji with jhola', patience: 1.5, pay: 0.9, fussy: 1.3 },
  { name: 'College student', patience: 1.3, pay: 0.8, fussy: 0.4 },
];
export type Customer = Pt & { id: number; type: number; dest: Pt; place: string; base: number };
export type Rider = Customer & { fare: number; mood: number };
export type Offer = { c: Customer; price: number; tries: number; since?: number };
export type Job = { c: Customer; left: number; mood: number };
export type Event = { who: string; text: string; cue?: string; ambient?: boolean };

type Tree = { dist: Float64Array; next: Int32Array };
const cache = new Map<string, Tree>();
/** Distances from every junction to a destination (Dijkstra with a binary heap), cached. */
function tree(to: ReturnType<typeof nearest>, legal: boolean): Tree {
  const key = `${to.x.toFixed(0)},${to.z.toFixed(0)},${legal}`, old = cache.get(key);
  if (old) return old;
  const dist = new Float64Array(NODES.length).fill(Infinity), next = new Int32Array(NODES.length).fill(-1), heap: [number, number][] = [];
  const push = (d: number, n: number, via: number) => {
    if (d >= dist[n]) return;
    dist[n] = d; next[n] = via;
    let i = heap.push([d, n]) - 1;
    for (let p = (i - 1) >> 1; i && heap[p][0] > heap[i][0]; i = p, p = (i - 1) >> 1) [heap[p], heap[i]] = [heap[i], heap[p]];
  };
  push(to.t * to.s.len, to.s.a, -1); if (!legal || !to.s.one) push((1 - to.t) * to.s.len, to.s.b, -1);
  while (heap.length) {
    const [d, u] = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0, c = 1; c < heap.length; i = c, c = 2 * i + 1) {
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[i][0] <= heap[c][0]) break;
        [heap[i], heap[c]] = [heap[c], heap[i]];
      }
    }
    if (d > dist[u]) continue;
    for (const s of ADJ[u]) if (!legal || !s.one || s.b === u) push(d + s.len * (s.half > 4 ? 1 : 1.8), s.a === u ? s.b : s.a, u);
  }
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  cache.set(key, { dist, next });
  return { dist, next };
}
/** Shortest road route. */
export function route(from: Pt, to: Pt): Pt[] {
  const a = nearest(from), b = nearest(to), path: Pt[] = [{ x: a.x, z: a.z }];
  if (a.s !== b.s) {
    const viaA = (t: Tree) => t.dist[a.s.a] + a.t * a.s.len, viaB = (t: Tree) => t.dist[a.s.b] + (1 - a.t) * a.s.len;
    const t = tree(b, false); // racers may use one-way roads both ways; traffic obeys them
    let u = viaA(t) < viaB(t) ? a.s.a : a.s.b;
    for (; u >= 0; u = t.next[u]) path.push(NODES[u]);
  }
  path.push({ x: b.x, z: b.z });
  return path;
}
export const length = (p: Pt[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);

export const POLICE: Pt[] = [6, 9, 11].map(i => ({ x: PLACES[i][1], z: PLACES[i][2] }));
const pick = (n: number) => Math.floor(Math.random() * n);
const one = (l: string[]) => l[pick(l.length)];
/** Bargaining step grows with the fare. */
const step = (c: Customer) => Math.max(10, Math.round(c.base * 0.15 / 5) * 5);
/** Point d metres along a path. */
function along(path: Pt[], d: number): Pt {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (d <= l) return { x: a.x + (b.x - a.x) * d / (l || 1), z: a.z + (b.z - a.z) * d / (l || 1) };
    d -= l;
  }
  return path[path.length - 1];
}
const CALL = ['ओ ऑटो वाले! हिंयाँ आओ!', 'अरे रोको गुरू, सवारी खड़ी है!', 'भैया खाली हो का?', 'ओ उस्ताद! टेसन चलिहो?'];
const FIGHT = ['अमां अउर कितना भरिहो? हम पहिले बइठे हैं!', 'ई का भेड़-बकरी भर रहे हो बे?', 'हमको देरी हुइ रही है, नई सवारी काहे?'];
const BACK = ['तुमरी गाड़ी है का? खिसको तनी!', 'किराया हमहूँ देत हैं, बकैती ना करो।', 'अरे जगह है, काहे बवाल काटत हो?'];

export class Jobs {
  riders: Rider[] = []; offer: Offer | null = null;
  money = 0; drops = 0; double = false;
  get full() { return this.riders.length >= this.seats; }
  private called = 0; private clock = 0; private readyAt = 0; private skip = new Map<number, number>();
  private out: Event[] = [];
  constructor(public waiting: Customer[], private path: Pt[], private seats = 3) { const want = Math.max(8, Math.min(60, Math.round(length(path) / 400))); while (waiting.length < want) this.spawn(); }

  /** Seconds until the next sawari or powerup may happen. */
  get wait() { return Math.max(0, this.readyAt - this.clock); }
  rest() { this.readyAt = this.clock + 30; }
  private spawn() {
    const total = length(this.path), from = 40 + Math.random() * Math.max(0, total - 300);
    // any stop further along the track, however far
    const to = Math.min(total - 60, from + 600 + Math.random() * Math.max(0, total - from - 600));
    const d = along(this.path, to);
    const place = PLACES.reduce((a, b) => Math.hypot(b[1] - d.x, b[2] - d.z) < Math.hypot(a[1] - d.x, a[2] - d.z) ? b : a)[0];
    this.waiting.push({ id: pick(1e9), type: pick(TYPES.length), ...along(this.path, from), dest: d, place, base: Math.round((20 + (to - from) * 0.1) / 5) * 5 });
  }
  private say(who: string, text: string, cue?: string) { this.out.push({ who, text, cue }); }
  private board(c: Customer, fare: number) {
    const i = this.waiting.findIndex(w => w.id === c.id);
    this.offer = null;
    if (i < 0) return this.say('Tum', 'अरे, सवारी कोई अउर लै गवा!', 'stolen');
    this.waiting.splice(i, 1); this.spawn();
    this.rest();
    const old = this.riders[0];
    this.riders.push({ ...c, fare, mood: 100 });
    this.say(TYPES[c.type].name, `ठीक है, ₹${fare} पक्का। ${c.place.split(' · ')[0]} चलो!`, 'board');
    if (old) { this.riders.slice(0, -1).forEach(r => (r.mood -= 12)); this.say(TYPES[old.type].name, one(FIGHT), 'sulk'); this.say(TYPES[c.type].name, one(BACK)); }
  }
  private leave(c: Customer, text: string) { this.offer = null; this.rest(); this.skip.set(c.id, this.clock + 15); this.say(TYPES[c.type].name, text, 'fail'); }
  /** The driver's answer to the price on the table. */
  deal(a: string): Event[] {
    const o = this.offer;
    if (o && a === 'yes') this.board(o.c, o.price);
    else if (o && a === 'no') { this.say('Tum', 'ई रेट में तो पैदल जाओ!'); this.leave(o.c, 'रहन देओ, दूसर ऑटो देख लेबै।'); }
    else if (o && a === 'more') {
      const ask = o.price + step(o.c), r = Math.random() - o.tries * 0.25;
      this.say('Tum', `अमां ₹${ask} से कम ना होई!`);
      if (r > 0.55) this.board(o.c, ask);
      else if (r > 0.2) { o.since = this.clock; o.price += Math.round(step(o.c) / 3); o.tries++; this.say(TYPES[o.c.type].name, `ना तुमरी ना हमरी, ₹${o.price} लेओ।`, 'gup'); }
      else this.leave(o.c, 'लूट मचाए हो का? जाओ, नहीं बइठना!');
    }
    return this.out.splice(0);
  }

  update(dt: number, me: Pt & { speed: number; hit: number }): Event[] {
    const v = Math.abs(me.speed), gap = (p: Pt) => Math.hypot(p.x - me.x, p.z - me.z);
    this.clock += dt;
    if (me.hit > 4 && this.riders.length) { this.riders.forEach(r => (r.mood -= 10)); this.say(TYPES[this.riders[0].type].name, line('crash'), 'crash'); }
    for (const r of [...this.riders]) if (gap(r.dest) < 12) {
      const paid = Math.round(r.fare * (0.6 + Math.max(0, r.mood) / 250)) * (this.double ? 2 : 1);
      this.double = false;
      this.rest(); this.money += paid; this.drops++; this.riders.splice(this.riders.indexOf(r), 1);
      this.say(`${TYPES[r.type].name} (+₹${paid})`, line('done'), 'done');
    }
    if (this.offer && (gap(this.offer.c) > 12 || !this.waiting.some(w => w.id === this.offer!.c.id))) { this.offer = null; this.rest(); }
    // no answer: stopping in the circle for 4 seconds takes the offered fare
    if (this.offer && this.clock - this.offer.since! > 4) this.board(this.offer.c, this.offer.price);
    if (!this.offer && this.riders.length < this.seats) {
      const c = this.waiting.filter(c => gap(c) < 45 && (this.skip.get(c.id) ?? 0) < this.clock).sort((a, b) => gap(a) - gap(b))[0]; // the nearest one
      if (c && gap(c) < 8 && v < 4) {
        if (Math.random() < 0.3) this.board(c, c.base);
        else {
          const low = Math.random() < 0.7;
          this.offer = { c, price: low ? c.base - step(c) : c.base + Math.round(step(c) / 2), tries: 0, since: this.clock };
          this.say(TYPES[c.type].name, low ? `₹${this.offer.price} देंगे, चलना हो तो बोलो।` : `जल्दी है गुरू, ₹${this.offer.price} लै लेओ!`, 'gup');
        }
      } else if (c && !this.wait && this.clock > this.called) { this.called = this.clock + 6; this.say(TYPES[c.type].name, one(CALL), 'call'); }
    }
    return this.out.splice(0);
  }
}
