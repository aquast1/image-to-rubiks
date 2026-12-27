// Draws the cube (including layers in mid-turn) and plays a solution.
const VIEW = 900, START_SPEED = 2.2, SHOW_TURNS = 14, REVEAL = 1.4; // speeds in turns per second
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (6 * t - 15) + 10); };
// Each face: top-left corner, direction along a row, direction down a column, outward normal.
const FACES = [
  [[-1, 1, 1], [2, 0, 0], [0, -2, 0], [0, 0, 1]], [[-1, 1, -1], [2, 0, 0], [0, 0, 2], [0, 1, 0]],
  [[1, 1, 1], [0, 0, -2], [0, -2, 0], [1, 0, 0]], [[1, 1, -1], [-2, 0, 0], [0, -2, 0], [0, 0, -1]],
  [[-1, -1, 1], [2, 0, 0], [0, 0, -2], [0, -1, 0]], [[-1, 1, -1], [0, 0, 2], [0, -2, 0], [-1, 0, 0]]];
function spin(v, k, a) {
  const u = (k + 1) % 3, w = (k + 2) % 3, r = [...v], c = Math.cos(a), s = Math.sin(a);
  r[u] = v[u] * c - v[w] * s; r[w] = v[u] * s + v[w] * c;
  return r;
}

