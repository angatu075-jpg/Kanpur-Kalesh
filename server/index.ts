import { gzipSync } from 'node:zlib';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { randomUUID, randomInt } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { Jobs, Customer, Event } from '../src/shared/jobs';
import { CHAT, spawnPoint } from '../src/shared/net';
import { ITEMS } from '../src/shared/rules';
import { RACES, course, boxSpots } from '../src/shared/races';
import { SLOGANS, randomSlogan } from '../src/shared/slogans';
import { makeCars, stepCars, Car } from '../src/shared/traffic';

type Player = { id: number; token: string; name: string; ws: WebSocket | null; ready: boolean; gone: number;
  x: number; z: number; h: number; hit: number; budget: number; at: number; chatAt: number;
  trail: [number, number, number][]; jobs?: Jobs; events: Event[];
  done: number; rem: number; look: object; item: string; warned?: string; cp: number; fx: Record<string, number> };
type Room = { code: string; host: number; started: boolean; waiting: Customer[]; players: Player[]; next: number;
  cars: Car[] | null; mode: string; go: number; endBy: number; began: number; over: string; boxes: number[]; kinds: string[]; spots: { x: number; z: number }[]; traps: { x: number; z: number; by: number }[] };
// a driver playing alone only gets powerups that work without a rival
const SELF = ['chai', 'wings', 'kavach', 'dugna'];
const randomItem = (r: Room) => { const keys = r.players.filter(p => p.ws).length < 2 ? SELF : Object.keys(ITEMS); return keys[randomInt(keys.length)]; };
const title = (item: string) => ITEMS[item].split(':')[0];
const rooms = new Map<string, Room>();
const now = () => Date.now() / 1000;
const send = (p: Player, m: object) => p.ws?.readyState === 1 && p.ws.send(JSON.stringify(m));
const lobby = (r: Room) => r.players.forEach(p => send(p, { t: 'lobby', host: r.host, started: r.started,
  players: r.players.map(q => ({ id: q.id, name: q.name, ready: q.ready })) }));
const tell = (r: Room, who: string, text: string) => r.players.forEach(p => p.events.push({ who, text }));

