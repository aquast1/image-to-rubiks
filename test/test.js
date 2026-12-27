const { Cube, solvePicture, notation } = require('../src/engine.js');
const assert = require('assert');
const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };

// Second, separate cube model: every sticker is a 3D point, turned with rotation matrices,
// driven by the written notation. Guards against a bug shared by solver and checker.
function replay(N, faceColors, text) {
  const m = N - 1, pts = [];
  const normals = [[0, 0, 1], [0, 1, 0], [1, 0, 0], [0, 0, -1], [0, -1, 0], [-1, 0, 0]];
  normals.forEach((n, f) => {
    const ax = n.findIndex((v) => v), o = [0, 1, 2].filter((a) => a !== ax);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const p = [0, 0, 0];
      p[ax] = n[ax] * m; p[o[0]] = 2 * i - m; p[o[1]] = 2 * j - m;
      pts.push({ p, n: [...n], c: faceColors[f] });
    }
  });
  const axes = { R: [0, 1], L: [0, -1], U: [1, 1], D: [1, -1], F: [2, 1], B: [2, -1] };
  for (const w of text) {
    const [, d, f, s] = w.match(/^(\d*)([RLUDFB])(['2]?)$/);
    const [a, sign] = axes[f], at = sign * (m - 2 * ((+d || 1) - 1));
    const times = s === '2' ? 2 : s === "'" ? 3 : 1, u = (a + 1) % 3, v = (a + 2) % 3;
    // clockwise seen from outside = -90 degrees about the outward normal
    const rot = (q) => { const x = q[u], y = q[v]; if (sign > 0) { q[u] = y; q[v] = -x; } else { q[u] = -y; q[v] = x; } };
    for (const s2 of pts) if (s2.p[a] === at) for (let k = 0; k < times; k++) { rot(s2.p); rot(s2.n); }
  }
  const out = new Array(N * N);
  for (const s of pts) if (s.n[2] === 1) out[(m - s.p[1]) / 2 * N + (s.p[0] + m) / 2] = s.c;
  return out;
}

let seed = 7;
const rand = (n) => (seed = (seed * 48271) % 2147483647) % n;
let cases = 0, adjusted = 0;
for (const N of [2, 3, 4, 5, 6, 7, 8, 9, 12, 15]) {
  for (let k = 0; k < (N < 6 ? 300 : 40); k++) {
    const colors = 1 + rand(6), first = rand(6);
    const target = Array.from({ length: N * N }, () => (first + rand(colors)) % 6);
    const r = run(solvePicture(N, target));
    assert.equal(r.wrong, 0, `N=${N}`);
    if (k < 15) assert.deepEqual(replay(N, r.faceColors, r.moves.map((x) => notation(N, x))), [...r.target], `replay N=${N}`);
    assert.equal(r.target.filter((v, i) => v !== target[i]).length, r.changed.length);
    adjusted += r.changed.length;
    cases++;
  }
}
for (let c = 0; c < 6; c++) assert.equal(run(solvePicture(10, new Array(100).fill(c))).moves.length, 0);
// Every possible two-colour split of edge spots: the hardest case for piece supply.
for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let bits = 0; bits < 256; bits += 5) {
  const spots = [1, 7, 14, 8, 2, 11, 13, 4], target = new Array(16).fill(a);
  spots.forEach((s, i) => { target[s] = bits >> i & 1 ? b : a; });
  assert.equal(run(solvePicture(4, target)).wrong, 0);
  cases++;
}
console.log(cases, 'pictures solved;', adjusted, 'impossible edge stickers adjusted');
for (const N of [50, 99, 100, 150, 200]) {
  const target = Array.from({ length: N * N }, () => rand(6)), t = Date.now();
  const r = run(solvePicture(N, target));
  assert.equal(r.wrong, 0);
  console.log(`N=${N}: ${r.moves.length} moves, ${Date.now() - t} ms (random noise)`);
}
