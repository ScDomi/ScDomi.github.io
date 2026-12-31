// One set of characters, many shapes. Each chapter asks for a shape and the same glyphs fly there.
import D from './glyph-data.js';

export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const mix = (a, b, t) => a + (b - a) * t;
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const N = D.n, fig = un(D.fig), br = un(D.brain);
const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), tgt = new Float32Array(N * 3);
const col = new Float32Array(N * 4), tcol = new Float32Array(N * 4), ch = new Float32Array(N), del = new Float32Array(N);
const fx = new Float32Array(N), fy = new Float32Array(N), fl = new Float32Array(N), face = new Uint8Array(N), faceIdx = [];
for (let i = 0, k = 0; i < fig.length; i++) {
  const b = fig[i]; if (!b) continue;
  fx[k] = i % D.cols - D.cols * .47; fy[k] = (i / D.cols | 0) - D.rows * .5; fl[k] = (b & 127) / 127;
  if (b & 128) { face[k] = 1; faceIdx.push(k); }
  k++;
}
const wall = [];
D.code.split('\n').forEach((l, r) => { for (let c = 0; c < l.length; c++) if (l[c] !== ' ') wall.push([r, c, l.charCodeAt(c) - 32]); });
for (let i = 0; i < N; i++) ch[i] = wall[i][2];
const base = ch.slice(), R = Float32Array.from({ length: N }, Math.random), lor = new Float32Array(N * 3);

const cv = document.getElementById('stage');
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
/** Layout facts, in CSS px. W and H describe the current section, not the window. */
export const view = { W: 0, H: 0, desk: false, N, R, ok: false };
let anchor = null, mode = '', word = 'scryx', cx = 0, cy = 0, gx = 0, gy = 0, size = 8, tsize = 8, top = 0;
let rx = 0, ry = 0, spin = 0, tilt = 0, t0 = 0, dpr = 1, first = true;

function set(i, x, y, z, r, g, b, a) {
  const j = i * 3, c = i * 4;
  tgt[j] = x; tgt[j + 1] = y; tgt[j + 2] = z; tcol[c] = r; tcol[c + 1] = g; tcol[c + 2] = b; tcol[c + 3] = a;
}

