import * as THREE from 'three';
import { sign } from './world';
import { line, Cue } from './shared/lines';
import { person } from './people';
import { TYPES, Job } from './shared/jobs';
import { PLACES } from './shared/city';
import type { Event } from './shared/jobs';

type Stall = { x: number; z: number; who: string; cue: Cue; next: number };
export class Characters {
  private stalls: Stall[] = [];
  private quietSince = performance.now(); private wait = 11000;
  private walkerAt = 0; private rivalAt = 0;

  constructor(scene: THREE.Scene) {
    const kinds = [['चाय', 'Chaiwala', 'chai'], ['कपड़े', 'Dukandaar', 'shop'], ['पान · चाट', 'Thele wala', 'vendor']] as const;
    PLACES.forEach(([, px, pz], n) => {
      const [label, who, cue] = kinds[n % 3], x = px + 16, z = pz - 31.5; // kerb, clear of the road
      const g = new THREE.Group();
      const add = (geo: THREE.BufferGeometry, color: number, dx: number, y: number) => {
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); m.position.set(dx, y, 0); g.add(m); return m;
      };
      add(new THREE.BoxGeometry(2.4, 1, 1), 0x8a5a34, 0, 0.6);
      add(new THREE.BoxGeometry(2.8, 0.15, 1.6), n % 2 ? 0x2f7d5b : 0xd1495b, 0, 2.5);
      const keeper = person([3, 0, 5][n % 3]); keeper.position.x = 2; g.add(keeper);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sign(label).map })); s.scale.set(3, 0.6, 1); s.position.y = 3; g.add(s);
      g.position.set(x, 0, z); scene.add(g);
      this.stalls.push({ x, z, who, cue, next: 0 });
    });
  }

  /** Adds background chatter to this frame's events. */
  update(events: Event[], me: { x: number; z: number; speed: number }, others: { x: number; z: number }[], job: Job | null = null, night = false, hold = false): Event[] {
    const t = performance.now(), v = Math.abs(me.speed), extra: Event[] = [];
    const say = (who: string, cue: Cue) => extra.push({ who, text: line(cue), ambient: true });
    if (events.some(e => e.cue === 'board')) extra.push({ who: 'Tum', text: line('driver') });
    const s = this.stalls.find(s => t > s.next && Math.hypot(s.x - me.x, s.z - me.z) < 10);
    if (s && v < 6) { s.next = t + 25000; say(s.who, s.cue); }
    if (v > 14 && t > this.walkerAt) { this.walkerAt = t + 14000 + Math.random() * 10000; say('Raahgir', 'walker'); }
    if (t > this.rivalAt && others.some(o => Math.hypot(o.x - me.x, o.z - me.z) < 8)) { this.rivalAt = t + 20000; say('Rival driver', 'rival'); }
    // nobody has spoken for 10-15 s: comment on what is happening right now
    if (events.length || extra.length || hold) { this.quietSince = t; }
    else if (t - this.quietSince > this.wait) {
      const cue: Cue = job ? (job.left < 15 ? 'hurry' : job.mood < 50 ? 'sulk' : v < 2 ? 'jam' : v > 12 ? 'zoom' : night ? 'night' : 'gup')
        : v < 2 ? 'idle' : night ? 'nightSolo' : v > 12 ? 'swag' : 'search';
      say(job ? TYPES[job.c.type].name : 'Tum', cue);
      this.quietSince = t; this.wait = 10000 + Math.random() * 4000;
    }
    return extra;
  }
}
