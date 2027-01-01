// The 3D yards: a screen to leave up. Draws the three yards with WebGL and today's dogs in them, as their own sprites.
// The dogs' behavior is in yard-sim.js, their frames come from yard-worker.js.
import { h } from './html.js';
import { ANIMS, W, H, getAtlas, scaleOf } from './dog-art.js';
import { WIDTH, DEPTH, ROOM, PROPS, GATE, newHerd, gather, step, says } from './yard-sim.js';

const { sin, cos, PI, min, max, hypot, floor, round } = Math, YARDS = { small: 'Smalls', middle: 'Middle', top: 'Top' };
const clamp = (v, lo, hi) => max(lo, min(hi, v)), mix = (a, b, t) => a + (b - a) * t, rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const yardScreen = () => h`<div class="yards"><canvas id="yards3d" role="img" aria-label="The dogs in the day care yards, playing"></canvas><div id="ytags"></div>
  <div class="yhead"><a class="btn small" href="#day" aria-label="Back to the day">✕</a><b class="grow" id="yfeed"></b><b id="yclock"></b><button type="button" class="small primary" data-act="arrive">+ Add dog</button></div>
  <div class="ynav" role="group" aria-label="Choose a yard">${[['', 'All yards'], ...Object.entries(YARDS)].map(([y, label]) => h`<button type="button" data-view="${y}" aria-pressed="${!y}"><b>${label}</b><span></span></button>`)}</div></div>`;