/* ---------- shapes: centre(view) and lay(set, view) which returns the glyph size ---------- */
const mid = v => [v.W / 2, v.H / 2], side = v => v.desk ? [v.W * .73, v.H * .5] : [v.W * .5, v.H * .33];
export const shapes = {
  wall: { at: mid, flat: true, lay(set, { W, H, desk }) {
    const cw = desk ? 8.4 : 6.2, lh = desk ? 15 : 12.5, wide = 78 * cw + 30, cols = Math.max(1, Math.ceil(W / wide)), per = Math.ceil(H / lh);
    for (let i = 0; i < N; i++) {
      const [r, c] = wall[i], pg = Math.floor(r / per), on = pg < cols;
      set(i, (on ? pg * wide + c * cw + 14 : R[i] * W) - W / 2, (on ? (r % per) * lh + 10 : H + 60 + R[i] * 400) - H / 2, 0, .42, .27, .78, .9);
    }
    return desk ? 13 : 10.5;
  } },
  figure: { at: v => v.desk ? [v.W * .73, v.H * .5] : [v.W * .5, v.H * .36], sway: true, lay(set, { W, H, desk }) {
    const s = desk ? Math.min(H * .98 / D.rows, W * .5 / D.cols * 1.1) : Math.min(H * .66 / D.rows, W * 1.12 / D.cols), oy = desk ? H * .03 : 0;
    for (let i = 0; i < N; i++) {
      const l = fl[i], f = face[i];
      set(i, fx[i] * s, fy[i] * s + oy, (l - .4) * s * 13 - Math.abs(fx[i]) * s * .12, f ? .37 : mix(.36, 1, l), f ? .92 : mix(.16, .93, l * l), f ? .83 : mix(.85, 1, l), f ? .25 + l * .75 : .2 + l * .95);
    }
    return s * 1.62;
  } },
  brain: { at: side, turn: true, lay(set, { W, H, desk }) {
    const s = (desk ? Math.min(H * .86, W * .52) : Math.min(W * .98, H * .5)) / 255;
    for (let i = 0; i < N; i++) {
      const x = br[i * 3 + 1] - 127.5, y = 127.5 - br[i * 3 + 2], z = br[i * 3] - 127.5, e = .5 + .5 * Math.sin(x * .13 + y * .17 + z * .11);
      set(i, x * s, y * s, z * s, mix(.37, .75, e * .5), mix(.92, .6, e * .6), mix(.83, 1, e), .34 + .4 * R[i]);
    }
    return desk ? 8 : 5.4;
  } },
  up: { at: mid, flat: true, rise: true, lay(set, { W, H, desk }) {
    const cw = desk ? 8 : 6.4, n = Math.floor(W / cw), h = new Uint16Array(n), lh = Math.min(desk ? 11 : 9, H * (desk ? .42 : .34) / (N / n));
    for (let i = 0; i < N; i++) {
      const c = Math.min(n - 1, Math.max(0, Math.floor((pos[i * 3] * .35 + (R[i] - .5) * W * .9 + W / 2) / cw))), k = h[c]++;
      set(i, c * cw + cw / 2 - W / 2, k * lh + 6 - H / 2, 0, .94, .92, 1, .28 + .62 * R[i]);
    }
    return desk ? 12 : 9;
  } },
  chaos: { at: side, turn: true, lay(set, { W, H, desk }) {
    const s = desk ? Math.min(H / 54, W * .5 / 46) : Math.min(W / 44, H * .52 / 50), h = .0062;
    const f = ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z];
    let a = [1, 1, 1];
    for (let i = -400; i < N; i++) {
      const k1 = f(a), k2 = f(a.map((v, j) => v + h / 2 * k1[j])), k3 = f(a.map((v, j) => v + h / 2 * k2[j])), k4 = f(a.map((v, j) => v + h * k3[j]));
      a = a.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      if (i < 0) continue;
      const q = i / N;
      lor[i * 3] = a[0] * s; lor[i * 3 + 1] = -(a[2] - 25) * s; lor[i * 3 + 2] = a[1] * s;
      set(i, lor[i * 3], lor[i * 3 + 1], lor[i * 3 + 2], mix(.6, .37, q), mix(.36, .92, q), mix(1, .83, q), .75);
    }
    return desk ? 9 : 6.4;
  } },
  word: { at: side, sway: true, lay(set, { W, H, desk }) {
    const maxW = desk ? W * .46 : W * .9, maxH = desk ? H * .5 : H * .4;
    pad.width = 900; pad.height = 360;
    pc.font = '800 300px "Martian Mono",monospace';
    pc.font = `800 ${Math.min(300, 300 * 860 / pc.measureText(word).width)}px "Martian Mono",monospace`;
    pc.fillStyle = '#fff'; pc.textAlign = 'center'; pc.textBaseline = 'middle'; pc.fillText(word, 450, 180);
    const d = pc.getImageData(0, 0, 900, 360).data, p = [];
    for (let y = 0; y < 360; y += 3) for (let x = 0; x < 900; x += 3) if (d[(y * 900 + x) * 4 + 3] > 128) p.push(x - 450, y - 180);
    const n = p.length / 2, s = Math.min(maxW / 900, maxH / 360);
    if (n) for (let i = 0; i < N; i++) {
      const k = Math.floor(i * n / N) * 2, q = (p[k] + 450) / 900;
      set(i, (p[k] + (n > N ? 0 : R[i] * 3)) * s, (p[k + 1] + R[(i * 7) % N] * 3) * s, (R[i] - .5) * 44, mix(.62, .94, q), mix(.4, .93, q), 1, (.1 + .5 * R[i] * R[i]) * (desk ? 1 : .8));
    }
    return desk ? 13 : 9;
  } },
  raster: { at: mid, flat: true, lay(set, { W, H, desk }) {
    const s = Math.sqrt(W * H / N), n = Math.ceil(W / s);
    for (let i = 0; i < N; i++) set(i, (i % n + .5) * s - W / 2, ((i / n | 0) + .5) * s - H / 2, 0, .5, .32, .86, .34);
    return desk ? 7 : 5.5;
  } }
};
const pad = document.createElement('canvas'), pc = pad.getContext('2d', { willReadFrequently: true });

/* ---------- public ---------- */
export function setWord(w) { word = w || 'scryx'; }
/** Send the glyphs into a shape, positioned inside `section`. */
export function morph(name, section, quick) {
  if (!view.ok) return;
  if (section && section !== anchor) {
    const old = anchor ? top : 0;
    anchor = section; measure();
    top = anchor.getBoundingClientRect().top;
    if (!first) { cy += old - top; }
  }
  mode = name; ch.set(base); place();
  tsize = shapes[name].lay(set, view);
  t0 = performance.now(); spin = 0;
  for (let i = 0; i < N; i++) del[i] = quick || still ? 0 : name === 'figure' ? (1 - (fy[i] / D.rows + .5)) * 420 + R[i] * 380 : R[i] * 340;
  if (still || first) { cx = gx; cy = gy; pos.set(tgt); col.set(tcol); vel.fill(0); size = tsize; first = false; }
}
/** Lay the current shape out again after its data changed. */
export function refresh() { if (view.ok && anchor) { tsize = shapes[mode].lay(set, view); if (still) { pos.set(tgt); col.set(tcol); } } }
function measure() { view.W = anchor.clientWidth; view.H = anchor.clientHeight; view.desk = innerWidth >= 860; }
function place() { [gx, gy] = shapes[mode].at(view); }
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; gl.viewport(0, 0, cv.width, cv.height);
  if (!anchor) return;
  const w = view.W, h = view.H; measure();
  if (w !== view.W || h !== view.H) { place(); tsize = shapes[mode].lay(set, view); if (still) { cx = gx; cy = gy; pos.set(tgt); } }
}

