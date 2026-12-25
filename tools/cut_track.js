// Cuts the hardest-hitting minute out of a licensed track, so a post opens on the drop.
// Run: node tools/cut_track.js in.mp3 content/music/out.m4a
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [src, out] = process.argv.slice(2), w = `tmp-${process.pid}.wav`, SR = 44100, LEN = 60;
execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@44100', '-c', '2', src, w]);
const f = readFileSync(w); let p = 12; while (f.toString('latin1', p, p + 4) !== 'data') p += 8 + f.readUInt32LE(p + 4);
const start = p + 8, n = Math.floor((f.length - start) / 4), sec = Math.floor(n / SR), e = [];
for (let s = 0; s < sec * 4; s++) { let t = 0; for (let i = 0; i < SR / 4; i += 8) t += (f.readInt16LE(start + (Math.floor(s * SR / 4) + i) * 4) / 32768) ** 2; e.push(t); }
const avg = (a, b) => { const v = e.slice(Math.max(0, a), b); return v.reduce((x, y) => x + y, 0) / (v.length || 1); };
let best = 0, score = -1; const len = Math.min(LEN, sec);
for (let s = 0; s + len * 4 <= e.length; s++) { const v = avg(s, s + 32) * 2 + avg(s, s + len * 4) - avg(s - 8, s) * .8; if (v > score) { score = v; best = s; } }
const a = Math.round(best * SR / 4), m = Math.min(len * SR, n - a), d = Buffer.from(f.subarray(start + a * 4, start + (a + m) * 4));
for (let i = 0; i < m; i++) { const g = Math.min(1, i / 400, (m - i) / (SR * .25)); if (g < 1) for (const o of [0, 2]) d.writeInt16LE(Math.round(d.readInt16LE(i * 4 + o) * g), i * 4 + o); }
const h = Buffer.from(f.subarray(0, start)); h.writeUInt32LE(start - 8 + d.length, 4); h.writeUInt32LE(d.length, p + 4);
writeFileSync(w, Buffer.concat([h, d])); execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '128000', w, out]); rmSync(w);
console.log(out, `from ${best / 4}s of ${sec}s`);
