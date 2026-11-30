import { createBackground } from './bg.js';
import { createRibbon } from './ribbon.js';
import { createDay, CHAPTERS } from './day.js';
import { createCursor } from './cursor.js';
import { createStory } from './story.js';
import { createSections } from './sections.js';
import { createStories } from './stories.js';
import { createJoin } from './join.js';
import { createFooter } from './footer.js';
import { createTrust } from './trust.js';

gsap.registerPlugin(ScrollTrigger);

const state = { mouse: { x: innerWidth / 2, y: innerHeight / 2, inside: false }, heroP: 0, dayP: 0, afterDay: 0, storyP: 0, hzEdge: Infinity, time: 0 };

// smooth scroll
const lenis = new Lenis({ lerp: .085, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);

const dayEl = document.getElementById('day');
const pinParts = ['dial', 'chips', 'needle'].map(id => document.getElementById(id));
const heroCopy = document.querySelector('.hero-copy');

const scrollToChapter = i => {
  const top = dayEl.offsetTop, span = dayEl.offsetHeight - innerHeight;
  const p = (i + .14) / ((CHAPTERS.length - 1) * 1.08);      // inverse of day.js seg mapping
  const target = i < 0 ? 0 : i >= CHAPTERS.length ? top + span + 10 : top + span * Math.min(1, p);   // up from chapter 01 goes back to the hero
  lenis.scrollTo(target, { duration: 1.4 });
};

const updBg = createBackground(document.getElementById('bg'), state);
const updRibbon = createRibbon(document.getElementById('gl'), state);
const updDay = createDay(state, scrollToChapter);
const updCursor = createCursor(state);
const updStory = createStory(document.getElementById('story'), state);
const updJoin = createJoin(state);
const updFooter = createFooter();
createTrust();
const updSections = createSections(state);
createStories(state);
const sigEl = document.getElementById('signals'), nightEl = document.getElementById('night');
const navEl = document.querySelector('.nav'), cursorEl = document.getElementById('cursor');
const darkEls = [...document.querySelectorAll('[data-dark]')];

function measure(y) {
  const vh = innerHeight;
  const top = dayEl.offsetTop, span = dayEl.offsetHeight - vh;
  state.scrollV = (state.scrollV || 0) * .85 + (y - (state.scrollY ?? y)) * .15;
  state.scrollY = y;
  state.heroP = Math.min(1, Math.max(0, y / top));
  state.dayP = Math.min(1, Math.max(0, (y - top) / span));
  state.afterDay = Math.max(0, y - (top + span));
  // keep the dial overlay locked to the viewport while the pin slides in
  const pinTop = Math.max(0, top - y);
  pinParts.forEach(el => el.style.translate = `0 ${-pinTop}px`);
  // hero copy leaves with blur
  const o = Math.min(1, state.heroP / .55);
  heroCopy.style.opacity = 1 - o;
  heroCopy.style.filter = `blur(${o * 10}px)`;
  heroCopy.style.transform = `translateY(${-o * 60}px)`;
  // 03 -> 04 story progress: 20% across Signals, 80% across the Night pin
  const sTop = sigEl.offsetTop - vh, sEnd = nightEl.offsetTop;
  const p03 = Math.min(1, Math.max(0, (y - sTop) / (sEnd - sTop)));
  // the night pin runs at its old pace until "Deep sleep, made visible" starts to leave, then the
  // light-swirl tail (night fades -> swirl fades) plays in half the scroll it used to take
  const nSpan = nightEl.offsetHeight - vh, oldSpan = nSpan + .16 * vh, cut = .873 * oldSpan;
  const raw = Math.max(0, y - nightEl.offsetTop);
  const p04 = Math.min(1, (raw <= cut ? raw : cut + (raw - cut) * (oldSpan - cut) / (nSpan - cut)) / oldSpan);
  state.storyP = y < sTop ? 0 : (p04 >= 1 ? 1 : p03 * .2 + p04 * .8);
}

// is the screen dark at a given viewport y?
function darkAt(py) {
  if (state.storyP > .565 && state.storyP < .885) return true;
  if (py > state.hzEdge) return true;
  return darkEls.some(el => { const r = el.getBoundingClientRect(); return py >= r.top && py <= r.bottom; });
}

let last = performance.now() / 1000, heroIntroDone = false;
gsap.ticker.add(time => {
  lenis.raf(time * 1000);
  const now = performance.now() / 1000, dt = Math.min(.05, now - last); last = now;
  state.time += dt;
  measure(lenis.scroll);
  updBg(dt, state.time);
  updRibbon(dt, state.time);
  updDay();
  updCursor(dt);
  updStory(dt, state.time);
  updJoin(dt);
  updFooter(dt);
  updSections();
  navEl.classList.toggle('dark', darkAt(46));
  cursorEl.classList.toggle('dark', darkAt(state.mouse.y));
});

// intro: lines rise, then a gloss band sweeps each one from faint to ink
const heroLines = [...document.querySelectorAll('.hero .h1 .line > span')];
setTimeout(() => heroLines.forEach((l, i) => setTimeout(() => l.classList.add('is-in'), i * 160)), 350);
const tl = gsap.timeline({ delay: .2, onComplete: () => { heroIntroDone = true; } });
tl.from('.hero .h1 .line > span', { yPercent: 110, filter: 'blur(8px)', duration: 1.1, ease: 'expo.out', stagger: .08 })
  .to('.hero .reveal', { opacity: 1, duration: .9, ease: 'power2.out', stagger: .08 }, .25)
  .from('.hero .reveal', { y: 16, filter: 'blur(6px)', duration: 1, ease: 'expo.out', stagger: .08 }, .25)
  .from('#gl', { opacity: 0, duration: 1.6, ease: 'power2.out' }, 0)
  .from('.nav', { opacity: 0, y: -10, duration: 1, ease: 'expo.out' }, .1);

window.__kairo = { state, lenis };
