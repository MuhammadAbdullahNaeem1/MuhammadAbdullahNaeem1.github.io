// Point-cloud targets for the particle field. Every generator fills exactly `n`
// points so particles map 1:1 from one shape to the next.
//
// A generator returns { pos, data?, extent, mode, palette }:
//   pos      Float32Array(n*3) positions, roughly centred on the origin
//   data     Float32Array(n) per-point value the shader animation uses (optional)
//   colors   Float32Array(n*3) explicit per-point colours (optional; else palette)
//   extent   half-width in world units, used to scale the figure into its half of the screen
//   mode     which animation the vertex shader applies (see MODES)
//   palette  [from, to] colour keys used when `colors` is absent

export const MODES = {
  still: 0,
  neural: 1,
  spin: 2,
  heart: 3,
  wave: 4,
  radar: 5,
  drift: 6,
  ripple: 7,
  terrain: 8,
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-9))) * Math.cos(2 * Math.PI * r());

/** Helpers that write into a shared buffer. */
function writer(n) {
  const pos = new Float32Array(n * 3);
  const data = new Float32Array(n);
  return {
    pos,
    data,
    set(i, x, y, z, d = 0) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      data[i] = d;
    },
  };
}

/** Pick a point along a list of segments, weighted by length. */
function segmentSampler(segs) {
  const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0)));
  const total = lens.reduce((s, l) => s + l, 0);
  return (r) => {
    let t = r() * total;
    let k = 0;
    while (k < segs.length - 1 && (t -= lens[k]) > 0) k++;
    const [a, b] = segs[k];
    const u = r();
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * u, u];
  };
}

const rect = (x0, y0, x1, y1, z = 0) => [
  [[x0, y0, z], [x1, y0, z]],
  [[x1, y0, z], [x1, y1, z]],
  [[x1, y1, z], [x0, y1, z]],
  [[x0, y1, z], [x0, y0, z]],
];

// ---------------------------------------------------------------------------

/**
 * Hero: a neural orb. A dense, slightly rippled shell laced with signal arcs
 * between nodes, around a faint inner core: full from every angle, no gaps.
 * `data` is latitude (0 bottom, 1 top) for the shader's scanning band.
 */
function neural(n, r) {
  const R = 2.45;
  const K = 64;
  const nodes = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < K; k++) {
    const y = 1 - ((k + 0.5) / K) * 2;
    const rad = Math.sqrt(1 - y * y);
    nodes.push([Math.cos(golden * k) * rad, y, Math.sin(golden * k) * rad]);
  }
  const arcs = [];
  nodes.forEach((p, i) => {
    nodes
      .map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
      .filter(([j]) => j > i)
      .sort((x, y) => x[1] - y[1])
      .slice(0, 3)
      .forEach(([j]) => arcs.push([p, nodes[j]]));
  });
  const bump = (x, y, z) => 1 + 0.035 * Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 - y * 2.1);
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    const p = r();
    let x;
    let y;
    let z;
    let rad = R;
    if (p < 0.56) {
      // shell
      y = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - y * y);
      x = Math.cos(a) * s;
      z = Math.sin(a) * s;
      rad = R * bump(x, y, z) + gauss(r) * 0.03;
    } else if (p < 0.8) {
      // arcs along the surface between neighbouring nodes
      const [A, B] = arcs[Math.floor(r() * arcs.length)];
      const t = r();
      x = A[0] + (B[0] - A[0]) * t;
      y = A[1] + (B[1] - A[1]) * t;
      z = A[2] + (B[2] - A[2]) * t;
      const l = Math.hypot(x, y, z);
      x /= l;
      y /= l;
      z /= l;
      rad = R * 1.035;
    } else if (p < 0.9) {
      // node glows
      const c = nodes[Math.floor(r() * K)];
      x = c[0] + gauss(r) * 0.035;
      y = c[1] + gauss(r) * 0.035;
      z = c[2] + gauss(r) * 0.035;
      rad = R * 1.04;
    } else {
      // inner core
      y = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - y * y);
      x = Math.cos(a) * s;
      z = Math.sin(a) * s;
      rad = Math.cbrt(r()) * R * 0.42;
    }
    w.set(i, x * rad, y * rad, z * rad, (y + 1) / 2);
  }
  return { ...w, extent: 2.6, mode: MODES.neural, palette: ['violet', 'cyan'] };
}

