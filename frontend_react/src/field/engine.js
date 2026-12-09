// The particle field: one Points object that morphs between shapes.
//
// Each particle carries a "from" and a "to" state (position, colour, data).
// A morph runs uProgress 0 -> 1 with a small per-particle delay, so shapes
// dissolve and re-form rather than sliding. Retargeting mid-morph first bakes
// the current blend into "from" on the CPU, so quick hovers never snap.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { buildShape, randoms, SHAPES } from './shapes';

const FOV = 45;
const CAM_Z = 10;
const MORPH_SECONDS = 1.15;

const PALETTES = {
  dark: {
    violet: '#9d8cff',
    cyan: '#4fd6e8',
    coral: '#ff7a6b',
    warm: '#ffb86b',
    glow: '#ffffff',
  },
  light: {
    violet: '#4a3bc4',
    cyan: '#0b7489',
    coral: '#d8432f',
    warm: '#c26a05',
    glow: '#1a1446',
  },
};

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform int uFromMode;
uniform int uToMode;
uniform vec3 uFromX;   // offsetX, offsetY, scale
uniform vec3 uToX;
uniform vec3 uMouse;   // world xy, strength
uniform vec3 uPulse;   // world xy, age
uniform float uPixelRatio;
uniform float uSize;
uniform float uDim;
uniform float uCalm;
uniform float uLight;
uniform vec3 uGlow;

attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aFromD;
attribute float aToD;
attribute vec3 aFromC;
attribute vec3 aToC;
attribute vec4 aRand;

varying vec3 vColor;
varying float vAlpha;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void animate(int mode, inout vec3 p, float d, out float glow, out float fade) {
  float t = uTime;
  glow = 0.0;
  fade = 1.0;
  if (mode == 1) {            // neural orb: turns, breathes, a scan band rises
    p *= 1.0 + 0.018 * sin(t * 1.3);
    p.xz = rot(t * 0.14) * p.xz;
    p.yz = rot(0.32) * p.yz;
    float s = fract(t * 0.22) * 1.3 - 0.15;
    glow = exp(-pow((d - s) * 14.0, 2.0)) * 1.1;
  } else if (mode == 2) {     // spin
    p.xz = rot(t * 0.16) * p.xz;
    p.yz = rot(sin(t * 0.21) * 0.12) * p.yz;
  } else if (mode == 3) {     // heart: lub-dub
    float m = mod(t, 1.15);
    float b = exp(-pow((m - 0.1) * 11.0, 2.0)) * 0.08 + exp(-pow((m - 0.34) * 11.0, 2.0)) * 0.05;
    p *= 1.0 + b;          // faces the viewer: no sway, so it stays symmetric
    glow = b * 6.0;
  } else if (mode == 4) {     // waveform
    float env = 0.5 + 0.5 * sin(d * 0.9 - t * 2.3);
    p.y *= 0.35 + 0.75 * env;
    glow = env * 0.25;
  } else if (mode == 5) {     // radar sweep
    float sweep = mod(t * 1.25, 6.28318);
    float diff = mod(sweep - d + 6.28318, 6.28318);
    glow = exp(-diff * 2.2) * 1.4;
    p.yz = rot(-0.35) * p.yz;
  } else if (mode == 6) {     // gentle drift
    p.xz = rot(sin(t * 0.35) * 0.3) * p.xz;
    p.y += sin(t * 0.8 + p.x * 0.7) * 0.05;
  } else if (mode == 7) {     // ripple outwards
    if (d < 0.0) {
      glow = 0.6 + 0.4 * sin(t * 3.0);
    } else {
      float r = fract(d + t * 0.16);
      p.xy *= r * 2.8;
      fade = smoothstep(1.0, 0.65, r) * smoothstep(0.0, 0.08, r);
      glow = (1.0 - r) * 0.4;
    }
    p.yz = rot(-0.5) * p.yz;
  } else if (mode == 8) {     // terrain: rolling waves on a tilted, slowly turning disc
    float h = 0.34 * sin(p.x * 1.1 + t * 0.8) * cos(p.z * 0.9 + t * 0.55)
            + 0.14 * sin((p.x + p.z) * 2.2 - t * 1.3);
    p.y += h;
    glow = max(h, 0.0) * 1.1;
    fade = smoothstep(3.15, 2.3, d);
    p.xz = rot(t * 0.05) * p.xz;
    p.yz = rot(-0.62) * p.yz;
  }
}

