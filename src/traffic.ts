import * as THREE from 'three';
import { KINDS, makeCars, stepCars, greenAt } from './shared/traffic';
import { NODES, segsAround } from './shared/city';
import { vehicle } from './models';
import { model, material, backPanel, randomSlogan } from './rickshaw';
import { Crowd } from './people';
import type { Auto } from './auto';

export class Traffic {
  private local = makeCars();
  private meshes: THREE.Group[] = [];
  private people: Crowd;
  lamps = [0, 1].map(() => new THREE.MeshBasicMaterial());
  private time = 0; private listAt = 0;
  private roads: ReturnType<typeof segsAround> = [];

  constructor(scene: THREE.Scene) {
    const shapes = KINDS.map(k => vehicle(k[0], k[1], k[2], k[4]));
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.25 });
    for (let n = 0; n < 70; n++) {
      const g = new THREE.Group(), m = new THREE.Mesh(shapes[n % KINDS.length], paint);
      m.castShadow = true; g.add(m);
      g.position.set(this.local[n].x, 0, this.local[n].z); this.meshes.push(g); scene.add(g);
    }
    this.people = new Crowd(scene, 90);
    // autos in traffic use the same model, each with its own slogan
    model('auto').then(a => this.meshes.forEach((g, n) => {
      if (n % KINDS.length !== 4) return;
      const shell = new THREE.Mesh(a.paint, material), rest = new THREE.Mesh(a.rest, material);
      g.clear(); g.add(shell, rest, backPanel(randomSlogan(), 'auto'));
    })).catch(() => {});
  }

  /** `room` is the server state when online. Returns impact speed if the player hit a vehicle. */
  update(dt: number, auto: Auto, room: any, flying: boolean): number {
    this.time += dt;
    if (room && Math.abs(room.time - this.time) > 0.4) this.time = room.time;
    const green = greenAt(this.time);
    this.lamps.forEach((m, axis) => m.color.set(axis === green ? 0x22dd55 : 0xee2222));
    const p = auto.mesh.position;
    if (!room) stepCars(this.local, dt, this.time, [p]);
    // [x, z, heading, speed]; null when the host has switched traffic off
    const cars: number[][] | null = room ? room.cars : this.local.map(c => [c.x, c.z, c.h, c.v]);
    let hit = 0;
    this.meshes.forEach((g, n) => {
      g.visible = !!cars && Math.hypot(g.position.x - auto.mesh.position.x, g.position.z - auto.mesh.position.z) < 260;
      if (!cars) return;
      const [x, z, h, v] = cars[n], k = KINDS[n % KINDS.length], far = Math.hypot(x - g.position.x, z - g.position.z) > 8;
      const a = far ? 1 : 1 - Math.exp(-12 * dt);
      g.position.x += (x - g.position.x) * a; g.position.z += (z - g.position.z) * a; g.rotation.y = h;
      if (flying) return;
      const dx = Math.sin(h), dz = Math.cos(h), ex = p.x - g.position.x, ez = p.z - g.position.z;
      const over = Math.min(k[0] / 2 + 1.1 - Math.abs(ex * dx + ez * dz), k[1] / 2 + 0.9 - Math.abs(ex * dz - ez * dx));
      if (over > 0) {
        const d = Math.hypot(ex, ez) || 1, nx = ex / d, nz = ez / d;
        const into = (auto.vel.x - dx * v) * nx + (auto.vel.y - dz * v) * nz;
        p.x += nx * over; p.z += nz * over;
        if (into < 0) { auto.vel.x -= 1.3 * into * nx; auto.vel.y -= 1.3 * into * nz; hit = Math.max(hit, -into); }
      }
    });
    // people walking beside the roads, nearest first, out to where the fog hides them
    if (performance.now() > this.listAt) { // re-picking nearby roads twice a second is enough
      this.listAt = performance.now() + 500;
      const gap = (i: number) => Math.hypot(NODES[i].x - p.x, NODES[i].z - p.z);
      this.roads = segsAround(p, 240).filter(s => s.len > 12).map(s => ({ s, d: Math.min(gap(s.a), gap(s.b)) })).sort((x, y) => x.d - y.d).slice(0, 150).map(r => r.s);
    }
    this.people.start();
    for (const s of this.roads) {
      const a = NODES[s.a], b = NODES[s.b], u = (this.time * 1.2 + s.a) % (2 * s.len), back = u >= s.len, f = (back ? 2 * s.len - u : u) / s.len;
      const off = (s.a % 2 ? 1 : -1) * (s.half + 0.9), dx = (b.x - a.x) / s.len, dz = (b.z - a.z) / s.len;
      this.people.add(s.a % 6 === 4 ? 0 : s.a % 6, a.x + (b.x - a.x) * f + dz * off, a.z + (b.z - a.z) * f - dx * off,
        Math.atan2(dx, dz) + (back ? Math.PI : 0), this.time * 6 + s.a);
    }
    this.people.end();
    return hit;
  }
}
