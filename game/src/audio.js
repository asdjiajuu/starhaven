// STARHAVEN — synthesized WebAudio SFX, no assets.
let ctx = null; let muted = false;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  click() { tone(660, 0.06, 'square', 0.05); },
  build() { tone(220, 0.12, 'triangle', 0.12); tone(330, 0.14, 'triangle', 0.1, 0.08); tone(440, 0.18, 'triangle', 0.1, 0.16); },
  error() { tone(160, 0.18, 'sawtooth', 0.08); },
  coin() { tone(880, 0.08, 'sine', 0.1); tone(1320, 0.12, 'sine', 0.08, 0.07); },
  day() { tone(523, 0.1, 'sine', 0.07); tone(659, 0.1, 'sine', 0.07, 0.09); },
  event() { tone(392, 0.12, 'triangle', 0.1); tone(311, 0.16, 'triangle', 0.1, 0.1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, i * 0.14)); },
  lose() { [400, 350, 300, 220].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.07, i * 0.18)); },
};
