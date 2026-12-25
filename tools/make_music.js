// Original gym phonk made from scratch: slammed kick, gliding 808, cowbell lead,
// a filtered build and a drop. Run: node tools/make_music.js [id]
import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const SR = 32000, TAU = Math.PI * 2, hz = (n) => 440 * 2 ** ((n - 69) / 12);
let seed; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
const M = [0, 1, 3, 5, 7, 8, 10]; // phrygian: dark and tense
const songs = [
  { id: 'night-shift', bpm: 140, key: 41, lead: '0.0.3.0.4.3.1.0.', alt: '0.0.3.0.7.6.4.3.', bass: [0, 0, 5, 1], kick: 'x..x..x.x..x..x.', seed: 11 },
  { id: 'red-line', bpm: 156, key: 38, lead: '7.7.7.8.7.4.3.4.', alt: '7.7.a.8.7.8.7.4.', bass: [0, 0, 1, 0], kick: 'x...x...x...x...', seed: 23, four: true },
  { id: 'last-rep', bpm: 128, key: 43, lead: '4..4..3.4..7..3.', alt: '4..4..3.1..0..1.', bass: [0, 5, 3, 1], kick: 'x...x...x...x...', seed: 37, four: true },
  { id: 'iron-lung', bpm: 134, key: 36, lead: '0000..3.0000..1.', alt: '7777..8.4444..3.', bass: [0, 1, 0, 6], kick: 'x..x..x...x.x...', seed: 41 },
  { id: 'cold-start', bpm: 146, key: 40, lead: 'a.8.7.4.8.7.4.3.', alt: 'a.8.7.4.3.1.0.1.', bass: [0, 0, 3, 5], kick: 'x..x..x.x..x..x.', seed: 59 },
  { id: 'no-brakes', bpm: 160, key: 42, lead: '0.4.0.3.0.4.7.3.', alt: '0.4.0.3.0.1.3.4.', bass: [0, 6, 5, 1], kick: 'x...x...x...x...', seed: 67, four: true },
];
const degree = (c) => { const n = parseInt(c, 16); return M[n % 7] + 12 * Math.floor(n / 7); };

