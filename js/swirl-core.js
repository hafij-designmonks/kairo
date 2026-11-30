// Swirl core, copied unchanged from cypher-swirl/swirl.js (shader, tube palette, keyframes, interpolator, renderer).
// Driven by js/story.js.

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uRes;
uniform float uZoom;
uniform float uIter;
uniform float uEps;
uniform float uTangent;
uniform float uGrad;
uniform float uBright;
uniform float uContrast;
uniform vec4 uBg;
uniform float uAlpha;
uniform float uRadial;
uniform float uBeams;
uniform float uStretch;
uniform float uFlow;
uniform float uSpinPhase;
uniform float uBeamWidth;
uniform float uTwist;
uniform float uVortex;
uniform float uHole;
uniform vec2 uCenter;
uniform float uVignette;
uniform int uColorMode;
uniform vec4 uColorA;
uniform vec4 uColorB;
uniform vec4 uColorC;
uniform vec4 uTint;
uniform float uRepetition;
uniform float uSoftness;
uniform float uBandWidth;
uniform float uShiftRed;
uniform float uShiftBlue;
uniform float uStripePhase;
uniform float uStripeRadial;
uniform float uSpread;
uniform float uThreshold;
uniform float uDetailFade;
uniform float uFadeLeft;
uniform float uFadeRight;
uniform float uFadeTop;
uniform float uFadeBottom;
// Kairo tube palette: remaps the R/G/B dispersion channels to peach / chrome-lavender / periwinkle
uniform float uPal;
uniform mat3 uPalM;
uniform vec3 uPalNorm;
uniform float uPalSat;

float edgeFade(float v, float width) {
  return width > 0.0001 ? smoothstep(0.0, width, v) : 1.0;
}

float detailMask(float cyclesPerPx) {
  return 1.0 - uDetailFade * smoothstep(0.05, 0.2, cyclesPerPx);
}

float stripe(float c1, float c2, float c3, float p, vec3 w, float blur, float bump, float tint) {
  float ch = mix(c2, c1, smoothstep(0.0, 2.0 * blur, p));
  float border = w[0];
  ch = mix(ch, c3, smoothstep(border, border + 2.0 * blur, p));
  border = w[0] + 0.4 * (1.0 - bump) * w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2.0 * blur, p));
  border = w[0] + 0.5 * (1.0 - bump) * w[1];
  ch = mix(ch, c3, smoothstep(border, border + 2.0 * blur, p));
  border = w[0] + w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2.0 * blur, p));
  float gradientT = (p - w[0] - w[1]) / w[2];
  float gradient = mix(c3, c2, smoothstep(0.0, uSpread, gradientT));
  ch = mix(ch, gradient, smoothstep(border, border + 0.5 * blur, p));
  ch = mix(ch, 1.0 - min(1.0, (1.0 - ch) / max(tint, 0.0001)), uTint.a);
  return ch;
}

vec4 stripeColor(float val, float r, float t) {
  float bump = clamp(1.0 - pow(r / uZoom * 1.8, 1.2), 0.0, 1.0);
  float direction = val / 6.28318 * uRepetition - uStripePhase + uStripeRadial * r / uZoom;
  float thin1 = uBandWidth / uRepetition * (1.0 - 0.4 * bump);
  float thin2 = uBandWidth * 0.5833 / uRepetition * (1.0 + 0.4 * bump);
  vec3 w = vec3(thin1 * uRepetition, thin2 * uRepetition, 1.0 - thin1 - thin2);
  w[1] -= 0.02 * smoothstep(0.0, 1.0, bump);
  float dispersion = clamp(1.0 - bump, 0.0, 1.0);
  float dR = dispersion * uShiftRed / 20.0;
  float dB = dispersion * 1.3 * uShiftBlue / 20.0;
  float blur = uSoftness / 3.0;
  float sR = fract(direction + dR);
  float sG = fract(direction);
  float sB = fract(direction - dB);
  vec3 pA = uColorA.rgb * uColorA.a;
  vec3 pB = uColorB.rgb * uColorB.a;
  vec3 pC = uColorC.rgb * uColorC.a;
  float density = min(fwidth(sG), fwidth(fract(direction + 0.5)));
  return vec4(
    stripe(pA.r, pB.r, pC.r, sR, w, blur + fwidth(sR), bump, uTint.r),
    stripe(pA.g, pB.g, pC.g, sG, w, blur + fwidth(sG), bump, uTint.g),
    stripe(pA.b, pB.b, pC.b, sB, w, blur + fwidth(sB), bump, uTint.b),
    stripe(uColorA.a, uColorB.a, uColorC.a, sG, w, blur + fwidth(sG), bump, 1.0)
  ) * detailMask(density);
}

