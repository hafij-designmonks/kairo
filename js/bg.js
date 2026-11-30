// Living background, NiceCrate-style: a real stable-fluids simulation (advection, vorticity,
// pressure projection) runs at low resolution and carries a grey "shadow" dye;
// slow ambient currents keep big shadow shapes drifting. The cursor never adds dye: it pushes a separate
// low-res wake field that displaces shadows + pattern like liquid (NiceCrate method), then settles.
// Displayed over paper #F2F2F2 with a pattern (default 9: pulse dot-matrix; ?bgp=0-9 to compare) and a soft light under the cursor.
import * as THREE from 'three';

const SIM = 128, DYE = 384;                 // short-side resolutions
const VEL_DISS = .55, DYE_DISS = .07, CURL = 1.5, ITER = 18;

const base = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position, 1.); }';
const nb = /* glsl */`
  varying vec2 vUv; uniform vec2 uTexel;
  vec2 L(){ return vUv - vec2(uTexel.x, 0.); } vec2 R(){ return vUv + vec2(uTexel.x, 0.); }
  vec2 B(){ return vUv - vec2(0., uTexel.y); } vec2 T(){ return vUv + vec2(0., uTexel.y); }`;

const SH = {
  splat: `precision highp float; varying vec2 vUv; uniform sampler2D uTarget; uniform float uAspect, uRadius; uniform vec2 uPoint; uniform vec3 uColor;
    void main(){ vec2 p = vUv - uPoint; p.x *= uAspect; vec3 s = exp(-dot(p, p) / uRadius) * uColor;
      gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + s, 1.); }`,
  advect: `precision highp float; varying vec2 vUv; uniform sampler2D uVel, uSrc; uniform vec2 uTexel; uniform float uDt, uDiss;
    void main(){ vec2 c = vUv - uDt * texture2D(uVel, vUv).xy * uTexel; gl_FragColor = vec4(texture2D(uSrc, c).xyz / (1. + uDiss * uDt), 1.); }`,
  curl: `precision highp float; ${nb} uniform sampler2D uVel;
    void main(){ float l = texture2D(uVel, L()).y, r = texture2D(uVel, R()).y, t = texture2D(uVel, T()).x, b = texture2D(uVel, B()).x;
      gl_FragColor = vec4(.5 * (r - l - t + b), 0., 0., 1.); }`,
  vort: `precision highp float; ${nb} uniform sampler2D uVel, uCurl; uniform float uK, uDt;
    void main(){ float l = texture2D(uCurl, L()).x, r = texture2D(uCurl, R()).x, t = texture2D(uCurl, T()).x, b = texture2D(uCurl, B()).x, c = texture2D(uCurl, vUv).x;
      vec2 f = .5 * vec2(abs(t) - abs(b), abs(r) - abs(l)); f /= length(f) + 1e-4; f *= uK * c; f.y *= -1.;
      gl_FragColor = vec4(clamp(texture2D(uVel, vUv).xy + f * uDt, -1000., 1000.), 0., 1.); }`,
  div: `precision highp float; ${nb} uniform sampler2D uVel;
    void main(){ float l = texture2D(uVel, L()).x, r = texture2D(uVel, R()).x, t = texture2D(uVel, T()).y, b = texture2D(uVel, B()).y;
      vec2 c = texture2D(uVel, vUv).xy; if (L().x < 0.) l = -c.x; if (R().x > 1.) r = -c.x; if (T().y > 1.) t = -c.y; if (B().y < 0.) b = -c.y;
      gl_FragColor = vec4(.5 * (r - l + t - b), 0., 0., 1.); }`,
  press: `precision highp float; ${nb} uniform sampler2D uP, uDiv;
    void main(){ float l = texture2D(uP, L()).x, r = texture2D(uP, R()).x, t = texture2D(uP, T()).x, b = texture2D(uP, B()).x;
      gl_FragColor = vec4((l + r + b + t - texture2D(uDiv, vUv).x) * .25, 0., 0., 1.); }`,
  grad: `precision highp float; ${nb} uniform sampler2D uP, uVel;
    void main(){ float l = texture2D(uP, L()).x, r = texture2D(uP, R()).x, t = texture2D(uP, T()).x, b = texture2D(uP, B()).x;
      gl_FragColor = vec4(texture2D(uVel, vUv).xy - vec2(r - l, t - b), 0., 1.); }`,
  scale: `precision highp float; varying vec2 vUv; uniform sampler2D uSrc; uniform float uK;
    void main(){ gl_FragColor = vec4(texture2D(uSrc, vUv).xyz * uK, 1.); }`,
  display: `precision highp float; varying vec2 vUv; uniform sampler2D uDye; uniform vec2 uRes, uMouse; uniform float uDpr, uLight, uPattern; uniform sampler2D uWake; uniform float uWakeK, uWakeMax;
    // 1px anti-aliased line every n px
    float ln(float v, float n){ float d = abs(mod(v + n * .5, n) - n * .5); return 1. - smoothstep(.0, 1., d); }
    float gs(float x, float s){ return exp(-x * x / (2. * s * s)); }
    // one heartbeat (P, QRS, T) over u in [0,1), in px of height
    float ecg(float u){ return 5. * gs(u - .18, .035) - 7. * gs(u - .36, .009) + 30. * gs(u - .40, .011) - 11. * gs(u - .44, .01) + 9. * gs(u - .64, .055); }
    float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    vec2 node(vec2 c){ return c + .2 + .6 * vec2(hash(c), hash(c + 17.31)); }
    float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
    void main(){
      vec2 p = gl_FragCoord.xy / uDpr;
      // NiceCrate-style wake: the cursor only pushes a velocity field, and that field DISPLACES the whole
      // background (shadows + pattern) like liquid; five taps keep its edges soft, and it is clamped.
      vec2 o = 8. / uRes;
      vec2 drift = (texture2D(uWake, vUv).xy * 2. + texture2D(uWake, vUv + vec2(o.x, 0.)).xy + texture2D(uWake, vUv - vec2(o.x, 0.)).xy
        + texture2D(uWake, vUv + vec2(0., o.y)).xy + texture2D(uWake, vUv - vec2(0., o.y)).xy) / 6. * uWakeK;
      float dm = length(drift); if (dm > uWakeMax) drift *= uWakeMax / dm;
      float mn = min(uRes.x, uRes.y);
      p -= drift * mn;
      vec2 uvD = vUv - drift * mn / uRes;
      // wide soft sampling: the shadows stay silky, never mottled
      vec2 tx = 1. / vec2(textureSize(uDye, 0));
      float d = 0.;
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) d += texture2D(uDye, uvD + vec2(i, j) * tx * 4.).x;
      d /= 25.;
      float shade = (1. - exp(-max(d, 0.) * 1.15)) * .21;                 // soft grey shadow, max ~#C0
      float md = length(p - uMouse);
      float light = exp(-md * md / (2. * 230. * 230.)) * .05 * uLight;
      float col = .949 - shade + light;
      float m = 0.;
      p = gl_FragCoord.xy / uDpr - drift * mn * .5;           // the pattern follows the wake at half strength; shadows + light take all of it
      if (uPattern < .5) {                                   // 0 · dot grid
        vec2 g = mod(p, 11.) - 5.5; m = smoothstep(1.05, .45, length(g));
      } else if (uPattern < 1.5) {                           // 1 · ECG paper: fine 8px lines, stronger 40px major lines
        float mi = max(ln(p.x, 8.), ln(p.y, 8.)), ma = max(ln(p.x, 40.), ln(p.y, 40.));
        m = max(mi * .32, ma * .85);
      } else if (uPattern < 2.5) {                           // 2 · crosshair marks on a 44px grid
        vec2 g = abs(mod(p + 22., 44.) - 22.);
        m = max((1. - smoothstep(.0, 1., g.x)) * step(g.y, 5.), (1. - smoothstep(.0, 1., g.y)) * step(g.x, 5.));
      } else if (uPattern < 3.5) {                           // 3 · contour rings rising from below the fold, like a horizon
        float r = length(p - vec2(uRes.x * .62, -uRes.y * .25));
        m = ln(r, 26.) * .8;
      } else if (uPattern < 4.5) {                           // 4 · hairline square grid
        m = max(ln(p.x, 32.), ln(p.y, 32.)) * .6;
      } else if (uPattern < 5.5) {                           // 5 · rows of heartbeat traces (each row shifted)
        float row = floor(p.y / 96.), P = 220.;
        float u = fract((p.x + row * 83.) / P), yl = p.y - row * 96. - 40.;
        float f = ecg(u), df = (ecg(u + .002) - ecg(u - .002)) / (.004 * P);
        m = (1. - smoothstep(.2, 1.2, abs(yl - f) / sqrt(1. + df * df))) * .75;
      } else if (uPattern < 6.5) {                           // 6 · neural mesh: jittered nodes linked to their neighbours
        float S = 72.; vec2 q = p / S, c = floor(q); float dl = 9., dn = 9.;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 cc = c + vec2(i, j), a = node(cc);
          dn = min(dn, length(q - a));
          dl = min(dl, seg(q, a, node(cc + vec2(1., 0.))));
          dl = min(dl, seg(q, a, node(cc + vec2(0., 1.))));
          if (hash(cc + 3.7) > .5) dl = min(dl, seg(q, a, node(cc + vec2(1., 1.))));
        }
        m = max((1. - smoothstep(.2, 1.1, dl * S)) * .32, smoothstep(2.6, 1.6, dn * S));
      } else if (uPattern < 7.5) {                           // 7 · medical crosses on a staggered grid
        float S = 48.; vec2 q = p; q.x += mod(floor(q.y / S), 2.) * S * .5;
        vec2 g = abs(mod(q, S) - S * .5);
        float cr = min(max(g.x - 1.25, g.y - 5.), max(g.y - 1.25, g.x - 5.));
        m = (1. - smoothstep(-.4, .6, cr)) * .6;
      } else if (uPattern < 8.5) {                           // 8 · hexagon lattice (molecular)
        float S = 26.; vec2 q = p / S, r = vec2(1., 1.7320508), h = r * .5;
        vec2 a = mod(q, r) - h, b = mod(q - h, r) - h, gv = dot(a, a) < dot(b, b) ? a : b;
        vec2 ag = abs(gv); float e = .5 - max(dot(ag, normalize(vec2(1., 1.7320508))), ag.x);
        m = (1. - smoothstep(.2, 1.1, e * S)) * .6;
      } else {                                               // 9 · pulse dot-matrix: dots swell along a heartbeat
        vec2 g = mod(p, 8.) - 4., cp = p - g;                  // tight 8px matrix, small quiet dots
        float row = floor(cp.y / 220.), P = 440.;
        float u = fract((cp.x + row * 170.) / P), yl = cp.y - row * 220. - 110.;
        float f = ecg(u) * 2.8, df = (ecg(u + .002) - ecg(u - .002)) * 2.8 / (.004 * P);
        float near = gs((yl - f) / sqrt(1. + df * df), 5.);
        float rad = mix(.5, 1.45, near);
        m = smoothstep(rad + .45, rad - .2, length(g)) * mix(.5, 1.15, near);
      }
      col -= m * (.07 + shade * .25) * col;
      gl_FragColor = vec4(vec3(col), 1.);
    }`,
};