function render(s) {
  seed = s.seed;
  const step = 60 / s.bpm / 4, bars = 16, n = Math.round(bars * 16 * step * SR);
  const drums = new Float32Array(n), bass = new Float32Array(n), mel = new Float32Array(n), air = new Float32Array(n), duck = new Float32Array(n).fill(1);
  const put = (buf, t, len, f) => { const a = Math.round(t * SR), m = Math.round(len * SR); for (let i = 0; i < m; i++) buf[(a + i) % n] += f(i / SR, i / m); };
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 16 * step, drop = bar >= 4, breakdown = bar === 11, root = s.key + M[s.bass[bar % 4]];
    for (let k = 0; k < 16; k++) {
      const t = t0 + k * step;
      if (s.kick[k] === 'x' && (drop ? !breakdown : bar >= 2 && k % 4 === 0)) {
        put(drums, t, .34, (x) => { const p = 48 * x + 9 * (1 - Math.exp(-x * 42)); return (Math.tanh(Math.sin(TAU * p) * 4) * Math.exp(-x * 8.5) + rnd() * Math.exp(-x * 300) * .5) * 1.05; });
        const a = Math.round(t * SR), m = Math.round(.19 * SR); for (let i = 0; i < m; i++) duck[(a + i) % n] = Math.min(duck[(a + i) % n], .12 + .88 * (i / m) ** 1.4);
        if (drop) { const slide = k > 8 && bar % 2 ? 12 : 0; put(bass, t, step * (s.four ? 3.8 : 3), (x, p) => { const f = hz(root + slide * Math.exp(-x * 16)); return Math.tanh(Math.sin(TAU * f * x) * 5 + .7 * Math.sin(TAU * f * 2 * x)) * (1 - p) ** .4 * .62; }); }
      }
      if ((k === 4 || k === 12) && bar >= 2) put(drums, t, .26, (x) => { const c = (x < .012 || (x > .016 && x < .028) || x > .032) ? 1 : .2; return (rnd() * Math.exp(-x * 17) * c + Math.sin(TAU * 190 * x) * Math.exp(-x * 34)) * .62; });
      if (drop && !breakdown) { if (k % 2 === 0 || rnd() > .35) put(drums, t, .05, (x) => rnd() * Math.exp(-x * (k % 4 === 2 ? 48 : 120)) * (k % 4 === 2 ? .34 : .17)); if (bar % 4 === 3 && k > 12) put(drums, t + step / 2, .04, (x) => rnd() * Math.exp(-x * 110) * .2); }
      if (bar === 3) put(drums, t, .11, (x) => rnd() * Math.exp(-x * 36) * (.12 + k * .03));
      const c = (bar % 4 === 3 ? s.alt : s.lead)[k];
      if (c !== '.') {
        const f = hz(s.key + 36 + degree(c)), loud = drop ? 1 : .55 + bar * .1;
        const bell = (x) => { let v = 0; for (const [r, g] of [[1, 1], [1.4826, .8]]) { const p = (f * r * x) % 1; v += (p < .5 ? 1 : -1) * g; } return Math.tanh(v * 1.6) * (Math.exp(-x * 9) * .75 + Math.exp(-x * 60) * .5); };
        put(mel, t, .42, (x) => bell(x) * .34 * loud); put(mel, t + step * 3, .36, (x) => bell(x) * .11 * loud);
      }
    }
    put(air, t0, 16 * step, (x, p) => { let v = 0; for (const [o, d] of [[24, 0], [24, .11], [31, -.09]]) { const q = (hz(root + o + d) * x) % 1; v += q * 2 - 1; } return v * .035 * (drop ? 1.1 : .8 + bar * .3) * Math.min(1, x * 8) * Math.min(1, (1 - p) * 12); });
    if (bar === 3 || bar === 11) put(air, t0, 16 * step, (x, p) => rnd() * p * p * .3);
    if (bar === 4 || bar === 12) put(drums, t0, 1.5, (x) => (Math.sin(TAU * (34 * x + 6 * (1 - Math.exp(-x * 9)))) * Math.exp(-x * 2.4) + rnd() * Math.exp(-x * 4) * .3) * .8);
  }
  // Muffle the build, then open up at the drop.
  let lm = 0, la = 0, hp = 0, px = 0; const out = new Float32Array(n), dropAt = 4 * 16 * step * SR;
  for (let i = 0; i < n; i++) {
    const cut = i < dropAt ? .06 + .4 * (i / dropAt) ** 2 : .85; lm += (mel[i] - lm) * cut; la += (air[i] - la) * Math.min(.5, cut);
    let v = (bass[i] + lm * 1.15 + la) * duck[i] + drums[i]; v = Math.tanh(v * 1.9); hp += .004 * (v - hp); px = v - hp; out[i] = px;
  }
  // Start on the drop, so a short card still hits hard. The build comes round later.
  const r = new Float32Array(n), d = Math.round(dropAt); for (let i = 0; i < n; i++) r[i] = out[(i + d) % n];
  return r;
}
function save(id, buf) {
  let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const b = Buffer.alloc(44 + buf.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + buf.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(buf.length * 2, 40);
  buf.forEach((v, i) => b.writeInt16LE(v / peak * 31000, 44 + i * 2));
  mkdirSync('content/music', { recursive: true }); const w = `tmp-${id}.wav`; writeFileSync(w, b); execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '96000', w, `content/music/${id}.m4a`]); rmSync(w);
  let sum = 0; for (const v of buf) sum += (v / peak) ** 2; console.log(id, (buf.length / SR).toFixed(1) + 's', 'loudness', Math.sqrt(sum / buf.length).toFixed(2));
}
for (const s of songs) if (!process.argv[2] || process.argv[2] === s.id) save(s.id, render(s));
