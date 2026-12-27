// Low-poly people with faces, clothes and swinging legs; one merged geometry per look.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// top, bottom, skin, hair, style
const LOOKS = [
  [0xf1ead9, 0xd8cfb8, 0xa9714b, 0x17100c, 'uncle'], [0xc2185b, 0x8e1248, 0xc08a60, 0x17100c, 'saree'],
  [0x2f6fb4, 0x2b3448, 0xb67c52, 0x22150e, 'shirt'], [0xe67e22, 0x3f6b4f, 0x9a6440, 0xb8b8b8, 'uncle'],
  [0xc2a46b, 0x8d7444, 0xa9714b, 0x17100c, 'police'], [0x1f8a70, 0x146052, 0xc08a60, 0x2a1a12, 'saree'],
] as const;
export const POLICE_LOOK = 4;
const paintColor = (g: THREE.BufferGeometry, c: THREE.ColorRepresentation) => {
  const n = g.index ? g.toNonIndexed() : g, col = new THREE.Color(c), a: number[] = [];
  for (let i = 0; i < n.attributes.position.count; i++) a.push(col.r, col.g, col.b);
  n.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return n;
};
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z = 0) => new THREE.CylinderGeometry(r0, r1, h, 10).translate(x, y, z);
const ball = (r: number, x: number, y: number, z: number) => new THREE.SphereGeometry(r, 12, 9).translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function body(i: number) {
  const [top, bottom, skin, hair, style] = LOOKS[i], p: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: number) => p.push(paintColor(g, c));
  add(cyl(0.2, 0.25, 0.66, 0, 1.17).scale(1.1, 1, 0.75), top); // torso
  add(ball(0.22, 0, 1.47, 0).scale(1.15, 0.6, 0.75).translate(0, 0.59, 0), top); // shoulders
  if (style === 'saree') { add(cyl(0.22, 0.34, 0.82, 0, 0.47), bottom); add(box(0.13, 0.82, 0.05, 0, 0, 0).rotateZ(-0.6).translate(0, 1.2, 0.2), 0xf5c518); }
  if (style === 'uncle') { add(cyl(0.24, 0.29, 0.3, 0, 0.78).scale(1.05, 1, 0.75), top); add(box(0.09, 0.6, 0.05, 0.13, 1.25, 0.18), 0xd1495b); }
  if (style === 'police') add(box(0.5, 0.08, 0.36, 0, 0.9, 0), 0x3a2414);
  add(cyl(0.07, 0.08, 0.1, 0, 1.55), skin);
  add(ball(0.17, 0, 1.73, 0), skin);
  add(new THREE.SphereGeometry(0.182, 12, 8, 0, Math.PI * 2, 0, 1.25).rotateX(-0.35).translate(0, 1.74, -0.01), hair);
  if (style === 'saree') add(ball(0.1, 0, 1.73, -0.18), hair);
  if (style === 'police') { add(cyl(0.17, 0.19, 0.09, 0, 1.89), 0x8d7444); add(box(0.24, 0.03, 0.12, 0, 1.86, 0.18), 0x222222); }
  for (const x of [-0.06, 0.06]) add(ball(0.022, x, 1.75, 0.158), 0x111111);
  add(ball(0.028, 0, 1.71, 0.172), skin);
  if (style === 'uncle' || style === 'police') add(box(0.11, 0.028, 0.03, 0, 1.665, 0.165), hair);
  else add(box(0.07, 0.018, 0.02, 0, 1.655, 0.158), 0x8a2f2f);
  for (const s of [-1, 1]) {
    add(cyl(0.075, 0.065, 0.3, 0, -0.14).rotateZ(s * 0.14).translate(s * 0.28, 1.44, 0), top);
    add(cyl(0.052, 0.04, 0.34, s * 0.34, 0.99), skin); add(ball(0.052, s * 0.34, 0.79, 0), skin);
  }
  return mergeGeometries(p);
}
function leg(color: number) {
  return mergeGeometries([paintColor(cyl(0.1, 0.065, 0.78, 0, -0.39), color), paintColor(box(0.13, 0.08, 0.25, 0, -0.8, 0.05), 0x241711)]);
}
export const BODIES = LOOKS.map((_, i) => body(i));
const LEGS = LOOKS.map(l => [leg(l[1]), leg(l[1])]);
export const SEATED = BODIES.map(g => g.clone());
/** Which look each passenger type uses. */
export const LOOK_OF = [2, 0, 1, 5];

