import * as THREE from 'three';
import { sign } from './world';

/** Stylised landmark, about 22 x 16 m, front facing +z. */
export function landmark(name: string) {
  const g = new THREE.Group(), mats = new Map<number, THREE.Material>();
  const mat = (c: number) => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: c === 0x6fa8c8 ? 0.15 : 0.8, metalness: c === 0x6fa8c8 ? 0.6 : 0 })); return mats.get(c)!; };
  const add = (geo: THREE.BufferGeometry, c: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  const box = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z);
  const tube = (r0: number, r1: number, h: number, c: number, x: number, y: number, z: number, n = 16) => add(new THREE.CylinderGeometry(r0, r1, h, n), c, x, y + h / 2, z);
  const dome = (r: number, c: number, x: number, y: number, z: number) => { add(new THREE.SphereGeometry(r, 20, 10, 0, 7, 0, Math.PI / 2), c, x, y, z); tube(0.05, 0.15, r * 0.7, 0xe3a81c, x, y + r, z, 6); };
  const RED = 0xa8382a, WHITE = 0xf1ead9, GLASS = 0x6fa8c8, GREEN = 0x4f8a3a, STONE = 0xc9a67a;
  const is = (k: string) => name.includes(k);
  let top = 11;
  if (is('Central')) {
    box(22, 9, 10, RED, 0, 0, 0); box(22.6, 0.6, 10.6, WHITE, 0, 9, 0); box(7, 15, 11, RED, 0, 0, 0); dome(3.6, WHITE, 0, 15, 0);
    for (const x of [-10, -6, 6, 10]) { tube(1.3, 1.3, 2.5, WHITE, x, 9.5, 0); dome(1.6, WHITE, x, 12, 0); }
    for (let x = -9; x <= 9; x += 3) { box(1.8, 3.6, 0.2, 0x3a1812, x, 0, x ? 5.05 : 5.55); add(new THREE.CircleGeometry(0.9, 16, 0, Math.PI), 0x3a1812, x, 3.6, x ? 5.16 : 5.66); }
    top = 8;
  } else if (is('Z Square')) {
    box(22, 16, 12, GLASS, 0, 0, 0); for (let y = 3; y <= 16; y += 3.2) box(22.4, 0.35, 12.4, WHITE, 0, y, 0);
    tube(4, 4, 18, GLASS, -8, 0, 4); box(8, 0.5, 4, 0xd1495b, 3, 3.5, 7); top = 14;
  } else if (is('JK Temple')) {
    box(20, 1.5, 14, WHITE, 0, 0, 0); box(14, 5, 8, WHITE, 0, 1.5, 0);
    for (const [x, h, r] of [[0, 14, 3.4], [-6.5, 9, 2.4], [6.5, 9, 2.4]]) { tube(0.3, r, h, WHITE, x, 6.5, 0, 8); add(new THREE.SphereGeometry(0.6, 10, 8), 0xe3a81c, x, 7 + h, 0); }
    top = 4;
  } else if (is('Green Park')) {
    const bowl = add(new THREE.CylinderGeometry(11, 8, 5, 32, 1, true), STONE, 0, 2.5, 0); (bowl.material as THREE.Material).side = THREE.DoubleSide;
    tube(8, 8, 0.2, GREEN, 0, 0, 0, 32); box(1.5, 0.1, 6, STONE, 0, 0.2, 0);
    for (const x of [-9, 9]) for (const z of [-7, 7]) { tube(0.2, 0.35, 18, 0x777d85, x, 0, z); box(2.6, 1.2, 0.4, WHITE, x, 18, z); }
    top = 6;
  } else if (is('Jheel')) {
    tube(11, 11, 0.3, 0x2f7fa8, 0, 0, 0, 32); tube(11.5, 11.5, 0.2, STONE, 0, 0, 0, 32); tube(1.5, 2, 1.5, WHITE, 0, 0.3, 0); dome(2, WHITE, 0, 3, 0); top = 6;
  } else if (is('Bagh')) {
    tube(11, 11, 0.3, GREEN, 0, 0, 0, 32); tube(4, 4, 5, WHITE, 0, 0, 0); dome(4.4, WHITE, 0, 5, 0);
    for (let i = 0; i < 24; i++) add(new THREE.IcosahedronGeometry(0.8, 1), i % 2 ? 0xd1495b : 0xe3a81c, Math.sin(i * 0.262) * 9, 0.8, Math.cos(i * 0.262) * 9);
    top = 12;
  } else if (is('IIT')) {
    for (const x of [-8, 8]) box(3, 9, 3, RED, x, 0, 0); box(20, 2.6, 3, RED, 0, 8, 0); top = 9.3;
  } else if (is('Jajmau')) {
    box(20, 5, 10, 0xa4533a, 0, 0, 0); for (const x of [-6, 0, 6]) tube(0.9, 1.4, 20, 0xa4533a, x, 0, -3); top = 6;
  } else if (is('Chauraha')) {
    tube(6, 6, 0.8, WHITE, 0, 0, 0, 32); box(2.4, 12, 2.4, STONE, 0, 0, 0); dome(2, 0xe3a81c, 0, 12, 0); top = 4;
  } else { box(1, 8, 1, 0x555555, 0, 0, 0); top = 8; }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), sign(name)); board.position.set(0, top, 8.2); g.add(board);
  return g;
}
