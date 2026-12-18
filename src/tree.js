/* Silver Fir — an independently written WebGL2 particle Christmas tree.
 * No external libraries, textures, fonts, or audio assets.
 */
(function () {
  'use strict';

  const canvas = document.getElementById('scene');
  const fallback = document.getElementById('fallback');
  if (!canvas) return;

  function showFallback(detail) {
    if (fallback) {
      if (detail) {
        const span = fallback.querySelector('span');
        if (span) span.textContent = detail;
      }
      fallback.hidden = false;
    }
    canvas.style.visibility = 'hidden';
    canvas.setAttribute('aria-hidden', 'true');
  }

  let gl = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    gl = null;
  }
  if (!gl) {
    showFallback();
    return;
  }

  // ---------------------------------------------------------------------------
  // Constants and small utilities
  // ---------------------------------------------------------------------------

  const TAU = Math.PI * 2;
  const FOV = 32 * Math.PI / 180;
  const FOV_TAN = Math.tan(FOV / 2);

  const Y_MIN = 0.12;
  const Y_MAX = 7.00;
  const TREE_RADIUS = 3.45;
  const TIER_COUNT = 18;
  const INTRO = Object.freeze({
    growDelay: 0.28,
    growDur: 2.55,
    decorStart: 3.00,
    decorDur: 1.75,
    burstAt: 1.10,
    haloStart: 4.18,
    total: 5.40
  });
  const RIBBON = Object.freeze({
    start: 0.10,
    travel: 4.50,
    fadeEnd: 5.10,
    turns: 2.15,
    segments: 140,
    ribbons: 2,
    width: 0.22
  });
  // After the tree is complete, a pair of star-originated light streams coils
  // across the sky and writes a two-line greeting with a luminous pen.
  const WISH = Object.freeze({
    delay: 0.55,
    flight: 1.55,
    write: 2.65,
    fade: 0.85,
    trail: 0.32,
    turns: 3.80,
    segments: 150,
    strands: 2,
    flightWidth: 0.0075,
    tracking: 1.0,
    space: 10,
    lineGap: 7.0
  });

  // Hershey Script Complex (scriptc.jhf) single-stroke glyphs for the
  // greeting, converted from the Hershey font data distributed by
  // kamalmostafa/hershey-fonts. Each stroke is a flat list of x,y pairs;
  // bearings are measured in font units.
  //
  // Hershey data use restriction requires this acknowledgement to travel
  // with the data: The Hershey Fonts were originally created by Dr. A. V.
  // Hershey while working at the U. S. National Bureau of Standards. The
  // format of the Font data in this distribution was originally created by
  // James Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA
  // 01821.
  const WISH_GLYPHS = {"C":{"l":-10,"r":11,"s":[[-7,-10,-8,-8,-8,-6,-7,-4,-4,-3,-1,-3,3,-4,5,-5,7,-7,8,-9,8,-11,7,-12,5,-12,2,-11,-1,-8,-3,-5,-5,-1,-6,3,-6,6,-5,8,-2,9,0,9,3,8,5,6,6,4,6,2,5,0,3,0,1,1,0,3],[5,-12,3,-11,0,-8,-2,-5,-4,-1,-5,3,-5,6,-4,8,-2,9]]},"M":{"l":-14,"r":14,"s":[[0,-12,-4,-3,-7,3,-9,6,-11,8,-13,9,-15,9,-16,8,-16,6,-15,5,-14,6,-15,7],[0,-12,-2,-5,-3,-1,-4,4,-4,8,-2,9],[0,-12,-1,-8,-2,-3,-3,4,-3,8,-2,9],[9,-12,5,-3,0,6,-2,9],[9,-12,7,-5,6,-1,5,4,5,8,7,9,8,9,10,8,12,6],[9,-12,8,-8,7,-3,6,4,6,8,7,9]]},"a":{"l":-7,"r":9,"s":[[3,3,2,1,0,0,-2,0,-4,1,-5,2,-6,4,-6,6,-5,8,-3,9,-1,9,1,8,2,6],[-2,0,-4,2,-5,4,-5,7,-3,9],[4,0,2,6,2,8,4,9,6,8,7,7,9,4],[5,0,3,6,3,8,4,9]]},"e":{"l":-6,"r":6,"s":[[-3,7,-1,6,0,5,1,3,1,1,0,0,-1,0,-3,1,-4,2,-5,4,-5,6,-4,8,-2,9,1,9,4,7,6,4],[-1,0,-3,2,-4,4,-4,7,-2,9]]},"h":{"l":-6,"r":9,"s":[[-6,4,-4,1,-2,-3],[1,-12,-6,9],[2,-12,-5,9],[-3,3,-1,1,1,0,2,0,4,1,4,3,3,6,3,8,4,9],[2,0,3,1,3,3,2,6,2,8,4,9,6,8,7,7,9,4]]},"i":{"l":-4,"r":4,"s":[[1,-6,0,-5,1,-4,2,-5,1,-6],[-1,0,-3,6,-3,8,-1,9,1,8,2,7,4,4],[0,0,-2,6,-2,8,-1,9]]},"m":{"l":-13,"r":12,"s":[[-13,4,-11,1,-9,0,-7,1,-7,3,-9,9],[-9,0,-8,1,-8,3,-10,9],[-7,3,-5,1,-3,0,-2,0,0,1,0,3,-2,9],[-2,0,-1,1,-1,3,-3,9],[0,3,2,1,4,0,5,0,7,1,7,3,6,6,6,8,7,9],[5,0,6,1,6,3,5,6,5,8,7,9,9,8,10,7,12,4]]},"r":{"l":-6,"r":8,"s":[[-6,4,-4,1,-2,0,0,1,0,3,-2,9],[-2,0,-1,1,-1,3,-3,9],[0,3,2,1,4,0,5,0,4,3],[4,0,4,3,5,5,6,5,8,4]]},"s":{"l":-4,"r":8,"s":[[-4,4,-2,1,-1,-1,-1,1,2,3,3,5,3,7,2,8,0,9],[-1,1,1,3,2,5,2,7,0,9],[-4,8,-2,9,3,9,6,7,8,4]]},"t":{"l":-4,"r":4,"s":[[-4,4,-2,1,0,-3],[3,-12,-3,6,-3,8,-1,9,1,8,2,7,4,4],[4,-12,-2,6,-2,8,-1,9],[-2,-4,4,-4]]},"y":{"l":-7,"r":9,"s":[[-4,0,-6,6,-6,8,-4,9,-3,9,-1,8,1,6,3,3],[-3,0,-5,6,-5,8,-4,9],[4,0,-2,18],[5,0,2,9,0,14,-2,18,-3,20,-5,21,-6,20,-6,18,-5,15,-3,13,0,11,4,9,7,7,9,4]]}};

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth01(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function haloStrength(anim) {
    if (!anim || anim.phase !== 'growing') return 0;
    return smooth01((anim.elapsed - INTRO.haloStart) / 0.30) *
      (1 - smooth01((anim.elapsed - 4.56) / 0.12));
  }
  function wishTimeline(anim) {
    if (!anim || anim.phase !== 'ready') return null;
    const t = Math.max(0, Number(anim.greetElapsed) || 0);
    const flightT = t - WISH.delay;
    const flightHead = clamp(flightT / WISH.flight, 0, 1);
    const flightFade = 1 - smooth01((flightT - WISH.flight) / WISH.fade);
    const flightGain = smooth01(flightT / 0.18) * flightFade;
    const write = clamp((flightT - WISH.flight) / WISH.write, 0, 1);
    return { flightHead, flightFade, flightGain, write, writing: write > 0 && write < 1 };
  }

  // Deterministic PRNG (mulberry32). Fixed seed keeps the tree identical on reload.
  let seed = 0x5eedc0de;
  function rnd() {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rr(a, b) { return a + (b - a) * rnd(); }
  function gauss() {
    // Sum of three uniforms: sd ~0.58, useful as a soft, bounded gaussian-ish spread.
    return (rnd() + rnd() + rnd() - 1.5) * 1.1547;
  }

  function vNorm(v) {
    const l = Math.hypot(v[0], v[1], v[2]);
    if (l < 1e-7) return [0, 1, 0];
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function vCross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }
  function vDist(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }
  function bez(p0, p1, p2, s) {
    const a = 1 - s;
    const b = a * a, c = 2 * a * s, d = s * s;
    return [
      b * p0[0] + c * p1[0] + d * p2[0],
      b * p0[1] + c * p1[1] + d * p2[1],
      b * p0[2] + c * p1[2] + d * p2[2]
    ];
  }
  function bezTangent(p0, p1, p2, s) {
    const a = 1 - s;
    return [
      2 * a * (p1[0] - p0[0]) + 2 * s * (p2[0] - p1[0]),
      2 * a * (p1[1] - p0[1]) + 2 * s * (p2[1] - p1[1]),
      2 * a * (p1[2] - p0[2]) + 2 * s * (p2[2] - p1[2])
    ];
  }
  function frameAt(p0, p1, p2, s) {
    const p = bez(p0, p1, p2, s);
    const T = vNorm(bezTangent(p0, p1, p2, s));
    let side = vCross([0, 1, 0], T);
    if (Math.hypot(side[0], side[1], side[2]) < 1e-5) side = [1, 0, 0];
    else side = vNorm(side);
    const normal = vNorm(vCross(T, side));
    return { p, T, side, normal };
  }

  // Matrix helpers (column-major, as WebGL expects).
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }
  function lookAt(eye, target, up) {
    const z = vNorm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const x = vNorm(vCross(up, z));
    const y = vCross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
      -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
      -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
      1
    ]);
  }
  function matMul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] =
          a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] +
          a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }
  function projectUv(m, x, y, z) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const iw = w === 0 ? 1 : 1 / w;
    const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) * iw;
    const ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) * iw;
    return [nx * 0.5 + 0.5, ny * 0.5 + 0.5];
  }

  // The silhouette of the fir, used by the garlands, lights and ornaments as well.
  function outerRadius(y) {
    const u = clamp((y - Y_MIN) / (Y_MAX - Y_MIN), 0, 1);
    return TREE_RADIUS * Math.pow(1 - u, 0.92);
  }
  function delayForY(y) {
    return clamp(0.02 + 0.82 * clamp((y - 0.0) / 7.1, 0, 1), 0, 0.9);
  }

  // ---------------------------------------------------------------------------
  // GLSL
  // ---------------------------------------------------------------------------

  const VS_QUAD = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FS_BACKGROUND = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uTime;