/** Experience: a slowly turning double helix, one strand per career track. */
function helix(n, r) {
  const w = writer(n);
  const H = 3.4;
  for (let i = 0; i < n; i++) {
    const t = r();
    const y = (t - 0.5) * 2 * H;
    const a = t * Math.PI * 5;
    const p = r();
    if (p < 0.8) {
      const strand = p < 0.4 ? 0 : Math.PI;
      w.set(i, Math.cos(a + strand) * 1.5 + gauss(r) * 0.03, y + gauss(r) * 0.03, Math.sin(a + strand) * 1.5 + gauss(r) * 0.03, t);
    } else {
      // rungs
      const k = Math.round(t * 22) / 22;
      const ya = (k - 0.5) * 2 * H;
      const aa = k * Math.PI * 5;
      const u = r() * 2 - 1;
      w.set(i, Math.cos(aa) * 1.5 * u, ya, Math.sin(aa) * 1.5 * u, k);
    }
  }
  return { ...w, extent: 1.8, mode: MODES.spin, palette: ['cyan', 'violet'] };
}

/** Work (default) and the multi-agent project: agents passing work between them. */
function agents(n, r, hubs = 3) {
  const K = 30;
  const nodes = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < K; k++) {
    const y = 1 - (k / (K - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const R = 2.5 + gauss(r) * 0.15;
    nodes.push([Math.cos(golden * k) * rad * R, y * R * 0.95, Math.sin(golden * k) * rad * R, 0.05 + r() * 0.05]);
  }
  const hubPts = Array.from({ length: hubs }, (_, h) => {
    const a = (h / hubs) * Math.PI * 2 + Math.PI / 2;
    return [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0, 0.2];
  });
  const all = [...nodes, ...hubPts];
  const segs = [];
  nodes.forEach((p, i) => {
    const near = nodes
      .map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1]);
    for (let k = 0; k < 2; k++) if (i < near[k][0]) segs.push([p, nodes[near[k][0]]]);
    const hub = hubPts.reduce((best, h) =>
      (p[0] - h[0]) ** 2 + (p[1] - h[1]) ** 2 < (p[0] - best[0]) ** 2 + (p[1] - best[1]) ** 2 ? h : best,
    );
    if (i % 2 === 0) segs.push([p, hub]);
  });
  for (let a = 0; a < hubs; a++) segs.push([hubPts[a], hubPts[(a + 1) % hubs]]);
  const edge = segmentSampler(segs);
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    if (r() < 0.38) {
      const c = r() < 0.45 ? hubPts[Math.floor(r() * hubs)] : all[Math.floor(r() * all.length)];
      w.set(i, c[0] + gauss(r) * c[3], c[1] + gauss(r) * c[3], c[2] + gauss(r) * c[3], 0);
    } else {
      const [x, y, z, u] = edge(r);
      w.set(i, x, y, z, u);
    }
  }
  return { ...w, extent: 2.7, mode: MODES.spin, palette: ['violet', 'cyan'] };
}

/** Cardiac MRI: a beating heart with a faint scan grid. */
function heart(n, r) {
  const w = writer(n);
  const S = 2.2;
  for (let i = 0; i < n; i++) {
    let x;
    let y;
    let f;
    do {
      x = (r() * 2 - 1) * 1.25;
      y = (r() * 2 - 1) * 1.3 + 0.1;
      f = (x * x + y * y - 1) ** 3 - x * x * y * y * y;
    } while (f > 0);
    const depth = Math.cbrt(-f) * 0.4;
    const surface = r() < 0.55;
    const z = surface ? (r() < 0.5 ? -1 : 1) * depth : (r() * 2 - 1) * depth;
    w.set(i, x * S, y * S - 0.25, z * S, Math.hypot(x, y));
  }
  return { ...w, extent: 2.8, mode: MODES.heart, palette: ['coral', 'warm'] };
}

/** Voice agent: a speech waveform rendered as amplitude bars. */
function waveform(n, r) {
  const bursts = [];
  for (let c = -2.9; c < 2.9; c += 0.4 + r() * 0.6) bursts.push([c, 0.5 + r() * 1.4, 0.16 + r() * 0.3]);
  const env = (x) => {
    let a = 0.05;
    for (const [bc, amp, wd] of bursts) a += amp * Math.exp(-(((x - bc) / wd) ** 2));
    a *= 0.65 + 0.35 * Math.abs(Math.sin(x * 11));
    return Math.min(2.2, a) * Math.max(0, Math.min(1, (3.5 - Math.abs(x)) / 0.6));
  };
  const w = writer(n);
  const bar = 0.08;
  for (let i = 0; i < n; i++) {
    const x = Math.round(((r() * 2 - 1) * 3.5) / bar) * bar;
    w.set(i, x, (r() * 2 - 1) * env(x), gauss(r) * 0.05, x);
  }
  return { ...w, extent: 3.6, mode: MODES.wave, palette: ['cyan', 'violet'] };
}

