import { shapes, morph, still, view } from './glyphs.js';

const $ = id => document.getElementById(id);
const COLORS = [[.42, .27, .78, .13, '#1a0f33'], [.6, .36, 1, .95, '#9a5bff'], [.94, .92, 1, .95, '#f0eaff'], [.37, .92, .83, .9, '#5eead4'], [.72, .62, .95, .6, '#b89ef2'], [1, .36, .48, .9, '#ff5c7a']];
const INK = [...' #@%&$'].map(c => c.charCodeAt(0) - 32); // what each colour writes over the code
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export function initAnts() {
  const sec = $('ants'), soil = $('soil'), cv = $('ant-marks'), ctx = cv.getContext('2d');
  let rule = [...'LLRR'], cols = 0, rows = 0, cell = 8, grid = null, ants = [], steps = 0, active = false, fast = false, owed = 0, k = 0;

  function drop(x, y, d = 0) { if (ants.length >= 20) ants.shift(); ants.push({ x: (x + cols) % cols, y: (y + rows) % rows, d }); }
  function reset(many = 1) {
    grid = new Uint8Array(cols * rows); ants = []; steps = 0; owed = 0;
    if (many === 1) drop(cols >> 1, rows >> 1); else for (let i = 0; i < many; i++) drop(Math.random() * cols | 0, Math.random() * rows | 0, i % 4);
    jump(); hud();
  }
  function jump() { if (still) for (let i = 0; i < 9000; i++) step(); } // without motion, show the result instead of the walk
  function size() {
    const W = soil.clientWidth, H = soil.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    cell = Math.sqrt(W * H / view.N) * 1.003; cols = Math.floor(W / cell); rows = Math.floor(H / cell);
    while (cols * rows > view.N) rows--;
    cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function step() {
    for (const a of ants) { // read, turn, repaint, move
      const i = a.y * cols + a.x, c = grid[i];
      a.d = (a.d + (rule[c] === 'R' ? 1 : 3)) % 4; grid[i] = (c + 1) % rule.length;
      a.x = (a.x + DX[a.d] + cols) % cols; a.y = (a.y + DY[a.d] + rows) % rows;
    }
    steps++;
  }
  shapes.soil = {
    at: () => [soil.offsetLeft + soil.clientWidth / 2, soil.offsetTop + soil.clientHeight / 2],
    lay(set, { N, desk }) {
      const n = cols * rows;
      for (let i = 0; i < N; i++) {
        const j = i % n, c = COLORS[grid[j]];
        set(i, (j % cols + .5 - cols / 2) * cell, ((j / cols | 0) + .5 - rows / 2) * cell, 0, c[0], c[1], c[2], i < n ? c[3] : 0);
      }
      return cell * (desk ? 1.7 : 1.9);
    },
    live(col, dt, ch, base) {
      if (!still) { owed = Math.min(900, owed + dt * (fast ? 300 : 36)); while (owed >= 1) { owed--; step(); } }
      for (let i = 0, n = cols * rows; i < n; i++) { const c = COLORS[grid[i]], j = i * 4; col[j] = c[0]; col[j + 1] = c[1]; col[j + 2] = c[2]; col[j + 3] = c[3]; ch[i] = grid[i] ? INK[grid[i]] : base[i]; }
      marks(); if (k++ % 8 === 0) hud();
    }
  };
  function marks() {
    const W = soil.clientWidth, H = soil.clientHeight, s = Math.max(4, cell * .7), ox = (W - cols * cell) / 2, oy = (H - rows * cell) / 2; ctx.clearRect(0, 0, W, H);
    for (const a of ants) {
      const x = ox + (a.x + .5) * cell, y = oy + (a.y + .5) * cell; ctx.fillStyle = '#5eead4'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + DX[a.d] * s * 1.5, y + DY[a.d] * s * 1.5); ctx.lineTo(x - DX[a.d] * s + DY[a.d] * s, y - DY[a.d] * s - DX[a.d] * s); ctx.lineTo(x - DX[a.d] * s - DY[a.d] * s, y - DY[a.d] * s + DX[a.d] * s); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
  }
  function hud() { $('a-steps').textContent = steps.toLocaleString('en-US'); $('a-count').textContent = ants.length; }

  /* ---------- the rule is the interface ---------- */
  function draw() {
    const word = t => t === 'L' ? 'left' : 'right', b = (text, label, on, cls = '') => { const e = document.createElement('button'); e.type = 'button'; e.textContent = text; e.setAttribute('aria-label', label); e.className = cls; e.onclick = on; return e; };
    const tiles = rule.map((t, i) => { const e = b(t, `Colour ${i + 1}: turn ${word(t)}`, () => change(rule.map((r, j) => j === i ? r === 'L' ? 'R' : 'L' : r), i), i ? '' : 'dark'); e.style.setProperty('--c', COLORS[i][4]); return e; });
    const less = b('−', 'One colour less', () => change(rule.slice(0, -1)), 'step'), more = b('+', 'One colour more', () => change([...rule, Math.random() < .5 ? 'L' : 'R']), 'step');
    less.disabled = rule.length <= 2; more.disabled = rule.length >= COLORS.length; $('rules').replaceChildren(...tiles, less, more);
    $('ant-code').textContent = `rule = "${rule.join('')}"\n\nturn(rule[cell])\ncell = (cell + 1) % ${rule.length}\nforward()`;
  }
  function change(r, focus) { rule = r; draw(); if (focus != null) $('rules').children[focus].focus({ preventScroll: true }); if (grid) reset(); }
  $('a-reset').onclick = () => reset();
  $('a-fast').onclick = () => { fast = !fast; $('a-fast').setAttribute('aria-pressed', fast); };
  $('a-random').onclick = () => {
    const now = rule.join(''); let r;
    do { r = Array.from({ length: 2 + Math.random() * 5 | 0 }, () => Math.random() < .5 ? 'L' : 'R'); } while (!r.includes('L') || !r.includes('R') || r.join('') === now);
    rule = r; draw(); reset(Math.random() < .3 ? 8 : 1);
  };
  cv.addEventListener('click', e => { if (!grid) return; const r = cv.getBoundingClientRect(); drop(Math.floor((e.clientX - r.left) / cell), Math.floor((e.clientY - r.top) / cell), Math.random() * 4 | 0); jump(); hud(); });
  let ow = 0; addEventListener('resize', () => { if (grid && soil.clientWidth !== ow) { ow = soil.clientWidth; size(); reset(); if (active) morph('soil', sec, true); } });
  draw();
  return {
    enter() { active = true; if (!grid) { ow = soil.clientWidth; size(); reset(); } morph('soil', sec); },
    leave() { active = false; }
  };
}
