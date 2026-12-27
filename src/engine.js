// NxNxN cube engine and "solved cube -> picture" solver.
// Coordinates: x right, y up, z toward the viewer, each 0..N-1.
// A move is [axis, layer, t]: t quarter turns clockwise seen from the + end of the axis.
const F = 0, U = 1, R = 2, B = 3, D = 4, L = 5;
// Colour ids: 0 white, 1 yellow, 2 red, 3 orange, 4 blue, 5 green. Opposite sides are 0/1, 2/3, 4/5.

function toXYZ(N, i) {
  const m = N - 1, f = Math.floor(i / (N * N)), k = i % (N * N), r = Math.floor(k / N), c = k % N;
  switch (f) {
    case F: return [c, m - r, m, f];
    case U: return [c, m, r, f];
    case D: return [c, 0, m - r, f];
    case R: return [m, m - r, m - c, f];
    case L: return [0, m - r, c, f];
    default: return [m - c, m - r, 0, f];
  }
}
function toIndex(N, x, y, z, f) {
  const m = N - 1;
  let r, c;
  switch (f) {
    case F: r = m - y; c = x; break;
    case U: r = z; c = x; break;
    case D: r = m - z; c = x; break;
    case R: r = m - y; c = m - z; break;
    case L: r = m - y; c = z; break;
    default: r = m - y; c = m - x;
  }
  return f * N * N + r * N + c;
}
// Where each face goes under a + quarter turn about x, y, z.
const FACE_TURN = [
  { [F]: U, [U]: B, [B]: D, [D]: F, [R]: R, [L]: L },
  { [F]: L, [L]: B, [B]: R, [R]: F, [U]: U, [D]: D },
  { [U]: R, [R]: D, [D]: L, [L]: U, [F]: F, [B]: B },
];
// Position that sticker i reaches after a move.
function movePos(N, i, [axis, layer, t]) {
  let [x, y, z, f] = toXYZ(N, i);
  if ((axis === 0 ? x : axis === 1 ? y : z) !== layer) return i;
  const m = N - 1;
  for (let q = ((t % 4) + 4) % 4; q > 0; q--) {
    if (axis === 0) [y, z] = [z, m - y];
    else if (axis === 1) [x, z] = [m - z, x];
    else [x, y] = [y, m - x];
    f = FACE_TURN[axis][f];
  }
  return toIndex(N, x, y, z, f);
}

class Cube {
  constructor(N, faceColors) {
    this.N = N;
    this.s = new Uint8Array(6 * N * N);
    this.cycles = new Map();
    for (let f = 0; f < 6; f++) this.s.fill(faceColors[f], f * N * N, (f + 1) * N * N);
  }
  // 4-cycles of sticker positions for one quarter turn of a layer.
  layerCycles(axis, layer) {
    const key = axis * this.N + layer;
    let cyc = this.cycles.get(key);
    if (cyc) return cyc;
    const { N } = this, m = N - 1, list = [], mv = [axis, layer, 1];
    const add = (i) => {
      const a = movePos(N, i, mv), b = movePos(N, a, mv);
      list.push(i, a, b, movePos(N, b, mv));
    };
    const seed = axis === 2 ? U : F;
    for (let k = 0; k < N; k++) {
      add(axis === 0 ? toIndex(N, layer, k, m, seed)
        : axis === 1 ? toIndex(N, k, layer, m, seed)
        : toIndex(N, k, m, layer, seed));
    }
    if (layer === 0 || layer === m) {
      const face = layer === 0 ? [L, D, B][axis] : [R, U, F][axis];
      const h = Math.floor(N / 2), w = Math.ceil(N / 2);
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) add(face * N * N + r * N + c);
    }
    cyc = Int32Array.from(list);
    this.cycles.set(key, cyc);
    return cyc;
  }
  move([axis, layer, t]) {
    const q = ((t % 4) + 4) % 4, s = this.s;
    if (!q) return;
    const c = this.layerCycles(axis, layer);
    for (let k = 0; k < c.length; k += 4) {
      const i = c[k], j = c[k + 1], l = c[k + 2], n = c[k + 3];
      const a = s[i], b = s[j], d = s[l], e = s[n];
      if (q === 1) { s[j] = a; s[l] = b; s[n] = d; s[i] = e; }
      else if (q === 2) { s[l] = a; s[n] = b; s[i] = d; s[j] = e; }
      else { s[n] = a; s[i] = b; s[j] = d; s[l] = e; }
    }
  }
}