// ---------- the world: boxes, one flat color a side ----------
// where each yard stands: [x, height, z]. A wide screen has Top on the hill behind the other two, a tall one has them in a row up the hill
const PLACES = { wide: { small: [-8.6, 0, 6.4], middle: [8.6, 0.8, 6.4], top: [0, 2.6, -6.6] }, tall: { small: [0, 0, 12.6], middle: [0, 1.5, 0], top: [0, 3, -12.6] } };
const LOOKS = { small: { grass: ['#8ccf63', '#82c55a'], trim: '#f07f9a', wall: '#d9a06a' }, middle: { grass: ['#74c05a', '#6ab552'], trim: '#4f9be0', wall: '#c08a58' }, top: { grass: ['#62b05a', '#59a552'], trim: '#f3b53f', wall: '#a87a52' } };
function buildWorld(places) {
  const out = [], shade = { up: 1, front: 0.84, side: 0.7, back: 0.6 };
  const quad = (a, b, c, d, color, k) => { const col = rgb(color).map((v) => v * k); for (const p of [a, b, c, a, c, d]) out.push(...p, ...col); };
  const box = (x, y, z, w, hgt, d, color, top = color) => { // x, z: middle. y: underside
    const [x0, x1, y1, z0, z1] = [x - w / 2, x + w / 2, y + hgt, z - d / 2, z + d / 2];
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, shade.up); quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], color, shade.front);
    quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], color, shade.side); quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], color, shade.side); quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], color, shade.back);
  };
  const flat = (x, y, z, w, d, color, k = 1) => quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], color, k);
  const round_ = (x, y, z, r, color, k = 1, squash = 1) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, b = ((i + 1) / 20) * 2 * PI; quad([x, y, z], [x + cos(b) * r, y, z + sin(b) * r * squash], [x + cos(a) * r, y, z + sin(a) * r * squash], [x, y, z], color, k); } };
  const tree = (x, y, z, s, leaf = '#3f9a4b') => { round_(x + 0.3 * s, y + 0.03, z + 0.2, 1.5 * s, '#4d8f48', 0.9); box(x, y, z, 0.45 * s, 1.7 * s, 0.45 * s, '#8a5a38'); box(x, y + 1.4 * s, z, 2.3 * s, 0.9 * s, 2.3 * s, leaf); box(x - 0.1 * s, y + 2.3 * s, z, 1.7 * s, 0.8 * s, 1.7 * s, '#4bab55'); box(x, y + 3.1 * s, z, 0.9 * s, 0.5 * s, 0.9 * s, '#5dbd62'); };
  const bush = (x, y, z, s) => { box(x, y, z, 1.1 * s, 0.6 * s, 0.8 * s, '#3f9a4b', '#4bab55'); box(x + 0.4 * s, y, z + 0.2 * s, 0.6 * s, 0.4 * s, 0.7 * s, '#4bab55', '#5dbd62'); };
  const rock = (x, y, z, s) => { box(x, y, z, 1.1 * s, 0.6 * s, 0.8 * s, '#9a9fa8', '#b7bcc4'); box(x + 0.35 * s, y, z + 0.25 * s, 0.7 * s, 0.35 * s, 0.7 * s, '#868b95', '#a6abb4'); };
  const arch = (x, y, z, w, color) => { // a play tunnel
    flat(x + 0.15, y + 0.02, z + 0.2, w * 5.4, 1.9, '#4d8f48');
    for (let i = 0; i < 5; i++) { const c = i % 2 ? '#fff4dc' : color, X = x + (i - 2) * w; box(X, y, z, w, 0.8, 1.5, c); box(X, y + 0.8, z, w, 0.28, 1.1, c); }
    for (const s of [-1, 1]) box(x + s * (w * 2.5 + 0.01), y, z, 0.04, 0.78, 1, '#2b2a3c');
  };
  const jump = (x, y, z, color) => { for (const s of [-0.8, 0.8]) { box(x, y, z + s, 0.16, 1, 0.16, '#fff4dc'); box(x, y, z + s, 0.5, 0.1, 0.3, color); } for (const b of [0.28, 0.6]) box(x, y + b, z, 0.1, 0.11, 1.6, color); };

  // the land around
  flat(0, -0.9, 0, 260, 260, '#7fbf68');
  for (const [name, [X, Y, Z]] of Object.entries(places)) {
    const { grass, trim, wall } = LOOKS[name], x = (v) => X + v, z = (v) => Z + v, { beds, bowl, solid } = PROPS[name], w = WIDTH + 0.7, d = DEPTH + 0.7;
    box(X, -0.9, Z, w, Y + 0.88, d, wall, '#7a5a3c');
    for (let i = 0; i < w - 1; i += 1.9) for (let j = 0; -0.7 + j * 0.55 < Y - 0.3; j++) box(x(-w / 2 + 0.95 + i + (j % 2) * 0.5), -0.75 + j * 0.55, z(d / 2), 1.1, 0.3, 0.06, wall, '#e0b27e'); // stones in the wall
    for (let i = 0; i < 8; i++) flat(x((i - 3.5) * (WIDTH + 0.5) / 8), Y, Z, (WIDTH + 0.5) / 8, DEPTH + 0.5, grass[i % 2]);
    for (let i = 0; i < 46; i++) { const a = sin(i * 91.7 + X) * 0.5, b = sin(i * 47.3 + Z) * 0.5, petal = ['#ffffff', '#ffd94f', '#f7a6c4'][i % 3]; if (i % 3) box(x(a * 15), Y, z(b * 10), 0.05, 0.16, 0.05, '#3f9a4b', '#a6e07a'); else box(x(a * 15), Y, z(b * 10), 0.12, 0.08, 0.12, petal); }
    // the fence: high behind, low in front so it hides nobody. The gate is front left
    const posts = (n, at, high) => { for (let i = 0; i <= n; i++) { const [px, pz] = at(i / n); box(px, Y, pz, 0.2, high, 0.2, '#fff4dc'); box(px, Y + high, pz, 0.26, 0.1, 0.26, trim); } };
    posts(10, (t) => [x(mix(-w / 2, w / 2, t)), z(-d / 2)], 1.35); for (const s of [-1, 1]) posts(7, (t) => [x(s * w / 2), z(mix(-d / 2, d / 2, t))], 0.95); posts(8, (t) => [x(mix(GATE[0] + 1.2, w / 2, t)), z(d / 2)], 0.5);
    for (const b of [0.35, 0.7, 1.05]) box(X, Y + b, z(-d / 2), w, 0.16, 0.07, '#f3e3c3', '#fffaf0');
    for (const s of [-1, 1]) for (const b of [0.3, 0.65]) box(x(s * w / 2), Y + b, Z, 0.07, 0.15, d, '#f3e3c3', '#fffaf0');
    box(x((GATE[0] + 1.2 + w / 2) / 2), Y + 0.24, z(d / 2), w / 2 - GATE[0] - 1.2, 0.13, 0.07, '#f3e3c3', '#fffaf0');
    flat(x(GATE[0]), Y + 0.015, z(d / 2 - 0.9), 1.5, 2, '#d9b380'); box(x(GATE[0] - 0.8), Y, z(d / 2), 0.24, 0.8, 0.24, trim); box(x(GATE[0] + 0.8), Y, z(d / 2), 0.24, 0.8, 0.24, trim);
    for (const [i, [bx, bz]] of beds.entries()) { const c = ['#e0607a', '#4f9be0', '#9a6fd0'][i]; flat(x(bx + 0.12), Y + 0.02, z(bz + 0.12), 1.9, 1.3, '#4d8f48'); box(x(bx), Y, z(bz), 1.8, 0.12, 1.2, c, '#fff4dc'); box(x(bx), Y, z(bz - 0.55), 1.8, 0.3, 0.2, c); for (const s of [-0.85, 0.85]) box(x(bx + s), Y, z(bz), 0.2, 0.24, 1.2, c); }
    flat(x(bowl[0] + 0.05), Y + 0.02, z(bowl[1] + 0.06), 1, 0.9, '#4d8f48'); box(x(bowl[0]), Y, z(bowl[1]), 0.85, 0.24, 0.75, '#c9d3de'); flat(x(bowl[0]), Y + 0.25, z(bowl[1]), 0.65, 0.55, '#58b6ea');
    const [a, b, c2, e] = solid;
    if (name === 'small') { // paddling pool and a little tunnel
      round_(x(a[0]) + 0.1, Y + 0.02, z(a[1]) + 0.12, 1.75, '#4d8f48'); for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * PI; box(x(a[0] + cos(t) * 1.45), Y, z(a[1] + sin(t) * 1.45), 0.58, 0.34, 0.5, i % 2 ? '#f07f9a' : '#fff4dc'); } round_(x(a[0]), Y + 0.2, z(a[1]), 1.35, '#58b6ea'); round_(x(a[0] - 0.3), Y + 0.215, z(a[1] - 0.3), 0.6, '#8fd6f5');
      arch(x(b[0]), Y, z(b[1]), 0.42, '#9a6fd0');
    } else if (name === 'middle') { // agility: tunnel, seesaw, jumps
      arch(x(a[0]), Y, z(a[1]), 0.5, '#4f9be0'); jump(x(c2[0]), Y, z(c2[1]), '#e0607a'); jump(x(e[0]), Y, z(e[1]), '#f3b53f');
      flat(x(b[0]), Y + 0.02, z(b[1] + 0.1), 2, 0.9, '#4d8f48'); box(x(b[0]), Y, z(b[1]), 0.3, 0.4, 0.7, '#8a5a38'); for (let i = 0; i < 6; i++) box(x(b[0] + (i - 2.5) * 0.36), Y + 0.4 + (i - 2.5) * 0.1, z(b[1]), 0.37, 0.1, 0.7, i % 2 ? '#fff4dc' : '#e0607a');
    } else { // shade tree, play deck, rocks
      tree(x(a[0]), Y, z(a[1]), 1.15);
      flat(x(b[0] + 0.1), Y + 0.02, z(b[1] + 0.15), 2.5, 2, '#4d8f48'); for (let i = 0; i < 5; i++) box(x(b[0] - 0.9 + i * 0.45), Y, z(b[1]), 0.42, 0.55, 1.5, '#b98250', '#dba873'); box(x(b[0] - 1.32), Y, z(b[1]), 0.4, 0.28, 1.2, '#b98250', '#dba873'); box(x(b[0] + 1.32), Y, z(b[1]), 0.4, 0.28, 1.2, '#b98250', '#dba873');
      rock(x(c2[0]), Y, z(c2[1]), 1);
    }
    for (const s of [-2, 2]) box(x(s), Y, z(-d / 2 - 0.1), 0.18, 2.6, 0.18, '#8a5a38'); box(X, Y + 1.75, z(-d / 2 - 0.1), 4.6, 1.15, 0.16, trim); // the sign's name is drawn over it
  }
  // the day care house behind the top yard, and trees around
  const [tx, , tz] = places.top, hz = tz - 11.5, hy = -0.9; box(tx, hy, hz, 15, 7, 6, '#f6e3c0'); for (let i = 0; i < 5; i++) box(tx, hy + 7 + i * 0.55, hz, 16.4 - i * 1.5, 0.56, 7.2 - i * 1.3, '#c9554e', '#dc6a60');
  for (const s of [-5.2, 5.2]) { box(tx + s, hy + 4.2, hz + 3, 2, 1.7, 0.1, '#fffaf0'); box(tx + s, hy + 4.35, hz + 3.04, 1.7, 1.4, 0.1, '#7cc4ea'); }
  const clear = (x, z) => Object.values(places).every(([X, , Z]) => Math.abs(x - X) > WIDTH / 2 + 2 || Math.abs(z - Z) > DEPTH / 2 + 2) && (Math.abs(x - tx) > 10 || z > tz || z < hz - 5);
  for (let i = 0; i < 260; i++) { const x = (((i * 0.61803) % 1) - 0.5) * 110, z = 24 - ((i * 0.754877) % 1) * 75, s = 0.9 + ((i * 7) % 5) * 0.16; if (clear(x, z) && (z < 8 || Math.abs(x) > 20)) i % 4 ? tree(x, -0.9, z, s * 1.25, i % 3 ? '#3f9a4b' : '#378c4a') : i % 8 ? bush(x, -0.9, z, s * 1.3) : rock(x, -0.9, z, s); }
  return new Float32Array(out);
}

