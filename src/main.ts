import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { nearest } from './shared/city';
import { buildWorld, PLACES, glows } from './world';
import { Auto } from './auto';
import { courseView } from './course';
import { Traffic } from './traffic';
import { drawMap, toggleMap } from './map';
import { JobsView } from './jobs-view';
import { startMenu } from './online';
import { spawnPoint } from './shared/net';
import { startAudio, sfx, honk, nextHorn, setEngine, toggleMute } from './audio';
import { Talk } from './talk';
import { visuals } from './visuals';
import { Characters } from './characters';
import { powerupView } from './powerups';
import { look, stats } from './garage';
import { graphics, touchControls, gamepad } from './devices';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 500);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b5a45, 1.4);
const sun = new THREE.DirectionalLight(0xffdfae, 2);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
scene.fog = new THREE.Fog(0, 80, 245);
let night = false;
const setSky = () => {
  const sky = night ? 0x0b1230 : 0xe9c9a0;
  scene.fog!.color.set(sky);
  glows.forEach(m => (m.emissiveIntensity = night ? 1.3 : 0));
  hemi.intensity = night ? 0.45 : 1.4; sun.intensity = night ? 0.15 : 2;
  scene.environmentIntensity = night ? 0.08 : 0.35;
};

const traffic = new Traffic(scene);
const world = buildWorld(scene, traffic.lamps);
setSky();
const auto = new Auto(); scene.add(auto.mesh);

const view = new JobsView(scene), showPowerups = powerupView(scene);
let jobs: any = null, sent = 0, crash = 0;
const track = courseView(scene);
const net = startMenu(scene, auto, () => { auto.stats = stats(); auto.paint(look()); });
view.deal = a => net.send({ t: 'deal', a });
const people = new Characters(scene), talk = new Talk();
const look3d = visuals(renderer, scene, camera);
graphics(renderer, sun, camera, look3d.quality); touchControls();
const keys = new Set<string>();
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  startAudio(); keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyH') honk();
  if (e.code === 'KeyJ') nextHorn();
  if (e.code === 'KeyV') toggleMute();
  if (e.code === 'KeyL') auto.lamp.intensity = auto.lamp.intensity ? 0 : 60;
  if (e.code === 'KeyN') { night = !night; setSky(); }
  if (e.code === 'KeyR') {
    auto.reset();
    if (net.active) { const s = spawnPoint(net.id); auto.mesh.position.set(s.x, 0, s.z); net.send({ t: 'reset' }); }
  }
  const answer = ({ KeyY: 'yes', KeyG: 'more', KeyX: 'no' } as Record<string, string>)[e.code];
  if (answer) view.deal(answer);
  if (e.code === 'KeyF') net.send({ t: 'use' });
  if (net.active && e.code.startsWith('Digit')) net.chat(Number(e.code[5]) - 1);
  if (e.code === 'KeyM') toggleMap();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const down = (...k: string[]) => (k.some(c => keys.has(c)) ? 1 : 0);

const area = document.getElementById('area')!, speed = document.getElementById('speed')!;
const clock = new THREE.Clock(), goal = new THREE.Vector3();
let lastHit = 0, drawn = 0, frames = 0, since = performance.now();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), p = auto.mesh.position;
  const fx = (net.active && net.state?.fx) || {}, flying = fx.fly > 0;
  auto.boost = fx.boost > 0;
  const pad = gamepad(), clamp = THREE.MathUtils.clamp;
  const hold = net.active && net.state?.count > 0;
  if (hold) auto.vel.set(0, 0);
  const solids = world(p);
  auto.update(dt, hold ? 0 : clamp(down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + pad.gas, -1, 1) * (fx.slow > 0 ? 0.25 : 1),
    clamp(down('KeyA', 'ArrowLeft') - down('KeyD', 'ArrowRight') + pad.steer, -1, 1) * (fx.reverse > 0 ? -1 : 1), keys.has('Space') || pad.brake, flying ? [] : solids);
  if (fx.slow > 0) auto.vel.multiplyScalar(Math.exp(-1.5 * dt));
  if (fx.spin > 0) auto.heading += 9 * dt;
  p.y += ((flying ? 7 : 0) - p.y) * Math.min(1, 4 * dt);
  const bump = traffic.update(dt, auto, net.active ? net.state : null, flying);
  auto.hit = Math.max(auto.hit, bump);
  showPowerups(net.active ? net.state : null);
  let events: any[] = [];
  if (net.active) {
    net.update(dt); jobs = net.state; events = net.events.splice(0);
    crash = Math.max(crash, auto.hit);
    if (jobs && performance.now() - sent > 66) {
      sent = performance.now(); net.send({ t: 'pos', x: p.x, z: p.z, h: auto.heading, hit: crash }); crash = 0;
    }
  }
  events.push(...people.update(events, { x: p.x, z: p.z, speed: auto.speed }, (jobs?.players ?? []).filter((q: any) => q.id !== net.id), jobs?.job ?? null, night, hold));
  for (const e of events) {
    if (e.cue !== 'crash') sfx(e.cue); // impact sound already plays on contact
  }
  if (jobs) view.update(jobs);
  view.show(!!jobs); // no stale job card back in the lobby
  view.say(talk.update(events));
  const path = net.active && jobs ? track(jobs.mode, p) : [];
  const ahead = hold && path.find(q => Math.hypot(q.x - p.x, q.z - p.z) > 8);
  if (ahead) auto.heading = auto.mesh.rotation.y = Math.atan2(ahead.x - p.x, ahead.z - p.z); // face the route
  if (auto.hit > 4 && performance.now() - lastHit > 600) { lastHit = performance.now(); sfx('crash'); }
  setEngine(auto.speed);
  goal.set(p.x - Math.sin(auto.heading) * 8, 4.6, p.z - Math.cos(auto.heading) * 8);
  camera.position.lerp(goal, 1 - Math.exp(-6 * dt));
  camera.lookAt(p.x, 1.8, p.z);
  sun.position.set(p.x + 30, 50, p.z + 20); sun.target.position.copy(p);
      const now = performance.now();
  if (now - drawn > 100) { // map and HUD at 10 fps: they do not need 60
    drawn = now; drawMap(p.x, p.z, auto.heading, jobs?.waiting ?? [], path, (jobs?.riders ?? []).map((r: any) => r.dest));
    view.waypoint(p.x, p.z, auto.heading, jobs?.riders ?? []);
    const place = PLACES.reduce((a, b) => Math.hypot(b[1] - p.x, b[2] - p.z) < Math.hypot(a[1] - p.x, a[2] - p.z) ? b : a)[0], street = nearest(p).s.name;
    const where = street ? `${place} · ${street}` : place, dial = `<b>${Math.round(Math.abs(auto.speed) * 3.6)}</b>km/h`;
    if (area.textContent !== where) area.textContent = where;
    if (speed.innerHTML !== dial) speed.innerHTML = dial;
  }
  // lower the render resolution if the device cannot keep up
  frames++;
  if (now - since > 6000) { frames = 0; since = now; } // tab was in the background
  else if (now - since > 3000) {
    const ratio = renderer.getPixelRatio();
    if (!document.hidden && frames / (now - since) < 0.04 && ratio > 0.7) { renderer.setPixelRatio(Math.max(0.7, ratio - 0.2)); look3d.resize(); }
    frames = 0; since = now;
  }
  const fov = 65 + Math.min(12, Math.abs(auto.speed) * 0.5);
  if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, 3 * dt); camera.updateProjectionMatrix(); }
  look3d.render(night);
});