const inverse = (seq) => seq.map(([a, l, t]) => [a, l, 4 - t]).reverse();

// Merges neighbouring turns about the same axis (they commute), cancelling where possible.
class MoveList {
  constructor() { this.runs = []; }
  push([axis, layer, t]) {
    let top = this.runs[this.runs.length - 1];
    if (!top || top.axis !== axis) this.runs.push(top = { axis, m: new Map() });
    const v = ((top.m.get(layer) || 0) + t) % 4;
    if (v) top.m.set(layer, v); else top.m.delete(layer);
    if (!top.m.size) this.runs.pop();
  }
  flat() {
    const out = [];
    for (const r of this.runs) for (const [l, t] of r.m) out.push([r.axis, l, t]);
    return out;
  }
}

// Real cube colouring (white opposite yellow, etc.), turned so `front` faces the viewer.
function schemeFor(front) {
  const start = [];
  start[U] = 0; start[D] = 1; start[R] = 2; start[L] = 3; start[B] = 4; start[F] = 5;
  const turn = (s, axis) => { const o = []; for (let f = 0; f < 6; f++) o[FACE_TURN[axis][f]] = s[f]; return o; };
  let s = start;
  for (let i = 0; i < 4; i++) { if (s[F] === front) return s; s = turn(s, 0); }
  for (let i = 0; i < 4; i++) { if (s[F] === front) return s; s = turn(s, 1); }
  throw new Error('bad colour');
}

// ---- Borders: tables of pure 3-cycles, found on a tiny model cube ----
const tableCache = {};
function cycleTable(kind) {
  if (tableCache[kind]) return tableCache[kind];
  // 5 for middle edges: a 3x3 would hide side effects on the centres of bigger cubes.
  const n = { wing: 4, mid: 5, corner: 3 }[kind], size = 6 * n * n, outer = [];
  const perm = new Map();
  for (let a = 0; a < 3; a++) for (let l = 0; l < n; l++) for (let t = 1; t < 4; t++) {
    const p = new Uint8Array(size);
    for (let i = 0; i < size; i++) p[i] = movePos(n, i, [a, l, t]);
    perm.set(a * 100 + l * 10 + t, p);
    if (l === 0 || l === n - 1) outer.push([a, l, t]);
  }
  const P = ([a, l, t]) => perm.get(a * 100 + l * 10 + t);
  const xs = [];
  for (let a = 0; a < 3; a++) for (let t = 1; t < 4; t++) {
    for (const l of kind === 'wing' ? [1, 2] : kind === 'mid' ? [2] : [0, 2]) xs.push([a, l, t]);
  }
  const want = kind === 'corner' ? 9 : 6, found = new Map();
  const consider = (seq) => {
    const ps = seq.map(P), pairs = [];
    for (let i = 0; i < size; i++) {
      let j = i;
      for (const p of ps) j = p[j];
      if (j !== i) { pairs.push(i, j); if (pairs.length > 2 * want) return; }
    }
    if (pairs.length !== 2 * want) return;
    const rim = (v) => v % n === 0 || v % n === n - 1 || Math.floor(v / n) % n === 0 || Math.floor(v / n) % n === n - 1;
    if (!pairs.every(rim)) return; // two centre 3-cycles, not an edge one
    const key = pairs.join();
    const old = found.get(key);
    if (!old || old.seq.length > seq.length) found.set(key, { seq, pairs });
  };
  for (const x of xs) for (const p of outer) for (const q of outer) {
    if (p[0] === q[0]) continue;
    const y = [p, q, ...inverse([p])], xi = inverse([x]), yi = inverse(y);
    consider([x, ...y, ...xi, ...yi]);
    consider([...y, x, ...yi, ...xi]);
  }
  for (let depth = 0; depth < 2; depth++) {
    for (const { seq } of [...found.values()]) for (const g of outer) consider([g, ...seq, ...inverse([g])]);
  }
  const front = n * n;
  // Keep only what matters: cycles that change the front face, and only their visible effect first.
  const table = [...found.values()].filter((e) => e.pairs.some((v, i) => i % 2 && v < front));
  for (const e of table) {
    e.vis = [];
    for (let i = 0; i < e.pairs.length; i += 2) if (e.pairs[i + 1] < front) e.vis.push(e.pairs[i], e.pairs[i + 1]);
  }
  return (tableCache[kind] = { n, table });
}