void main() {
  float delay = aRand.x * 0.35;
  float f = smoothstep(delay, delay + 0.65, uProgress);

  vec3 a = aFrom;
  vec3 b = aTo;
  float ga, fa, gb, fb;
  animate(uFromMode, a, aFromD, ga, fa);
  animate(uToMode, b, aToD, gb, fb);

  vec3 xf = mix(uFromX, uToX, f);
  vec3 pa = a * uFromX.z + vec3(uFromX.xy, 0.0);
  vec3 pb = b * uToX.z + vec3(uToX.xy, 0.0);
  vec3 p = mix(pa, pb, f);
  float scatter = sin(f * 3.14159) * (1.0 - uCalm * 0.8);
  p += (aRand.yzw - 0.5) * vec3(2.6, 2.0, 2.4) * scatter * xf.z;

  float glow = mix(ga, gb, f);
  float fade = mix(fa, fb, f);

  vec2 dm = p.xy - uMouse.xy;
  float push = (1.0 - smoothstep(0.0, 1.4, length(dm))) * uMouse.z;
  p.xy += normalize(dm + 1e-4) * push * 0.5;
  p.z += push * 0.35;

  float dd = length(p.xy - uPulse.xy);
  float ring = exp(-pow((dd - uPulse.z * 4.0) * 2.2, 2.0)) * exp(-uPulse.z * 1.3);
  p.z += ring * 0.6;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float boost = glow + ring * 1.2 + push * 0.5;
  float sz = uSize * (0.55 + aRand.z * 0.9) * (1.0 + boost * 0.6);
  gl_PointSize = sz * uPixelRatio * (10.0 / -mv.z);

  vec3 col = mix(aFromC, aToC, f);
  col = mix(col, uGlow, clamp(boost * 0.55, 0.0, 0.85));
  vColor = col;

  float alpha = mix(0.95, 0.7, uLight) * (0.78 + 0.22 * sin(uTime * (0.6 + aRand.z) + aRand.x * 40.0));
  alpha *= fade * uDim * (1.0 + boost * 0.4);
  vAlpha = alpha;
}
`;

const fragmentShader = /* glsl */ `
uniform float uLight;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = mix(pow(a, 1.5), smoothstep(0.5, 0.25, d), uLight);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, clamp(a * vAlpha, 0.0, 1.0));
}
`;

// Ambient stars: always present, so the half of the screen without a figure
// never looks empty. They drift upwards slowly and twinkle; depth gives parallax.
const starVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute vec4 aStar;   // phase, speed, size, brightness
varying float vAlpha;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * 0.04 * aStar.y + 6.5, 13.0) - 6.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.2 + aStar.z * 1.8) * uPixelRatio * (10.0 / -mv.z);
  float tw = 0.55 + 0.45 * sin(uTime * (0.5 + aStar.y) + aStar.x * 6.2831);
  vAlpha = aStar.w * tw;
}
`;
const starFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
}
`;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// GLSL's mat2(c, -s, s, c) * v, mirrored for the CPU.
function rot2(v, i, j, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const x = v[i];
  const y = v[j];
  v[i] = c * x + s * y;
  v[j] = -s * x + c * y;
}

/** CPU twin of the shader's `animate` (position only). Keep the two in step. */
function animateCPU(mode, p, d, t) {
  if (mode === 1) {
    const k = 1 + 0.018 * Math.sin(t * 1.3);
    p[0] *= k;
    p[1] *= k;
    p[2] *= k;
    rot2(p, 0, 2, t * 0.14);
    rot2(p, 1, 2, 0.32);
  } else if (mode === 2) {
    rot2(p, 0, 2, t * 0.16);
    rot2(p, 1, 2, Math.sin(t * 0.21) * 0.12);
  } else if (mode === 3) {
    const m = t % 1.15;
    const b = Math.exp(-(((m - 0.1) * 11) ** 2)) * 0.08 + Math.exp(-(((m - 0.34) * 11) ** 2)) * 0.05;
    p[0] *= 1 + b;
    p[1] *= 1 + b;
    p[2] *= 1 + b;
  } else if (mode === 4) {
    p[1] *= 0.35 + 0.75 * (0.5 + 0.5 * Math.sin(d * 0.9 - t * 2.3));
  } else if (mode === 5) {
    rot2(p, 1, 2, -0.35);
  } else if (mode === 6) {
    rot2(p, 0, 2, Math.sin(t * 0.35) * 0.3);
    p[1] += Math.sin(t * 0.8 + p[0] * 0.7) * 0.05;
  } else if (mode === 7) {
    if (d >= 0) {
      const r = (d + t * 0.16) % 1;
      p[0] *= r * 2.8;
      p[1] *= r * 2.8;
    }
    rot2(p, 1, 2, -0.5);
  } else if (mode === 8) {
    p[1] +=
      0.34 * Math.sin(p[0] * 1.1 + t * 0.8) * Math.cos(p[2] * 0.9 + t * 0.55) +
      0.14 * Math.sin((p[0] + p[2]) * 2.2 - t * 1.3);
    rot2(p, 0, 2, t * 0.05);
    rot2(p, 1, 2, -0.62);
  }
}

export class ParticleField {
  constructor(host) {
    this.host = host;
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.compact = window.innerWidth < 760;
    this.n = this.compact ? 5500 : 14000;

    this.renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    // Background visuals don't need retina density; capping it is the biggest GPU saving.
    this.dpr = Math.min(window.devicePixelRatio || 1, this.compact ? 1.25 : 1.5);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setClearColor(0x000000, 0);
    host.querySelectorAll('canvas').forEach((c) => c.remove());
    host.appendChild(this.renderer.domElement);

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
    this.camera.position.set(0, 0, CAM_Z);

    const n = this.n;
    this.rand = randoms(n);
    this.geo = new BufferGeometry();
    const attr = (name, size) => {
      const a = new BufferAttribute(new Float32Array(n * size), size);
      this.geo.setAttribute(name, a);
      return a;
    };
    this.aFrom = attr('aFrom', 3);
    this.aTo = attr('aTo', 3);
    this.aFromD = attr('aFromD', 1);
    this.aToD = attr('aToD', 1);
    this.aFromC = attr('aFromC', 3);
    this.aToC = attr('aToC', 3);
    this.geo.setAttribute('aRand', new BufferAttribute(this.rand, 4));
    // `position` is required by three for draw counts; the shader ignores it.
    this.geo.setAttribute('position', this.aTo);

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 1 },
        uFromMode: { value: 0 },
        uToMode: { value: 0 },
        uFromX: { value: new Vector3(0, 0, 1) },
        uToX: { value: new Vector3(0, 0, 1) },
        uMouse: { value: new Vector3(99, 99, 0) },
        uPulse: { value: new Vector3(0, 0, 100) },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uSize: { value: this.compact ? 3.3 : 3.1 },
        uDim: { value: 1 },
        uCalm: { value: this.calm ? 1 : 0 },
        uLight: { value: 0 },
        uGlow: { value: new Color('#ffffff') },
      },
    });
    this.points = new Points(this.geo, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    const S = this.compact ? 350 : 900;
    const sPos = new Float32Array(S * 3);
    const sAttr = new Float32Array(S * 4);
    for (let i = 0; i < S; i++) {
      const z = -1.5 - this.rand[(i * 5) % this.rand.length] * 8;
      const spread = (CAM_Z - z) / CAM_Z; // wider further back, so the screen stays covered
      sPos[i * 3] = (this.rand[(i * 5 + 1) % this.rand.length] - 0.5) * 18 * spread;
      sPos[i * 3 + 1] = (this.rand[(i * 5 + 2) % this.rand.length] - 0.5) * 13;
      sPos[i * 3 + 2] = z;
      sAttr[i * 4] = this.rand[(i * 5 + 3) % this.rand.length];
      sAttr[i * 4 + 1] = this.rand[(i * 5 + 4) % this.rand.length];
      sAttr[i * 4 + 2] = Math.pow(this.rand[(i * 3 + 7) % this.rand.length], 3);
      sAttr[i * 4 + 3] = 0.25 + this.rand[(i * 11 + 5) % this.rand.length] * 0.6;
    }
    this.starGeo = new BufferGeometry();
    this.starGeo.setAttribute('position', new BufferAttribute(sPos, 3));
    this.starGeo.setAttribute('aStar', new BufferAttribute(sAttr, 4));
    this.starMat = new ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uColor: { value: new Color('#c9d0ff') },
        uOpacity: { value: 1 },
      },
    });
    this.stars = new Points(this.starGeo, this.starMat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    this.cache = new Map();
    this.colorCache = new WeakMap(); // shape -> { dark, light } colour buffers
    this.frameAvg = 16;
    this.frameCount = 0;
    this.current = null; // { key, side, shape }
    this.pending = null;
    this.pointer = { x: 0, y: 0, active: false, strength: 0 };
    this.pulseStart = -100;
    this.time = 0;
    this.paused = false;

    this.applyTheme();
    this.resize();
    this.onResize = () => {
      // On phones the browser bar slides in and out while scrolling, which fires
      // resize with a slightly different height. Re-allocating the canvas then
      // stutters, and the canvas is sized to the tallest viewport anyway.
      const w = this.host.clientWidth || window.innerWidth;
      const h = this.host.clientHeight || window.innerHeight;
      if (w === this.width && Math.abs(h - this.height) < 160) return;
      this.resize();
    };
    window.addEventListener('resize', this.onResize);
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  get theme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  /**
   * Build every shape (and its colours) ahead of time, one per idle moment,
   * so scrolling never pays the ~10 ms it takes to generate one.
   */
  warm() {
    const keys = Object.keys(SHAPES).filter((k) => !this.cache.has(k));
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
    const next = () => {
      if (this.destroyed) return;
      const key = keys.shift();
      if (!key) return;
      if (!this.cache.has(key)) {
        const shape = buildShape(key, this.n);
        this.cache.set(key, shape);
        this.colorsFor(shape);
      }
      idle(next);
    };
    idle(next);
  }

  async shape(key) {
    if (!this.cache.has(key)) this.cache.set(key, buildShape(key, this.n));
    return this.cache.get(key);
  }

  colorsFor(shape) {
    let entry = this.colorCache.get(shape);
    if (!entry) this.colorCache.set(shape, (entry = {}));
    if (!entry[this.theme]) entry[this.theme] = this.buildColors(shape);
    return entry[this.theme];
  }

  buildColors(shape) {
    const pal = PALETTES[this.theme];
    const c1 = new Color(pal[shape.palette[0]]);
    const c2 = new Color(pal[shape.palette[1]]);
    const out = new Float32Array(this.n * 3);
    const light = this.theme === 'light';
    const tmp = new Color();
    const white = new Color(1, 1, 1);
    for (let i = 0; i < this.n; i++) {
      tmp.copy(c1).lerp(c2, this.rand[i * 4 + 1]);
      if (!light) tmp.lerp(white, this.rand[i * 4 + 2] * 0.16);
      out[i * 3] = tmp.r;
      out[i * 3 + 1] = tmp.g;
      out[i * 3 + 2] = tmp.b;
    }
    return out;
  }

  xformFor(shape, side) {
    const aspect = this.width / this.height;
    const halfH = Math.tan(((FOV / 2) * Math.PI) / 180) * CAM_Z;
    const halfW = halfH * aspect;
    const narrow = aspect < 0.9;
    if (narrow || side === 0) {
      const room = narrow ? halfW * 0.92 : Math.min(halfW, halfH) * 0.9;
      return new Vector3(0, narrow ? 0.4 : 0, Math.min(1.05, room / shape.extent, (halfH * 0.85) / shape.extent));
    }
    const half = halfW * 0.5;
    const scale = Math.min(1.05, (half * 0.9) / shape.extent, (halfH * 0.88) / shape.extent);
    return new Vector3(side * half, 0, scale);
  }

  /** Morph to a shape. `side`: 1 = right half, -1 = left half, 0 = centred. */
  async setTarget(key, side = 0) {
    this.pending = { key, side };
    const shape = await this.shape(key);
    if (this.pending?.key !== key || this.pending?.side !== side) return; // superseded
    if (this.current && this.current.key === key && this.current.side === side) return;
    const fromChanged = this.bake();
    const first = !this.current;
    this.current = { key, side, shape };
    this.aTo.array.set(shape.pos);
    this.aToD.array.set(shape.data);
    this.aToC.array.set(this.colorsFor(shape));
    const u = this.material.uniforms;
    u.uToMode.value = shape.mode;
    u.uToX.value.copy(this.xformFor(shape, side));
    if (first) {
      // Assemble from a loose cloud on first load.
      const from = this.aFrom.array;
      for (let i = 0; i < from.length; i++) from[i] = (this.rand[(i * 7) % this.rand.length] - 0.5) * 14;
      this.aFromC.array.set(this.aToC.array);
      u.uFromMode.value = 0;
      u.uFromX.value.set(0, 0, 1);
    }
    // Only re-upload what changed: the new target, plus "from" if it was rebuilt.
    const dirty = [this.aTo, this.aToD, this.aToC];
    if (first || fromChanged) dirty.push(this.aFrom, this.aFromD, this.aFromC);
    dirty.forEach((a) => (a.needsUpdate = true));
    u.uProgress.value = 0;
  }

  /**
   * Hand the current state over to the "from" buffers before a new morph.
   * A finished morph is swapped exactly (animation carries on seamlessly);
   * a morph in flight is baked to world space, mirroring the shader's motion.
   */
  bake() {
    const u = this.material.uniforms;
    const p = u.uProgress.value;
    const n = this.n;
    const F = this.aFrom.array;
    const T = this.aTo.array;
    const FC = this.aFromC.array;
    const TC = this.aToC.array;
    const FD = this.aFromD.array;
    const TD = this.aToD.array;
    if (p >= 1) {
      // Swap the buffers: the old target becomes "from" without copying or
      // re-uploading anything; the old "from" will be overwritten as the new target.
      [this.aFrom, this.aTo] = [this.aTo, this.aFrom];
      [this.aFromD, this.aToD] = [this.aToD, this.aFromD];
      [this.aFromC, this.aToC] = [this.aToC, this.aFromC];
      this.geo.setAttribute('aFrom', this.aFrom);
      this.geo.setAttribute('aTo', this.aTo);
      this.geo.setAttribute('aFromD', this.aFromD);
      this.geo.setAttribute('aToD', this.aToD);
      this.geo.setAttribute('aFromC', this.aFromC);
      this.geo.setAttribute('aToC', this.aToC);
      u.uFromX.value.copy(u.uToX.value);
      u.uFromMode.value = u.uToMode.value;
      return false;
    }
    const fx = u.uFromX.value;
    const tx = u.uToX.value;
    const fm = u.uFromMode.value;
    const tm = u.uToMode.value;
    const t = this.time;
    const calm = this.calm ? 1 : 0;
    const a = [0, 0, 0];
    const b = [0, 0, 0];
    const R = this.rand;
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      const d = R[i * 4] * 0.35;
      const f = smooth(d, d + 0.65, p);
      a[0] = F[j]; a[1] = F[j + 1]; a[2] = F[j + 2];
      b[0] = T[j]; b[1] = T[j + 1]; b[2] = T[j + 2];
      animateCPU(fm, a, FD[i], t);
      animateCPU(tm, b, TD[i], t);
      const sc = Math.sin(f * Math.PI) * (1 - calm * 0.8) * (fx.z + (tx.z - fx.z) * f);
      const wa0 = a[0] * fx.z + fx.x, wa1 = a[1] * fx.z + fx.y, wa2 = a[2] * fx.z;
      const wb0 = b[0] * tx.z + tx.x, wb1 = b[1] * tx.z + tx.y, wb2 = b[2] * tx.z;
      F[j] = wa0 + (wb0 - wa0) * f + (R[i * 4 + 1] - 0.5) * 2.6 * sc;
      F[j + 1] = wa1 + (wb1 - wa1) * f + (R[i * 4 + 2] - 0.5) * 2.0 * sc;
      F[j + 2] = wa2 + (wb2 - wa2) * f + (R[i * 4 + 3] - 0.5) * 2.4 * sc;
      for (let k = 0; k < 3; k++) FC[j + k] += (TC[j + k] - FC[j + k]) * f;
      FD[i] = f > 0.5 ? TD[i] : FD[i];
    }
    u.uFromX.value.set(0, 0, 1); // "from" now holds world positions
    u.uFromMode.value = 0;
    return true;
  }

  applyTheme() {
    const light = this.theme === 'light';
    const u = this.material.uniforms;
    u.uLight.value = light ? 1 : 0;
    // Dark dots on a light background read heavier than glowing ones: go finer.
    u.uSize.value = (this.compact ? 3.3 : 3.1) * (light ? 0.78 : 1);
    u.uGlow.value.set(PALETTES[this.theme].glow);
    this.material.blending = light ? NormalBlending : AdditiveBlending;
    this.material.needsUpdate = true;
    if (this.starMat) {
      this.starMat.blending = light ? NormalBlending : AdditiveBlending;
      this.starMat.uniforms.uColor.value.set(light ? '#3f3a6b' : '#c9d0ff');
      this.starMat.uniforms.uOpacity.value = light ? 0.55 : 1;
      this.starMat.needsUpdate = true;
    }
    if (this.current) {
      this.aToC.array.set(this.colorsFor(this.current.shape));
      this.aFromC.array.set(this.aToC.array);
      this.aToC.needsUpdate = true;
      this.aFromC.needsUpdate = true;
    }
    if (this.width) this.resize();
  }

  resize() {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const narrow = w / h < 0.9;
    // On phones the figure sits behind the text: keep it a quiet backdrop.
    this.material.uniforms.uDim.value = narrow ? (this.theme === 'light' ? 0.3 : 0.38) : 1;
    if (this.current) {
      const u = this.material.uniforms;
      u.uToX.value.copy(this.xformFor(this.current.shape, this.current.side));
    }
  }

  ndcToWorld(nx, ny) {
    const halfH = Math.tan(((FOV / 2) * Math.PI) / 180) * CAM_Z;
    return [nx * halfH * (this.width / this.height), ny * halfH];
  }

  setPointer(nx, ny, active) {
    this.pointer.x = nx;
    this.pointer.y = ny;
    this.pointer.active = active && !this.calm;
  }

  pulse(nx, ny) {
    const [x, y] = this.ndcToWorld(nx, ny);
    this.material.uniforms.uPulse.value.set(x, y, 0);
    this.pulseStart = this.time;
  }

  setPaused(p) {
    this.paused = p;
    if (!p) this.last = performance.now();
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (this.paused || document.hidden) return;
    const frameMs = now - this.last;
    const dt = Math.min(0.05, frameMs / 1000);
    this.last = now;
    if (frameMs < 100) {
      this.frameAvg = this.frameAvg * 0.95 + frameMs * 0.05;
      if (++this.frameCount > 120 && this.frameAvg > 24 && this.dpr > 1) {
        // Struggling device: render fewer pixels. Barely visible behind text.
        this.dpr = Math.max(1, this.dpr - 0.25);
        this.renderer.setPixelRatio(this.dpr);
        this.material.uniforms.uPixelRatio.value = this.dpr;
        this.starMat.uniforms.uPixelRatio.value = this.dpr;
        this.renderer.setSize(this.width, this.height, false);
        this.frameCount = 0;
        this.frameAvg = 16;
      }
    }
    this.time += dt * (this.calm ? 0.2 : 1);
    const u = this.material.uniforms;
    u.uTime.value = this.time;
    this.starMat.uniforms.uTime.value = this.time;
    u.uProgress.value = Math.min(1, u.uProgress.value + dt / (this.calm ? 0.6 : MORPH_SECONDS));

    const k = 1 - Math.exp(-dt * 4);
    this.pointer.strength += ((this.pointer.active ? 1 : 0) - this.pointer.strength) * k;
    const [mx, my] = this.ndcToWorld(this.pointer.x, this.pointer.y);
    u.uMouse.value.set(mx, my, this.pointer.strength);
    u.uPulse.value.z = this.time - this.pulseStart;

    if (!this.calm) {
      this.camera.position.x += (this.pointer.x * 0.45 - this.camera.position.x) * k;
      this.camera.position.y += (this.pointer.y * 0.3 - this.camera.position.y) * k;
      this.camera.lookAt(0, 0, 0);
    }
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.geo.dispose();
    this.starGeo.dispose();
    this.starMat.dispose();
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
