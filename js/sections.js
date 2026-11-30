// Sections 03–08 + footer behaviour.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const win = (p, a, b, f = .05) => clamp((p - a) / f) * (1 - clamp((p - (b - f)) / f));
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createSections(state) {
  /* ---------- generic split-heading reveals ---------- */
  $$('.split').forEach(h => gsap.from($$('.line > span', h), { yPercent: 110, filter: 'blur(8px)', duration: 1.1, ease: 'expo.out', stagger: .08,
    scrollTrigger: { trigger: h, start: 'top 82%' } }));
  $$('.blurin').forEach(h => gsap.fromTo(h, { filter: 'blur(14px)', opacity: 0, y: 20 }, { filter: 'blur(0px)', opacity: 1, y: 0, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: h, start: 'top 85%' } }));

  /* ---------- 03 signals ---------- */
  gsap.from('.bcard', { opacity: 0, y: 60, filter: 'blur(10px)', duration: 1.4, ease: 'expo.out', stagger: .08, clearProps: 'filter',
    scrollTrigger: { trigger: '.sbento', start: 'top 85%', onEnter: () => $('.sbento').classList.add('in') } });
  const tilts = $$('.tilt');

  /* ---------- 04 night blocks ---------- */
  const nb = [$('.nb1'), $('.nb2'), $('.nb3')];

  /* ---------- 05 core cards fly out of the orb ---------- */
  const orb = $('.orb-img'), glow = $('.orb-glow'), orbWrap = $('.orb-wrap');
  ScrollTrigger.create({ trigger: '.core', start: 'top 70%', once: true, onEnter: () => {
    $$('.ccard').forEach((c, i) => {
      const r = c.getBoundingClientRect(), o = $('.orb-wrap').getBoundingClientRect();
      gsap.from(c, { x: o.left + o.width / 2 - (r.left + r.width / 2), y: o.top + o.height / 2 - (r.top + r.height / 2), scale: .3, opacity: 0, duration: 1.4, ease: 'expo.out', delay: .1 + i * .06 });
    });
    gsap.from('.core .tag, .core-bar span', { opacity: 0, y: 10, duration: .8, stagger: .06, delay: .5 });
  } });
  gsap.set('.ccard', { opacity: 1 });

  /* ---------- 05 chat loop ---------- */
  const feed = $('#chatFeed'), typing = $('#chatTyping');
  const ICON = '<svg width="20" height="20" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M5 16h7l2.6-6 3.4 12 2.4-6H27" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SCRIPTS = [
    [{ u: 'Is my lunch spiking me?' }, { img: 'assets/photos/meal.jpg' }, { a: 'A gentle rise, back to baseline in 70 minutes. This one keeps you steady.' },
     { n: ['13:40', 'Glucose · steady', 'Peak 118 mg/dL, back to baseline in 70 min.'] }],
    [{ u: 'Why am I so tired today?' }, { a: 'Your deep sleep dropped 38% last night. Did you have coffee after 4 pm?' }, { u: 'Yes, around 5.' },
     { a: 'That explains it. Lights low at 21:30 tonight, and an easy 30 minutes tomorrow.' }],
    [{ u: 'Can I run hard this morning?' }, { a: 'Yes. Readiness is 82 and your HRV is up 9 ms. Your legs are fresh.' }, { n: ['06:45', 'Today · tempo run', '6 × 4 min at threshold, 2 min easy between.'] }],
  ];
  const add = el => {
    feed.appendChild(el);
    gsap.fromTo(el, { opacity: 0, y: 14, scale: .98 }, { opacity: 1, y: 0, scale: 1, duration: .5, ease: 'expo.out' });
    while (feed.children.length > 5) feed.firstChild.remove();
  };
  const bubble = (cls, html) => { const d = document.createElement('div'); d.className = 'bub ' + cls; d.innerHTML = html; return d; };
  let chatVisible = false;
  const chatEl = $('#chat');
  new IntersectionObserver(e => { chatVisible = e[0].isIntersecting; }, { threshold: .2 }).observe($('#chat'));
  (async function loop() {
    for (let si = 0; ; si = (si + 1) % SCRIPTS.length) {
      while (!chatVisible) await sleep(300);
      for (const step of SCRIPTS[si]) {
        if (step.u) {
          for (const ch of step.u) { typing.textContent += ch; await sleep(38); }
          await sleep(350); typing.textContent = '';
          add(bubble('u', step.u)); await sleep(700);
        } else if (step.a) {
          chatEl.classList.add('thinking');
          const bb = bubble('a', '<span class="dots"><i></i><i></i><i></i></span>'); add(bb);
          await sleep(1300);
          bb.innerHTML = step.a; gsap.from(bb, { filter: 'blur(4px)', duration: .5 });
          chatEl.classList.remove('thinking');
          await sleep(1000);
        } else if (step.img) {
          add(bubble('photo', `<img src="${step.img}" alt="Meal photo">`)); await sleep(800);
        } else if (step.n) {
          const d = document.createElement('div'); d.className = 'ios';
          d.innerHTML = `<div class="ic">${ICON}</div><div><div class="hd"><span>KAIRO</span><span>${step.n[0]}</span></div><div class="tt">${step.n[1]}</div><div class="bd">${step.n[2]}</div></div>`;
          feed.appendChild(d); gsap.fromTo(d, { opacity: 0, y: 30, scale: .92 }, { opacity: 1, y: 0, scale: 1, duration: .7, ease: 'back.out(1.6)' });
          while (feed.children.length > 5) feed.firstChild.remove();
          await sleep(900);
        }
      }
      await sleep(4000);
      gsap.to(feed.children, { opacity: 0, y: -20, duration: .5, stagger: .03 }); await sleep(700); feed.innerHTML = '';
    }
  })();

  /* ---------- 07 faq ---------- */
  const FAQ = [
    ['Is my health data private?', 'Yes. Your data is encrypted end to end, never sold, and you can delete all of it in one tap.'],
    ['Which wearables work with Kairo?', 'Most rings, watches and straps, plus Apple Health and Google Health Connect. No new hardware needed.'],
    ['Is Kairo a medical device?', 'No. Kairo helps you understand your body day to day. For diagnosis, always talk to your doctor.'],
    ['Can I share reports with my doctor?', 'Yes. Export a clean, doctor-ready PDF of any period in two taps.'],
    ['What does it cost?', 'Kairo is free with core insights. Kairo Plus, with coaching and lab analysis, is $9 a month.'],
    ['Do I need a wearable at all?', 'It helps. Without one, Kairo still learns from your logs, labs and phone sensors.'],
    ['How long until it knows me?', 'Useful insights from the first week. A full picture of your rhythm after about 30 days.'],
    ['Does it work with my cycle?', 'Yes. Kairo adjusts readiness, training and sleep advice to every phase of your cycle.'],
    ['Can I pause or delete?', 'Any time. Pausing keeps your history; deleting removes everything for good.'],
    ['What if I get sick?', 'Kairo spots early signs like a rising temperature and lower HRV, then tells you to ease off.'],
  ];
  const list = $('#faqList');
  const items = FAQ.map(([q, a], i) => {
    const it = document.createElement('div'); it.className = 'faq-item';
    it.innerHTML = `<button><span class="q">${q}</span><span class="pm"></span></button><div class="ans"><p>${a}</p></div>`;
    list.appendChild(it);
    $('button', it).addEventListener('click', () => toggle(i));
    return it;
  });
  let open = -1;
  const close = it => {
    it.classList.remove('open');
    gsap.to($('.ans', it), { height: 0, duration: .75, ease: 'power3.inOut' });
    gsap.to($('.ans p', it), { opacity: 0, y: -6, filter: 'blur(4px)', duration: .35, ease: 'power2.in' });
  };
  const toggle = i => {
    if (open >= 0) close(items[open]);
    if (open === i) { open = -1; return; }
    open = i; const it = items[i]; it.classList.add('open');
    gsap.to($('.ans', it), { height: 'auto', duration: .85, ease: 'power3.inOut' });
    gsap.fromTo($('.ans p', it), { opacity: 0, y: 10, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .8, delay: .22, ease: 'expo.out' });
  };
  toggle(0);
  gsap.from('.faq-item', { opacity: 0, y: 16, duration: .8, ease: 'expo.out', stagger: .05, scrollTrigger: { trigger: '.faq-list', start: 'top 80%' } });

  /* ---------- 07 -> 08 gradient reveal (Obscura curtain, flipped: dusk rises from the bottom) ----------
     A 240px-wide canvas holds a distance field to one soft edge, edge(x) = base + height * gaussian(x),
     coloured from a Catmull-Rom LUT; the browser upscales it (bilinear = silky), static grain on top. */
  // column 2 (arc height) eases to 0 near the end so the horizon relaxes to a straight line as the night completes
  const RV = {
    K: [[0.00, 1.35, .00, .30, .52], [0.15, 0.80, .06, .28, .48], [0.35, 0.50, .22, .28, .46], [0.55, 0.22, .32, .28, .46], [0.72, -0.04, .30, .29, .46], [0.86, -0.27, .20, .32, .46], [1.00, -0.75, .02, .35, .46]],
    STOPS: [[0, '#111111'], [.07, '#16151B'], [.16, '#1F1D29'], [.25, '#2E2738'], [.34, '#463446'], [.43, '#69434F'], [.52, '#9C5853'], [.60, '#D2704E'], [.68, '#FF8E62'], [.77, '#FFBFA4'], [.88, '#F6E2D8'], [1, '#F2F2F2']],
  };
  const cr = (p0, p1, p2, p3, t) => .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  RV.lut = (() => {
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), S = RV.STOPS.map(([t, h]) => [t, hex(h)]), L = new Uint8ClampedArray(512 * 4);
    for (let i = 0; i < 512; i++) {
      const u = i / 511; let k = 0; while (k < S.length - 2 && u > S[k + 1][0]) k++;
      const t = (u - S[k][0]) / (S[k + 1][0] - S[k][0]);
      for (let c = 0; c < 3; c++) L[i * 4 + c] = cr(S[Math.max(0, k - 1)][1][c], S[k][1][c], S[k + 1][1][c], S[Math.min(S.length - 1, k + 2)][1][c], t);
      const al = u < .72 ? 1 : 1 - (u - .72) / .28; L[i * 4 + 3] = 255 * al * al * (3 - 2 * al);
    }
    return L;
  })();
  RV.params = p => {
    const K = RV.K; p = clamp(p); let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const t = (p - K[i][0]) / (K[i + 1][0] - K[i][0]), o = [];
    for (let j = 1; j < 5; j++) o.push(cr(K[Math.max(0, i - 1)][j], K[i][j], K[i + 1][j], K[Math.min(K.length - 1, i + 2)][j], t));
    o[1] = Math.max(0, o[1]); o[2] = Math.max(.05, o[2]); return o;
  };
  const hzGrain = $('.hz-grain'), rvEl = $('#hzReveal'), rvCtx = rvEl.getContext('2d'); let rvImg = null, rvLast = -1;
  const rvSize = () => { const w = 240, h = Math.max(90, Math.round(w * innerHeight / innerWidth)); rvEl.width = w; rvEl.height = h; rvImg = rvCtx.createImageData(w, h); rvLast = -1; };
  const rvDraw = hp => {                         // hp 0 = paper, 1 = night
    const p = 1 - hp; if (Math.abs(p - rvLast) < 1e-4) return; rvLast = p;
    const w = rvEl.width, h = rvEl.height, D = rvImg.data, L = RV.lut, A = innerWidth / innerHeight, [c, a, sg, W] = RV.params(p);
    for (let x = 0; x < w; x++) {
      const X = (x + .5) / w - .5, gg = Math.exp(-X * X / (2 * sg * sg)), e = c + a * gg, de = a * gg * (-X / (sg * sg)), k = 1 / Math.sqrt(1 + (de / A) * (de / A)), inv = k / (W * (1 + .45 * gg));
      for (let y = 0; y < h; y++) {
        let u = .5 + ((y + .5) / h - e) * inv; u = u < 0 ? 0 : u > 1 ? 1 : u;
        const li = (u * 511 | 0) * 4, o = ((h - 1 - y) * w + x) * 4;          // flipped: night rises from the bottom
        D[o] = L[li]; D[o + 1] = L[li + 1]; D[o + 2] = L[li + 2]; D[o + 3] = L[li + 3];
      }
    }
    rvCtx.putImageData(rvImg, 0, 0);
    // where the dark has reached at the centre line (for the nav / cursor colour)
    const eC = c + a; state.hzEdge = (1 - (eC - W * .1)) * innerHeight;
  };
  rvSize(); addEventListener('resize', rvSize);

  /* ---------- 08 join ---------- */
  // join: plays the moment the dusk reveal has turned the screen fully dark
  let joinIn = false;
  const playJoin = () => {
    if (joinIn) return; joinIn = true;
    gsap.fromTo('.join-l > *', { opacity: 0, y: 24, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1, ease: 'expo.out', stagger: .08 });
  };
  $('#joinForm').addEventListener('submit', e => { e.preventDefault(); const f = e.currentTarget; if (f.querySelector('input').checkValidity()) f.classList.add('done'); });

  /* ---------- footer: see js/footer.js ---------- */

  /* ---------- per-frame ---------- */
  const speedEls = $$('[data-speed]');
  const faqFades = $$('.faq-l .body, .faq-l .btn3d');
  const heads = $$('.sig-head .h2, .sbento .bc-title, .ai-head .h2, .chat-copy .h3, .faq-l .h2, .join-l .hx');
  return function update() {
    const vh = innerHeight;
    // parallax
    speedEls.forEach(el => {
      const sec = el.closest('section') || el.parentElement; const r = sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      el.style.translate = `0 ${((r.top + r.height / 2) - vh / 2) * parseFloat(el.dataset.speed)}px`;
    });
    // card tilt toward cursor
    tilts.forEach(c => {
      const r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
      const dx = (state.mouse.x - (r.left + r.width / 2)) / innerWidth, dy = (state.mouse.y - (r.top + r.height / 2)) / vh;
      const mag = Math.hypot(dx, dy) * 8; c.style.rotate = mag > .01 ? `${-dy} ${dx} 0 ${mag}deg` : 'none';
    });
    // night blocks
    const p = state.storyP;
    [[.17, .555], [.565, .715], [.715, .93]].forEach(([a, b], i) => {   // back-to-back: no dead time between screens
      const o = win(p, a, b, .03);
      if (i === 1 && p < (a + b) / 2) {
        // 23:10 rises in from below the fold like "Every body keeps time" does, instead of popping in place
        const e = clamp((p - a) / .085), k = 1 - Math.pow(1 - e, 3);
        nb[i].style.opacity = Math.min(1, e * 1.6);
        nb[i].style.filter = `blur(${(1 - k) * 8}px)`;
        nb[i].style.transform = `translateY(${(1 - k) * vh * .45}px)`;
        return;
      }
      nb[i].style.opacity = o;
      nb[i].style.filter = `blur(${(1 - o) * 10}px)`;
      nb[i].style.transform = `translateY(${(1 - o) * (p < (a + b) / 2 ? 30 : -30)}px)`;
    });
    // orb: slow autonomous float, drift, turn and breath
    const t = state.time, b = .5 + .5 * Math.sin(t * .9);
    orbWrap.style.transform = `translate(${Math.sin(t * .37) * 8}px, ${Math.sin(t * .53 + 1) * 10}px)`;   // gentle float
    orb.style.transform = `rotate(${Math.sin(t * .21) * 6}deg) scale(${1 + b * .03})`;                     // a small head tilt
    // 07 -> 08 gradient reveal
    const hz = $('#horizon').getBoundingClientRect();
    const hp = clamp((vh - hz.top) / hz.height);           // dusk starts rising as soon as the FAQ ends
    const live = hz.top < vh && hz.bottom > -vh;
    rvEl.style.visibility = hzGrain.style.visibility = live ? 'visible' : 'hidden';
    if (live) rvDraw(hp); else state.hzEdge = Infinity;
    if (hp <= 0) state.hzEdge = Infinity;
    if (hp >= .97 || hz.bottom < vh * .5) playJoin();
    // every heading leaves like the hero headline: fade, blur, drift up
    // FAQ copy under the heading fades (no drift) before it can slide under the nav
    faqFades.forEach(el => { const r = el.getBoundingClientRect(); el.style.opacity = clamp((r.top - 72) / 96); });
    heads.forEach(h => {
      if (!joinIn && h.closest('.join-l')) return;        // the Join heading waits for the dusk to finish, then fades up with its copy
      const r = h.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh) return;
      const o = clamp((vh * (h.classList.contains('bc-title') ? .06 : .2) - r.top) / (vh * .32));   // card titles leave a little later
      h.style.opacity = 1 - o; h.style.filter = o > .001 ? `blur(${o * 10}px)` : 'none'; h.style.transform = `translateY(${-o * 60}px)`;
    });
  };
}
