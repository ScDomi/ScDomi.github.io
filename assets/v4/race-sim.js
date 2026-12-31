// Neuroevolution on a hand-drawn track. No DOM in here, so it also runs in node.
// Unit of length: half the track width.
export const RAYS = [-1.4, -0.8, -0.35, 0, 0.35, 0.8, 1.4];
const IN = RAYS.length + 1, HID = 8, OUT = 2, SEE = 7, STEP = 0.4, DS = 0.5, WIN = 18, POWER = 0.0155;
export const GENES = IN * HID + HID + HID * OUT + OUT;

const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());

function resample(p, ds) {
  const n = p.length, out = [];
  let total = 0;
  for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; total += Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); }
  const m = Math.max(8, Math.round(total / ds)), d = total / m;
  let carry = 0;
  for (let i = 0; i < n && out.length < m; i++) {
    const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = carry;
    while (t < l && out.length < m) { out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); t += d; }
    carry = t - l;
  }
  return out;
}

/** Raw closed stroke (already in track units) -> smooth centreline, or null if it is too small. */
export function makeTrack(raw) {
  if (raw.length < 8) return null;
  let p = resample(raw, DS);
  if (p.length * DS < 24) return null;
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  if (Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 4.5) return null;
  for (let r = 0; r < 14; r++) p = p.map((q, i) => {
    const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
    return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4];
  });
  p = resample(p, DS);
  return { p, n: p.length };
}

function nearest(track, x, y, k) {
  let best = 1e9, bi = k;
  for (let j = -WIN; j <= WIN; j++) {
    const i = (k + j + track.n) % track.n, q = track.p[i], d = (q[0] - x) ** 2 + (q[1] - y) ** 2;
    if (d < best) { best = d; bi = i; }
  }
  return [best, bi];
}

function sense(track, car) {
  for (let r = 0; r < RAYS.length; r++) {
    const c = Math.cos(car.a + RAYS[r]), s = Math.sin(car.a + RAYS[r]);
    let t = STEP, k = car.k;
    for (; t < SEE; t += STEP) { const [d, i] = nearest(track, car.x + c * t, car.y + s * t, k); if (d > 1) break; k = i; }
    car.see[r] = Math.min(t, SEE);
  }
}

function think(car) {
  const g = car.g, h = car.h;
  let w = 0;
  for (let j = 0; j < HID; j++) {
    let z = g[w++];
    for (let i = 0; i < RAYS.length; i++) z += g[w++] * car.see[i] / SEE;
    z += g[w++] * car.v * 4;
    h[j] = Math.tanh(z);
  }
  for (let o = 0; o < OUT; o++) { let z = g[w++]; for (let j = 0; j < HID; j++) z += g[w++] * h[j]; car.out[o] = Math.tanh(z); }
}

export class Race {
  constructor(track, size = 40) {
    this.track = track; this.size = size; this.gen = 1; this.best = 0; this.solvedAt = 0;
    this.spawn(Array.from({ length: size }, () => Float32Array.from({ length: GENES }, () => gauss() * .45)));
  }
  spawn(genomes) {
    const { p, n } = this.track, a = Math.atan2(p[2][1] - p[0][1], p[2][0] - p[0][0]);
    this.t = 0; this.limit = Math.round(n * DS / 0.09 * 2 + 260);
    this.cars = genomes.map(g => ({ g, x: p[0][0], y: p[0][1], a: a + (Math.random() - .5) * .1, v: 0, k: 0, s: 0, mark: 0, alive: true, done: false, end: 0, fit: 0, see: new Float32Array(RAYS.length), h: new Float32Array(HID), out: new Float32Array(OUT) }));
  }
  /** One tick. Returns true when a new generation was born. */
  step() {
    const { track } = this;
    this.t++;
    let alive = 0;
    for (const c of this.cars) {
      if (!c.alive) continue;
      sense(track, c); think(c);
      c.a += c.out[0] * 0.095 * Math.min(1, c.v / 0.1);
      c.v = Math.max(0, (c.v + (c.out[1] * .5 + .5) * POWER - (c.out[1] < 0 ? -c.out[1] * .009 : 0)) * 0.965);
      c.x += Math.cos(c.a) * c.v; c.y += Math.sin(c.a) * c.v;
      const [d, k] = nearest(track, c.x, c.y, c.k);
      let dk = k - c.k; if (dk > track.n / 2) dk -= track.n; if (dk < -track.n / 2) dk += track.n;
      c.k = k; c.s += dk;
      const lap = c.s / track.n;
      if (lap > this.best) this.best = lap;
      if (lap >= 1 && !this.solvedAt) this.solvedAt = this.gen;
      if (lap >= 2) { c.done = true; c.alive = false; }
      else if (d > .82) c.alive = false;
      else if (this.t % 110 === 0) { if (c.s - c.mark < 3) c.alive = false; c.mark = c.s; }
      if (!c.alive) c.end = this.t; else alive++;
      c.fit = lap + (c.done ? 1 + (this.limit - this.t) / this.limit * 3 : 0);
    }
    if (!alive || this.t > this.limit) { this.breed(); return true; }
    return false;
  }
  leader() { let b = null; for (const c of this.cars) if (c.alive && (!b || c.s > b.s)) b = c; return b; }
  get alive() { return this.cars.filter(c => c.alive).length; }
  breed() {
    const r = [...this.cars].sort((a, b) => b.fit - a.fit), top = r.slice(0, 7), out = [top[0].g, top[1].g];
    const sig = top[0].fit > 1 ? .16 : .38;
    while (out.length < this.size) {
      const a = top[Math.floor(Math.random() ** 1.6 * top.length)].g, b = top[Math.floor(Math.random() * top.length)].g, mix = Math.random() < .3;
      out.push(a.map((v, i) => (mix && Math.random() < .5 ? b[i] : v) + (Math.random() < .28 ? gauss() * sig : 0)));
    }
    this.gen++; this.spawn(out);
  }
}