// the light through the day: [hour, sky, tint]
const LIGHT = [[0, '#1d2b52', '#7f8fd0'], [5, '#1d2b52', '#7f8fd0'], [7, '#ffc9a3', '#ffe2cc'], [9, '#9fd8f5', '#ffffff'], [16, '#9fd8f5', '#ffffff'], [18.5, '#ffb98a', '#ffdcc0'], [20.5, '#3a4680', '#a3a8dc'], [24, '#1d2b52', '#7f8fd0']];
export function lightAt(hour) { const i = LIGHT.findIndex(([at]) => at > hour), [h0, s0, t0] = LIGHT[i - 1], [h1, s1, t1] = LIGHT[i], t = (hour - h0) / (h1 - h0), blend = (a, b) => rgb(a).map((v, k) => mix(v, rgb(b)[k], t)); return { sky: blend(s0, s1), tint: blend(t0, t1) }; }

// ---------- camera ----------
const FOV = 0.5; // a narrow lens, for a toy-town look
function camera([x, y, z], far, yaw, pitch, aspect) {
  const f = [-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)], r = [cos(yaw), 0, -sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const eye = [x - f[0] * far, y - f[1] * far, z - f[2] * far], dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2], k = 1 / Math.tan(FOV / 2), n = 1, F = 400, A = (F + n) / (F - n), B = (-2 * F * n) / (F - n), kx = k / aspect;
  const m = new Float32Array([r[0] * kx, u[0] * k, f[0] * A, f[0], r[1] * kx, u[1] * k, f[1] * A, f[1], r[2] * kx, u[2] * k, f[2] * A, f[2], -dot(r) * kx, -dot(u) * k, -dot(f) * A + B, -dot(f)]);
  return { m, r, u, f, eye, see: ([a, b, c]) => { const w = m[3] * a + m[7] * b + m[11] * c + m[15]; return [(m[0] * a + m[4] * b + m[8] * c + m[12]) / w, (m[1] * a + m[5] * b + m[9] * c + m[13]) / w]; } };
}
// how far back to stand so these yards fill the screen. The bars at the top and bottom keep their room
function fit(places, names, yaw, pitch, aspect, wideX) {
  const pts = names.flatMap((n) => { const [X, Y, Z] = places[n]; return [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0, 1.6].map((c) => [X + a * (WIDTH / 2 + 0.4), Y + c, Z + b * (DEPTH / 2 + 0.4)]))); });
  const mid = [0, 1, 2].map((i) => (min(...pts.map((p) => p[i])) + max(...pts.map((p) => p[i]))) / 2);
  let lo = 8, hi = 160;
  for (let i = 0; i < 18; i++) { const far = (lo + hi) / 2, c = camera(mid, far, yaw, pitch, aspect); pts.every((p) => { const [x, y] = c.see(p); return Math.abs(x) < wideX && y < 0.82 && y > -0.74; }) ? (hi = far) : (lo = far); }
  return { mid, far: hi };
}

