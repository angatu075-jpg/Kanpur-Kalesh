import { SEATED, LOOK_OF, skinMat } from './people';
import { model, material, backPanel, randomSlogan, Kind } from './rickshaw';
import * as THREE from 'three';
import { spawnPoint } from './shared/net';
import { profile, tyre, rim } from './models';
import { Box, LIMIT } from './world';

export class Auto {
  mesh = new THREE.Group();
  heading = 0; vel = new THREE.Vector2();
  speed = 0; hit = 0; boost = false;
  stats = { top: 19, brake: 24, turn: 1.7 };
  private paints: THREE.MeshStandardMaterial[] = [];
  private wheels: THREE.Mesh[] = [];
  private fronts: THREE.Object3D[] = [];
  private body = new THREE.Group();
  lamp = new THREE.SpotLight(0xfff1c4, 0, 45, 0.55, 0.5, 1);

  private tail = new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0xff2020, emissiveIntensity: 0.15 });
  private bar = new THREE.Group();

  constructor() {
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, color: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
      if (color === 0x1f7a3d) this.paints.push(m.material as THREE.MeshStandardMaterial);
      m.position.set(x, y, z); m.castShadow = true; p.add(m); return m;
    };
    const b = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const G = 0x1f7a3d, Y = 0xf5c518, K = 0x151515;
    add(this.body, profile([[-1.4, .45], [.75, .45], [.75, .75], [.55, 1.15], [-.45, 1.1], [-.6, 1.35], [-1.4, 1.35]], 1.7), G, 0, 0, 0); // tub
    add(this.body, profile([[.7, .55], [1.55, .65], [1.68, 1], [1.4, 1.45], [.95, 1.5], [.75, 1]], .9), G, 0, 0, 0); // nose
    add(this.body, profile([[-1.45, 2.1], [-1.25, 2.34], [-.4, 2.46], [.6, 2.42], [1.18, 2.18], [1.1, 2.12], [.5, 2.28], [-1.3, 2.18]], 1.82), Y, 0, 0, 0); // canopy
    add(this.body, profile([[-1.45, 1.3], [-1.32, 1.3], [-1.32, 2.2], [-1.45, 2.15]], 1.7), Y, 0, 0, 0);
    const rod = (x: number, y: number, z: number, len: number, rx: number) => { add(this.body, new THREE.CylinderGeometry(.04, .04, len, 8), K, x, y, z).rotation.x = rx; };
    for (const x of [-.8, .8]) { rod(x, 1.75, -.45, 1.15, 0); rod(x * .85, 1.82, 1.02, .85, .3); }
    const glass = add(this.body, b(1.4, .62, .03), 0x9fc8e0, 0, 1.82, 1.04); glass.rotation.x = .3;
    Object.assign(glass.material, { transparent: true, opacity: .35, roughness: .05 });
    add(this.body, b(1.5, .22, .55), 0x8b1e2d, 0, 1.22, -.9); add(this.body, b(1.5, .6, .12), 0x8b1e2d, 0, 1.6, -1.2);
    add(this.body, new THREE.CapsuleGeometry(.24, .4, 4, 10), 0x3d6fb4, 0, 1.55, .2);
    add(this.body, new THREE.SphereGeometry(.2, 16, 12), 0xa9714b, 0, 2.03, .22);
    this.bar.position.set(0, 1.45, .72); this.body.add(this.bar);
    add(this.bar, b(.8, .06, .06), K, 0, 0, 0);
    const head = add(this.body, new THREE.SphereGeometry(.16, 14, 10), 0xfff6cc, 0, 1.15, 1.62);
    Object.assign(head.material, { emissive: new THREE.Color(0xffedb0), emissiveIntensity: .8 });
    for (const x of [-.65, .65]) add(this.body, b(.2, .28, .08), 0, x, .95, -1.47).material = this.tail;
    for (const [x, z] of [[0, 1.35], [-.95, -.85], [.95, -.85]]) {
      const pivot = new THREE.Group(); pivot.position.set(x, .42, z); this.mesh.add(pivot);
      const w = new THREE.Mesh(); pivot.add(w);
      add(w, tyre(.42, .26), K, 0, 0, 0); add(w, rim(.42, .2), 0xbbbbbb, 0, 0, 0); add(w, b(.24, .34, .07), 0x555555, 0, 0, 0);
      add(this.body, new THREE.CylinderGeometry(.52, .52, .34, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), G, x, .45, z).material.side = THREE.DoubleSide;
      this.wheels.push(w); if (x === 0) this.fronts.push(pivot);
    }
    this.lamp.position.set(0, 1.2, 1.6); this.lamp.target.position.set(0, 0, 14);
    this.mesh.add(this.body, this.lamp, this.lamp.target);
    this.use('auto', '#1f7a3d', randomSlogan());
    this.mesh.add(this.seats); this.seat([]);
    this.reset();
  }

  private alt?: THREE.Group;
  paint(l: { color: string; slogan: string; plate: string; kind?: string }) {
    this.use(l.kind === 'erick' ? 'erick' : 'auto', l.color, l.slogan || randomSlogan(), l.plate);
  }

  /** Swap in the GLB model once it has loaded; the simple shape stays if loading fails. */
  private use(kind: Kind, color: string, slogan: string, plate = '') {
    const g = (this.alt ??= new THREE.Group()), ticket = ++this.ticket;
    model(kind).then(m => {
      if (ticket !== this.ticket) return;
      g.clear();
      // untouched default colour keeps the model's own livery
      const tint = color === '#1f7a3d' ? material : new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide });
      const shell = new THREE.Mesh(m.paint, tint), rest = new THREE.Mesh(m.rest, material);
      shell.castShadow = rest.castShadow = true;
      g.add(shell, rest, backPanel(slogan, kind, plate));
      for (const c of this.mesh.children) c.visible = c === g || c === this.seats || c === this.lamp || c === this.lamp.target;
    }).catch(e => console.warn('model failed to load', e));
    this.mesh.add(g);
  }
  private ticket = 0;
  private seats = new THREE.Group();
  private sitting = '';

  /** Show the driver and the sawari on board, by passenger type. */
  seat(types: number[]) {
    if (types.join() === this.sitting && this.seats.children.length) return;
    this.sitting = types.join(); this.seats.clear();
    const put = (look: number, x: number, y: number, z: number, ry = 0) => {
      const m = new THREE.Mesh(SEATED[look], skinMat); m.scale.setScalar(0.75); m.position.set(x, y, z); m.rotation.y = ry; this.seats.add(m);
    };
    put(2, 0, 0.4, -0.1); // driver
    types.forEach((t, i) => (i < 3 ? put(LOOK_OF[t], [-0.4, 0.4, 0][i], 0.49, -1.32) : put(LOOK_OF[t], 0, 0.49, -0.6, Math.PI)));
  }

  reset() { const s = spawnPoint(0); this.mesh.position.set(s.x, 0, s.z); this.heading = 0; this.vel.set(0, 0); }

  update(dt: number, gas: number, steer: number, handbrake: boolean, solids: Box[]) {
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let f = this.vel.x * fx + this.vel.y * fz, s = this.vel.x * fz - this.vel.y * fx;
    const braking = gas !== 0 && Math.sign(gas) !== Math.sign(f) && Math.abs(f) > 0.5;
    const { top, brake, turn } = this.stats, more = this.boost ? 1.35 : 1;
    f += gas * (braking ? brake : gas > 0 ? top * 0.58 * more : 6) * dt;
    f *= Math.exp(-(handbrake ? 1.8 : 0.35) * dt);
    f = THREE.MathUtils.clamp(f, -6, top * more);
    s *= Math.exp(-(handbrake ? 1.5 : 9) * dt);
    this.heading += steer * THREE.MathUtils.clamp(f / 6, -1, 1) * (handbrake ? turn + 0.9 : turn) * dt;
    this.vel.set(fx * f + fz * s, fz * f - fx * s);

    const p = this.mesh.position, R = 1.25;
    p.x += this.vel.x * dt; p.z += this.vel.y * dt;
    this.hit = 0;
    for (const o of solids) {
      const dx = p.x - THREE.MathUtils.clamp(p.x, o.x - o.hw, o.x + o.hw);
      const dz = p.z - THREE.MathUtils.clamp(p.z, o.z - o.hd, o.z + o.hd);
      const d = Math.hypot(dx, dz);
      if (d > 0 && d < R) {
        const nx = dx / d, nz = dz / d, into = this.vel.x * nx + this.vel.y * nz;
        p.x += nx * (R - d); p.z += nz * (R - d);
        if (into < 0) { this.vel.x -= 1.4 * into * nx; this.vel.y -= 1.4 * into * nz; this.hit = Math.max(this.hit, -into); }
      }
    }
    p.x = THREE.MathUtils.clamp(p.x, -LIMIT, LIMIT); p.z = THREE.MathUtils.clamp(p.z, -LIMIT, LIMIT);
    this.speed = f;
    this.tail.emissiveIntensity = braking || handbrake ? 2.5 : 0.15;
    this.bar.rotation.y = steer * 0.4;
    this.body.rotation.x += (-gas * 0.02 + Math.min(this.hit, 12) * 0.008 - this.body.rotation.x) * Math.min(1, 7 * dt); // suspension
    this.mesh.rotation.y = this.heading;
    this.wheels.forEach(w => (w.rotation.x += (f / 0.42) * dt));
    this.fronts.forEach(w => (w.rotation.y = steer * 0.5));
    this.body.rotation.z += (steer * f * 0.006 - this.body.rotation.z) * Math.min(1, 8 * dt); // lean
    this.body.position.y = Math.sin(performance.now() * 0.02) * Math.abs(f) * 0.0015;       // rattle
  }
}
