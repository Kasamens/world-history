// Small synthesised sounds. Nothing plays until the first press, and the speaker button turns it off for good.
let ac = null, on = true; try { on = localStorage.getItem('wh3d-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export function setSound(v) { on = v; try { localStorage.setItem('wh3d-sound', v ? 'on' : 'off'); } catch {} if (v) sfx('good'); }
function tone(f, at, len, type = 'sine', vol = 0.12, to = f) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
}
function hiss(len, freq, vol = 0.1) {
  const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
}
const PLAY = {
  tap: () => tone(520, 0, 0.09, 'triangle', 0.1, 640), good: () => { tone(523, 0, 0.16, 'triangle'); tone(784, 0.09, 0.24, 'triangle'); }, bad: () => tone(190, 0, 0.26, 'square', 0.045, 120),
  cut: () => hiss(0.09, 4200, 0.14), thud: () => { tone(120, 0, 0.2, 'sine', 0.22, 50); hiss(0.12, 500, 0.12); }, water: () => hiss(0.7, 900, 0.16), steam: () => hiss(0.4, 2400, 0.12), pull: () => hiss(0.16, 300, 0.2),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.5, 'triangle', 0.1)),
};
export function sfx(name) {
  if (!on || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); PLAY[name]?.(); } catch {}
}
