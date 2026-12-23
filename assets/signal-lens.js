/* scryx / signal lens — cross-device refractive field */
(() => {
  'use strict';

  const shell = document.querySelector('[data-signal-lens]');
  if (!shell) return;

  const canvas = shell.querySelector('canvas');
  const ctx = canvas?.getContext('2d', { alpha: true });
  if (!canvas || !ctx) return;

  const modeEl = shell.querySelector('[data-lens-mode]');
  const velocityEl = shell.querySelector('[data-lens-velocity]');
  const nodesEl = shell.querySelector('[data-lens-nodes]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  document.documentElement.classList.add('signal-reveal-ready');
  const state = {
    x: .62, y: .48, tx: .62, ty: .48, vx: 0, vy: 0,
    down: false, inside: false, burst: 0, lastX: 0, lastY: 0,
    lastT: performance.now(), holdTimer: 0, mode: reduced ? 'static' : coarse ? 'touch / inertia' : 'pointer / refraction'
  };
  let width = 1, height = 1, dpr = 1, raf = 0, running = !document.hidden;

  const nodes = Array.from({ length: coarse ? 18 : 26 }, (_, i) => ({
    x: ((i * 47) % 97) / 97,
    y: ((i * 71 + 13) % 101) / 101,
    phase: i * 1.73,
    size: .7 + (i % 5) * .28
  }));
  if (nodesEl) nodesEl.textContent = String(nodes.length).padStart(2, '0');
  if (modeEl) modeEl.textContent = state.mode;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(performance.now());
  }

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)))
    };
  }

  function setTarget(event, immediate = false) {
    const point = localPoint(event);
    const now = performance.now();
    const dt = Math.max(8, now - state.lastT);
    state.vx = (point.x - state.lastX) / dt * 1000;
    state.vy = (point.y - state.lastY) / dt * 1000;
    state.tx = point.x;
    state.ty = point.y;
    state.lastX = point.x;
    state.lastY = point.y;
    state.lastT = now;
    if (immediate || reduced) { state.x = point.x; state.y = point.y; }
  }

  function triggerBurst(strength = 1) {
    state.burst = Math.max(state.burst, strength);
    shell.classList.remove('is-bursting');
    void shell.offsetWidth;
    shell.classList.add('is-bursting');
    setTimeout(() => shell.classList.remove('is-bursting'), 520);
  }

  canvas.addEventListener('pointerenter', event => {
    state.inside = true;
    setTarget(event, true);
  }, { passive: true });
  canvas.addEventListener('pointermove', event => {
    if (coarse && !state.down) return;
    setTarget(event);
  }, { passive: true });
  canvas.addEventListener('pointerleave', () => { state.inside = false; }, { passive: true });
  canvas.addEventListener('pointerdown', event => {
    state.down = true;
    setTarget(event, true);
    canvas.setPointerCapture?.(event.pointerId);
    clearTimeout(state.holdTimer);
    state.holdTimer = setTimeout(() => triggerBurst(1.35), 420);
  }, { passive: true });
  canvas.addEventListener('pointerup', event => {
    state.down = false;
    clearTimeout(state.holdTimer);
    if (performance.now() - state.lastT < 220) triggerBurst(.85);
    canvas.releasePointerCapture?.(event.pointerId);
  }, { passive: true });
  canvas.addEventListener('pointercancel', () => {
    state.down = false;
    clearTimeout(state.holdTimer);
  }, { passive: true });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      triggerBurst(1.15);
    }
  });

  function traceField(time) {
    const t = time * .00035;
    ctx.save();
    ctx.strokeStyle = 'rgba(207, 186, 255, .09)';
    ctx.lineWidth = 1;
    for (let row = -1; row < 7; row++) {
      ctx.beginPath();
      for (let x = -20; x <= width + 20; x += 16) {
        const y = height * (row / 5) + Math.sin(x * .012 + t * 3 + row) * 18;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    const px = state.x * width;
    const py = state.y * height;
    const speed = Math.min(1.8, Math.hypot(state.vx, state.vy));
    const radius = Math.min(width, height) * (.18 + state.burst * .045 + speed * .012);

    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, 'rgba(10, 8, 17, .92)');
    background.addColorStop(.52, 'rgba(21, 12, 35, .72)');
    background.addColorStop(1, 'rgba(3, 5, 9, .92)');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    traceField(time);

    for (const node of nodes) {
      const nx = node.x * width + Math.sin(time * .00032 + node.phase) * 8;
      const ny = node.y * height + Math.cos(time * .00027 + node.phase) * 7;
      const distance = Math.hypot(nx - px, ny - py);
      const hot = Math.max(0, 1 - distance / (radius * 1.7));
      ctx.fillStyle = `rgba(${hot > .25 ? '127,243,255' : '199,169,255'},${.16 + hot * .72})`;
      ctx.beginPath();
      ctx.arc(nx, ny, node.size + hot * 2.8, 0, Math.PI * 2);
      ctx.fill();
      if (hot > .08) {
        ctx.strokeStyle = `rgba(127,243,255,${hot * .16})`;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate((px - width * .5) * -.065, (py - height * .5) * -.065);
    ctx.globalCompositeOperation = 'screen';
    const lens = ctx.createRadialGradient(px, py, 0, px, py, radius);
    lens.addColorStop(0, `rgba(244,241,234,${.16 + state.burst * .12})`);
    lens.addColorStop(.34, 'rgba(127,243,255,.14)');
    lens.addColorStop(.72, 'rgba(185,101,255,.12)');
    lens.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lens;
    ctx.fillRect(-40, -40, width + 80, height + 80);
    traceField(time + 1500);
    ctx.restore();

    ctx.strokeStyle = `rgba(220,207,255,${.46 + state.burst * .3})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127,243,255,.28)';
    ctx.beginPath();
    ctx.arc(px, py, radius * .82, -.65, 1.3);
    ctx.stroke();

    state.burst *= .92;
    if (velocityEl) velocityEl.textContent = `${Math.round(speed * 100).toString().padStart(3, '0')} u/s`;
  }

  function frame(time) {
    if (!running) return;
    if (!reduced) {
      const spring = state.down && coarse ? .23 : coarse ? .085 : .16;
      state.vx += (state.tx - state.x) * spring;
      state.vy += (state.ty - state.y) * spring;
      state.vx *= coarse ? .88 : .7;
      state.vy *= coarse ? .88 : .7;
      state.x = Math.max(.02, Math.min(.98, state.x + state.vx * .016));
      state.y = Math.max(.05, Math.min(.95, state.y + state.vy * .016));
    }
    draw(time);
    raf = requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    cancelAnimationFrame(raf);
    if (running && !reduced) raf = requestAnimationFrame(frame);
  });
  addEventListener('resize', resize, { passive: true });
  resize();
  if (!reduced) raf = requestAnimationFrame(frame);

  const reveals = document.querySelectorAll('[data-signal-reveal]');
  if (reduced || !('IntersectionObserver' in window)) {
    reveals.forEach(el => el.classList.add('signal-revealed'));
  } else {
    const reveal = el => el.classList.add('signal-revealed');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal(entry.target);
        observer.unobserve(entry.target);
      }
    }, { threshold: .08, rootMargin: '0px 0px -5% 0px' });
    reveals.forEach(el => observer.observe(el));
    const revealVisible = () => reveals.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < innerHeight * .95 && rect.bottom > 0) {
        reveal(el);
        observer.unobserve(el);
      }
    });
    // Geometry fallback covers restored/programmatic scroll positions while the
    // IntersectionObserver remains the primary one-shot reveal mechanism.
    requestAnimationFrame(revealVisible);
    addEventListener('scroll', revealVisible, { passive: true });
  }
})();