function* solveBorder(kind, cube, target, emit) {
  const { N } = cube, { n, table } = cycleTable(kind), m = N - 1;
  const orbits = [];
  if (kind === 'wing') for (let i = 1; i < N - 1 - i; i++) orbits.push([0, i, m - i, m]);
  else if (kind === 'mid') orbits.push([0, 0, m >> 1, m, m]);
  else orbits.push([0, m >> 1, m]);
  const slots = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const er = r === 0 || r === n - 1, ec = c === 0 || c === n - 1;
    if (kind === 'corner' ? er && ec : er !== ec && (kind === 'wing' || r === 2 || c === 2)) slots.push(r * n + c);
  }
  // Model state per orbit, read from the real cube.
  const states = orbits.map((map) => {
    const st = new Uint8Array(6 * n * n), goal = new Int8Array(n * n).fill(-1);
    for (let i = 0; i < st.length; i++) {
      const [x, y, z, f] = toXYZ(n, i);
      st[i] = cube.s[toIndex(N, map[x], map[y], map[z], f)];
    }
    for (const s of slots) goal[s] = target[map[Math.floor(s / n)] * N + map[s % n]];
    return { map, st, goal };
  });
  const gainOf = (e, o) => {
    let g = 0;
    for (let i = 0; i < e.vis.length; i += 2) {
      const to = e.vis[i + 1], want = o.goal[to];
      g += (o.st[e.vis[i]] === want) - (o.st[to] === want);
    }
    return g;
  };
  const done = (o) => slots.every((s) => o.st[s] === o.goal[s]);
  let rnd = 1;
  for (let guard = 0; ; guard++) {
    const open = states.filter((o) => !done(o));
    if (!open.length) return;
    if (guard > 5000) throw new Error('border solver stuck: ' + kind);
    let best = null, bestScore = 0;
    for (const e of table) {
      let g = 0, k = 0;
      for (const o of open) { const v = gainOf(e, o); if (v > 0) { g += v; k++; } }
      const score = g / (e.seq.length - 2 + 2 * k);
      if (score > bestScore) { bestScore = score; best = e; }
    }
    let users;
    if (best) users = open.filter((o) => gainOf(best, o) > 0);
    else { // Nothing helps directly: shuffle something harmless and look again.
      const ok = table.filter((e) => gainOf(e, open[0]) === 0);
      rnd = (rnd * 48271) % 2147483647;
      best = (ok.length ? ok : table)[rnd % (ok.length || table.length)];
      users = [open[0]];
    }
    for (const [a, l, t] of best.seq) {
      const layers = l === 0 || l === n - 1 ? [l === 0 ? 0 : m] : users.map((o) => o.map[l]);
      for (const q of layers) emit([a, q, t]);
    }
    for (const o of users) {
      const old = o.st.slice();
      for (let i = 0; i < best.pairs.length; i += 2) o.st[best.pairs[i + 1]] = old[best.pairs[i]];
    }
    yield;
  }
}

// ---- Centres: commutators that carry many stickers of one row at once ----
function* solveCentres(cube, target, faceColors, emit) {
  const { N } = cube, m = N - 1, s = cube.s;
  const spec = { [U]: [0, 3], [D]: [0, 1], [B]: [0, 2], [R]: [1, 1], [L]: [1, 3] };
  const outer = { [U]: [1, m], [D]: [1, 0], [B]: [2, 0], [R]: [0, m], [L]: [0, 0] };
  let flip = 0;
  for (const S of [B, U, D, R, L]) {
    const k = faceColors[S], [axis, t] = spec[S];
    let left = 0;
    for (let r = 1; r < m; r++) for (let c = 1; c < m; c++) if (target[r * N + c] === k && s[r * N + c] !== k) left++;
    let turned = 0, idle = 0;
    while (left) {
      const before = left;
      for (const d of [1, 3]) for (let line = 1; line < m && left; line++) {
        // axis 0: line is a row, batch over columns. axis 1: line is a column, batch over rows.
        const l2 = d === 1 ? m - line : line;
        const layerOf = (v) => (axis === 0 ? v : m - v);
        const Y = [[2, m, d], [axis, l2, t], [2, m, 4 - d]];
        const need = [];
        for (let v = 1; v < m; v++) {
          const cell = axis === 0 ? line * N + v : v * N + line;
          if (layerOf(v) !== l2 && target[cell] === k && s[cell] !== k) need.push([v, cell]);
        }
        if (!need.length) continue;
        const pick = (variant) => need.filter(([v, cell]) => {
          const X = [[axis, layerOf(v), t]];
          const seq = variant ? [...Y, ...X, ...inverse(Y), ...inverse(X)] : [...X, ...Y, ...inverse(X), ...inverse(Y)];
          let p = cell;
          for (const mv of inverse(seq)) p = movePos(N, p, mv);
          return s[p] === k;
        });
        let variant = flip, got = pick(variant);
        if (got.length < need.length) {
          const alt = pick(1 - variant);
          if (alt.length > got.length + 1) { got = alt; variant = 1 - variant; }
        }
        if (!got.length) continue;
        const X = got.map(([v]) => [axis, layerOf(v), t]);
        const seq = variant ? [...Y, ...X, ...inverse(Y), ...inverse(X)] : [...X, ...Y, ...inverse(X), ...inverse(Y)];
        for (const mv of seq) emit(mv);
        left -= got.length;
        flip = 1 - variant;
        yield;
      }
      if (!left) break;
      idle = left === before ? idle + 1 : 0;
      if (idle > 4) throw new Error('centre solver stuck');
      emit([...outer[S], 1]);
      turned = (turned + 1) % 4;
    }
    if (turned) emit([...outer[S], 4 - turned]);
  }
}

