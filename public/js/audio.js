// Tiny synthesized sound set (WebAudio, no files). Off by default: a desk
// companion should be quiet unless invited.
let ac = null, master = null;
export const audio = { on: false };
const last = {};

function ensure() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = 0.18;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
}
export function setSound(on) { audio.on = on; if (on) ensure(); }

function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0, delay = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.4, freq = 1200, q = 1, delay = 0) {
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

export function sfx(name) {
  if (!audio.on || !ac) return;
  const now = performance.now();
  const gap = { bow: 90, coin: 70, hit: 80, pop: 60, chop: 150, thud: 140, zap: 120 }[name] || 40;
  if (now - (last[name] || 0) < gap) return;
  last[name] = now;
  switch (name) {
    case 'bow': noise(0.08, 0.25, 2400, 3); tone(320, 0.08, 'triangle', 0.08, 0.6); break;
    case 'coin': tone(1320, 0.12, 'sine', 0.12); tone(1760, 0.16, 'sine', 0.1, 0, 0.06); break;
    case 'hit': noise(0.06, 0.25, 900, 2); break;
    case 'pop': tone(520, 0.12, 'sine', 0.15, 0.5); noise(0.1, 0.15, 1500, 1); break;
    case 'bigdeath': tone(220, 0.6, 'triangle', 0.2, 0.4); noise(0.5, 0.3, 500, 0.7); break;
    case 'chop': noise(0.05, 0.2, 1800, 4); break;
    case 'thud': noise(0.12, 0.35, 220, 1.5); break;
    case 'crash': noise(0.7, 0.5, 300, 0.6); break;
    case 'zap': tone(880, 0.18, 'sawtooth', 0.04, 2.2); break;
    case 'build': [392, 494, 587].forEach((f, i) => tone(f, 0.5, 'triangle', 0.08, 0, i * 0.07)); break;
    case 'cameo': tone(587, .34, 'sine', .075); tone(880, .55, 'sine', .065, 0, .095); break;
    case 'horn': tone(146, 1.2, 'sawtooth', 0.05, 1.02); tone(110, 1.2, 'triangle', 0.08, 1.0, 0.05); break;
    case 'thunder': noise(1.1, 0.6, 160, 0.5); noise(0.15, 0.4, 3000, 1); break;
  }
}
