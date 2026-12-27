import * as THREE from 'three';
import { person, BODIES, POLICE_LOOK, LOOK_OF } from './people';
import { Event, TYPES, POLICE } from './shared/jobs';
import type { Pt } from './shared/city';

const el = (css: string) => { const d = document.createElement('div'); d.style.cssText = css; document.body.append(d); return d; };
export class JobsView {
  private people: THREE.Group[] = [];
  private drops: THREE.Group[] = [];
  private way = el('left:50%;top:30%;transform:translateX(-50%);white-space:nowrap;display:none;pointer-events:none');
  private card = el('top:66px;left:12px;max-width:300px');
  private talk = el('left:50%;bottom:70px;transform:translateX(-50%);max-width:80vw;text-align:center;font-size:18px;display:none');
  private shown = '';
  deal = (_a: string) => {};

  constructor(scene: THREE.Scene) {
    this.card.id = 'job'; this.talk.id = 'talk';
    this.card.onpointerdown = e => { const a = (e.target as HTMLElement).dataset.a; if (a) this.deal(a); };
    const beam = (color: number, r: number) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    // a blue circle and light beam at every passenger's drop point
    const blue = new THREE.MeshBasicMaterial({ color: 0x1e90ff, side: THREE.DoubleSide, fog: false });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(9, 12, 48).rotateX(-Math.PI / 2), blue), light = beam(0x1e90ff, 3);
      ring.position.y = 0.25; light.position.y = 20; light.scale.y = 3; (light.material as THREE.MeshBasicMaterial).fog = false;
      g.add(ring, light); g.visible = false; scene.add(g); this.drops.push(g);
    }
    for (let i = 0; i < 60; i++) {
      const g = new THREE.Group();
      const body = person(0); body.name = 'body'; body.scale.setScalar(1.15);
      const b = new THREE.Mesh(new THREE.RingGeometry(3, 4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd21f })); b.position.set(-2.5, 0.15, 0);
      g.add(body, b); scene.add(g); this.people.push(g);
    }
    for (const p of POLICE) { const m = person(POLICE_LOOK); m.position.set(p.x + 9, 0, p.z - 9); m.scale.setScalar(1.15); scene.add(m); }
  }

  update(s: any) {
    this.people.forEach((g, i) => { const c = s.waiting[i]; g.visible = !!c; if (c) { g.position.set(c.x + 2.5, 0, c.z); (g.getObjectByName('body')!.children[0] as THREE.Mesh).geometry = BODIES[LOOK_OF[c.type]]; } });
    this.drops.forEach((g, i) => { const q = s.riders[i]; g.visible = !!q; if (q) g.position.set(q.dest.x, 0, q.dest.z); });
    const list = s.riders.map((r: any) => `<li>${TYPES[r.type].name} → ${r.place.split(' · ').pop()} <b>₹${r.fare}</b></li>`).join('');
    const sec = Math.floor(s.elapsed);
    const html = `<b style="font-size:22px">${s.count > 0 ? 'Start in ' + Math.ceil(s.count) : s.done ? 'Finished!' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`}</b><br>₹${s.money} · ${s.drops} drops${s.left === null ? '' : `<br>Race ends in ${Math.ceil(s.left)}s`}<ul>${list || '<li>Stop in a yellow circle</li>'}</ul>` +
      (s.offer ? `<b>Offer: ₹${s.offer.price} for ${(Math.hypot(s.offer.c.dest.x - s.offer.c.x, s.offer.c.dest.z - s.offer.c.z) / 1000).toFixed(1)} km</b><br><button data-a="yes">Y: take</button> <button data-a="more">G: ask more</button> <button data-a="no">X: refuse</button><br><small>या रुके रहो, 4 सेकंड में सवारी बैठ जाएगी</small>` : '');
    if (html !== this.shown) this.card.innerHTML = this.shown = html;
  }

  /** Arrow and distance to the nearest drop point. */
  waypoint(x: number, z: number, heading: number, riders: { dest: Pt; place: string }[]) {
    const gap = (r: { dest: Pt }) => Math.hypot(r.dest.x - x, r.dest.z - z), r = [...riders].sort((a, b) => gap(a) - gap(b))[0];
    this.way.style.display = r ? '' : 'none';
    if (!r) return;
    const dx = r.dest.x - x, dz = r.dest.z - z, s = Math.sin(heading), c = Math.cos(heading);
    const turn = Math.atan2(dz * s - dx * c, dx * s + dz * c);
    this.way.innerHTML = `<b style="display:inline-block;color:#5cb8ff;font-size:22px;transform:rotate(${turn}rad)">⬆</b> ${r.place.split(' · ').pop()} · ${Math.round(gap(r))} m`;
  }

  show(on: boolean) { this.card.style.display = on ? '' : 'none'; }

  /** Subtitle box; also used in races, where there are no jobs. */
  say(e: Event | null) {
    if (e) this.talk.textContent = `${e.who}: ${e.text}`;
    this.talk.style.display = e ? 'block' : 'none';
  }

}
