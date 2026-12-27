// Graphics presets, touch buttons and gamepad input.
import * as THREE from 'three';
export function graphics(renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight, camera: THREE.PerspectiveCamera, quality: (name: string) => void) {
  const presets: Record<string, number[]> = { Low: [0.7, 0, 260], Medium: [1, 0, 300], High: [1.25, 1024, 500], Ultra: [2, 2048, 500] };
  const s = document.createElement('select');
  s.id = 'gfx'; s.title = 'Graphics quality';
  s.style.cssText = 'position:fixed;right:12px;bottom:120px';
  s.innerHTML = Object.keys(presets).map(n => `<option>${n}</option>`).join('');
  const apply = () => {
    const [ratio, shadow, far] = presets[s.value];
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratio)); renderer.setSize(innerWidth, innerHeight);
    sun.castShadow = shadow > 0;
    if (shadow) { sun.shadow.mapSize.set(shadow, shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    const decor = sun.parent?.getObjectByName('decor');
    if (decor) decor.visible = s.value !== 'Low';
    camera.far = far; camera.updateProjectionMatrix(); quality(s.value);
    try { localStorage.setItem('kak-gfx', s.value); } catch { /* private mode */ }
  };
  let saved: string | null = null;
  try { saved = localStorage.getItem('kak-gfx'); } catch { /* private mode */ }
  s.value = saved && presets[saved] ? saved : matchMedia('(pointer: coarse)').matches ? 'Medium' : 'High';
  s.onchange = () => { apply(); s.blur(); };
  apply(); document.body.append(s);
}

export function touchControls() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  document.getElementById('help')!.style.display = 'none';
  for (const [label, code, pos] of [['◀', 'KeyA', 'left:12px;bottom:20px'], ['▶', 'KeyD', 'left:96px;bottom:20px'],
    ['▲', 'KeyW', 'right:12px;bottom:200px'], ['▼', 'KeyS', 'right:12px;bottom:130px'], ['⛔', 'Space', 'right:96px;bottom:130px'],
    ['F', 'KeyF', 'right:96px;bottom:200px'], ['📢', 'KeyH', 'left:54px;bottom:100px'], ['⏸', 'Escape', 'left:12px;top:180px']]) {
    const b = document.createElement('button');
    b.textContent = label; b.style.cssText = `position:fixed;${pos};width:66px;height:60px;touch-action:none;user-select:none;opacity:.8;z-index:4`;
    const fire = (type: string) => dispatchEvent(new KeyboardEvent(type, { code }));
    b.onpointerdown = () => fire('keydown');
    b.onpointerup = b.onpointercancel = b.onpointerleave = () => fire('keyup');
    document.body.append(b);
  }
}

let held: boolean[] = [];
export function gamepad() {
  const g = navigator.getGamepads?.().find(Boolean);
  if (!g) return { gas: 0, steer: 0, brake: false };
  const now = g.buttons.map(b => b.pressed);
  for (const [i, code] of [[2, 'KeyH'], [3, 'KeyF'], [9, 'Escape']] as const)
    if (now[i] && !held[i]) dispatchEvent(new KeyboardEvent('keydown', { code }));
  held = now;
  return { gas: g.buttons[7].value - g.buttons[6].value, steer: Math.abs(g.axes[0]) > 0.15 ? -g.axes[0] : 0, brake: g.buttons[0].pressed };
}
