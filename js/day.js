// 02 · A day, decoded. The chrome ring is a 24-hour dial (15° per hour). Scrolling moves the
// day forward: the dial turns so the current time sits at the needle, chapters swap, and the
// day timeline fills with the chrome gradient.
import { dialGeometry } from './ribbon.js';

export const CHAPTERS = [
  { t: 6 + 40 / 60, time: '06:40', name: 'Wake', title: 'Readiness 82.<br>Go hard today.', body: 'HRV is up 9 ms and you slept 7h 42m. Your body can take a tempo run this morning.', v: '82', k: 'Readiness' },
  { t: 9.25, time: '09:15', name: 'Focus', title: 'Your stress is quiet.<br>Book the deep work.', body: 'Your heart rate is low and steady. The next three hours are your sharpest of the day.', v: '3h', k: 'Peak focus window' },
  { t: 12.5, time: '12:30', name: 'Fuel', title: 'Lunch, measured<br>in calm, not calories.', body: 'Kairo watches your glucose curve and shows which meals keep you steady all afternoon.', v: '94%', k: 'Glucose steadiness' },
  { t: 17 + 50 / 60, time: '17:50', name: 'Move', title: 'Your legs have one<br>more interval in them.', body: 'Training load is in the green and recovery is ahead of schedule. Push the last set.', v: '+12%', k: 'Recovery vs last week' },
  { t: 21.5, time: '21:30', name: 'Wind down', title: 'Screens off.<br>Your heart is slowing.', body: 'Your resting heart rate is falling earlier tonight. Lights low, phone away, Kairo has the rest.', v: '58 bpm', k: 'Heart rate' },
  { t: 23 + 10 / 60, time: '23:10', name: 'Sleep', title: 'The real work<br>starts at night.', body: 'Deep sleep is where you recover. Kairo shows you how to get more of it, night after night.', v: '1h 48m', k: 'Deep sleep target' },
];
const NS = 'http://www.w3.org/2000/svg';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createDay(state, scrollToChapter) {
  const dial = document.getElementById('dial');
  const chipsEl = document.getElementById('chips');
  const needle = document.getElementById('needle'), needlePath = document.getElementById('needlePath'), needleDot = document.getElementById('needleDot');
  const chapter = document.getElementById('chapter');
  const fill = document.getElementById('tlFill');
  const beadsEl = document.getElementById('tlBeads');
  const q = s => chapter.querySelector(s);

  // timeline beads
  CHAPTERS.forEach(c => { const i = document.createElement('i'); i.style.left = ((c.t - 6) / 18 * 100) + '%'; beadsEl.appendChild(i); });
  const beads = [...beadsEl.children];

  // chips on the rim
  const chips = CHAPTERS.map((c, i) => { const el = document.createElement('span'); el.className = 'chip' + (i === 5 ? ' night' : ''); el.textContent = c.time; chipsEl.appendChild(el); return el; });

  // dial ticks + hour labels (rotating group)
  let rot, geo;
  const build = () => {
    geo = dialGeometry();
    dial.innerHTML = '';
    dial.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
    rot = document.createElementNS(NS, 'g'); dial.appendChild(rot);
    const { R, cx, cy } = geo, r1 = R - 26;
    for (let m = 0; m < 24 * 4; m++) {              // quarter-hour ticks
      const a = m * 3.75 * Math.PI / 180, major = m % 4 === 0;
      const l = major ? 14 : 7;
      const ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', cx + r1 * Math.cos(a)); ln.setAttribute('y1', cy + r1 * Math.sin(a));
      ln.setAttribute('x2', cx + (r1 - l) * Math.cos(a)); ln.setAttribute('y2', cy + (r1 - l) * Math.sin(a));
      ln.setAttribute('stroke', '#0D0D0D'); ln.setAttribute('stroke-opacity', major ? .5 : .2); ln.setAttribute('stroke-width', major ? 1.2 : 1);
      rot.appendChild(ln);
      if (major && (m / 4) % 3 === 0) {
        const h = m / 4, tx = document.createElementNS(NS, 'text');
        const rr = r1 - 34;
        tx.setAttribute('x', cx + rr * Math.cos(a)); tx.setAttribute('y', cy + rr * Math.sin(a));
        tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('dominant-baseline', 'middle');
        tx.setAttribute('transform', `rotate(${a * 180 / Math.PI + 90} ${cx + rr * Math.cos(a)} ${cy + rr * Math.sin(a)})`);
        tx.textContent = String(h).padStart(2, '0') + ':00';
        rot.appendChild(tx);
      }
    }
    const inner = document.createElementNS(NS, 'circle');
    inner.setAttribute('cx', cx); inner.setAttribute('cy', cy); inner.setAttribute('r', R - 80);
    inner.setAttribute('fill', 'none'); inner.setAttribute('stroke', '#0D0D0D'); inner.setAttribute('stroke-opacity', .08); inner.setAttribute('stroke-dasharray', '2 6');
    dial.appendChild(inner);
  };
  build(); addEventListener('resize', build);

  const flex = { b: 0, v: 0, t: 0 };
  let railTime = null, railT = 0;

  // timeline card labels: the "Next" column gets one fixed width (the widest label) so the rail
  // never resizes between chapters, and the labels roll through a soft blur instead of hard-cutting
  const tlTime = document.querySelector('.tl-time'), tlName = document.querySelector('.tl-name');
  const tlNextV = document.querySelector('.tl-next-v'), tlNext = document.querySelector('.tl-next');
  const nextLabel = i => { const n = CHAPTERS[i + 1]; return n ? `${n.time} · ${n.name}` : 'Night · Signals'; };
  const fixNextWidth = () => {
    const keep = tlNextV.textContent; let w = 0;
    tlNext.style.minWidth = '';
    CHAPTERS.forEach((_, i) => { tlNextV.textContent = nextLabel(i); w = Math.max(w, tlNextV.getBoundingClientRect().width); });
    tlNextV.textContent = keep; tlNext.style.minWidth = Math.ceil(w) + 'px';
  };
  fixNextWidth(); document.fonts && document.fonts.ready.then(fixNextWidth);
  const cardEls = [tlTime, tlName, tlNextV];

  // chapter swap
  let active = 0, swapping = null;
  const setChapter = i => {
    if (i === active) return;
    const dir = i > active ? 1 : -1; active = i;
    const c = CHAPTERS[i];
    swapping && swapping.kill();
    swapping = gsap.timeline()
      .to(chapter.children, { opacity: 0, y: -14 * dir, filter: 'blur(8px)', duration: .32, ease: 'power2.in', stagger: .03 }, 0)
      .to(cardEls, { opacity: 0, y: -8 * dir, filter: 'blur(6px)', duration: .26, ease: 'power2.in', stagger: .03 }, 0)
      .add(() => {
        q('.ch-no').textContent = 'Chapter 0' + (i + 1); q('.ch-name').textContent = c.name;
        q('.ch-title').innerHTML = c.title; q('.ch-body').textContent = c.body;
        q('.ch-stat-v').textContent = c.v; q('.ch-stat-k').textContent = c.k;
        tlTime.textContent = c.time; tlName.textContent = c.name; tlNextV.textContent = nextLabel(i);
      }, .38)
      .fromTo(chapter.children, { opacity: 0, y: 18 * dir, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .8, ease: 'expo.out', stagger: .05 }, .38)
      .fromTo(cardEls, { opacity: 0, y: 10 * dir, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .7, ease: 'expo.out', stagger: .05 }, .38);
  };
  document.getElementById('tlNext').addEventListener('click', () => scrollToChapter(Math.min(active + 1, CHAPTERS.length)));
  document.getElementById('tlPrev').addEventListener('click', () => scrollToChapter(active - 1));

  return function update() {
    const p = state.dayP;                               // 0..1 across the pin
    const seg = p * (CHAPTERS.length - 1) * 1.08 - .04; // hold a little at both ends
    const k = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(seg)));
    const f = smooth(.3, .7, seg - k);
    const next = CHAPTERS[Math.min(k + 1, CHAPTERS.length - 1)];
    const time = seg < 0 ? CHAPTERS[0].t : CHAPTERS[k].t + (next.t - CHAPTERS[k].t) * f;
    setChapter(Math.max(0, Math.min(CHAPTERS.length - 1, Math.round(k + f))));

    const { R, cx, cy } = geo;
    rot.setAttribute('transform', `rotate(${-time * 15} ${cx} ${cy})`);
    chips.forEach((el, i) => {
      const a = (CHAPTERS[i].t - time) * 15 * Math.PI / 180;
      const rr = R + 30;
      const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a);
      const vis = Math.max(0, Math.min(1, (1.75 - Math.abs(a)) / .12));   // full opacity while on the rim
      el.style.transform = `translate(${x}px, ${y}px) translateY(-50%) rotate(${a * 180 / Math.PI}deg)`;
      el.style.opacity = vis;
    });
    // rail runs 06:00 -> 24:00; the fill eases toward the scroll time so it glides, never ticks
    const tnow = performance.now(), dt = Math.min(.05, (tnow - (railT || tnow)) / 1000); railT = tnow;
    railTime = railTime == null ? time : railTime + (time - railTime) * (1 - Math.exp(-dt * 9));
    fill.style.width = (Math.max(0, railTime - 6) / 18 * 100).toFixed(3) + '%';
    beads.forEach((b, i) => {
      b.classList.toggle('on', CHAPTERS[i].t <= railTime + .02);
      b.classList.toggle('at', Math.abs(CHAPTERS[i].t - railTime) < 1.1);   // the knob covers this bead
    });

    // section entrance: dial + UI come in as the hero hands off
    const inP = smooth(.55, 1, state.heroP);
    dial.style.opacity = chipsEl.style.opacity = inP;
    // connector: a straight line to the tube's live bump that flexes like a Kononenko ray,
    // bowing with scroll speed on a spring and settling back to straight when scrolling stops
    const nd = state.needle || { x: cx + R, y: cy, r: 18 };
    const tx = nd.x - nd.r * .2, ty = nd.y;
    const now = performance.now(), fdt = Math.min(.05, (now - (flex.t || now)) / 1000); flex.t = now;
    const target = Math.max(-90, Math.min(90, (state.scrollV || 0) * 2.2));
    flex.v += ((target - flex.b) * 90 - flex.v * 11) * fdt; flex.b += flex.v * fdt;
    const mx = tx * .58, my = (cy + ty) / 2 + flex.b;
    const d = `M0 ${cy} Q ${mx} ${my} ${tx} ${ty}`;
    needlePath.setAttribute('d', d);
    const len = needlePath.getTotalLength();
    needlePath.style.strokeDasharray = len; needlePath.style.strokeDashoffset = len * (1 - inP);
    needleDot.setAttribute('cx', tx); needleDot.setAttribute('cy', ty);
    needleDot.style.opacity = inP;
  };
}