// Swap the GLB passengers into the shared geometries, so everyone already on screen updates.
const loader = new GLTFLoader();
const swap = (old: THREE.BufferGeometry, next: THREE.BufferGeometry) => { old.dispose(); old.copy(next); };
async function load(file: string, tint?: number) {
  const g = await loader.loadAsync(`/models/${file}.glb`);
  const body: THREE.BufferGeometry[] = [], legs: THREE.BufferGeometry[][] = [[], []];
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld).rotateX(-Math.PI / 2).rotateY(Math.PI); // files are Z-up, facing +Y
    for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
    geo.computeVertexNormals();
    const c = tint !== undefined && o.name.startsWith('torso') ? new THREE.Color(tint) : (o.material as THREE.MeshStandardMaterial).color;
    const out = paintColor(geo, c);
    if (/^(thigh|shin|shoe)/.test(o.name)) { geo.computeBoundingBox(); legs[geo.boundingBox!.min.x + geo.boundingBox!.max.x < 0 ? 0 : 1].push(out); }
    else body.push(out);
  });
  return { body, legs };
}
const PACK: [number, string, number?][] = [[0, 'older'], [1, 'female'], [2, 'male'], [3, 'older', 0xd97b29], [5, 'female', 0x1f8a70]];
for (const [i, who, tint] of PACK) {
  load(`${who}_passenger_standing`, tint).then(({ body, legs }) => {
    swap(BODIES[i], mergeGeometries(body));
    legs.forEach((parts, s) => swap(LEGS[i][s], mergeGeometries(parts).translate(s ? -HIP.x : HIP.x, -HIP.y, 0)));
  }).catch(e => console.warn('passenger model failed', e));
  load(`${who}_passenger_seated`, tint).then(({ body, legs }) => swap(SEATED[i], mergeGeometries([...body, ...legs.flat()]))).catch(() => {});
}
export const HIP = { x: 0.155, y: 0.95 };
export const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true });

/** A standing person, about 1.9 m tall, facing +z. */
export function person(i: number) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, x: number, y: number) => { const m = new THREE.Mesh(geo, skinMat); m.position.set(x, y, 0); m.castShadow = true; g.add(m); };
  add(BODIES[i], 0, 0); add(LEGS[i][0], -HIP.x, HIP.y); add(LEGS[i][1], HIP.x, HIP.y);
  return g;
}

/** Walking crowd: one instanced draw per look, plus one for all legs. */
export class Crowd {
  private bodies: THREE.InstancedMesh[];
  private legs: THREE.InstancedMesh[][];
  private n = BODIES.map(() => 0); private total = 0;
  private o = new THREE.Object3D(); private l = new THREE.Object3D();
  constructor(scene: THREE.Scene, private max = 150) {
    this.bodies = BODIES.map(g => new THREE.InstancedMesh(g, skinMat, max));
    this.legs = LEGS.map(pair => pair.map(g => new THREE.InstancedMesh(g, skinMat, max)));
    for (const m of [...this.bodies, ...this.legs.flat()]) { m.frustumCulled = false; scene.add(m); }
  }
  start() { this.n.fill(0); this.total = 0; }
  add(look: number, x: number, z: number, heading: number, stride: number) {
    if (this.total >= this.max) return;
    const o = this.o, l = this.l;
    o.position.set(x, Math.abs(Math.cos(stride)) * 0.04, z); o.rotation.set(0, heading, 0); o.updateMatrix();
    const k = this.n[look]++;
    this.bodies[look].setMatrixAt(k, o.matrix);
    for (const s of [-1, 1]) {
      l.position.set(s * HIP.x, HIP.y, 0); l.rotation.set(Math.sin(stride) * 0.5 * s, 0, 0); l.updateMatrix(); l.matrix.premultiply(o.matrix);
      this.legs[look][(s + 1) / 2].setMatrixAt(k, l.matrix);
    }
    this.total++;
  }
  end() {
    this.bodies.forEach((m, i) => { m.count = this.n[i]; m.instanceMatrix.needsUpdate = true; });
    this.legs.forEach((pair, i) => pair.forEach(m => { m.count = this.n[i]; m.instanceMatrix.needsUpdate = true; }));
  }
}