const clean = (v: unknown, n: number) => String(v ?? '').replace(/[<>&"]/g, '').trim().slice(0, n);
function join_(r: Room, p: Player) {
  p.cp = 0; p.done = 0; p.rem = 0; p.item = ''; p.warned = ''; p.fx = {};
  p.jobs = new Jobs(r.waiting, course(r.mode), (p.look as any).kind === 'erick' ? 4 : 3);
}
function start(r: Room, mode: string, traffic: boolean) {
  r.mode = Object.hasOwn(RACES, mode) ? mode : 'route0'; r.cars = traffic ? makeCars() : null;
  r.started = true; r.began = now(); r.over = ''; r.waiting.length = 0; r.traps = []; r.spots = boxSpots(Object.hasOwn(RACES, mode) ? mode : 'route0'); r.boxes = r.spots.map(() => 0); r.kinds = r.spots.map(() => randomItem(r));
  const stops = RACES[r.mode];
  r.go = r.began + 4; r.endBy = 0; r.endBy = 0;
  r.players.forEach((q, i) => {
    const s = { x: stops[0].x + (i % 3 - 1) * 2, z: stops[0].z + (i > 2 ? 2 : -2) }; // starting grid
    q.done = 0; join_(r, q); Object.assign(q, s); q.trail = []; q.events = []; send(q, { t: 'fix', ...s });
  });
  lobby(r);
}
function use(r: Room, p: Player) {
  const t = now(), item = p.item, mine = p.jobs!, dist = (q: Player) => Math.hypot(q.x - p.x, q.z - p.z);
  const rivals = r.players.filter(q => q !== p && q.ws && !q.done).sort((a, b) => dist(a) - dist(b));
  const open = rivals.filter(q => !(q.fx.shield > t)); // कवच blocks every attack
  const rich = [...open].sort((a, b) => b.jobs!.money - a.jobs!.money);
  const note = (q: Player, text: string) => q.events.push({ who: p.name, text, cue: 'stolen' });
  const hit = (list: Player[], k: string, secs: number) => { list.forEach(q => { q.fx[k] = t + secs; note(q, ITEMS[item]); }); return list.length > 0; };
  let used = true;
  if (item === 'chai') p.fx.boost = t + 5;
  else if (item === 'wings') p.fx.fly = t + 6;
  else if (item === 'kavach') p.fx.shield = t + 10;
  else if (item === 'dugna') mine.double = true;
  else if (item === 'chappal') used = hit(open.filter(q => dist(q) < 40).slice(0, 1), 'slow', 4);
  else if (item === 'bomb') used = hit(open.filter(q => dist(q) < 15), 'spin', 1.2);
  else if (item === 'pichkari') used = hit(rich.slice(0, 1), 'splat', 4);
  else if (item === 'nimbu') r.traps = [...r.traps.slice(-5), { x: p.x - Math.sin(p.h) * 3, z: p.z - Math.cos(p.h) * 3, by: p.id }];
  else if (item === 'chalan') {
    const q = rich[0]; used = !!q?.jobs!.money;
    if (used) { const fine = Math.min(50, q.jobs!.money); q.jobs!.money -= fine; mine.money += fine; note(q, `चालान! ₹${fine} गए`); }
  } else if (item === 'chori') {
    const q = open.find(q => dist(q) < 60 && q.jobs!.riders.length); used = !!q && !mine.full;
    if (used) { const s = q!.jobs!.riders.pop()!; mine.riders.push(s); note(q!, 'अरे! हमरी सवारी उड़ाय लै गवा!'); p.events.push({ who: 'सवारी', text: 'अमां ई कउन ऑटो में बइठाय लिए!', cue: 'board' }); }
  } else return;
  if (used) {
    p.item = ''; p.warned = '';
    p.events.push({ who: 'Powerup', text: `${title(item)} चालू!`, cue: 'pickup' });
  } else if (p.warned !== item) { // no target: keep it, and say so only once
    p.warned = item;
    p.events.push({ who: 'Powerup', text: 'अभी कउनो निसाना नहीं' });
  }
}

function add(r: Room, ws: WebSocket, name: unknown, l: any) {
  const id = r.next++, s = spawnPoint(id);
  const p: Player = { id, token: randomUUID(), ws, ready: false, item: '', cp: 0, done: 0, rem: 0, fx: {}, look: { kind: l?.kind === 'erick' ? 'erick' : 'auto', color: /^#[0-9a-f]{6}$/i.test(l?.color) ? l.color : '#1f7a3d', slogan: '', plate: clean(l?.plate, 12) }, gone: 0, h: 0, hit: 0, budget: 30, at: now(), chatAt: 0, trail: [], events: [],
    name: clean(name, 14) || `Driver ${id}`, ...s };
  // a slogan typed in the garage is kept if nobody else has it; otherwise a random unused one
  const own = clean(l?.slogan, 60), taken = r.players.map(q => (q.look as any).slogan);
  const typed = own && own !== 'बुरी नज़र वाले तेरा मुँह काला' && !SLOGANS.includes(own) && !taken.includes(own);
  (p.look as any).slogan = typed ? own : randomSlogan(taken);
  r.players.push(p);
  send(p, { t: 'joined', code: r.code, id, token: p.token });
  return p;
}

const zipped = new Map<string, Buffer>();
const http = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  const file = join('dist', normalize(path === '/' ? '/index.html' : path));
  try {
    const body = await readFile(file);
    const gzip = /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
    if (gzip && !zipped.has(file)) zipped.set(file, gzipSync(body));
    res.writeHead(200, { 'cache-control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache', ...(gzip && { 'content-encoding': 'gzip' }), 'content-type': ({ '.js': 'text/javascript', '.html': 'text/html; charset=utf-8' } as Record<string, string>)[extname(file)] ?? 'application/octet-stream' });
    res.end(gzip ? zipped.get(file) : body);
  } catch { res.writeHead(404).end('Not found'); }
});

new WebSocketServer({ server: http, path: '/ws', maxPayload: 1024 }).on('connection', ws => {
  let room: Room | undefined, me: Player | undefined, count = 0, second = 0;
  ws.on('error', () => ws.close());
  ws.on('message', raw => {
    if (Math.floor(now()) !== second) { second = Math.floor(now()); count = 0; }
    if (++count > 60) return; // rate limit
    let m: any;
    try { m = JSON.parse(String(raw)); } catch { return; }
    if (!m) return;
    const fail = (msg: string) => ws.send(JSON.stringify({ t: 'error', msg }));
    if (!me) {
      if (m.t === 'host') {
        if (rooms.size >= 200) return fail('Server is full.');
        let code = '';
        do code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join(''); while (rooms.has(code));
        room = { code, host: 1, started: false, cars: null, go: 0, endBy: 0, waiting: [], players: [], next: 1, mode: 'open', began: 0, over: '', boxes: [], kinds: [], spots: [], traps: [] };
        rooms.set(code, room); me = add(room, ws, m.name, m.look);
      } else if (m.t === 'join' || m.t === 'resume') {
        room = rooms.get(String(m.code).toUpperCase());
        if (!room) return fail('No room with that code.');
        if (m.t === 'resume') {
          me = room.players.find(p => p.token === m.token);
          if (!me) return fail('Your seat has expired. Join again.');
          me.ws?.close(); me.ws = ws; me.gone = 0;
          send(me, { t: 'joined', code: room.code, id: me.id, token: me.token });
          send(me, { t: 'fix', x: me.x, z: me.z });
        } else {
          if (room.players.length >= 6) return fail('Room is full (6 players).');
          me = add(room, ws, m.name, m.look);
          if (room.started) join_(room, me);
        }
      } else return;
      return lobby(room!);
    }
    const r = room!, p = me;
    if (m.t === 'ready') { p.ready = !p.ready; lobby(r); }
    else if (m.t === 'start' && p.id === r.host && !r.started && r.players.every(q => q.ready || q.id === r.host)) {
      start(r, m.mode, m.traffic !== false);
    } else if (m.t === 'again' && p.id === r.host && r.started) start(r, r.mode, !!r.cars);
    else if (m.t === 'back' && p.id === r.host && r.started) { r.started = false; r.over = ''; r.players.forEach(q => (q.ready = false)); lobby(r); }
    else if (m.t === 'pos' && r.started && [m.x, m.z, m.h, m.hit].every(Number.isFinite)) {
      const t = now();
      p.budget = Math.min(30, p.budget + (t - p.at) * 36); p.at = t;
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if ((now() < r.go && d > 0.5) || d > p.budget || Math.abs(m.x) > 17000 || Math.abs(m.z) > 17000) return void send(p, { t: 'fix', x: p.x, z: p.z });
      p.budget -= d; p.x = m.x; p.z = m.z; p.h = m.h; p.hit = Math.max(p.hit, Math.min(m.hit, 30));
    } else if (m.t === 'use' && r.started && !r.over) use(r, p);
    else if (m.t === 'deal' && r.started && !r.over && p.jobs) p.events.push(...p.jobs.deal(String(m.a)));
    else if (m.t === 'reset') {
      const s = RACES[r.mode]?.[p.cp];
      Object.assign(p, s ? { x: s.x, z: s.z } : spawnPoint(p.id)); p.trail = []; if (s) send(p, { t: 'fix', x: s.x, z: s.z });
    }
    else if (m.t === 'chat' && Number.isInteger(m.i) && CHAT[m.i] && now() - p.chatAt > 2) { p.chatAt = now(); tell(r, p.name, CHAT[m.i]); }
  });
  ws.on('close', () => { if (me && me.ws === ws) { me.ws = null; me.gone = now(); } });
});

setInterval(() => {
  for (const r of rooms.values()) {
    const t = now();
    const before = r.players.length;
    r.players = r.players.filter(p => p.ws || t - p.gone < 30); // 30s to reconnect
    if (!r.players.length) { rooms.delete(r.code); continue; }
    if (!r.players.some(p => p.id === r.host)) r.host = r.players[0].id;
    if (r.players.length !== before) lobby(r);
    if (!r.started) continue;
    const end = RACES[r.mode]?.at(-1);
    for (const p of r.players) {
      if (!p.ws || !p.jobs) continue;
      if (!r.over && !p.done && t > r.go) {
        r.spots.forEach((b, i) => {
          if (r.boxes[i] < t && !p.jobs!.wait && Math.hypot(b.x - p.x, b.z - p.z) < 2.8) {
            p.item = r.kinds[i]; r.kinds[i] = randomItem(r); r.boxes[i] = t + 30; p.jobs!.rest();
            p.events.push({ who: 'Powerup', text: ITEMS[p.item], cue: 'pickup' });
          }
        });
        const trap = r.traps.findIndex(q => q.by !== p.id && Math.hypot(q.x - p.x, q.z - p.z) < 3);
        if (trap >= 0) { r.traps.splice(trap, 1); if (!(p.fx.shield > t)) { p.fx.reverse = t + 5; p.events.push({ who: 'Nimbu Mirchi', text: 'स्टीयरिंग उल्टा!', cue: 'stolen' }); } }
      }
      p.trail.push([t, p.x, p.z]);
      while (p.trail.length > 4) p.trail.shift();
      const [t0, x0, z0] = p.trail[0];
      const speed = t > t0 ? Math.hypot(p.x - x0, p.z - z0) / (t - t0) : 0; // measured here, not trusted
      if (!r.over && !p.done && t > r.go && end && Math.hypot(end.x - p.x, end.z - p.z) < 25) {
        p.done = t - r.go; r.endBy ||= t + 90; tell(r, p.name, 'फिनिश लाइन पहुँच गए!');
      }
      if (!r.over && !p.done && t > r.go) p.events.push(...p.jobs.update(0.1, { x: p.x, z: p.z, speed, hit: p.hit }));
      p.hit = 0;
    }
    const live = r.players.filter(p => p.ws);
    if (!r.over && r.endBy && (live.every(p => p.done) || t > r.endBy)) {
      const order = [...r.players].sort((a, b) => b.jobs!.money - a.jobs!.money || b.jobs!.drops - a.jobs!.drops);
      r.over = `🏆 ${order[0].name} wins<br>` + order.map((p, i) => `${i + 1}. ${p.name}: ₹${p.jobs!.money}, ${p.jobs!.drops} drops`).join('<br>');
    }
    if (r.cars) stepCars(r.cars, 0.1, t - r.began, r.players.filter(p => p.ws));
    const cars = r.cars && r.cars.map(c => [c.x, c.z, c.h, c.v].map(n => Math.round(n * 100) / 100));
    const players = r.players.map(p => ({ id: p.id, name: p.name, x: p.x, z: p.z, h: p.h, look: p.look, seats: p.jobs?.riders.map(x => x.type) ?? [], drops: p.jobs?.drops ?? 0, money: p.jobs?.money ?? 0, on: !!p.ws }));
    for (const p of r.players) {
      const js = p.jobs!, j = js.riders[0];
      send(p, { t: 'state', cars, time: t - r.began, host: r.host, players, mode: r.mode, count: r.go ? r.go - t : 0, over: r.over, item: p.item, cp: p.cp, traps: r.traps, boxes: r.boxes.map((b, i) => (b < t ? r.kinds[i] : '')), rest: js.wait, double: js.double,
        left: r.endBy ? Math.max(0, r.endBy - t) : null, elapsed: Math.max(0, t - r.go), done: p.done, fx: Object.fromEntries(Object.entries(p.fx).map(([k, v]) => [k, v - t])), waiting: r.waiting, money: p.jobs!.money, riders: js.riders, drops: js.drops, offer: js.offer, events: p.events.splice(0),
        job: j && { c: j, left: 99, mood: j.mood } });
    }
  }
}, 100);

const port = Number(process.env.PORT) || 3001;
http.listen(port, () => console.log(`Kanpur Auto Kalesh on http://localhost:${port}`));
