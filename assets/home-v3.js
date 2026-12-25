// scryx v3 homepage: four tiny live labs. Real math, paused when offscreen.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VIOLET = [185, 101, 255], CYAN = [94, 234, 212];

  function fit(cv) {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.max(1, r.width * d | 0); cv.height = Math.max(1, r.height * d | 0);
    return cv.getContext('2d');
  }

  // ---- Lorenz attractor, RK4
  function lorenz(cv) {
    let ctx = fit(cv), s = [1, 1, 1], trail = [];
    const f = ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z];
    const step = h => {
      const k1 = f(s), a = s.map((v, i) => v + h / 2 * k1[i]), k2 = f(a), b = s.map((v, i) => v + h / 2 * k2[i]), k3 = f(b), c = s.map((v, i) => v + h * k3[i]), k4 = f(c);
      s = s.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    };
    for (let i = 0; i < 4000; i++) { step(.01); if (i > 300) trail.push(s.slice()); }
    return { resize() { ctx = fit(cv); }, frame() {
      for (let i = 0; i < 6; i++) { step(.008); trail.push(s.slice()); }
      if (trail.length > 5000) trail.splice(0, trail.length - 5000);
      const W = cv.width, H = cv.height, sc = Math.min(W / 50, H / 52);
      ctx.fillStyle = '#07060b'; ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = Math.max(1, devicePixelRatio || 1);
      for (let i = 1; i < trail.length; i++) {
        const t = i / trail.length, p = trail[i - 1], q = trail[i];
        ctx.strokeStyle = `rgba(${VIOLET[0] + (CYAN[0] - VIOLET[0]) * t | 0},${VIOLET[1] + (CYAN[1] - VIOLET[1]) * t | 0},${VIOLET[2] + (CYAN[2] - VIOLET[2]) * t | 0},${.08 + .7 * t})`;
        ctx.beginPath(); ctx.moveTo(W / 2 + p[0] * sc, H - (p[2] - 1) * sc * .95); ctx.lineTo(W / 2 + q[0] * sc, H - (q[2] - 1) * sc * .95); ctx.stroke();
      }
    } };
  }

  // seeded RNG so previews look the same every visit
  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

  // ---- logistic regression on two blobs, plain gradient descent
  function logreg(cv) {
    let ctx = fit(cv); const r = rng(7), pts = [];
    for (let i = 0; i < 70; i++) { const c = i % 2; pts.push([(c ? .6 : -.6) + gauss(r) * .42, (c ? -.25 : .3) + gauss(r) * .42, c]); }
    let w = [0.1, 2.2, 0], epoch = 0;
    const sig = z => 1 / (1 + Math.exp(-z));
    return { resize() { ctx = fit(cv); }, frame() {
      if (epoch++ > 900) { w = [0.1, 2.2, 0]; epoch = 0; }
      const g = [0, 0, 0];
      for (const [x, y, c] of pts) { const e = sig(w[0] * x + w[1] * y + w[2]) - c; g[0] += e * x; g[1] += e * y; g[2] += e; }
      w = w.map((v, i) => v - .06 * g[i] / pts.length);
      const W = cv.width, H = cv.height, S = 2, cell = Math.max(4, W / 110 | 0);
      for (let px = 0; px < W; px += cell) for (let py = 0; py < H; py += cell) {
        const x = (px / W * 2 - 1) * S, y = (1 - py / H * 2) * S * H / W, p = sig(w[0] * x + w[1] * y + w[2]);
        const col = p > .5 ? CYAN : VIOLET, a = Math.abs(p - .5) * .5;
        ctx.fillStyle = `rgba(${col[0] * a | 0},${col[1] * a | 0},${col[2] * a | 0},1)`; ctx.fillRect(px, py, cell, cell);
      }
      const toPx = (x, y) => [(x / S + 1) / 2 * W, (1 - y / (S * H / W)) / 2 * H];
      // decision boundary w0 x + w1 y + w2 = 0
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * (devicePixelRatio || 1); ctx.beginPath();
      const yb = x => -(w[0] * x + w[2]) / (w[1] || 1e-6); let [a0, b0] = toPx(-S, yb(-S)), [a1, b1] = toPx(S, yb(S)); ctx.moveTo(a0, b0); ctx.lineTo(a1, b1); ctx.stroke();
      for (const [x, y, c] of pts) { const [u, v] = toPx(x, y); ctx.fillStyle = c ? 'rgb(94,234,212)' : 'rgb(196,140,255)'; ctx.beginPath(); ctx.arc(u, v, 3.2 * (devicePixelRatio || 1), 0, 7); ctx.fill(); }
      hud(ctx, `epoch ${epoch}`);
    } };
  }

  // ---- 2-8-1 MLP learning XOR with backprop
  function xor(cv) {
    let ctx = fit(cv); const r = rng(3), Hn = 8;
    let W1, b1, W2, b2, ep;
    const init = () => { W1 = Array.from({ length: Hn }, () => [gauss(r), gauss(r)]); b1 = Array.from({ length: Hn }, () => gauss(r) * .5); W2 = Array.from({ length: Hn }, () => gauss(r) * .5); b2 = 0; ep = 0; };
    init();
    const data = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
    const fwd = (x, y) => { const h = W1.map((w, j) => Math.tanh(w[0] * x + w[1] * y + b1[j])); const o = 1 / (1 + Math.exp(-(h.reduce((s, v, j) => s + v * W2[j], 0) + b2))); return [h, o]; };
    return { resize() { ctx = fit(cv); }, frame() {
      for (let k = 0; k < 2; k++) { ep++;
        for (const [x, y, t] of data) { const [h, o] = fwd(x, y), d = o - t, lr = .035;
          for (let j = 0; j < Hn; j++) { const dh = d * W2[j] * (1 - h[j] * h[j]); W2[j] -= lr * d * h[j]; W1[j][0] -= lr * dh * x; W1[j][1] -= lr * dh * y; b1[j] -= lr * dh; }
          b2 -= lr * d; } }
      if (ep > 1600) init();
      const W = cv.width, H = cv.height, cell = Math.max(4, W / 110 | 0); let loss = 0;
      for (const [x, y, t] of data) { const o = fwd(x, y)[1]; loss += (o - t) ** 2; }
      for (let px = 0; px < W; px += cell) for (let py = 0; py < H; py += cell) {
        const x = px / W * 1.6 - .3, y = 1.3 - py / H * 1.6, o = fwd(x, y)[1], col = o > .5 ? CYAN : VIOLET, a = Math.abs(o - .5) * .9;
        ctx.fillStyle = `rgba(${col[0] * a | 0},${col[1] * a | 0},${col[2] * a | 0},1)`; ctx.fillRect(px, py, cell, cell);
      }
      for (const [x, y, t] of data) { const u = (x + .3) / 1.6 * W, v = (1.3 - y) / 1.6 * H; ctx.fillStyle = t ? 'rgb(94,234,212)' : 'rgb(196,140,255)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(u, v, 7 * (devicePixelRatio || 1), 0, 7); ctx.fill(); ctx.stroke(); }
      hud(ctx, `backprop · epoch ${ep} · mse ${(loss / 4).toFixed(3)}`);
    } };
  }

  // ---- Gray-Scott reaction-diffusion
  function grayscott(cv) {
    let ctx = fit(cv); const N = 140, U = new Float32Array(N * N).fill(1), V = new Float32Array(N * N), r = rng(11);
    for (let k = 0; k < 26; k++) { const cx = 10 + r() * (N - 20) | 0, cy = 10 + r() * (N - 20) | 0; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const i = (cy + y) * N + cx + x; U[i] = .5; V[i] = .25; } }
    const F = .0367, K = .0649, img = new ImageData(N, N), off = document.createElement('canvas'); off.width = off.height = N; const octx = off.getContext('2d');
    const tick = () => { const u2 = U.slice(), v2 = V.slice();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, l = y * N + (x + N - 1) % N, rr = y * N + (x + 1) % N, t = ((y + N - 1) % N) * N + x, b = ((y + 1) % N) * N + x;
        const lu = u2[l] + u2[rr] + u2[t] + u2[b] - 4 * u2[i], lv = v2[l] + v2[rr] + v2[t] + v2[b] - 4 * v2[i], uvv = u2[i] * v2[i] * v2[i];
        U[i] = u2[i] + (.21 * lu - uvv + F * (1 - u2[i])); V[i] = v2[i] + (.105 * lv + uvv - (F + K) * v2[i]); } };
    for (let k = 0; k < 1800; k++) tick();
    return { resize() { ctx = fit(cv); }, frame() {
      for (let k = 0; k < 6; k++) tick();
      for (let i = 0; i < N * N; i++) { const v = Math.min(1, V[i] * 3.2); img.data[i * 4] = 7 + v * 178; img.data[i * 4 + 1] = 6 + v * 95; img.data[i * 4 + 2] = 11 + v * 244; img.data[i * 4 + 3] = 255; }
      octx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; const W = cv.width, H = cv.height, s = Math.max(W, H);
      ctx.drawImage(off, (W - s) / 2, (H - s) / 2, s, s); hud(ctx, 'gray-scott · f .0367 · k .0649');
    } };
  }

  function hud(ctx, t) { const d = devicePixelRatio || 1; ctx.font = `${10 * d}px ui-monospace,Menlo,monospace`; ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.fillText(t, 10 * d, ctx.canvas.height - 10 * d); }

  const makers = { lorenz, logreg, xor, grayscott };
  const labs = [...document.querySelectorAll('canvas[data-lab]')].map(cv => ({ cv, lab: makers[cv.dataset.lab](cv), on: false }));
  const io = new IntersectionObserver(es => es.forEach(e => { const l = labs.find(l => l.cv === e.target); if (l) l.on = e.isIntersecting; }), { rootMargin: '80px' });
  labs.forEach(l => { io.observe(l.cv); l.lab.frame(); });
  addEventListener('resize', () => labs.forEach(l => { l.lab.resize(); l.lab.frame(); }));
  if (reduce) return;
  let last = 0;
  (function loop(t) { requestAnimationFrame(loop); if (t - last < 33 || document.hidden) return; last = t; labs.forEach(l => l.on && l.lab.frame()); })(0);
})();
