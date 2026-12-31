import { shapes, morph, still, view } from './glyphs.js';
import { Race, makeTrack, RAYS, GENES } from './race-sim.js';

export const EXAMPLE = [[0, .5], [.06, .03], [.27, 0], [.36, .42], [.5, .55], [.64, .42], [.73, 0], [.94, .03], [1, .5], [.94, .97], [.5, 1], [.06, .97]];
const $ = id => document.getElementById(id);

export function initRace() {
  const sec = $('race'), arena = $('arena'), cv = $('cars'), ctx = cv.getContext('2d'), msg = $('arena-msg'), genes = $('genes'), gx = genes.getContext('2d');
  let track = null, race = null, u = 24, W = 0, H = 0, dpr = 1, drawing = false, stroke = null, active = false, raf = 0, fast = false, own = false, told = false, hideMsg = 0;

  // the glyphs become the edge of the track
  shapes.track = {
    calm: true,
    at: () => [arena.offsetLeft + W / 2, arena.offsetTop + H / 2],
    lay(set, { N, R, desk }) {
      const { p, n } = track, far = desk ? 3.2 : 2.4;
      for (let i = 0; i < N; i++) {
        const t = R[(i * 13) % N] * n, k = Math.floor(t) % n, a = p[k], b = p[(k + 1) % n], f = t % 1, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const o = 1.12 + R[i] ** 4 * far, s = i % 2 ? 1 : -1;
        const x = a[0] + (b[0] - a[0]) * f - (b[1] - a[1]) / l * o * s, y = a[1] + (b[1] - a[1]) * f + (b[0] - a[0]) / l * o * s;
        let on = false; for (let q = 0; q < n; q += 2) if ((p[q][0] - x) ** 2 + (p[q][1] - y) ** 2 < 1.08) { on = true; break; }
        const e = Math.max(0, 1 - (o - 1.12) / far);
        set(i, x * u - W / 2, y * u - H / 2, 0, .42 + .5 * e, .24 + .62 * e, .9 + .1 * e, on ? 0 : .12 + .5 * e ** 6);
      }
      return desk ? 8 : 5.6;
    }
  };

  function size() {
    W = arena.clientWidth; H = arena.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); u = view.desk || innerWidth >= 860 ? 25 : 14;
  }
  function example() {
    const m = u * 1.4, a = EXAMPLE, out = [];
    a.forEach((p, i) => { const q = a[(i + 1) % a.length]; for (let t = 0; t < 1; t += .1) out.push([(m + (W - 2 * m) * (p[0] + (q[0] - p[0]) * t)) / u, (m + (H - 2 * m) * (p[1] + (q[1] - p[1]) * t)) / u]); });
    return out;
  }
  function say(t, ms) { clearTimeout(hideMsg); msg.textContent = t; if (ms) hideMsg = setTimeout(() => { msg.textContent = ''; }, ms); }
  function load(raw) {
    const t = makeTrack(raw); if (!t) return false;
    track = t; race = new Race(t); told = false; ctx.clearRect(0, 0, W, H); if (active) morph('track', sec); hud(); return true;
  }

  /* ---------- drawing ---------- */
  function begin() {
    drawing = true; stroke = null; arena.classList.add('drawing'); $('draw').textContent = 'Cancel'; ctx.clearRect(0, 0, W, H); morph('raster', sec);
    say('Draw one closed loop with your finger or mouse.');
  }
  function stop() { drawing = false; stroke = null; arena.classList.remove('drawing'); $('draw').textContent = 'Draw your own track'; }
  $('draw').onclick = () => { if (drawing) { stop(); say(''); morph('track', sec); ctx.clearRect(0, 0, W, H); } else begin(); };
  $('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', fast); };
  const at = e => { const r = cv.getBoundingClientRect(), m = u * 1.15; return [Math.max(m, Math.min(W - m, e.clientX - r.left)) / u, Math.max(m, Math.min(H - m, e.clientY - r.top)) / u]; };
  cv.dataset.hold = '';
  cv.addEventListener('pointerdown', e => { if (!drawing) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); stroke = [at(e)]; say(''); });
  cv.addEventListener('pointermove', e => {
    if (!stroke) return;
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = at(q), l = stroke[stroke.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .25) stroke.push(p); }
    ctx.clearRect(0, 0, W, H); ctx.lineCap = ctx.lineJoin = 'round';
    for (const [w, c] of [[u * 2, 'rgba(94,234,212,.16)'], [2, '#5eead4']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); stroke.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] * u, p[1] * u)); ctx.stroke(); }
  });
  const end = () => {
    if (!stroke) return; const s = stroke; stroke = null;
    if (load(s)) { own = true; stop(); say('Your track. They have never seen it.', 2600); }
    else { ctx.clearRect(0, 0, W, H); say('Too small to drive on. Draw a bigger loop.'); }
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  /* ---------- picture ---------- */
  function hud() {
    $('r-gen').textContent = race.gen; $('r-alive').textContent = race.alive;
    $('r-best').textContent = race.best >= 1 ? `${Math.min(2, Math.floor(race.best * 10) / 10)} laps` : `${Math.max(0, Math.round(race.best * 100))}%`;
  }
  function paint() {
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    const lead = race.leader(), [sx, sy] = track.p[0], [qx, qy] = track.p[1], a = Math.atan2(qy - sy, qx - sx), nx = -Math.sin(a), ny = Math.cos(a);
    ctx.lineWidth = 2; ctx.strokeStyle = '#f0eaff'; ctx.beginPath(); ctx.moveTo((sx + nx) * u, (sy + ny) * u); ctx.lineTo((sx - nx) * u, (sy - ny) * u); ctx.stroke();
    if (lead) {
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(94,234,212,.38)'; ctx.beginPath();
      RAYS.forEach((r, i) => { ctx.moveTo(lead.x * u, lead.y * u); ctx.lineTo((lead.x + Math.cos(lead.a + r) * lead.see[i]) * u, (lead.y + Math.sin(lead.a + r) * lead.see[i]) * u); }); ctx.stroke();
    }
    for (const c of race.cars) {
      const x = c.x * u, y = c.y * u;
      if (!c.alive && !c.done) { ctx.strokeStyle = race.t - c.end < 40 ? '#ff5c7a' : 'rgba(255,92,122,.12)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); continue; }
      const C = Math.cos(c.a) * u, S = Math.sin(c.a) * u, l = .62, w = .3;
      ctx.fillStyle = c === lead ? '#5eead4' : '#b98cff'; ctx.beginPath(); ctx.moveTo(x + C * l, y + S * l); ctx.lineTo(x - C * l * .7 - S * w, y - S * l * .7 + C * w); ctx.lineTo(x - C * l * .7 + S * w, y - S * l * .7 - C * w); ctx.fill();
    }
    if (lead && $('race-inside').open) {
      gx.clearRect(0, 0, 450, 180);
      for (let i = 0; i < GENES; i++) { const v = Math.max(-1, Math.min(1, lead.g[i] / 1.6)), s = 4 + Math.abs(v) * 20; gx.fillStyle = v < 0 ? '#9a5bff' : '#f0eaff'; gx.fillRect(i % 15 * 30 + 15 - s / 2, (i / 15 | 0) * 30 + 15 - s / 2, s, s); }
    }
  }
  let k = 0, last = 0, owed = 0; // 120 simulated ticks per second, whatever the screen does
  function loop(now) {
    raf = active ? requestAnimationFrame(loop) : 0;
    if (drawing || !race) return;
    const t0 = performance.now(); owed = Math.min(60, owed + Math.min(60, now - last) * (fast ? .84 : .12)); last = now;
    while (owed >= 1 && performance.now() - t0 < 8) { owed--; race.step(); }
    paint(); if (k++ % 6 === 0) hud();
    if (race.solvedAt && !told) { told = true; say(race.solvedAt === 1 ? 'First clean lap, first try. Lucky brain. Draw something harder.' : `First clean lap after ${race.solvedAt} rounds. Nobody told them how.`, 5000); }
  }
  addEventListener('resize', () => {
    if (arena.clientWidth === W && arena.clientHeight === H) return;
    const ow = W, oh = H, ou = u; size();
    if (track) load(own ? track.p.map(([x, y]) => [x * ou / ow * W / u, y * ou / oh * H / u]) : example()) || load(example());
  });

  return {
    enter() { active = true; if (!race) { size(); load(example()); if (drawing) morph('raster', sec); } else morph(drawing ? 'raster' : 'track', sec); if (still) $('fast').hidden = false; if (!raf) raf = requestAnimationFrame(loop); },
    leave() { active = false; }
  };
}
