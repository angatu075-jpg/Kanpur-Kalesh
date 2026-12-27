import * as THREE from 'three';
export type Box = { x: number; z: number; hw: number; hd: number };
import { landmark } from './landmarks';
import { SITES, NODES, LIMIT, PLACES, SEGS, SIGNALS, segsAround, project, Seg, Pt } from './shared/city';
export { LIMIT, PLACES };
const SHOPS = ['लड्डू महाराज', 'गुप्ता चाय', 'पान भंडार', 'मोबाइल रिपेयर', 'शर्मा साड़ी', 'चाट कॉर्नर'];
const unit = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1);

export function sign(text: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b3261e'; g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#ffe9a8'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
  g.fillText(text, 256, 63, 490);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t });
}

function tex(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
export const glows: THREE.MeshLambertMaterial[] = [];
/** One storey: windows upstairs, shutters and a door on the ground floor. */
function storey(color: number, ground: boolean) {
  const map = tex(256, g => {
    const r = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r(hex(color), 0, 0, 256, 256);
    for (let i = 0; i < 700; i++) r(i % 2 ? '#0000000d' : '#ffffff12', (i * 97) % 256, (i * 53) % 256, 3, 7); // weathered plaster
    r('#00000040', 0, 0, 256, 14); r('#ffffff66', 0, 14, 256, 5);
    if (ground) {
      for (const x of [12, 100]) { r('#6f7880', x, 70, 76, 186); for (let y = 74; y < 256; y += 9) r('#4b5258', x, y, 76, 2); }
      r('#5a3420', 190, 66, 54, 190); r('#7a4a2c', 196, 74, 19, 176); r('#7a4a2c', 219, 74, 19, 176);
    } else for (const x of [22, 106, 190]) {
      r('#f3ead8', x - 5, 55, 54, 141); r('#23364f', x, 62, 44, 128); r('#8fb4d066', x + 4, 66, 14, 120);
      r('#e8dcc4', x + 21, 62, 3, 128); r('#e8dcc4', x, 112, 44, 3); r('#8a5a3a', x - 8, 196, 60, 8);
    }
  });
  const lit = tex(256, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    for (const x of ground ? [196] : [22, 106, 190]) if (ground || Math.random() < 0.6) { g.fillStyle = '#ffb95e'; g.fillRect(x, ground ? 74 : 62, ground ? 42 : 44, ground ? 60 : 128); }
  });
  const wall = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0 }), roof = new THREE.MeshLambertMaterial({ color: 0x8d8175 });
  glows.push(wall);
  return [wall, wall, roof, roof, wall, wall];
}

