// forma · before / after compare (VID-05 «Se nota?»). Left of the divider: «antes», right: «después» (only the folds
// differ: the «después» photo is «antes» with the two nasolabial folds redrawn, everything else pixel-identical).
// The divider follows the pointer across the page width while the block is on screen (umbral-sun's compare), drags with
// a finger, moves with the arrow keys; on first sight it sweeps once from the right edge to the middle, so the change is
// seen without touching anything. Eased like umbral-sun (time constant 160 ms); reduced motion: no easing, no sweep.
//   import {mountCompare} from './compare.js'; mountCompare(document.querySelector('.fc'));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function mountCompare(el, {start = 33, sweepFrom = 92} = {}) {   // 33 %: the left fold «antes», the right one «después»
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let p = reduced ? start : sweepFrom, to = p, view = false, swept = false, dragging = false, last = 0, raf = 0;
  const paint = () => { el.style.setProperty('--p', `${p.toFixed(2)}%`); el.setAttribute('aria-valuenow', String(Math.round(p))); };
  const tick = (now) => {
    const dt = last ? now - last : 16; last = now;
    p = reduced ? to : p + (to - p) * (1 - Math.exp(-dt / 160));
    if (Math.abs(p - to) < 0.05) p = to;
    paint();
    raf = p !== to ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const go = (v) => { to = clamp(v, 0, 100); if (!raf) raf = requestAnimationFrame(tick); };
  // the page width maps to 4 %…96 % of the photo: the divider never hides one side completely
  const fromPage = (x) => 4 + 92 * clamp(x / innerWidth);
  const fromSelf = (x) => { const r = el.getBoundingClientRect(); return 100 * clamp((x - r.left) / r.width); };
  addEventListener('pointermove', (e) => { if (view && !dragging && e.pointerType === 'mouse') go(fromPage(e.clientX)); }, {passive: true});
  el.addEventListener('pointerdown', (e) => { dragging = true; el.setPointerCapture(e.pointerId); go(fromSelf(e.clientX)); });
  el.addEventListener('pointermove', (e) => { if (dragging) go(fromSelf(e.clientX)); });
  const up = () => { dragging = false; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', (e) => {
    const k = {ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100}[e.key];
    if (k === undefined) return;
    e.preventDefault(); go(to + k);
  });
  new IntersectionObserver(([e]) => {
    view = e.isIntersecting;
    el.classList.toggle('is-live', view);
    if (view && !swept && !reduced) { swept = true; setTimeout(() => go(start), 350); }
  }, {threshold: 0.4}).observe(el);
  paint();
}
