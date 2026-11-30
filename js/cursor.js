// Custom "You" cursor (orange pill) + two quiet signal cursors that glide around. No trails.
export function createCursor(state) {
  const el = document.getElementById('cursor');
  const pill = document.getElementById('cursorPill');
  const ghosts = [document.getElementById('ghostA'), document.getElementById('ghostB')].map((g, i) => ({
    g, x: innerWidth * (.7 + i * .1), y: innerHeight * (.3 + i * .35), tx: 0, ty: 0, next: 1.5 + i * 1.7, o: 0,
  }));
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };

  addEventListener('pointermove', e => { state.mouse.x = e.clientX; state.mouse.y = e.clientY; state.mouse.inside = true; });
  document.documentElement.addEventListener('pointerleave', () => { state.mouse.inside = false; });
  addEventListener('blur', () => { state.mouse.inside = false; });
  addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor]');
    pill.textContent = t ? t.dataset.cursor : 'You';
  });

  const pick = (gh, i) => {
    // wander in the open right half of the hero, or near the dial chips in 02
    const inDay = state.heroP > .8 && state.dayP < .98;
    gh.tx = inDay ? innerWidth * (.22 + Math.random() * .12) : innerWidth * (.55 + Math.random() * .38);
    gh.ty = inDay ? innerHeight * (.3 + Math.random() * .4) : innerHeight * (.18 + Math.random() * .5);
    gh.next = 3.2 + Math.random() * 2.4 + i * .6;
  };
  ghosts.forEach(pick);

  return function update(dt) {
    pos.x += (state.mouse.x - pos.x) * Math.min(1, dt * 22);
    pos.y += (state.mouse.y - pos.y) * Math.min(1, dt * 22);
    el.style.transform = `translate(${pos.x - 2}px, ${pos.y - 2}px)`;
    el.style.opacity = state.mouse.inside ? 1 : 0;
    const show = state.dayP < .97 ? 1 : 0;
    ghosts.forEach((gh, i) => {
      gh.next -= dt; if (gh.next <= 0) pick(gh, i);
      gh.x += (gh.tx - gh.x) * Math.min(1, dt * .9);
      gh.y += (gh.ty - gh.y) * Math.min(1, dt * .9);
      gh.o += ((state.time > 1.6 + i * .8 ? show : 0) - gh.o) * Math.min(1, dt * 2);
      gh.g.style.transform = `translate(${gh.x}px, ${gh.y}px)`;
      gh.g.style.opacity = gh.o * .95;
    });
  };
}
