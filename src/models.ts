import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Side profile [z, y] extruded across the vehicle width, with bevelled edges. */
export function profile(pts: number[][], w: number, x = 0) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: w - 0.12, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 })
    .rotateY(-Math.PI / 2).translate(x + w / 2 - 0.06, 0, 0);
}
export const tyre = (r: number, w: number) => new THREE.TorusGeometry(r * 0.72, r * 0.28, 8, 18).rotateY(Math.PI / 2).scale(w / (r * 0.56), 1, 1);
export const rim = (r: number, w: number) => new THREE.CylinderGeometry(r * 0.5, r * 0.5, w, 12).rotateZ(Math.PI / 2);

/** One vertex-coloured geometry per vehicle type: a single draw call each. */
export function vehicle(L: number, W: number, H: number, color: number) {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: number) => {
    const n = g.index ? g.toNonIndexed() : g, col = new THREE.Color(c), a: number[] = [];
    for (let i = 0; i < n.attributes.position.count; i++) a.push(col.r, col.g, col.b);
    n.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); parts.push(n);
  };
  const box = (w: number, h: number, l: number, x: number, y: number, z: number, c: number) => add(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c);
  const wheels = (r: number, xs: number[]) => {
    for (const x of xs) for (const z of [-L * 0.32, L * 0.32]) { add(tyre(r, 0.22).translate(x, r, z), 0x141414); add(rim(r, 0.24).translate(x, r, z), 0xbbbbbb); }
  };
  const l = L / 2;
  if (W < 1.2) { // motorbike and rider
    wheels(0.36, [0]);
    add(profile([[-l * 0.8, 0.6], [l * 0.3, 0.45], [l * 0.55, 0.95], [0, 1], [-l * 0.8, 0.85]], 0.34), color);
    box(0.7, 0.06, 0.06, 0, 1.15, l * 0.45, 0x222222);
    add(new THREE.CapsuleGeometry(0.22, 0.5, 3, 8).rotateX(0.35).translate(0, 1.4, -0.15), 0x365c8d);
    add(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 1.95, 0.02), 0x222222);
  } else {
    const bus = L > 5;
    wheels(bus ? 0.5 : 0.36, [-W / 2 + 0.1, W / 2 - 0.1]);
    add(profile(bus ? [[-l, 0.45], [l, 0.45], [l, H * 0.95], [l - 0.3, H], [-l, H]]
      : [[-l, 0.35], [l, 0.35], [l, H * 0.5], [l * 0.55, H * 0.62], [l * 0.25, H], [-l * 0.55, H], [-l * 0.8, H * 0.65], [-l, H * 0.6]], W), color);
    if (bus) for (let z = -l + 0.8; z < l - 0.5; z += 1.1) box(W + 0.04, H * 0.28, 0.85, 0, H * 0.7, z, 0x233047);
    else box(W + 0.02, H * 0.26, L * 0.34, 0, H * 0.79, -L * 0.08, 0x233047);
    box(W * 0.8, H * 0.26, 0.04, 0, bus ? H * 0.7 : H * 0.78, bus ? l + 0.07 : l * 0.43, 0x2c4560);
    for (const x of [-W * 0.32, W * 0.32]) { box(0.3, 0.16, 0.08, x, 0.65, l + 0.07, 0xfff3c0); box(0.3, 0.16, 0.08, x, 0.65, -l - 0.07, 0xcc1818); }
  }
  return mergeGeometries(parts);
}