/** Inbox manager: an envelope. */
function envelope(n, r) {
  const W = 2.3;
  const H = 1.5;
  const segs = [
    ...rect(-W, -H, W, H),
    [[-W, H, 0.05], [0, 0.05, 0.25]],
    [[W, H, 0.05], [0, 0.05, 0.25]],
    [[-W, -H, 0.05], [-0.5, 0.2, 0.15]],
    [[W, -H, 0.05], [0.5, 0.2, 0.15]],
  ];
  const edge = segmentSampler(segs);
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    if (r() < 0.62) {
      const [x, y, z] = edge(r);
      w.set(i, x + gauss(r) * 0.012, y + gauss(r) * 0.012, z, 1);
    } else {
      w.set(i, (r() * 2 - 1) * W, (r() * 2 - 1) * H, (r() - 0.5) * 0.08, 0);
    }
  }
  return { ...w, extent: 2.5, mode: MODES.drift, palette: ['cyan', 'violet'] };
}

/** Churn radar: rings, crosshairs and at-risk blips, with a sweeping beam. */
function radar(n, r) {
  const R = 2.5;
  const blips = Array.from({ length: 7 }, () => {
    const a = r() * Math.PI * 2;
    const d = 0.5 + r() * 1.8;
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    const p = r();
    let x;
    let y;
    if (p < 0.5) {
      const ring = 1 + Math.floor(r() * 4);
      const a = r() * Math.PI * 2;
      x = Math.cos(a) * (R * ring) / 4;
      y = Math.sin(a) * (R * ring) / 4;
    } else if (p < 0.68) {
      const u = (r() * 2 - 1) * R;
      [x, y] = r() < 0.5 ? [u, 0] : [0, u];
    } else if (p < 0.86) {
      const b = blips[Math.floor(r() * blips.length)];
      x = b[0] + gauss(r) * 0.06;
      y = b[1] + gauss(r) * 0.06;
    } else {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * R;
      x = Math.cos(a) * d;
      y = Math.sin(a) * d;
    }
    w.set(i, x, y, gauss(r) * 0.02, Math.atan2(y, x));
  }
  return { ...w, extent: 2.6, mode: MODES.radar, palette: ['coral', 'warm'] };
}

/** NL2SQL: a database, three stacked cylinders. */
function database(n, r) {
  const w = writer(n);
  const R = 1.6;
  const h = 0.85;
  const gap = 0.22;
  for (let i = 0; i < n; i++) {
    const disk = Math.floor(r() * 3);
    const yc = (disk - 1) * (h + gap);
    const a = r() * Math.PI * 2;
    const p = r();
    let y;
    let rad = R;
    if (p < 0.5) y = yc + (r() < 0.5 ? -h / 2 : h / 2);
    else if (p < 0.85) y = yc + (r() - 0.5) * h;
    else {
      y = yc + h / 2;
      rad = Math.sqrt(r()) * R;
    }
    w.set(i, Math.cos(a) * rad, y, Math.sin(a) * rad, disk / 2);
  }
  return { ...w, extent: 1.7, mode: MODES.spin, palette: ['cyan', 'violet'] };
}

/** Legal document RAG: a fanned stack of pages with lines of text. */
function documents(n, r) {
  const pages = [
    [-0.5, -0.25, -0.3, 0.12],
    [0, 0, 0, 0],
    [0.5, 0.25, 0.3, -0.12],
  ];
  const W = 1.3;
  const H = 1.75;
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    const [ox, oy, oz, rot] = pages[Math.floor(r() * pages.length)];
    let x;
    let y;
    if (r() < 0.35) {
      const side = segmentSampler(rect(-W, -H, W, H))(r);
      [x, y] = side;
    } else {
      const line = Math.floor(r() * 11);
      y = H - 0.35 - line * 0.29;
      const len = line === 0 ? 1.1 : line % 4 === 3 ? 1.3 : 2.0;
      x = -W + 0.3 + r() * len;
    }
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    w.set(i, x * c - y * s + ox, x * s + y * c + oy, oz + gauss(r) * 0.01, 0);
  }
  return { ...w, extent: 2.1, mode: MODES.drift, palette: ['violet', 'warm'] };
}

