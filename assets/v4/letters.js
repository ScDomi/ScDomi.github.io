import { shapes, morph, setWord, still } from './glyphs.js';
import { loadNet, softmax } from './letter-net.js';

const $ = id => document.getElementById(id), AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// a first letter, so the page is never empty: a sloppy R, in units of the pad
const DEMO = [[[.3, .2], [.31, .5], [.29, .82]], [[.3, .22], [.5, .15], [.68, .26], [.6, .44], [.32, .52]], [[.42, .52], [.56, .68], [.74, .84]]];

const SOFT = [[17, .25], [13, .4], [8.5, 1]]; // a soft pen, because Safari has no canvas blur

export function initLetters() {
  const sec = $('letters'), pad = $('pad'), cv = $('ink'), ctx = cv.getContext('2d'), msg = $('pad-msg'), box = $('guess'), mx = $('maps').getContext('2d');
  const small = document.createElement('canvas'), big = document.createElement('canvas'); small.width = small.height = 28; big.width = big.height = 112;
  const sx = small.getContext('2d', { willReadFrequently: true }), bx = big.getContext('2d');
  let net = null, strokes = [], held = false, active = false, touched = false, shown = '', S = 0, busy = false, raf = 0;

  shapes.letter = {
    ...shapes.word,
    at: () => { const s = sec.getBoundingClientRect(), g = box.getBoundingClientRect(); return [g.left - s.left + g.width / 2, g.top - s.top + g.height / 2]; },
    lay: (set, v) => shapes.word.lay((i, x, y, z, r, g, b, a) => set(i, x, y, z, r, g, b, a * (v.desk ? .5 : .42)), { ...v, W: box.clientWidth * 4, H: Math.min(box.clientHeight * (v.desk ? 3.7 : 4), box.clientWidth * (v.desk ? 4 : 4.4)) })
  };
  const rows = Array.from({ length: 5 }, () => { const li = document.createElement('li'), a = document.createElement('span'), i = document.createElement('i'), p = document.createElement('span'); li.append(a, i, p); return { a, i, p, li }; });
  $('bars').replaceChildren(...rows.map(r => r.li));

  function path(c, k, ox, oy) {
    c.lineCap = c.lineJoin = 'round'; c.beginPath();
    for (const s of strokes) { s.forEach((p, i) => c[i ? 'lineTo' : 'moveTo']((p[0] - ox) * k, (p[1] - oy) * k)); if (s.length === 1) c.lineTo((s[0][0] - ox) * k + .1, (s[0][1] - oy) * k); }
    c.stroke();
  }
  function ink() {
    const d = Math.min(devicePixelRatio || 1, 2); if (cv.width !== pad.clientWidth * d) { S = pad.clientWidth; cv.width = cv.height = S * d; }
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, S, S); ctx.strokeStyle = '#f0eaff'; ctx.lineWidth = S * .05; path(ctx, S, 0, 0);
  }
  // same preparation as EMNIST: crop to the drawing, centre it, blur, shrink to 28x28
  function pixels() {
    const q = strokes.flat(), x0 = Math.min(...q.map(p => p[0])), x1 = Math.max(...q.map(p => p[0])), y0 = Math.min(...q.map(p => p[1])), y1 = Math.max(...q.map(p => p[1]));
    const k = 82 / Math.max(x1 - x0, y1 - y0, .12);
    bx.clearRect(0, 0, 112, 112); for (const [w, a] of SOFT) { bx.strokeStyle = `rgba(255,255,255,${a})`; bx.lineWidth = w; path(bx, k, (x0 + x1) / 2 - 56 / k, (y0 + y1) / 2 - 56 / k); }
    sx.clearRect(0, 0, 28, 28); sx.imageSmoothingQuality = 'high'; sx.drawImage(big, 0, 0, 28, 28);
    const d = sx.getImageData(0, 0, 28, 28).data, x = new Float32Array(784); for (let i = 0; i < 784; i++) x[i] = d[i * 4 + 3] / 255; return x;
  }
  function letter(l) { if (l === shown || !active) return; setWord(l); morph('letter', sec, shown !== ''); shown = l; }
  function guess() {
    if (!net || !strokes.length) return;
    const { votes, maps } = net.run(pixels()), p = softmax(votes), order = p.map((v, i) => i).sort((a, b) => p[b] - p[a]), [a, b] = order;
    rows.forEach((r, i) => { const o = order[i]; r.a.textContent = AZ[o]; r.i.style.transform = `scaleX(${Math.max(.004, p[o])})`; r.p.textContent = `${Math.round(p[o] * 100)}%`; });
    letter(AZ[a]); if (!held) $('guess-say').textContent = `Looks like ${AZ[a]}`;
    const row = net.confusion[a], n = row.reduce((x, y) => x + y), worst = row.map((v, i) => i === a ? -1 : v), w = worst.indexOf(Math.max(...worst));
    $('doubt').textContent = p[a] < .6 ? `It can't decide between ${AZ[a]} and ${AZ[b]}. Honestly, can you?` : `In its exam, ${worst[w]} of ${n} real ${AZ[a]}'s looked like ${AZ[w]} to it.`;
    if ($('letters-inside').open) see(maps);
  }
  function see(maps) {
    const top = maps.reduce((a, b) => Math.max(a, b), .01); mx.clearRect(0, 0, 504, 168);
    for (let f = 0; f < 12; f++) for (let i = 0; i < 196; i++) { const v = maps[i * 12 + f] / top; if (v > .04) { mx.fillStyle = `rgba(94,234,212,${v})`; mx.fillRect(f % 6 * 84 + i % 14 * 5.6, (f / 6 | 0) * 84 + (i / 14 | 0) * 5.6, 5, 5); } }
  }
  const later = () => { if (!busy) { busy = true; setTimeout(() => { busy = false; guess(); }, 70); } };
  function wipe() { strokes = []; ink(); shown = ''; rows.forEach(r => { r.a.textContent = ''; r.p.textContent = ''; r.i.style.transform = 'scaleX(0)'; }); $('doubt').textContent = '\u00a0'; mx.clearRect(0, 0, 504, 168); msg.textContent = 'Draw one letter.'; if (active) { setWord('?'); morph('letter', sec, true); } }

  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.dataset.hold = '';
  cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!touched) { touched = true; cancelAnimationFrame(raf); wipe(); } cv.setPointerCapture(e.pointerId); held = true; msg.textContent = ''; strokes.push([at(e)]); ink(); later(); });
  cv.addEventListener('pointermove', e => { if (!held) return; const s = strokes[strokes.length - 1]; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) s.push(at(q)); ink(); later(); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { if (held) { held = false; later(); } });
  $('wipe').onclick = () => { touched = true; cancelAnimationFrame(raf); wipe(); };
  $('letters-inside').addEventListener('toggle', guess);
  addEventListener('resize', () => { if (active) ink(); });

  function demo() {
    const all = DEMO.map(s => { const out = []; for (let i = 0; i < s.length - 1; i++) for (let t = 0; t < 1; t += .08) out.push([s[i][0] + (s[i + 1][0] - s[i][0]) * t, s[i][1] + (s[i + 1][1] - s[i][1]) * t]); return out; }), n = all.flat().length;
    let k = still ? n : 0;
    (function f() {
      if (touched) return; k = Math.min(n, k + .7); let left = Math.ceil(k); strokes = [];
      for (const s of all) { if (left <= 0) break; strokes.push(s.slice(0, left)); left -= s.length; }
      ink(); later(); if (k < n) raf = requestAnimationFrame(f); else msg.textContent = 'Your turn. Draw over it.';
    })();
  }
  return {
    enter() {
      active = true; if (shown) setWord(shown); else setWord('?'); morph('letter', sec); ink();
      if (net || busy) return; busy = true;
      loadNet('/assets/v4/letters.json?v=1').then(n => { net = n; busy = false; $('net-acc').textContent = `${(n.test * 100).toFixed(1)}%`; if (!touched) demo(); else guess(); })
        .catch(err => { busy = false; console.warn(err); msg.textContent = 'The network did not load. Reload the page to try again.'; });
    },
    leave() { active = false; }
  };
}
