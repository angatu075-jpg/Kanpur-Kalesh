// Locks the player to the race route and paints its kerbs.
import * as THREE from 'three';
import { course } from './shared/races';
import type { Pt } from './shared/city';

const HALF = 22;
export function courseView(scene: THREE.Scene) {
  let id = '', path: Pt[] = [], kerbs: THREE.Group | undefined;
  const kerbGeo = new THREE.BoxGeometry(0.35, 0.3, 1.6), kerbMat = new THREE.MeshBasicMaterial({ color: 0xffc400 });
  const flag = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 30, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(flag);
  return (mode: string, p: THREE.Vector3): Pt[] => {
    if (mode !== id) {
      id = mode; path = course(mode);
      if (kerbs) { scene.remove(kerbs); kerbs.children.forEach(m => (m as THREE.InstancedMesh).dispose()); }
      const spots: THREE.Matrix4[] = [], o = new THREE.Object3D();
      path.slice(1).forEach((b, i) => {
        const a = path[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
        for (let d = 0; d < l; d += 3) for (const s of [-7, 7]) {
          o.position.set(a.x + dx * d / l + dz / l * s, 0.2, a.z + dz * d / l - dx / l * s);
          o.rotation.y = Math.atan2(dx, dz); o.updateMatrix(); spots.push(o.matrix.clone());
        }
      });
      kerbs = new THREE.Group();
      for (let n = 0; n < spots.length; n += 120) {
        const part = spots.slice(n, n + 120), mesh = new THREE.InstancedMesh(kerbGeo, kerbMat, part.length);
        part.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.computeBoundingSphere(); kerbs.add(mesh);
      }
      scene.add(kerbs);
      const end = path[path.length - 1];
      flag.position.set(end.x, 15, end.z);
    }
    let best = 1e9, x = p.x, z = p.z;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const qx = a.x + dx * t, qz = a.z + dz * t, d = Math.hypot(p.x - qx, p.z - qz);
      if (d < best) { best = d; x = qx; z = qz; }
    }
    if (best > HALF) { p.x = x + (p.x - x) * HALF / best; p.z = z + (p.z - z) * HALF / best; }
    return path;
  };
}
