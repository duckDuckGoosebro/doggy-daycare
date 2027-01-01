// Pixel renderer: turns rounded 3D parts into shaded, outlined pixel art in the style of a handheld console.
// Pure math up to pixels(), so it also runs in node for the tests.

// outline, three shadows, the color itself, two lights: the same steps the sprite sheets use, measured from them
const STEPS = [[0.58, 0.53, 0.58], [0.7, 0.645, 0.67], [0.84, 0.795, 0.81], [1, 1, 1], [1.05, 1.1, 1.2], [1.1, 1.21, 1.4]], ramps = new Map();
export function ramp(hex) {
  if (!ramps.has(hex)) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), light = (c[0] * 3 + c[1] * 4 + c[2]) / 8, dark = light < 95, k = Math.min(1, Math.max(0, (light - 45) / 60));
    ramps.set(hex, [[78, 45, 38].map((v, i) => Math.round([27, 20, 22][i] * (1 - k) + v * k)), ...STEPS.map((s, n) => c.map((v, i) => Math.min(255, Math.round(n > 3 && dark ? v * [1.14, 1.34][n - 4] + 3 : v * s[i]))))]);
  }
  return ramps.get(hex);
}

export const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}

// how each coat catches the light
const TEXTURES = {
  fluffy: (x, y) => (noise(x * 0.3 + y * 0.12, y * 0.2 - x * 0.05) - 0.5) * 0.75, curly: (x, y) => Math.sin(x * 0.95 + 1.6 * Math.sin(y * 0.6)) * Math.sin(y * 0.95) * 0.3,
  long: (x, y) => (noise(x * 0.5 + y * 0.06, y * 0.07) - 0.5) * 0.8, wire: (x, y) => (noise(x * 0.7 + y * 0.45, y * 0.3) - 0.5) * 0.7, leaf: (x, y) => (noise(x * 0.4, y * 0.4) - 0.5) * 1.1,
};
const TUFTS = { fluffy: [0.13, 5.5], curly: [0.09, 4.5], wire: [0.15, 3.2], long: [0.06, 4], leaf: [0.16, 5] }; // [how far they stick out, pixels per tuft]
const LIGHT = [-0.46, -0.68, 0.57];

export class Stage {
  constructor(w, h) {
    const n = w * h;
    Object.assign(this, { w, h, z: new Float32Array(n).fill(-1e9), lum: new Float32Array(n), group: new Int16Array(n), color: Array(n), flat: Array(n), groups: 0,
      sum: new Float64Array(n), nx: new Float64Array(n), ny: new Float64Array(n), nz: new Float64Array(n), top: new Float32Array(n), who: new Int16Array(n) });
  }

