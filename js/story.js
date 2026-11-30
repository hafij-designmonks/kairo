// 03 -> 04 story: the swirl band (js/swirl-core.js) behind Signals and the Night pin.
// storyP (0..1) is mapped onto the swirl's 5 keyframes the same way the band maps scroll:
//   0     Signals enters          -> kf0
//   .10   Signals                 -> kf1  orange streak
//   .38   "Every body keeps time" -> kf2  grey vortex
//   .725  Night (dark .565-.885)  -> kf3  tube-palette flare (animates in time)
//   1     leaving the pin         -> kf4
// Position is exp-smoothed (rate 3). The night colour sits behind the canvas while dark.
import { createRenderer, KEYS, interp } from './swirl-core.js';

// storyP -> swirl keyframe. kf2 (the centred grey vortex) is reached before "Every body keeps time"
// appears and held while it is on screen, so the spiral spreads from behind the heading.
const MAP = [[0, 0], [.08, 1], [.2, 2], [.5, 2], [.71, 3], [1, 4]];
const SMOOTH = 3;
const NIGHT = '#111111';
const toKey = p => {
  if (p <= 0) return 0; if (p >= 1) return 4;
  let i = 0; while (i < MAP.length - 2 && p >= MAP[i + 1][0]) i++;
  const [p0, k0] = MAP[i], [p1, k1] = MAP[i + 1];
  return k0 + (k1 - k0) * (p - p0) / (p1 - p0);
};
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createStory(canvas, state) {
  let renderer;
  try { renderer = createRenderer(canvas, KEYS[0]); } catch (e) { console.warn('swirl unavailable', e); return () => {}; }
  canvas.style.transition = 'background-color .4s cubic-bezier(0,0,.2,1)';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 0;
  const pb = document.getElementById('storyPb');
  return function update(dt) {
    const p = state.storyP;
    const on = p > 0 && p < 1;
    canvas.style.opacity = on ? ss(0, .02, p) * (1 - ss(.94, 1, p)) : 0;
    canvas.style.backgroundColor = p > .565 && p < .885 ? NIGHT : 'transparent';
    // soften fold lines everywhere (lighter in the night so the beams keep their shape),
    // plus a progressive edge blur layer that follows the canvas
    const blur = 9 - 5 * ss(.46, .56, p);
    canvas.style.filter = `blur(${blur.toFixed(1)}px)`;
    canvas.style.transform = 'scale(1.04)';                // keep the blurred edge off screen
    if (pb) pb.style.opacity = canvas.style.opacity;
    const d = toKey(p), diff = d - cur;
    if (Math.abs(diff) < 1e-4) cur = d; else cur += diff * (1 - Math.exp(-dt * SMOOTH));
    if (!on) return;
    renderer.setParams(interp(cur));
    renderer.tick(reduce ? 0 : dt);
  };
}