class Player {
  constructor(canvas, palette, onChange) {
    this.g = canvas.getContext('2d'); this.palette = palette; this.onChange = onChange;
    this.mode = 'cube'; this.raf = 0; this.playing = false;
  }
  // steps: neighbouring moves about the same axis, which turn together.
  load(N, faceColors, moves = [], centreMoves = 0) {
    this.stop();
    this.N = N; this.cube = new Cube(N, faceColors); this.steps = [];
    for (const m of moves) { const p = this.steps[this.steps.length - 1]; if (p && p[0][0] === m[0]) p.push(m); else this.steps.push([m]); }
    this.at = this.moves = this.net = 0; this.reveal = 0; this.turn = 0; this.total = moves.length;
    this.T = Math.max(4, Math.floor(1000 / N)); this.L = N * this.T;
    const mk = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
    // One small canvas per face. Safari can draw from a canvas late, so sharing one between faces
    // made every side show whichever face was painted last.
    this.small = FACES.map(() => mk(N).getContext('2d', { willReadFrequently: true }));
    this.pix = this.small[0].createImageData(N, N);
    this.grid = mk(this.L);
    const gg = this.grid.getContext('2d'), w = Math.min(10, Math.max(1, .15 * this.T));
    gg.fillStyle = `rgba(0,0,0,${N > 120 ? .3 : .5})`;
    for (let i = 0; i <= N; i++) { gg.fillRect(i * this.T - w / 2, 0, w, this.L); gg.fillRect(0, i * this.T - w / 2, this.L, w); }
    this.tex = FACES.map(() => mk(this.L)); this.dirty = FACES.map(() => true);
    // Weight per step: more time while the picture first appears, less for the small edge fixes at the end.
    const S = this.steps.length; this.C = [0];
    let seen = 0;
    this.steps.forEach((st, i) => {
      const base = seen < centreMoves * .4 ? 1 : seen < centreMoves ? .6 : .25, d = Math.min(i, S - 1 - i);
      seen += st.length;
      this.C.push(this.C[i] + 1 + (base - 1) * (d > 12 ? smooth(Math.log(d / 12) / Math.log(8)) : 0));
    });
    this.changed();
  }
  changed() { this.draw(); this.onChange(this); }
  apply(dir) {
    const st = this.steps[dir > 0 ? this.at : this.at - 1];
    for (const [a, l, t] of st) {
      const q = dir > 0 ? t : 4 - t;
      this.cube.move([a, l, q]);
      if (a === 2 && l === this.N - 1) this.net = (this.net + q) % 4;
    }
    this.at += dir; this.moves += dir * st.length; this.dirty.fill(true);
  }
  jump(i) {
    i = Math.max(0, Math.min(this.steps.length, i));
    while (this.at < i) this.apply(1);
    while (this.at > i) this.apply(-1);
  }
  upright() { while (this.net && this.at < this.steps.length) this.apply(1); }
  stop() { cancelAnimationFrame(this.raf); this.playing = false; this.turn = 0; }
  seek(i) { this.stop(); this.reveal = 0; this.jump(i); this.upright(); this.changed(); }
  stepBy(dir) {
    this.stop(); this.reveal = 0;
    if (dir > 0 ? this.at >= this.steps.length : this.at <= 0) return this.changed();
    if (dir < 0) this.apply(-1);
    const t0 = performance.now(), tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 350));
      this.turn = smooth(dir > 0 ? p : 1 - p);
      if (p < 1) { this.raf = requestAnimationFrame(tick); return this.draw(); }
      this.turn = 0; if (dir > 0) this.apply(1);
      this.changed();
    };
    this.raf = requestAnimationFrame(tick); this.onChange(this);
  }
  // Speed rises and falls on a smooth curve that covers the whole solution in `seconds`.
  timeline(seconds) {
    const W = this.C[this.steps.length], D = Math.min(seconds, W / START_SPEED), n = Math.max(2, Math.round(D * 60));
    const build = (K) => { const p = [0]; for (let i = 0; i < n; i++) p.push(p[i] + START_SPEED / 60 * Math.exp(K * Math.sin(Math.PI * (i + .5) / n) ** 2)); return p; };
    let a = 0, b = 25;
    for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (build(m)[n] < W) a = m; else b = m; }
    const p = build(a), k = W / p[n];
    return { D, n, p: p.map((v) => v * k) };
  }
  // Put the cube in the state it has `time` seconds into a timeline.
  showAt({ D, n, p }, time) {
    const S = this.steps.length, C = this.C;
    const x = Math.min(n, time / D * n), i = Math.min(n - 1, Math.floor(x)), where = time >= D ? C[S] : p[i] + (p[i + 1] - p[i]) * (x - i);
    while (this.at < S && C[this.at + 1] <= where + 1e-6) this.apply(1);
    this.turn = 0;
    if (this.at < S) {
      const w = C[this.at + 1] - C[this.at], speed = (p[i + 1] - p[i]) * n / D / w;
      if (speed < SHOW_TURNS) this.turn = smooth((where - C[this.at]) / w);
      else this.upright(); // too fast to follow: only show the front while it is the right way up
    } else this.reveal = smooth((time - D) / REVEAL);
  }
  play(seconds) {
    const S = this.steps.length; if (!S) return;
    this.stop(); if (this.at >= S) this.jump(0);
    this.reveal = 0; this.playing = true;
    const line = this.timeline(seconds), { D, n, p } = line;
    let i0 = 0; while (i0 < n && p[i0] < this.C[this.at]) i0++;
    let time = i0 / n * D, last = performance.now();
    const tick = (now) => {
      time += Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; // no big leap after a stall
      this.showAt(line, time);
      if (time >= D + REVEAL) { this.reveal = 1; this.playing = false; return this.changed(); }
      this.raf = requestAnimationFrame(tick); this.changed();
    };
    this.raf = requestAnimationFrame(tick); this.onChange(this);
  }
  face(f) {
    const t = this.tex[f]; if (!this.dirty[f]) return t;
    const { N, pix, L } = this, small = this.small[f], d = pix.data, s = this.cube.s, o = f * N * N;
    for (let i = 0; i < N * N; i++) { const q = this.palette[s[o + i]]; d[4 * i] = q[0]; d[4 * i + 1] = q[1]; d[4 * i + 2] = q[2]; d[4 * i + 3] = 255; }
    small.putImageData(pix, 0, 0);
    const g = t.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(small.canvas, 0, 0, L, L); g.drawImage(this.grid, 0, 0);
    this.dirty[f] = false;
    return t;
  }
  draw() {
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, VIEW, VIEW);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (this.mode === 'front') return void g.drawImage(this.face(0), 10, 10, 880, 880);
    if (this.mode === 'net') {
      const at = { 1: [1, 0], 5: [0, 1], 0: [1, 1], 2: [2, 1], 3: [3, 1], 4: [1, 2] };
      for (const f in at) g.drawImage(this.face(+f), 15 + at[f][0] * 218, 125 + at[f][1] * 218, 215, 215);
      return;
    }
    this.drawCube(g, VIEW / 2, VIEW / 2, (540 + 320 * this.reveal) / 2);
  }
  // Draws the cube centred on (midX, midY); u is half its side length in pixels.
  drawCube(g, midX, midY, u) {
    const { N, L, T } = this;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const q = this.reveal, done = this.total ? this.moves / this.total : 0;
    const yaw = (-.62 + .2 * Math.sin(done * Math.PI) ** 2) * (1 - q), pitch = .42 * (1 - q);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cam = ([x, y, z]) => { const b = -x * sy + z * cy; return [x * cy + z * sy, y * cp - b * sp, y * sp + b * cp]; };
    const step = this.turn ? this.steps[this.at] : null, k = step ? step[0][0] : 0, ang = new Array(N).fill(0);
    if (step) for (const [, l, t] of step) ang[l] = -(t === 3 ? -1 : t) * Math.PI / 2 * this.turn;
    const slabs = [];
    for (let i = 0; i < N; i++) { const p = slabs[slabs.length - 1]; if (p && p.a === ang[i]) p.hi = i; else slabs.push({ lo: i, hi: i, a: ang[i] }); }
    const axis = [0, 0, 0]; axis[k] = 1;
    if (cam(axis)[2] < 0) slabs.reverse(); // farthest first
    for (const { lo, hi, a } of slabs) FACES.forEach(([o, c, r, n], f) => {
      const wn = spin(n, k, a); if (cam(wn)[2] < .002) return;
      const O = [...o]; let x = 0, y = 0, w = L, h = L, inside = false;
      if (n[k]) { const e = n[k] > 0 ? hi : lo; if (e !== (n[k] > 0 ? N - 1 : 0)) { inside = true; O[k] = -1 + 2 * (n[k] > 0 ? hi + 1 : lo) / N; } }
      else { const from = ((c[k] || r[k]) > 0 ? lo : N - 1 - hi) * T, len = (hi - lo + 1) * T; if (c[k]) { x = from; w = len; } else { y = from; h = len; } }
      const P = cam(spin(O, k, a)), A = cam(spin(c, k, a)), B = cam(spin(r, k, a));
      g.setTransform(A[0] * u / L, -A[1] * u / L, B[0] * u / L, -B[1] * u / L, midX + P[0] * u, midY - P[1] * u);
      if (inside) { g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, L, L); return; }
      g.drawImage(this.face(f), x, y, w, h, x, y, w, h);
      const dark = .1 * wn[1] ** 2 + .3 * wn[0] ** 2;
      if (dark > .002) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(x, y, w, h); }
    });
  }
}