/* ---------- pointer ---------- */
const P = { x: -9e3, y: -9e3, on: 0, down: 0, lx: 0, ly: 0 };
addEventListener('pointerdown', e => {
  P.lx = P.x = e.clientX; P.ly = P.y = e.clientY; P.on = 1;
  if (e.target.closest('a,button,input,summary,[data-hold]')) return;
  P.down = 1; shock(e.clientX, e.clientY);
});
addEventListener('pointermove', e => {
  if (P.down) { spin += (e.clientX - P.lx) * .006; tilt += (e.clientY - P.ly) * .004; }
  P.lx = P.x = e.clientX; P.ly = P.y = e.clientY; P.on = 1;
}, { passive: true });
addEventListener('pointerup', e => { P.down = 0; if (e.pointerType !== 'mouse') P.on = 0; });
addEventListener('pointercancel', () => { P.down = P.on = 0; });
document.documentElement.addEventListener('mouseleave', () => { P.on = 0; });
export function shock(X, Y, power = 26) {
  if (still || !view.ok) return;
  const x = X - cx, y = Y - cy - top;
  for (let i = 0; i < N; i++) {
    const j = i * 3, dx = pos[j] - x, dy = pos[j + 1] - y, d = Math.hypot(dx, dy) + 1; if (d > 500) continue;
    const f = Math.exp(-d / 90) * power; vel[j] += dx / d * f; vel[j + 1] += dy / d * f; vel[j + 2] += (R[i] - .3) * f * 2;
  }
}

/* ---------- WebGL ---------- */
const U = {}, bufs = [];
function initGL() {
  const prog = gl.createProgram(), sh = (t, s) => {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(prog, o);
  };
  sh(gl.VERTEX_SHADER, `#version 300 es
layout(location=0)in vec3 p;layout(location=1)in vec4 c;layout(location=2)in float g;
uniform vec2 v,o,r;uniform float s;out vec4 C;flat out float G;
void main(){float a=cos(r.y),b=sin(r.y),d=cos(r.x),e=sin(r.x);
vec3 q=vec3(p.x*a+p.z*b,p.y,p.z*a-p.x*b);q=vec3(q.x,q.y*d-q.z*e,q.y*e+q.z*d);
float k=1200./max(200.,1200.-q.z);vec2 w=o+q.xy*k;
gl_Position=vec4(w/v*2.-1.,0,1);gl_Position.y*=-1.;gl_PointSize=s*k;
C=c;C.rgb*=clamp(.62+(k-.85)*2.4,.3,1.25);G=g;}`);
  sh(gl.FRAGMENT_SHADER, `#version 300 es
precision mediump float;in vec4 C;flat in float G;uniform sampler2D t;out vec4 f;
void main(){vec2 c=vec2(mod(G,16.),floor(G/16.));float a=texture(t,(c+clamp(gl_PointCoord,.02,.98))/vec2(16,6)).r;f=vec4(C.rgb*a*C.a,1);}`);
  gl.linkProgram(prog); gl.useProgram(prog);
  for (const u of ['v', 'o', 'r', 's']) U[u] = gl.getUniformLocation(prog, u);
  [[pos, 3], [col, 4], [ch, 1]].forEach(([a, n], i) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); bufs.push([b, a]);
  });
  const A = document.createElement('canvas'); A.width = 1024; A.height = 384;
  const x = A.getContext('2d'); x.fillStyle = '#fff'; x.font = '700 58px "Martian Mono",monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 95; i++) x.fillText(String.fromCharCode(32 + i), i % 16 * 64 + 32, (i / 16 | 0) * 64 + 34);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, A); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 1);
}

