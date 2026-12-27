import * as THREE from 'three';
import { ITEMS } from './shared/rules';
import { boxSpots } from './shared/races';

export function powerupView(scene: THREE.Scene) {
  // one badge per item: its picture and name, so you can choose before driving into it
  const badges = Object.fromEntries(Object.entries(ITEMS).map(([key, text]) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 360;
    const g = c.getContext('2d')!, [title] = text.split(':'), space = title.indexOf(' ');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ff7b00'; g.beginPath(); g.arc(256, 130, 122, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 12; g.stroke();
    g.font = '140px sans-serif'; g.fillStyle = '#fff'; g.fillText(title.slice(0, space), 256, 138);
    g.fillStyle = '#123c2e'; g.fillRect(0, 272, 512, 88); g.fillStyle = '#ffe9a8'; g.font = 'bold 48px sans-serif'; g.fillText(title.slice(space + 1), 256, 318, 490);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    return [key, new THREE.SpriteMaterial({ map, toneMapped: false, fog: false })];
  }));
  const ringGeo = new THREE.RingGeometry(2, 2.8, 32).rotateX(-Math.PI / 2), ringMat = new THREE.MeshBasicMaterial({ color: 0xff7b00 });
  let boxes: THREE.Sprite[] = [], mode = '';
  const traps = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.6), new THREE.MeshBasicMaterial({ color: 0xaadd00 })); m.visible = false; scene.add(m); return m; });
  const hud = document.createElement('div'), splat = document.createElement('div');
  hud.id = 'power';
  hud.style.cssText = 'left:50%;top:12px;transform:translateX(-50%);text-align:center';
  splat.style.cssText = 'inset:0;border:0;pointer-events:none;background:radial-gradient(circle at 30% 40%,#e0218acc 18%,transparent 19%),radial-gradient(circle at 70% 55%,#ff7b00cc 22%,transparent 23%),radial-gradient(circle at 50% 25%,#7b2fffcc 14%,transparent 15%)';
  document.body.append(splat, hud);
  return (s: any) => {
    hud.style.display = s ? '' : 'none';
    splat.style.display = s?.fx.splat > 0 ? '' : 'none';
    if (s && s.mode !== mode) {
      mode = s.mode; boxes.forEach(b => scene.remove(b, b.userData.ring));
      boxes = boxSpots(mode).map(p => {
        const m = new THREE.Sprite(); m.position.set(p.x, 2.2, p.z); m.scale.set(3.4, 2.4, 1);
        m.userData.ring = new THREE.Mesh(ringGeo, ringMat); m.userData.ring.position.set(p.x, 0.2, p.z);
        scene.add(m, m.userData.ring); return m;
      });
    }
    boxes.forEach((m, i) => {
      const key = s?.boxes[i];
      m.visible = m.userData.ring.visible = !!key; if (key) m.material = badges[key];
      m.position.y = 2.2 + Math.sin(performance.now() / 250 + i) * 0.2;
    });
    traps.forEach((m, i) => { const t = s?.traps[i]; m.visible = !!t; if (t) m.position.set(t.x, 0.6, t.z); });
    if (s) { const text = s.over || [s.fx.shield > 0 ? `🛡️ ${Math.ceil(s.fx.shield)}s` : '', s.double ? '💰×2' : '',
      s.item ? `F: ${ITEMS[s.item]}` : (s.rest > 0 ? `Next pickup in ${Math.ceil(s.rest)}s` : 'Powerups are optional: drive into one to take it')].filter(Boolean).join(' | '); if (hud.textContent !== text) hud.textContent = text; }
  };
}