  // parts melt into each other. part: [x1, y1, z1, r1, x2, y2, z2, r2, color]. paint(x, y, z, part) may pick another color
  blob(parts, { tex, paint, soft = 1.6, shade = 0 } = {}) {
    const { w, h, sum, nx, ny, nz, top, who } = this, tuft = TUFTS[tex], touched = [], id = ++this.groups;
    parts.forEach(([ax, ay, az, ar, bx = ax, by = ay, bz = az, br = ar], p) => {
      const grow = 1 + (tuft ? tuft[0] : 0), dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
      const x0 = Math.max(0, Math.floor(Math.min(ax - ar * grow, bx - br * grow))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax + ar * grow, bx + br * grow)));
      const y0 = Math.max(0, Math.floor(Math.min(ay - ar * grow, by - br * grow))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay + ar * grow, by + br * grow)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let t = L2 > 0.01 ? ((x - ax) * dx + (y - ay) * dy) / L2 : bz > az ? 1 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const r0 = ar + (br - ar) * t, ox = x - ax - dx * t, oy = y - ay - dy * t, d2 = ox * ox + oy * oy;
        let r = r0;
        if (tuft && d2 > r0 * r0 * 0.5) { const k = (Math.atan2(oy, ox) * r0 + t * L) / tuft[1]; r = r0 * (1 + tuft[0] * (2 * Math.abs(k - Math.floor(k + 0.5)) * 2 - 0.9)); }
        if (d2 >= r * r || r < 0.3) continue;
        const up = Math.sqrt(r * r - d2), z = az + (bz - az) * t + up, i = y * w + x, e = Math.exp(z / soft);
        if (!sum[i]) { touched.push(i); top[i] = -1e9; }
        sum[i] += e; nx[i] += e * ox / r; ny[i] += e * oy / r; nz[i] += e * up / r;
        if (z > top[i]) { top[i] = z; who[i] = p; }
      }
    });
    const [ox, oy] = parts[0], feel = TEXTURES[tex];
    for (const i of touched) {
      const z = soft * Math.log(sum[i]), len = Math.hypot(nx[i], ny[i], nz[i]) || 1;
      if (z > this.z[i]) {
        const x = i % w, y = (i / w) | 0;
        this.z[i] = z; this.group[i] = id; this.flat[i] = null;
        this.lum[i] = (nx[i] * LIGHT[0] + ny[i] * LIGHT[1] + nz[i] * LIGHT[2]) / len + shade + (feel ? feel(x - ox, y - oy) : 0);
        this.color[i] = paint?.(x, y, z, parts[who[i]]) || parts[who[i]][8];
      }
      sum[i] = nx[i] = ny[i] = nz[i] = 0;
    }
  }

  // a flat face with a lit top edge. points: [[x, y], ...]
  poly(points, color, z = 0, tone = 0.62) {
    const id = ++this.groups, { w, h } = this, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const inside = (x, y) => { let hit = false; for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [ax, ay] = points[i], [bx, by] = points[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit; } return hit; };
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(h, Math.max(...ys)); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(w, Math.max(...xs)); x++) {
      const i = y * w + x;
      if (z < this.z[i] || !inside(x + 0.5, y + 0.5)) continue;
      this.z[i] = z; this.group[i] = id; this.color[i] = color; this.flat[i] = null;
      this.lum[i] = !inside(x + 0.5, y - 0.6) || !inside(x - 0.6, y + 0.5) ? 0.9 : !inside(x + 0.5, y + 1.6) || !inside(x + 1.6, y + 0.5) ? 0.1 : tone;
    }
  }

  // unshaded detail on the surface, such as an eye. pick(u, v) gives a color or nothing; u and v run -1 to 1
  decal(cx, cy, z, rx, ry, pick, slack = 4) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.h - 1, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(this.w - 1, cx + rx); x++) {
      const i = y * this.w + x, c = this.z[i] > -1e8 && this.z[i] <= z + slack && pick((x - cx) / rx, (y - cy) / ry, x, y);
      if (c) this.flat[i] = c;
    }
  }

  // ink: outline color. The color 'mask' hides what is behind it and stays see-through
  pixels(ink) {
    const { w, h, z, lum, group, color, flat } = this, data = new Uint8ClampedArray(w * h * 4);
    const put = (i, [r, g, b]) => { data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = b; data[i * 4 + 3] = 255; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, near = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      const solid = (k) => z[k] > -1e8 && color[k] !== 'mask';
      if (!solid(i)) { const n = near.find((k) => k >= 0 && solid(k)); if (n >= 0) put(i, ink || ramp(color[n])[0]); continue; }
      if (flat[i]) { put(i, flatColor(flat[i])); continue; }
      const edge = near.some((j) => j >= 0 && group[j] !== group[i] && z[j] > z[i] + 1.6), v = lum[i];
      put(i, ramp(color[i])[edge ? 0 : v < -0.28 ? 1 : v < 0.12 ? 2 : v < 0.42 ? 3 : v < 0.84 ? 4 : v < 0.965 ? 5 : 6]);
    }
    return { w, h, data };
  }
}
const flats = new Map();
const flatColor = (hex) => { if (!flats.has(hex)) flats.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))); return flats.get(hex); };

export function toCanvas({ w, h, data }) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}

// double the pixels, rounding every diagonal step (the classic Scale2x rule). px: one 32-bit color per pixel
export function scale2x(px, W, H) {
  const w = W * 2, out = new Uint32Array(w * H * 2), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : px[y * W + x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1), i = y * 2 * w + x * 2;
    out[i] = c === a && c !== d && a !== b ? a : p; out[i + 1] = a === b && a !== c && b !== d ? b : p;
    out[i + w] = d === c && d !== b && c !== a ? c : p; out[i + w + 1] = b === d && b !== a && d !== c ? d : p;
  }
  return { w, h: H * 2, data: new Uint8ClampedArray(out.buffer) };
}