// Almost every picture is reachable. The exception: in one ring of 8 matching edge spots, the 4
// "left-handed" ones all want colour A and the 4 "right-handed" ones all want B, where A and B are
// neighbouring colours. That needs 8 pieces, but only 7 exist (one A/B piece is wanted twice).
// Fix by recolouring one sticker per such ring. Returns the adjusted target and the changed cells.
function makeReachable(N, target) {
  const out = Uint8Array.from(target), changed = [], m = N - 1;
  for (let i = 1; i < N - 1 - i; i++) {
    const left = [i, i * N + m, m * N + (m - i), (m - i) * N];
    const right = [m - i, (m - i) * N + m, m * N + i, i * N];
    const a = out[left[0]], b = out[right[0]];
    if (a === b || a >> 1 === b >> 1) continue; // same or opposite colours never clash
    if (!left.every((c) => out[c] === a) || !right.every((c) => out[c] === b)) continue;
    const inward = [N, -1, -N, 1]; // the neighbouring sticker, to hide the change where possible
    let cell = left[0], to = b;
    left.forEach((c, k) => { if (out[c + inward[k]] === b) { cell = c; to = b; } });
    right.forEach((c, k) => { if (out[c + inward[k]] === a) { cell = c; to = a; } });
    out[cell] = to;
    changed.push(cell);
  }
  return { target: out, changed };
}

// target: N*N colour ids (rows top to bottom). Yields now and then; returns the solution.
function* solvePicture(N, wanted) {
  const { target, changed } = makeReachable(N, wanted);
  let front;
  if (N % 2) front = target[(N * N - 1) / 2]; // an odd cube's middle sticker never moves
  else {
    const n = new Array(6).fill(0);
    for (const c of target) n[c]++;
    front = n.indexOf(Math.max(...n));
  }
  const faceColors = schemeFor(front), cube = new Cube(N, faceColors), list = new MoveList();
  const emit = (mv) => { cube.move(mv); list.push(mv); };
  if (N > 2) yield* solveCentres(cube, target, faceColors, emit);
  const centreMoves = list.flat().length;
  yield* solveBorder('corner', cube, target, emit);
  if (N % 2 && N > 1) yield* solveBorder('mid', cube, target, emit);
  if (N > 3) yield* solveBorder('wing', cube, target, emit);
  const moves = list.flat();
  // Independent check: replay the final list on a fresh solved cube.
  const check = new Cube(N, faceColors);
  for (const mv of moves) check.move(mv);
  let wrong = 0;
  for (let i = 0; i < N * N; i++) if (check.s[i] !== target[i]) wrong++;
  return { N, faceColors, moves, centreMoves, wrong, target, changed };
}

// "3R'" = the third layer from the right, turned anticlockwise as seen from the right.
function notation(N, [axis, layer, t]) {
  const near = layer >= N / 2, depth = near ? N - layer : layer + 1;
  const q = near ? t : 4 - t;
  return (depth > 1 ? depth : '') + (near ? 'RUF' : 'LDB')[axis] + (q === 2 ? '2' : q === 3 ? "'" : '');
}

if (typeof module !== 'undefined') module.exports = { Cube, solvePicture, notation };
