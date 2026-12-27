// The auto and e-rickshaw GLB models, merged to two draws each, plus the hand-painted back panel.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { randomSlogan } from './shared/slogans';
export { randomSlogan };
export type Kind = 'auto' | 'erick';
type Model = { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry };
const cache: Partial<Record<Kind, Promise<Model>>> = {};
export const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide });

export function model(kind: Kind) {
  return (cache[kind] ??= new GLTFLoader().loadAsync(`/models/indian_${kind === 'erick' ? 'e' : 'auto'}_rickshaw.glb`).then(g => {
    const paint: THREE.BufferGeometry[] = [], rest: THREE.BufferGeometry[] = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      src.applyMatrix4(o.matrixWorld);
      const old = src.getAttribute('color'), n = src.getAttribute('position').count, col = new Float32Array(n * 3), c = new THREE.Color();
      // the files store screen (sRGB) colours, so convert or they look washed out
      for (let i = 0; i < n; i++) c.setRGB(old.getX(i), old.getY(i), old.getZ(i), THREE.SRGBColorSpace).toArray(col, i * 3);
      const r = old.getX(0), gr = old.getY(0), b = old.getZ(0);
      const body = kind === 'auto' ? gr > r * 2 && gr > b * 1.3 : b > r * 2; // green auto panels, blue e-rickshaw panels
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', src.getAttribute('position'));
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      out.computeVertexNormals();
      (body ? paint : rest).push(out);
    });
    return { paint: mergeGeometries(paint), rest: mergeGeometries(rest) };
  }));
}

export function backPanel(text: string, kind: Kind, plate = '') {
  const c = document.createElement('canvas'); c.width = 700; c.height = 270;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f5c518'; g.fillRect(0, 0, 700, 270); g.strokeStyle = '#b3261e'; g.lineWidth = 12; g.strokeRect(6, 6, 688, 258);
  g.fillStyle = '#8a1010'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 60px sans-serif';
  const lines: string[] = [''];
  for (const w of text.split(' ')) {
    const next = `${lines.at(-1)} ${w}`.trim();
    if (g.measureText(next).width > 640 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next;
  }
  if (plate) lines.push(plate);
  lines.forEach((l, i) => g.fillText(l, 350, 137 + (i - (lines.length - 1) / 2) * 62, 650));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.56), new THREE.MeshBasicMaterial({ map }));
  m.position.set(0, 1.1, kind === 'erick' ? -1.84 : -1.69); m.rotation.y = Math.PI;
  return m;
}
