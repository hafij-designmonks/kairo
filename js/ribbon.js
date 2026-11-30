// The Pulse: branching liquid-chrome spline tubes on paper.
// Hero: one heartbeat trunk with three branches peeling off it (signals splitting from one pulse).
// Shading: the storyboard v1 chrome gradient flows along the full length of every tube as a
// thin-film colour, lit by a key light (diffuse + sharp specular), metal rim and a pearl fill,
// plus a broad specular sheen that sweeps along the tubes with scroll.
// A soft blurred shadow sits under the tubes. Hovering pushes a liquid displacement field.
// Scrolling the hero zips the branches into the trunk, which bends into the 24h dial of 02;
// on the dial the heartbeat holds still and only moves while scrolling.
import * as THREE from 'three';

const N = 280;                    // trunk samples
const SEG = 720, RAD = 40;

const BRANCHES = [
  { z: -30, r: .78, pts: [[-760, 0], [-650, 0], [-520, 6], [-380, 40], [-150, 170], [0, 270], [250, 400], [620, 520], [900, 600]] },
  { z: -60, r: .52, pts: [[-380, 40], [-150, 170], [0, 270], [160, 335], [380, 372], [700, 392], [950, 400]] },
  { z: -45, r: .70, pts: [[-820, 0], [-700, 0], [-560, -4], [-380, -50], [-150, -170], [100, -300], [400, -430], [700, -540]] },
];

const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp01 = v => Math.min(1, Math.max(0, v));
const g = (u, c, s) => Math.exp(-((u - c) * (u - c)) / (2 * s * s));

export function dialGeometry() {
  const W = innerWidth, H = innerHeight;
  const R = .62 * H;
  return { R, cx: -.08 * W, cy: H / 2 };     // screen px (cx is off the left edge)
}

