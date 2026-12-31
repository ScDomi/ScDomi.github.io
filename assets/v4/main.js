import { start, morph, setWord, still, view } from './glyphs.js';
import { initBuild } from './build.js';
import { initRace } from './race.js';
import { initLetters } from './letters.js';
import { initEnergy } from './energy.js';
import { initAnts } from './ants.js';

const $ = id => document.getElementById(id), root = document.documentElement;

/* ---------- hero: break the rules ---------- */
const STEPS = [
  { mode: 'figure', h: "I'm Domi.\nI take systems apart.", p: 'AI, maths and code, until you can see what is inside. Touch me.', go: 'Break a rule' },
  { mode: 'brain', h: "You can't look inside someone's head.", p: 'You can. Turn it.', d: ['- head.opacity = 1', '+ head.opacity = 0'], go: 'Break the next rule' },
  { mode: 'up', h: 'Down is down.', p: 'Only until someone flips the sign.', d: ['- gravity =  9.81', '+ gravity = -9.81'], go: 'Break the next rule' },
  { mode: 'chaos', h: 'Small cause, small effect.', p: 'Not here. A tiny difference at the start leads somewhere completely different. This is chaos, computed live.', d: ['- effect = cause * 1', '+ effect = lorenz(cause)'], go: 'Break the next rule' },
  { mode: 'word', h: 'This page is mine.', p: 'Now it is yours. Type your name.', d: ['- owner = "domi"', '+ owner = you'], go: 'Done' },
  { mode: 'word', h: 'rules are defaults, not truth.', p: 'You just changed four of them.', go: 'Start over' }
];
let step = 0;
function heroShape() { setWord(step === 4 ? $('name').value.trim() || 'domi' : 'scryx'); morph(STEPS[step].mode, $('hero')); }
function show(n) {
  step = n;
  const s = STEPS[n], span = document.createElement('span');
  if (s.d) span.className = 'old';
  span.textContent = s.h; $('h').replaceChildren(span); $('sub').textContent = s.p;
  $('diff').replaceChildren(...(s.d || []).map((t, i) => { const d = document.createElement('div'); d.className = i ? 'p' : 'm'; d.textContent = t; return d; }));
  $('hero').classList.remove('cut');
  if (s.d) { span.getBoundingClientRect(); requestAnimationFrame(() => $('hero').classList.add('cut')); }
  $('go').textContent = s.go; $('alt').hidden = !!s.d; $('name').hidden = n !== 4;
  heroShape();
  if (n === 4 && view.desk) $('name').focus({ preventScroll: true });
}
$('go').onclick = () => show((step + 1) % STEPS.length);
$('name').oninput = () => { setWord($('name').value.trim() || 'domi'); morph('word', $('hero'), true); };
$('name').onkeydown = e => { if (e.key === 'Enter') $('go').click(); };

/* ---------- chapters: whichever section holds the middle of the screen owns the glyphs ---------- */
const build = initBuild(), race = initRace(), letters = initLetters(), energy = initEnergy(), ants = initAnts();
const chapters = {
  hero: { enter: heroShape },
  build: { enter() { morph('raster', $('build')); build.enter(); }, leave: build.leave },
  race, letters, energy, ants,
  end: { enter() { setWord('scryx'); morph('word', $('end')); } }
};
const list = Object.keys(chapters).map(id => [id, $(id)]);
let current = '', open = false;
function track() {
  if (!open) return;
  const y = innerHeight / 2, hit = list.find(([, el]) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
  if (!hit || hit[0] === current) return;
  chapters[current]?.leave?.(); current = hit[0]; chapters[current].enter();
}
addEventListener('scroll', track, { passive: true }); addEventListener('resize', track);

start().then(ok => {
  const reveal = () => root.classList.remove('boot');
  if (!ok || still || scrollY > innerHeight / 2) { open = true; track(); reveal(); return; }
  current = 'hero'; morph('wall', $('hero'));
  setTimeout(() => { open = true; if (scrollY < innerHeight / 2) heroShape(); else { current = ''; track(); } }, 900);
  setTimeout(reveal, 1600);
});
