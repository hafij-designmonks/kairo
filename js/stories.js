// 06 · Member stories: the original card carousel and its motion (the active card widens, its
// story panel slides in, neighbours move aside), now on an Apple-style dot timer.
// The section pins; ~50 ms later the timer starts. When the active dot's pill fills, the next
// story comes in. Clicking a dot jumps to that story. Pauses off screen.

// tone: [top, upper-mid, lower-mid, foot, spill] — each card's flare leans toward its photo's colours
const STORIES = [
  { img: 'assets/photos/st-maya-5.jpg', pos: 'center 4%', name: 'Maya Ortiz', role: 'Ultra runner, Boulder',
    hero: { k: 'Resting heart rate', v: '47', u: 'bpm', d: '5 bpm since March', dir: 'down' },
    rows: [['Sleep consistency', '61% → 88%'], ['With Kairo since', 'Mar 2026']],
    tone: ['#CFC3FF', '#F6D9B8', '#FFB27A', '#E98A5A', '250,190,140'],   // backlit hill run, golden hour
    cap: ['I stopped guessing', 'when to push.', 'Now I just', 'read my morning.'] },
  { img: 'assets/photos/st-amira-5.jpg', pos: 'center 25%', name: 'Amira Haddad', role: 'ICU nurse, night shifts',
    hero: { k: 'Deep sleep', v: '+42', u: 'min', d: 'after night shifts', dir: 'up' },
    rows: [['Shift recovery', '2 days → 1 day'], ['With Kairo since', 'Jan 2026']],
    tone: ['#CFC3FF', '#F3D2C4', '#E8A994', '#B98C9E', '235,180,160'],   // dusk lake, peach light, calm
    cap: ['Night shifts', 'used to wreck me.', 'I finally sleep', 'after work.'] },
  { img: 'assets/photos/st-lena-5.jpg', pos: '58% 30%', name: 'Dr. Lena Brandt', role: 'Cardiologist, Berlin',
    hero: { k: 'Patients using Kairo', v: '140', u: 'patients', d: '38 more since spring', dir: 'up' },
    rows: [['Report time saved', '12 min / visit'], ['With Kairo since', 'Nov 2025']],
    tone: ['#CFC3FF', '#E6EFD6', '#A9CB8E', '#6E9E5C', '160,205,150'],   // white coat, park greens
    cap: ['The first app', 'my patients', 'actually read', 'every morning.'] },
  { img: 'assets/photos/st-jonah-5.jpg', pos: '62% 40%', name: 'Jonah Pierce', role: 'New parent, Austin',
    hero: { k: 'HRV back to baseline', v: '9', u: 'weeks', d: 'after the birth', dir: null },
    rows: [['Naps that count', '3 / week'], ['With Kairo since', 'Feb 2026']],
    tone: ['#CFC3FF', '#EEF0F3', '#D9DEE6', '#F1C7C0', '225,215,220'],   // white window light, grey knit, blush
    cap: ['Two hours', 'of sleep a night.', 'Kairo told me', 'which ones mattered.'] },
];
const HOLD = 6.2;                 // seconds per story (the dot pill fills over this)
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function createStories(state) {
  const sec = $('#stories'), stage = $('#stStage'), dotsEl = $('#stDots');
  const n = STORIES.length;

  const cards = STORIES.map((s, i) => {
    const c = document.createElement('article'); c.className = 'st-card';
    const [t1, t2, t3, t4, sp] = s.tone;
    c.style.cssText = `--t1:${t1};--t2:${t2};--t3:${t3};--t4:${t4};--sp:${sp}`;
    const arrow = s.hero.dir === 'down' ? '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>' : '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>';
    c.innerHTML = `<div class="flare" aria-hidden="true"><i class="touch"></i><i class="rib"></i><i class="spill"></i><i class="spec"></i></div>
      <div class="media" style="background-image:url(${s.img});background-position:${s.pos}">${s.video ? `<video class="mv" src="${s.video}" poster="${s.img}" muted loop playsinline autoplay preload="auto" style="object-position:${s.pos}"></video>` : ''}
      <p class="cap"></p>
      <button class="playbtn" aria-label="Play"><svg width="22" height="22" viewBox="0 0 24 24"><polygon points="6 3 20 12 6 21 6 3" fill="#111" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg></button>
      <div class="ctrl"><button aria-label="Pause"><svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></button><div class="prog"><i></i></div><button aria-label="Mute"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg></button></div></div>
      <div class="who"><b>${s.name}</b><span>${s.role}</span></div>
      <div class="panel-d"><p class="nm">${s.name}</p><p class="rl">${s.role}</p>
        <div class="sc-hero"><p class="k">${s.hero.k}</p><p class="v">${s.hero.v}<small>${s.hero.u}</small></p><p class="d">${s.hero.dir ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${arrow}</svg>` : ''}${s.hero.d}</p></div>
        <div class="sc-rows">${s.rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
        <a class="cta" href="#join" data-cursor="Join">Start your own story<i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></i></a></div>`;
    stage.appendChild(c);
    c.addEventListener('click', () => { if (i !== cur) go(i); });
    return c;
  });
  const dots = STORIES.map((s, i) => {
    const b = document.createElement('button'); b.setAttribute('aria-label', `Show ${s.name}`); b.innerHTML = '<b></b>';
    b.addEventListener('click', () => go(i)); dotsEl.appendChild(b); return b;
  });

  let cur = 0, capTimer, capIdx = 0, progTween, timer = null, started = false, visible = false;
  const head = document.querySelector('.st-head');
  const layout = instant => {
    const AW = Math.min(780, innerWidth * .55), AH = 500, SW = 280, SH = 420, G = 22;
    const st = head.offsetTop + head.offsetHeight + 80 + AH / 2;
    stage.style.top = st + 'px';                                                   // header -> card: 80px, same as every section
    Object.assign(dotsEl.style, { top: (st + AH / 2 + 40) + 'px', bottom: 'auto' }); // card -> controls: 40px
    cards.forEach((c, i) => {
      let d = ((i - cur) % n + n) % n; if (d > n / 2) d -= n;
      const active = d === 0;
      const x = active ? 0 : Math.sign(d) * (AW / 2 + G + SW / 2 + (Math.abs(d) - 1) * (SW + G));
      const props = { x, xPercent: -50, yPercent: -50, width: active ? AW : SW, height: active ? AH : SH, zIndex: active ? 3 : 2 - Math.abs(d), opacity: Math.abs(d) > 1.5 ? 0 : 1 };
      instant ? gsap.set(c, props) : gsap.to(c, { ...props, duration: 1, ease: 'expo.inOut' });
      const media = $('.media', c), mw = active ? AW - 316 : SW - 16;
      instant ? gsap.set(media, { width: mw }) : gsap.to(media, { width: mw, duration: 1, ease: 'expo.inOut' });
      gsap.to($('.panel-d', c), { opacity: active ? 1 : 0, x: active ? 0 : 20, duration: active ? .6 : .3, delay: active && !instant ? .55 : 0 });
      gsap.to($('.flare', c), { opacity: active ? 1 : 0, duration: active ? .9 : .3, delay: active && !instant ? .45 : 0 });
      gsap.to([$('.cap', c), $('.ctrl', c)], { opacity: active ? 1 : 0, duration: .4, delay: active && !instant ? .6 : 0 });
      gsap.to($('.who', c), { opacity: active ? 0 : 1, duration: .3 });
      c.dataset.cursor = active ? 'Play' : 'View';
    });
    // simulated captions + in-card progress for the active "video"
    clearInterval(capTimer); capIdx = 0; progTween && progTween.kill();
    const capEl = $('.cap', cards[cur]), caps = STORIES[cur].cap;
    capEl.textContent = caps[0];
    capTimer = setInterval(() => { capIdx = (capIdx + 1) % caps.length; gsap.fromTo(capEl, { opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0px)', duration: .4 }); capEl.textContent = caps[capIdx]; }, 1550);
    gsap.set($$('.prog i', stage), { width: 0 });
    progTween = gsap.to($('.prog i', cards[cur]), { width: '100%', duration: HOLD, ease: 'none' });
    if (!visible) progTween.pause();
  };

  // the dot timer: the active pill fills, then the next story comes in
  const runTimer = () => {
    timer && timer.kill();
    dots.forEach((d, i) => { d.classList.toggle('on', i === cur); gsap.set($('b', d), { width: 0 }); });
    if (!started) return;
    timer = gsap.fromTo($('b', dots[cur]), { width: 0 }, { width: '100%', duration: HOLD, ease: 'none', onComplete: () => go(cur + 1) });
    if (!visible) timer.pause();
  };
  const go = i => { cur = (i + n) % n; layout(false); runTimer(); };
  layout(true); runTimer();

  // drag / keys still move it by hand
  let dragX = null;
  stage.addEventListener('pointerdown', e => { dragX = e.clientX; });
  addEventListener('pointerup', e => { if (dragX !== null) { const d = e.clientX - dragX; if (Math.abs(d) > 60) go(cur + (d < 0 ? 1 : -1)); dragX = null; } });
  addEventListener('keydown', e => { if (!visible) return; if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); });
  stage.addEventListener('pointermove', e => {
    const pb = $('.playbtn', cards[cur]), m = $('.media', cards[cur]).getBoundingClientRect();
    const over = e.clientX > m.left && e.clientX < m.right && e.clientY > m.top && e.clientY < m.bottom;
    gsap.to(pb, { opacity: over ? 1 : 0, scale: over ? 1 : .8, duration: .4, ease: 'expo.out' });
  });
  addEventListener('resize', () => layout(true));

  // start ~50 ms after the section pins; pause whenever it is off screen
  gsap.ticker.add(() => {
    const r = sec.getBoundingClientRect();
    visible = r.top < innerHeight && r.bottom > 0;
    if (!started && r.top <= 1 && r.bottom > innerHeight * .5) { started = true; gsap.delayedCall(.05, runTimer); }
    [timer, progTween].forEach(t => { if (!t) return; if (visible && t.paused()) t.resume(); else if (!visible && !t.paused()) t.pause(); });
  });
}