float ramp(float c1, float c2, float c3, float s, float tint) {
  float ch = s < 0.5 ? mix(c2, c3, s * 2.0) : mix(c3, c1, s * 2.0 - 1.0);
  ch = mix(ch, 1.0 - min(1.0, (1.0 - ch) / max(tint, 0.0001)), uTint.a);
  return ch;
}

vec4 phaseColor(float val, float along, float r) {
  val += uStripeRadial * 6.28318 * r / uZoom;
  float bump = clamp(1.0 - pow(r / uZoom * 1.8, 1.2), 0.0, 1.0);
  float dispersion = clamp(1.0 - bump, 0.0, 1.0);
  float dR = clamp(dispersion * uShiftRed * 12.0 * along, -4.0, 4.0);
  float dB = clamp(dispersion * uShiftBlue * 12.0 * along, -4.0, 4.0);
  float soft = mix(0.02, 0.5, uSoftness) + min(abs(along), 0.2) * 0.5;
  vec3 s = sin(3.11 + vec3(val + dR, val, val - dB)) * 0.5 + 0.5;
  s = smoothstep(vec3(uThreshold - soft), vec3(uThreshold + soft), s);
  vec3 pA = uColorA.rgb * uColorA.a;
  vec3 pB = uColorB.rgb * uColorB.a;
  vec3 pC = uColorC.rgb * uColorC.a;
  return vec4(
    ramp(pA.r, pB.r, pC.r, s.r, uTint.r),
    ramp(pA.g, pB.g, pC.g, s.g, uTint.g),
    ramp(pA.b, pB.b, pC.b, s.b, uTint.b),
    ramp(uColorA.a, uColorB.a, uColorC.a, s.g, 1.0)
  ) * detailMask(fwidth(val) / 6.28318);
}

float sharpen(float c, float k, float w) {
  float m = max(abs(c), max(w, 1e-4));
  return c / m * pow(m, k);
}

float wave(vec2 p, float t) {
  return sin(p.x + sin(p.y + t * 0.1)) * sin(p.y * p.x * 0.1 + t * 0.2);
}

vec2 flow(vec2 st, float t) {
  float r = length(st);
  float a = atan(st.y, st.x) + uSpinPhase + log(r + 0.05) * uTwist + uVortex / (r + 0.15);
  float pxSt = uZoom / uRes.y;
  float daPx = pxSt * (1.0 / max(r, 0.001) + abs(uTwist) / (r + 0.05) + abs(uVortex) / ((r + 0.15) * (r + 0.15)));
  float angular = sharpen(cos(a * uBeams), uBeamWidth, daPx * uBeams) + 0.5 * sharpen(sin(a * (uBeams + 1.0) + t * 0.3), uBeamWidth, daPx * (uBeams + 1.0));
  vec2 polar = vec2(angular * 3.14159, log(r + 0.05) * uStretch);
  float centerFade = smoothstep(0.0, 0.15 * uZoom, r);
  float radialMix = uRadial * centerFade;

  vec2 ep = vec2(uEps, 0.0);
  vec2 p = mix(st, polar, radialMix);
  float localT = t - r * uFlow * radialMix;
  vec2 outV = vec2(0.0);

  for (int i = 0; i < 12; i++) {
    float w = clamp(uIter - float(i), 0.0, 1.0);
    if (w <= 0.0) break;
    float s0 = wave(p, localT);
    float sx = wave(p + ep, localT);
    float sy = wave(p + ep.yx, localT);
    vec2 g = vec2(sx - s0, sy - s0) / ep.xx;
    vec2 tang = vec2(-g.y, g.x);
    p += (uTangent * tang + g * uGrad) * w;
    outV = mix(outV, tang, w);
  }
  return outV;
}

