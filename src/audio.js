let ctx, noise, effects, muted = false;
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      effects = ctx.createGain();
      effects.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {}
}
// Lower the dhol, engine and effects under each reaction. Avoid abrupt gain changes.
function mix(duck = false) {
  if (!effects) return;
  const t = ctx.currentTime;
  effects.gain.cancelScheduledValues(t);
  effects.gain.setTargetAtTime(muted ? 0 : duck ? 0.4 : 1, t, muted || duck ? 0.012 : 0.08);
}
export function toggleMute() {
  muted = !muted;
  if (muted) hush();
  else { unlock(); mix(); }
  return muted;
}
function tone(type, f0, f1, dur, vol, at = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(effects); o.start(t); o.stop(t + dur);
}
function hiss(f, dur, vol, at = 0) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(b).connect(g).connect(effects); s.start(t); s.stop(t + dur);
}
const S = {
  bump: v => tone("triangle", 700, 1400, 0.12, 0.22 * v),
  throw: v => hiss(1600, 0.16, 0.25 * v),
  splat: v => { hiss(400, 0.25, 0.8 * v); tone("sine", 160, 60, 0.15, 0.4 * v); },
  shot: v => { tone('square', 900, 200, 0.07, 0.2 * v); hiss(2500, 0.06, 0.5 * v); },
  whoosh: v => hiss(900, 0.2, 0.25 * v),
  punch: v => hiss(500, 0.12, 0.25 * v),
  box: v => [660, 880, 1175, 1568].forEach((f, i) => tone('square', f, f, 0.08, 0.1 * v, i * 0.06)),
  coin: v => { tone('square', 988, 988, 0.07, 0.12 * v); tone('square', 1319, 1319, 0.22, 0.12 * v, 0.07); },
  nope: v => { tone('sawtooth', 220, 150, 0.16, 0.14 * v); tone('sawtooth', 160, 95, 0.26, 0.14 * v, 0.15); },
  siren: v => { for (const at of [0, 0.36]) { tone('sine', 620, 1150, 0.18, 0.13 * v, at); tone('sine', 1150, 620, 0.18, 0.13 * v, at + 0.18); } },
  bark: v => { for (const at of [0, 0.17]) { tone('sawtooth', 420, 170, 0.09, 0.2 * v, at); hiss(900, 0.07, 0.25 * v, at); } },
  whistle: v => { tone('sine', 1400, 2300, 0.14, 0.14 * v); tone('sine', 2300, 1500, 0.2, 0.14 * v, 0.17); },
  moo: v => { tone('sawtooth', 150, 110, 0.7, 0.14 * v); tone('sine', 220, 150, 0.7, 0.12 * v); },
  windup: v => { tone('sawtooth', 90, 420, 0.62, 0.09 * v); tone('sine', 180, 760, 0.62, 0.1 * v); },
  miss: v => { tone('sine', 520, 140, 0.35, 0.16 * v); hiss(700, 0.2, 0.2 * v); },
  pow: v => { tone('sine', 220, 45, 0.25, 0.7 * v); hiss(1200, 0.1, 0.7 * v); tone('triangle', 500, 1100, 0.25, 0.15 * v, 0.08); },
  bounce: v => tone('sine', 300, 120, 0.06, 0.2 * v),
  knock: v => tone('square', 260, 160, 0.06, 0.16 * v),
  jump: v => tone('sine', 260, 520, 0.12, 0.12 * v),
  splash: v => { hiss(700, 0.5, 0.7 * v); tone('sine', 500, 90, 0.35, 0.2 * v); },
  honk: v => { for (const at of [0, 0.22]) { tone('sawtooth', 415, 410, 0.15, 0.1 * v, at); tone('sawtooth', 523, 518, 0.15, 0.1 * v, at); } },
  horn: v => { for (const f of [233, 277, 349]) tone('sawtooth', f, f * 0.99, 0.7, 0.07 * v); },
  pipe: v => { tone('sine', 700, 180, 0.18, 0.25 * v); tone('sine', 200, 800, 0.2, 0.25 * v, 0.2); },
  bell: v => { for (const at of [0, 0.14, 0.28]) tone('triangle', 1250, 1240, 0.12, 0.14 * v, at); },
  thud: v => { tone('sine', 110, 40, 0.2, 0.5 * v); hiss(300, 0.12, 0.4 * v); },
  holed: v => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.25 * v, i * 0.09)),
  beep: v => tone('square', 440, 440, 0.12, 0.12 * v),
  go: v => tone('square', 880, 880, 0.3, 0.14 * v),
};
export function play(n, dist = 0) { if (!ctx || muted || ctx.state !== 'running') return; const v = 1 / (1 + dist / 14); if (v > 0.12) S[n]?.(v); }
// The scooter's engine, and a small dhol beat that speeds up when you have the parcel
let eng, eg, beatAt = 0, beatN = 0; export let music = true; export const setMusic = v => (music = v); export const isMuted = () => muted;
export function engine(v, on) { if (!ctx || ctx.state !== 'running') return; if (!eng) { eng = ctx.createOscillator(); eg = ctx.createGain(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; eng.type = 'sawtooth'; eg.gain.value = 0; eng.connect(f).connect(eg).connect(effects); eng.start(); } const t = ctx.currentTime; eng.frequency.setTargetAtTime(52 + Math.abs(v) * 5.2, t, 0.08); eg.gain.setTargetAtTime(on && !muted ? 0.035 + Math.min(0.03, Math.abs(v) * 0.0015) : 0, t, 0.1); }
export function beat(on, fast) { if (!ctx || muted || !music || !on || ctx.state !== 'running') { beatAt = 0; return; } const t = ctx.currentTime, d = fast ? 0.135 : 0.165; if (!beatAt || beatAt < t - 0.5) beatAt = t + 0.05; while (beatAt < t + 0.2) { const a = beatAt - t, k = 'D.tD.tDt'[beatN % 8], bar = (beatN >> 5) % 4; if (k === 'D') tone('sine', 118, 58, 0.17, 0.2, a); if (k === 't') { tone('triangle', 420, 330, 0.05, 0.07, a); hiss(2600, 0.03, 0.05, a); } if (beatN % 4 === 0) { const f = [147, 165, 196, 220, 196, 165, 147, 131][(beatN / 4 + bar * 3) % 8 | 0]; tone('sawtooth', f, f, 0.12, 0.028, a); } beatN++; beatAt += d; } }
Object.assign(S, { boom: v => { hiss(180, 0.6, 1 * v); tone('sine', 120, 28, 0.6, 0.8 * v); hiss(1200, 0.2, 0.5 * v); }, whee: v => tone('sine', 500, 2600, 0.7, 0.12 * v), beep2: v => { for (const at of [0, 0.13]) tone('square', 610, 600, 0.09, 0.09 * v, at); }, zoom: v => { tone('sawtooth', 120, 700, 0.5, 0.08 * v); hiss(1500, 0.5, 0.25 * v); }, skid: v => hiss(2100, 0.22, 0.16 * v) });
Object.assign(S, {
  boing: v => { tone('sine', 180, 620, 0.09, 0.3 * v); tone('sine', 620, 240, 0.16, 0.24 * v, 0.09); tone('sine', 260, 520, 0.12, 0.12 * v, 0.24); },
  slideUp: v => tone('sine', 320, 1900, 0.6, 0.16 * v), slideDown: v => tone('sine', 1700, 220, 0.6, 0.18 * v),
  cheer: v => { for (const [f, at] of [[900, 0], [1300, 0.08], [1700, 0.2]]) hiss(f, 0.9, 0.22 * v, at); tone('sine', 1500, 2400, 0.16, 0.08 * v, 0.1); tone('sine', 2400, 1600, 0.22, 0.08 * v, 0.28); },
  seeti: v => { hiss(4200, 0.8, 0.3 * v); tone('square', 2350, 2300, 0.75, 0.04 * v); }, // pressure cooker
  crash: v => { for (const [f, at] of [[1900, 0], [2600, 0.07], [1450, 0.13], [3100, 0.22], [2100, 0.33], [1700, 0.47]]) { tone('triangle', f, f * 0.97, 0.22, 0.13 * v, at); hiss(f * 1.4, 0.06, 0.2 * v, at); } },
  squish: v => { tone('sine', 420, 60, 0.18, 0.45 * v); hiss(500, 0.16, 0.5 * v); tone('sine', 90, 240, 0.2, 0.16 * v, 0.16); }, pop: v => { tone('sine', 300, 1300, 0.08, 0.35 * v); tone('sine', 700, 1500, 0.1, 0.16 * v, 0.1); },
  grow: v => { for (let i = 0; i < 6; i++) tone('square', 150 + i * 70, 190 + i * 90, 0.09, 0.1 * v, i * 0.075); }, shrink: v => { for (let i = 0; i < 6; i++) tone('square', 900 - i * 110, 800 - i * 110, 0.08, 0.09 * v, i * 0.07); },
  dj: v => { for (let i = 0; i < 6; i++) { tone('sine', 130, 45, 0.18, 0.55 * v, i * 0.32); tone('sawtooth', [392, 440, 523, 440, 587, 523][i], [392, 440, 523, 440, 587, 523][i], 0.13, 0.08 * v, i * 0.32 + 0.16); } },
  tick: v => tone('square', 1100, 1100, 0.03, 0.05 * v), trick: v => { tone('triangle', 784, 1568, 0.12, 0.2 * v); tone('triangle', 1175, 2349, 0.14, 0.14 * v, 0.07); } });
// One foreground voice. A new line replaces the old one, including phone speech.
let playing = null;
export function hush() {
  try { playing?.stop(); } catch {}
  try { window.speechSynthesis?.cancel(); } catch {}
  playing = null;
  mix();
}
export function clip(buf, vol = 1, from = 0, len = 5, preview = false) {
  if (!ctx || (muted && !preview) || ctx.state === 'closed') return;
  hush();
  const s = playing = ctx.createBufferSource(), g = ctx.createGain();
  const l = Math.min(len, buf.duration - from), t = ctx.currentTime;
  s.buffer = buf;
  mix(vol > 0);
  s.onended = () => {
    if (playing === s) { playing = null; mix(); }
  };
  g.gain.setValueAtTime(vol, t);
  g.gain.setValueAtTime(vol, t + Math.max(0, l - 0.06));
  g.gain.linearRampToValueAtTime(0.0001, t + l);
  s.connect(g).connect(ctx.destination);
  s.start(t, from, l);
}