uniform float uReveal;
uniform float uAspect;
uniform vec2 uCenter;
uniform vec2 uBase;
uniform float uHorizon;
uniform float uWake;
uniform float uIntro;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + 11.3;
    a *= 0.5;
  }
  return v;
}
float fbm2(vec2 p) {
  float v = 0.5 * noise(p);
  p = p * 2.03 + 11.3;
  return v + 0.25 * noise(p);
}
float ridge1(float x, float seed) {
  float a = fbm(vec2(x * 0.85 + seed, 1.7 + seed));
  float b = noise(vec2(x * 2.3 - seed * 1.4, 8.4 + seed));
  float c = noise(vec2(x * 6.1 + seed * 2.0, 3.2));
  return a * 0.62 + b * 0.28 + c * 0.10;
}
float frostVeins(vec2 p) {
  float a = abs(noise(p + vec2(2.4, 7.1)) * 2.0 - 1.0);
  float b = abs(noise(p * 2.07 + vec2(9.3, 1.8)) * 2.0 - 1.0);
  float ridges = a * 0.70 + b * 0.40;
  return pow(clamp(1.0 - ridges, 0.0, 1.0), 5.0);
}
float starLayer(vec2 uv, float scale, float density, float seed, float t) {
  vec2 g = uv * scale;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id + seed);
  if (h < 1.0 - density) return 0.0;
  vec2 o = (vec2(hash21(id + seed + 3.1), hash21(id + seed + 7.7)) - 0.5) * 0.64;
  vec2 d2 = f - o;
  float d = length(d2);
  float tw = 0.55 + 0.45 * sin(t * (0.5 + h * 2.0) + h * 60.0 + seed);
  float core = smoothstep(0.060, 0.0, d) * tw;
  // The brightest stars get a faint four-point cross so they keep some
  // sparkle through the bloom pass instead of reading as plain dots.
  float big = smoothstep(0.955, 0.997, h) * tw;
  vec2 r = abs(d2);
  float crossRay = exp(-r.y * 75.0) * exp(-r.x * 2.2) + exp(-r.x * 75.0) * exp(-r.y * 2.2);
  return core + big * crossRay * 0.80;
}
vec3 auroraCurtain(vec2 p, float t, float seed, float baseY, float amp, float decay, vec3 cLow, vec3 cMid, vec3 cHigh, float gain) {
  float x = p.x * uAspect;
  float drift = t * 0.020;
  float w1 = sin(x * (1.15 + seed * 0.14) + t * 0.045 + seed * 2.4);
  float w2 = sin(x * 2.65 - t * 0.040 + seed * 1.3);
  float w3 = fbm2(vec2(x * 1.8 + seed * 4.0 - drift * 2.0, 5.2 + seed)) * 1.25;
  float lower = baseY + amp * (0.62 * w1 + 0.28 * w2 + 0.55 * (w3 - 0.5));
  float above = p.y - lower;
  float lowerCut = smoothstep(-0.022, 0.018, above);
  float upperFade = exp(-max(above, 0.0) * decay);
  float vertEnv = lowerCut * upperFade;

  // Tall, silky vertical solar rays: bright ionization striations rising
  // straight up from the glowing hem.
  float rayX = x * (23.0 + seed * 4.5) + sin(x * 3.4 + t * 0.29) * 2.6 + t * (0.26 - seed * 0.06) - seed * 7.0;
  float ray1 = pow(0.5 + 0.5 * sin(rayX + noise(vec2(x * 5.0 + t * 0.11, seed * 3.7)) * 4.8), 2.4);
  float ray2 = pow(0.5 + 0.5 * sin(rayX * 2.2 - t * 0.30 + above * 17.0), 2.0);
  float folds = smoothstep(0.18, 0.62, fbm2(vec2(x * 3.0 - t * 0.04 + seed, above * 2.8 + seed * 4.0)));
  float rays = (0.20 + 0.80 * ray1) * (0.42 + 0.58 * ray2) * (0.35 + 0.65 * folds);

  // Colour climbs with altitude: emerald hem -> glacial cyan -> violet veil.
  float hN = clamp(above / 0.26, 0.0, 1.0);
  vec3 col = mix(cLow, cMid, smoothstep(0.05, 0.36, hN));
  col = mix(col, cHigh, smoothstep(0.30, 0.80, hN));
  float hem = exp(-pow((above - 0.012) * 52.0, 2.0)) * 0.85;

  float envX = smoothstep(0.0, 0.18, p.x) * smoothstep(1.0, 0.80, p.x);
  float gaps = smoothstep(0.20, 0.56, noise(vec2(x * 0.80 + seed * 5.0, t * 0.015 + seed * 2.0)));
  return (col + cLow * hem) * vertEnv * rays * envX * (0.35 + 0.65 * gaps) * gain;
}
vec3 upperSky(vec2 p, float t) {
  float x = p.x * uAspect;
  float h = p.y - uHorizon;
  vec3 c = mix(vec3(0.0060, 0.0120, 0.0320), vec3(0.0005, 0.0014, 0.0052), smoothstep(0.0, max(1.0 - uHorizon, 0.05), h));
  c += vec3(0.0110, 0.0220, 0.0440) * exp(-max(h, 0.0) * 10.0);
  c += vec3(0.0060, 0.0025, 0.0150) * smoothstep(0.40, 0.96, p.y);

  // faint milky band behind the tree
  float band = exp(-pow((p.x * 1.05 + (p.y - 0.55) * 0.62 - 0.55) / 0.22, 2.0));
  float neb = fbm2(vec2(x * 2.2 + 0.5, p.y * 3.6)) * 1.25;
  float dust = smoothstep(0.34, 0.64, fbm2(vec2(x * 5.2 + 4.0, p.y * 6.4)) * 1.25);
  c += vec3(0.0075, 0.0100, 0.0250) * band * (0.35 + 0.65 * neb) * (1.0 - 0.58 * dust) * smoothstep(0.0, 0.14, h);

  // stars, three scales + finest dust in the band
  vec2 suv = vec2(x, p.y);
  float starMask = smoothstep(0.0, 0.06, h) * (0.72 + 0.28 * band);
  float stars =
    starLayer(suv, 78.0, 0.050, 0.7, t) * 0.95 +
    starLayer(suv, 147.0, 0.042, 4.3, t) * 0.62 +
    starLayer(suv, 34.0, 0.032, 9.1, t) * 1.18 +
    starLayer(suv, 230.0, 0.045, 13.7, t) * 0.34 * band;
  c += vec3(0.42, 0.56, 0.90) * stars * 0.86 * starMask;

  // aurora curtains
  vec3 aur = auroraCurtain(p, t, 0.7, 0.715, 0.078, 3.5,
    vec3(0.026, 0.560, 0.350), vec3(0.018, 0.205, 0.540), vec3(0.140, 0.050, 0.310), 1.78);
  aur += auroraCurtain(p, t, 2.6, 0.845, 0.050, 3.3,
    vec3(0.015, 0.125, 0.310), vec3(0.065, 0.068, 0.350), vec3(0.210, 0.058, 0.330), 1.10);
  aur += auroraCurtain(p, t, 4.4, 0.895, 0.042, 4.0,
    vec3(0.130, 0.030, 0.300), vec3(0.045, 0.060, 0.420), vec3(0.280, 0.060, 0.360), 0.62);
  c += aur * (0.26 + 0.74 * smoothstep(0.12, 1.0, uReveal)) * (1.0 + 0.46 * uWake);

  // thin horizon glow
  c += vec3(0.017, 0.040, 0.068) * exp(-max(h, 0.0) * 24.0);

  // soft blue aura around the tree's center (screen-space, subtle)
  vec2 cp = (p - uCenter) * vec2(uAspect, 1.0);
  c += vec3(0.006, 0.012, 0.028) * exp(-dot(cp, cp) * 8.0) * (0.6 + 0.4 * min(uReveal, 1.0));

  // Arctic fjord mountains: tall snow-dusted peaks on the flanks, with a low
  // open glacial valley behind the tree so the crown never fights the skyline.
  float flank = abs(x - uAspect * 0.5);
  float valleyMask = smoothstep(0.16, 0.55, flank);
  float rA = ridge1(x * 0.75 + 1.7, 3.1);
  float rA2 = ridge1(x * 2.7 + 9.7, 2.4);
  float h1 = 0.006 + 0.020 * rA + valleyMask * (0.018 + 0.195 * smoothstep(0.26, 0.80, rA) + 0.012 * rA2);
  float edge1 = uHorizon + h1;
  float maskFar = 1.0 - smoothstep(edge1 - 0.0015, edge1 + 0.0015, p.y);
  float insideFar = clamp((edge1 - p.y) / max(h1, 0.001), 0.0, 1.0);
  vec3 farCol = mix(vec3(0.015, 0.028, 0.054), vec3(0.0030, 0.0065, 0.0150), smoothstep(0.0, 0.60, insideFar));
  float snow = fbm2(vec2(x * 5.0 + 2.0, p.y * 24.0 + 7.0)) * 1.25;
  float snowMask = smoothstep(0.46, 0.72, snow) * (1.0 - smoothstep(0.0, 0.42, insideFar)) * smoothstep(0.018, 0.050, h1);
  farCol = mix(farCol, vec3(0.090, 0.138, 0.196) + vec3(0.020, 0.060, 0.060) * snow, snowMask * 0.74);
  c = mix(c, farCol, maskFar * smoothstep(uHorizon - 0.003, uHorizon + 0.003, p.y));

  float rB = ridge1(x * 1.55 + 4.2, 5.5);
  float h2 = 0.004 + 0.010 * rB + valleyMask * (0.012 + 0.105 * smoothstep(0.28, 0.80, rB));
  float edge2 = uHorizon + h2;
  float maskNear = 1.0 - smoothstep(edge2 - 0.0015, edge2 + 0.0015, p.y);
  float insideNear = clamp((edge2 - p.y) / max(h2, 0.001), 0.0, 1.0);
  vec3 nearCol = mix(vec3(0.011, 0.020, 0.038), vec3(0.0018, 0.0035, 0.0090), smoothstep(0.0, 0.55, insideNear));
  nearCol += vec3(0.011, 0.024, 0.040) * (1.0 - smoothstep(0.0, 0.12, insideNear)) * smoothstep(0.40, 0.75, noise(vec2(x * 7.0, p.y * 30.0)));
  c = mix(c, nearCol, maskNear * smoothstep(uHorizon - 0.003, uHorizon + 0.003, p.y));

  // dark pine forest along the far shore
  float pineU = x * 31.0 + 1.3;
  float pine = abs(fract(pineU + 0.38 * noise(vec2(x * 2.0, 8.0))) - 0.5);
  float pineAmp = 0.55 + 0.45 * noise(vec2(x * 4.0 + 2.0, 4.0));
  float pineH = 0.004 + 0.026 * (1.0 - pine * 2.0) * pineAmp;
  pineH = max(pineH, 0.003);
  float maskPine = 1.0 - smoothstep(uHorizon + pineH - 0.0008, uHorizon + pineH + 0.0008, p.y);
  c = mix(c, vec3(0.0035, 0.0065, 0.0135), maskPine * smoothstep(uHorizon - 0.002, uHorizon + 0.001, p.y));

  return c;
}
// The lake only needs the broad mood of the sky: a darker gradient, a couple
// of stars and the main aurora bands. It does not need mountain ridges, pines
// or the third faint curtain, which are many times more expensive and become
// invisible after the water's ripple and darkening.
vec3 auroraLite(vec2 p, float t, float seed, float baseY, float amp, float decay, vec3 cLow, vec3 cMid, vec3 cHigh, float gain) {
  float x = p.x * uAspect;
  float w1 = sin(x * (1.15 + seed * 0.14) + t * 0.045 + seed * 2.4);
  float w2 = sin(x * 2.65 - t * 0.040 + seed * 1.3);
  float w3 = noise(vec2(x * 1.8 + seed * 4.0 - t * 0.040, 5.2 + seed));
  float lower = baseY + amp * (0.62 * w1 + 0.28 * w2 + 0.55 * (w3 - 0.5));
  float above = p.y - lower;
  float lowerCut = smoothstep(-0.022, 0.018, above);
  float upperFade = exp(-max(above, 0.0) * decay);
  float rayX = x * (23.0 + seed * 4.5) + sin(x * 3.4 + t * 0.29) * 2.6 + t * (0.26 - seed * 0.06) - seed * 7.0;
  float ray1 = pow(0.5 + 0.5 * sin(rayX + noise(vec2(x * 5.0 + t * 0.11, seed * 3.7)) * 4.8), 2.4);
  float ray2 = pow(0.5 + 0.5 * sin(rayX * 2.2 - t * 0.30 + above * 17.0), 2.0);
  float folds = smoothstep(0.18, 0.62, fbm2(vec2(x * 3.0 - t * 0.04 + seed, above * 2.8 + seed * 4.0)));
  float rays = (0.20 + 0.80 * ray1) * (0.42 + 0.58 * ray2) * (0.35 + 0.65 * folds);
  float hN = clamp(above / 0.26, 0.0, 1.0);
  vec3 col = mix(cLow, cMid, smoothstep(0.05, 0.36, hN));
  col = mix(col, cHigh, smoothstep(0.30, 0.80, hN));
  float hem = exp(-pow((above - 0.012) * 52.0, 2.0)) * 0.85;
  float envX = smoothstep(0.0, 0.18, p.x) * smoothstep(1.0, 0.80, p.x);
  float gaps = smoothstep(0.18, 0.64, noise(vec2(x * 0.80 + seed * 5.0, t * 0.015 + seed * 2.0)));
  return (col + cLow * hem) * lowerCut * upperFade * rays * envX * (0.35 + 0.65 * gaps) * gain;
}
vec3 lakeSky(vec2 p, float t) {
  float x = p.x * uAspect;
  float h = p.y - uHorizon;
  vec3 c = mix(vec3(0.0060, 0.0120, 0.0320), vec3(0.0005, 0.0014, 0.0052), smoothstep(0.0, max(1.0 - uHorizon, 0.05), h));
  c += vec3(0.0110, 0.0220, 0.0440) * exp(-max(h, 0.0) * 10.0);
  c += vec3(0.0060, 0.0025, 0.0150) * smoothstep(0.40, 0.96, p.y);
  float band = exp(-pow((p.x * 1.05 + (p.y - 0.55) * 0.62 - 0.55) / 0.22, 2.0));
  float neb = fbm2(vec2(x * 2.2 + 0.5, p.y * 3.6));
  c += vec3(0.0075, 0.0100, 0.0250) * band * (0.35 + 0.65 * neb) * smoothstep(0.0, 0.14, h);
  vec2 suv = vec2(x, p.y);
  float starMask = smoothstep(0.0, 0.06, h) * (0.72 + 0.28 * band);
  float stars =
    starLayer(suv, 78.0, 0.050, 0.7, t) * 0.95 +
    starLayer(suv, 34.0, 0.032, 9.1, t) * 1.18;
  c += vec3(0.42, 0.56, 0.90) * stars * 0.86 * starMask;
  c += auroraLite(p, t, 0.7, 0.715, 0.078, 3.5,
    vec3(0.026, 0.560, 0.350), vec3(0.018, 0.205, 0.540), vec3(0.140, 0.050, 0.310), 1.78);
  c += auroraLite(p, t, 2.6, 0.845, 0.050, 3.3,
    vec3(0.015, 0.125, 0.310), vec3(0.065, 0.068, 0.350), vec3(0.210, 0.058, 0.330), 1.10);
  c += vec3(0.017, 0.040, 0.068) * exp(-max(h, 0.0) * 24.0);
  return c;
}
void main() {
  vec2 uv = vUv;
  vec3 c;
  if (uv.y >= uHorizon) {
    c = upperSky(uv, uTime);
  } else {
    float below = uHorizon - uv.y;
    float rip1 = sin(uv.x * 18.0 + below * 95.0 + uTime * 0.55 + sin(uv.x * 6.5 + uTime * 0.17) * 1.6);
    float rip2 = sin(uv.x * 43.0 - below * 170.0 - uTime * 0.85);
    float rip3 = sin(uv.x * 9.0 + below * 58.0 + uTime * 0.37 + 2.1);
    vec2 ruv = vec2(
      uv.x + (rip1 * 0.0024 + rip2 * 0.0010 + rip3 * 0.0016) * (0.35 + below * 1.8) / max(uAspect, 0.5),
      max(uHorizon + 0.001, uHorizon + below + (rip1 * 0.0007 + rip2 * 0.0004) * (0.4 + below * 2.0))
    );
    vec3 refl = lakeSky(ruv, uTime);
    float fres = 0.30 + 0.22 * exp(-below * 8.0);
    c = refl * vec3(0.22, 0.30, 0.46) * fres;
    c *= 1.0 - 0.35 * smoothstep(0.05, 0.45, below);
    c += vec3(0.004, 0.009, 0.020) * exp(-below * 5.0);
    float streaks = pow(0.5 + 0.5 * sin(uv.x * 23.0 + below * 60.0 + uTime * 0.25 + sin(uv.x * 5.0 + uTime * 0.14) * 2.0), 8.0);
    c += vec3(0.006, 0.012, 0.024) * streaks * 0.28 * smoothstep(0.02, 0.35, below);
    c += vec3(0.012, 0.024, 0.042) * exp(-below * 55.0);
    // Snow island under the tree, with a soft bite taken out of the lake.
    vec2 gp = vec2((uv.x - uBase.x) * uAspect / 0.46, (uv.y - (uBase.y + 0.002)) / 0.094);
    float rimNoise = fbm2(vec2(uv.x * 11.0 * uAspect, uv.y * 19.0 + 2.0)) * 1.25;
    float islandR = length(gp) + (rimNoise - 0.5) * 0.26;
    float island = 1.0 - smoothstep(0.60, 1.02, islandR);
    float snowFine = fbm2(uv * vec2(42.0 * uAspect, 95.0) + vec2(2.0, 7.0)) * 1.25;
    float snowLarge = fbm2(uv * vec2(9.0 * uAspect, 22.0) + vec2(5.0, 1.0)) * 1.25;
    vec3 snowCol = mix(vec3(0.012, 0.020, 0.038), vec3(0.050, 0.070, 0.110), 0.30 + 0.55 * snowFine);
    snowCol += vec3(0.045, 0.070, 0.118) * (0.28 + 0.55 * snowLarge) * exp(-islandR * islandR * 1.8);
    snowCol *= 0.75 + 0.25 * smoothstep(0.20, 0.90, uReveal);
    c = mix(c, snowCol, island * smoothstep(0.10, 0.75, uReveal));
    if (uIntro >= 0.0) {
      vec2 fp = (uv - uBase) * vec2(uAspect, 2.2);
      float spread = smoothstep(0.0, 2.65, uIntro);
      float fade = 1.0 - smoothstep(3.55, 5.15, uIntro);
      float reach = 0.06 + 0.55 * spread;
      float inside = 1.0 - smoothstep(reach * 0.86, reach, length(fp));
      float veins = frostVeins(fp * 12.0 + vec2(4.0, 12.0));
      float sparkle = smoothstep(0.76, 0.95, noise(fp * 62.0 + vec2(13.0, 7.0))) * veins;
      vec3 frostCol = mix(vec3(0.26, 0.55, 0.98), vec3(0.82, 0.95, 1.08),
        clamp(veins * 1.25 + sparkle * 0.55, 0.0, 1.0));
      float frost = clamp(veins * 0.95 + sparkle * 0.6, 0.0, 1.0) * inside * fade;
      c = mix(c, frostCol, frost * 0.52);
      c += vec3(0.40, 0.66, 1.00) * sparkle * inside * fade * 0.15;
    }
  }
  c *= mix(0.24, 1.0, smoothstep(0.0, 0.78, uReveal));
  outColor = vec4(max(c, 0.0), 1.0);
}`;

  const VS_PARTICLE = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;
layout(location = 2) in float aSize;
layout(location = 3) in float aType;
layout(location = 4) in float aPhase;
layout(location = 5) in float aDelay;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uReveal;
uniform float uGrow;
uniform float uAmbient;
uniform float uFx;
uniform float uIntro;
uniform float uPxPerUnit;
uniform float uMaxPoint;
uniform float uMirror;
uniform float uClipGround;
out vec3 vColor;
out float vType;
out float vPhase;
out float vShow;
out float vFrost;
const float TAU = 6.28318530718;

void main() {
  vec3 pos = aPos;
  float reveal = 0.0;
  float tw = 1.0;
  int type = int(aType + 0.5);

  bool lakeSpark = (type == 0 || type == 1) && aPos.y < 0.14 && length(aPos.xz) > 0.55;
  if (uFx > 0.5) {
    reveal = 1.0;
  } else if (lakeSpark) {
    reveal = smoothstep(0.0, 0.5, uAmbient);
    tw = 0.86 + 0.14 * sin(uTime * 0.6 + aPhase * TAU);
  } else if (type == 5) {
    // Snow: slow fall, slight lateral drift; wraps vertically forever.
    float sp = 0.17 + aPhase * 0.32;
    pos.y = mod(aPos.y - uTime * sp, 10.9) - 0.8;
    pos.x += sin(uTime * 0.19 + aPhase * 42.0) * 0.42;
    pos.z += cos(uTime * 0.16 + aPhase * 23.0) * 0.22;
    reveal = smoothstep(0.0, 0.45, uAmbient);
    tw = 0.86 + 0.14 * sin(uTime * 0.8 + aPhase * TAU);
  } else if (type == 10) {
    // Tiny far snow, moving slower across the sky.
    float sp = 0.10 + aPhase * 0.18;
    pos.y = mod(aPos.y - uTime * sp, 11.5) - 1.2;
    pos.x += sin(uTime * 0.12 + aPhase * 37.0) * 0.22;
    pos.z += cos(uTime * 0.10 + aPhase * 19.0) * 0.12;
    reveal = smoothstep(0.0, 0.50, uAmbient);
    tw = 0.82 + 0.18 * sin(uTime * 0.6 + aPhase * TAU);
  } else if (type == 11) {
    // Large, defocused bokeh flakes close to the camera.
    float sp = 0.30 + aPhase * 0.38;
    pos.y = mod(aPos.y - uTime * sp, 11.8) - 1.0;
    pos.x += sin(uTime * 0.19 + aPhase * 51.0) * 0.55;
    pos.z += cos(uTime * 0.16 + aPhase * 29.0) * 0.35;
    reveal = smoothstep(0.0, 0.55, uAmbient);
    tw = 0.90 + 0.10 * sin(uTime * 0.55 + aPhase * TAU);
  } else if (type == 12) {
    // Slowly rising, breathing low mist puffs around the trunk.
    float sp = 0.020 + aPhase * 0.032;
    pos.y = mod(aPos.y + uTime * sp, 2.8) - 0.06;
    pos.x += sin(uTime * 0.07 + aPhase * 21.0) * 0.55;
    pos.z += cos(uTime * 0.055 + aPhase * 17.0) * 0.30;
    reveal = smoothstep(0.0, 0.55, uAmbient);
    tw = 0.78 + 0.22 * sin(uTime * 0.35 + aPhase * TAU);
  } else if (type == 8) {
    // Warm dust motes lifting around the tree.
    float sp = 0.045 + aPhase * 0.060;
    pos.y = mod(aPos.y + uTime * sp, 8.4) - 0.4;
    pos.x += sin(uTime * 0.27 + aPhase * 31.0) * 0.24;
    pos.z += cos(uTime * 0.21 + aPhase * 19.0) * 0.18;
    reveal = smoothstep(0.35, 0.9, uReveal);
    tw = 0.64 + 0.36 * sin(uTime * 1.2 + aPhase * TAU);
  } else {
    // The whole tree breathes very gently. Upper branches move a little more.
    float yn = clamp(pos.y / 7.3, 0.0, 1.0);
    pos.x += sin(uTime * 0.37 + yn * 1.2) * 0.024 * yn;
    pos.z += cos(uTime * 0.31 + yn * 0.9) * 0.016 * yn;
    if (type == 3) {
      pos.x += sin(uTime * 0.9 + aPhase * TAU) * 0.012;
      pos.z += cos(uTime * 0.75 + aPhase * TAU) * 0.008;
    }
    if (type == 0 || type == 7) {
      // The aurora condenses the crown from above while lake mist raises the
      // trunk and lower limbs. The two ragged fronts meet around mid-tree.
      float wobble = 0.11 * sin(pos.x * 1.7 + uTime * 0.65) + 0.06 * sin(pos.z * 2.1 - uTime * 0.45);
      float fy = pos.y + wobble;
      float grow = clamp(uGrow, 0.0, 1.0);
      float topFront = mix(7.55, 3.55, grow);
      float botFront = mix(-0.95, 4.15, grow);
      float topReveal = smoothstep(topFront - 0.20, topFront + 0.20, fy);
      float botReveal = 1.0 - smoothstep(botFront - 0.20, botFront + 0.20, fy);
      reveal = mix(botReveal, topReveal, step(3.85, pos.y));
    } else {
      reveal = smoothstep(aDelay, aDelay + 0.16, uReveal);
    }
    float amp = 0.18;
    float spd = 0.8;
    if (type == 1) { amp = 0.58; spd = 1.35; }
    else if (type == 2) { amp = 0.28; spd = 0.9; }
    else if (type == 3) { amp = 0.16; spd = 0.7; }
    else if (type == 4) { amp = 0.36; spd = 1.15; }
    else if (type == 6) { amp = 0.22; spd = 0.8; }
    else if (type == 7) { amp = 0.10; spd = 0.6; }
    tw = 1.0 + amp * sin(uTime * spd + aPhase * TAU + pos.y * 1.3);
  }

  if (uClipGround > 0.5 && pos.y < 0.0) reveal = 0.0;
  if (uMirror > 0.5) pos.y = -pos.y;

  // Far-side particles are intentionally dimmer; with additive light this
  // gives a readable sense of volume without sorting or a depth buffer.
  float depth = 1.0;
  if (type == 0 || type == 1 || type == 2 || type == 3 || type == 4 || type == 7) {
    vec3 rel = pos - vec3(0.0, 3.6, 0.0);
    float front = dot(rel, normalize(uCamPos - vec3(0.0, 3.6, 0.0)));
    depth = mix(0.56, 1.0, smoothstep(-2.5, 2.2, front));
  }

  float frost = 0.0;
  if (uFx < 0.5 && uIntro >= 0.0 && !lakeSpark) {
    if (type == 0 || type == 7) {
      frost = sin(clamp(reveal, 0.0, 1.0) * 3.14159265);
    } else if (type == 2 || type == 3 || type == 4 || type == 9) {
      float thaw = clamp((uReveal - aDelay) / 0.55, 0.0, 1.0);
      frost = (1.0 - smoothstep(0.10, 0.85, thaw)) * step(aDelay, uReveal);
    }
  }

  vColor = aColor * tw * depth;
  vType = aType;
  vPhase = aPhase;
  vShow = reveal;
  vFrost = clamp(frost, 0.0, 1.0);

  vec4 vp = uViewProj * vec4(pos, 1.0);
  gl_Position = vp;
  float ps = aSize * uPxPerUnit / max(vp.w, 0.5);
  if (reveal <= 0.001 || vp.w <= 0.01) {
    // Push unseen points outside the clip volume. A zero point size is not
    // enough: some GL implementations clamp it up to one pixel, and the solid
    // pass would otherwise stamp black fragments into the scene.
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
  } else {
    gl_PointSize = clamp(max(ps * (0.72 + 0.28 * smoothstep(0.0, 0.45, reveal)), 1.0), 0.0, uMaxPoint);
  }
}`;

  const FS_PARTICLE = `#version 300 es
precision highp float;
in vec3 vColor;
in float vType;
in float vPhase;
in float vShow;
in float vFrost;
uniform float uTime;
uniform float uSolid;
out vec4 outColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);
  int type = int(vType + 0.5);
  if (uSolid > 0.5) {
    if (type != 2 && type != 3 && type != 7 && type != 9) discard;
  } else {
    if (type == 2 || type == 3 || type == 7 || type == 9) discard;
  }
  vec3 col = vec3(0.0);

  if (type == 0 || type == 7 || type == 8) {
    float core = exp(-r2 * 7.5);
    float halo = exp(-r2 * 2.4);
    col = vColor * (core * 1.05 + halo * 0.15);
    col *= smoothstep(1.0, 0.82, r);
  } else if (type == 1) {
    // Four-point glint with a small diagonal cross.
    float core = exp(-r2 * 9.0);
    vec2 a = abs(uv);
    float ray1 = exp(-a.y * 15.0) * exp(-a.x * 2.25);
    float ray2 = exp(-a.x * 15.0) * exp(-a.y * 2.25);
    vec2 d = vec2((uv.x + uv.y) * 0.70710678, (uv.x - uv.y) * 0.70710678);
    float ray3 = exp(-abs(d.y) * 24.0) * exp(-abs(d.x) * 4.2) + exp(-abs(d.x) * 24.0) * exp(-abs(d.y) * 4.2);
    col = vColor * (core * 1.2 + (ray1 + ray2) * 0.62 + ray3 * 0.26);
    col *= smoothstep(1.0, 0.86, r);
  } else if (type == 2) {
    // Little metallic gold bead.
    float z = sqrt(max(0.0, 1.0 - r2));
    vec3 n = vec3(uv.x, -uv.y, z);
    vec3 l = normalize(vec3(-0.42, 0.62, 0.66));
    float diff = 0.38 + 0.62 * max(dot(n, l), 0.0);
    float spec = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 46.0);
    float rim = pow(1.0 - z, 2.4);
    col = vColor * (0.38 * diff + 0.20 * rim) + vec3(1.0, 0.88, 0.58) * spec * 2.0;
    col += vColor * exp(-r2 * 24.0) * 0.65;
    col *= smoothstep(1.0, 0.86, r);
  } else if (type == 3) {
    // Velvet rose bloom: six interleaved whorls of cupped petals around a dark spiral heart.
    vec2 p = vec2(uv.x, -uv.y);
    float ca = cos(vPhase), sa = sin(vPhase);
    p = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
    float tw = 0.34 * length(p);
    float tc = cos(tw), ts = sin(tw);
    p = vec2(tc * p.x - ts * p.y, ts * p.x + tc * p.y);
    vec3 rose = vec3(0.0);
    float cover = 0.0;

    for (int L = 0; L < 6; L++) {
      float count = (L == 0) ? 8.0 : (L == 1) ? 8.0 : (L == 2) ? 7.0 : (L == 3) ? 6.0 : (L == 4) ? 5.0 : 4.0;
      float baseAng = 0.15 + float(L) * 0.37;
      float r0 = (L == 0) ? 0.35 : (L == 1) ? 0.29 : (L == 2) ? 0.23 : (L == 3) ? 0.17 : (L == 4) ? 0.11 : 0.055;
      vec2 rr = (L == 0) ? vec2(0.48, 0.30) : (L == 1) ? vec2(0.38, 0.25) : (L == 2) ? vec2(0.30, 0.21) : (L == 3) ? vec2(0.23, 0.17) : (L == 4) ? vec2(0.18, 0.14) : vec2(0.13, 0.105);
      for (int k = 0; k < 8; k++) {
        if (float(k) >= count) break;
        float ang = baseAng + float(k) * 6.28318530718 / count;
        float c = cos(ang), s = sin(ang);
        vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
        q.x -= r0;
        float v = clamp(q.x / rr.x, -1.0, 1.0);
        float taper = 0.66 + 0.34 * (v * 0.5 + 0.5);
        float dy = q.y / (rr.y * taper);
        float m = 1.0 - v * v - dy * dy;
        if (m > 0.0) {
          float t = v * 0.5 + 0.5;
          float shade = 0.10 + 0.98 * pow(t, 1.15);
          vec3 pc = vColor * shade * 1.18;
          pc *= smoothstep(0.0, 0.20, m);
          float rim = exp(-pow(m / 0.07, 2.0)) * smoothstep(0.10, 0.9, t);
          pc += vec3(1.0, 0.43, 0.46) * rim * (0.12 + 0.30 * t);
          pc *= 1.0 - 0.20 * exp(-pow(dy * 2.4, 2.0));
          float fill = smoothstep(0.0, 0.16, m);
          float shadow = smoothstep(0.0, 0.40, m);
          vec3 under = rose * (1.0 - 0.42 * (1.0 - shadow));
          rose = mix(under, pc, fill);
          cover = max(cover, fill);
        }
      }
    }

    float cr = length(p);
    float h = smoothstep(0.115, 0.080, cr);
    if (h > 0.0) {
      float ang = atan(p.y, p.x);
      float spiral = sin(ang * 2.0 + cr * 68.0 + 0.5);
      vec3 heart = vColor * (0.07 + 0.55 * smoothstep(0.0, 0.11, cr));
      heart += vec3(1.0, 0.38, 0.44) * clamp(spiral, 0.0, 1.0) * 0.11;
      heart *= 0.76 + 0.24 * spiral;
      rose = mix(rose, heart, h);
      cover = max(cover, h);
    }

    if (cover < 0.03) discard;
    float light = 0.84 + 0.24 * clamp(-uv.x * 0.62 - uv.y * 0.58, 0.0, 1.0);
    rose *= light;
    vec2 dewP = (p - vec2(-0.22, 0.25)) / vec2(0.075, 0.06);
    rose += vec3(1.0, 0.86, 0.88) * exp(-dot(dewP, dewP)) * 0.20;
    col = rose;
  } else if (type == 9) {
    // Small pointed rose leaf with a midrib, tucked behind the bloom.
    vec2 p = uv;
    float ca = cos(vPhase), sa = sin(vPhase);
    float lx = ca * p.x + sa * p.y;
    float ly = -sa * p.x + ca * p.y;
    float taper = 0.30 * sqrt(max(0.0, 1.0 - (lx / 0.88) * (lx / 0.88)));
    taper *= 0.72 + 0.28 * (lx * 0.5 + 0.5);
    float d = abs(ly) - taper;
    if (d > 0.055) discard;
    float leafMask = smoothstep(0.045, -0.035, d);
    float rib = exp(-pow(ly / (0.11 * taper + 0.015), 2.0)) * smoothstep(0.86, -0.80, lx);
    vec3 leaf = vColor * (0.46 + 0.54 * leafMask) * (0.74 + 0.26 * leafMask);
    leaf += vec3(0.42, 0.58, 0.30) * rib * 0.30;
    leaf *= 0.76 + 0.34 * smoothstep(-0.88, 0.55, lx);
    leaf *= 0.86 + 0.20 * clamp(-ly * 2.2, -1.0, 1.0);
    col = leaf;
  } else if (type == 4) {
    // Ice-blue lamp, mostly glow.
    float core = exp(-r2 * 13.0);
    float halo = exp(-r2 * 3.2);
    col = vColor * (core * 1.5 + halo * 0.37);
    col *= smoothstep(1.0, 0.82, r);
  } else if (type == 5) {
    // Soft snow bokeh.
    float soft = smoothstep(1.0, 0.22, r);
    col = vColor * soft * (0.44 + 0.56 * exp(-r2 * 2.1));
    col *= smoothstep(1.0, 0.9, r);
  } else if (type == 10) {
    // Tiny, crisp far snow.
    float core = exp(-r2 * 9.0);
    col = vColor * (core * 1.15 + 0.08);
    col *= smoothstep(1.0, 0.7, r);
  } else if (type == 11) {
    // Close, defocused foreground flake: translucent disc with a soft rim.
    float disc = smoothstep(1.0, 0.18, r);
    float rim = smoothstep(0.42, 0.82, r) * smoothstep(1.0, 0.84, r);
    col = vColor * disc * (0.34 + 0.38 * exp(-r2 * 1.4));
    col += vColor * rim * 0.28;
    col *= 0.80;
  } else if (type == 12) {
    // Low ground mist / fog puff.
    float mist = exp(-r2 * 2.6) * 0.72 + exp(-r2 * 6.5) * 0.28;
    col = vColor * mist * smoothstep(1.0, 0.08, r);
  } else if (type == 13) {
    // Six-armed ice snowflake, only drawn on the additive/FX pass.
    float ang = vPhase + uTime * 0.35;
    float ca = cos(ang), sa = sin(ang);
    vec2 q = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y);
    float arms = 0.0;
    float forks = 0.0;
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.04719755;
      vec2 dir = vec2(cos(a), sin(a));
      float along = dot(q, dir);
      float across = abs(dot(q, vec2(-dir.y, dir.x)));
      arms += exp(-across * across * 520.0) * smoothstep(-0.02, 0.10, along) * smoothstep(0.94, 0.80, along);
      float branch = across - max(along - 0.42, 0.0) * 0.66;
      forks += exp(-branch * branch * 1500.0) *
        smoothstep(0.40, 0.50, along) * smoothstep(0.80, 0.68, along);
    }
    float inner = exp(-r2 * 26.0) * 0.90 + exp(-r2 * 7.0) * 0.22;
    col = vColor * (arms * 1.15 + forks * 0.72 + inner) * smoothstep(1.0, 0.74, r);
  } else if (type == 14) {
    // Long ice sliver: a thin diamond with a bright ridge and a cool rim.
    float ang = vPhase + uTime * 0.25;
    float ca = cos(ang), sa = sin(ang);
    vec2 q = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y);
    float body = 1.0 - abs(q.x) / 0.20 - abs(q.y) / 0.94;
    float mask = smoothstep(0.02, 0.20, body);
    float ridge = exp(-abs(q.x) * 38.0);
    float shade = 0.56 + 0.44 * smoothstep(-0.08, 0.10, q.x);
    float rim = smoothstep(0.08, 0.22, body) * (1.0 - smoothstep(0.22, 0.36, body));
    col = vColor * (mask * (0.34 + 0.92 * ridge) * shade + rim * 0.50);
    col *= smoothstep(1.0, 0.84, r);
  } else if (type == 6) {
    // The star at the top: long rays + soft core, slowly turning.
    vec2 p = uv;
    float ang = vPhase + uTime * 0.030;
    float ca = cos(ang), sa = sin(ang);
    vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
    float ax = abs(q.x), ay = abs(q.y);
    float rayH = exp(-ay * 46.0) * exp(-ax * 2.4);
    float rayV = exp(-ax * 46.0) * exp(-ay * 2.4);
    vec2 q2 = vec2((q.x + q.y) * 0.70710678, (q.x - q.y) * 0.70710678);
    float rayD = exp(-abs(q2.x) * 58.0) * exp(-abs(q2.y) * 4.2) + exp(-abs(q2.y) * 58.0) * exp(-abs(q2.x) * 4.2);
    float core = exp(-r2 * 95.0) * 2.2 + exp(-r2 * 18.0) * 0.28;
    float halo = exp(-r2 * 2.4) * 0.045;
    col = vColor * (core + halo + rayH * 0.92 + rayV * 0.92 + rayD * 0.40);
    col *= smoothstep(1.0, 0.72, r);
  }

  col = mix(col, col * vec3(0.62, 0.84, 1.12) + vec3(0.035, 0.060, 0.100), vFrost * 0.70);
  outColor = vec4(col * vShow, 1.0);
}`;

  const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform float uThreshold;
