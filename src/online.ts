import * as THREE from 'three';
import { Auto } from './auto';
import { sign } from './world';
import { MODES } from './shared/rules';
import { RACES } from './shared/races';
import { openGarage, look, ride, save, persist } from './garage';

export function startMenu(scene: THREE.Scene, auto: Auto, onPlay: () => void) {
  const box = document.createElement('div'), board = document.createElement('div');
  box.style.cssText = 'left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;min-width:270px;z-index:5';
  board.style.cssText = 'right:12px;top:200px;display:none';
  box.id = 'menu'; board.id = 'board';
  document.body.append(box, board);
  const net = {
    active: false, id: 0, state: null as any, events: [] as any[],
    send(m: object) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    update, chat: (i: number) => net.send({ t: 'chat', i }),
  };
  let banked = 0, mode = 'route0', traffic = true, paused = false, panel = '';
  let ws: WebSocket | undefined, code = '', token = '', playing = false;
  const others = new Map<number, Auto>();
  let shown = '', ranking = '';
  const invite = new URLSearchParams(location.search).get('room') ?? '';

  function menu(error = '') {
    const card = (k: string, name: string, info: string) => `<button class="ride${ride() === k ? ' on' : ''}" data-k="${k}"><b>${name}</b><br><small>${info}</small></button>`;
    box.innerHTML = `<h1>कानपुर ऑटो कलेश</h1><p>Reach the finish. Most money wins.</p>${card('auto', '🛺 Auto', '3 seats, faster')} ${card('erick', '🔋 E-rickshaw', '4 seats, slower')}<p><input id="nm" placeholder="Your name" maxlength="14"> <button id="host">Host a race</button></p>
      <p><input id="cd" placeholder="Room code" maxlength="6" size="10"> <button id="join">Join</button> <button id="gar">Garage</button></p><p>${error}</p>`;
    box.querySelectorAll<HTMLElement>('.ride').forEach(b => (b.onclick = () => { try { localStorage.setItem('kak-ride', b.dataset.k!); } catch { /* private mode */ } menu(); }));
    const val = (id: string) => (box.querySelector('#' + id) as HTMLInputElement).value.trim();
    (box.querySelector('#cd') as HTMLInputElement).value = invite;
    const on = (id: string, f: () => void) => ((box.querySelector('#' + id) as HTMLElement).onclick = f);
    on('host', () => connect({ t: 'host', name: val('nm'), look: look() }));
    on('gar', () => openGarage(box, () => menu()));
    on('join', () => connect({ t: 'join', code: val('cd'), name: val('nm'), look: look() }));
  }

  function connect(hello: object) {
    ws?.close();
    const sock = (ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`));
    sock.onopen = () => sock.send(JSON.stringify(hello));
    sock.onclose = () => {
      if (sock !== ws) return;
      if (token) setTimeout(() => connect({ t: 'resume', code, token }), 1500);
      else menu('Cannot reach the game server.');
    };
    sock.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'joined') { code = m.code; token = m.token; net.id = m.id; net.active = true; }
      else if (m.t === 'error') { token = ''; playing = false; net.active = false; box.style.display = ''; ws = undefined; sock.close(); menu(m.msg); }
      else if (m.t === 'lobby') lobby(m);
      else if (m.t === 'fix') auto.mesh.position.set(m.x, 0, m.z);
      else if (m.t === 'state') {
        results(m);
        net.state = m; net.events.push(...m.events);
        if (m.money > banked) { save.wallet += m.money - banked; persist(); } // earnings go to the garage
        banked = m.money;
      }
    };
  }

  function lobby(m: any) {
    if (m.started) {
      panel = ''; paused = false; box.style.display = 'none';
      if (!playing) { playing = true; shown = ''; (document.activeElement as HTMLElement)?.blur(); onPlay(); }
      return;
    }
    if (playing) { playing = false; banked = 0; net.state = null; box.style.display = ''; }
    const host = m.host === net.id;
    box.innerHTML = `<h2>Room ${code}</h2><p>${m.players.map((p: any) => `${p.name} ${p.id === m.host ? '(host)' : p.ready ? '✅' : '…'}`).join('<br>')}</p>${host ? `<p><select id="md">${Object.keys(RACES).map(k => [k, MODES[k]]).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></p>` : ''}${host ? `<p><label><input type="checkbox" id="tr"> Traffic</label></p>` : ''}
      <button id="copy">Copy invite link</button> <button id="go">${host ? 'Start game' : 'Ready / not ready'}</button>`;
    (box.querySelector('#copy') as HTMLElement).onclick = () => navigator.clipboard?.writeText(`${location.origin}/?room=${code}`);
    const go = box.querySelector('#go') as HTMLButtonElement;
    go.disabled = host && !m.players.every((p: any) => p.id === m.host || p.ready);
    const md = box.querySelector('#md') as HTMLSelectElement | null;
    if (md) { md.value = mode; md.onchange = () => (mode = md.value); }
    const tr = box.querySelector('#tr') as HTMLInputElement | null;
    if (tr) { tr.checked = traffic; tr.onchange = () => (traffic = tr.checked); }
    go.onclick = () => net.send({ t: host ? 'start' : 'ready', mode, traffic });
  }

  /** Results after a round, or the pause menu (Esc). The host can replay without leaving the room. */
  function results(s: any) {
    const host = s.host === net.id, key = s.over || paused ? `${s.over}|${host}` : '';
    if (key === panel) return;
    panel = key; box.style.display = key ? '' : 'none';
    if (!key) return;
    box.innerHTML = `<h3>${s.over || 'Menu (the game keeps running)'}</h3>` + (host
      ? '<button id="ag">Play again</button> <button id="bk">Change settings</button>' : s.over ? '<p>Waiting for the host…</p>' : '') +
      (s.over ? '' : ' <button id="rs">Resume</button>');
    const on = (id: string, f: () => void) => { const el = box.querySelector('#' + id) as HTMLElement | null; if (el) el.onclick = f; };
    on('ag', () => net.send({ t: 'again' })); on('bk', () => net.send({ t: 'back' }));
    on('rs', () => { paused = false; results(net.state); });
  }
  addEventListener('keydown', e => { if (e.code === 'Escape' && playing && net.state) { paused = !paused; results(net.state); } });

  /** Draw the other players, bump into them, and refresh the leaderboard. */
  function update(dt: number) {
    const list: any[] = net.state?.players ?? [];
    for (const [id, a] of others) if (!list.some(p => p.id === id && p.on)) { scene.remove(a.mesh); others.delete(id); }
    const me = auto.mesh.position;
    const mine = list.find(p => p.id === net.id);
    if (mine) auto.seat(mine.seats);
    if (mine && mine.look.slogan !== shown) { shown = mine.look.slogan; auto.paint(mine.look); } // the server picks the slogan
    for (const p of list) {
      if (p.id === net.id || !p.on) continue;
      let a = others.get(p.id);
      if (!a) {
        a = new Auto(); a.mesh.position.set(p.x, 0, p.z);
        const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: sign(p.name).map }));
        tag.scale.set(4, 0.75, 1); tag.position.y = 3.3; a.mesh.add(tag);
        a.paint(p.look);
        others.set(p.id, a); scene.add(a.mesh);
      }
      a.seat(p.seats);
      const k = 1 - Math.exp(-12 * dt), r = a.mesh.rotation;
      a.mesh.position.x += (p.x - a.mesh.position.x) * k; a.mesh.position.z += (p.z - a.mesh.position.z) * k;
      r.y += Math.atan2(Math.sin(p.h - r.y), Math.cos(p.h - r.y)) * k;
      const dx = me.x - a.mesh.position.x, dz = me.z - a.mesh.position.z, d = Math.hypot(dx, dz);
      if (d > 0 && d < 2.4) {
        me.x += (dx / d) * (2.4 - d); me.z += (dz / d) * (2.4 - d);
        auto.vel.x += (dx / d) * 2; auto.vel.y += (dz / d) * 2;
      }
    }
    board.style.display = '';
    const html = `<b>Room ${code}</b><br>` + [...list].sort((a, b) => b.money - a.money || b.drops - a.drops).map((p, i) => `${i + 1}. ${p.name}: ₹${p.money}`).join('<br>');
    if (html !== ranking) board.innerHTML = ranking = html;
  }
  menu();
  return net;
}