// ---------- WebGL ----------
const WORLD = [`#version 300 es
in vec3 p; in vec3 c; uniform mat4 m; out vec3 w; out vec3 k; void main() { w = p; k = c; gl_Position = m * vec4(p, 1.); }`, `#version 300 es
precision highp float; in vec3 w; in vec3 k; uniform vec3 tint, sky, eye; uniform float far; out vec4 o;
void main() { vec3 q = floor(w * 8. + .013); float n = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); // pixel grain on everything
  float fog = smoothstep(far * 1.3, far * 2.8, distance(w, eye)); o = vec4(mix(k * (.93 + .12 * n) * tint, sky, fog), 1.); }`];
const CARD = [`#version 300 es
in vec2 q; uniform mat4 m; uniform vec3 at, right, up; uniform vec4 box; uniform float flip, near; out vec2 t;
void main() { t = q; vec2 s = box.xy + vec2(q.x, 1. - q.y) * box.zw; gl_Position = m * vec4(at + right * s.x * flip + up * s.y, 1.); gl_Position.z -= near * gl_Position.w; }`, `#version 300 es
precision highp float; in vec2 t; uniform sampler2D img; uniform vec3 tint; uniform float fade; out vec4 o;
void main() { vec4 c = texture(img, t); if (fade == 0. && c.a < .5) discard; o = fade > 0. ? vec4(.05, .12, .08, c.a * fade) : vec4(c.rgb / max(c.a, .01) * tint, 1.); }`];
function program(gl, sources) {
  const p = gl.createProgram();
  for (const [i, type] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) { const s = gl.createShader(type); gl.shaderSource(s, sources[i]); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

// ---------- the screen ----------
const herd = newHerd(); // kept while the app is open, so coming back finds the dogs where they were
// read(): { dogs: [{id, name, yard, energy, friends, lays, look, grow, old}], notes: {yard: text}, empty: text }
export function mountYards(root, read) {
  const canvas = root.querySelector('#yards3d'), tags = root.querySelector('#ytags'), feed = root.querySelector('#yfeed'), clock = root.querySelector('#yclock'), buttons = [...root.querySelectorAll('[data-view]')];
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) { feed.textContent = 'This device cannot show the 3D view'; return; }
  const workers = Array.from({ length: clamp((navigator.hardwareConcurrency || 2) - 2, 1, 3) }, () => new Worker(new URL('./yard-worker.js', import.meta.url), { type: 'module' })), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let world, card, mesh, count, quad, grass, cardShape, pics, asked, sent = false, places, shape = '', view = '', cam, turn = 0, tilt = 0, zoom = 1, last = 0, nextRead = 0, nextFeed = 0, lock, specs = new Map(), busy = 0, jobs = 0, newcomers = false, ease = null;

  const picture = (w, hgt, data, mips = true) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    data instanceof HTMLCanvasElement ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB5_A1, w, hgt, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE);
    return t;
  };
  const draw = (w, hgt, paint) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: hgt }), x = c.getContext('2d'); paint(x); return picture(w, hgt, c); };
  let blob, ball, signs;
  function setup() { // also after the browser took the graphics away
    world = program(gl, WORLD); card = program(gl, CARD); pics = new Map(); asked = new Set(); busy = 0; shape = '';
    grass = gl.createVertexArray(); mesh = gl.createBuffer(); cardShape = gl.createVertexArray(); quad = gl.createBuffer();
    gl.bindVertexArray(cardShape); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const q = gl.getAttribLocation(card.p, 'q'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(grass); gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    for (const [name, at] of [['p', 0], ['c', 12]]) { const a = gl.getAttribLocation(world.p, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, at); }
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    blob = draw(32, 32, (x) => { x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); });
    ball = draw(16, 16, (x) => { for (const [c, r, dx] of [['#3a2a30', 8, 0], ['#f0574f', 6.8, 0], ['#ff9a8a', 2, -2.5]]) { x.fillStyle = c; x.beginPath(); x.arc(8 + dx, 8 + dx, r, 0, 7); x.fill(); } x.fillStyle = '#fff4dc'; x.fillRect(2, 8, 12, 2); });
    for (const d of herd.dogs.values()) d.pic = null;
    paintSigns();
  }
  function paintSigns() {
    signs = Object.fromEntries(Object.entries(YARDS).map(([y, label]) => [y, draw(256, 64, (x) => { x.font = '700 50px Pup, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#14233c'; x.strokeText(label, 128, 34); x.fillStyle = '#fff'; x.fillText(label, 128, 34); })]));
  }
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', setup);
  for (const worker of workers) worker.onmessage = ({ data: { key, x, y, w, h: hgt, out } }) => {
    busy--; asked.delete(key); if (gl.isContextLost()) return;
    if (pics.size > 2400) { const [old, { t }] = pics.entries().next().value; pics.delete(old); gl.deleteTexture(t); } // about 60 MB
    pics.set(key, { t: picture(w, hgt, out), x, y, w, h: hgt });
  };
  // the picture for what a dog does now, or its last one until that is drawn
  function picOf(dog, many) {
    const [frames, fps, , once] = ANIMS[dog.anim], skip = { idle: 4, sleep: 6 }[dog.anim] || (many && frames === 8 ? 2 : 1); // fewer different pictures in a full yard
    let n = floor(dog.clock * fps * (dog.anim === 'run' ? 0.8 : 1)); n = once ? min(frames - 1, n) : n % frames; n -= n % skip;
    const spec = specs.get(dog.id), key = `${spec}${dog.anim}${n}`, pic = pics.get(key);
    if (pic) { pics.delete(key); pics.set(key, pic); return (dog.pic = pic); } // used last, kept longest
    if (sent && !asked.has(key) && busy < workers.length * 3 && !(newcomers && dog.pic)) { asked.add(key); busy++; workers[jobs++ % workers.length].postMessage({ key, spec, anim: dog.anim, frame: n }); }
    return dog.pic && gl.isTexture(dog.pic.t) ? dog.pic : null;
  }

  function look(y) { view = y; turn = tilt = 0; zoom = 1; ease = cam && { ...cam, t: 0 }; buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === y)); }
  buttons.forEach((b) => b.addEventListener('click', () => look(b.dataset.view)));
  // drag to turn, pinch or scroll to come closer
  const fingers = new Map();
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId); if (!was) return;
    const gap = () => { const [a, b] = [...fingers.values()]; return hypot(a[0] - b[0], a[1] - b[1]); }, before = fingers.size > 1 && gap();
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (before) zoom = clamp((zoom * gap()) / before, 0.7, 4); else { turn = clamp(turn - (e.clientX - was[0]) / 250, -1.1, 1.1); tilt = clamp(tilt + (e.clientY - was[1]) / 300, -0.35, 0.5); }
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom = clamp(zoom * Math.exp(-e.deltaY / 600), 0.7, 4); }, { passive: false });

  const awake = async () => { if (!document.hidden && canvas.isConnected) try { lock = await navigator.wakeLock?.request('screen'); if (!canvas.isConnected) lock?.release(); } catch { /* low battery: the screen may turn off */ } }; // it is a screen to leave up
  document.addEventListener('visibilitychange', awake); awake();

  const labels = new Map();
  function refresh() {
    const { dogs, notes, empty } = read();
    gather(herd, dogs);
    specs = new Map(dogs.map((d) => [d.id, JSON.stringify({ look: d.look, wear: {}, grow: round(d.grow * 20) / 20, old: round(d.old * 20) / 20 })]));
    for (const [id, el] of labels) if (!herd.dogs.has(id)) { el.remove(); labels.delete(id); }
    for (const d of dogs) { if (!labels.has(d.id)) { const el = document.createElement('a'); el.append(document.createElement('i'), document.createElement('span')); tags.append(el); labels.set(d.id, el); } const el = labels.get(d.id); el.href = `#dog/${d.id}`; el.lastChild.textContent = d.name; }
    for (const b of buttons) b.lastChild.textContent = b.dataset.view ? `${dogs.filter((d) => d.yard === b.dataset.view).length}/${ROOM} · ${notes[b.dataset.view]}` : `${dogs.length} dog${dogs.length === 1 ? '' : 's'}`;
    clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (!dogs.length) feed.textContent = empty;
  }

  function frame(now) {
    if (!canvas.isConnected) { document.removeEventListener('visibilitychange', awake); lock?.release(); workers.forEach((w) => w.terminate()); gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
    requestAnimationFrame(frame);
    if (now - last < 30 || gl.isContextLost()) return; // 30 a second is plenty, and kind to the battery
    const dt = min(0.1, (now - last) / 1000); last = now;
    if (!sent && getAtlas()) { const { data, width } = getAtlas(); workers.forEach((w) => w.postMessage({ atlas: { data, width } })); sent = true; }
    if (now > nextRead) { refresh(); nextRead = now + 1000; }
    step(herd, dt);
    const dogs = [...herd.dogs.values()], many = dogs.length > 30;
    if (now > nextFeed && dogs.length) { const near = dogs.filter((d) => !view || d.yard === view), busyOnes = near.filter((d) => !['idle', 'sleep', 'nap', 'stroll'].includes(d.doing)), from = busyOnes.length && Math.random() < 0.8 ? busyOnes : near; if (from.length) feed.textContent = says(from[floor(Math.random() * from.length)]); nextFeed = now + 4000; }

    // the camera drifts a little, and a yard that is wider than the screen is swept from side to side
    const dpr = min(devicePixelRatio || 1, 2), cw = canvas.clientWidth, ch = canvas.clientHeight, aspect = cw / ch, kind = aspect > 1.1 ? 'wide' : 'tall';
    if (canvas.width !== round(cw * dpr) || canvas.height !== round(ch * dpr)) { canvas.width = round(cw * dpr); canvas.height = round(ch * dpr); }
    if (shape !== kind) { shape = kind; places = PLACES[kind]; const data = buildWorld(places); count = data.length / 6; gl.bindBuffer(gl.ARRAY_BUFFER, mesh); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }
    const drift = calm ? 0 : sin(now / 11000), sweep = view && kind === 'tall', yaw = turn + drift * 0.1, pitch = clamp(0.62 + tilt, 0.2, 1.3), goal = fit(places, view ? [view] : Object.keys(places), 0, 0.62, aspect, sweep ? 2 : 0.97);
    let { mid, far } = goal; far /= zoom; if (sweep) mid = [mid[0] + sin(now / 9000) * (calm ? 0 : 3.8), mid[1], mid[2]];
    if (ease) { ease.t = min(1, ease.t + dt * 1.4); const k = ease.t * ease.t * (3 - 2 * ease.t); mid = mid.map((v, i) => mix(ease.mid[i], v, k)); far = mix(ease.far, far, k); if (ease.t === 1) ease = null; }
    if (!ease) cam = { mid, far };
    const c = camera(mid, far, yaw, pitch, aspect), day = new Date(), { sky, tint } = lightAt(day.getHours() + day.getMinutes() / 60);

    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...sky, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    gl.useProgram(world.p); gl.uniformMatrix4fv(world.u.m, false, c.m); gl.uniform3fv(world.u.tint, tint); gl.uniform3fv(world.u.sky, sky); gl.uniform3fv(world.u.eye, c.eye); gl.uniform1f(world.u.far, far); gl.bindVertexArray(grass); gl.drawArrays(gl.TRIANGLES, 0, count);
    gl.useProgram(card.p); gl.bindVertexArray(cardShape); gl.uniformMatrix4fv(card.u.m, false, c.m); gl.uniform3fv(card.u.tint, tint);
    const show = (t, at, box, flip, right, up, fade, near) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform3fv(card.u.at, at); gl.uniform4fv(card.u.box, box); gl.uniform1f(card.u.flip, flip); gl.uniform3fv(card.u.right, right); gl.uniform3fv(card.u.up, up); gl.uniform1f(card.u.fade, fade); gl.uniform1f(card.u.near, near); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const spot = (o, name, hgt = 0) => { const [X, Y, Z] = places[name]; return [X + o.x, Y + hgt, Z + o.z]; }, unit = (d) => (2.5 / W) * scaleOf(d.look, d.grow);
    gl.enable(gl.BLEND); gl.depthMask(false);
    for (const d of dogs) { const s = unit(d) * 48; show(blob, spot(d, d.yard, 0.04), [-s, -s * 0.5, s * 2, s], 1, [1, 0, 0], [0, 0, -1], 0.32, 0); }
    for (const [y, b] of Object.entries(herd.balls)) show(blob, spot(b, y, 0.04), [-0.2, -0.13, 0.4, 0.26], 1, [1, 0, 0], [0, 0, -1], 0.3, 0);
    gl.disable(gl.BLEND); gl.depthMask(true);
    for (const y in YARDS) { const [X, Y, Z] = places[y]; show(signs[y], [X, Y + 1.8, Z - DEPTH / 2 - 0.35], [-2, 0, 4, 1], 1, [1, 0, 0], [0, 1, 0], 0, 0.0005); }
    for (const [y, b] of Object.entries(herd.balls)) show(ball, spot(b, y, b.h), [-0.2, 0, 0.4, 0.4], 1, c.r, c.u, 0, 0.0005);
    const shown = !view && many ? 'few' : '';
    if (tags.className !== shown) tags.className = shown;
    newcomers = dogs.some((d) => !d.pic); // everyone shows up before anyone gets their next picture
    for (const d of dogs) {
      const pic = picOf(d, many), s = unit(d), at = spot(d, d.yard), ground = H - 6, el = labels.get(d.id); // the paws stand on dot row 152 of 158
      if (pic) show(pic.t, at, [(pic.x - W / 2) * s, (ground - pic.y - pic.h) * s, pic.w * s, pic.h * s], d.flip ? -1 : 1, c.r, c.u, 0, 0.0004);
      if (!el) continue;
      const [x, y] = c.see([at[0], at[1] + 0.25 + 95 * s, at[2]]), out = (view && d.yard !== view) || Math.abs(x) > 1.1 || Math.abs(y) > 1.1;
      el.hidden = out; if (out) continue;
      el.style.transform = `translate(${((x + 1) / 2 * cw).toFixed(1)}px, ${((1 - y) / 2 * ch).toFixed(1)}px) translate(-50%, -100%)`;
      if (el.mood !== d.mood) { el.mood = d.mood; el.firstChild.textContent = d.mood; }
    }
  }
  setup(); requestAnimationFrame(frame);
  document.fonts?.load('700 50px Pup').then(() => canvas.isConnected && !gl.isContextLost() && paintSigns()); // again, in the pixel font
}
