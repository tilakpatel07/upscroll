// Draws the app icon (an upward swipe) at each size. Run: node tools/make_icons.js
import { writeFileSync } from 'node:fs'; import { deflateSync, crc32 } from 'node:zlib';
const seg = (x, y, a, b, c, d) => { const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
const mark = (x, y) => Math.min(seg(x, y, .28, .5, .5, .28), seg(x, y, .5, .28, .72, .5), seg(x, y, .28, .72, .5, .5), seg(x, y, .5, .5, .72, .72));
for (const n of [180, 192, 512]) {
  const raw = Buffer.alloc(n * (n * 3 + 1));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) / n, y = (j + .5) / n, g = (x + y) / 2, a = Math.max(0, Math.min(1, (.052 - mark(x, y)) * n + .5));
    [[255, 60], [96, 16], [48, 60]].forEach(([p, q], c) => { raw[j * (n * 3 + 1) + 1 + i * 3 + c] = Math.round((p + (q - p) * g) * (1 - a) + 255 * a); });
  }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc32(b), 4 + b.length); return o; };
  const h = Buffer.alloc(13); h.writeUInt32BE(n, 0); h.writeUInt32BE(n, 4); h[8] = 8; h[9] = 2;
  writeFileSync(`icons/icon-${n}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