const vert = /* glsl */`
  uniform float uStart, uLen;
  varying vec3 vN; varying float vAlong;
  void main(){
    vN = normalize(normalMatrix * normal);
    vAlong = uStart + uv.x * uLen;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const frag = /* glsl */`
  precision highp float;
  uniform float uTime, uScroll, uRad, uSeed;
  varying vec3 vN; varying float vAlong;

  // storyboard v1 #chrome gradient (silver, pearl, steel, lilac, dawn, pearl blue, pearl, steel)
  vec3 chrome(float t){
    t = abs(fract(t * .5) * 2. - 1.);
    vec3 c = vec3(.788,.800,.839);
    c = mix(c, vec3(.969,.969,.980), smoothstep(.00, .18, t));
    c = mix(c, vec3(.616,.635,.698), smoothstep(.18, .32, t));
    c = mix(c, vec3(.925,.902,.969), smoothstep(.32, .46, t));
    c = mix(c, vec3(1.00,.843,.776), smoothstep(.46, .56, t));
    c = mix(c, vec3(.765,.855,1.00), smoothstep(.56, .64, t));
    c = mix(c, vec3(.957,.957,.973), smoothstep(.64, .78, t));
    c = mix(c, vec3(.655,.671,.729), smoothstep(.78, 1.0, t));
    return c;
  }

  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 V = vec3(0., 0., 1.);
    float f = clamp(n.z, 0., 1.);
    float q = clamp(length(n.xy), 0., 1.);
    float e = (1. - q) * uRad;                              // px in from the silhouette
    float a = dot(n.xy, normalize(vec2(.3, 1.)));            // + = lit (upper) side

    // gradient flows along the whole tube; view angle shifts it like a thin film
    float ft = vAlong / 1500. - uScroll * .00055 - uTime * .018 + (1. - f) * .42 + a * .16 + uSeed * .07;
    vec3 c = chrome(ft);
    c = clamp(mix(vec3(dot(c, vec3(.333))), c, 2.1), 0., 1.);   // richer iridescence

    // 3D lighting: key from upper left, pearl fill from below right
    vec3 Lk = normalize(vec3(-.35, .75, .62)), Lf = normalize(vec3(.45, -.8, .45));
    vec3 r = reflect(-V, n);
    float diff = clamp(dot(n, Lk) * .55 + .45, 0., 1.);
    float spec = pow(max(dot(r, Lk), 0.), 70.);
    float specW = pow(max(dot(r, Lk), 0.), 9.);
    float fill = pow(max(dot(r, Lf), 0.), 6.);
    float fres = pow(1. - f, 2.2);

    c *= mix(.74, 1.06, diff);                                   // soft liquid shading, not hard metal
    c = mix(c, vec3(.62,.64,.72), fres * .28 * (1. - smoothstep(.0, .5, a)));  // gentle lower rim
    c = mix(c, vec3(.97,.97,.99), .14 * f);                      // milky glass body
    c += vec3(1.) * spec * .75 + vec3(1., .98, .97) * specW * .12;         // wet highlight
    c += vec3(.72, .84, 1.) * fill * .26;                        // pearl-blue light passing through
    c += vec3(1.) * pow(1. - f, 5.) * .22 * smoothstep(-.4, .6, a); // glassy edge glow

    // broad specular sheen sweeping along the tube with scroll
    float P = 1900.;
    float d = mod(vAlong - uScroll * 1.1 - uTime * 30., P) - P * .5;
    float sweep = exp(-d * d / (2. * 260. * 260.)) * smoothstep(-.2, .7, a);
    c = mix(c, c * .6 + .45, sweep * .55);

    // hairline pastel rim at the silhouette
    vec3 rim = mix(vec3(1., .86, .90), vec3(.84, .90, 1.), .5 + .5 * a);
    c = mix(c, rim, (1. - smoothstep(.0, 1.4, e)) * .8);

    float alpha = mix(.86, 1., smoothstep(.0, .8, 1. - f));          // a touch translucent in the middle
    gl_FragColor = vec4(clamp(c, 0., 1.) * alpha, alpha);
  }`;

// soft shadow: silhouettes -> small target -> separable blur -> offset composite
const quadVert = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position, 1.); }';
const blurFrag = `precision highp float; varying vec2 vUv; uniform sampler2D uSrc; uniform vec2 uDir;
  void main(){ float s = 0.; float w[5]; w[0]=.227; w[1]=.195; w[2]=.122; w[3]=.054; w[4]=.016;
    s += texture2D(uSrc, vUv).r * w[0];
    for (int i = 1; i < 5; i++){ s += texture2D(uSrc, vUv + uDir * float(i)).r * w[i]; s += texture2D(uSrc, vUv - uDir * float(i)).r * w[i]; }
    gl_FragColor = vec4(s, 0., 0., 1.); }`;
const shadowFrag = `precision highp float; varying vec2 vUv; uniform sampler2D uSrc; uniform vec2 uOff; uniform float uA;
  void main(){ float s = texture2D(uSrc, vUv + uOff).r; float a = s * uA; gl_FragColor = vec4(vec3(.09,.09,.12) * a, a); }`;

// shared with the footer's heartbeat tube (js/footer.js)
export { frag as ribbonFrag };

export function createRibbon(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  cam.position.z = 1000;

  const shared = { uTime: { value: 0 }, uScroll: { value: 0 } };
  const mkMesh = (seed, z = 0) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, premultipliedAlpha: true,
      uniforms: { ...shared, uStart: { value: 0 }, uLen: { value: 1 }, uRad: { value: 20 }, uSeed: { value: seed } },
    });
    const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    m.position.z = z; scene.add(m); return m;
  };
  const main = mkMesh(0);
  const branches = BRANCHES.map((b, i) => ({ ...b, mesh: mkMesh(1.7 + i * 2.3, b.z),
    curve: new THREE.CatmullRomCurve3(b.pts.map(([s, o]) => new THREE.Vector3(s, o, 0)), false, 'centripetal') }));

  // shadow pipeline
  const silMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsScene.add(fsQuad);
  const blurMat = new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: blurFrag, depthTest: false, uniforms: { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } } });
  const shMat = new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: shadowFrag, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true,
    uniforms: { uSrc: { value: null }, uOff: { value: new THREE.Vector2() }, uA: { value: .26 } } });
  let rtA, rtB;

  let W, H;
  const resize = () => {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    cam.left = -W / 2; cam.right = W / 2; cam.top = H / 2; cam.bottom = -H / 2; cam.updateProjectionMatrix();
    rtA && rtA.dispose(); rtB && rtB.dispose();
    const sw = Math.round(W / 4), sh = Math.round(H / 4);
    rtA = new THREE.WebGLRenderTarget(sw, sh, { depthBuffer: true }); rtB = new THREE.WebGLRenderTarget(sw, sh, { depthBuffer: false });
  };
  resize(); addEventListener('resize', resize);

  // liquid hover: a coarse spring field over the screen, pushed by the cursor
  const GX = 44, GY = 28;
  const D = new Float32Array(GX * GY * 2), Vv = new Float32Array(GX * GY * 2);
  let pmx = null, pmy = null;
  const stepField = (dt, amt) => {
    const cw = W / (GX - 1), ch = H / (GY - 1);
    const mvx = pmx === null ? 0 : state.mouse.x - pmx, mvy = pmy === null ? 0 : state.mouse.y - pmy;
    pmx = state.mouse.x; pmy = state.mouse.y;
    const live = state.mouse.inside && amt > .01;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const k = (j * GX + i) * 2;
      let fx = 0, fy = 0;
      if (live) {
        const dx = i * cw - state.mouse.x, dy = j * ch - state.mouse.y;
        const fall = Math.exp(-(dx * dx + dy * dy) / (2 * 120 * 120));
        fx = mvx * fall * 26 * amt; fy = mvy * fall * 26 * amt;
      }
      const l = i > 0 ? k - 2 : k, r = i < GX - 1 ? k + 2 : k, u = j > 0 ? k - GX * 2 : k, d = j < GY - 1 ? k + GX * 2 : k;
      for (let c = 0; c < 2; c++) {
        const lap = (D[l + c] + D[r + c] + D[u + c] + D[d + c]) * .25 - D[k + c];
        Vv[k + c] += ((c ? fy : fx) - 22 * D[k + c] + 70 * lap) * dt;
        Vv[k + c] *= Math.exp(-3.2 * dt);
      }
    }
    for (let k = 0; k < D.length; k++) D[k] = Math.max(-70, Math.min(70, D[k] + Vv[k] * dt));
  };
  const sample = (sx, sy, out) => {                 // screen px -> displacement px (bilinear)
    const fx = Math.min(GX - 1.001, Math.max(0, sx / W * (GX - 1))), fy = Math.min(GY - 1.001, Math.max(0, sy / H * (GY - 1)));
    const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j;
    const k00 = (j * GX + i) * 2, k10 = k00 + 2, k01 = k00 + GX * 2, k11 = k01 + 2;
    out[0] = (D[k00] * (1 - tx) + D[k10] * tx) * (1 - ty) + (D[k01] * (1 - tx) + D[k11] * tx) * ty;
    out[1] = (D[k00 + 1] * (1 - tx) + D[k10 + 1] * tx) * (1 - ty) + (D[k01 + 1] * (1 - tx) + D[k11 + 1] * tx) * ty;
  };
  const disp = [0, 0];
  const liquify = (pts, amt) => {
    if (amt < .01) return;
    for (const p of pts) { sample(p.x + W / 2, H / 2 - p.y, disp); p.x += disp[0] * amt; p.y -= disp[1] * amt; }
  };

  let beat = 0, beatV = 0, cool = 0, swell = 0, clock = 0, lastScroll = 0, scrollPhase = 0;
  const tmp = Array.from({ length: N }, () => new THREE.Vector3());
  const bTmp = Array.from({ length: 140 }, () => new THREE.Vector3());

  const setTube = (mesh, pts, r, closed = false) => {
    mesh.geometry.dispose();
    if (r < .4) { mesh.visible = false; mesh.geometry = new THREE.BufferGeometry(); return null; }
    mesh.visible = true;
    const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
    mesh.geometry = new THREE.TubeGeometry(curve, pts.length > 150 ? SEG : 220, r, RAD, closed);
    mesh.material.uniforms.uRad.value = r;
    mesh.material.uniforms.uLen.value = curve.getLength();
    return curve;
  };

  return function update(dt, t) {
    const heroP = state.heroP, dayEnd = state.afterDay;
    const m = ease(clamp01(heroP));
    const idle = 1 - m;                                   // hero lives on its own; the dial only moves with scroll
    const sy = state.scrollY || 0, dScroll = Math.abs(sy - lastScroll); lastScroll = sy;
    scrollPhase += dScroll * .011;
    clock += dt * (.12 + .88 * idle);
    shared.uTime.value = clock;
    shared.uScroll.value = sy;

    // cursor near the beat -> gentle swell + one slow heartbeat
    const mx = state.mouse.x - W / 2, my = H / 2 - state.mouse.y;
    const prox = state.mouse.inside ? Math.exp(-((mx - .15 * W) ** 2 + (my + .15 * H) ** 2) / (2 * 200 * 200)) * idle : 0;
    swell += (prox - swell) * Math.min(1, dt * 2.5);
    cool -= dt;
    if (prox > .55 && cool <= 0) { beatV += 2.6; cool = 2.2; }
    beatV += (-beat * 26 - beatV * 6.5) * dt; beat += beatV * dt;   // soft, slow spring

    const { R, cx } = dialGeometry();
    const L0 = 1.36 * W, L1 = 2 * Math.PI * R;
    const L = L0 + (L1 - L0) * m;
    const c = m / R;
    const ax = (.10 * W) * (1 - m) + (cx - W / 2 + R) * m;
    const ay = (-.215 * H) * (1 - m);
    const phi = -Math.PI / 2 * m;
    const bend = (s_, off, out) => {
      let x, y, th;
      if (c < 1e-6) { x = ax + s_ * Math.cos(phi); y = ay + s_ * Math.sin(phi); th = phi; }
      else { th = phi - c * s_; x = ax + (Math.sin(phi) - Math.sin(th)) / c; y = ay + (Math.cos(th) - Math.cos(phi)) / c; }
      return out.set(x - Math.sin(th) * off, y + Math.cos(th) * off, 0);
    };
    const drift = s_ => (1 - m) * (.06 * H * Math.pow(Math.max(0, s_) / (.7 * W), 2) - .02 * H * (s_ / (.7 * W)));

    // hero: slow breathing beat (~0.15 Hz). dial: still, pulses only with scroll movement.
    const slow = Math.sin(t * .95);
    const ampHero = .2 * H * (1 + beat * .35 + .035 * slow);
    const dialPulse = .7 + .3 * Math.sin(scrollPhase);
    const amp = ampHero * (1 - m) + .05 * R * dialPulse * m;
    const wU = (.06 * W) * (1 - m) + .085 * R * m;
    for (let i = 0; i < N; i++) {
      const s_ = -L / 2 + (L * i) / (N - 1);
      const u = s_ / wU;
      const hb = 1.0 * g(u, 0, .55) - 1.3 * g(u, 1.25, .5) + .5 * g(u, 2.4, .5) - .14 * g(u, -1.2, .5);
      bend(s_, amp * hb + drift(s_), tmp[i]);
    }
    const rTrunkNow = (.032 * H * (1 - m) + .02 * H * m);
    stepField(dt, idle);
    liquify(tmp, idle);
    main.position.y = dayEnd;
    { const np = tmp[Math.round((N - 1) / 2)]; state.needle = { x: np.x + W / 2, y: H / 2 - np.y, r: rTrunkNow }; }
    const breath = 1 + .025 * Math.sin(t * .95) * idle;
    const rTrunk = (.032 * H * (1 - m) + .02 * H * m) * breath * (1 + .1 * swell);
    setTube(main, tmp, rTrunk);

    const zip = 1 - ease(clamp01(heroP / .42));
    const sc = H / 900;
    branches.forEach((b, k) => {
      const sway = 1 + .03 * Math.sin(t * .45 + k * 2.1);
      const n = bTmp.length, s0 = b.pts[0][0] * sc;
      for (let i = 0; i < n; i++) {
        const p = b.curve.getPoint(i / (n - 1));
        const s_ = p.x * sc;
        bend(s_, p.y * sc * zip * sway + drift(s_) + .006 * H * Math.sin(t * .6 + s_ * .004 + k) * zip, bTmp[i]);
      }
      liquify(bTmp, idle);
      b.mesh.material.uniforms.uStart.value = s0 + L / 2;
      b.mesh.position.y = dayEnd;
      setTube(b.mesh, bTmp, rTrunk * b.r * Math.pow(zip, .6));
    });

    // shadow: silhouettes -> blur -> composite under the tubes
    renderer.setRenderTarget(null); renderer.clear();
    const shA = 0;                                     // no shadow under the tube
    if (shA > .01) {
      scene.overrideMaterial = silMat;
      renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, cam);
      scene.overrideMaterial = null; renderer.setClearColor(0x000000, 0);
      const tx = 1 / rtA.width, ty = 1 / rtA.height;
      for (let pass = 0; pass < 2; pass++) {
        fsQuad.material = blurMat;
        blurMat.uniforms.uSrc.value = rtA.texture; blurMat.uniforms.uDir.value.set(tx * 2.2, 0); renderer.setRenderTarget(rtB); renderer.render(fsScene, fsCam);
        blurMat.uniforms.uSrc.value = rtB.texture; blurMat.uniforms.uDir.value.set(0, ty * 2.2); renderer.setRenderTarget(rtA); renderer.render(fsScene, fsCam);
      }
      renderer.setRenderTarget(null);
      fsQuad.material = shMat; shMat.uniforms.uSrc.value = rtA.texture; shMat.uniforms.uA.value = shA;
      shMat.uniforms.uOff.value.set(-14 / W, 34 / H);
      renderer.render(fsScene, fsCam);
    }
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  };
}