/** E-commerce: a shopping bag. */
function bag(n, r) {
  const segs = [
    [[-1.7, -1.8, 0], [1.7, -1.8, 0]],
    [[1.7, -1.8, 0], [1.45, 1.2, 0]],
    [[1.45, 1.2, 0], [-1.45, 1.2, 0]],
    [[-1.45, 1.2, 0], [-1.7, -1.8, 0]],
  ];
  const edge = segmentSampler(segs);
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    const p = r();
    if (p < 0.45) {
      const [x, y] = edge(r);
      w.set(i, x, y, gauss(r) * 0.02, 1);
    } else if (p < 0.62) {
      const a = r() * Math.PI;
      w.set(i, Math.cos(a) * 0.75, 1.2 + Math.sin(a) * 0.95, gauss(r) * 0.03, 1);
    } else {
      const y = -1.8 + r() * 3;
      const half = 1.7 - ((y + 1.8) / 3) * 0.25;
      w.set(i, (r() * 2 - 1) * half, y, (r() - 0.5) * 0.1, 0);
    }
  }
  return { ...w, extent: 1.9, mode: MODES.drift, palette: ['warm', 'coral'] };
}

/** Skills: orbits around a core. */
function orbits(n, r) {
  const tilts = [
    [0.0, 0.0],
    [1.05, 0.4],
    [-1.05, 0.4],
    [Math.PI / 2, 0.0],
  ];
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    if (r() < 0.2) {
      const s = 0.35;
      w.set(i, gauss(r) * s, gauss(r) * s, gauss(r) * s, -1);
      continue;
    }
    const k = Math.floor(r() * tilts.length);
    const [ax, az] = tilts[k];
    const R = 1.6 + k * 0.32;
    const a = r() * Math.PI * 2;
    let x = Math.cos(a) * R;
    let y = gauss(r) * 0.015;
    let z = Math.sin(a) * R;
    // tilt around x then z
    const y1 = y * Math.cos(ax) - z * Math.sin(ax);
    const z1 = y * Math.sin(ax) + z * Math.cos(ax);
    y = y1;
    z = z1;
    const x2 = x * Math.cos(az) - y * Math.sin(az);
    const y2 = x * Math.sin(az) + y * Math.cos(az);
    w.set(i, x2, y2, z, k);
  }
  return { ...w, extent: 2.6, mode: MODES.spin, palette: ['violet', 'cyan'] };
}

/** Contact: a signal broadcasting outwards. */
function signal(n, r) {
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    if (r() < 0.12) {
      w.set(i, gauss(r) * 0.12, gauss(r) * 0.12, gauss(r) * 0.12, -1);
      continue;
    }
    const f = r();
    const a = r() * Math.PI * 2;
    w.set(i, Math.cos(a), Math.sin(a), gauss(r) * 0.02, f);
  }
  return { ...w, extent: 2.8, mode: MODES.ripple, palette: ['cyan', 'violet'] };
}

/**
 * About: a calm wave surface, a round "pool" of dots on a grid. The height
 * and the tilt are computed in the shader, so here it is a flat disc.
 */
function terrain(n, r) {
  const R = 3.1;
  const step = R * Math.sqrt(Math.PI / n);
  const pts = [];
  for (let x = -R; x <= R; x += step)
    for (let z = -R; z <= R; z += step) if (x * x + z * z <= R * R) pts.push([x, z]);
  const w = writer(n);
  for (let i = 0; i < n; i++) {
    let x;
    let z;
    if (i < pts.length) [x, z] = pts[i];
    else {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * R;
      x = Math.cos(a) * d;
      z = Math.sin(a) * d;
    }
    w.set(i, x, 0, z, Math.hypot(x, z));
  }
  return { ...w, extent: 3.2, mode: MODES.terrain, palette: ['cyan', 'violet'] };
}

export const SHAPES = {
  neural,
  helix,
  agents: (n, r) => agents(n, r, 3),
  heart,
  waveform,
  envelope,
  radar,
  database,
  documents,
  bag,
  orbits,
  signal,
  terrain,
};

/** Which symbol each project turns the field into. */
export const PROJECT_SHAPES = {
  'symptomsense-ai': 'heart',
  logiflow: 'agents',
  'dental-voice-agent': 'waveform',
  'ai-inbox-manager': 'envelope',
  'churn-radar': 'radar',
  nl2sql: 'database',
  'aesh-summer': 'bag',
  'legal-doc-intelligence': 'documents',
};

export function buildShape(key, n, seed = 1) {
  const gen = SHAPES[key] || SHAPES.agents;
  return gen(n, rng(seed + key.length * 7919));
}

export function randoms(n) {
  const r = rng(2026);
  const out = new Float32Array(n * 4);
  for (let i = 0; i < out.length; i++) out[i] = r();
  return out;
}
