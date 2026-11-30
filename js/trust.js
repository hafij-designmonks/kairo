// Trust panel: a glass shield (the Lucide shield-check outline inflated into a cushion) with a
// glossy orange check floating inside it. The canvas fills the whole panel and paints the panel
// gradient itself, so the glass has the real colours behind it to refract (no seam with the CSS).
// Renders only while the panel is on screen.
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

export function createTrust() {
  const canvas = document.getElementById('trustShield');
  if (!canvas) return;
  const panel = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // studio the chrome reflects: soft paper dome + brand-coloured softboxes
  const env = new THREE.Scene();
  // dome: bright top fading to a deep lilac-grey floor, so the metal has contrast
  const domeGeo = new THREE.SphereGeometry(20, 64, 32), dc = [], top = new THREE.Color('#F4F0F6'), low = new THREE.Color('#A39CB4');
  for (let i = 0; i < domeGeo.attributes.position.count; i++) { const y = domeGeo.attributes.position.getY(i) / 20; const c = low.clone().lerp(top, Math.min(1, Math.max(0, (y + .85) / .6))); dc.push(c.r, c.g, c.b); }
  domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
  env.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // round, soft light sources (no hard-edged boxes in the reflection)
  const blob = (c, k, r, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); env.add(m); };
  blob('#FFFFFF', 3.4, 3.6, -6, 8, 8);    // key, top left
  blob('#FF5B2E', 2.6, 4.4, 8, -5, 7);    // brand orange, low right
  blob('#B9A8FF', 2.4, 4, -10, -1, 3);    // lilac, left
  blob('#FFC9B2', 2.2, 3.4, 7, 7, -4);    // peach, top right back
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, .04).texture;

  // pixel-space orthographic camera over the whole panel
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, .1, 1000);
  camera.position.set(0, 0, 200);
  // panel gradient, painted to match the CSS layers exactly (base, then top layers last)
  const bgCanvas = document.createElement('canvas'), bgTex = new THREE.CanvasTexture(bgCanvas);
  bgTex.colorSpace = THREE.SRGBColorSpace;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: bgTex, toneMapped: false }));
  bg.position.z = -300; scene.add(bg);
  const paintBg = (W, H, dpr) => {
    bgCanvas.width = Math.round(W * dpr); bgCanvas.height = Math.round(H * dpr);
    const g = bgCanvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#F6EEF0'; g.fillRect(0, 0, W, H);
    const layer = (cx, cy, rx, ry, col, stop) => {           // CSS radial-gradient(rx ry at cx cy, col 0, transparent stop)
      g.save(); g.translate(cx * W, cy * H); g.scale(rx * W, ry * H);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, col); gr.addColorStop(stop, col.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr; g.fillRect(-2, -2, 4, 4); g.restore();
    };
    layer(.7, .1, .7, .9, 'rgba(255,217,201,1)', .7);
    layer(1, 1, .8, 1.2, 'rgba(255,122,77,1)', .62);
    layer(0, 0, .9, 1.2, 'rgba(228,220,255,1)', .6);
    bgTex.needsUpdate = true;
  };
  const key = new THREE.DirectionalLight('#FFFFFF', 1.6); key.position.set(-2, 3, 4); scene.add(key);

  // Lucide "shield-check" outline (24-unit box), y flipped, centred on 12,12
  const P = (x, y) => [x - 12, 12 - y];
  const s = new THREE.Shape();
  s.moveTo(...P(20, 13));
  s.bezierCurveTo(...P(20, 18), ...P(16.5, 20.5), ...P(12.34, 21.95));
  s.quadraticCurveTo(...P(12, 22.06), ...P(11.67, 21.94));
  s.bezierCurveTo(...P(7.5, 20.5), ...P(4, 18), ...P(4, 13));
  s.lineTo(...P(4, 6));
  s.quadraticCurveTo(...P(4, 5), ...P(5, 5));
  s.bezierCurveTo(...P(7, 5), ...P(9.5, 3.8), ...P(11.24, 2.28));
  s.quadraticCurveTo(...P(12, 1.62), ...P(12.76, 2.28));
  s.bezierCurveTo(...P(14.51, 3.81), ...P(17, 5), ...P(19, 5));
  s.quadraticCurveTo(...P(20, 5), ...P(20, 6));
  s.lineTo(...P(20, 13));
  // inflate the outline into a cushion: 2D signed distance to the outline, then a 3D field whose
  // thickness swells with depth inside the outline (ellipse profile -> soft, liquid edges)
  const pts = s.getSpacedPoints(360);
  const N = 112, SPAN = 11, T = 3.2, W = 7;
  const sd2 = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i - N / 2) / (N / 2) * SPAN, y = (j - N / 2) / (N / 2) * SPAN;
    let d = 1e9, inside = false;
    for (let q = 0, p = pts.length - 1; q < pts.length; p = q++) {
      const A = pts[p], B = pts[q], ex = B.x - A.x, ey = B.y - A.y;
      const h = Math.max(0, Math.min(1, ((x - A.x) * ex + (y - A.y) * ey) / (ex * ex + ey * ey || 1)));
      d = Math.min(d, Math.hypot(x - A.x - ex * h, y - A.y - ey * h));
      if ((A.y > y) !== (B.y > y) && x < (B.x - A.x) * (y - A.y) / (B.y - A.y) + A.x) inside = !inside;
    }
    sd2[j * N + i] = inside ? -d : d;
  }
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', metalness: 0, roughness: 0, transmission: 1, thickness: .1, ior: 1.42, attenuationColor: new THREE.Color('#B7A6FF'), attenuationDistance: 4.6, clearcoat: 1, clearcoatRoughness: .03, iridescence: .8, iridescenceIOR: 1.4, iridescenceThicknessRange: [260, 760], specularIntensity: 1, envMapIntensity: 2.4 });   // glass
  const mc = new MarchingCubes(N, chrome, false, false, 300000);
  // thickness map, then blurred so the swell has no creases along the shape's centre lines
  let th = new Float32Array(N * N);
  for (let q = 0; q < N * N; q++) { const d = sd2[q]; th[q] = d < 0 ? T * Math.sqrt(Math.min(1, -d / W)) : -Math.min(d, 3) * 1.5; }   // negative outside: one closed surface
  for (let pass = 0; pass < 6; pass++) {
    const o = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let acc = 0, n = 0;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const jj = j + dj, ii = i + di; if (jj < 0 || ii < 0 || jj >= N || ii >= N) continue; acc += th[jj * N + ii]; n++; }
      o[j * N + i] = acc / n;
    }
    th = o;
  }
  const f = mc.field;
  for (let k3 = 0; k3 < N; k3++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const zz = Math.abs((k3 - N / 2) / (N / 2) * SPAN), q = j * N + i;
    f[k3 * N * N + q] = th[q] - zz;
  }
  mc.isolation = 0;
  mc.update();

  mc.scale.setScalar(SPAN);
  const shield = new THREE.Group();
  shield.add(mc);

  // check mark: rounded-corner tube with round caps, resting on the cushion's crown
  const z = T * .4, k = 1.12;   // check floats inside the glass
  const a = new THREE.Vector3(-3 * k, 0, z), c = new THREE.Vector3(-1 * k, -2 * k, z), b = new THREE.Vector3(3 * k, 2 * k, z);
  const path = new THREE.CurvePath();
  const ca = c.clone().lerp(a, .28), cb = c.clone().lerp(b, .2);
  path.add(new THREE.LineCurve3(a, ca)); path.add(new THREE.QuadraticBezierCurve3(ca, c, cb)); path.add(new THREE.LineCurve3(cb, b));
  const R = .78;
  const orange = new THREE.MeshPhysicalMaterial({ color: '#FF5B2E', roughness: .2, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, sheen: .4, sheenColor: new THREE.Color('#FFC2AA') });
  shield.add(new THREE.Mesh(new THREE.TubeGeometry(path, 96, R, 32, false), orange));
  const cap = new THREE.SphereGeometry(R, 32, 16);
  [a, b].forEach(p => { const m = new THREE.Mesh(cap, orange); m.position.copy(p); shield.add(m); });

  scene.add(shield);

  // shield: left edge on the panel's 24px padding, text 16px after it
  const PX = 68 / 20.4, SH_W = 16 * PX;                   // 68px tall (24px under the old 92px), ~53px wide
  let base = { x: 0, y: 0 };
  const fit = () => {
    const W = panel.clientWidth, H = panel.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = -H; camera.updateProjectionMatrix();
    bg.scale.set(W, H, 1); bg.position.set(W / 2, -H / 2, -300);
    paintBg(W, H, renderer.getPixelRatio());
    shield.scale.setScalar(PX);
    base = { x: 24 + SH_W / 2, y: -H / 2 };
  };
  fit(); addEventListener('resize', fit);

  let on = false;
  new IntersectionObserver(([e]) => { on = e.isIntersecting; }, { rootMargin: '120px' }).observe(canvas);
  const t0 = performance.now();
  const frame = () => {
    requestAnimationFrame(frame);
    if (!on) return;
    const t = (performance.now() - t0) / 1000;
    shield.rotation.set(.12 + Math.sin(t * .7) * .05, -.32 + Math.sin(t * .55) * .38, .04);
    shield.position.set(base.x, base.y + Math.sin(t * .9) * 1.5, 0);
    renderer.render(scene, camera);
  };
  frame();
}
