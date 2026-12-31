import { shapes, morph, refresh, still, view } from './glyphs.js';
import { weeks, renewable } from './energy-data.js';

const $ = id => document.getElementById(id), N = renewable.length;
// bottom to top; nuclear sits on the ground so you can see it run out
const S = [
  ['nuclear', 'Nuclear', [1, .36, .48], '#ff5c7a'], ['coal', 'Coal', [.42, .3, .62], '#6b4d9e'], ['gas', 'Gas and oil', [.6, .36, 1], '#9a5bff'],
  ['other', 'Waste, other', [.45, .42, .55], '#736b8c'], ['water', 'Water, biomass', [.72, .62, .95], '#b89ef2'], ['wind', 'Wind', [.37, .92, .83], '#5eead4'], ['solar', 'Sun', [.96, .94, 1], '#f0eaff']
];
const total = renewable.map((_, w) => S.reduce((a, [k]) => a + weeks[k][w], 0)), top = Math.max(...total);
const day = w => new Date(Date.UTC(2018, 0, 1 + w * 7)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function initEnergy() {
  const sec = $('energy'), river = $('river'), cv = $('river-line'), ctx = cv.getContext('2d'), scrub = $('scrub');
  let at = N - 1, active = false, seen = false, auto = 0, home = null;
  $('mix').replaceChildren(...[...S].reverse().map(([k, name, , c]) => {
    const li = document.createElement('li'), i = document.createElement('i'), a = document.createElement('span'), b = document.createElement('b');
    li.style.setProperty('--c', c); a.textContent = name; b.id = `m-${k}`; li.append(i, a, b); return li;
  }));

  // one glyph is a fixed amount of electricity: spread them evenly over the whole area once
  function spread(R, n) {
    const sum = total.reduce((a, b) => a + b, 0), out = []; let w = 0, before = 0;
    for (let i = 0; i < n; i++) {
      const q = (i + .5) / n * sum; while (before + total[w] < q) before += total[w++];
      let y = R[(i * 7) % n] * total[w], s = 0; const h = y; while (s < S.length - 1 && y > weeks[S[s][0]][w]) y -= weeks[S[s++][0]][w];
      out.push([w + R[(i * 11) % n], h, s]);
    }
    return out;
  }
  shapes.river = {
    calm: true,
    at: () => [river.offsetLeft + river.clientWidth / 2, river.offsetTop + river.clientHeight / 2],
    lay(set, { N: n, R, desk }) {
      home ||= spread(R, n);
      const W = river.clientWidth, H = river.clientHeight;
      for (let i = 0; i < n; i++) {
        const [w, h, s] = home[i], c = S[s][2], on = w <= at + 1, d = Math.abs(w - at - .5), hot = d < 1.6;
        set(i, w / N * W - W / 2, on ? H / 2 - h / top * H : -H / 2 + R[i] * H, 0, c[0], c[1], c[2], on ? hot ? 1 : .62 + .38 * R[(i * 3) % n] : .07);
      }
      return desk ? 11 : 6.6;
    }
  };
  function line() {
    const W = river.clientWidth, H = river.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d; }
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.font = '12px "Martian Mono",monospace'; ctx.fillStyle = '#a99fc4';
    for (let y = 0; y < 6; y++) ctx.fillText(2018 + y, y * 365.25 / 7 / N * W + 2, 12);
    const x = (at + .5) / N * W; ctx.fillStyle = '#f0eaff'; ctx.fillRect(x - 1, 18, 2, H - 18);
  }
  function show(w, quiet) {
    at = Math.max(0, Math.min(N - 1, Math.round(w))); scrub.value = at;
    $('e-date').textContent = `Week of ${day(at)}`; $('e-share').textContent = `${Math.round(renewable[at] / total[at] * 100)}%`;
    scrub.setAttribute('aria-valuetext', `Week of ${day(at)}, ${$('e-share').textContent} renewable`);
    for (const [k] of S) $(`m-${k}`).textContent = `${(weeks[k][at] / total[at] * 100).toFixed(k === 'nuclear' && weeks[k][at] ? 1 : 0)}%`;
    line(); if (!quiet && active) refresh();
  }
  const stop = () => { cancelAnimationFrame(auto); auto = 0; };
  function glide(to, ms) {
    stop(); if (still) { show(to); return; }
    const from = at, t0 = performance.now();
    (function f(now) { const t = Math.min(1, Math.max(0, (now - t0) / ms)); show(from + (to - from) * (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)); auto = t < 1 && active ? requestAnimationFrame(f) : 0; })(t0);
  }
  const from = e => { const r = river.getBoundingClientRect(); stop(); show((e.clientX - r.left) / r.width * N - .5); };
  let held = false; river.dataset.hold = '';
  river.addEventListener('pointerdown', e => { held = true; river.setPointerCapture(e.pointerId); from(e); });
  river.addEventListener('pointermove', e => { if (held) from(e); });
  for (const t of ['pointerup', 'pointercancel']) river.addEventListener(t, () => { held = false; });
  scrub.addEventListener('input', () => { stop(); show(+scrub.value); });
  sec.querySelectorAll('[data-week]').forEach(b => { b.onclick = () => glide(+b.dataset.week, 900); });
  addEventListener('resize', () => { if (active) line(); });
  show(N - 1, true);
  return {
    enter() {
      active = true; if (!seen && !still && view.ok) show(0, true); morph('river', sec); line();
      if (!seen) { seen = true; if (!still && view.ok) setTimeout(() => { if (active && !held && at === 0) glide(N - 1, 7000); }, 900); }
    },
    leave() { active = false; if (auto) { stop(); show(N - 1, true); } }
  };
}