/* ---------- loop ---------- */
let last = 0, tick = 0, flow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!anchor) return;
  const dt = Math.min(2.5, (now - last) / 16.67 || 1), S = shapes[mode], age = now - t0, e = 1 - Math.pow(.92, dt), vh = innerHeight;
  last = now; tick += dt; top = anchor.getBoundingClientRect().top;
  if (S.turn && !P.down && !still) spin += .0045 * dt;
  tilt *= .985;
  const py = P.y / vh - .5, live = P.on && !still;
  const ty = S.turn ? spin : S.sway ? (live ? (P.x / view.W - .5) * .5 : still ? 0 : Math.sin(now * .0006) * .16) : 0;
  const tx = S.turn ? tilt : S.sway && live ? py * -.16 : 0;
  ry += (ty - ry) * e; rx += (tx - rx) * e;
  const ox = (gx - cx) * e, oy = (gy - cy) * e; // the centre glides, glyphs stay where they are
  cx += ox; cy += oy; size += (tsize - size) * e;
  if (mode === 'chaos' && !still) {
    flow += dt * .9; const u = flow % 1, f = Math.floor(flow);
    for (let i = 0; i < N; i++) { const j = i * 3, m = (i + f) % (N - 1) * 3; for (let q = 0; q < 3; q++) tgt[j + q] = mix(lor[m + q], lor[m + 3 + q], u); }
  }
  if (S.live) { S.live(tcol, dt, ch, base); if (still) col.set(tcol); }
  const up = S.rise, rad = view.desk ? 95 : 70, mx = P.x - cx, my = P.y - cy - top, cr = Math.cos(ry), sr = Math.sin(ry), damp = Math.pow(up ? .985 : .8, dt);
  const hot = P.on && mode !== 'wall' && !still && !S.calm;
  for (let i = 0; i < N; i++) {
    const j = i * 3, c = i * 4; let near = 0;
    pos[j] -= ox; pos[j + 1] -= oy;
    if (age > del[i]) {
      if (up) {
        vel[j] = (vel[j] + (tgt[j] - pos[j]) * .004 * dt) * .9; vel[j + 1] -= (.32 + R[i] * .12) * dt; vel[j + 2] = (vel[j + 2] + (tgt[j + 2] - pos[j + 2]) * .02 * dt) * .9;
        if (pos[j + 1] <= tgt[j + 1]) { pos[j + 1] = tgt[j + 1]; vel[j + 1] = vel[j + 1] < -3 ? -vel[j + 1] * .22 : 0; }
      } else {
        const k = (.028 + R[i] * .03) * dt;
        vel[j] += (tgt[j] - pos[j]) * k; vel[j + 1] += (tgt[j + 1] - pos[j + 1]) * k; vel[j + 2] += (tgt[j + 2] - pos[j + 2]) * k;
      }
      for (let q = 0; q < 4; q++) col[c + q] += (tcol[c + q] - col[c + q]) * .07 * dt;
    }
    if (hot) {
      const dx = pos[j] * cr + pos[j + 2] * sr - mx, dy = pos[j + 1] - my, d2 = dx * dx + dy * dy;
      if (d2 < rad * rad) {
        const d = Math.sqrt(d2) + .1; near = 1 - d / rad;
        const f = near * near * (up ? .9 : 3.4) * dt; vel[j] += dx / d * f; vel[j + 1] += dy / d * f; vel[j + 2] += near * 3.2 * dt;
      }
    }
    if (!up) { vel[j] *= damp; vel[j + 1] *= damp; vel[j + 2] *= damp; }
    pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
    if (near > .12) { col[c] = mix(col[c], .37, .2); col[c + 1] = mix(col[c + 1], .95, .2); col[c + 2] = mix(col[c + 2], .85, .2); col[c + 3] = mix(col[c + 3], 1, .2); }
  }
  if (mode === 'figure' && !still && tick > 4) { // the face never settles on one character
    tick = 0;
    for (const i of faceIdx) if (Math.random() < .45) { ch[i] = 1 + Math.random() * 93 | 0; col[i * 4 + 3] = .2 + Math.random() * .9; }
  }
  gl.uniform2f(U.v, cv.clientWidth, cv.clientHeight); gl.uniform2f(U.o, cx, cy + top); gl.uniform2f(U.r, rx, ry); gl.uniform1f(U.s, size * dpr);
  gl.clear(gl.COLOR_BUFFER_BIT);
  for (const [b, a] of bufs) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); }
  gl.drawArrays(gl.POINTS, 0, N);
}

export async function start() {
  try { await document.fonts.load('700 20px "Martian Mono"'); } catch { /* the fallback font works too */ }
  if (!gl) return false;
  try { initGL(); } catch (err) { console.error(err); return false; }
  view.ok = true; resize(); addEventListener('resize', resize); requestAnimationFrame(frame);
  cv.addEventListener('webglcontextlost', () => { document.body.classList.add('no-gl'); });
  return true;
}