void main() {
  vec2 aspect = vec2(uRes.x / uRes.y, 1.0);
  vec2 st = (vUv - uCenter) * aspect * uZoom;
  float t = uTime;
  float r = length(st);

  vec2 outV = flow(st, t);
  vec4 layer;
  if (uColorMode == 1) {
    layer = stripeColor(atan(outV.y, outV.x), r, t);
  } else {
    vec2 dir = st / max(r, 0.001);
    vec2 px = dir * (uZoom / uRes.y);
    vec2 outA = flow(st + px, t);
    vec2 outB = flow(st - px, t);
    float along = ((outA.x - outA.y) - (outB.x - outB.y)) * 0.5;
    layer = phaseColor(outV.x - outV.y, along, r);
  }
  vec3 col = layer.rgb;
  if (uPal > 0.0) {
    vec3 pc = (uPalM * col) / uPalNorm;
    pc = max(mix(vec3(dot(pc, vec3(0.3333))), pc, uPalSat), 0.0);
    // soft wash like the tube's length gradient: chrome -> peach -> lavender -> periwinkle, around the swirl
    float wt = fract(atan(st.y, st.x) / 3.14159 + 0.18 * r + 0.015 * t) * 4.0;
    vec3 w0 = vec3(0.70, 0.70, 0.78), w1 = vec3(1.00, 0.62, 0.46), w2 = vec3(0.80, 0.66, 1.00), w3 = vec3(0.52, 0.64, 1.00);
    float wf = smoothstep(0.0, 1.0, fract(wt));
    vec3 wash = wt < 1.0 ? mix(w0, w1, wf) : wt < 2.0 ? mix(w1, w2, wf) : wt < 3.0 ? mix(w2, w3, wf) : mix(w3, w0, wf);
    float pl = dot(pc, vec3(0.299, 0.587, 0.114));
    pc = mix(pc, pl * wash * 1.5, 0.85);
    col = mix(col, pc, uPal);
  }
  float cover = layer.a;
  col = (col - 0.5 * cover) * uContrast + 0.5 * cover;
  col *= uBright;
  float vd = length((vUv - 0.5) * aspect) / length(aspect * 0.5);
  float edges = edgeFade(vUv.x, uFadeLeft) * edgeFade(1.0 - vUv.x, uFadeRight) * edgeFade(1.0 - vUv.y, uFadeTop) * edgeFade(vUv.y, uFadeBottom);
  float shape = smoothstep(0.0, max(uHole * uZoom * 0.25, 0.001), r) * (1.0 - uVignette * smoothstep(0.35, 1.1, vd)) * edges;
  col *= shape;
  cover *= shape;

  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float mask = clamp(lum * 4.0, 0.0, 1.0);

  vec3 rgb = mix(uBg.rgb, col, mask);
  float alpha = (uBg.a + (1.0 - uBg.a) * cover * mask) * uAlpha;

  fragColor = vec4(rgb, alpha);
}
`;

const VERT = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

// ---------- params ----------
const DEFAULTS = {
  speed: 0.11, initialTime: 0, zoom: 0.9, iterations: 4, sampleGap: 0.005, tangentForce: 0.81, gradientForce: 0.08,
  brightness: 1, contrast: 1, backgroundColor: '#000000ff', opacity: 1, radialMix: 1, beams: 5, radialStretch: 0.49,
  radialFlow: 3, radialSpin: 0.2, beamWidth: 0.2, twist: 1.4, vortex: 0, hole: 0, centerX: 0.5, centerY: 0.5, vignette: 0,
  colorMode: 'stripes', colorA: '#fafaff', colorB: '#000000', colorC: '#8b93a6', tintColor: '#ffffff00', repetition: 1.1,
  softness: 0.2, bandWidth: 0.12, shiftRed: 0, shiftBlue: 0, stripeFlow: -1.69, stripeRadial: 0, spread: 0.02,
  threshold: 0.72, palette: 0, detailFade: 0, fadeLeft: 0, fadeRight: 0, fadeTop: 0, fadeBottom: 0,
};

// keyframes: [band top, Capabilities centre, Proprietary centre, Infrastructure centre, band bottom]
const common = { palette: 0, speed: 0, initialTime: 0, iterations: 2, tangentForce: 0.83, colorMode: 'stripes', colorA: '#ffad85', colorB: '#00000000', colorC: '#b8a4ffcc', tintColor: '#ffffff00', shiftRed: 0.3, shiftBlue: 0.2, brightness: 1, contrast: 1, vignette: 0, detailFade: 1, backgroundColor: '#00000000', opacity: 1, fadeTop: 0.5, fadeBottom: 0.5 };
const infra = { ...common, iterations: 3, sampleGap: 0.147, tangentForce: -1.2, gradientForce: 0.5, centerX: 0.5, radialMix: 1, beams: 5, beamWidth: 1, radialStretch: 2, radialFlow: 1.91, radialSpin: -0.24, twist: 0, vortex: 0, hole: 1, colorA: '#ffffffff', colorC: '#dfeaff00', palette: 1, softness: 0.41, shiftRed: -0.7, shiftBlue: -0.59, repetition: 1.14, stripeFlow: 0.99, spread: 0.02, threshold: 0.72 };
export const KEYS = [
  { ...common, zoom: 2.1, sampleGap: 0.14, gradientForce: 0.27, centerX: 0.17, centerY: 0.95, radialMix: 0, beams: 5, beamWidth: 0.62, radialStretch: 1.46, radialFlow: 2, radialSpin: -0.3, twist: -0.19, vortex: -0.55, hole: 0.16, softness: 0.88, repetition: 3, stripeFlow: 0.56, spread: 0.16, threshold: 0.69, opacity: 0.85 },
  { ...common, zoom: 2.11, sampleGap: 0.14, gradientForce: 0.27, centerX: 0.17, centerY: 0.45, radialMix: 0, beams: 5, beamWidth: 1, radialStretch: 0.69, radialFlow: -2.07, radialSpin: -0.3, twist: -0.19, vortex: -0.55, hole: 0, softness: 0.82, repetition: 1.9, stripeFlow: 0.99, spread: 0.14, opacity: 0.85 },
  { ...common, zoom: 0.25, sampleGap: 0.147, gradientForce: 0.2, centerX: 0.5, centerY: 0.585, radialMix: 0.39, beams: 5, beamWidth: 0.84, radialStretch: 1.3, radialFlow: -2.07, radialSpin: -0.3, twist: 0.12, vortex: -0.52, hole: 1, softness: 0.55, repetition: 3.5, stripeFlow: 0.99, spread: 0.07, brightness: 0.14 },
  { ...infra, speed: 0.1, zoom: 2, centerY: 0.594 },
  { ...infra, speed: 0, zoom: 2, centerY: 1 },
].map(k => ({ ...DEFAULTS, ...k }));

const hexToRgba = h => {
  let r = h.replace('#', '');
  const dbl = s => s.split('').map(c => c + c).join('');
  r = r.length === 3 ? dbl(r) + 'ff' : r.length === 4 ? dbl(r) : r.length === 6 ? r + 'ff' : r;
  return [0, 2, 4, 6].map(i => parseInt(r.slice(i, i + 2), 16) / 255);
};
const toHex = v => Math.round(255 * Math.min(Math.max(v, 0), 1)).toString(16).padStart(2, '0');

// monotone cubic Hermite track (same tangent clamp as the original)
function track(values) {
  const n = values.length, d = values.slice(0, -1).map((v, i) => values[i + 1] - v), m = Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return { values, m };
}
function evalTrack({ values: e, m: t }, x) {
  const o = e.length - 1, a = Math.min(Math.max(x, 0), o), i = Math.min(Math.floor(a), o - 1), n = a - i, l = n * n, s = l * n;
  return (2 * s - 3 * l + 1) * e[i] + (s - 2 * l + n) * t[i] + (-2 * s + 3 * l) * e[i + 1] + (s - l) * t[i + 1];
}
const GEOMETRIC = new Set(['zoom', 'repetition']);
function makeInterpolator(keys) {
  const num = new Map(), col = new Map(), other = [];
  for (const k of Object.keys(keys[0])) {
    const vals = keys.map(f => f[k]);
    if (vals.every(v => typeof v === 'number')) {
      const geo = GEOMETRIC.has(k) && vals.every(v => v > 0);
      num.set(k, { tr: track(geo ? vals.map(Math.log) : vals), geo });
    } else if (vals.every(v => typeof v === 'string' && v.startsWith('#'))) {
      const rgba = vals.map(hexToRgba);
      col.set(k, [0, 1, 2, 3].map(c => track(rgba.map(v => v[c]))));
    } else other.push(k);
  }
  return x => {
    const out = { ...keys[0] };
    for (const [k, { tr, geo }] of num) { const v = evalTrack(tr, x); out[k] = geo ? Math.exp(v) : v; }
    for (const [k, trs] of col) out[k] = '#' + trs.map(t => toHex(evalTrack(t, x))).join('');
    const near = keys[Math.min(Math.max(Math.round(x), 0), keys.length - 1)];
    for (const k of other) out[k] = near[k];
    return out;
  };
}
export const interp = makeInterpolator(KEYS);

// ---------- renderer ----------
export function createRenderer(canvas, initial) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error('webgl2 unavailable');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPosition'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = n => gl.getUniformLocation(prog, n);
  const u = Object.fromEntries(['uTime', 'uRes', 'uZoom', 'uIter', 'uEps', 'uTangent', 'uGrad', 'uBright', 'uContrast', 'uBg', 'uAlpha', 'uRadial', 'uBeams', 'uStretch', 'uFlow', 'uSpinPhase', 'uBeamWidth', 'uTwist', 'uVortex', 'uHole', 'uCenter', 'uVignette', 'uColorMode', 'uColorA', 'uColorB', 'uColorC', 'uTint', 'uRepetition', 'uSoftness', 'uBandWidth', 'uShiftRed', 'uShiftBlue', 'uStripePhase', 'uStripeRadial', 'uSpread', 'uThreshold', 'uDetailFade', 'uFadeLeft', 'uFadeRight', 'uFadeTop', 'uFadeBottom', 'uPal', 'uPalM', 'uPalNorm', 'uPalSat'].map(n => [n, U(n)]));

  let x = { ...initial };
  const apply = () => {
    gl.uniform1f(u.uZoom, x.zoom); gl.uniform1f(u.uIter, x.iterations); gl.uniform1f(u.uEps, Math.max(x.sampleGap, 1e-4));
    gl.uniform1f(u.uTangent, x.tangentForce); gl.uniform1f(u.uGrad, x.gradientForce); gl.uniform1f(u.uBright, x.brightness);
    gl.uniform1f(u.uContrast, x.contrast); gl.uniform4f(u.uBg, ...hexToRgba(x.backgroundColor)); gl.uniform1f(u.uAlpha, x.opacity);
    gl.uniform1f(u.uRadial, x.radialMix); gl.uniform1f(u.uBeams, Math.round(x.beams)); gl.uniform1f(u.uStretch, x.radialStretch);
    gl.uniform1f(u.uFlow, x.radialFlow); gl.uniform1f(u.uBeamWidth, x.beamWidth); gl.uniform1f(u.uTwist, x.twist);
    gl.uniform1f(u.uVortex, x.vortex); gl.uniform1f(u.uHole, x.hole); gl.uniform2f(u.uCenter, x.centerX, x.centerY);
    gl.uniform1f(u.uVignette, x.vignette); gl.uniform1i(u.uColorMode, x.colorMode === 'stripes' ? 1 : 0);
    gl.uniform4f(u.uColorA, ...hexToRgba(x.colorA)); gl.uniform4f(u.uColorB, ...hexToRgba(x.colorB)); gl.uniform4f(u.uColorC, ...hexToRgba(x.colorC));
    gl.uniform4f(u.uTint, ...hexToRgba(x.tintColor)); gl.uniform1f(u.uRepetition, x.repetition); gl.uniform1f(u.uSoftness, x.softness);
    gl.uniform1f(u.uBandWidth, x.bandWidth); gl.uniform1f(u.uShiftRed, x.shiftRed); gl.uniform1f(u.uShiftBlue, x.shiftBlue);
    gl.uniform1f(u.uSpread, x.spread); gl.uniform1f(u.uStripeRadial, x.stripeRadial); gl.uniform1f(u.uThreshold, x.threshold);
    gl.uniform1f(u.uDetailFade, x.detailFade); gl.uniform1f(u.uFadeLeft, x.fadeLeft); gl.uniform1f(u.uFadeRight, x.fadeRight);
    gl.uniform1f(u.uFadeTop, x.fadeTop); gl.uniform1f(u.uFadeBottom, x.fadeBottom);
    gl.uniform1f(u.uPal, Math.min(Math.max(x.palette, 0), 1));
  };
  // tube palette (from the Kairo hero ribbon): R->peach, G->chrome lavender, B->periwinkle
  const PAL = ['#f7b294', '#cdc6e4', '#98aef6'].map(h => hexToRgba(h).slice(0, 3));
  gl.uniformMatrix3fv(u.uPalM, false, PAL.flat());
  gl.uniform3f(u.uPalNorm, ...[0, 1, 2].map(i => PAL[0][i] + PAL[1][i] + PAL[2][i]));
  gl.uniform1f(u.uPalSat, 1.7);
  apply();

  // clock: time only advances at `speed`; stripe + spin phases integrate their own rates over it
  let M = 0; const time = () => x.initialTime + M;
  let P = time(), stripe = P * x.stripeFlow, spin = P * x.radialSpin;
  const draw = () => {
    const t = time(), d = t - P; P = t; stripe += d * x.stripeFlow; spin += d * x.radialSpin;
    gl.uniform1f(u.uTime, t); gl.uniform1f(u.uStripePhase, stripe); gl.uniform1f(u.uSpinPhase, spin);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr)), h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  new ResizeObserver(resize).observe(canvas); resize();
  return {
    setParams(p) { x = { ...x, ...p }; apply(); },
    tick(dt) { M += dt * x.speed; draw(); },
    skip(t) { M += t; },                  // debug: jump the clock (window.swirl.skip(5))
    setTime(t) { M = t; },                // debug: set the clock
  };
}