/** Builds 250 m tiles of the city around the player and drops far ones. */
export function buildWorld(scene: THREE.Scene, lamps: THREE.Material[]) {
  const S = 250, tiles = new Map<string, { group: THREE.Group; solids: Box[] }>();
  const bySeg = new Map<string, Seg[]>(), key = (x: number, z: number) => `${Math.floor(x / S)},${Math.floor(z / S)}`;
  for (const s of SEGS) {
    const a = NODES[s.a], b = NODES[s.b], k = key((a.x + b.x) / 2, (a.z + b.z) / 2);
    if (!bySeg.has(k)) bySeg.set(k, []); bySeg.get(k)!.push(s);
  }
  const clear = (p: Pt) => Math.min(99, ...segsAround(p, 40).map(s => project(p, s).d - s.half));
  const soil = tex(512, g => { g.fillStyle = '#9b8b70'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { g.fillStyle = ['#83745c', '#b0a084', '#8f8069', '#6f7a48'][i % 4]; g.fillRect(Math.random() * 512, Math.random() * 512, 2 + i % 4, 2 + i % 3); } });
  soil.wrapS = soil.wrapT = THREE.RepeatWrapping; soil.repeat.set(100, 100);
  const asphalt = tex(256, g => { g.fillStyle = '#48484d'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#00000022' : '#ffffff0d'; g.beginPath(); g.ellipse((i * 83) % 256, (i * 149) % 256, 8 + i % 5 * 5, 6 + i % 3 * 4, i, 0, 7); g.fill(); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? '#303034' : '#606064'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  const road = new THREE.MeshLambertMaterial({ map: asphalt, side: THREE.DoubleSide });
  const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
  const facades = [0xd9a066, 0xe8d3a2, 0x8fb8a8, 0xc96f53, 0xcbb6d6, 0xe6b84c].map(c => [storey(c, true), storey(c, false)]);
  const cyl = new THREE.CylinderGeometry(0.5, 0.6, 1, 8), leaf = new THREE.IcosahedronGeometry(0.5, 1);
  const bark = mat(0x6b4a2f), green = mat(0x477f38), grey = mat(0x565c62), line = mat(0xe8e6da), roofSlab = mat(0x7a5c48), tank = mat(0x22252a), parapet = mat(0xe4d5bd);
  const shops = SHOPS.map(sign), awnings = [mat(0xd1495b), mat(0x2f7d5b)];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: soil }));
  ground.receiveShadow = true; scene.add(ground);

  // landmarks sit on the nearest open ground beside each place
  const marks = PLACES.map(([name], i) => {
    const { x, z } = SITES[i];
    for (let r = 0; r < 200; r += 8) for (let a = 0; a < 6.28; a += 0.5) {
      const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
      if (clear(p) > 13) return { name, ...p };
    }
    return { name, x: x + 20, z: z + 20 };
  });
  // turn each landmark to face the road beside its real position
  const footprints: Box[] = marks.map((m, i) => {
    const ry = Math.round(Math.atan2(PLACES[i][1] - m.x, PLACES[i][2] - m.z) / (Math.PI / 2)) * Math.PI / 2, side = Math.abs(Math.sin(ry)) > 0.5;
    const g = landmark(m.name); g.position.set(m.x, 0, m.z); g.rotation.y = ry; scene.add(g);
    const small = !/Central|Z Square|Temple|Green|Jheel|Bagh|Jajmau|Chauraha/.test(m.name);
    return { x: m.x, z: m.z, hw: small ? 0.6 : side ? 7 : 11, hd: small ? 0.6 : side ? 11 : 7 };
  });

  function build(cx: number, cz: number) {
    const group = new THREE.Group(), solids: Box[] = [], pos: number[] = [], uv: number[] = [];
    const batches = new Map<string, { g: THREE.BufferGeometry; m: THREE.Material | THREE.Material[]; list: THREE.Matrix4[] }>();
    const d = new THREE.Object3D();
    const put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
      d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.y = ry; d.updateMatrix();
      const k = `${g.id}|${Array.isArray(m) ? m[0].id : m.id}`;
      if (!batches.has(k)) batches.set(k, { g, m, list: [] });
      batches.get(k)!.list.push(d.matrix.clone());
    };
    const taken: Pt[] = marks.filter(m => Math.hypot(m.x - (cx + 0.5) * S, m.z - (cz + 0.5) * S) < S);
    let n = Math.abs(cx * 31 + cz * 17);
    (bySeg.get(`${cx},${cz}`) ?? []).forEach((s, i) => {
      const a = NODES[s.a], b = NODES[s.b], ux = (b.x - a.x) / (s.len || 1), uz = (b.z - a.z) / (s.len || 1), h = s.half;
      const y = (h > 4 ? 0.05 : 0.02) + (i % 8) * 0.002, e = h * 0.6;
      const corner = (end: Pt, along: number, side: number) => [end.x + ux * along + uz * side, y, end.z + uz * along - ux * side];
      const q = [corner(a, -e, h), corner(a, -e, -h), corner(b, e, h), corner(b, e, -h)];
      for (const j of [0, 1, 2, 2, 1, 3]) { pos.push(...q[j]); uv.push(q[j][0] / 14, q[j][2] / 14); }
      if (h > 4) for (let t = 4; t < s.len - 4; t += 9) put(unit, line, a.x + ux * t, 0.08, a.z + uz * t, 0.2, 0.02, 3.5, Math.atan2(ux, uz));
      if (h > 4) for (const k of [-1, 1]) { const o = k * (h + 0.7); put(unit, roofSlab, (a.x + b.x) / 2 + uz * o, 0.07, (a.z + b.z) / 2 - ux * o, 1.2, 0.14, Math.max(1, s.len - 8), Math.atan2(ux, uz)); }
      for (const id of [s.a, s.b]) if (SIGNALS.has(id)) {
        const x = NODES[id].x + h + 1, z = NODES[id].z + h + 1;
        put(cyl, grey, x, 2.5, z, 0.3, 5, 0.3);
        lamps.forEach((m, axis) => put(unit, m, x, 5.3 - axis * 0.7, z, 0.6, 0.6, 0.6));
      }
      for (let t = 8; t < s.len; t += 12) for (const side of [-1, 1, -2.9, 2.9]) {
        const off = Math.sign(side) * (h + 6.6 + (Math.abs(side) > 1 ? 13 : 0)), p = { x: a.x + ux * t + uz * off, z: a.z + uz * t - ux * off };
        n++;
        if (clear(p) < 6.4 || marks.some(m => Math.hypot(m.x - p.x, m.z - p.z) < 19) || taken.some(o => Math.abs(o.x - p.x) < 9.4 && Math.abs(o.z - p.z) < 9.4)) continue;
        taken.push(p);
        if (n % 9 === 0) { // a tree in the gap
          put(cyl, bark, p.x, 1.8, p.z, 0.7, 3.6, 0.7); put(leaf, green, p.x, 4.8, p.z, 5, 4.2, 5);
          solids.push({ x: p.x, z: p.z, hw: 0.4, hd: 0.4 }); continue;
        }
        if (n % 13 === 0) { // market stall
          put(unit, bark, p.x, 0.6, p.z, 2.8, 1.2, 1.6); put(cyl, grey, p.x, 1.9, p.z, 0.15, 1.6, 0.15);
          put(leaf, awnings[n % 2], p.x, 2.8, p.z, 3.6, 1, 2.6);
          for (let k = -1; k <= 1; k++) put(leaf, k ? green : awnings[0], p.x + k * 0.8, 1.4, p.z, 0.6, 0.5, 0.6);
          solids.push({ x: p.x, z: p.z, hw: 1.4, hd: 0.8 }); continue;
        }
        const floors = 2 + (n % 3);
        for (let f = 0; f < floors; f++) put(unit, facades[n % 6][f ? 1 : 0], p.x, f * 3 + 1.5, p.z, 9, 3, 9);
        put(unit, roofSlab, p.x, floors * 3 + 0.2, p.z, 9.4, 0.4, 9.4);
        solids.push({ x: p.x, z: p.z, hw: 4.5, hd: 4.5 });
        // rooftop water tank and parapet walls
        put(cyl, tank, p.x + (n % 5) - 2, floors * 3 + 1.2, p.z + (n % 7) - 3, 1.6, 1.6, 1.6);
        for (const k of [-4.5, 4.5]) { put(unit, parapet, p.x + k, floors * 3 + 0.75, p.z, 0.25, 0.7, 9.2); put(unit, parapet, p.x, floors * 3 + 0.75, p.z + k, 9.2, 0.7, 0.25); }
        // shop board and awning on the side facing the road
        const rx = -uz * Math.sign(side), rz = ux * Math.sign(side), ry = Math.abs(rx) > Math.abs(rz) ? Math.sign(rx) * Math.PI / 2 : rz > 0 ? 0 : Math.PI;
        const fx = Math.round(Math.sin(ry)), fz = Math.round(Math.cos(ry));
        put(plane, shops[n % 6], p.x + fx * 4.56, 3.4, p.z + fz * 4.56, 7.5, 1.4, 1, ry);
        put(unit, awnings[n % 2], p.x + fx * 5.1, 2.6, p.z + fz * 5.1, fz ? 7.5 : 1.2, 0.15, fz ? 1.2 : 7.5);
      }
      if (h > 4 && s.len > 15) { const x = a.x + uz * (h + 0.8), z = a.z - ux * (h + 0.8); put(cyl, grey, x, 3.2, z, 0.25, 6.4, 0.25); put(unit, line, x, 6.5, z, 0.8, 0.25, 0.8); }
    });
    footprints.forEach(f => { if (key(f.x, f.z) === `${cx},${cz}`) solids.push(f); });
    for (const b of batches.values()) {
      const mesh = new THREE.InstancedMesh(b.g, b.m, b.list.length);
      b.list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.receiveShadow = true; mesh.castShadow = b.g !== plane && b.m !== line && b.m !== roofSlab; mesh.computeBoundingSphere(); group.add(mesh);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mesh = new THREE.Mesh(geo, road); mesh.receiveShadow = true; group.add(mesh);
    scene.add(group);
    return { group, solids };
  }

  /** Returns the solid objects near the player; builds at most one far tile per frame. */
  return (p: Pt): Box[] => {
    const cx = Math.floor(p.x / S), cz = Math.floor(p.z / S), near: Box[] = [];
    ground.position.set(p.x, -0.02, p.z);
    soil.offset.set(p.x / 16, -p.z / 16);
    let built = 0;
    for (let r = 0; r <= 2; r++) for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
      const k = `${x},${z}`;
      if (!tiles.has(k) && (r < 2 || !built++)) tiles.set(k, build(x, z));
      if (r === 1 || (r === 0)) near.push(...(tiles.get(k)?.solids ?? []));
    }
    for (const [k, t] of tiles) {
      const [x, z] = k.split(',').map(Number);
      if (Math.abs(x - cx) > 3 || Math.abs(z - cz) > 3) {
        scene.remove(t.group); tiles.delete(k);
        t.group.children.forEach(o => (o instanceof THREE.InstancedMesh ? o.dispose() : (o as THREE.Mesh).geometry.dispose()));
      }
    }
    return [...new Set(near)];
  };
}
