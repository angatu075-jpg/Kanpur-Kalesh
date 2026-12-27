// Every sound is synthesised here or spoken by the browser, so there are no audio files to license.
let ac: AudioContext | undefined, out: GainNode, engine: OscillatorNode, noise: AudioBuffer;
let muted = false, horn = 0;

export function startAudio() {
  if (ac) return;
  if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.lang = 'hi-IN'; u.volume = 0; speechSynthesis.speak(u); } // wake the voice early
  ac = new AudioContext(); out = ac.createGain(); out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1));
  engine = ac.createOscillator(); engine.type = 'sawtooth';
  const g = ac.createGain(); g.gain.value = 0.015; engine.connect(g).connect(out); engine.start();
  const hum = ac.createBufferSource(), low = ac.createBiquadFilter(), vol = ac.createGain();
  hum.buffer = noise; hum.loop = true; low.frequency.value = 350; vol.gain.value = 0.05;
  hum.connect(low).connect(vol).connect(out); hum.start();
  setInterval(() => Math.random() < 0.35 && !muted && tone(300 + Math.random() * 350, 0, 0.2, 'square', 0.015), 1200); // far-off horns
}
function tone(freq: number, at: number, len: number, type: OscillatorType = 'square', vol = 0.1, to = freq) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
function thud(at: number, len: number, freq: number, vol: number) {
  if (!ac) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at;
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len);
}
const SFX: Record<string, () => void> = {
  pickup: () => [660, 990, 1320].forEach((f, i) => tone(f, i * 0.06, 0.12, 'triangle')),
  board: () => [523, 784, 1046].forEach((f, i) => tone(f, i * 0.08, 0.15, 'triangle')),
  done: () => { [0, 0.15, 0.3, 0.4].forEach(t => { thud(t, 0.15, 180, 0.6); tone(120, t, 0.15, 'sine', 0.3, 60); }); [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.5 + i * 0.09, 0.25, 'sawtooth', 0.07)); },
  fail: () => [311, 294, 277, 233].forEach((f, i) => tone(f, i * 0.35, i === 3 ? 0.9 : 0.3, 'sawtooth', 0.12, f * 0.94)),
  crash: () => { thud(0, 0.35, 600, 0.7); tone(160, 0.1, 0.4, 'sine', 0.3, 700); }, // boing
  stolen: () => { tone(900, 0, 0.5, 'sawtooth', 0.15, 80); thud(0, 0.3, 2000, 0.3); },
};
export const sfx = (cue?: string) => cue && !muted && SFX[cue]?.();

export function honk() {
  const tunes = [[440, 554], [620, 620, 620], [392, 523, 659, 523, 392]];
  tunes[horn].forEach((f, i) => tone(f, i * 0.14, 0.13, 'square', 0.12));
}
export const nextHorn = () => { horn = (horn + 1) % 3; honk(); };
export const setEngine = (speed: number) => { if (ac) engine.frequency.value = 45 + Math.abs(speed) * 7; };
export function toggleMute() {
  muted = !muted; if (ac) out.gain.value = muted ? 0 : 1;
  if (muted) speechSynthesis?.cancel();
}

const PITCH: [RegExp, number][] = [[/Aunty/, 1.25], [/uncle|police/i, 0.95], [/College/, 1.15], [/Chai/, 1], [/Tum/, 1.05]];
if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices(); // load the list early
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
let talking: SpeechSynthesisUtterance | undefined; // kept so the browser still fires onend
/** Speaks a line and calls done when it ends. Returns false if there is no voice to wait for. */
export function speak(who: string, text: string, done: () => void) {
  if (muted || !('speechSynthesis' in window) || !speechSynthesis.getVoices().length) return false;
  // say only the name of a powerup, and never read emoji aloud
  if (who === 'Powerup') text = text.split(':')[0];
  text = text.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'hi-IN'; u.pitch = PITCH.find(([r]) => r.test(who))?.[1] ?? 1; u.rate = 1.1; u.volume = 1; u.text = text.replace(/(गुरू|अमां|बे|का हो)(?=\s)/g, '$1,'); // short pauses, Kanpur cadence
  const hindi = speechSynthesis.getVoices().filter(v => /^hi/i.test(v.lang));
  const female = /Aunty/.test(who), wanted = female ? /swara|kalpana|lekha|female/i : /madhur|hemant|rishi|(^|\W)male/i;
  // voices installed on the device start at once; online ones wait for the network
  const local = hindi.filter(v => v.localService);
  const voice = local.find(v => wanted.test(v.name)) ?? local[0] ?? hindi.find(v => wanted.test(v.name)) ?? hindi.find(v => /natural|google|enhanced/i.test(v.name)) ?? hindi[0];
  if (voice) u.voice = voice;
  // lower engine and horns while someone talks
  const level = (v: number) => { if (ac && !muted) out.gain.setTargetAtTime(v, ac.currentTime, 0.08); };
  u.onstart = () => level(0.2); u.onend = u.onerror = () => { level(1); done(); };
  talking = u;
  speechSynthesis.speak(u);
  return true;
}
