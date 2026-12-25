// Makes the app's own music from scratch, so there is no licence to worry about.
// Run: node tools/make_music.js   (uses macOS afconvert to compress)
import { writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const SR = 44100;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function track(seconds) {
  const n = Math.round(seconds * SR), L = new Float32Array(n), R = new Float32Array(n);
  // Tails wrap to the start, so the loop has no gap.
  const add = (t, len, pan, fn) => {
    const s = Math.round(t * SR), m = Math.round(len * SR);
    for (let i = 0; i < m; i++) { const v = fn(i / SR, i / m), k = (s + i) % n; L[k] += v * (1 - pan); R[k] += v * (1 + pan); }
  };
  const save = (file, drive) => {
    let peak = 0; for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * drive); R[i] = Math.tanh(R[i] * drive); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
    const b = Buffer.alloc(44 + n * 4);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
    b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
    for (let i = 0; i < n; i++) { b.writeInt16LE(L[i] / peak * 29000, 44 + i * 4); b.writeInt16LE(R[i] / peak * 29000, 46 + i * 4); }
    writeFileSync('tmp.wav', b);
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '128000', 'tmp.wav', file]); rmSync('tmp.wav');
  };
  return { add, save };
}
const kick = (t) => Math.sin(2 * Math.PI * (45 * t + 6 * (1 - Math.exp(-t * 35)))) * Math.exp(-t * 7);
const clap = (t) => rnd() * Math.exp(-t * 22) * (t < 0.03 ? 0.6 + 0.4 * Math.sin(t * 900) : 1);
const sq = (p) => Math.sign(Math.sin(2 * Math.PI * p));
const bell = (f) => (t) => (sq(f * t) + sq(f * 1.48 * t)) * 0.5 * Math.exp(-t * 11);

{ // Track 1: dark, driving, cowbell-led
  const beat = 60 / 134, T = track(beat * 64);
  const lead = [69, 0, 69, 72, 0, 69, 67, 0, 69, 0, 76, 74, 0, 72, 67, 0];
  const lead2 = [69, 0, 69, 72, 0, 76, 74, 0, 72, 0, 69, 67, 0, 64, 67, 0];
  const bass = [33, 33, 29, 31];
  for (let bar = 0; bar < 16; bar++) {
    const t0 = bar * 4 * beat, root = bass[Math.floor(bar / 2) % 4], full = bar >= 4;
    for (const b of [0, 1.5, 2.5]) T.add(t0 + b * beat, beat * 1.4, 0, (t, p) => Math.tanh(Math.sin(2 * Math.PI * hz(root + (b === 2.5 ? 12 : 0)) * t) * 3) * 0.55 * (1 - p) ** 0.6);
    for (const b of full ? [0, 1, 2, 3] : [0, 2]) T.add(t0 + b * beat, 0.45, 0, (t) => kick(t) * 1.1);
    for (const b of [1, 3]) T.add(t0 + b * beat, 0.22, 0, (t) => clap(t) * 0.5);
    if (full) for (let h = 0; h < 16; h++) T.add(t0 + h * beat / 4, 0.05, h % 2 ? 0.3 : -0.3, (t) => rnd() * Math.exp(-t * 90) * (h % 4 === 2 ? 0.28 : 0.12));
    (bar % 4 === 3 ? lead2 : lead).forEach((nn, i) => nn && T.add(t0 + i * beat / 4, 0.3, i % 2 ? 0.2 : -0.2, (t) => bell(hz(nn))(t) * (full ? 0.34 : 0.22)));
  }
  T.save('content/music/night-interval.m4a', 1.3);
}
{ // Track 2: slow build for stories
  const beat = 60 / 84, T = track(beat * 64);
  const chords = [[57, 60, 64, 69], [53, 57, 60, 69], [48, 55, 64, 67], [55, 59, 62, 67]];
  const tune = [76, 74, 72, 74, 76, 79, 76, 74];
  for (let bar = 0; bar < 16; bar++) {
    const t0 = bar * 4 * beat, c = chords[bar % 4], lift = 0.45 + 0.55 * Math.min(1, bar / 10);
    for (const nn of c) for (const d of [-0.06, 0.06]) T.add(t0, 4.6 * beat, d * 6, (t, p) => {
      let v = 0; for (let k = 1; k < 7; k++) v += Math.sin(2 * Math.PI * hz(nn + d) * k * t) / k ** (2.2 - lift * 0.7);
      return v * 0.09 * lift * Math.min(1, t * 1.6) * Math.min(1, (1 - p) * 5);
    });
    T.add(t0, 4 * beat, 0, (t, p) => Math.sin(2 * Math.PI * hz(c[0] - 24 + (c[0] > 55 ? 0 : 12)) * t) * 0.3 * lift * Math.min(1, t * 4) * (1 - p) ** 0.4);
    for (const b of bar >= 8 ? [0, 0.5, 2, 2.5] : [0, 0.5]) T.add(t0 + b * beat, 0.5, 0, (t) => kick(t) * (b % 1 ? 0.35 : 0.6) * lift);
    if (bar >= 4) for (let i = 0; i < 2; i++) { const nn = tune[(bar * 2 + i) % 8]; T.add(t0 + i * 2 * beat, 2.4 * beat, 0.1, (t, p) => (Math.sin(2 * Math.PI * hz(nn) * t + 0.15 * Math.sin(2 * Math.PI * 5 * t)) + 0.3 * Math.sin(4 * Math.PI * hz(nn) * t)) * 0.16 * lift * Math.exp(-t * 0.8) * Math.min(1, t * 25) * Math.min(1, (1 - p) * 8)); }
  }
  T.save('content/music/last-mile.m4a', 1.1);
}
