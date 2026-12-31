// "Built while you watch": three scripted cursors assemble the section, then it is yours to throw around.
import { still } from './glyphs.js';

const ARROW = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M2 2v18l5-5 3.5 7 3-1.5L10 14h7z"/></svg>';
const sleepers = new Set();

export function initBuild() {
  const sec = document.getElementById('build'), yard = document.getElementById('yard'), h = document.getElementById('build-h'), note = document.getElementById('build-note');
  const slabs = [...yard.querySelectorAll('.slab')], title = h.textContent;
  const noop = { enter() {}, leave() {} };
  if (still) { note.textContent = 'The short version.'; return noop; }

  let state = 'raw', fast = false, inView = false, you = null, tidyTimer = 0;
  h.style.minHeight = `${h.offsetHeight}px`; document.fonts?.ready.then(() => { if (state !== 'raw') return; h.style.minHeight = ''; h.textContent = title; h.style.minHeight = `${h.offsetHeight}px`; h.textContent = '\u00a0'; });
  sec.classList.add('unbuilt'); h.setAttribute('aria-label', title); h.textContent = '\u00a0';

  /* ---------- timing: everything can be fast-forwarded to its end state ---------- */
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { const o = { r }; o.t = setTimeout(() => { sleepers.delete(o); r(); }, ms); sleepers.add(o); });
  const tween = (ms, fn) => fast ? (fn(1), Promise.resolve()) : new Promise(res => {
    const t0 = performance.now();
    (function f(now) { const t = fast ? 1 : Math.min(1, Math.max(0, (now - t0) / ms)); fn(t); t < 1 ? requestAnimationFrame(f) : res(); })(t0);
  });
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const box = el => { const a = el.getBoundingClientRect(), b = sec.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

  function cursor(name, color) {
    const el = document.createElement('div'); el.className = 'cur'; el.style.setProperty('--c', color); el.setAttribute('aria-hidden', 'true');
    el.innerHTML = ARROW + '<span></span>'; const tag = el.lastChild; tag.textContent = name; sec.append(el);
    const c = { el, x: 0, y: 0,
      at(x, y) { c.x = x; c.y = y; el.style.transform = `translate(${x}px,${y}px)`; },
      go(x, y, ms = 420, fn) { const sx = c.x, sy = c.y, bow = Math.min(40, Math.hypot(x - sx, y - sy) * .12); return tween(ms, t => { const e = ease(t); c.at(sx + (x - sx) * e, sy + (y - sy) * e - Math.sin(e * Math.PI) * bow); fn?.(e); }); },
      say(t) { tag.textContent = t || name; }, gone() { el.remove(); } };
    return c;
  }
  async function type(text, per = 42) {
    h.classList.add('caret');
    for (let i = h.textContent === '\u00a0' ? 0 : h.textContent.length; i <= text.length; i++) { h.textContent = text.slice(0, i) || '\u00a0'; await wait(per * (.6 + Math.random() * .8)); }
  }
  async function back(to) { while (h.textContent.length > to) { h.textContent = h.textContent.slice(0, -1); await wait(28); } }

  /* ---------- the script ---------- */
  async function drawSlab(c, el, ms) {
    const b = box(el);
    await c.go(b.x, b.y, 260);
    el.classList.add('drawn'); el.style.clipPath = 'inset(0 100% 100% 0)';
    await c.go(b.x + b.w, b.y + b.h, ms, e => { el.style.clipPath = `inset(0 ${100 - e * 100}% ${100 - e * 100}% 0)`; });
    el.style.clipPath = ''; await wait(60); el.classList.add('filled');
  }
  async function run() {
    state = 'running';
    const W = sec.clientWidth, H = sec.clientHeight;
    const t = cursor('type', '#f0eaff'), p = cursor('physics', '#9a5bff'), k = cursor('critic', '#ff5c7a');
    t.at(-60, H * .3); p.at(W + 40, H * .6); k.at(W * .6, H + 40);
    const junk = document.createElement('div'); junk.className = 'junk'; junk.setAttribute('aria-hidden', 'true'); junk.textContent = 'Passionate team player'; junk.style.opacity = 0;
    await wait(350);
    const heading = (async () => {
      const b = box(h); await t.go(b.x + 30, b.y + b.h - 6, 500);
      await type('Welcome to my portfolio', 34); h.classList.remove('caret');
      await k.go(b.x + Math.min(W * .5, 260), b.y + 24, 520); h.classList.add('sel'); k.say('no.'); await wait(520);
      h.classList.remove('sel'); h.textContent = '\u00a0'; await k.go(W * .72, H * .3, 420); k.say();
      await type('I make hard things touhc'); await wait(260); await back(title.indexOf('touch') + 3); await type(title); await wait(250); h.classList.remove('caret');
      await t.go(-80, H * .15, 520); t.gone();
    })();
    const boxes = (async () => {
      await drawSlab(p, slabs[0], 520); await drawSlab(p, slabs[1], 420);
      const b = box(slabs[2]); sec.append(junk);
      await p.go(W * .4, b.y + 10, 260); junk.style.left = `${W * .4 - 30}px`; junk.style.top = `${b.y}px`; junk.style.opacity = 1; await wait(260);
      await drawSlab(p, slabs[2], 420); await drawSlab(p, slabs[3], 420);
      await p.go(W + 60, H * .5, 520); p.gone();
    })();
    await heading;
    const j = box(junk); if (junk.isConnected && !fast) {
      await k.go(j.x + j.w * .6, j.y + j.h * .5, 480); k.say('everyone says that'); await wait(700);
      await k.go(j.x + j.w * .6 + 46, j.y + 20, 180, e => { junk.style.transform = `translate(${46 * e}px,${-20 * e}px) rotate(${8 * e}deg)`; });
      tween(700, e => { junk.style.transform = `translate(${46 - W * 1.1 * e}px,${-20 - H * .5 * e + H * 1.1 * e * e}px) rotate(${8 - 500 * e}deg)`; }).then(() => junk.remove());
      await wait(420); k.say('better.'); await wait(500);
    }
    await boxes; await k.go(W * .8, H + 60, 480); k.gone(); junk.remove(); finish();
  }
  function finish() {
    if (state === 'done') return; state = 'done'; fast = false;
    sec.querySelectorAll('.cur,.junk').forEach(e => e.remove());
    sec.classList.remove('unbuilt'); h.classList.remove('caret', 'sel'); h.textContent = title; h.style.minHeight = '';
    slabs.forEach(s => { s.style.clipPath = ''; });
    note.textContent = matchMedia('(pointer:coarse)').matches ? 'Your turn. Throw a block sideways.' : 'Your turn. Grab a block and throw it.';
    arm();
  }

  /* ---------- your turn: blocks with weight ---------- */
  const B = slabs.map(el => ({ el, x: 0, y: 0, vx: 0, vy: 0, r: 0, held: false })); let raf = 0, tidying = false;
  function arm() {
    if (matchMedia('(hover:hover)').matches) {
      you = cursor('you', '#5eead4'); you.el.firstChild.style.visibility = 'hidden'; you.el.hidden = true;
      sec.addEventListener('pointermove', e => { const r = sec.getBoundingClientRect(); you.el.hidden = false; you.at(e.clientX - r.left, e.clientY - r.top); });
      sec.addEventListener('pointerleave', () => { you.el.hidden = true; });
    }
    B.forEach(b => {
      let lx, ly, lt;
      b.el.dataset.hold = '';
      b.el.addEventListener('pointerdown', e => { b.held = true; tidying = false; clearTimeout(tidyTimer); lx = e.clientX; ly = e.clientY; lt = e.timeStamp; b.vx = b.vy = 0; b.el.setPointerCapture(e.pointerId); b.el.style.zIndex = 2; loop(); });
      b.el.addEventListener('pointermove', e => {
        if (!b.held) return; const dt = Math.max(4, e.timeStamp - lt), dx = e.clientX - lx, dy = e.clientY - ly;
        b.x += dx; b.y += dy; b.vx = b.vx * .5 + dx / dt * 16 * .5; b.vy = b.vy * .5 + dy / dt * 16 * .5; lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
      });
      const up = () => { if (!b.held) return; b.held = false; b.el.style.zIndex = ''; clearTimeout(tidyTimer); tidyTimer = setTimeout(tidy, 5000); };
      b.el.addEventListener('pointerup', up); b.el.addEventListener('pointercancel', up);
    });
  }
  const home = b => ({ l: yard.offsetLeft + b.el.offsetLeft - (b.el.offsetParent === yard ? 0 : yard.offsetLeft), t: yard.offsetTop + b.el.offsetTop - (b.el.offsetParent === yard ? 0 : yard.offsetTop), w: b.el.offsetWidth, h: b.el.offsetHeight });
  function loop() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick() {
    raf = 0; const W = sec.clientWidth, H = sec.clientHeight; let moving = false;
    for (const b of B) {
      const o = home(b);
      if (!b.held && !tidying) {
        b.x += b.vx; b.y += b.vy; b.vx *= .965; b.vy *= .965;
        if (o.l + b.x < 0) { b.x = -o.l; b.vx = Math.abs(b.vx) * .7; } if (o.l + b.x + o.w > W) { b.x = W - o.w - o.l; b.vx = -Math.abs(b.vx) * .7; }
        if (o.t + b.y < 60) { b.y = 60 - o.t; b.vy = Math.abs(b.vy) * .7; } if (o.t + b.y + o.h > H) { b.y = H - o.h - o.t; b.vy = -Math.abs(b.vy) * .7; }
      }
      b.r += (Math.max(-9, Math.min(9, b.vx * .5)) - b.r) * .15;
      if (b.held || Math.abs(b.vx) + Math.abs(b.vy) > .05 || Math.abs(b.r) > .05) moving = true;
    }
    if (!tidying) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) hit(B[i], B[j]);
    for (const b of B) b.el.style.transform = `translate(${b.x}px,${b.y}px) rotate(${b.r}deg)`;
    if (moving || tidying) loop();
  }
  function hit(a, b) {
    if (a.held && b.held) return; const p = home(a), q = home(b);
    const ox = Math.min(p.l + a.x + p.w, q.l + b.x + q.w) - Math.max(p.l + a.x, q.l + b.x), oy = Math.min(p.t + a.y + p.h, q.t + b.y + q.h) - Math.max(p.t + a.y, q.t + b.y);
    if (ox <= 0 || oy <= 0) return;
    const ax = ox < oy ? 'x' : 'y', v = 'v' + ax, d = ox < oy ? ox : oy;
    const s = (ax === 'x' ? p.l + a.x + p.w / 2 < q.l + b.x + q.w / 2 : p.t + a.y + p.h / 2 < q.t + b.y + q.h / 2) ? 1 : -1;
    // push gently so stacked blocks slide apart instead of popping
    const push = Math.min(d, 14), wa = a.held ? 0 : b.held ? 1 : .5; a[ax] -= s * push * wa; b[ax] += s * push * (1 - wa);
    const va = a[v], vb = b[v]; if ((va - vb) * s > 0) { if (!a.held) a[v] = vb * .8; if (!b.held) b[v] = va * .8; }
  }
  async function tidy() {
    const off = B.filter(b => Math.hypot(b.x, b.y) > 6); if (!off.length || !inView) return;
    tidying = true; loop(); B.forEach(b => { b.vx = b.vy = 0; });
    const c = cursor('physics', '#9a5bff'); c.at(sec.clientWidth + 40, sec.clientHeight * .4);
    for (const b of off) {
      const r = box(b.el); await c.go(r.x + r.w / 2, r.y + r.h / 2, 340); if (!tidying) break;
      const sx = b.x, sy = b.y; await c.go(c.x - sx, c.y - sy, 460, e => { if (tidying) { b.x = sx * (1 - e); b.y = sy * (1 - e); } }); if (!tidying) break;
    }
    await c.go(sec.clientWidth + 60, sec.clientHeight * .3, 420); c.gone(); tidying = false;
  }

  return {
    enter() { inView = true; if (state === 'raw') run(); },
    leave() { inView = false; if (state === 'running') { fast = true; for (const o of sleepers) { clearTimeout(o.t); o.r(); } sleepers.clear(); } }
  };
}
