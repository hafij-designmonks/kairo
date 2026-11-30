// 08 · Join: the night-section swirl, revealed again full-bleed behind the waitlist copy.
// Same renderer, same keyframes and the same reveal as js/story.js: as the Join screen scrolls
// through its pin, the swirl travels kf2 (grey vortex) -> kf3 (night flare) with the same
// exponential smoothing, the same canvas softening and the same progressive edge blur.
// The cursor nudges the flare's centre a little.
import { createRenderer, KEYS, interp } from './swirl-core.js';

const SMOOTH = 3;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createJoin(state) {
  const sec = document.getElementById('join'), canvas = document.getElementById('joinSwirl'), pb = document.getElementById('joinPb');
  let renderer;
  try { renderer = createRenderer(canvas, KEYS[2]); } catch (e) { console.warn('join swirl unavailable', e); return () => {}; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 2;
  const nudge = { x: 0, y: 0 };

  return function update(dt) {
    const vh = innerHeight, r = sec.getBoundingClientRect();
    const live = r.top < vh && r.bottom > 0;
    // 0 when the dusk has just finished (Join top ~5vh from the top), 1 after ~70vh more scroll
    const jp = Math.min(1, Math.max(0, (vh * .05 - r.top) / (vh * .7)));
    const o = live ? ss(0, .18, jp) : 0;
    canvas.style.opacity = o; pb.style.opacity = o;
    if (!live || o <= 0) return;
    const d = 2 + jp, diff = d - cur;                       // kf2 -> kf3, exactly the night's path
    if (Math.abs(diff) < 1e-4) cur = d; else cur += diff * (1 - Math.exp(-dt * SMOOTH));
    const p = interp(cur);
    // cursor nudge on top of the keyframe centre
    const tx = state.mouse.inside ? (state.mouse.x / innerWidth - .5) * .14 : 0, ty = state.mouse.inside ? (state.mouse.y / vh - .5) * .1 : 0;
    nudge.x += (tx - nudge.x) * Math.min(1, dt * 2.5); nudge.y += (ty - nudge.y) * Math.min(1, dt * 2.5);
    p.centerX += nudge.x; p.centerY += nudge.y;
    renderer.setParams(p);
    renderer.tick(reduce ? 0 : dt);
  };
}