uniform float uKnee;
void main() {
  vec3 c = texture(uTex, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp(l - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float contribution = max(soft, l - uThreshold) / max(l, 1e-4);
  outColor = vec4(c * contribution, 1.0);
}`;

  const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uDir;
uniform float uRadius;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += texture(uTex, vUv + uDir * 1.0 * uRadius).rgb * 0.1945946;
  c += texture(uTex, vUv - uDir * 1.0 * uRadius).rgb * 0.1945946;
  c += texture(uTex, vUv + uDir * 2.0 * uRadius).rgb * 0.1216216;
  c += texture(uTex, vUv - uDir * 2.0 * uRadius).rgb * 0.1216216;
  c += texture(uTex, vUv + uDir * 3.0 * uRadius).rgb * 0.054054;
  c += texture(uTex, vUv - uDir * 3.0 * uRadius).rgb * 0.054054;
  c += texture(uTex, vUv + uDir * 4.0 * uRadius).rgb * 0.016216;
  c += texture(uTex, vUv - uDir * 4.0 * uRadius).rgb * 0.016216;
  outColor = vec4(c, 1.0);
}`;

  const FS_DOWNSAMPLE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
void main() {
  vec3 c = texture(uTex, vUv + vec2(-0.5, -0.5) * uTexel).rgb;
  c += texture(uTex, vUv + vec2(0.5, -0.5) * uTexel).rgb;
  c += texture(uTex, vUv + vec2(-0.5, 0.5) * uTexel).rgb;
  c += texture(uTex, vUv + vec2(0.5, 0.5) * uTexel).rgb;
  outColor = vec4(c * 0.25, 1.0);
}`;

  const FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform float uTime;
uniform float uExposure;
uniform float uBloomAStrength;
uniform float uBloomBStrength;
uniform sampler2D uReflect;
uniform float uHorizon;
uniform float uAspect;
uniform float uReveal;
uniform vec2 uStar;
uniform float uFlare;
uniform float uIntro;
uniform float uHalo;
uniform float uHaloRadius;
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 bloom = texture(uBloomA, vUv).rgb * uBloomAStrength + texture(uBloomB, vUv).rgb * uBloomBStrength;
  vec3 c = scene + bloom;

  // A wide anamorphic flare around the newly lit top star. The strength comes
  // from the page so it can swell during the ignition and settle to a calm
  // twinkle once the tree is ready. All flare terms fall away well outside a
  // radius of ~1.0, so skip the atan/pow/exp work there: this pass runs for
  // every screen pixel and those terms are by far its most expensive part.
  if (uFlare > 0.001) {
    vec2 sf = (vUv - uStar) * vec2(uAspect, 1.0);
    float sr = length(sf);
    if (sr < 1.10) {
      float sa = atan(sf.y, sf.x);
      float rayA = pow(max(0.0, cos(sa * 4.0 + 0.35 + uTime * 0.09)), 34.0);
      float rayB = pow(max(0.0, cos(sa * 8.0 - 0.55 - uTime * 0.06)), 52.0);
      float starHalo = exp(-sr * 6.0) * 0.60 + exp(-sr * 16.0) * 0.55;
      float streakH = exp(-abs(sf.y) * 150.0) * exp(-abs(sf.x) * 2.6);
      float streakV = exp(-abs(sf.x) * 170.0) * exp(-abs(sf.y) * 4.8);
      vec3 flareWarm = vec3(1.0, 0.84, 0.56);
      vec3 flareCool = vec3(0.56, 0.78, 1.04);
      vec3 flareCol = mix(flareCool, flareWarm, 0.55);
      c += uFlare * (
        vec3(0.86, 0.93, 1.08) * starHalo * 0.055 +
        flareCol * (rayA * exp(-sr * 4.2) * 0.32 + rayB * exp(-sr * 7.5) * 0.20) +
        vec3(0.55, 0.78, 1.05) * streakH * 0.22 +
        flareWarm * streakV * 0.10
      );
    }
  }

  // A six-fold snowflake crown that unfolds around the top star just before
  // the final ignition. It is time-driven and only exists during the intro.
  if (uHalo > 0.001) {
    vec2 hf = (vUv - uStar) * vec2(uAspect, 1.0);
    float hr = length(hf) / uHaloRadius;
    if (hr < 1.08) {
      float sector = 1.04719755;
      float ha = atan(hf.y, hf.x) + uTime * 0.25;
      float hx = abs(mod(ha + sector * 0.5, sector) - sector * 0.5);
      float along = hr * cos(hx);
      float across = hr * sin(hx);
      float gap = smoothstep(0.16, 0.28, hr);
      float arm = exp(-across * across * 190.0) *
        smoothstep(0.26, 0.34, hr) * smoothstep(0.94, 0.82, hr);
      float branch = across - max(along - 0.50, 0.0) * 0.62;
      float fork = exp(-branch * branch * 520.0) *
        smoothstep(0.48, 0.56, along) * smoothstep(0.86, 0.74, along);
      float ring = exp(-pow((hr - 0.62) / 0.018, 2.0)) * 0.60;
      float outerRim = exp(-pow((hr - 0.95) / 0.032, 2.0)) * 0.34;
      float haloMask = (arm * 0.95 + fork * 0.62 + ring + outerRim) * gap;
      vec3 haloCol = mix(vec3(0.22, 0.52, 1.04), vec3(0.90, 0.97, 1.10),
        clamp(arm * 1.1 + fork + ring, 0.0, 1.0));
      c += haloCol * (haloMask * uHalo);
    }
  }

  // True planar reflection of the tree, gifts and snow on the frozen lake.
  if (vUv.y < uHorizon && uReveal > 0.80) {
    float below = uHorizon - vUv.y;
    float w1 = sin(vUv.x * 26.0 + below * 140.0 + sin(vUv.x * 8.0 + uTime * 0.35) * 1.5 + uTime * 0.70);
    float w2 = sin(vUv.x * 61.0 - below * 260.0 + uTime * 1.05);
    float w3 = sin(vUv.y * 120.0 + vUv.x * 11.0 - uTime * 0.55);
    vec2 warp = vec2(
      (w1 * 0.50 + w2 * 0.28 + w3 * 0.22) * (0.0012 + below * 0.0100) / max(uAspect, 0.5),
      (w1 * 0.35 + w2 * 0.25) * (0.0005 + below * 0.0035)
    );
    vec2 ruv = clamp(vUv + warp, vec2(0.001, 0.001), vec2(0.999, uHorizon - 0.001));
    float blurAmt = 0.0028 + below * 0.0078;
    vec3 refl = texture(uReflect, ruv).rgb * 0.50;
    refl += texture(uReflect, ruv + vec2(blurAmt, 0.0)).rgb * 0.17;
    refl += texture(uReflect, ruv - vec2(blurAmt, 0.0)).rgb * 0.17;
    refl += texture(uReflect, ruv + vec2(0.0, blurAmt * 1.6)).rgb * 0.08;
    refl += texture(uReflect, ruv - vec2(0.0, blurAmt * 1.6)).rgb * 0.08;
    float rim = smoothstep(0.0, 0.0045, below);
    float fresnel = 0.40 + 0.46 * exp(-below * 7.0);
    c += refl * vec3(0.74, 0.86, 1.02) * fresnel * 0.58 * rim * smoothstep(0.80, 1.0, uReveal);
  }

  if (uIntro >= 0.0) {
    float flash = (uIntro - 2.83) / 0.11;
    c += vec3(0.74, 0.88, 1.05) * (0.10 * exp(-flash * flash));
  }

  c *= uExposure;
  c = aces(c);
  c = pow(c, vec3(1.0 / 2.2));
  // Gentle split-tone: cool blue shadows, slightly warm highlights.
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(vec3(0.93, 1.00, 1.07), vec3(1.035, 1.01, 0.965), smoothstep(0.16, 0.82, luma));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.05);
  vec2 q = vUv - 0.5;
  float vig = smoothstep(0.20, 0.68, dot(q, q));
  c *= mix(1.0, 0.80, vig);
  float n = hash21(gl_FragCoord.xy + vec2(uTime * 13.0, uTime * 7.0));
  c += (n - 0.5) / 255.0;
  outColor = vec4(c, 1.0);
}`;

  const VS_RIBBON = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aMeta;
uniform mat4 uViewProj;
out vec2 vUv;
out float vAlpha;
void main() {
  vUv = aMeta.xy;
  vAlpha = aMeta.z;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

  const FS_RIBBON = `#version 300 es
precision highp float;
in vec2 vUv;
in float vAlpha;
uniform float uTime;
out vec4 outColor;
void main() {
  float mid = 1.0 - abs(vUv.y * 2.0 - 1.0);
  float band = smoothstep(0.0, 0.26, mid);
  float coreD = (mid - 0.55) / 0.22;
  float core = exp(-coreD * coreD);
  float flow = 0.55 + 0.45 * sin(
    vUv.x * 74.0 - uTime * 4.8 + sin(vUv.x * 19.0 + uTime * 0.9) * 2.2
  );
  float profile = band * (0.28 + 0.72 * core) * flow;
  vec3 col = mix(vec3(0.22, 0.55, 1.05), vec3(0.92, 0.98, 1.10),
    clamp(core * 0.85 + band * 0.15, 0.0, 1.0));
  outColor = vec4(col * (profile * vAlpha), 1.0);
}`;

  // Screen-space luminous pen: one program draws both the airborne stream
  // (via a moving trail window) and the slowly revealed calligraphic text.
  const VS_LIGHTSTROKE = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aMeta;
uniform float uAspect;
out vec2 vUv;
void main() {
  vUv = aMeta;
  gl_Position = vec4(aPos.x / uAspect * 2.0 - 1.0, aPos.y * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FS_LIGHTSTROKE = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uTime;
uniform float uHead;
uniform float uTrail;
uniform float uGain;
uniform float uGlint;
uniform float uShimmer;
uniform vec3 uColorA;
uniform vec3 uColorB;
out vec4 outColor;
void main() {
  if (vUv.x > uHead) discard;
  float mid = 1.0 - abs(vUv.y * 2.0 - 1.0);
  float soft = smoothstep(0.0, 0.34, mid);
  float coreD = (mid - 0.5) / 0.23;
  float core = exp(-coreD * coreD);
  float bevel = smoothstep(0.0, 0.20, mid);
  float trail = uTrail > 0.0001
    ? smoothstep(uHead - uTrail, uHead - uTrail * 0.18, vUv.x)
    : 1.0;
  float flow = 1.0 - uShimmer + uShimmer * (0.5 + 0.5 * sin(
    vUv.x * 93.0 - uTime * 4.4 + sin(vUv.x * 29.0 + uTime * 1.1) * 1.6
  ));
  float depth = mix(0.34, 1.0, core);
  float tipD = (vUv.x - uHead) / 0.018;
  float tip = uGlint * exp(-tipD * tipD);
  vec3 col = mix(uColorA, uColorB, clamp(core * 0.86 + soft * 0.14, 0.0, 1.0));
  vec3 light = col * (bevel * depth * flow) + vec3(1.0, 0.98, 0.92) * (tip * 0.85 * bevel);
  outColor = vec4(light * (uGain * trail), 1.0);
}`;

  const VS_GIFT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
uniform mat4 uViewProj;
uniform vec3 uAnchor;
uniform float uGrow;
uniform float uMirror;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUv;
void main() {
  vec3 p = aPos;
  p.xz = uAnchor.xz + (p.xz - uAnchor.xz) * uGrow;
  p.y *= uGrow;
  if (uMirror > 0.5) p.y = -p.y;
  vWorld = p;
  vNormal = aNormal * vec3(1.0, (uMirror > 0.5) ? -1.0 : 1.0, 1.0);
  vUv = aUv;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

  const FS_GIFT = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUv;
uniform vec3 uCamPos;
uniform vec3 uBaseColor;
uniform vec3 uRibbonColor;
uniform float uRibbonWidth;
uniform float uTime;
out vec4 outColor;
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorld);
  vec3 L1 = normalize(vec3(-0.52, 0.78, 0.62));
  vec3 L2 = normalize(vec3(0.70, 0.25, 0.34));
  vec3 L3 = normalize(vec3(-0.24, 0.38, -0.89));
  float d1 = max(dot(N, L1), 0.0);
  float d2 = max(dot(N, L2), 0.0);
  float d3 = max(dot(N, L3), 0.0);
  float sky = 0.5 + 0.5 * N.y;
  float lum = 0.17 + 0.54 * d1 + 0.13 * d2 + 0.16 * sky;
  vec3 paper = uBaseColor * lum + vec3(0.030, 0.050, 0.085) * (0.30 + 0.70 * sky);
  paper += vec3(0.060, 0.110, 0.190) * d3 * 0.42;
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), 34.0);
  paper += vec3(0.95, 0.93, 0.88) * spec * 0.22;
  float grain = hash21(floor(vUv * vec2(74.0, 74.0)) + floor(vWorld.xz * 5.0));
  paper *= 0.93 + 0.11 * grain;
  float dusting = (1.0 - smoothstep(0.33, 0.70, grain)) * smoothstep(0.55, 0.90, sky) * 0.24;
  paper = mix(paper, vec3(0.42, 0.56, 0.78), dusting);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  paper += vec3(0.42, 0.58, 0.90) * rim * 0.14;

  float bx = abs(vUv.x - 0.5);
  float by = abs(vUv.y - 0.5);
  float ribbon = 1.0 - smoothstep(uRibbonWidth - 0.010, uRibbonWidth + 0.012, min(bx, by));
  float edge = 1.0 - smoothstep(0.0, 0.012, abs(min(bx, by) - uRibbonWidth));
  float specR = pow(max(dot(N, normalize(L1 + V)), 0.0), 56.0);
  float weave = 0.84 + 0.16 * sin((vUv.x + vUv.y) * 42.0 - uTime * 0.22);
  vec3 ribbonCol = uRibbonColor * (0.30 + 0.56 * d1 + 0.10 * sky) * weave;
  ribbonCol += vec3(0.95, 0.90, 0.80) * specR * 0.75;
  ribbonCol += uRibbonColor * edge * 0.22;
  vec3 col = mix(paper, ribbonCol, ribbon);
  outColor = vec4(col, 1.0);
}`;

  // ---------------------------------------------------------------------------
  // Programs, geometry and render targets
  // ---------------------------------------------------------------------------

  function compileShader(type, source, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown shader error';
      gl.deleteShader(sh);
      throw new Error(label + ': ' + log);
    }
    return sh;
  }

  function createProgram(vsSource, fsSource, label) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSource, label + ' VS');
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource, label + ' FS');
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p) || 'unknown link error';
      throw new Error(label + ' link: ' + log);
    }
    const u = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i);
      if (!info) continue;
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { program: p, u };
  }

  let programs = null;
  try {
    programs = {
      bg: createProgram(VS_QUAD, FS_BACKGROUND, 'background'),
      particle: createProgram(VS_PARTICLE, FS_PARTICLE, 'particles'),
      gift: createProgram(VS_GIFT, FS_GIFT, 'gifts'),
      bright: createProgram(VS_QUAD, FS_BRIGHT, 'bright-pass'),
      blur: createProgram(VS_QUAD, FS_BLUR, 'blur'),
      down: createProgram(VS_QUAD, FS_DOWNSAMPLE, 'downsample'),
      ribbon: createProgram(VS_RIBBON, FS_RIBBON, 'ice-ribbon'),
      stroke: createProgram(VS_LIGHTSTROKE, FS_LIGHTSTROKE, 'greeting-lightstroke'),
      composite: createProgram(VS_QUAD, FS_COMPOSITE, 'composite')
    };
  } catch (err) {
    console.error(err);
    showFallback('渲染器初始化失败。请更新浏览器或显卡驱动后重试。');
    return;
  }

  const quadVAO = gl.createVertexArray();
  const maxPointRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
  const MAX_POINT = Math.min(512, maxPointRange ? maxPointRange[1] : 256);

  // ---------------------------------------------------------------------------
  // Scene construction — every point is authored here, no external assets
  // ---------------------------------------------------------------------------

  const data = [];
  const TINT_WHITE = [0.98, 0.99, 1.06];
  const TINT_ICE = [0.66, 0.82, 1.10];
  const TINT_WARM = [1.03, 0.90, 0.70];
  const GOLD = [1.17, 0.78, 0.34];
  const COPPER = [0.70, 0.34, 0.14];
  const LEAF = [0.12, 0.38, 0.11];

  function put(x, y, z, col, bright, size, type, phase, delay) {
    data.push(
      x, y, z,
      col[0] * bright, col[1] * bright, col[2] * bright,
      size, type, phase, delay
    );
  }

  function pickTint() {
    const r = rnd();
    if (r < 0.70) return [rr(0.90, 1.00), rr(0.92, 1.01), rr(0.96, 1.05)];
    if (r < 0.88) return [rr(0.58, 0.74), rr(0.76, 0.90), rr(0.98, 1.10)];
    if (r < 0.96) return [rr(0.96, 1.05), rr(0.82, 0.92), rr(0.62, 0.76)];
    return [rr(0.90, 1.00), rr(0.96, 1.04), rr(1.00, 1.07)];
  }
  function pickWhiteTint() {
    const r = rnd();
    if (r < 0.72) return [...TINT_WHITE];
    if (r < 0.90) return [...TINT_ICE];
    return [...TINT_WARM];
  }

  function addTwig(q0, q1, q2, tint, brightness, widthScale, delayOffset) {
    const len = Math.max(0.04, vDist(q0, q2));
    const tn = Math.max(4, Math.round(4 + len * 25));
    for (let k = 0; k < tn; k++) {
      const s = clamp((k + 0.5 + rr(-0.35, 0.35)) / tn, 0.01, 0.99);
      const P = bez(q0, q1, q2, s);
      const j = len * 0.008;
      const x = P[0] + rr(-j, j), y = P[1] + rr(-j, j), z = P[2] + rr(-j, j);
      put(x, y, z, tint, brightness * rr(0.62, 1.06), rr(0.013, 0.023), 0, rnd() * TAU,
        clamp(delayForY(y) + delayOffset, 0, 1));
    }
    const cn = Math.max(4, Math.round(5 + len * 46));
    const w = Math.max(0.014, len * rr(0.13, 0.20)) * widthScale;
    for (let k = 0; k < cn; k++) {
      const s = rr(0.05, 0.96);
      const f = frameAt(q0, q1, q2, s);
      const taper = Math.pow(Math.sin(Math.PI * clamp(s * 0.94 + 0.03, 0, 1)), 0.68);
      const ow = w * taper;
      const x = f.p[0] + f.side[0] * gauss() * ow + f.normal[0] * gauss() * ow * 0.55 + rr(-0.008, 0.008);
      const y = f.p[1] + f.side[1] * gauss() * ow + f.normal[1] * gauss() * ow * 0.55 + rr(-0.008, 0.008);
      const z = f.p[2] + f.side[2] * gauss() * ow + f.normal[2] * gauss() * ow * 0.55 + rr(-0.008, 0.008);
      put(x, y, z, tint, brightness * (0.34 + 0.72 * Math.pow(rnd(), 1.3)),
        rr(0.011, 0.021) * (0.85 + 0.30 * taper), 0, rnd() * TAU,
        clamp(delayForY(y) + delayOffset, 0, 1));
    }
  }

  function addBranch(p0, p1, p2, opt) {
    opt = opt || {};
    const density = opt.density !== undefined ? opt.density : 1;
    const widthScale = opt.widthScale !== undefined ? opt.widthScale : 1;
    const brightness = opt.brightness !== undefined ? opt.brightness : 1;
    const tint = opt.tint || pickTint();
    const twigFactor = opt.twigFactor !== undefined ? opt.twigFactor : 1;
    const sparkFactor = opt.sparkFactor !== undefined ? opt.sparkFactor : 1;
    const delayOffset = opt.delayOffset || 0;
    const cloudScale = opt.cloudScale !== undefined ? opt.cloudScale : 1;
    const L = Math.max(0.08, vDist(p0, p2) * 1.12);

    // Dotted spine — this is what makes each bough read as a drawn arc.
    const spineN = Math.max(8, Math.round((13 + L * 20) * density));
    for (let i = 0; i < spineN; i++) {
      const s = clamp((i + 0.5 + rr(-0.35, 0.35)) / spineN, 0.005, 0.998);
      const f = frameAt(p0, p1, p2, s);
      const j = L * rr(0.002, 0.008);
      const x = f.p[0] + f.side[0] * rr(-1, 1) * j + f.normal[0] * rr(-1, 1) * j;
      const y = f.p[1] + f.side[1] * rr(-1, 1) * j + f.normal[1] * rr(-1, 1) * j;
      const z = f.p[2] + f.side[2] * rr(-1, 1) * j + f.normal[2] * rr(-1, 1) * j;
      const b = brightness * rr(0.76, 1.12) * (0.78 + 0.30 * Math.sin(Math.PI * clamp(s, 0, 1)));
      put(x, y, z, tint, b, rr(0.016, 0.028), 0, rnd() * TAU,
        clamp(delayForY(y) + delayOffset, 0, 1));
    }

    // Soft needle cloud hugging the bough, tapering at both ends.
    const cloudN = Math.round((58 + L * 74) * density * cloudScale);
    const cloudWidth = Math.max(0.035, L * rr(0.135, 0.195)) * widthScale;
    for (let i = 0; i < cloudN; i++) {
      const s = 0.02 + 0.96 * rnd();
      const f = frameAt(p0, p1, p2, s);
      const taper = Math.pow(Math.sin(Math.PI * clamp(s * 0.96 + 0.02, 0, 1)), 0.72);
      const w = cloudWidth * taper;
      const a = gauss() * w;
      const b = gauss() * w * 0.58;
      const tOff = rr(-0.012, 0.012);
      const x = f.p[0] + f.side[0] * a + f.normal[0] * b + f.T[0] * tOff;
      const y = f.p[1] + f.side[1] * a + f.normal[1] * b + f.T[1] * tOff;
      const z = f.p[2] + f.side[2] * a + f.normal[2] * b + f.T[2] * tOff;
      const bright = brightness * (0.28 + 0.70 * Math.pow(rnd(), 1.35)) * (0.80 + 0.28 * taper);
      put(x, y, z, tint, bright, rr(0.012, 0.024) * (0.85 + 0.30 * taper), 0, rnd() * TAU,
        clamp(delayForY(y) + delayOffset, 0, 1));
    }

    // Side twigs with their own tiny spines and needle sprays.
    const twigCount = Math.round(clamp(4.2 + L * 2.1, 3, 11) * twigFactor);
    for (let w = 0; w < twigCount; w++) {
      const s0 = rr(0.18, 0.92);
      const f = frameAt(p0, p1, p2, s0);
      let H = [f.T[0], 0, f.T[2]];
      if (Math.hypot(H[0], H[2]) < 1e-4) H = [1, 0, 0]; else H = vNorm(H);
      const sideSign = rnd() < 0.5 ? -1 : 1;
      const ang = rr(0.52, 1.10);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      let dx = H[0] * ca + f.side[0] * sideSign * sa;
      let dz = H[2] * ca + f.side[2] * sideSign * sa;
      const dh = Math.hypot(dx, dz) || 1;
      dx /= dh; dz /= dh;
      const dy = -rr(0.16, 0.46);
      const len = clamp(L * rr(0.11, 0.25), 0.055, 0.58) * (opt.twigLen || 1);
      const q0 = [f.p[0], f.p[1], f.p[2]];
      const q1 = [q0[0] + dx * len * 0.55, q0[1] + dy * len * 0.45 + len * 0.10, q0[2] + dz * len * 0.55];
      const q2 = [q0[0] + dx * len, q0[1] + dy * len - len * 0.04, q0[2] + dz * len];
      addTwig(q0, q1, q2, tint, brightness, widthScale, delayOffset);
    }

    // A few small glints at the tip and along the bough.
    if (rnd() < 0.72 * sparkFactor) {
      const s = rr(0.86, 0.99);
      const f = frameAt(p0, p1, p2, s);
      const col = rnd() < 0.6 ? [1.0, 1.0, 1.05] : (rnd() < 0.5 ? TINT_ICE : TINT_WARM);
      const x = f.p[0] + rr(-0.025, 0.025);
      const y = f.p[1] + rr(-0.025, 0.025);
      const z = f.p[2] + rr(-0.025, 0.025);
      if (rnd() < 0.38) {
        put(x, y, z, col, rr(1.3, 2.2), rr(0.035, 0.075), 0, rnd() * TAU,
          clamp(delayForY(y) + delayOffset, 0, 1));
      } else {
        put(x, y, z, col, rr(0.75, 1.25), rr(0.065, 0.145), 1, rnd() * TAU,
          clamp(delayForY(y) + delayOffset, 0, 1));
      }
    }
    if (L > 0.45 && rnd() < 0.30 * sparkFactor) {
      const s = rr(0.22, 0.86);
      const f = frameAt(p0, p1, p2, s);
      const col = rnd() < 0.55 ? [1.0, 0.99, 1.04] : TINT_ICE;
      put(f.p[0] + rr(-0.10, 0.10), f.p[1] + rr(-0.08, 0.08), f.p[2] + rr(-0.10, 0.10),
        col, rr(0.7, 1.15), rr(0.05, 0.10), 1, rnd() * TAU,
        clamp(delayForY(f.p[1]) + delayOffset, 0, 1));
    }
  }

  function buildTiers() {
    for (let k = 0; k < TIER_COUNT; k++) {
      const t = k / (TIER_COUNT - 1);          // 0 = crown, 1 = skirt
      const baseY = 6.52 - t * 5.67;            // 6.52 .. 0.85
      const nb = Math.round(7 + 18 * Math.pow(t, 0.82));
      const tierPhase = k * 0.63 + rr(-0.22, 0.22);
      for (let j = 0; j < nb; j++) {
        if (rnd() < 0.028) continue;             // occasional deliberate gap
        const theta = tierPhase + (j / nb) * TAU + rr(-0.15, 0.15);
        const droop = (0.23 + 0.43 * Math.pow(t, 1.12)) * rr(0.80, 1.18);
        const Rtip = outerRadius(Math.max(0.25, baseY - droop * 0.55));
        let L = Rtip * rr(0.75, 1.05);
        if (L < 0.045) L = rr(0.06, 0.12);
        const swirl = rr(-0.52, 0.52) * (0.35 + 0.65 * t);
        const lift = rnd() < 0.18 ? rr(0.025, 0.09) : rr(-0.008, 0.012);
        const p0 = [Math.cos(theta) * rr(0.03, 0.08), baseY + rr(-0.07, 0.07), Math.sin(theta) * rr(0.03, 0.08)];
        const p1 = [Math.cos(theta + swirl * 0.35) * L * 0.48, baseY - droop * 0.26, Math.sin(theta + swirl * 0.35) * L * 0.48];
        const p2 = [Math.cos(theta + swirl) * L, baseY - droop + lift, Math.sin(theta + swirl) * L];
        addBranch(p0, p1, p2, {
          density: 0.76 + 0.16 * t,
          widthScale: 0.90 + 0.18 * t,
          brightness: rr(0.72, 1.0) * (1 - 0.08 * t),
          tint: pickTint(),
          twigFactor: 1,
          sparkFactor: 1,
          cloudScale: 1
        });
      }
    }
  }

  function buildCrown() {
    // Upright sprays that close the tip above the last full tier.
    for (let i = 0; i < 58; i++) {
      const y0 = rr(5.95, 6.84);
      const a = rr(0, TAU);
      const len = rr(0.22, 0.44) * (1 - 0.12 * (y0 - 5.95) / 0.89);
      const out = rr(0.30, 0.78);
      const p0 = [Math.cos(a) * rr(0.01, 0.055), y0, Math.sin(a) * rr(0.01, 0.055)];
      const p1 = [Math.cos(a) * len * out * 0.35, y0 + len * 0.32, Math.sin(a) * len * out * 0.35];
      const p2 = [Math.cos(a) * len * out, y0 + len * rr(0.48, 0.92), Math.sin(a) * len * out];
      addBranch(p0, p1, p2, {
        density: 0.57,
        widthScale: 0.86,
        brightness: rr(0.86, 1.15),
        tint: pickWhiteTint(),
        twigFactor: 0.34,
        sparkFactor: 0.80,
        delayOffset: 0
      });
    }
    // A soft white plume that gives the apex its bright, airy point.
    for (let i = 0; i < 600; i++) {
      const y = 6.24 + Math.pow(rnd(), 0.86) * 0.92;
      const f = clamp((7.16 - y) / 0.92, 0, 1);
      const rad = 0.24 * Math.pow(f, 0.80) * rr(0.04, 1.0);
      const a = rr(0, TAU);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const tint = rnd() < 0.78 ? TINT_WHITE : TINT_ICE;
      put(x, y, z, tint, rr(0.50, 1.10) * (0.82 + 0.18 * f), rr(0.011, 0.025), 0,
        rnd() * TAU, clamp(delayForY(y), 0, 1));
    }
  }

  function trunkRadius(y) {
    return 0.145 - 0.095 * clamp((y + 0.34) / 7.06, 0, 1);
  }

  function buildTrunk() {
    const yBottom = -0.34, yTop = 6.75;
    // Bark: nine gently twisting bands of copper seed-points.
    for (let s = 0; s < 9; s++) {
      const theta0 = (s / 9) * TAU + rr(-0.18, 0.18);
      const n = 235;
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1);
        const y = lerp(yBottom, yTop, Math.pow(t, 0.95));
        const rT = trunkRadius(y);
        const theta = theta0 + y * 0.48 + rr(-0.05, 0.05);
        const r = rT * (1 + rr(-0.09, 0.09));
        const x = Math.cos(theta) * r, z = Math.sin(theta) * r;
        const b = rr(0.36, 0.84) * (0.78 + 0.22 * Math.sin(y * 2.0 + s));
        put(x, y, z, COPPER, b, rr(0.017, 0.032), 7, rnd() * TAU,
          clamp(delayForY(y), 0, 1));
      }
    }
    // Rings and knots make the trunk read as a ribbed copper column.
    for (let i = 0; i < 27; i++) {
      const y = rr(-0.30, 6.55);
      const rT = trunkRadius(y);
      const n = Math.max(7, Math.round((TAU * rT) / 0.034));
      for (let j = 0; j < n; j++) {
        const th = (j / n) * TAU + rr(-0.06, 0.06);
        const rad = rT * rr(1.0, 1.13);
        put(Math.cos(th) * rad, y + rr(-0.015, 0.015), Math.sin(th) * rad,
          COPPER, rr(0.26, 0.64), rr(0.012, 0.022), 7, rnd() * TAU,
          clamp(delayForY(y), 0, 1));
      }
    }
    // A few warm glints on the bark.
    for (let i = 0; i < 90; i++) {
      const y = rr(-0.2, 6.5);
      const th = rr(0, TAU);
      const rad = trunkRadius(y) * rr(1.0, 1.08);
      put(Math.cos(th) * rad, y, Math.sin(th) * rad,
        rnd() < 0.55 ? GOLD : COPPER, rr(0.7, 1.3), rr(0.03, 0.065), 0, rnd() * TAU,
        clamp(delayForY(y), 0, 1));
    }
  }

  function buildGarlands() {
    const bands = 6;
    for (let b = 0; b < bands; b++) {
      const yStart = 6.02 - b * 0.95 + rr(-0.08, 0.08);
      const theta0 = rr(0, TAU) + b * 1.15;
      const turns = 1.25 + rr(-0.08, 0.12);
      const drop = 0.34 + rr(-0.04, 0.06);
      const swags = 7 + Math.floor(rr(0, 2));
      const amp = rr(0.034, 0.062);
      const phase = b * 1.37 + rr(-0.4, 0.4);
      const steps = 430;
      for (let i = 0; i < steps; i++) {
        const u = i / (steps - 1);
        let y = yStart - drop * u + amp * Math.sin(TAU * swags * u + phase);
        y = clamp(y, 0.20, 6.95);
        const theta = theta0 + turns * TAU * u;
        const rad = outerRadius(y) * 0.86 + 0.012 + 0.016 * Math.sin(theta * 1.3 + phase);
        const x = Math.cos(theta) * rad, z = Math.sin(theta) * rad;
        const delay = clamp(delayForY(y) + 0.02, 0, 1);
        if (i % 2 === 0) {
          const big = (i % 34 === 0);
          const size = big ? rr(0.052, 0.076) : rr(0.018, 0.030);
          const col = rnd() < 0.68 ? GOLD : [0.93, 0.82, 0.60];
          put(x, y, z, col, big ? rr(0.58, 0.88) : rr(0.30, 0.58), size, 2, rr(0, TAU), delay);
          if (big) {
            put(x, y, z, col, 0.24, 0.10, 0, rnd() * TAU, delay);
          }
        } else if (i % 4 === 1) {
          put(x, y, z, GOLD, rr(0.22, 0.42), rr(0.008, 0.014), 0, rnd() * TAU, delay);
        }
      }
    }
  }

  function buildBulbs() {
    for (let i = 0; i < 72; i++) {
      const y = rr(0.55, 6.45);
      let theta = rnd() < 0.72 ? rr(0.10, Math.PI - 0.10) : rr(0, TAU);
      const rad = outerRadius(y) * rr(0.92, 1.00) + 0.02;
      const x = Math.cos(theta) * rad, z = Math.sin(theta) * rad;
      const col = rnd() < 0.55 ? [0.40, 0.74, 1.28] : [0.30, 0.60, 1.18];
      const size = rr(0.078, 0.140);
      put(x, y, z, col, rr(0.78, 1.18), size, 4, rnd() * TAU,
        clamp(delayForY(y) + 0.055, 0, 1));
      if (rnd() < 0.22) {
        put(x + rr(-0.04, 0.04), y + rr(-0.04, 0.04), z + 0.02, [0.60, 0.84, 1.35],
          rr(0.7, 1.1), size * 0.55, 4, rnd() * TAU, clamp(delayForY(y) + 0.055, 0, 1));
      }
    }
  }

  function buildOrnaments() {
    for (let i = 0; i < 26; i++) {
      let y, theta;
      if (i < 20) {
        y = 1.0 + 4.95 * ((i * 0.61803398875 + 0.13) % 1);
        const ux = ((i * 0.754877666 + 0.371) % 1) * 2 - 1;
        theta = Math.acos(clamp(ux, -0.96, 0.96)) + rr(-0.08, 0.08);
      } else {
        y = rr(1.0, 5.95);
        theta = rnd() < 0.6 ? rr(0.15, Math.PI - 0.15) : rr(0, TAU);
      }
      const localR = outerRadius(y);
      const rad = localR * rr(0.88, 0.95) + 0.02;
      const x = Math.cos(theta) * rad, z = Math.sin(theta) * rad;
      const size = clamp(localR * rr(0.065, 0.085), 0.065, 0.20) * 1.26;
      const roseTone = rnd() < 0.50 ? [0.62, 0.022, 0.040] : (rnd() < 0.6 ? [0.52, 0.012, 0.028] : [0.70, 0.032, 0.058]);
      const delay = clamp(delayForY(y) + 0.035, 0, 1);
      put(x, y, z, roseTone, rr(0.85, 1.05), size, 3, rnd() * TAU, delay);

      // Two pointed leaves peeking from behind each rose.
      const leafSize = size * 0.74;
      for (const lr of [[-0.82, -0.57], [0.82, -0.57]]) {
        put(
          x + lr[0] * size * 0.34,
          y - lr[1] * size * 0.34,
          z - 0.04,
          LEAF, rr(0.82, 1.05), leafSize, 9,
          Math.atan2(lr[1], lr[0]), delay + 0.005
        );
      }

      // Gold cap, a short hanging thread, and a tiny pink-white highlight.
      const capY = y + size * 0.46;
      for (let c = 0; c < 5; c++) {
        const ca = (c / 5) * TAU;
        put(x + Math.cos(ca) * size * 0.11, capY + rr(-0.012, 0.012), z + Math.sin(ca) * size * 0.11,
          GOLD, rr(0.6, 0.9), rr(0.024, 0.036), 2, rnd() * TAU, delay);
      }
      for (let t = 0; t < 3; t++) {
        put(x + rr(-0.012, 0.012), y + size * (0.58 + 0.08 * t), z + rr(-0.012, 0.012),
          [0.80, 0.66, 0.38], rr(0.42, 0.7), 0.015, 0, rnd() * TAU, delay);
      }
      if (rnd() < 0.55) {
        put(x - size * 0.22, y + size * 0.22, z + 0.005,
          [1.05, 0.90, 0.90], rr(0.62, 0.84), size * 0.22, 1, rnd() * TAU, delay + 0.01);
      }
    }
  }

  function buildStar() {
    const sx = 0, sy = 7.31, sz = 0;
    put(sx, sy, sz, [1.90, 1.60, 1.05], 1.0, 1.08, 6, 0.28, 0.93);
    for (let i = 0; i < 70; i++) {
      const a = rr(0, TAU);
      const rad = Math.pow(rnd(), 0.6) * rr(0.03, 0.36);
      const yy = rr(-0.28, 0.32);
      const x = sx + Math.cos(a) * rad, y = sy + yy, z = sz + Math.sin(a) * rad * 0.65;
      const col = rnd() < 0.66 ? [0.94, 0.88, 0.74] : [0.62, 0.78, 1.08];
      if (rnd() < 0.32) {
        put(x, y, z, col, rr(0.55, 0.95), rr(0.04, 0.085), 1, rnd() * TAU, clamp(0.93 + rr(0, 0.07), 0, 1));
      } else {
        put(x, y, z, col, rr(0.45, 1.0), rr(0.015, 0.042), 0, rnd() * TAU, clamp(0.93 + rr(0, 0.07), 0, 1));
      }
    }
  }

  function buildSnow() {
    // Mid-distance snow: soft round bokeh, denser over the tree.
    for (let i = 0; i < 1150; i++) {
      const x = rr(-13, 13), y = rr(0, 10.8), z = rr(-12, 4.8);
      const b = rr(0.34, 0.90);
      const col = [rr(0.55, 0.80), rr(0.68, 0.90), rr(0.86, 1.08)];
      const size = rr(0.014, 0.048) * (rnd() < 0.045 ? rr(1.2, 1.6) : 1);
      put(x, y, z, col, b, size, 5, rnd(), 0);
    }
    // Tiny, crisper far flakes for a sense of scale.
    for (let i = 0; i < 900; i++) {
      put(rr(-14, 14), rr(0, 11.4), rr(-14, 2.0),
        [rr(0.62, 0.84), rr(0.74, 0.94), rr(0.90, 1.12)],
        rr(0.30, 0.82), rr(0.007, 0.020), 10, rnd(), 0);
    }
    // Large, translucent near flakes for foreground parallax.
    for (let i = 0; i < 60; i++) {
      put(rr(-7.5, 7.5), rr(0, 11.0), rr(4.2, 8.0),
        [rr(0.52, 0.75), rr(0.64, 0.86), rr(0.82, 1.04)],
        rr(0.14, 0.30), rr(0.075, 0.175), 11, rnd(), 0);
    }
    // Low ground mist around the tree's foot.
    for (let i = 0; i < 70; i++) {
      const a = rr(0, TAU), rad = rr(0.4, 5.4);
      put(Math.cos(a) * rad, rr(-0.02, 1.15), Math.sin(a) * rad * 0.72 + 1.3,
        [rr(0.28, 0.44), rr(0.40, 0.58), rr(0.62, 0.86)],
        rr(0.028, 0.062), rr(0.55, 1.32), 12, rnd(), 0);
    }
  }

  function buildDust() {
    for (let i = 0; i < 420; i++) {
      const x = rr(-5.8, 5.8), y = rr(0, 7.9), z = rr(-2.2, 3.0);
      const col = rnd() < 0.8 ? [1.06, 0.66, 0.30] : [0.94, 0.88, 0.75];
      put(x, y, z, col, rr(0.32, 0.82), rr(0.012, 0.042), 8, rnd(), 0);
    }
    // Extra low golden motes around the base, where the tree light meets the mist.
    for (let i = 0; i < 260; i++) {
      const a = rr(0, TAU), rad = rr(0.15, 2.7);
      put(Math.cos(a) * rad, rr(-0.02, 0.42), Math.sin(a) * rad + 0.4,
        rnd() < 0.7 ? [1.02, 0.72, 0.38] : [0.78, 0.86, 1.02],
        rr(0.28, 0.72), rr(0.014, 0.036), 8, rnd(), 0);
    }
  }

  function buildLakeGlints() {
    // Fine points of frost and warm tree light resting on the frozen lake.
    // They sit just above the ice in world space so they read as flat sparkle
    // instead of a screen-space noise pattern.
    for (let i = 0; i < 760; i++) {
      const ang = rr(0, TAU), rad = Math.pow(rnd(), 0.62) * 8.6;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad * 0.78 + 2.1;
      const warm = rnd() < 0.34;
      const col = warm ? [rr(0.80, 1.10), rr(0.58, 0.84), rr(0.32, 0.56)]
        : [rr(0.42, 0.68), rr(0.60, 0.86), rr(0.90, 1.16)];
      const sparkle = rnd() < 0.22;
      put(x, rr(0.018, 0.07), z, col, rr(0.26, 0.78),
        sparkle ? rr(0.022, 0.050) : rr(0.006, 0.020), sparkle ? 1 : 0, rnd() * TAU, 0);
    }
  }

  const giftSpecs = [
    { x: -2.16, z: 1.30, w: 0.86, h: 0.70, d: 0.78, rot: 0.24, base: [0.74, 0.032, 0.052], ribbon: [0.99, 0.78, 0.42], rw: 0.068, delay: 0.880 },
    { x: 2.10, z: 1.36, w: 0.78, h: 0.58, d: 0.72, rot: -0.30, base: [0.14, 0.29, 0.48], ribbon: [0.91, 0.96, 1.12], rw: 0.070, delay: 0.895 },
    { x: -0.92, z: 2.30, w: 0.60, h: 0.50, d: 0.56, rot: 0.44, base: [0.72, 0.67, 0.59], ribbon: [0.80, 0.052, 0.078], rw: 0.075, delay: 0.905 },
    { x: 0.95, z: 2.22, w: 0.54, h: 0.44, d: 0.50, rot: -0.52, base: [0.055, 0.23, 0.16], ribbon: [0.99, 0.77, 0.40], rw: 0.080, delay: 0.915 },
    { x: 2.80, z: 0.22, w: 0.48, h: 0.50, d: 0.48, rot: 0.15, base: [0.56, 0.036, 0.075], ribbon: [0.99, 0.79, 0.45], rw: 0.080, delay: 0.930 }
  ];
  const giftVertices = [];
  const giftDraws = [];

  function buildGifts() {
    // Unit faces: x/z in [-1, 1], y in [0, 1]. Triangles are emitted directly.
    const faces = [
      { n: [0, 0, 1], p: [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]] },
      { n: [0, 0, -1], p: [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]] },
      { n: [1, 0, 0], p: [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]] },
      { n: [-1, 0, 0], p: [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]] },
      { n: [0, 1, 0], p: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
      { n: [0, -1, 0], p: [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]] }
    ];
    const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const s of giftSpecs) {
      const start = giftVertices.length / 8;
      const ca = Math.cos(s.rot), sa = Math.sin(s.rot);
      const hw = s.w / 2, hd = s.d / 2;
      for (const f of faces) {
        const nx = f.n[0] * ca + f.n[2] * sa;
        const nz = -f.n[0] * sa + f.n[2] * ca;
        const pts = f.p.map((p) => {
          const lx = p[0] * hw, lz = p[2] * hd;
          return [s.x + lx * ca + lz * sa, p[1] * s.h, s.z - lx * sa + lz * ca];
        });
        for (const k of [0, 1, 2, 0, 2, 3]) {
          giftVertices.push(pts[k][0], pts[k][1], pts[k][2], nx, f.n[1], nz, uvs[k][0], uvs[k][1]);
        }
      }
      giftDraws.push({
        start, count: 36, anchor: [s.x, 0, s.z], base: s.base, ribbon: s.ribbon,
        ribbonWidth: s.rw, delay: s.delay
      });
    }
  }

  function buildGiftBows() {
    for (const s of giftSpecs) {
      const ca = Math.cos(s.rot), sa = Math.sin(s.rot);
      const W = (lx, ly, lz) => [s.x + lx * ca + lz * sa, ly, s.z - lx * sa + lz * ca];
      const sY = 0;
      const delay = clamp(s.delay + 0.06, 0, 1);
      // Two ribbon loops sitting on the lid.
      for (const side of [-1, 1]) {
        for (let i = 0; i < 14; i++) {
          const t = (i + 0.5) / 14 * TAU;
          const lx = side * (0.14 + 0.17 * Math.cos(t));
          const ly = s.h + 0.15 + 0.13 * Math.sin(t) + 0.040 * Math.cos(t);
          const lz = 0.055 * Math.sin(t * 2 + side * 0.6);
          const p = W(lx, ly, lz);
          put(p[0], sY + p[1], p[2], s.ribbon, 0.90, 0.032, 2, rnd() * TAU, delay);
        }
      }
      // Hanging ribbon tails across the front face.
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const u = i / 8;
          const lx = side * (0.05 + 0.24 * u);
          const ly = s.h - 0.04 - 0.28 * u;
          const lz = s.d / 2 + 0.03 + 0.014 * Math.sin(u * Math.PI * 2 + side);
          const p = W(lx, ly, lz);
          put(p[0], sY + p[1], p[2], s.ribbon, 0.82, 0.026, 2, rnd() * TAU, clamp(delay + 0.05, 0, 1));
        }
      }
      // Knot.
      const knot = W(0, s.h + 0.11, 0.02);
      put(knot[0], sY + knot[1], knot[2], s.ribbon, 1.05, 0.050, 2, rnd() * TAU, delay);
      // A few little glints around the bow.
      for (let i = 0; i < 4; i++) {
        const p = W(rr(-0.34, 0.34), s.h + 0.22 + rr(0, 0.22), rr(-0.04, 0.10));
        const col = i % 2 ? [1.02, 0.92, 0.78] : s.ribbon;
        put(p[0], sY + p[1], p[2], col, rr(0.55, 0.85), rr(0.032, 0.062), 1, rnd() * TAU, clamp(delay + 0.03, 0, 1));
      }
    }
  }

  buildTiers();
  buildCrown();
  buildTrunk();
  buildGarlands();
  buildBulbs();
  buildOrnaments();
  buildStar();
  buildGifts();
  buildGiftBows();
  buildSnow();
  buildLakeGlints();
  buildDust();

  const particleCount = data.length / 10;
  const particleData = new Float32Array(data);
  const STRIDE = 40;

  // Split the static cloud into opaque (solid) and additive layers so each
  // draw only processes the points it actually needs. The shader still
  // applies the same uSolid gate; it just never sees the other half now.
  let solidPointCount = 0;
  for (let i = 0; i < particleCount; i++) {
    const ty = Math.round(particleData[i * 10 + 7]);
    if (ty === 2 || ty === 3 || ty === 7 || ty === 9) solidPointCount++;
  }
  const solidData = new Float32Array(solidPointCount * 10);
  const glowData = new Float32Array((particleCount - solidPointCount) * 10);
  let solidOffset = 0;
  let glowOffset = 0;
  for (let i = 0; i < particleCount; i++) {
    const src = i * 10;
    const ty = Math.round(particleData[src + 7]);
    const target = (ty === 2 || ty === 3 || ty === 7 || ty === 9) ? solidData : glowData;
    const at = ((ty === 2 || ty === 3 || ty === 7 || ty === 9) ? solidOffset : glowOffset) * 10;
    for (let k = 0; k < 10; k++) target[at + k] = particleData[src + k];
    if (ty === 2 || ty === 3 || ty === 7 || ty === 9) solidOffset++; else glowOffset++;
  }

  function makePointLayer(array) {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, STRIDE, 28);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, STRIDE, 32);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, STRIDE, 36);
    gl.bindVertexArray(null);
    return { vao, count: array.length / 10 };
  }
  const solidLayer = makePointLayer(solidData);
  const glowLayer = makePointLayer(glowData);

  // Solid gift boxes live in their own little triangle mesh.
  const giftVAO = gl.createVertexArray();
  const giftVBO = gl.createBuffer();
  gl.bindVertexArray(giftVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, giftVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(giftVertices), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
  gl.bindVertexArray(null);

  // Dynamic particle layer for pointer sparkles and the top-star burst.
  const FX_MAX = 4200;
  const fxVAO = gl.createVertexArray();
  const fxVBO = gl.createBuffer();
  gl.bindVertexArray(fxVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, fxVBO);
  gl.bufferData(gl.ARRAY_BUFFER, FX_MAX * STRIDE, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE, 24);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 1, gl.FLOAT, false, STRIDE, 28);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 1, gl.FLOAT, false, STRIDE, 32);
  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5, 1, gl.FLOAT, false, STRIDE, 36);
  gl.bindVertexArray(null);
  const fxData = new Float32Array(FX_MAX * 10);
  const fxParticles = [];
  let fxCount = 0;

  // Continuous ice-light ribbons: two strips, two edge vertices per segment.
  const RIBBON_STRIDE = 24;
  const ribbonVertexCapacity = RIBBON.ribbons * (RIBBON.segments + 1) * 2;
  const ribbonData = new Float32Array(ribbonVertexCapacity * 6);
  const ribbonVAO = gl.createVertexArray();
  const ribbonVBO = gl.createBuffer();
  gl.bindVertexArray(ribbonVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, ribbonVBO);
  gl.bufferData(gl.ARRAY_BUFFER, ribbonData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, RIBBON_STRIDE, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, RIBBON_STRIDE, 12);
  gl.bindVertexArray(null);
  let ribbonVertexCount = 0;

  // Post-intro greeting: static stroke geometry (rebuilt if the aspect changes)
  // and a per-frame ribbon buffer for the stream flying from the star.
  const WISH_STRIDE = 16;
  function makeWishVAO(vbo) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, WISH_STRIDE, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, WISH_STRIDE, 8);
    gl.bindVertexArray(null);
    return vao;
  }
  const wishTextVBO = gl.createBuffer();
  const wishTextVAO = makeWishVAO(wishTextVBO);
  const wishFlightVBO = gl.createBuffer();
  const wishFlightVAO = makeWishVAO(wishFlightVBO);
  const wishFlightData = new Float32Array(WISH.strands * WISH.segments * 6 * 4);
  let wishTextCount = 0;
  let wishFlightCount = 0;
  let wishLayout = null;
  gl.bindBuffer(gl.ARRAY_BUFFER, wishTextVBO);
  gl.bufferData(gl.ARRAY_BUFFER, 4, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, wishFlightVBO);
  gl.bufferData(gl.ARRAY_BUFFER, wishFlightData.byteLength, gl.DYNAMIC_DRAW);

  // ---------------------------------------------------------------------------
  // Render targets and resize
  // ---------------------------------------------------------------------------

  let useHDR = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  // Clarity-first defaults: a 6 MP ceiling keeps 1600×900 at 2× DPR fully
  // native, and automatic downscaling is opt-in only (?auto=1). The optional
  // adaptive mode starts from the earlier 3.2 MP budget and never steps up.
  const MAX_PIXELS = 6.0e6;
  const AUTO_MAX_PIXELS = 3.2e6;
  const MIN_RENDER_SCALE = 0.56;
  function autoModeRequested() {
    try {
      const v = new URLSearchParams(window.location.search).get('auto');
      return v === '1' || v === 'true';
    } catch (err) { return false; }
  }
  const state = {
    w: 0,
    h: 0,
    aspect: 1,
    targets: null,
    dpr: 1,
    renderScale: 1,
    autoScale: autoModeRequested(),
    perfAccum: 0,
    perfFrames: 0,
    perfHoldUntil: 0,
    lastRafT: 0,
    reflectFrame: 0,
    reflectDirty: true,
    reflectVisible: false,
    startWall: performance.now() / 1000,
    phase: 'idle',
    growthStart: 0,
    readyWall: 0,
    prevElapsed: 0,
    meetDone: false,
    burstDone: false,
    meetWall: -1,
    burstWall: -1,
    coronateWall: -1,
    ambientDustAcc: 0,
    nextMeteorAt: 0,
    pointerX: 0,
    pointerY: 0,
    pointerTX: 0,
    pointerTY: 0,
    reducedMotion: false,
    frozen: null,
    ready: false,
    raf: 0,
    lastT: 0
  };
  try {
    state.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (err) { /* ignore */ }

  function makeTarget(w, h, withDepth) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const internal = useHDR ? gl.RGBA16F : gl.RGBA8;
    const type = useHDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let depthRb = null;
    if (withDepth) {
      depthRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
      if (depthRb) gl.deleteRenderbuffer(depthRb);
      return null;
    }
    return { fbo, tex, w, h, depth: depthRb };
  }

  function disposeTargets(t) {
    if (!t) return;
    for (const key of Object.keys(t)) {
      const target = t[key];
      if (!target) continue;
      if (target.fbo) gl.deleteFramebuffer(target.fbo);
      if (target.tex) gl.deleteTexture(target.tex);
      if (target.depth) gl.deleteRenderbuffer(target.depth);
    }
  }

  function makeTargetSet(w, h) {
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    const set = {
      scene: makeTarget(w, h, true),
      reflect: makeTarget(hw, hh, true),
      halfA: makeTarget(hw, hh),
      halfB: makeTarget(hw, hh),
      quarterA: makeTarget(qw, qh),
      quarterB: makeTarget(qw, qh)
    };
    const complete = !!(set.scene && set.reflect && set.halfA && set.halfB && set.quarterA && set.quarterB);
    if (!complete) {
      disposeTargets(set);
      return null;
    }
    return set;
  }

  function rebuildTargets(w, h) {
    if (state.targets) {
      disposeTargets(state.targets);
      state.targets = null;
    }
    let set = makeTargetSet(w, h);
    if (!set && useHDR) {
      useHDR = false;
      set = makeTargetSet(w, h);
    }
    if (!set) throw new Error('Unable to create framebuffer targets for the tree.');
    state.targets = set;
  }

  function resize() {
    const cw = Math.max(2, canvas.clientWidth || window.innerWidth || 2);
    const ch = Math.max(2, canvas.clientHeight || window.innerHeight || 2);
    const pixelBudget = state.autoScale ? AUTO_MAX_PIXELS : MAX_PIXELS;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    dpr = Math.min(dpr, Math.sqrt(pixelBudget / (cw * ch)));
    dpr *= state.renderScale;
    const w = Math.max(2, Math.round(cw * dpr));
    const h = Math.max(2, Math.round(ch * dpr));
    if (w === state.w && h === state.h && state.targets) {
      state.dpr = w / cw;
      return;
    }
    try {
      rebuildTargets(w, h);
    } catch (err) {
      console.error(err);
      showFallback('无法分配渲染缓冲区。请关闭其他占用显存的页面后重试。');
      return;
    }
    state.w = w;
    state.h = h;
    state.aspect = w / h;
    state.dpr = w / cw;
    state.reflectDirty = true;
    state.perfAccum = 0;
    state.perfFrames = 0;
    state.perfHoldUntil = performance.now() / 1000 + 0.9;
    canvas.width = w;
    canvas.height = h;
  }

  try {
    resize();
  } catch (err) {
    console.error(err);
    showFallback();
    return;
  }

  if (window.ResizeObserver) {
    new ResizeObserver(() => resize()).observe(canvas);
  }
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(resize, 80), { passive: true });

  // ---------------------------------------------------------------------------
  // Interaction and animation
  // ---------------------------------------------------------------------------

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const nx = clamp((e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
    const ny = clamp((e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2, -1, 1);
    state.pointerTX = nx;
    state.pointerTY = ny;
  }, { passive: true });
  window.addEventListener('pointerleave', () => {
    state.pointerTX = 0;
    state.pointerTY = 0;
  }, { passive: true });

  if (window.matchMedia) {
    try {
      const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = (e) => {
        state.reducedMotion = e.matches;
        if (e.matches && !state.frozen && state.phase === 'growing') {
          state.phase = 'ready';
          state.readyWall = performance.now() / 1000;
          fxClear();
          notifyPhase('ready');
        }
      };
      if (reduceQuery.addEventListener) reduceQuery.addEventListener('change', onChange);
    } catch (err) { /* ignore */ }
  }

  function cameraFor(t) {
    const aspect = state.aspect;
    const fitDistance = 7.9 / (FOV_TAN * 2 * aspect);
    const dist = Math.max(18.6, fitDistance);
    const motion = state.reducedMotion ? 0.32 : 1.0;
    const px = state.pointerX;
    const py = state.pointerY;
    const orbit = Math.sin(t * 0.10) * 0.055 * motion + px * 0.160;
    const eyeH = 3.45 + Math.sin(t * 0.085 + 0.7) * 0.12 * motion - py * 0.25;
    const targetY = 2.74 - py * 0.08;
    const target = [0, targetY, 0];
    const eye = [Math.sin(orbit) * dist, eyeH, Math.cos(orbit) * dist];
    const view = lookAt(eye, target, [0, 1, 0]);
    const proj = perspective(FOV, aspect, 0.1, 120);
    const vp = matMul(proj, view);
    return { eye, vp, target };
  }

  // ---------------------------------------------------------------------------
  // Interactive sparkles: a ring of stardust at the pointer, a soft burst from
  // the top star, and a small automatic burst when the tree finishes growing.
  // ---------------------------------------------------------------------------

  function fxPush(now, px, py, pz, vx, vy, vz, col, bright, size, type, life, gravity, drag) {
    if (fxParticles.length >= FX_MAX) return false;
    fxParticles.push({
      x: px, y: py, z: pz, vx, vy, vz, col, bright, size, type,
      life, g: gravity, drag, born: now, phase: Math.random() * TAU
    });
    return true;
  }

  function fxStardust(now, x, y, z) {
    const palette = [[1.06, 0.78, 0.34], [0.98, 0.98, 1.06], [0.62, 0.82, 1.10]];
    for (let i = 0; i < 96; i++) {
      const ang = Math.random() * TAU;
      const speed = 0.30 + Math.pow(Math.random(), 0.72) * 1.08;
      const roll = Math.random();
      let type = 0, size;
      if (roll < 0.16) { type = 1; size = 0.062 + Math.random() * 0.072; }
      else if (roll < 0.28) { type = 4; size = 0.036 + Math.random() * 0.040; }
      else { type = 0; size = 0.024 + Math.random() * 0.040; }
      const col = palette[Math.floor(Math.random() * palette.length)];
      fxPush(now, x + Math.cos(ang) * 0.04, y + Math.sin(ang) * 0.04, z,
        Math.cos(ang) * speed, Math.sin(ang) * speed * 0.80 + 0.26, (Math.random() - 0.5) * 0.45,
        col, 0.88 + Math.random() * 0.58, size, type,
        0.85 + Math.random() * 0.80, -0.22, 1.45);
    }
  }

  function fxStarBurst(now, power) {
    const pw = power || 1.0;
    const palette = [
      [1.08, 0.82, 0.40],
      [0.98, 0.98, 1.06],
      [0.62, 0.82, 1.10]
    ];
    const sx = 0, sy = 7.31;
    // Wide radial spray of dust, glints and soft lights.
    for (let i = 0; i < 300; i++) {
      const a = Math.random() * TAU;
      const el = (Math.random() - 0.30) * Math.PI * 0.82;
      const speed = (0.78 + Math.pow(Math.random(), 0.68) * 2.70) * pw;
      const roll = Math.random();
      let type = 0, size;
      if (roll < 0.14) { type = 1; size = 0.095 + Math.random() * 0.150; }
      else if (roll < 0.23) { type = 4; size = 0.065 + Math.random() * 0.085; }
      else { type = 0; size = 0.036 + Math.random() * 0.060; }
      const col = palette[Math.floor(Math.random() * palette.length)];
      fxPush(now, sx + rr(-0.05, 0.05), sy + rr(-0.05, 0.05), rr(-0.05, 0.05),
        Math.cos(a) * Math.cos(el) * speed, Math.sin(el) * speed + 0.55, Math.sin(a) * Math.cos(el) * speed * 0.60,
        col, 0.88 + Math.random() * 0.72, size, type,
        1.30 + Math.random() * 1.45, -1.15, 0.65);
    }
    // Three expanding coronae in gold, ice-white and blue.
    for (let ring = 0; ring < 3; ring++) {
      const ringCol = palette[ring];
      const speed = (1.25 + ring * 0.45) * pw;
      const n = 48;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rr(-0.055, 0.055);
        const glint = i % 6 === 0;
        const v = speed * rr(0.93, 1.07);
        fxPush(now, sx + Math.cos(a) * 0.07, sy + rr(-0.04, 0.04), Math.sin(a) * 0.07,
          Math.cos(a) * v, rr(-0.06, 0.15), Math.sin(a) * v,
          ringCol, 0.82 + Math.random() * 0.34,
          glint ? rr(0.082, 0.130) : rr(0.032, 0.055),
          glint ? 1 : 0, 1.05 + ring * 0.28 + rr(0.0, 0.22), -0.18, 1.25);
      }
    }
    // Stardust rain pouring down from the crown.
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * TAU;
      const rad = rr(0.08, 0.85);
      const col = Math.random() < 0.58 ? palette[0] : palette[2];
      const glint = Math.random() < 0.16;
      fxPush(now, sx + Math.cos(a) * rad, sy + rr(-0.35, 0.10), Math.sin(a) * rad * 0.8,
        Math.cos(a) * rr(0.10, 0.65), rr(-0.10, 0.60), Math.sin(a) * rr(0.10, 0.65),
        col, rr(0.62, 1.00), glint ? rr(0.065, 0.105) : rr(0.024, 0.044),
        glint ? 1 : 0, rr(1.9, 3.3), -1.25, 0.35);
    }
    // A bright, short-lived flash right at the star.
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU;
      fxPush(now, sx, sy, 0, Math.cos(a) * 0.25, 0.18 + Math.random() * 0.30, Math.sin(a) * 0.20,
        [1.10, 0.94, 0.70], 1.05, 0.100 + Math.random() * 0.080, 1, 0.55 + Math.random() * 0.35, -0.25, 1.8);
    }
  }

  // A little firework of light crawling around the finished tree: a warm gold
  // spiral and a cool ice-blue spiral drift down the cone under their own
  // weight, like ribbons of stardust wrapped around the branches.
  function fxAddRibbon(now, side, baseAng, tint, accent) {
    const stations = 210;
    const lanes = 3;
    for (let i = 0; i < stations; i++) {
      for (let lane = 0; lane < lanes; lane++) {
        const roll = Math.random();
        let type = 0, size;
        if (roll < 0.10) { type = 1; size = fxr(0.085, 0.135); }
        else if (roll < 0.22) { type = 4; size = fxr(0.045, 0.070); }
        else { type = 0; size = fxr(0.026, 0.042); }
        const col = type === 1 ? accent : (lane === 1 ? tint : accent);
        if (!fxPush(now, 0, 0, 0, 0, 0, 0, col,
          type === 1 ? fxr(0.92, 1.18) : fxr(0.62, 0.98),
          size, type, 1e10, 0, 0)) continue;
        const p = fxParticles[fxParticles.length - 1];
        p.path = 'ribbon';
        p.side = side;
        p.yStart = 0.25 + (i / stations) * 6.90 + rr(-0.014, 0.014);
        p.speed = 0.200 + lane * 0.005;
        p.wrap = 1.46;
        p.baseAng = baseAng;
        p.angOffset = (lane - 1) * 0.055 + rr(-0.014, 0.014);
        p.radScale = 1.30 + rr(-0.02, 0.025);
        p.twSpeed = rr(0.9, 1.7);
        p.fadeDelay = (1 - (p.yStart - 0.25) / 6.90) * 0.9 + rr(0.0, 0.25);
      }
    }
  }

  function fxStarOrbit(now) {
    const palette = [[1.04, 0.82, 0.44], [0.86, 0.94, 1.06], [0.58, 0.80, 1.08]];
    for (let i = 0; i < 30; i++) {
      const glint = i % 4 === 0;
      const type = glint ? 1 : (i % 4 === 1 ? 4 : 0);
      const col = palette[i % palette.length];
      if (!fxPush(now, 0, 0, 0, 0, 0, 0, col,
        glint ? fxr(0.88, 1.15) : fxr(0.55, 0.88),
        glint ? fxr(0.078, 0.120) : (type === 4 ? fxr(0.044, 0.064) : fxr(0.024, 0.042)),
        type, 1e10, 0, 0)) continue;
      const p = fxParticles[fxParticles.length - 1];
      p.path = 'orbit';
      p.rad = fxr(0.56, 1.12);
      p.baseAng = (i / 30) * TAU + rr(-0.18, 0.18);
      p.omega = (i % 2 ? 1 : -1) * fxr(0.22, 0.52);
      p.bob = fxr(0.05, 0.22);
      p.bobSpeed = fxr(0.7, 1.4);
    }
  }

  function ambientInit(now) {
    fxAddRibbon(now, 1, 0.55, [1.06, 0.66, 0.22], [1.20, 0.80, 0.34]);
    fxAddRibbon(now, -1, 2.55, [0.34, 0.58, 1.04], [0.48, 0.78, 1.10]);
    fxStarOrbit(now);
    state.nextMeteorAt = now + 2.2 + Math.random() * 1.6;
  }

  function fxAmbientDust(now) {
    for (let i = 0; i < 4; i++) {
      const y = rr(0.8, 7.0);
      const a = Math.random() * TAU;
      const rad = outerRadius(y) * rr(0.94, 1.16);
      const glint = Math.random() < 0.16;
      const warm = Math.random() < 0.56;
      fxPush(now, Math.cos(a) * rad, y, Math.sin(a) * rad,
        -Math.sin(a) * rr(0.18, 0.48) + rr(-0.12, 0.12), rr(0.16, 0.52),
        Math.cos(a) * rr(0.18, 0.48) + rr(-0.12, 0.12),
        warm ? [1.04, 0.80, 0.40] : [0.56, 0.78, 1.06], rr(0.46, 0.88),
        glint ? rr(0.064, 0.102) : rr(0.026, 0.046), glint ? 1 : 0,
        rr(2.0, 3.5), 0.06, 0.78);
    }
  }

  function fxMeteor(now) {
    const fromLeft = Math.random() < 0.72;
    const dir = fromLeft ? 1 : -1;
    const x0 = fromLeft ? rr(-5.6, -4.4) : rr(4.4, 5.6);
    const y0 = rr(6.9, 8.5);
    const z0 = rr(-2.6, -1.2);
    const vx = dir * rr(3.4, 4.7);
    const vy = -rr(0.65, 1.15);
    const vz = rr(0.2, 0.65);
    for (let i = 0; i < 10; i++) {
      const back = i * 0.032;
      const head = i === 0;
      fxPush(now, x0 - vx * back, y0 - vy * back, z0 - vz * back, vx, vy, vz,
        head ? [1.02, 0.95, 0.82] : [0.72, 0.86, 1.05],
        head ? 1.20 : Math.max(0.35, 1.0 - i * 0.07),
        head ? rr(0.075, 0.110) : rr(0.016, 0.032),
        head ? 1 : 0, rr(0.85, 1.05), 0, 0.15);
    }
  }

  function ambientTick(now, dt) {
    if (state.reducedMotion) return;
    state.ambientDustAcc += dt;
    let guard = 0;
    while (state.ambientDustAcc >= 0.075 && guard < 4) {
      state.ambientDustAcc -= 0.075;
      fxAmbientDust(now);
      guard++;
    }
    if (state.nextMeteorAt > 0 && now >= state.nextMeteorAt) {
      fxMeteor(now);
      state.nextMeteorAt = now + 5.0 + Math.random() * 4.0;
    }
  }

  // Once the tree ignites, a coronation of drifting sparks, a golden star
  // shower, lake geysers and a halo around the star carry the moment.
  function fxCoronation(now) {
    const palette = [[1.06, 0.80, 0.38], [0.98, 0.98, 1.06], [0.62, 0.82, 1.10]];
    for (let i = 0; i < 220; i++) {
      const y = rr(0.85, 7.05);
      const a = Math.random() * TAU;
      const rad = outerRadius(y) * rr(0.92, 1.13);
      const glint = Math.random() < 0.22;
      const type = glint ? 1 : (Math.random() < 0.12 ? 4 : 0);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const tang = -Math.sin(a) * rr(0.35, 0.95) * dir;
      const tangZ = Math.cos(a) * rr(0.35, 0.95) * dir;
      const col = palette[Math.floor(Math.random() * palette.length)];
      fxPush(now, Math.cos(a) * rad, y, Math.sin(a) * rad,
        Math.cos(a) * rr(0.18, 0.62) + tang, rr(-0.30, 0.55), Math.sin(a) * rr(0.18, 0.62) + tangZ,
        col, rr(0.60, 1.08), glint ? rr(0.060, 0.102) : rr(0.025, 0.044), type,
        rr(1.45, 2.75), -0.30, 0.85);
    }
    for (let i = 0; i < 150; i++) {
      const x = rr(-2.30, 2.30), z = rr(-0.85, 1.20), y = rr(6.35, 8.15);
      const glint = Math.random() < 0.16;
      fxPush(now, x, y, z, rr(-0.18, 0.18), rr(-0.78, -0.32), rr(-0.12, 0.12),
        i % 4 === 0 ? palette[2] : palette[0], rr(0.62, 1.00),
        glint ? rr(0.060, 0.098) : rr(0.025, 0.044),
        glint ? 1 : 0, rr(2.4, 4.4), -1.15, 0.32);
    }
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * TAU;
      const rad = rr(0.9, 2.9);
      const glint = Math.random() < 0.18;
      fxPush(now, Math.cos(a) * rad, rr(0.05, 0.15), Math.sin(a) * rad * 0.78 + 0.25,
        rr(-0.20, 0.20), rr(1.0, 2.30), rr(-0.16, 0.16),
        i % 5 === 0 ? palette[1] : palette[2], rr(0.65, 1.02),
        glint ? rr(0.058, 0.094) : rr(0.024, 0.042),
        glint ? 1 : 0, rr(1.1, 2.1), -2.2, 0.25);
    }
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * TAU;
      const el = (Math.random() - 0.5) * 1.5;
      const speed = rr(0.7, 1.9);
      const glint = i % 4 === 0;
      fxPush(now, 0, 7.31, 0,
        Math.cos(a) * Math.cos(el) * speed, Math.sin(el) * speed + 0.25, Math.sin(a) * Math.cos(el) * speed,
        i % 3 === 0 ? palette[0] : palette[1], rr(0.70, 1.10),
        glint ? rr(0.064, 0.100) : rr(0.024, 0.042),
        glint ? 1 : 0, rr(1.3, 2.4), -0.25, 0.9);
    }
  }

  function fxr(a, b) { return a + (b - a) * Math.random(); }

  // A short column of aurora light falling from the night sky toward the crown.
  function fxAuroraThread(now) {
    const cx = fxr(-1.95, 1.95);
    const cz = fxr(-0.55, 0.65);
    const y0 = fxr(7.6, 9.5);
    const n = 4 + Math.floor(Math.random() * 3);
    const palette = [[0.34, 0.82, 0.64], [0.55, 0.82, 1.04], [0.84, 0.96, 1.04], [0.56, 0.94, 0.80]];
    const glintIdx = Math.random() < 0.36 ? Math.floor(Math.random() * n) : -1;
    const inward = fxr(0.05, 0.13);
    for (let i = 0; i < n; i++) {
      const col = palette[Math.floor(Math.random() * palette.length)];
      const first = i === glintIdx;
      fxPush(now,
        cx + fxr(-0.05, 0.05), y0 + i * fxr(0.17, 0.27), cz + fxr(-0.04, 0.04),
        -cx * inward + fxr(-0.06, 0.06), -fxr(1.35, 2.00), fxr(-0.08, 0.08),
        col, fxr(0.82, 1.22), first ? fxr(0.050, 0.085) : fxr(0.018, 0.032),
        first ? 1 : 0, fxr(1.0, 1.55), -0.18, 0.32);
    }
  }

  // Cold mist lifting off the frozen lake toward the trunk.
  function fxLakeMist(now) {
    const x = fxr(-1.25, 1.25), z = fxr(0.35, 2.0);
    fxPush(now, x, fxr(0.03, 0.20), z, fxr(-0.14, 0.14), fxr(0.42, 0.78), fxr(-0.08, -0.22),
      [fxr(0.36, 0.50), fxr(0.56, 0.68), fxr(0.84, 1.00)], fxr(0.050, 0.105),
      fxr(0.26, 0.48), 12, fxr(1.6, 2.5), 0.0, 0.6);
    for (let i = 0; i < 3; i++) {
      const glint = Math.random() < 0.22;
      fxPush(now, x + fxr(-0.22, 0.22), fxr(0.02, 0.16), z + fxr(-0.24, 0.24),
        -x * 0.10 + fxr(-0.08, 0.08), fxr(0.80, 1.40), fxr(-0.10, 0.02),
        i === 0 ? [0.82, 0.94, 1.06] : [0.56, 0.76, 1.04], fxr(0.55, 0.95),
        glint ? fxr(0.044, 0.070) : fxr(0.020, 0.038), glint ? 1 : 0, fxr(0.95, 1.55), 0.02, 0.8);
    }
  }

  // The final thin thread of aurora that finds the top star just before it blooms.
  function fxFinalThread(now) {
    const y = fxr(8.10, 8.60);
    for (let i = 0; i < 4; i++) {
      const head = i === 0;
      fxPush(now, fxr(-0.05, 0.05), y + i * 0.19, fxr(-0.03, 0.03),
        fxr(-0.03, 0.03), -fxr(2.5, 3.1), fxr(-0.02, 0.02),
        head ? [1.06, 0.92, 0.68] : [0.70, 0.90, 1.06],
        head ? 1.12 : fxr(0.80, 1.05), head ? fxr(0.045, 0.070) : fxr(0.018, 0.030),
        head ? 1 : 0, fxr(0.42, 0.55), 0.15, 0.12);
    }
  }

  // When the descending frost crown and the rising trunk meet, a pale frost
  // ripple expands from the middle of the tree.
  function fxMeetWave(now) {
    const yMid = 3.85;
    const cols = [[0.68, 0.86, 1.06], [0.92, 0.97, 1.05], [0.52, 0.82, 1.06]];
    for (let ring = 0; ring < 3; ring++) {
      const n = 64;
      const rr0 = 0.26 + ring * 0.55;
      const speed = 0.85 + ring * 0.42;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const zScale = 0.72;
        const glint = i % 7 === 0;
        fxPush(now, Math.cos(a) * rr0, yMid + fxr(-0.35, 0.38), Math.sin(a) * rr0 * zScale,
          Math.cos(a) * speed * fxr(0.85, 1.15), fxr(-0.12, 0.30), Math.sin(a) * speed * zScale,
          cols[(i + ring) % 3], fxr(0.72, 1.20), glint ? fxr(0.038, 0.068) : fxr(0.016, 0.032),
          glint ? 1 : 0, fxr(0.70, 1.20), 0.08, 1.25);
      }
    }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU;
      const rr0 = fxr(0.38, 1.05);
      fxPush(now, Math.cos(a) * rr0, yMid + fxr(-0.24, 0.26), Math.sin(a) * rr0 * 0.72,
        Math.cos(a) * 0.5, 0.10, Math.sin(a) * 0.36,
        [0.46, 0.68, 1.04], fxr(0.050, 0.095), fxr(0.26, 0.46), 12, fxr(0.95, 1.35), 0.0, 1.0);
    }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU;
      const rr0 = fxr(0.34, 0.62);
      fxPush(now, Math.cos(a) * rr0, yMid + fxr(-0.18, 0.22), Math.sin(a) * rr0 * 0.72,
        Math.cos(a) * 0.35, fxr(0.80, 1.55), Math.sin(a) * 0.28,
        [0.85, 0.94, 1.06], fxr(0.68, 1.10), fxr(0.016, 0.030), 0, fxr(0.70, 1.05), 0.10, 1.0);
    }
  }

  function fxGrowthEdges(now, elapsed) {
    const grow = clamp((elapsed - INTRO.growDelay) / INTRO.growDur, 0, 1);
    const fronts = [7.55 - 4.0 * grow, -0.95 + 5.10 * grow];
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * TAU;
        const y = clamp(fronts[f] + rr(-0.22, 0.22), Y_MIN + 0.05, Y_MAX - 0.05);
        const rad = Math.max(0.14, outerRadius(y)) * rr(0.70, 1.05);
        const glint = Math.random() < 0.22;
        const warm = Math.random() < 0.34;
        const tangent = rr(0.25, 0.75) * (Math.random() < 0.5 ? 1 : -1);
        fxPush(now, Math.cos(a) * rad, y, Math.sin(a) * rad,
          -Math.sin(a) * tangent + Math.cos(a) * rr(-0.15, 0.25),
          rr(-0.25, 0.35),
          Math.cos(a) * tangent + Math.sin(a) * rr(-0.15, 0.25),
          warm ? [1.05, 0.82, 0.48] : [0.65, 0.85, 1.06],
          fxr(0.60, 1.02), glint ? fxr(0.046, 0.076) : fxr(0.018, 0.034),
          glint ? 1 : (Math.random() < 0.18 ? 4 : 0),
          fxr(0.65, 1.10), -0.10, 0.85);
      }
    }
  }

  function iceFrontY(grow) {
    const top = 7.55 - 4.0 * grow;
    const bottom = -0.95 + 5.10 * grow;
    return rr(0, 1) < 0.55 ? top : bottom;
  }

  function icePaletteColor() {
    return rr(0, 1) < 0.25 ? [0.94, 0.98, 1.08] : [0.66, 0.88, 1.10];
  }

  function fxIceSnowflake(now, grow, large) {
    const y = clamp(iceFrontY(grow) + rr(-0.28, 0.28), 0.5, 6.9);
    const ang = rr(0, TAU);
    const rad = Math.max(0.2, outerRadius(y)) * rr(0.74, 1.15);
    const drift = rr(0.06, 0.22);
    const tangent = rr(-0.08, 0.08);
    fxPush(now, Math.cos(ang) * rad, y, Math.sin(ang) * rad,
      Math.cos(ang) * drift - Math.sin(ang) * tangent,
      rr(-0.16, 0.20),
      Math.sin(ang) * drift + Math.cos(ang) * tangent,
      icePaletteColor(), rr(0.70, 1.05),
      large ? rr(0.34, 0.52) : rr(0.12, 0.22),
      13, large ? rr(1.00, 1.35) : rr(0.85, 1.30),
      rr(-0.02, 0.03), rr(0.45, 0.95));
  }

  function fxIceShard(now, grow, power) {
    const y = clamp(iceFrontY(grow) + rr(-0.28, 0.28), 0.5, 6.9);
    const ang = rr(0, TAU);
    const rad = Math.max(0.2, outerRadius(y)) * rr(0.74, 1.15);
    const speed = rr(0.25, 0.60) * power;
    fxPush(now, Math.cos(ang) * rad, y, Math.sin(ang) * rad,
      Math.cos(ang) * speed, rr(-0.18, 0.24), Math.sin(ang) * speed,
      rr(0, 1) < 0.5 ? [0.86, 0.95, 1.08] : [0.62, 0.86, 1.08],
      rr(0.75, 1.12), rr(0.16, 0.30), 14, rr(0.65, 1.05),
      rr(-0.04, 0.04), rr(0.60, 1.10));
  }

  function fxIceBurst(now) {
    const yMid = 3.85;
    const cols = [[0.66, 0.88, 1.10], [0.94, 0.98, 1.08], [0.56, 0.82, 1.06]];
    for (let i = 0; i < 18; i++) {
      const a = rr(0, TAU);
      const rad = rr(0.30, 0.95);
      const speed = rr(0.55, 1.30);
      fxPush(now, Math.cos(a) * rad, yMid + rr(-0.12, 0.12), Math.sin(a) * rad * 0.72,
        Math.cos(a) * speed, rr(-0.35, 0.35), Math.sin(a) * speed * 0.72,
        cols[i % 3], rr(0.80, 1.10), rr(0.22, 0.44), 13, rr(0.75, 1.35),
        rr(-0.08, 0.05), rr(0.85, 1.25));
    }
    for (let i = 0; i < 42; i++) {
      const a = rr(0, TAU);
      const rad = rr(0.30, 0.95);
      const speed = rr(0.55, 1.30);
      fxPush(now, Math.cos(a) * rad, yMid + rr(-0.18, 0.18), Math.sin(a) * rad * 0.72,
        Math.cos(a) * speed, rr(-0.35, 0.35), Math.sin(a) * speed * 0.72,
        cols[(i + 1) % 3], rr(0.78, 1.14), rr(0.18, 0.34), 14, rr(0.75, 1.35),
        rr(-0.08, 0.05), rr(0.85, 1.25));
    }
  }

  function fxIceHaloShatter(now) {
    const cy = 7.32;
    for (let i = 0; i < 28; i++) {
      const a = rr(0, TAU);
      const rad = rr(0.28, 0.62);
      const speed = rr(0.35, 0.90);
      fxPush(now, Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.72, rr(-0.25, 0.25),
        Math.cos(a) * speed, Math.sin(a) * speed * 0.72 - rr(0.05, 0.20), rr(-0.13, 0.13),
        icePaletteColor(), rr(0.80, 1.12), rr(0.10, 0.24), 14, rr(0.42, 0.78),
        -0.04, 0.80);
    }
    for (let i = 0; i < 18; i++) {
      const a = rr(0, TAU);
      const rad = rr(0.28, 0.62);
      const speed = rr(0.35, 0.90);
      fxPush(now, Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.72, rr(-0.25, 0.25),
        Math.cos(a) * speed, Math.sin(a) * speed * 0.72 - rr(0.05, 0.20), rr(-0.13, 0.13),
        icePaletteColor(), rr(0.78, 1.08), rr(0.10, 0.24), 13, rr(0.42, 0.78),
        -0.04, 0.80);
    }
  }

  function fxClearIce() {
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const ty = Math.round(fxParticles[i].type);
      if (ty === 13 || ty === 14) fxParticles.splice(i, 1);
    }
    ribbonVertexCount = 0;
  }

  function iceRibbonHead(elapsed) {
    return clamp((elapsed - RIBBON.start) / RIBBON.travel, 0, 1);
  }

  function iceRibbonFade(elapsed) {
    const end = RIBBON.start + RIBBON.travel;
    return 1 - smooth01((elapsed - end) / (RIBBON.fadeEnd - end));
  }

  function iceRibbonSample(side, s) {
    const y = 0.08 + 7.22 * s;
    const theta = (side > 0 ? 0.55 : 2.55) + side * s * TAU * RIBBON.turns;
    const rad = outerRadius(y) * 1.12 + 0.07;
    return {
      x: Math.cos(theta) * rad,
      y,
      z: Math.sin(theta) * rad,
      tx: -Math.sin(theta),
      tz: Math.cos(theta)
    };
  }

  function updateIceRibbons(elapsed) {
    const head = iceRibbonHead(elapsed);
    const fade = iceRibbonFade(elapsed);
    const tailLen = 0.34 * smooth01((elapsed - RIBBON.start) / 1.20);
    const s0 = Math.max(0, head - tailLen);
    const s1 = head;
    if (fade <= 0.001 || head <= 0 || s1 - s0 <= 0.0001) {
      ribbonVertexCount = 0;
      return;
    }
    let write = 0;
    for (let r = 0; r < RIBBON.ribbons; r++) {
      const side = r === 0 ? 1 : -1;
      for (let k = 0; k <= RIBBON.segments; k++) {
        const s = s0 + (s1 - s0) * (k / RIBBON.segments);
        const c = iceRibbonSample(side, s);
        const w = RIBBON.width * (0.72 + 0.28 * Math.sin(Math.PI * s));
        const alpha = fade * smooth01((s - s0) / Math.max(0.01, tailLen * 0.5));
        for (let edge = 0; edge < 2; edge++) {
          const dir = edge === 0 ? -1 : 1;
          ribbonData[write++] = c.x + c.tx * w * dir;
          ribbonData[write++] = c.y;
          ribbonData[write++] = c.z + c.tz * w * dir;
          ribbonData[write++] = s;
          ribbonData[write++] = edge;
          ribbonData[write++] = alpha;
        }
      }
    }
    ribbonVertexCount = write / 6;
    gl.bindBuffer(gl.ARRAY_BUFFER, ribbonVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbonData.subarray(0, write));
  }

  function fxIceRibbonSpark(now, elapsed, side) {
    const head = iceRibbonHead(elapsed);
    if (head <= 0 || head >= 1) return;
    const p = iceRibbonSample(side, head);
    const roll = rr(0, 1);
    const type = roll < 0.45 ? 0 : (roll < 0.80 ? 1 : 4);
    fxPush(now,
      p.x + rr(-0.08, 0.08),
      p.y + rr(-0.05, 0.05),
      p.z + rr(-0.08, 0.08),
      p.tx * rr(-0.18, 0.18) + rr(-0.06, 0.06),
      rr(0.01, 0.10),
      p.tz * rr(-0.18, 0.18) + rr(-0.06, 0.06),
      icePaletteColor(), rr(0.75, 1.05), rr(0.02, 0.06), type,
      rr(0.35, 0.80), rr(-0.02, 0.02), rr(0.40, 0.85));
  }

  function introEmit(now, elapsed) {
    const prev = state.prevElapsed;
    if (elapsed <= prev) return;
    function slots(start, end, step, cap) {
      if (elapsed <= start || prev >= end) return 0;
      const a = Math.max(start, prev);
      const b = Math.min(end, elapsed);
      if (b <= a) return 0;
      return Math.min(cap, Math.floor((b - start) / step) - Math.floor((a - start) / step));
    }
    const nAurora = slots(0.30, 2.78, 0.032, 11);
    for (let i = 0; i < nAurora; i++) {
      fxAuroraThread(now);
      if (i % 2 === 0) fxAuroraThread(now);
    }
    const nMist = slots(0.38, 2.80, 0.050, 9);
    for (let i = 0; i < nMist; i++) fxLakeMist(now);
    const nEdges = slots(0.34, 2.82, 0.055, 10);
    for (let i = 0; i < nEdges; i++) fxGrowthEdges(now, elapsed);
    const grow = clamp((elapsed - INTRO.growDelay) / INTRO.growDur, 0, 1);
    const nShards = slots(0.34, 4.18, 0.080, 3);
    for (let i = 0; i < nShards; i++) {
      fxIceShard(now, grow, 1.0);
      fxIceShard(now, grow, 1.0);
    }
    const nFlakes = slots(0.45, 4.05, 0.110, 3);
    const flakeIdx = Math.floor((Math.min(elapsed, 4.05) - 0.45) / 0.110);
    for (let i = 0; i < nFlakes; i++) {
      fxIceSnowflake(now, grow, (flakeIdx - i) % 3 === 0);
    }
    const nRibbonSparks = slots(0.32, 4.56, 0.028, 4);
    const sparkSlot = Math.floor((Math.min(elapsed, 4.56) - 0.32) / 0.028);
    for (let i = 0; i < nRibbonSparks; i++) {
      fxIceRibbonSpark(now, elapsed, ((sparkSlot - i) & 1) === 0 ? 1 : -1);
    }
    const nStar = slots(4.10, 4.56, 0.032, 8);
    for (let i = 0; i < nStar; i++) {
      fxFinalThread(now);
      if (i % 2 === 0) fxFinalThread(now);
    }
  }

  function fxUpdate(now) {
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      const age = now - p.born;
      if (age >= p.life || age < 0) fxParticles.splice(i, 1);
    }
    let n = 0;
    for (let i = 0; i < fxParticles.length && n < FX_MAX; i++) {
      const p = fxParticles[i];
      const age = Math.max(0, now - p.born);
      let px = 0, py = 0, pz = 0, pr = p.bright, fade = 0;
      if (p.path === 'ribbon') {
        // Stardust ribbons wrap around the tree's cone and sink slowly down
        // its face, wrapping seamlessly from the trunk back to the crown.
        let yy = p.yStart - p.speed * age;
        yy = 0.24 + (((yy - 0.24) % 6.94) + 6.94) % 6.94;
        const th = p.side * yy * p.wrap + p.baseAng + p.angOffset;
        const rad = outerRadius(yy) * p.radScale + 0.015 * Math.sin(age * 0.7 + p.phase);
        px = Math.cos(th) * rad;
        py = yy;
        pz = Math.sin(th) * rad;
        const front = 0.55 + 0.45 * smooth01((pz / Math.max(rad, 0.01)) * 0.5 + 0.55);
        const edge = Math.min(yy - 0.24, 7.18 - yy);
        fade = smooth01((age - p.fadeDelay) / 0.75) * smooth01(edge / 0.55);
        pr = p.bright * front * (0.75 + 0.25 * Math.sin(age * p.twSpeed + p.phase));
      } else if (p.path === 'orbit') {
        const ang = p.baseAng + p.omega * age;
        const breath = 1 + 0.05 * Math.sin(age * 0.8 + p.phase);
        const rad = p.rad * breath;
        px = Math.cos(ang) * rad;
        py = 7.31 + p.bob * Math.sin(age * p.bobSpeed + p.phase);
        pz = Math.sin(ang) * rad * 0.65;
        fade = smooth01(age / 1.0) * (0.68 + 0.32 * Math.sin(age * 2.0 + p.phase));
      } else {
        const travel = p.drag > 0.001 ? (1 - Math.exp(-p.drag * age)) / p.drag : age;
        const k = clamp(age / p.life, 0, 1);
        fade = Math.pow(1 - k, 1.40) * clamp(age / 0.06, 0, 1);
        px = p.x + p.vx * travel;
        py = p.y + p.vy * travel + 0.5 * p.g * age * age;
        pz = p.z + p.vz * travel;
      }
      const j = n * 10;
      fxData[j] = px;
      fxData[j + 1] = py;
      fxData[j + 2] = pz;
      fxData[j + 3] = p.col[0] * pr * fade;
      fxData[j + 4] = p.col[1] * pr * fade;
      fxData[j + 5] = p.col[2] * pr * fade;
      fxData[j + 6] = p.size;
      fxData[j + 7] = p.type;
      fxData[j + 8] = p.phase;
      fxData[j + 9] = 0;
      n++;
    }
    fxCount = n;
    if (n > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, fxVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxData.subarray(0, n * 10));
    }
  }

  function fxClear() {
    fxParticles.length = 0;
    fxCount = 0;
    ribbonVertexCount = 0;
  }

  function wishLine(text) {
    const strokes = [];
    let pen = 0;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let ci = 0; ci < text.length; ci++) {
      const ch = text[ci];
      if (ch === ' ') { pen += WISH.space; continue; }
      const g = WISH_GLYPHS[ch];
      if (!g) continue;
      for (let si = 0; si < g.s.length; si++) {
        const flat = g.s[si];
        const pts = [];
        for (let i = 0; i < flat.length; i += 2) {
          const x = pen + flat[i] - g.l;
          // Hershey coordinate pairs grow downward; the canvas is y-up.
          const y = -flat[i + 1];
          pts.push([x, y]);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        if (pts.length >= 2) strokes.push(pts);
      }
      pen += (g.r - g.l) * WISH.tracking;
    }
    return { strokes, minX, maxX, minY, maxY };
  }

  // Turn a polyline into a ribbon of triangles. sList carries writing order;
  // hw is either a constant half-width or one value per point.
  function writeWishStroke(out, offset, pts, sList, hw) {
    const n = pts.length;
    if (n < 2) return offset;
    const nx = new Float64Array(n), ny = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const len = Math.hypot(tx, ty) || 1;
      tx /= len; ty /= len;
      nx[i] = -ty; ny[i] = tx;
    }
    function put(x, y, s, edge) {
      out[offset++] = x;
      out[offset++] = y;
      out[offset++] = s;
      out[offset++] = edge;
    }
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const sA = sList[i], sB = sList[i + 1];
      const hwI = typeof hw === 'number' ? hw : hw[i];
      const hwJ = typeof hw === 'number' ? hw : hw[i + 1];
      const aLx = a[0] + nx[i] * hwI, aLy = a[1] + ny[i] * hwI;
      const aRx = a[0] - nx[i] * hwI, aRy = a[1] - ny[i] * hwI;
      const bLx = b[0] + nx[i + 1] * hwJ, bLy = b[1] + ny[i + 1] * hwJ;
      const bRx = b[0] - nx[i + 1] * hwJ, bRy = b[1] - ny[i + 1] * hwJ;
      put(aLx, aLy, sA, 0); put(aRx, aRy, sA, 1); put(bLx, bLy, sB, 0);
      put(aRx, aRy, sA, 1); put(bRx, bRy, sB, 1); put(bLx, bLy, sB, 0);
    }
    return offset;
  }

  function buildWishLayout() {
    const aspect = state.aspect;
    const line1 = wishLine('Merry');
    const line2 = wishLine('Christmas');
    const w1 = line1.maxX - line1.minX;
    const w2 = line2.maxX - line2.minX;
    const h1 = line1.maxY - line1.minY;
    const h2 = line2.maxY - line2.minY;
    const widest = Math.max(w1, w2);
    let centerX, centerY, maxWidth;
    if (aspect < 0.50) {
      // A tall phone has no usable area left of the tree: float the greeting
      // above the crown, where it stays large and legible.
      maxWidth = aspect * 0.56;
      centerX = aspect * 0.5;
      centerY = 0.87;
    } else if (aspect < 1.20) {
      // Narrow phones and tablets still have a clear upper-left sky beside the
      // crown, so keep the greeting there rather than covering the branches.
      const left = 0.055;
      const right = 0.355;
      maxWidth = (right - left) * aspect * 0.95;
      centerX = (left + right) * aspect * 0.5;
      centerY = 0.80;
    } else {
      const dist = Math.max(18.6, 7.9 / (FOV_TAN * 2 * aspect));
      const treeEdge = 0.5 - 2.0 / (2 * dist * FOV_TAN * aspect) - 0.028;
      const left = 0.055;
      const right = Math.max(left + 0.15, treeEdge);
      maxWidth = (right - left) * aspect * 0.95;
      centerX = (left + right) * aspect * 0.5;
      centerY = 0.615;
    }
    const scale = maxWidth / widest;
    const totalH = (h1 + WISH.lineGap + h2) * scale;
    const topY = centerY + totalH * 0.5;
    const base1 = topY - line1.maxY * scale;
    const base2 = base1 + (line1.minY - WISH.lineGap - line2.maxY) * scale;
    const transformed = [];
    let totalLen = 0;
    function addLine(line, base) {
      const cx = (line.minX + line.maxX) * 0.5;
      for (let si = 0; si < line.strokes.length; si++) {
        const src = line.strokes[si];
        const pts = [];
        let len = 0;
        for (let i = 0; i < src.length; i++) {
          const p = [centerX + (src[i][0] - cx) * scale, base + src[i][1] * scale];
          if (i > 0) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
          pts.push(p);
        }
        transformed.push({ pts, len });
        totalLen += len;
      }
    }
    addLine(line1, base1);
    addLine(line2, base2);
    const out = [];
    let cumulative = 0;
    const start = transformed.length ? [transformed[0].pts[0][0], transformed[0].pts[0][1]] : [centerX, centerY];
    for (let si = 0; si < transformed.length; si++) {
      const st = transformed[si];
      const sList = [];
      let local = 0;
      for (let i = 0; i < st.pts.length; i++) {
        if (i > 0) local += Math.hypot(st.pts[i][0] - st.pts[i - 1][0], st.pts[i][1] - st.pts[i - 1][1]);
        sList.push(totalLen > 1e-6 ? (cumulative + local) / totalLen : 0);
      }
      cumulative += st.len;
      writeWishStroke(out, out.length, st.pts, sList, 0.50 * scale);
    }
    wishLayout = {
      aspect,
      data: new Float32Array(out),
      count: out.length / 4,
      start,
      scale
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, wishTextVBO);
    gl.bufferData(gl.ARRAY_BUFFER, wishLayout.data, gl.DYNAMIC_DRAW);
    wishTextCount = wishLayout.count;
    return wishLayout;
  }

  function ensureWishLayout() {
    if (!wishLayout || Math.abs(wishLayout.aspect - state.aspect) > 0.002) {
      return buildWishLayout();
    }
    return wishLayout;
  }

  function updateWishFlight(cam) {
    const layout = ensureWishLayout();
    const starUv = projectUv(cam.vp, 0, 7.32, 0);
    const S = [starUv[0] * state.aspect, starUv[1]];
    const E = layout.start;
    const dx = E[0] - S[0], dy = E[1] - S[1];
    const chord = Math.hypot(dx, dy) || 0.01;
    const tx = dx / chord, ty = dy / chord;
    const nx = -ty, ny = tx;
    // A gentle arc bowed away from the tree, with a rotating epicycle on top
    // of it for the spiral flow.
    const cx = (S[0] + E[0]) * 0.5 - nx * chord * 0.10;
    const cy = (S[1] + E[1]) * 0.5 - ny * chord * 0.10;
    const amplitude = clamp(chord * 0.115, 0.012, 0.085);
    const N = WISH.segments;
    let write = 0;
    for (let strand = 0; strand < WISH.strands; strand++) {
      const pts = [];
      const widths = [];
      const sList = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const inv = 1 - u;
        const bx = inv * inv * S[0] + 2 * inv * u * cx + u * u * E[0];
        const by = inv * inv * S[1] + 2 * inv * u * cy + u * u * E[1];
        const dtx = 2 * inv * (cx - S[0]) + 2 * u * (E[0] - cx);
        const dty = 2 * inv * (cy - S[1]) + 2 * u * (E[1] - cy);
        const dl = Math.hypot(dtx, dty) || 1;
        const ttx = dtx / dl, tty = dty / dl;
        const tnx = -tty, tny = ttx;
        const env = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.80);
        const phase = 1.0 + strand * Math.PI + u * TAU * WISH.turns;
        const amp = amplitude * env * (strand === 0 ? 1 : 0.88);
        const offX = Math.cos(phase) * tnx + Math.sin(phase) * ttx;
        const offY = Math.cos(phase) * tny + Math.sin(phase) * tty;
        pts.push([bx + offX * amp, by + offY * amp]);
        widths.push(WISH.flightWidth * (strand === 0 ? 1 : 0.55) *
          (0.68 + 0.32 * Math.sin(Math.PI * u)));
        sList.push(u);
      }
      write = writeWishStroke(wishFlightData, write, pts, sList, widths);
    }
    wishFlightCount = write / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, wishFlightVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, wishFlightData.subarray(0, write));
  }

  function drawGreeting(cam, t, anim) {
    const tl = wishTimeline(anim);
    if (!tl) return;
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(programs.stroke.program);
    const u = programs.stroke.u;
    gl.uniform1f(u.uAspect, state.aspect);
    gl.uniform1f(u.uTime, t);
    if (tl.flightGain > 0.001 && tl.flightHead > 0) {
      updateWishFlight(cam);
      gl.uniform1f(u.uHead, tl.flightHead);
      gl.uniform1f(u.uTrail, WISH.trail);
      gl.uniform1f(u.uGain, tl.flightGain);
      gl.uniform1f(u.uGlint, 1.35);
      gl.uniform1f(u.uShimmer, 0.38);
      gl.uniform3f(u.uColorA, 0.20, 0.50, 1.08);
      gl.uniform3f(u.uColorB, 0.90, 1.00, 1.18);
      gl.bindVertexArray(wishFlightVAO);
      gl.drawArrays(gl.TRIANGLES, 0, wishFlightCount);
    }
    if (tl.write > 0) {
      ensureWishLayout();
      gl.uniform1f(u.uHead, tl.write);
      gl.uniform1f(u.uTrail, 0.0);
      gl.uniform1f(u.uGain, 1.0);
      gl.uniform1f(u.uGlint, tl.writing ? 1.0 : 0.0);
      gl.uniform1f(u.uShimmer, 0.16);
      gl.uniform3f(u.uColorA, 0.24, 0.48, 1.02);
      gl.uniform3f(u.uColorB, 1.16, 1.02, 0.80);
      gl.bindVertexArray(wishTextVAO);
      gl.drawArrays(gl.TRIANGLES, 0, wishTextCount);
    }
    gl.bindVertexArray(null);
  }

  function screenToGround(nx, ny, cam) {
    const f = vNorm([
      cam.target[0] - cam.eye[0], cam.target[1] - cam.eye[1], cam.target[2] - cam.eye[2]
    ]);
    const r = vNorm(vCross(f, [0, 1, 0]));
    const u = vCross(r, f);
    const tx = FOV_TAN * state.aspect;
    const dir = vNorm([
      f[0] + r[0] * nx * tx + u[0] * ny * FOV_TAN,
      f[1] + r[1] * nx * tx + u[1] * ny * FOV_TAN,
      f[2] + r[2] * nx * tx + u[2] * ny * FOV_TAN
    ]);
    if (dir[2] > -0.02) return null;
    const planeZ = 0.15;
    const s = (planeZ - cam.eye[2]) / dir[2];
    if (s <= 0) return null;
    return {
      x: clamp(cam.eye[0] + dir[0] * s, -6.2, 6.2),
      y: clamp(cam.eye[1] + dir[1] * s, 0.06, 7.30),
      z: planeZ
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.frozen || state.phase !== 'ready') return;
    if (e.button !== undefined && e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    const now = performance.now() / 1000;
    const cam = cameraFor(now - state.startWall);
    const starUv = projectUv(cam.vp, 0, 7.31, 0);
    const dx = (nx - (starUv[0] * 2 - 1)) * state.aspect;
    const dy = ny - (starUv[1] * 2 - 1);
    if (Math.hypot(dx, dy) < 0.12) {
      fxStarBurst(now, 1.0);
      state.burstWall = now;
    } else {
      const hit = screenToGround(nx, ny, cam);
      if (hit) {
        fxStardust(now, hit.x, hit.y, hit.z);
      }
    }
  }, { passive: true });

  function bindTex(unit, tex, location) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(location, unit);
  }

  function notifyPhase(phase) {
    try {
      window.dispatchEvent(new CustomEvent('silverphase', { detail: { phase } }));
    } catch (err) { /* CustomEvent is unavailable only in very old browsers */ }
  }

  function currentAnim(wallNow) {
    if (state.phase === 'idle') {
      return { grow: 0, decor: 0, wake: 0, elapsed: 0, phase: 'idle', drawFx: true };
    }
    if (state.phase === 'ready') {
      const greetElapsed = state.reducedMotion
        ? WISH.delay + WISH.flight + WISH.write + WISH.fade + 2
        : Math.max(0, wallNow - (state.readyWall || wallNow));
      return {
        grow: 1, decor: 1.2, wake: 0, elapsed: INTRO.total,
        phase: 'ready', drawFx: true, greetElapsed
      };
    }
    const elapsed = Math.max(0, wallNow - state.growthStart);
    const grow = clamp((elapsed - INTRO.growDelay) / INTRO.growDur, 0, 1);
    const decor = clamp((elapsed - INTRO.decorStart) / INTRO.decorDur, 0, 1) * 1.2;
    const wake = smooth01((elapsed - 0.05) / 0.30) * (1 - smooth01((elapsed - 2.0) / 1.4));
    return { grow, decor, wake, elapsed, phase: 'growing', drawFx: true };
  }

  function startIntro() {
    if (state.phase !== 'idle') return false;
    state.frozen = null;
    fxClear();
    state.meetWall = -1;
    state.burstWall = -1;
    state.coronateWall = -1;
    state.ambientDustAcc = 0;
    state.nextMeteorAt = 0;
    state.readyWall = 0;
    if (state.reducedMotion) {
      state.phase = 'ready';
      state.readyWall = performance.now() / 1000;
      state.growthStart = 0;
      state.prevElapsed = 0;
      state.meetDone = true;
      state.burstDone = true;
      notifyPhase('ready');
      return true;
    }
    state.phase = 'growing';
    state.growthStart = performance.now() / 1000;
    state.prevElapsed = 0;
    state.meetDone = false;
    state.burstDone = false;
    notifyPhase('growing');
    return true;
  }

  function drawSceneLayer(cam, t, anim, mirror) {
    const pxPerUnit = state.h / (2 * FOV_TAN);
    const intro = anim.phase === 'growing' ? anim.elapsed : -1.0;

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.useProgram(programs.gift.program);
    gl.uniformMatrix4fv(programs.gift.u.uViewProj, false, cam.vp);
    gl.uniform3f(programs.gift.u.uCamPos, cam.eye[0], cam.eye[1], cam.eye[2]);
    gl.uniform1f(programs.gift.u.uTime, t);
    gl.uniform1f(programs.gift.u.uMirror, mirror ? 1.0 : 0.0);
    gl.bindVertexArray(giftVAO);
    for (const g of giftDraws) {
      const k = clamp((anim.decor - g.delay) / 0.18, 0, 1);
      if (k <= 0) continue;
      const grow = k * k * (3 - 2 * k);
      gl.uniform3f(programs.gift.u.uAnchor, g.anchor[0], g.anchor[1], g.anchor[2]);
      gl.uniform1f(programs.gift.u.uGrow, grow);
      gl.uniform3f(programs.gift.u.uBaseColor, g.base[0], g.base[1], g.base[2]);
      gl.uniform3f(programs.gift.u.uRibbonColor, g.ribbon[0], g.ribbon[1], g.ribbon[2]);
      gl.uniform1f(programs.gift.u.uRibbonWidth, g.ribbonWidth);
      gl.drawArrays(gl.TRIANGLES, g.start, g.count);
    }

    gl.useProgram(programs.particle.program);
    gl.uniformMatrix4fv(programs.particle.u.uViewProj, false, cam.vp);
    gl.uniform3f(programs.particle.u.uCamPos, cam.eye[0], cam.eye[1], cam.eye[2]);
    gl.uniform1f(programs.particle.u.uTime, t);
    gl.uniform1f(programs.particle.u.uReveal, anim.decor);
    gl.uniform1f(programs.particle.u.uGrow, anim.grow);
    gl.uniform1f(programs.particle.u.uAmbient, 1.0);
    gl.uniform1f(programs.particle.u.uFx, 0.0);
    gl.uniform1f(programs.particle.u.uPxPerUnit, pxPerUnit);
    gl.uniform1f(programs.particle.u.uMaxPoint, MAX_POINT);
    gl.uniform1f(programs.particle.u.uMirror, mirror ? 1.0 : 0.0);
    gl.uniform1f(programs.particle.u.uClipGround, mirror ? 1.0 : 0.0);
    gl.uniform1f(programs.particle.u.uIntro, intro);

    gl.uniform1f(programs.particle.u.uSolid, 1.0);
    gl.bindVertexArray(solidLayer.vao);
    gl.drawArrays(gl.POINTS, 0, solidLayer.count);

    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.uniform1f(programs.particle.u.uSolid, 0.0);
    gl.bindVertexArray(glowLayer.vao);
    gl.drawArrays(gl.POINTS, 0, glowLayer.count);

    if (!mirror && fxCount > 0 && anim.drawFx !== false) {
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(programs.particle.program);
      gl.uniformMatrix4fv(programs.particle.u.uViewProj, false, cam.vp);
      gl.uniform3f(programs.particle.u.uCamPos, cam.eye[0], cam.eye[1], cam.eye[2]);
      gl.uniform1f(programs.particle.u.uTime, t);
      gl.uniform1f(programs.particle.u.uReveal, anim.decor);
      gl.uniform1f(programs.particle.u.uGrow, anim.grow);
      gl.uniform1f(programs.particle.u.uAmbient, 1.0);
      gl.uniform1f(programs.particle.u.uPxPerUnit, pxPerUnit);
      gl.uniform1f(programs.particle.u.uMaxPoint, MAX_POINT);
      gl.uniform1f(programs.particle.u.uMirror, 0.0);
      gl.uniform1f(programs.particle.u.uClipGround, 0.0);
      gl.uniform1f(programs.particle.u.uSolid, 0.0);
      gl.uniform1f(programs.particle.u.uFx, 1.0);
      gl.uniform1f(programs.particle.u.uIntro, -1.0);
      gl.bindVertexArray(fxVAO);
      gl.drawArrays(gl.POINTS, 0, fxCount);
      gl.uniform1f(programs.particle.u.uFx, 0.0);
    }
    if (!mirror && anim.phase === 'growing') {
      updateIceRibbons(anim.elapsed);
      if (ribbonVertexCount > 0) {
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.useProgram(programs.ribbon.program);
        gl.uniformMatrix4fv(programs.ribbon.u.uViewProj, false, cam.vp);
        gl.uniform1f(programs.ribbon.u.uTime, t);
        gl.bindVertexArray(ribbonVAO);
        const stripVerts = (RIBBON.segments + 1) * 2;
        for (let r = 0; r < RIBBON.ribbons; r++) {
          gl.drawArrays(gl.TRIANGLE_STRIP, r * stripVerts, stripVerts);
        }
      }
    }
    if (!mirror && anim.phase === 'ready') drawGreeting(cam, t, anim);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  function renderFrame(t, animOverride) {
    const targets = state.targets;
    if (!targets) return;
    const anim = animOverride || currentAnim(performance.now() / 1000);
    const intro = anim.phase === 'growing' ? anim.elapsed : -1.0;

    const cam = cameraFor(t);
    const aspect = state.aspect;
    const wallNow = performance.now() / 1000;
    const starUv = projectUv(cam.vp, 0, 7.32, 0);
    const halo = haloStrength(anim);
    const haloRadius = Math.min(0.11, Math.max(0.04, (1 - starUv[1]) - 0.010));
    const starReveal = smooth01((anim.decor - 0.82) / 0.22);
    let pulse = 0;
    if (state.burstWall > 0) pulse += 0.70 * Math.exp(-Math.max(0, wallNow - state.burstWall) * 2.6);
    if (state.coronateWall > 0) pulse += 0.95 * Math.exp(-Math.max(0, wallNow - state.coronateWall) * 1.6);
    if (state.meetWall > 0) pulse += 0.22 * Math.exp(-Math.max(0, wallNow - state.meetWall) * 3.2);
    if (!state.reducedMotion) pulse += 0.05 * (0.5 + 0.5 * Math.sin(t * 1.15));
    const flare = starReveal * (0.60 + pulse);
    const pulseBloom = 1 + 0.24 * Math.min(pulse, 1.5);
    const centerUv = projectUv(cam.vp, 0, 3.5, 0);
    const baseUv = projectUv(cam.vp, 0, 0.02, 0);
    state.baseUv = baseUv;
    // 1. Background: draw directly into the scene at its full resolution, so
    // the procedural sky, stars and lake never pass through an upscaled copy.
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene.fbo);
    gl.viewport(0, 0, targets.scene.w, targets.scene.h);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(programs.bg.program);
    gl.uniform1f(programs.bg.u.uTime, t);
    gl.uniform1f(programs.bg.u.uReveal, 1.0);
    gl.uniform1f(programs.bg.u.uWake, anim.wake);
    gl.uniform1f(programs.bg.u.uAspect, aspect);
    gl.uniform2f(programs.bg.u.uCenter, centerUv[0], centerUv[1]);
    gl.uniform2f(programs.bg.u.uBase, baseUv[0], baseUv[1]);
    gl.uniform1f(programs.bg.u.uHorizon, 0.57);
    gl.uniform1f(programs.bg.u.uIntro, intro);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Reflection pass: the same scene mirrored below the ice into its own
    // low-resolution buffer. The background shader paints the lake surface
    // itself; the composite pass samples this buffer with rippled offsets.
    // It is invisible while the tree is still arriving, and after that the
    // lake's rippled blur lets it update at half rate (no visual difference
    // worth the second full scene draw every frame).
    const reflectWanted = anim.grow > 0.795;
    if (reflectWanted && !state.reflectVisible) state.reflectDirty = true;
    state.reflectVisible = reflectWanted;
    if (reflectWanted && (state.reflectDirty || (state.reflectFrame++ & 1) === 0)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.reflect.fbo);
      gl.viewport(0, 0, targets.reflect.w, targets.reflect.h);
      gl.clearColor(0.0, 0.0, 0.0, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      drawSceneLayer(cam, t, anim, true);
      state.reflectDirty = false;
    }

    // 3. Main scene: opaque gifts and particles on a shared depth buffer,
    // then additive sparkles against those solids.
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene.fbo);
    gl.viewport(0, 0, targets.scene.w, targets.scene.h);
    drawSceneLayer(cam, t, anim, false);

    // 3. Bright pass to half resolution.
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.halfA.fbo);
    gl.viewport(0, 0, targets.halfA.w, targets.halfA.h);
    gl.useProgram(programs.bright.program);
    bindTex(0, targets.scene.tex, programs.bright.u.uTex);
    gl.uniform1f(programs.bright.u.uThreshold, 0.62);
    gl.uniform1f(programs.bright.u.uKnee, 0.34);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 4. Blur the half-res bloom.
    gl.useProgram(programs.blur.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.halfB.fbo);
    gl.viewport(0, 0, targets.halfB.w, targets.halfB.h);
    bindTex(0, targets.halfA.tex, programs.blur.u.uTex);
    gl.uniform2f(programs.blur.u.uDir, 1 / targets.halfA.w, 0);
    gl.uniform1f(programs.blur.u.uRadius, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.halfA.fbo);
    gl.viewport(0, 0, targets.halfA.w, targets.halfA.h);
    bindTex(0, targets.halfB.tex, programs.blur.u.uTex);
    gl.uniform2f(programs.blur.u.uDir, 0, 1 / targets.halfB.h);
    gl.uniform1f(programs.blur.u.uRadius, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 5. Downsample to quarter resolution and blur wider.
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.quarterA.fbo);
    gl.viewport(0, 0, targets.quarterA.w, targets.quarterA.h);
    gl.useProgram(programs.down.program);
    bindTex(0, targets.halfA.tex, programs.down.u.uTex);
    gl.uniform2f(programs.down.u.uTexel, 1 / targets.halfA.w, 1 / targets.halfA.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(programs.blur.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.quarterB.fbo);
    gl.viewport(0, 0, targets.quarterB.w, targets.quarterB.h);
    bindTex(0, targets.quarterA.tex, programs.blur.u.uTex);
    gl.uniform2f(programs.blur.u.uDir, 1 / targets.quarterA.w, 0);
    gl.uniform1f(programs.blur.u.uRadius, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.quarterA.fbo);
    gl.viewport(0, 0, targets.quarterA.w, targets.quarterA.h);
    bindTex(0, targets.quarterB.tex, programs.blur.u.uTex);
    gl.uniform2f(programs.blur.u.uDir, 0, 1 / targets.quarterB.h);
    gl.uniform1f(programs.blur.u.uRadius, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.quarterB.fbo);
    gl.viewport(0, 0, targets.quarterB.w, targets.quarterB.h);
    bindTex(0, targets.quarterA.tex, programs.blur.u.uTex);
    gl.uniform2f(programs.blur.u.uDir, 1 / targets.quarterA.w, 0);
    gl.uniform1f(programs.blur.u.uRadius, 2.2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.quarterA.fbo);
    gl.viewport(0, 0, targets.quarterA.w, targets.quarterA.h);
    bindTex(0, targets.quarterB.tex, programs.blur.u.uTex);
    gl.uniform2f(programs.blur.u.uDir, 0, 1 / targets.quarterB.h);
    gl.uniform1f(programs.blur.u.uRadius, 2.2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 6. Composite: scene + two bloom scales, ACES tone-mapping, dithering.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, state.w, state.h);
    gl.useProgram(programs.composite.program);
    bindTex(0, targets.scene.tex, programs.composite.u.uScene);
    bindTex(1, targets.halfA.tex, programs.composite.u.uBloomA);
    bindTex(2, targets.quarterA.tex, programs.composite.u.uBloomB);
    bindTex(3, targets.reflect.tex, programs.composite.u.uReflect);
    gl.uniform1f(programs.composite.u.uTime, t);
    gl.uniform1f(programs.composite.u.uExposure, 1.00 + 0.025 * Math.min(pulse, 1.5));
    gl.uniform1f(programs.composite.u.uBloomAStrength, 0.42 * pulseBloom);
    gl.uniform1f(programs.composite.u.uBloomBStrength, 0.36 * pulseBloom);
    gl.uniform1f(programs.composite.u.uHorizon, 0.57);
    gl.uniform1f(programs.composite.u.uAspect, aspect);
    gl.uniform1f(programs.composite.u.uReveal, anim.grow);
    gl.uniform2f(programs.composite.u.uStar, starUv[0], starUv[1]);
    gl.uniform1f(programs.composite.u.uFlare, clamp(flare, 0, 2.0));
    gl.uniform1f(programs.composite.u.uIntro, intro);
    gl.uniform1f(programs.composite.u.uHalo, halo);
    gl.uniform1f(programs.composite.u.uHaloRadius, haloRadius);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  function frame(nowMs) {
    if (!state.ready) return;
    const now = nowMs / 1000;
    const dt = Math.min(0.05, Math.max(0, now - state.lastT));
    state.lastT = now;
    // Optional adaptive performance mode (?auto=1): if a 0.6 s window averages
    // below ~49 fps, step the internal scale down. It never steps back up, so
    // the picture cannot oscillate between two levels on borderline GPUs.
    if (!state.lastRafT) state.lastRafT = nowMs;
    const rawDt = Math.max(0, (nowMs - state.lastRafT) / 1000);
    state.lastRafT = nowMs;
    if (state.autoScale && !state.frozen && !document.hidden) {
      const wallNow = performance.now() / 1000;
      state.perfAccum += Math.min(rawDt, 0.25);
      state.perfFrames++;
      if (wallNow >= state.perfHoldUntil && state.perfAccum >= 0.6 && state.perfFrames > 0) {
        const avgMs = (state.perfAccum / state.perfFrames) * 1000;
        state.perfAccum = 0;
        state.perfFrames = 0;
        if (avgMs > 20.5 && state.renderScale > MIN_RENDER_SCALE) {
          state.renderScale = Math.max(MIN_RENDER_SCALE, state.renderScale * (avgMs > 33 ? 0.80 : 0.88));
          resize();
        }
      }
    } else {
      state.perfAccum = 0;
      state.perfFrames = 0;
    }
    if (!state.frozen) {
      const k = 1 - Math.exp(-dt * 2.8);
      state.pointerX += (state.pointerTX - state.pointerX) * k;
      state.pointerY += (state.pointerTY - state.pointerY) * k;
      // FX and the growth use the page's wall clock, like pointer events do.
      // (A rAF timestamp can lag behind performance.now() on slow/software GL.)
      const wallNow = performance.now() / 1000;
      const anim = currentAnim(wallNow);
      if (state.phase === 'growing') {
        introEmit(wallNow, anim.elapsed);
        if (!state.meetDone && anim.grow >= 1) {
          state.meetDone = true;
          state.meetWall = wallNow;
          fxMeetWave(wallNow);
          fxIceBurst(wallNow);
        }
        if (!state.burstDone && anim.decor >= INTRO.burstAt) {
          state.burstDone = true;
          state.burstWall = wallNow;
          fxStarBurst(wallNow, 0.95);
          fxIceHaloShatter(wallNow);
        }
        state.prevElapsed = anim.elapsed;
        if (anim.elapsed >= INTRO.total) {
          state.phase = 'ready';
          state.readyWall = wallNow;
          state.coronateWall = wallNow;
          state.burstWall = wallNow;
          fxClearIce();
          fxCoronation(wallNow);
          ambientInit(wallNow);
          state.ambientDustAcc = 0;
          notifyPhase('ready');
        }
      }
      if (state.phase === 'ready') ambientTick(wallNow, dt);
      fxUpdate(wallNow);
      const t = now - state.startWall;
      renderFrame(t);
    } else {
      state.pointerX += (state.frozen.pointerX - state.pointerX) * 0.25;
      state.pointerY += (state.frozen.pointerY - state.pointerY) * 0.25;
      renderFrame(state.frozen.t, state.frozen.anim);
    }
    state.raf = requestAnimationFrame(frame);
  }

  function replay() {
    if (state.phase === 'idle') return startIntro();
    state.frozen = null;
    fxClear();
    state.meetWall = -1;
    state.burstWall = -1;
    state.coronateWall = -1;
    state.ambientDustAcc = 0;
    state.nextMeteorAt = 0;
    state.readyWall = 0;
    if (state.reducedMotion) {
      state.phase = 'ready';
      state.readyWall = performance.now() / 1000;
      notifyPhase('ready');
      return true;
    }
    state.phase = 'growing';
    state.growthStart = performance.now() / 1000;
    state.prevElapsed = 0;
    state.meetDone = false;
    state.burstDone = false;
    notifyPhase('growing');
    return true;
  }

  document.addEventListener('visibilitychange', () => {
    state.perfAccum = 0;
    state.perfFrames = 0;
    state.lastRafT = 0;
    state.perfHoldUntil = performance.now() / 1000 + 0.8;
  });

  // Public, read-only-ish API for the page and for deterministic captures.
  window.SilverTree = {
    start: startIntro,
    replay,
    getStats() {
      const types = {};
      for (let i = 0; i < particleCount; i++) {
        const ty = Math.round(particleData[i * 10 + 7]);
        types[ty] = (types[ty] || 0) + 1;
      }
      const anim = state.frozen ? state.frozen.anim : currentAnim(performance.now() / 1000);
      const fxTypes = {};
      for (let i = 0; i < fxParticles.length; i++) {
        const ty = Math.round(fxParticles[i].type);
        fxTypes[ty] = (fxTypes[ty] || 0) + 1;
      }
      const halo = haloStrength(anim);
      const wish = wishTimeline(anim);
      return {
        particles: particleCount,
        types,
        width: state.w,
        height: state.h,
        dpr: state.dpr,
        renderScale: state.renderScale,
        autoScale: state.autoScale,
        bg: state.targets ? [state.w, state.h] : null,
        solidPoints: solidLayer.count,
        glowPoints: glowLayer.count,
        hdr: useHDR,
        reducedMotion: state.reducedMotion,
        gifts: giftDraws.length,
        fx: fxParticles.length,
        fxTypes,
        halo,
        ribbons: state.phase === 'growing' ? ribbonVertexCount : 0,
        phase: state.phase,
        grow: anim.grow,
        decor: anim.decor,
        wake: anim.wake,
        elapsed: anim.elapsed,
        greetElapsed: anim.phase === 'ready' ? (Number(anim.greetElapsed) || 0) : 0,
        greeting: wish ? {
          flight: wish.flightHead,
          write: wish.write,
          gain: wish.flightGain
        } : null,
        base: state.baseUv ? [state.baseUv[0], state.baseUv[1]] : null
      };
    },
    burst() {
      fxStarBurst(performance.now() / 1000, 1.0);
      return true;
    },
    getFxCount() { return fxParticles.length; },
    debugFreezeMoment(t) {
      const anim = currentAnim(performance.now() / 1000);
      anim.drawFx = true;
      state.frozen = {
        t: t === undefined ? (performance.now() / 1000 - state.startWall) : (Number(t) || 0),
        anim,
        pointerX: 0,
        pointerY: 0
      };
      return {
        elapsed: anim.elapsed, grow: anim.grow, decor: anim.decor,
        greetElapsed: anim.greetElapsed || 0, fx: fxParticles.length
      };
    },
    debugFreeze(t, reveal, pointerX, pointerY, greetElapsed) {
      const r = reveal === undefined ? 1.2 : Number(reveal);
      const g = greetElapsed === undefined ? 1e6 : Math.max(0, Number(greetElapsed) || 0);
      state.frozen = {
        t: Number(t) || 0,
        anim: {
          grow: 1,
          decor: Number.isFinite(r) ? r : 1.2,
          wake: 0,
          elapsed: INTRO.total,
          phase: 'ready',
          drawFx: false,
          greetElapsed: g
        },
        pointerX: pointerX || 0,
        pointerY: pointerY || 0
      };
    },
    debugFreezeIntro(t, grow, decor, wake, pointerX, pointerY) {
      state.frozen = {
        t: Number(t) || 0,
        anim: {
          grow: clamp(grow === undefined ? 1 : (Number(grow) || 0), 0, 1),
          decor: clamp(decor === undefined ? 1.2 : (Number(decor) || 0), 0, 1.2),
          wake: clamp(wake === undefined ? 0 : (Number(wake) || 0), 0, 1),
          elapsed: 0,
          phase: 'growing',
          drawFx: false
        },
        pointerX: pointerX || 0,
        pointerY: pointerY || 0
      };
    },
    debugUnfreeze() { state.frozen = null; },
    isFrozen() { return !!state.frozen; },
    debugSetRenderScale(scale) {
      state.autoScale = false;
      state.renderScale = clamp(Number(scale) || 1, 0.25, 1);
      resize();
      return { width: state.w, height: state.h, renderScale: state.renderScale };
    },
    debugSetAutoScale(on) {
      state.autoScale = !!on;
      state.perfAccum = 0;
      state.perfFrames = 0;
      state.perfHoldUntil = performance.now() / 1000 + 0.6;
      return state.autoScale;
    }
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showFallback('图形上下文已丢失。请刷新页面重新加载圣诞树。');
  }, false);

  state.lastT = performance.now() / 1000;
  state.ready = true;
  state.raf = requestAnimationFrame(frame);
})();