export function createBackground(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  const dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.autoClear = false;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);
  const M = {};
  for (const k in SH) M[k] = new THREE.ShaderMaterial({ vertexShader: base, fragmentShader: SH[k], depthTest: false, depthWrite: false, uniforms: {
    uTexel: { value: new THREE.Vector2() }, uTarget: { value: null }, uAspect: { value: 1 }, uRadius: { value: 1 }, uPoint: { value: new THREE.Vector2() },
    uColor: { value: new THREE.Vector3() }, uVel: { value: null }, uSrc: { value: null }, uDt: { value: 0 }, uDiss: { value: 0 }, uCurl: { value: null },
    uK: { value: 0 }, uP: { value: null }, uDiv: { value: null }, uDye: { value: null }, uRes: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector2() },
    uDpr: { value: dpr }, uLight: { value: 0 }, uWake: { value: null }, uWakeK: { value: 0 }, uWakeMax: { value: .16 }, uPattern: { value: +(new URLSearchParams(location.search).get('bgp') ?? 9) } } });

  const rt = (w, h, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: filter, magFilter: filter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false });
  const dbl = (w, h, f) => { const o = { a: rt(w, h, f), b: rt(w, h, f), w, h, swap() { [this.a, this.b] = [this.b, this.a]; } }; return o; };
  let vel, dye, curl, div, prs, wake, simTexel = new THREE.Vector2(), dyeTexel = new THREE.Vector2(), wakeTexel = new THREE.Vector2(), aspect = 1;
  const res = n => { const a = innerWidth / innerHeight; return a > 1 ? [Math.round(n * a), n] : [n, Math.round(n / a)]; };
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const build = () => {
    [vel, dye, curl, div, prs, wake].forEach(o => o && (o.a ? (o.a.dispose(), o.b.dispose()) : o.dispose()));
    const [sw, sh] = res(SIM), [dw, dh] = res(DYE), [ww, wh] = res(64);
    wake = dbl(ww, wh); wakeTexel.set(1 / ww, 1 / wh);
    vel = dbl(sw, sh); dye = dbl(dw, dh); prs = dbl(sw, sh, THREE.NearestFilter);
    curl = rt(sw, sh, THREE.NearestFilter); div = rt(sw, sh, THREE.NearestFilter);
    simTexel.set(1 / sw, 1 / sh); dyeTexel.set(1 / dw, 1 / dh); aspect = innerWidth / innerHeight;
    renderer.setSize(innerWidth, innerHeight, false);
    M.display.uniforms.uRes.value.set(innerWidth, innerHeight);
  };
  build(); addEventListener('resize', build);

  const splat = (x, y, dx, dy, amt, r) => {              // x,y in 0..1 (y up)
    const s = M.splat.uniforms;
    s.uAspect.value = aspect; s.uPoint.value.set(x, y); s.uRadius.value = r;
    s.uTarget.value = vel.a.texture; s.uColor.value.set(dx, dy, 0); pass(M.splat, vel.b); vel.swap();
    s.uTarget.value = dye.a.texture; s.uColor.value.set(amt, 0, 0); pass(M.splat, dye.b); dye.swap();
  };

  // seed a few large shadow masses so the page never starts flat
  const seed = () => { for (let i = 0; i < 5; i++) splat(Math.random(), Math.random(), (Math.random() - .5) * 60, (Math.random() - .5) * 60, .4, .09); };
  seed();

  const lm = { x: innerWidth / 2, y: innerHeight / 2 }; let pm = null, amb = 0, lastMove = -99;
  return function update(dt, t) {
    dt = Math.min(dt, 1 / 30);
    // cursor: pushes only the wake field (no dye, so nothing darkens); still when the mouse is still
    const sp = M.splat.uniforms;
    if (state.mouse.inside) {
      if (pm) {
        const dx = state.mouse.x - pm.x, dy = state.mouse.y - pm.y;
        if (dx * dx + dy * dy > .25) {
          sp.uAspect.value = aspect; sp.uPoint.value.set(state.mouse.x / innerWidth, 1 - state.mouse.y / innerHeight);
          sp.uRadius.value = .02 * (aspect > 1 ? aspect : 1); sp.uTarget.value = wake.a.texture;
          sp.uColor.value.set(1400 * dx / innerWidth, -1400 * dy / innerHeight, 0); pass(M.splat, wake.b); wake.swap();
          lastMove = t;
        }
      }
      pm = { x: state.mouse.x, y: state.mouse.y };
    } else pm = null;
    if (t - lastMove < 6) {                                // the wake flows on itself and dies out (~0.8%/6s left)
      const aw = M.advect.uniforms;
      aw.uTexel.value = wakeTexel; aw.uDt.value = dt; aw.uVel.value = wake.a.texture; aw.uSrc.value = wake.a.texture; aw.uDiss.value = .8;
      pass(M.advect, wake.b); wake.swap();
    }
    // slow ambient currents: big soft masses drift across the paper
    amb -= dt;
    if (amb <= 0) {
      amb = 2.2 + Math.random() * 1.6;
      const a = Math.random() * Math.PI * 2;
      splat(.1 + Math.random() * .8, .1 + Math.random() * .8, Math.cos(a) * 70, Math.sin(a) * 70, .16, .07);
    }
    const u = k => M[k].uniforms;
    u('curl').uTexel.value = simTexel; u('curl').uVel.value = vel.a.texture; pass(M.curl, curl);
u('vort').uTexel.value = simTexel; u('vort').uVel.value = vel.a.texture; u('vort').uCurl.value = curl.texture; u('vort').uK.value = CURL; u('vort').uDt.value = dt; pass(M.vort, vel.b); vel.swap();
    u('div').uTexel.value = simTexel; u('div').uVel.value = vel.a.texture; pass(M.div, div);
    u('scale').uSrc.value = prs.a.texture; u('scale').uK.value = .8; pass(M.scale, prs.b); prs.swap();
    u('press').uTexel.value = simTexel; u('press').uDiv.value = div.texture;
    for (let i = 0; i < ITER; i++) { u('press').uP.value = prs.a.texture; pass(M.press, prs.b); prs.swap(); }
    u('grad').uTexel.value = simTexel; u('grad').uP.value = prs.a.texture; u('grad').uVel.value = vel.a.texture; pass(M.grad, vel.b); vel.swap();
    const ad = u('advect');
    ad.uTexel.value = simTexel; ad.uDt.value = dt; ad.uVel.value = vel.a.texture; ad.uSrc.value = vel.a.texture; ad.uDiss.value = VEL_DISS; pass(M.advect, vel.b); vel.swap();
    ad.uVel.value = vel.a.texture; ad.uSrc.value = dye.a.texture; ad.uDiss.value = DYE_DISS; pass(M.advect, dye.b); dye.swap();

    lm.x += (state.mouse.x - lm.x) * Math.min(1, dt * 6); lm.y += (state.mouse.y - lm.y) * Math.min(1, dt * 6);
    const d = u('display');
    d.uDye.value = dye.a.texture; d.uMouse.value.set(lm.x, innerHeight - lm.y);
    d.uWake.value = wake.a.texture; d.uWakeK.value = .5 / wake.w;
    d.uLight.value += ((state.mouse.inside ? 1 : 0) - d.uLight.value) * Math.min(1, dt * 3);
    pass(M.display, null);
  };
}
