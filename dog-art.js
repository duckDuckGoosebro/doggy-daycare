// Every dog, built from the six hand-made sprite sheets in dog-sprites.png (pit bull, doodle and beagle, puppy and adult).
// Each sheet pixel is stored as [marking, tone, body part], so a look can recolor, re-mark and reshape the dog and still keep the drawn shading.
import { h } from './html.js';
import { Stage, ramp, noise, hash, toCanvas, scale2x } from './pixel.js';

const { sin, cos, PI, min, max, abs, floor, round, hypot } = Math, TAU = PI * 2;
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => min(b, max(a, v)), wave = (t, n = 1) => sin(t * TAU * n), bump = (t) => sin(clamp(t, 0, 1) * PI);
const CW = 108, CH = 84; // one sheet cell
export const W = 176, H = 158;
const HD = 2; // finished pixels per sheet pixel
const OX = 34, OY = H - CH - 2, GROUND = OY + 80;
const COAT = 1, WHITE = 2, DARK = 3, COLLAR = 4, INK = 5, TONGUE = 6, GLINT = 7;
const BODY = 1, HEAD = 2, EAR = 3, TAIL = 4, NEAR_HIND = 5, FAR_HIND = 6, FAR_FRONT = 7, NEAR_FRONT = 8, EAR2 = 9;

// where things are on each sheet row. side: eye, nose, hips [hind, front] (the row where the legs begin). front: eyes, nose, and how far the head moved in each of the four frames
const SHEETS = [
  { name: 'pit', side: [88, 22, 101, 27, 54, 58], front: [52, 70, 19, 61, 27], moved: [[0, 0], [1, -2], [-1, 2], [-1, -2]], up: 18 },
  { name: 'doodle', side: [89, 24, 101, 31, 55, 60], front: [52, 66, 19, 59, 28], moved: [[0, 0], [4, -2], [3, 0], [2, -2]], up: 24 },
  { name: 'beagle', side: [86, 27, 100, 33, 58, 61], front: [50, 67, 22, 59, 32], moved: [[0, 0], [2, -5], [5, -1], [3, -3]], up: 27 },
  { name: 'pit', side: [86, 26, 100, 35, 61, 62], front: [49, 70, 25, 60, 34], moved: [[0, 0], [3, -1], [1, 1], [1, -3]], up: 26 },
  { name: 'doodle', side: [87, 25, 99, 33, 62, 63], front: [51, 69, 26, 60, 34], moved: [[0, 0], [2, -3], [2, 1], [1, -3]], up: 26 },
  { name: 'beagle', side: [85, 28, 98, 36, 60, 61], front: [49, 68, 25, 59, 33], moved: [[0, 0], [1, -2], [0, 1], [1, -2]], up: 28 },
];
let atlas; // {data, width}
export const setAtlas = (a) => { atlas = a; };
export const getAtlas = () => atlas;
if (typeof document !== 'undefined') {
  const img = new Image();
  img.onload = () => { const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); atlas = x.getImageData(0, 0, img.width, img.height); };
  img.src = 'dog-sprites.png';
}
const cells = new Map();
function cell(row, col) {
  const key = row * 6 + col;
  if (!cells.has(key)) {
    const mark = new Uint8Array(CW * CH), tone = new Uint8Array(CW * CH), part = new Uint8Array(CW * CH);
    for (let y = 0, n = 0; y < CH; y++) for (let x = 0; x < CW; x++, n++) { const i = ((row * CH + y) * atlas.width + col * CW + x) * 4; mark[n] = round(atlas.data[i] / 30); tone[n] = round(atlas.data[i + 1] / 30); part[n] = round(atlas.data[i + 2] / 25); }
    cells.set(key, { mark, tone, part });
  }
  return cells.get(key);
}

const pack = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, flat = (hex) => pack([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
const tone = (hex, n) => pack(ramp(hex)[n]);
const layer = () => new Uint32Array(W * H);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// v on the finished dog -> v on the sheet, where the stretch a..b became d pixels longer
const squeeze = (v, a, b, d) => v < a ? v : v >= b + d ? v - d : a + floor(((v - a) * (b - a)) / (b - a + d));

// ---------- a look becomes a stack of pixel layers, one stack per view ----------
// view: side | front | back. col: which of the four front frames
function build(look, wear, grow, view, col, beat, old) {
  const adult = grow >= 0.5, { coat, pattern, c1, c2, c3, extra } = look, soft = coat !== 'smooth', hound = look.ears === 'flop' || look.ears === 'long';
  const sheet = soft ? 1 : hound || pattern === 'saddle' ? 2 : 0, row = sheet + (adult && !(sheet === 0 && look.snout < 9) ? 0 : 3), S = SHEETS[row], src = cell(row, view === 'side' ? 0 : view === 'back' ? 5 : 1 + col);
  const ears = look.ears === 'point' && grow < 0.25 ? 'button' : look.ears, own = { pit: ['button', 'rose'], doodle: ['flop', 'long', 'puff'], beagle: ['flop', 'long'] }[S.name].includes(ears);
  const ownTail = { pit: ['whip', 'straight'], doodle: ['plume', 'straight'], beagle: ['whip', 'straight'] }[S.name].includes(look.tail);
  const mark = src.mark.slice(), tn = src.tone.slice(), part = src.part.slice(), side = view === 'side', front = view === 'front';
  const at = (x, y) => y * CW + x, [mx, my] = front ? S.moved[col] : [0, 0];
  const [ex, ey, nx, ny] = side ? S.side : front ? [S.front[0] + mx, S.front[2] + my, S.front[3] + mx, S.front[4] + my] : [60, 12, 60, -40], ex2 = front ? S.front[1] + mx : ex, cx = front ? (ex + ex2) / 2 : 60.5;
  const hips = S.side.slice(4);

  const natural = S.name !== 'doodle';
  // the head without its ears: fill where they lay on it, drop what stuck out
  const skull = side ? [ex - 6, ey + 1, soft ? 23 : 18, 20] : front ? [cx, ey + 3, soft ? 20 : 17, 21] : [cx, S.up - 11, soft ? 20 : 17, 16];
  if (!own) for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = at(x, y);
    if (part[i] !== EAR && part[i] !== EAR2) continue;
    const out = ((x - skull[0]) / skull[2]) ** 2 + ((y - skull[1]) / skull[3]) ** 2 > 1;
    if (out) { mark[i] = 0; part[i] = 0; } else { mark[i] = COAT; part[i] = HEAD; tn[i] = soft && noise(x * 0.5, y * 0.35) > 0.62 ? 5 : y > skull[1] + 8 ? 3 : 4; }
  }
  if (!ownTail) for (let i = 0; i < mark.length; i++) if (part[i] === TAIL) { if (view === 'back' && mark[i] && (i / CW | 0) > S.up + 2) { part[i] = BODY; if (mark[i] === INK || mark[i] === WHITE) { mark[i] = COAT; tn[i] = 4; } } else mark[i] = part[i] = 0; }
  if (!ownTail && side) for (let y = 0; y < 54; y++) for (let x = 0; x < 21 - max(0, y - 41) * 0.7; x++) if (part[at(x, y)] === BODY) mark[at(x, y)] = part[at(x, y)] = 0; // the tail's root
  if (S.name === 'beagle') for (let i = 0; i < mark.length; i++) if (mark[i] === DARK && part[i] !== BODY && part[i] !== TAIL) { mark[i] = INK; tn[i] = 2; }
  if (S.name === 'beagle' && pattern !== 'saddle') for (let pass = 0; pass < 2; pass++) { // the drawn saddle's edge and creases go when the breed has none
    const wipe = []; for (let y = 2; y < CH - 2; y++) for (let x = 2; x < CW - 2; x++) { const i = at(x, y); if (part[i] !== BODY || (mark[i] !== INK && !(mark[i] === COAT && tn[i] < 4))) continue; let dark = false, rim = false; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const m = mark[at(x + a, y + b)]; if (m === DARK) dark = true; if (!m && abs(a) + abs(b) < 3) rim = true; } if (dark && !rim) wipe.push(i); }
    for (const i of wipe) { mark[i] = pass ? COAT : DARK; tn[i] = 4; }
    if (pass) for (let i = 0; i < mark.length; i++) if (mark[i] === DARK) { tn[i] = (i / CW | 0) < 41 && side ? 5 : 4; if (noise((i % CW) * 0.2, (i / CW | 0) * 0.3) < 0.55) tn[i] = 4; }
  }
  if (natural && !['tuxedo', 'saddle'].includes(pattern)) for (let i = CW; i < mark.length - CW; i++) if (mark[i] === COAT && tn[i] > 4 && [1, -1, CW, -CW, 2, -2].some((o) => mark[i + o] === WHITE)) tn[i] = 4; // the white patch's glow
  if (S.name === 'beagle' && side) { // brown specks inside the saddle
    for (let pass = 0; pass < 3; pass++) for (let y = 2; y < CH - 2; y++) for (let x = 2; x < CW - 2; x++) { const i = at(x, y); if (mark[i] === COAT && (part[i] === BODY || part[i] === TAIL) && SIDES.filter(([a, b]) => [DARK, INK, 0].includes(mark[at(x + a, y + b)])).length > 2 && [1, -1, CW, -CW, CW + 1, CW - 1, 1 - CW, -CW - 1].some((o) => mark[i + o] === DARK)) { mark[i] = DARK; tn[i] = 4; } }
  }
  // an unbroken outline, whatever came off
  { const open = []; for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) { const i = at(x, y); if (mark[i] && mark[i] !== INK && SIDES.some(([a, b]) => !mark[at(x + a, y + b)])) open.push(i); } for (const i of open) { mark[i] = INK; tn[i] = 1; } }

  for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) { // single dots in the fur
    const i = at(x, y), near = SIDES.map(([a, b]) => at(x + a, y + b)); if (part[i] === BODY && [i - 1, i + 1].every((n) => mark[n] === mark[i] && tn[n] === tn[i - 1])) tn[i] = tn[i - 1];
    if (part[i] === HEAD || ![COAT, WHITE, DARK].includes(mark[i]) || near.some((n) => mark[n] === mark[i] && tn[n] === tn[i])) continue;
    const twin = near.find((n) => [COAT, WHITE, DARK].includes(mark[n]) && near.filter((m) => mark[m] === mark[n] && tn[m] === tn[n]).length > 1); if (twin) { mark[i] = mark[twin]; tn[i] = tn[twin]; }
  }

  // ---------- markings ----------
  const neckY = S.up + 2, rag = (x, y) => (noise(x * 0.35 + 9, y * 0.35 + 5) - 0.5) * (soft ? 7 : 4);
  const paint = (x, y, m, p) => {
    const face = p === HEAD, ear = p === EAR || p === EAR2, leg = p >= NEAR_HIND && p <= NEAR_FRONT, r = rag(x, y), dx = abs(x - cx);
    const sock = y > 70 + r * 0.4, tip = p === TAIL && (side ? y < 24 + r * 0.5 : front ? y < ey + 12 : y < 24), brow = face && (side ? hypot(x - ex + 1, (y - ey + 6) * 1.3) < 3 : front && min(hypot(x - ex, (y - ey + 6) * 1.3), hypot(x - ex2, (y - ey + 6) * 1.3)) < 2.8);
    const muzzle = face && (side ? x > ex + 4 + max(0, ey + 4 - y) * 1.1 && y > ey - 1 || (x > ex + 1 && y > ey + 8) : front && ((x - nx) / 9.5) ** 2 + ((y - ny - 1.5) / 8) ** 2 < 1);
    const cheek = face && (side ? y > ey + 5 + (ex - x) * 0.25 + r * 0.4 : front && y > ey + 4 + r * 0.4), chest = p === BODY && (side ? x > 64 + r && y > 43 : front && y > ny + 8 && dx < 12 - max(0, y - 52) * 0.7 + r * 0.5 && y < 63);
    const belly = (p === BODY && side && x > 30 && x < 66 && y > mix(hips[0], hips[1], (x - 30) / 34) - 5 + r * 0.3) || (view === 'back' && p === BODY && y > S.up + 22 && y < 62 && dx < 7), blaze = face && (side ? x > ex + 1 + (ey - y) * -0.35 && x < ex + 6 + (ey - y) * -0.35 && y < ey + 3 : front && dx < 2.6);
    const saddle = p === BODY && (side ? y < 51 + r * 0.7 - max(0, x - 58) * 0.9 - max(0, 24 - x) * 1.6 : front ? y < 50 + r && dx > 12 : y < S.up + 17 + r);
    const spot = (size, rate, seed = 0) => { const gx = floor(x / size), gy = floor(y / size); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = gx + a, v = gy + b; if (hash(u + seed, v) < rate && hypot(x - (u + 0.2 + hash(v, u + seed) * 0.6) * size, y - (v + 0.2 + hash(u, v + 77 + seed) * 0.6) * size) < size * (0.22 + hash(u + 5, v + seed) * 0.28)) return true; } return false; };
    const white = natural && m === WHITE;
    switch (pattern) {
      case 'belly': return tip || sock || chest || belly || muzzle || cheek || (leg && !side) ? c2 : c1;
      case 'saddle': if (S.name === 'beagle') return m === DARK ? c2 : m === WHITE ? c3 : c1; return saddle || (p === TAIL && !tip) ? c2 : chest || sock || muzzle ? c3 : c1;
      case 'points': return sock || brow || (muzzle && y > ny - 4) || (chest && (side ? y < 55 : hypot((dx - 6) / 5.5, (y - ny - 20) / 5) < 1)) ? c2 : c1;
      case 'tuxedo': return white || (!natural && (tip || sock || chest || muzzle || blaze)) ? c2 : brow && c3 !== c1 && c3 !== c2 ? c3 : c1;
      case 'patches': return (side ? (ear || (face && x < ex + 5 + r * 0.5 && y < ey + 8)) || (p === BODY && (hypot((x - 30) / 1.3, y - 38) < 9 + r || hypot(x - 57, (y - 36) / 1.1) < 7 + r)) || (p === TAIL && !tip && y > 30) : ear || (face && dx > 4 + r * 0.4 && y < ny) || (p === BODY && x > cx + 8 && y < 52 + r) || (view === 'back' && (face || hypot(x - 50, y - 42) < 9 + r))) ? c2 : c1;
      case 'spots': return (ear && spot(6, 0.95, 3)) || spot(7, 0.72) ? c2 : c1;
      case 'mask': return ear || muzzle || (face && (side ? hypot(x - ex, y - ey) < 4.5 && y > ey : front && min(hypot(x - ex, y - ey), hypot(x - ex2, y - ey)) < 4.5 && y > ey)) ? c2 : c1;
      case 'brindle': return !muzzle && !sock && sin(x * 0.85 + sin(y * 0.3) * 1.6 + noise(x * 0.2, y * 0.2) * 5) > 0.72 && noise(x * 0.3 + 5, y * 0.22) > 0.42 ? c2 : c1;
      case 'merle': return blaze || muzzle || chest || sock || tip ? c3 : noise(x * 0.17 + 30, y * 0.19 + 11) > 0.6 || spot(9, 0.3, 7) ? c2 : c1;
      default: return c1;
    }
  };
  const dressed = (x, y, p) => { // clothes that follow the body
    const on = side ? p === BODY && x > 21 && x < 63 + (y - 40) * 0.25 && y < hips[1] + 2 : p === BODY && (front ? y < 62 && y > ny + 6 : y > neckY && y < 58);
    if (!on) return null;
    const edge = side ? x < 24 || x > 60 + (y - 40) * 0.25 : front ? y > 59 : y > 55;
    if (wear.body === 'sweater') return edge ? '#a82f2a' : floor((side ? x : y) / 4) % 2 ? '#d8453b' : '#f5e7cf';
    if (wear.body === 'staff') return side ? (y > 44 && y < 48 && x > 30 && x < 54 ? '#ffffff' : '#2c5288') : front && abs(x - cx) < 9 && y > 50 && y < 53 ? '#ffffff' : '#2c5288';
    if (wear.body === 'raincoat') return edge ? '#c98715' : '#ffcf33';
    return null;
  };
  // old dogs go gray: first the muzzle, then around the eyes, the whole face and the paws
  const aged = (hex, x, y, p) => {
    const eye = min(hypot(x - ex, y - ey), hypot(x - ex2, y - ey)), head = p === HEAD && view !== 'back';
    const much = head ? ((side ? x > ex + 3 && y > ey : hypot((x - nx) / 1.2, y - ny - 2) < 9) ? 1.15 : eye < 7 ? 0.85 : y > ey ? 0.6 : 0.35) : p >= NEAR_HIND && p <= NEAR_FRONT && y > 73 + rag(x, y) * 0.8 ? 0.4 : 0;
    const k = round(clamp(old * much + (noise(x * 0.3 + 4, y * 0.3) - 0.5) * 0.35 * min(1, old * much * 2), 0, 0.8) * 5) / 5;
    return k ? `#${[1, 3, 5].map((i, n) => round(mix(parseInt(hex.slice(i, i + 2), 16), [236, 230, 222][n], k)).toString(16).padStart(2, '0')).join('')}` : hex;
  };
  const collar = { collarblue: '#3a83dd', bandana: '#dc3a3a', bandanagreen: '#33a15f', bow: '#2c3350', scarf: '#2fa39b', medal: '#3a83dd', pearls: '#fff4e6' }[wear.neck] || '#b04440';
  const ink = pack(ramp(c1)[0]), ink2 = pack(ramp(c1)[0].map((v) => v * 1.38 + 3)), colorAt = (i, x, y) => {
    const m = mark[i], p = part[i];
    if (m === INK) { const d = min(hypot(x - ex, y - ey), hypot(x - ex2, y - ey)) < 4.6 || hypot(x - nx, (y - ny) * 1.2) < 5.6; return d && p === HEAD ? pack([[48, 32, 32], [84, 62, 58], [128, 104, 98]][tn[i] - 1]) : tn[i] > 1 ? ink2 : ink; }
    if (m === COLLAR) return wear.neck === 'pearls' ? tone(collar, (x + y * 2) % 4 ? 4 : 2) : tone(collar, clamp(tn[i], 1, 6));
    if (m === TONGUE) return tone('#ee7f86', clamp(tn[i], 1, 6));
    if (m === GLINT) return 0xffffffff;
    const cloth = dressed(x, y, p), t = coat === 'curly' && !cloth && hash(x >> 1, y >> 1) > 0.78 ? tn[i] + (hash(x >> 1, y) > 0.5 ? 1 : -1) : coat === 'wire' && !cloth && hash(x, y >> 2) > 0.8 ? tn[i] - 1 : tn[i];
    return tone(cloth || (old ? aged(paint(x, y, m, p), x, y, p) : paint(x, y, m, p)), clamp(t, 1, 6));
  };

  // ---------- shape: longer or shorter in the back, belly, muzzle and legs ----------
  const long = side ? round((look.len - 80) * 0.42 * (adult ? 1 : 0.6)) : 0, deep = side ? round((look.h - 41) * 0.28) : 0, nose = side ? clamp(round((look.snout - (soft ? 13 : 15)) * 0.34 * (row < 3 ? 1 : 0.4)), -6, 5) : 0;
  const short = clamp(round((35 - look.leg) * 0.5 * (row < 3 ? 1 : 0.5)), -6, row < 3 ? 7 : 4), L = {};
  const draw = (name, want, { dx = 0, dy = 0, fx, fy } = {}) => {
    const out = (L[name] ||= layer());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const sx = fx ? fx(x - OX - dx, y - OY - dy) : x - OX - dx, sy = fy ? fy(y - OY - dy) : y - OY - dy;
      if (sx < 0 || sy < 0 || sx >= CW || sy >= CH) continue;
      const i = at(sx, sy);
      if (mark[i] && want(part[i])) out[y * W + x] = colorAt(i, sx, sy);
    }
  };
  const anchor = { eye: [ex + OX + long, ey + OY - deep], eye2: [ex2 + OX + long, ey + OY - deep], nose: [nx + OX + long + nose, ny + OY - deep], short, hips: [hips[0] + OY, hips[1] + OY], soft, long, front: 0 };
  if (side) {
    draw('tail', (p) => p === TAIL, { dy: -deep });
    draw('body', (p) => p === BODY, { dy: -deep, fx: (x) => squeeze(x, 34, 54, long), fy: (y) => squeeze(y, 41, 51, deep) });
    draw('head', (p) => p === HEAD || p === EAR || p === EAR2, { dx: long, dy: -deep, fx: (x, y) => (y > ey - 7 ? squeeze(x, ex + 4, nx - 3, nose) : squeeze(x, ex + 2, nx - 1, min(0, nose))) });
    for (const [n, p, dx] of [['nh', NEAR_HIND, 0], ['fh', FAR_HIND, 0], ['ff', FAR_FRONT, long], ['nf', NEAR_FRONT, long]]) draw(n, (q) => q === p, { dx });
  } else {
    draw('tail', (p) => p === TAIL);
    draw('body', (p) => p === BODY, { dy: short, fy: (y) => squeeze(y, 60, 73, -short) });
    draw('head', (p) => p === HEAD || p === EAR || p === EAR2);
  }

  if (side) { // the sheets have no belly where the far legs covered it: one clean line from the thigh to the chest
    const x0 = OX + 26, x1 = OX + 66 + long;
    const line = (x) => round(OY + mix(hips[0], hips[1], clamp((x - x0) / (x1 - x0), 0, 1)) + 1 + bump((x - x0) / (x1 - x0)) * 1.5), isInk = (c) => c === ink || c === ink2, count = new Map();
    const lowest = (x) => { for (let y = line(x) + 2; y > OY + 40; y--) { const c = L.body[y * W + x]; if (c && !isInk(c)) return c; } return 0; };
    for (let x = x0; x <= x1; x++) { const c = lowest(x); if (c) count.set(c, (count.get(c) || 0) + 1); }
    const usual = [...count].sort((a, b) => b[1] - a[1])[0][0]; // the belly's most common shade fills the gap, so it reads as one surface
    for (let x = x0; x < W; x++) {
      const end = line(x), legHere = [L.nh, L.nf].some((l) => [1, 2, 3].some((n) => l[(end + n) * W + x]));
      const fill = legHere ? lowest(x) || usual : usual;
      for (let y = end + 1; y < H; y++) L.body[y * W + x] = 0;
      if (x > x1) continue;
      for (let y = end - 1; y > OY + 40; y--) { const i = y * W + x; if (L.body[i] && !isInk(L.body[i])) break; L.body[i] = fill; }
      L.body[end * W + x] = legHere ? fill : ink; // no belly line across a near leg
    }
    if (!['brindle', 'spots', 'merle'].includes(pattern)) for (const src of [L.body, L.nf]) for (let y = OY + 44; y < OY + hips[1] + 8; y++) for (let x = x0 + 8; x < x1 + 8; x++) { // creases the sheets drew where a far leg met the body
      const i = y * W + x, lum = (c) => (c & 255) + (c >> 8 & 255) + (c >> 16 & 255), a = src[i - 2], b = src[i + 2];
      if (S.name !== 'beagle' && src === L.body && y < line(x) - 1 && isInk(src[i]) && [a, b].every((c) => c && !isInk(c))) { src[i] = a; continue; }
      if (src[i] && a && b && !isInk(a) && !isInk(b) && lum(src[i]) > 220 && lum(src[i]) < min(lum(a), lum(b)) - 60) src[i] = a;
    }
  }
  if (side) for (const name of ['tail', 'nh', 'fh', 'ff', 'nf']) { // outline that belonged to the part next to it would float once this one moves
    const src = L[name], lone = [];
    for (let i = W + 1; i < src.length - W - 1; i++) if ((src[i] === ink || src[i] === ink2) && ![1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1].some((o) => src[i + o] && src[i + o] !== ink && src[i + o] !== ink2)) lone.push(i);
    for (const i of lone) src[i] = 0;
    if (name !== 'tail') for (let y = 0; y < H; y++) { // a leg is one limb: splinters left on the far side of the leg in front go
      const runs = []; for (let x = 0; x < W; x++) if (src[y * W + x]) { if (x && src[y * W + x - 1]) runs.at(-1).push(y * W + x); else runs.push([y * W + x]); }
      for (const run of runs.sort((a, b) => b.length - a.length).slice(1)) for (const i of run) src[i] = 0;
    }
  }
  anchor.open = row === 0;

  // ---------- what the sheets don't have: other ears, tails, beards and everything worn, modelled and shaded the same way ----------
  const k = 0.7 * (adult ? 1 : 1.02), view3 = side ? 0.32 : front ? -PI / 2 : PI / 2;
  let top = 200; for (let y = 0; y < H && top > H; y++) for (let x = -3; x < 4; x++) if (L.head[y * W + round(side ? anchor.eye[0] - 7 : cx + OX) + x]) { top = y; break; }
  const hc = [side ? anchor.eye[0] - 6 : cx + OX, top + 15]; anchor.head = hc; anchor.top = top;
  const turnTo = ([x, y, z], yaw = view3) => [x * cos(yaw) - z * sin(yaw), y, -(x * sin(yaw) + z * cos(yaw)) * (side ? -1 : 1)];
  const place = (p, o = hc, s = k) => { const [x, y, z] = turnTo(p); return [o[0] + x * s, o[1] - y * s + z * s * 0.1, z * s]; };
  const extra3 = (name, fn, outline) => { const stage = new Stage(W, H); fn(stage); const px = new Uint32Array(stage.pixels(outline).data.buffer), out = (L[name] ||= layer()); for (let i = 0; i < px.length; i++) if (px[i]) out[i] = px[i]; };
  const inkRgb = ramp(c1)[0];
  const hp = (a, ra, z, rz, color) => [...place(a), ra * k, ...(z ? place(z) : place(a)), (rz ?? ra) * k, color];
  const block = (stage) => stage.blob([hp([0, 0, 0], 21, undefined, undefined, 'mask')]);
  const earColor = { mask: c2, patches: c2, merle: c2, spots: c1 }[pattern] || c1;
  const EAR_SHAPES = { // outline and inside, from the middle of the ear's foot: x away from the face, y up
    point: [[[-5, -3], [-5, 4], [-1, 12], [2, 17], [5, 10], [7, 2], [6, -4]], [[-2, -1], [-1, 6], [2, 12], [4, 6], [4, -1]]], bat: [[[-5, -3], [-6, 6], [-4, 14], [0, 18], [5, 15], [7, 7], [6, -4]], [[-3, -1], [-3, 7], [0, 14], [3, 11], [4, 4], [3, -1]]],
    button: [[[-5, 2], [-1, 6], [5, 5], [10, 0], [10, -7], [7, -10], [3, -5], [-3, -2]]], rose: [[[-4, 0], [1, 5], [8, 3], [11, -2], [7, -4], [3, -3]]], flop: [[[-3, 3], [4, 4], [9, -2], [11, -13], [7, -20], [2, -17], [0, -7]]], long: [[[-3, 3], [4, 4], [10, -3], [13, -18], [10, -29], [3, -28], [0, -12]]],
    puff: [[[-3, 3], [4, 5], [11, 1], [14, -8], [12, -18], [5, -21], [0, -15], [-1, -5]]],
  };
  if (!own) for (const d of [-1, 1]) extra3(d < 0 && side ? 'behind' : 'head', (stage) => {
    const big = (adult ? 0.92 : 0.82) * (look.ears === 'point' ? clamp(0.6 + grow, 0.7, 1) : 1), foot = side ? [anchor.eye[0] - (d < 0 ? 0 : 11), top + 4] : [cx + OX + d * 11, top + 4], dir = side ? -1 : d;
    const [outer, inner] = EAR_SHAPES[ears].map((pts) => pts.map(([x, y]) => [foot[0] + x * dir * big * (side && d < 0 ? 0.8 : 1), foot[1] - y * big]));
    stage.poly(outer, earColor, 0, side && d < 0 ? 0.3 : 0.6);
    if (inner && view !== 'back') stage.poly(inner.map(([x, y]) => [x + (side ? 2 : 0), y]), '#a8705f', 1, 0.3);
    else if (!inner) stage.poly(outer.map(([x, y]) => [mix(x, foot[0] + 6 * dir, 0.35), mix(y, foot[1] + 5, 0.35)]), earColor, 1, 0.3);
  }, inkRgb);
  if (side) { const b = L.body, lone = []; for (let y = 1; y < ey + OY + 12 - deep; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if ((b[i] === ink || b[i] === ink2) && ![-W - 1, -W, 1 - W, -1, 1, W - 1, W, W + 1].some((o) => b[i + o] && b[i + o] !== ink && b[i + o] !== ink2)) lone.push(i); } for (const i of lone) b[i] = 0; } // outline left over from an ear
  for (const name of ['body', 'head']) { // drop loose crumbs
    const src = L[name], seen = new Uint8Array(W * H), keep = []; for (let s = 0; s < src.length; s++) if (src[s] && !seen[s]) { const run = [s]; seen[s] = 1; for (let i = 0; i < run.length; i++) for (const o of [1, -1, W, -W]) { const n = run[i] + o; if (src[n] && !seen[n]) { seen[n] = 1; run.push(n); } } keep.push(run); }
    for (const run of keep.sort((a, b) => b.length - a.length).slice(1)) for (const i of run) src[i] = 0;
  }
  if (L.behind) { const h2 = L.head; L.head = L.behind; for (let i = 0; i < h2.length; i++) if (h2[i]) L.head[i] = h2[i]; }

  if (!ownTail) extra3(view === 'back' ? 'tailTop' : 'tail', (stage) => {
    const tc = pattern === 'saddle' ? c2 : c1, end = ['belly', 'tuxedo'].includes(pattern) ? c2 : pattern === 'merle' ? c3 : tc, q = look.tail;
    const o = side ? [22 + OX, 38 + OY - deep] : front ? [cx + OX + 15, 44 + OY] : [60 + OX, S.up + 17 + OY], m = adult ? 1 : 0.85;
    const path = { curl: [[-3, -3, 4.5], [-7, -11, 5], [-3, -18, 5], [5, -18, 4.6], [8, -12, 3.6]], plume: [[-4, -2, 4], [-10, -8, 6], [-14, -17, 6.5], [-13, -26, 4.5], [-9, -32, 1.5]], stub: [[-2, -3, 4.5], [-6, -8, 3.6]], pom: [[-2, -3, 2.6], [-6, -11, 2.2], [-8, -18, 2.2], [-9, -24, 6.5]], whip: [[-3, -3, 3.6], [-9, -8, 3], [-13, -16, 2.4], [-14, -25, 1.4]], straight: [[-3, -3, 4], [-9, -8, 3.6], [-13, -16, 3], [-14, -24, 1.6]] }[q];
    const flip = side ? 1 : front ? -0.8 : -0.5, pts = path.map(([x, y, r]) => [o[0] + x * m * flip, o[1] + y * m, r * m]);
    stage.blob(pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], 0, pts[i][2], p[0], p[1], 0, p[2], i >= pts.length - 2 && q !== 'stub' ? end : tc]), { tex: q === 'pom' ? undefined : soft && q !== 'stub' ? 'fluffy' : undefined });
    if (q === 'pom') stage.blob([[...pts[3].slice(0, 2), 2, 6.5 * m, undefined, undefined, undefined, undefined, end]], { tex: 'curly' });
  }, inkRgb);

  const noseAt = anchor.nose;
  if (view !== 'back' && (extra === 'beard' || extra === 'both')) extra3('head', (stage) => { const [x, y] = noseAt, b = (dx, dy, r, ddx, ddy, rr) => [x + dx, y + dy, 0, r, x + ddx, y + ddy, 0, rr, c3]; stage.blob(side ? [b(-7, 8, 5, -5, 15, 2), b(-12, 7, 4, -12, 13, 2), b(-3, 6, 3.5, -2, 11, 1.5)] : [b(-5, 7, 4.5, -6, 14, 2), b(5, 7, 4.5, 6, 14, 2), b(0, 9, 5, 0, 17, 2)], { tex: 'wire' }); }, inkRgb);
  if (extra === 'topknot' || extra === 'both') extra3('head', (stage) => stage.blob([hp([-3, 20, 0], 12), hp([3, 19, 7], 9), hp([3, 19, -7], 9), hp([-9, 17, 6], 9), hp([-9, 17, -6], 9)].map((p) => [p[0], coat === 'curly' ? p[1] : p[1] + 4, p[2], p[3] * (coat === 'curly' ? 1 : 0.72), p[4], coat === 'curly' ? p[5] : p[5] + 4, p[6], p[7] * (coat === 'curly' ? 1 : 0.72), c1]), { tex: coat === 'long' ? 'fluffy' : 'curly' }), inkRgb);
  const dot = (name, x, y, color) => { x = round(x); y = round(y); if (x >= 0 && y >= 0 && x < W && y < H) L[name][y * W + x] = color; };
  if (extra === 'wrinkles' && view !== 'back') for (const dy of [-7, -10]) for (let i = -4; i <= 4; i++) dot('head', (side ? anchor.eye[0] + 2 : cx + OX) + i, anchor.eye[1] + dy + abs(i) * 0.3, tone(c1, 2));
  // brown eyes stay as drawn; any other color gets an iris
  if (view !== 'back' && look.eye !== '#7a4a22') for (const e of side ? [anchor.eye] : [anchor.eye, anchor.eye2]) for (const [x, y] of [[-1, 1], [0, 1], [1, 1], [-1, 0], [1, 0]]) dot('head', e[0] + x, e[1] + y, flat(look.eye));

  if (coat === 'long') { // the coat hangs down over the legs
    const out = (L.skirt = layer()), x0 = side ? 20 + OX : round(cx) - 19 + OX, x1 = side ? 72 + OX + long : round(cx) + 19 + OX, base = (side ? hips[0] : 57) + OY + (side ? 0 : short), drop = 11 - (side ? 0 : max(0, short));
    for (let x = x0; x <= x1; x++) {
      const tuft = floor((x + 1) / 5), u = (x + 1) % 5, rim = max(0, 5 - min(x - x0, x1 - x)), end = round(base + drop - 2 + hash(tuft, 3) * 5 - abs(u - 2) * 1.5 - rim * 2.5), c = pattern === 'belly' || pattern === 'tuxedo' ? c2 : c1, start = base - (c === c1 ? 11 : 5) + round(hash(x, 9) * 6);
      for (let y = start; y <= end; y++) if (y > base - 3 || L.body[y * W + x]) out[y * W + x] = y > end - 1 && !rim ? ink : u === 4 && y > end - 7 ? tone(c, 2) : tone(c, noise(x * 0.9, y * 0.09 + tuft) > 0.66 ? 5 : noise(x * 0.9 + 50, y * 0.08) > 0.6 || y > end - 3 ? 3 : 4);
    }
  }

  // ---------- clothes ----------
  const t = beat / 4; // flutter
  const nk = side ? [72 + OX + long, 45 + OY - deep] : front ? [cx + OX, ny + OY + 14] : null;
  if (nk) { const on = (fn) => extra3('chest', fn), P = (x, y, r, x2, y2, r2, c, z = 0) => [nk[0] + x, nk[1] + y, z, r, nk[0] + (x2 ?? x), nk[1] + (y2 ?? y), z, r2 ?? r, c];
    const fx = side ? 6 : 0;
    if (!wear.neck) { /* the red collar from the sheets */ } else if (wear.neck === 'collar' || wear.neck === 'collarblue') on((s) => s.blob([P(fx, 3, 3.2, undefined, undefined, undefined, wear.neck === 'collar' ? '#ffcb3d' : '#dfe6ee')]));
    else if (wear.neck.startsWith('bandana')) on((s) => { s.poly([[nk[0] - 9, nk[1] - 3 - (side ? 2 : 0)], [nk[0] + 9 + fx * 0.3, nk[1] - 3 + (side ? 2 : 0)], [nk[0] + fx * 0.6, nk[1] + 13]], collar); });
    else if (wear.neck === 'bow') on((s) => { for (const d of [-1, 1]) s.blob([P(fx + d * 2, 1, 1.6, fx + d * 7, 1, 4.2, '#e0502e')]); s.blob([P(fx, 1, 2.3, undefined, undefined, undefined, '#b5361d', 5)]); });
    else if (wear.neck === 'scarf') on((s) => { s.blob(side ? [P(-9, -11, 4, -3, -3, 4.4, collar), P(-3, -3, 4.4, 8, 1, 3.8, collar)] : [P(-12, -6, 3.8, 0, 0, 4.4, collar), P(0, 0, 4.4, 12, -6, 3.8, collar)]); s.blob([P(fx - 3, 2, 3.4, fx - 3 + round(wave(t)), 16, 3.6, collar)], { paint: (x, y) => (y % 5 < 2 ? '#f5ead8' : undefined) }); });
    else if (wear.neck === 'medal') on((s) => { s.blob([P(fx, 0, 1.6, fx, 6, 1.6, '#3a83dd')]); s.blob([P(fx, 11, 5, undefined, undefined, undefined, '#ffc933', 2)]); s.blob([P(fx, 11, 2, undefined, undefined, undefined, '#ffe88a', 7)]); });
  }
  const bx = (side ? 42 + OX + long / 2 : cx + OX), by = side ? 40 + OY - deep : 44 + OY;
  if (wear.body === 'cape') extra3(front ? 'rear' : 'over', (s) => { const f = wave(t) * 2, pts = side ? [[nk[0] - 10, nk[1] - 16], [nk[0] - 2, nk[1] - 5], [nk[0] - 14, nk[1] + 2], [bx - 6, by + 12 + f], [bx - 33, by + 10 - f], [bx - 30, by - 7 + f]] : front ? [[bx - 12, by - 8], [bx + 12, by - 8], [bx + 25 + f, by + 28], [bx - 25 + f, by + 28]] : [[bx - 10, by - 18], [bx + 10, by - 18], [bx + 20 + f, by + 22], [bx - 20 + f, by + 22]]; s.poly(pts, '#d3353c'); s.poly(pts.map(([x, y], i) => [mix(x, bx - (side ? 12 : 0), 0.45), mix(y, by + 4, 0.45)]), '#d3353c', 1, 0.35); });
  if (wear.body === 'tutu') extra3(front ? 'rear' : 'over', (s) => s.blob(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * 2 - 1; return side ? [bx - 14 - abs(a) * 2 + (i % 2) * 3, by + 4 + a * 17, 2, 5, undefined, undefined, undefined, undefined, i % 2 ? '#ff9fcb' : '#ffc9e2'] : [bx + a * 24, by + 16 - (i % 2) * 3, 2, 5.5, undefined, undefined, undefined, undefined, i % 2 ? '#ff9fcb' : '#ffc9e2']; }), { tex: 'curly', soft: 1 }));
  if (wear.body === 'wings') extra3(front ? 'rear' : 'over', (s) => { const f = wave(t) * 0.35; for (const d of side ? [1] : [-1, 1]) [0, 1, 2, 3].forEach((i) => { const a = (side ? 1.95 : 0.95) + i * (side ? 0.3 : -0.28) + f, R = 30 - i * 4; s.blob([[bx + (side ? 8 : d * 8), by - 6, i, 3.5, bx + (side ? 8 + cos(a) * R : d * (8 + cos(a) * R)), by - 6 - sin(a) * R, i, 3, i % 2 ? '#e6edff' : '#ffffff']]); }); });

  // ---------- hats and glasses ----------
  if (wear.hat) extra3('head', (stage) => {
    block(stage);
    const s = 0.7, ring = (c, r, thick, color, n = 18, sq = 1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, e = ((i + 1) / n) * TAU; return hp([c[0] + cos(a) * r, c[1], c[2] + sin(a) * r * sq], thick, n < 14 ? undefined : [c[0] + cos(e) * r, c[1], c[2] + sin(e) * r * sq], thick, color); });
    const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const top = 17, hat = (parts, opt) => stage.blob(parts, opt);
    ({
      cap: () => { hat([hp([-2, top - 3, 0], 21.5, undefined, undefined, '#3584e0')], { paint: (x, y, z) => ((hc[1] - y) / k < top - 4 ? '#2a68b5' : undefined) }); hat([hp([16, top - 2, 7], 4, [34, top - 5, 5], 2.6, '#2a68b5'), hp([16, top - 2, -7], 4, [34, top - 5, -5], 2.6, '#2a68b5'), hp([16, top - 1, 0], 4, [36, top - 5, 0], 2.6, '#2a68b5')], { soft: 2 }); hat([hp([-2, top + 18, 0], 2.6, undefined, undefined, '#ffffff')]); },
      beanie: () => { hat([hp([-2, top - 1, 0], 21.5, undefined, undefined, '#e0502e')], { paint: (x, y) => (x % 3 === 0 ? '#b53a1d' : undefined) }); hat(ring([-2, top - 6, 0], 22, 4.4, '#f7ead6')); hat([hp([-3, top + 22, 0], 7, undefined, undefined, '#f7ead6')], { tex: 'curly' }); },
      party: () => { hat([hp([-2, top + 2, 0], 13, [-3, top + 34, 0], 1.5, '#ff5fa2')], { paint: (x, y) => (floor((x + y) / max(2, 5 * s)) % 2 ? '#ffe25a' : undefined) }); hat([hp([-3, top + 36, 0], 5, undefined, undefined, '#52d0f0')], { tex: 'curly' }); },
      flowers: () => { hat(ring([-1, top - 4, 0], 21, 2.2, '#3f9f4f')); Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU, c = ['#ff6fa8', '#ffd84a', '#a98bff', '#ffffff'][i % 4], p = [-1 + cos(a) * 22, top - 3, sin(a) * 22]; hat([0, 1, 2, 3, 4].map((j) => hp(plus(p, [0, cos(j * TAU / 5) * 4, sin(j * TAU / 5) * 4]), 2.8, undefined, undefined, c)), { soft: 0.6 }); hat([hp([p[0] * 1.13, p[1], p[2] * 1.13], 2.2, undefined, undefined, '#ffb52e')]); }); },
      bunny: () => { hat(ring([-1, top - 2, 0], 20, 2.2, '#f49ac0')); for (const d of [-1, 1]) { const bend = wave(t) * 1.5; hat([hp([-2, top + 2, d * 9], 5, [-3, top + 24, d * 13], 7, '#ffffff'), hp([-3, top + 24, d * 13], 7, [-5 + bend, top + 42, d * 15], 4, '#ffffff')]); hat([hp([3, top + 9, d * 10], 2.5, [3.5, top + 25, d * 13], 3.6, '#f8a9c4'), hp([3.5, top + 25, d * 13], 3.6, [0 + bend, top + 36, d * 14.5], 1.6, '#f8a9c4')]); } },
      chef: () => { hat([hp([-2, top - 2, 0], 16.5, [-2, top + 12, 0], 16, '#ffffff')]); hat([[-2, 26, 0], [6, 23, 10], [6, 23, -10], [-11, 23, 9], [-11, 23, -9], [-2, 30, 0]].map(([x, y, z]) => hp([x, top + y, z], 11, undefined, undefined, '#ffffff')), { soft: 1 }); },
      cowboy: () => { hat(ring([-1, top + 1, 0], 27, 4, '#a8672f', 20, 1.15).concat(ring([-1, top + 1, 0], 19, 5, '#a8672f', 20))); hat([hp([-4, top + 10, 0], 14, [4, top + 10, 0], 14, '#a8672f'), hp([-6, top + 16, 6], 9, [6, top + 16, 6], 8, '#a8672f'), hp([-6, top + 16, -6], 9, [6, top + 16, -6], 8, '#a8672f')]); hat(ring([0, top + 5, 0], 16.5, 2.4, '#5a3015')); },
      grad: () => { hat([hp([-2, top - 2, 0], 18, undefined, undefined, '#26304f')]); hat([-20, -12, -4, 4, 12, 20].map((z) => hp([-22, top + 17, z], 2.6, [18, top + 17, z], 2.6, '#33406a')), { soft: 2 }); hat([hp([0, top + 19, 0], 1.6, [12, top + 19, 20], 1.6, '#ffcf3d'), hp([12, top + 19, 20], 1.6, [13, top + 3 + wave(t) * 2, 22], 2.6, '#ffcf3d')]); },
      santa: () => { hat([hp([-2, top, 0], 19, [-8, top + 17, 3], 11, '#dd2f35'), hp([-8, top + 17, 3], 11, [-20, top + 20, 9], 5, '#dd2f35')]); hat(ring([-1, top - 4, 0], 20.5, 4.8, '#ffffff'), { tex: 'curly' }); hat([hp([-24, top + 16, 10], 6.5, undefined, undefined, '#ffffff')], { tex: 'curly' }); },
      wizard: () => { hat(ring([-1, top - 1, 0], 29, 3, '#4b39a0', 22).concat(ring([-1, top, 0], 21, 4, '#4b39a0', 20))); hat([hp([-1, top + 3, 0], 16, [-3, top + 26, 0], 8, '#5d49c0'), hp([-3, top + 26, 0], 8, [-12, top + 46, 2], 1.5, '#5d49c0')], { paint: (x, y) => (hash(floor(x / 4), floor(y / 4)) > 0.88 && (x + y) % 2 === 0 ? '#ffe25a' : undefined) }); hat(ring([-1, top + 5, 0], 16, 2, '#ffcf3d')); },
      tophat: () => { hat(ring([-1, top, 0], 25, 3, '#2b2f45', 20).concat(ring([-1, top, 0], 17, 4, '#2b2f45'))); hat([hp([-1, top + 6, 0], 15, [-2, top + 26, 0], 15.5, '#363c58')]); hat(ring([-1, top + 6, 0], 15.5, 3, '#d8323a')); hat(ring([-2, top + 36, 0], 13.5, 2.4, '#4a5278')); },
      halo: () => hat(ring([-2, top + 24 + wave(t) * 1.5, 0], 18, 3, '#ffe25a', 22)),
      crown: () => { hat(ring([-1, top, 0], 18, 4, '#ffc933')); hat(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return hp([-1 + cos(a) * 18, top + 2, sin(a) * 18], 4.4, [-1 + cos(a) * 21, top + 17, sin(a) * 21], 1, '#ffc933'); }), { soft: 1 }); Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; hat([hp([-1 + cos(a) * 21.5, top + 18, sin(a) * 21.5], 2.8, undefined, undefined, ['#ff4f6d', '#4fb4ff'][i % 2])]); if (i % 2) hat([hp([-1 + cos(a) * 21.5, top, sin(a) * 21.5], 2.6, undefined, undefined, '#ff4f6d')]); }); },
    })[wear.hat]?.();
  });
  if (wear.face && view !== 'back') {
    const eyes = side ? [anchor.eye] : [anchor.eye, anchor.eye2], frame = { specs: '#6b4423', hearts: '#d92f6c' }[wear.face] || '#1b1b26', f = flat(frame);
    if (wear.face === 'stache') extra3('head', (s) => { for (const d of side ? [-1] : [-1, 1]) s.blob([[noseAt[0] + d * 1, noseAt[1] + 5, 0, 2.2, noseAt[0] + d * 7, noseAt[1] + 6, 0, 2, '#4a2c1c'], [noseAt[0] + d * 7, noseAt[1] + 6, 0, 2, noseAt[0] + d * 11, noseAt[1] + 3, 0, 0.8, '#4a2c1c']]); });
    else eyes.forEach(([x, y], n) => {
      if (wear.face === 'patch' && n) return;
      for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) {
        const d = hypot(u, v), c = wear.face === 'specs' ? (d < 6 && d > 4.6 ? f : d <= 4.6 && u + v === -4 ? 0xffffffff : 0) : wear.face === 'shades' ? (v > -4 && abs(u) < 6 && v < 4 - max(0, abs(u) - 3) ? (u + v === -3 || u + v === -2 ? flat('#7f93b8') : f) : 0)
          : wear.face === 'patch' ? (d < 5.3 ? f : 0) : (() => { const a = u / 5.2, b = -v / 5 + 0.1, q = a * a + b * b - 0.6; return q ** 3 - a * a * b ** 3 * 1.5 < 0 ? flat(u < 0 && v < -1 ? '#ffc2d8' : '#f0407c') : 0; })();
        if (c) dot('head', x + u, y + v, c);
      }
      if (side) for (let i = 6; i < (wear.face === 'patch' ? 20 : 15); i++) dot('head', x - i, y - 1 - (wear.face === 'patch' ? (i - 6) * 0.5 : 0), f); // arm or strap
      if (wear.face === 'patch') for (let i = 5; i < 14; i++) dot('head', x + i * (side ? 0.6 : 1), y - i * (side ? 1 : 0.9), f);
    });
    if (!side && !['stache', 'patch'].includes(wear.face)) for (let x = anchor.eye[0] + 6; x <= anchor.eye2[0] - 6; x++) dot('head', x, anchor.eye[1] - 1, f);
  }
  anchor.chin = 0; for (let i = L.head.length - 1; i > 0 && !anchor.chin; i--) if (L.head[i]) anchor.chin = floor(i / W);
  if (side) { // the tail turns where it meets the body
    let n = 0, u = 0, v = 0;
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (L.tail[i] && [0, 1, 2, W, -W].some((o) => L.body[i + o])) { n++; u += x; v += y; } }
    anchor.root = n ? [round(u / n) + 2, round(v / n)] : [22 + OX, 38 + OY];
  }
  if (side) { // the tail's own underline stays with the tail: it is drawn again each frame
    for (let y = OY + 41 - deep; y < OY + 54; y++) { let x = 0; while (x < OX + 24 && !L.body[y * W + x]) x++; const from = x; while (L.body[y * W + x] === ink || L.body[y * W + x] === ink2) x++; if (x > OX + 30) continue; for (let i = from; i < x - 2; i++) L.body[y * W + i] = 0; }
    for (const i of [...L.tail.keys()].filter((i) => (L.tail[i] === ink || L.tail[i] === ink2) && [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1].some((o) => !L.tail[i + o]))) L.tail[i] = 1;
    for (let i = 0; i < L.tail.length; i++) if (L.tail[i] === 1) L.tail[i] = 0;
  }
  anchor.ink2 = ink2; anchor.ink = ink; anchor.collar = [1, 2, 3, 4, 5, 6].map((n) => tone(collar, n)); anchor.coat = (n, x = 72, y = 36) => tone(paint(x, y, COAT, BODY), n);
  return { L, anchor, view };
}

// ---------- poses ----------
// hind/front: how far that end of the body sinks. head: [forward, down]. swing: foot travel of [near front, near hind, far front, far hind]. up: how high each of those feet is lifted
const NO = [0, 0, 0, 0], stride = (t, reach) => { t = ((t % 1) + 1) % 1; return t < 0.5 ? mix(reach, -reach, t * 2) : mix(-reach, reach, t * 2 - 1); }, lift = (t, high) => { t = ((t % 1) + 1) % 1; return t < 0.5 ? 0 : bump((t - 0.5) * 2) * high; };
const gait = (t, reach, high, [a, b, c, d]) => ({ swing: [-11 + stride(t + a, reach), 7 + stride(t + b, reach), 1 + stride(t + c, reach), 1 + stride(t + d, reach)], up: [a, b, c, d].map((p) => lift(t + p, high)) });
const STAND = { swing: [0, 0, 0, 0] }; // exactly as drawn

// name: [frames, frames per second, pose(t, frame), plays once]
export const ANIMS = {
  idle: [64, 8, (t, n) => { // looks along the yard, then turns to you
    const breath = n % 16 > 7 ? 1 : 0, blink = n % 32 === 20 || n % 32 === 21;
    return n < 34 ? { ...STAND, head: [0, breath], tail: wave(n / 6) * 0.22, blink } : { view: 'front', col: n % 8 < 4 ? 0 : 2, still: true, head: [0, breath], blink };
  }],
  sad: [24, 6, (t, n) => ({ ...STAND, head: [1, 6 + (n % 12 > 5 ? 1 : 0)], tail: 1.25, front: 1, blink: n > 19, droop: true })],
  walk: [8, 12, (t) => ({ ...gait(t, 9, 5, [0, 0.5, 0.5, 0]), head: [0, abs(wave(t)) > 0.6 ? 1 : 0], hind: wave(t, 2) > 0.5 ? 1 : 0, tail: wave(t) * 0.16 })],
  run: [8, 18, (t) => ({ ...gait(t, 14, 9, [0, 0.55, 0.12, 0.65]), front: -wave(t) * 3, hind: wave(t) * 3, head: [2, -wave(t) * 2], air: max(0, wave(t + 0.2)) * 4, tail: 0.25 + wave(t) * 0.2, flap: wave(t) > 0 })],
  happy: [8, 12, (t, n) => ({ view: 'front', col: n < 4 ? 0 : 2, still: true, air: abs(wave(t)) * 6, head: [0, -abs(wave(t)) * 1], tongue: true })],
  eat: [8, 10, (t) => ({ ...STAND, front: 5, head: [5, 60], above: round(abs(wave(t)) * 3), chew: wave(t) > 0, tail: wave(t) * 0.35 })],
  speak: [8, 12, (t, n) => ({ ...STAND, head: [-1, n % 4 < 2 ? -3 : 0], bark: n % 4 < 2, front: n % 4 < 2 ? -1 : 0, tail: wave(t) * 0.3 })],
  paw: [10, 7, (t, n) => ({ view: 'front', col: 1, paw: [4, 7, 9, 10, 8, 10, 8, 10, 7, 4][n], head: [0, n % 4 < 2 ? 0 : 1], still: true })],
  beg: [10, 9, (t, n) => ({ hind: 9, front: -15, head: [-5, -2], swing: [-4 + wave(t, 2) * 3, 9, 0 - wave(t, 2) * 3, 9], hang: true, tail: wave(t, 2) * 0.5, tongue: true, blink: n === 9 })],
  spin: [8, 12, (t, n) => [{ ...gait(0, 6, 3, [0, 0.5, 0.5, 0]) }, { view: 'front', col: 1 }, { ...gait(0.5, 6, 3, [0, 0.5, 0.5, 0]), flip: true }, { view: 'back' }, { ...gait(0.3, 6, 3, [0, 0.5, 0.5, 0]) }, { view: 'front', col: 3 }, { ...gait(0.8, 6, 3, [0, 0.5, 0.5, 0]), flip: true }, { view: 'back' }][n]],
  jump: [12, 17, (t) => { const a = bump((t - 0.17) / 0.7), low = t < 0.17 || t > 0.87; return { air: a * 34, front: low ? 7 : -a * 4, hind: low ? 6 : 0, swing: low ? STAND.swing : [a * 4, -4 * a, 6 * a, -6 * a], up: low ? NO : [6, 3, 6, 3].map((v) => v * a), tail: a * 0.5, flap: a > 0.3, tongue: a > 0.3 }; }],
  roll: [16, 11, (t, n) => (n > 3 && n < 12 ? { hind: 5, front: 5, swing: [n % 2 * 4 - 2, 2 - n % 2 * 4, 2, -2], tail: wave(t, 4) * 0.3, over: true, tongue: true, air: 0 } : { hind: [6, 13, 17, 17][min(n, 15 - n)], front: [6, 13, 17, 17][min(n, 15 - n)], lie: n > 1 && n < 14, head: [3, n > 1 && n < 14 ? 60 : 4], tail: 0.5 }), true],
  dance: [16, 11, (t, n) => (n > 11 ? { view: ['side', 'back', 'side', 'front'][n - 12], flip: n === 14, col: 1, air: 4, ...STAND } : { view: 'front', col: [1, 1, 3, 3][n % 4], flip: n % 4 > 1, air: n % 2 * 6, head: [n % 4 < 2 ? -2 : 2, n % 2], paw: n % 4 < 2 ? 7 : 4, tongue: true })],
  flip: [16, 16, (t) => { const a = bump((t - 0.14) / 0.72), low = t < 0.14 || t > 0.86; return { air: a * 47, turn: -TAU * clamp((t - 0.17) / 0.66, 0, 1), front: low ? 7 : 0, hind: low ? 6 : 0, swing: low ? STAND.swing : [-6, 4, 2, -2], up: low ? NO : [5, 5, 5, 5], tongue: true }; }, true],
  sleep: [24, 5, (t, n) => ({ hind: 17, front: 17 - (n % 24 > 11 ? 1 : 0), head: [4, 60], above: n % 24 > 11 ? 1 : 0, swing: [4, 4, 8, 4], lie: true, blink: true, tail: 1, droop: true })],
};

const stacks = new Map(); // layer stacks by look and view
function stack(spec, view, col, beat) {
  const moving = spec.wear.body === 'cape' || spec.wear.body === 'wings' || spec.wear.neck === 'scarf' || spec.wear.hat, key = `${spec.key}|${view}|${view === 'front' ? col : 0}|${moving ? beat : 0}`;
  if (!stacks.has(key)) { if (stacks.size > 160) stacks.delete(stacks.keys().next().value); stacks.set(key, build(spec.look, spec.wear, spec.grow, view, col, moving ? beat : 0, spec.old)); }
  return stacks.get(key);
}

// one finished frame: {w, h, data}
export function renderDog(look, { wear = {}, grow = 1, old = 0, key = JSON.stringify([look, wear, grow, old]) } = {}, anim = 'idle', frame = 0) {
  const [frames, fps, poser] = ANIMS[anim], t = frame / frames, pose = { view: 'side', col: 0, hind: 0, front: 0, head: [0, 0], swing: NO, up: NO, tail: 0, air: 0, turn: 0, ...poser(t, frame) };
  if (old > 0.6 && pose.view === 'side' && pose.head[1] < 3 && !pose.air) { pose.head = [pose.head[0], pose.head[1] + 3]; pose.tail += 0.5; } // a tired old dog carries head and tail lower
  const cart = look.wheels && anim !== 'sleep' && anim !== 'roll'; // the wheelchair comes off for naps and belly rubs
  if (look.wheels) { // the back legs never carry, step or kick
    if (cart) { pose.hind = min(pose.hind, 0); if (anim === 'beg') pose.front = -7; } else if (!pose.over) Object.assign(pose, { hind: max(pose.hind, 13), front: max(pose.front, 13), lie: true });
    const [nf, , ff] = pose.swing, [a, , b] = pose.up; pose.swing = [nf, cart ? -14 : 0, ff, cart ? -12 : 0]; pose.up = [a, cart ? 6 : 0, b, cart ? 8 : 0];
  }
  const { L, anchor: A } = stack({ look, wear, grow, old, key }, pose.view, pose.col, floor((frame / fps) * 6) % 4), side = pose.view === 'side', out = layer();
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = c; };
  const lay = (src, dx = 0, dy = 0) => { if (!src) return; dx = round(dx); dy = round(dy); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = src[y * W + x]; if (c) put(x + dx, y + dy, c); } };
  const swivel = (src, px, py, a, dy) => { if (abs(a) < 0.05) return lay(src, 0, dy); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x - px, v = y - py - round(dy), b = a * min(1, hypot(u, v) / 12), c = cos(b), s = sin(b), sx = round(px + u * c + v * s), sy = round(py - u * s + v * c); if (sx >= 0 && sy >= 0 && sx < W && sy < H && src[sy * W + sx]) put(x, y, src[sy * W + sx]); } };
  const low = pose.head[1] > 8; // head on the ground: the drawn neck gives way to a stretched one
  const room = GROUND - max(...A.hips) - 4, hind = min(room, A.short + pose.hind), fore = min(room, A.short + pose.front);

  if (side) {
    const sink = (x) => round(mix(hind, fore, clamp((x - OX - 26) / (44 + A.long), 0, 1))), long = A.long;
    const hipX = (src, hip) => { let n = 0, sum = 0; for (let x = 0; x < W; x++) if (src[(hip + 2) * W + x]) { n++; sum += x; } return n ? sum / n : W / 2; };
    const leg = (src, hip, drop, swing, up, hang) => { // the paw keeps its shape, the leg above it bends and shortens
      const top = hip + 1 + round(drop), n = GROUND - hip, rows = GROUND - top - (hang ? 0 : round(up)), shift = hang ? round(drop) : 0;
      for (let e = 0; e < 14; e++) for (let x = 0; x < W; x++) { const c = src[(hip + 2) * W + x], i = (top - e) * W + x; if (c && !out[i] && L.body[(hip - 1 - e) * W + x]) out[i] = c; } // the thigh reaches up into the body, so no pose can part them
      const middle = (y) => { let n = 0, sum = 0; for (let x = 0; x < W; x++) if (src[y * W + x]) { n++; sum += x; } return n ? sum / n : null; }, from = middle(hip + 2), lean = hang ? 0 : 1 - min(1, rows / n); // a shorter leg also steps less wide, so the paw stays under its hip
      for (let r = hang ? 0 : min(0, rows - 8); r <= (hang ? n : rows); r++) { const sr = hang ? r : r > rows - 9 ? n - (rows - r) : floor((r / (rows - 9)) * (n - 9)), sy = hip + 1 + sr, mid = lean && middle(sy), dx = round((mid && from ? (from - mid) * lean : 0) + (rows < 13 && !hang ? swing * 0.5 * clamp(r / max(1, rows), 0, 1) : swing * clamp(sr / n, 0, 1))); if (sy >= H || sr < 0) continue; for (let x = 0; x < W; x++) { const c = src[sy * W + x]; if (c) put(x + dx, hang ? sy + shift : top + r, c); } }
    };
    const [hh, fh] = A.hips, legs = [[L.ff, fh, 2], [L.fh, hh, 3]], near = [[L.nh, hh, 1], [L.nf, fh - 1, 0]], hdx = pose.head[0], hdy = min(pose.head[1] + fore, GROUND - 1 - A.chin - (pose.above || 0));
    swivel(L.tail, ...A.root, -pose.tail, sink(A.root[0])); // only the fur turns, a turned outline would break up
    { const fur = out.slice(); for (let i = W; i < fur.length - W; i++) if (!fur[i] && (fur[i - 1] || fur[i + 1] || fur[i - W] || fur[i + W])) out[i] = A.ink; }
    if (!pose.lie) for (const [src, hip, i] of legs) leg(src, hip, sink(hipX(src, hip)), pose.swing[i], pose.up[i], pose.hang && i === 2);
    const neck = () => { // stretched between the shoulders and the head
      const x0 = 68 + OX + long, y0 = (low ? 44 : 40) + OY + fore, x1 = A.head[0] - 3 + hdx, y1 = A.head[1] + 3 + hdy, n = 24;
      for (const rim of [1, 0]) for (let i = 0; i <= n; i++) {
        const x = mix(x0, x1, i / n), y = mix(y0, y1, i / n), r = mix(low ? 9 : 11, low ? 10 : 12, i / n) + rim;
        for (let v = -ceil(r); v <= r; v++) for (let u = -ceil(r); u <= r; u++) if (u * u + v * v < r * r) { const X = round(x + u), Y = round(y + v), c = out[Y * W + X]; if (!low || !c || (!rim && (c === A.ink || c === A.ink2))) put(X, Y, rim ? A.ink : A.coat(v < -4 ? 5 : v > 5 ? 2 : 4)); }
      }
    };
    if (!low && abs(pose.head[0]) + abs(pose.head[1]) > 1) neck();
    for (const src of [L.rear, L.body]) if (src) for (let x = 0; x < W; x++) { const d = sink(x); for (let y = 0; y < H; y++) { const c = src[y * W + x]; if (c && !(low && x > OX + 47 + long && (y < OY + 35 || A.collar.includes(c)))) put(x, y + d, c); } }
    if (low) neck(); // over the body, so no seam shows
    for (const [src, hip, i] of near) leg(src, hip, sink(hipX(src, hip)), pose.swing[i], pose.up[i], pose.hang && i === 0);
    for (const src of [L.skirt, L.over]) if (src) for (let x = 0; x < W; x++) { const d = sink(x); for (let y = 0; y < H; y++) { const c = src[y * W + x]; if (c && y + d < GROUND - 1) put(x, y + d, c); } }
    lay(L.chest, 0, fore);
    lay(L.head, hdx, hdy);
    face(hdx, hdy);
  } else {
    const s = A.short, hdx = pose.head[0], hdy = pose.head[1] + s;
    lay(L.rear, 0, s);
    lay(L.tail, 0, s);
    if (pose.paw) { // the raised paw: that leg's lower half slides up
      const cut = 66 + OY, half = round(A.head[0]); lay(L.body);
      for (let y = cut - 12; y < H; y++) for (let x = half - 22; x < half - 1; x++) if (y > cut - 2 || !L.body[y * W + x]) { const c = L.body[y * W + x]; if (c && y > cut - 2) put(x, y, 0); }
      for (let y = H - 1; y > cut - 4; y--) for (let x = half - 20; x < half - 2; x++) { const c = L.body[y * W + x]; if (c) put(x - 2, y - pose.paw, c); }
    } else lay(L.body);
    lay(L.skirt); lay(L.chest, 0, s);
    if (pose.view === 'back') { lay(L.head, hdx, hdy); lay(L.over, 0, s); lay(L.tail, 0, s); lay(L.tailTop, 0, s); } else { lay(L.head, hdx, hdy); face(hdx, hdy); }
  }

  function wheelchair() {
    const metal = (n) => tone('#9aa3b2', n), tire = flat('#2b2a33'), dog = out.slice();
    const wheel = (cx, cy, r, wide, behind) => { // wide: how round it looks, 1 from the side
      const turn = ['walk', 'run'].includes(anim) ? t * TAU / 4 : 0.4; // four spokes: a quarter turn loops
      for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) {
        const d = hypot(u / wide, v), i = (cy + v) * W + cx + u; if (d > r + 0.4 || (behind && dog[i])) continue;
        const spoke = wide === 1 && abs(Math.sin((Math.atan2(v, u) - turn) * 2)) * d < 1.7;
        if (d > r - 2.6 || wide < 1) out[i] = wide < 1 && abs(u) < 1 && abs(v) < r - 3 ? metal(3) : tire; else if (d > r - 4) out[i] = metal(behind ? 2 : 5); else if (d < 3) out[i] = d < 1.5 ? metal(6) : A.ink; else if (spoke) out[i] = metal(behind ? 2 : 4);
      }
    };
    const bar = (x0, y0, x1, y1, color) => { const n = ceil(hypot(x1 - x0, y1 - y0)); for (const rim of [1, 0]) for (let i = 0; i <= n; i++) for (let v = -1 - rim; v <= 1 + rim; v++) for (let u = -1 - rim; u <= 1 + rim; u++) { const X = round(mix(x0, x1, i / n)) + u, Y = round(mix(y0, y1, i / n)) + v; if (abs(u) + abs(v) < 2 + rim) out[Y * W + X] = rim ? A.ink : color(v < 0 ? 5 : v ? 2 : 4); } };
    if (!side) { const r = 15, half = round(A.head ? A.head[0] : W / 2); if (pose.view === 'back') for (let i = (GROUND - 9) * W; i < out.length; i++) out[i] = i < (GROUND - 8) * W && out[i] ? A.ink : 0; // the back feet hang off the ground
      bar(half - 25, GROUND - r, half + 25, GROUND - r, metal); if (pose.view === 'front') for (let i = 0; i < out.length; i++) out[i] = dog[i] || out[i];
      for (const d of [-1, 1]) wheel(half + d * 25, GROUND - r, r, 0.3, pose.view === 'front'); return; }
    const at = (src, hip) => { let n = 0, sum = 0; for (let x = 0; x < W; x++) if (src[(hip + 2) * W + x]) { n++; sum += x; } return n ? round(sum / n) : OX + 30; };
    const hip = at(L.nh, A.hips[0]), shoulder = at(L.nf, A.hips[1]) - 9, r = round(clamp((GROUND - A.hips[0] - A.short) * 0.62, 11, 17)), cy = GROUND - r, y0 = round(A.hips[0] + hind) - 7, y1 = round(A.hips[1] + fore) - 9;
    wheel(hip + 7, cy - 1, r - 1, 1, true);
    const lower = round((hind + fore * 2) / 3); for (let y = lower; y < H; y++) for (let x = shoulder - 2; x <= shoulder + 2; x++) { const i = y * W + x, b = L.body[i - lower * W]; if (dog[i] && b && b !== A.ink && b !== A.ink2 && !L.head[i - round(pose.head[1] + fore) * W - round(pose.head[0])]) out[i] = abs(x - shoulder) > 1 ? flat('#8e2230') : tone('#d8404e', 4); } // chest strap
    bar(hip, cy, hip, y0, metal); bar(hip - 9, y0, shoulder, y1, metal);
    wheel(hip, cy, r, 1);
  }
  function face(dx, dy) {
    if (pose.view === 'back') return;
    dx = round(dx); dy = round(dy);
    const skin = (x, y) => L.head[(y - 5) * W + x] || A.coat(4);
    if (pose.blink && !['shades', 'hearts'].includes(wear.face)) for (const [ex, ey] of side ? [A.eye] : [A.eye, A.eye2]) {
      for (let v = -5; v <= 4; v++) for (let u = -5; u <= 5; u++) if (u * u + v * v * 1.3 < 27) put(ex + u + dx, ey + v + dy, skin(ex + u, ey - 1));
      for (let u = -3; u <= 3; u++) put(ex + u + dx, ey + dy + (abs(u) > 1 ? 0 : 1), A.ink);
    }
    if (pose.droop) for (const [ex, ey, d] of side ? [[...A.eye, 1]] : [[...A.eye, 1], [...A.eye2, -1]]) for (let u = -3; u <= 2; u++) put(ex + u * d + dx, ey - 5 + dy - floor((u + 3) / 2) + 1, A.ink);
    const [nx, ny] = A.nose;
    if ((pose.bark || pose.chew) && side && !A.open) { // the jaw drops
      const wide = pose.bark ? 5 : 2, lip = ny + 7;
      for (let x = nx - 13; x <= nx + 3; x++) { if (!L.head[lip * W + x]) continue; const edge = x === nx - 13 || !L.head[lip * W + x + 1] || !L.head[lip * W + x - 1]; for (let v = 0; v < wide; v++) put(x + dx, lip + v + dy, edge || !v ? A.ink : v > wide - 3 && x > nx - 10 ? tone('#ee7f86', v === wide - 1 ? 3 : 5) : flat('#5b1f2b')); for (let y = lip; y < lip + 9 && y < H - wide; y++) { const c = L.head[y * W + x]; if (c) put(x + dx, y + wide + dy, c); } }
    }
    if (pose.tongue && !A.open) { const x0 = side ? nx - 6 : nx - 2, y0 = ny + (side ? 9 : 8); for (let v = 0; v < 6; v++) for (let u = 0; u < 5; u++) { const edge = v === 5 ? u > 0 && u < 4 : u === 0 || u === 4; if (v < 5 || edge) put(x0 + u + dx, y0 + v + dy, edge ? flat('#9c3a48') : tone('#ee7f86', u === 2 ? 3 : 5)); } }
  }

  if (side) for (let x = 0; x < OX + 26; x++) for (let y = round(A.root[1] + hind), run = 0; y < GROUND - 8; y++) { // a sliver sticking out under the tail
    if (out[y * W + x]) run++; else { if (run && run < 3 && !out[(y - run - 1) * W + x]) for (let n = 1; n <= run; n++) out[(y - n) * W + x] = 0; run = 0; }
  }
  plug(out);
  tidy(out, wear.hat === 'halo');
  if (pose.over) { A.back = H; for (let i = 0; i < out.length && A.back === H; i++) if (out[i]) A.back = floor(i / W); }
  for (let i = W; i < out.length - W; i++) { const c = out[i]; if (c && (c & 255) + (c >> 8 & 255) + (c >> 16 & 255) > 330 && !(out[i - 1] && out[i + 1] && out[i - W] && out[i + W])) out[i] = A.ink; } // the outline never breaks

  for (let i = W; i < out.length - W; i++) if (out[i] && SIDES.every(([a, b]) => { const c = out[i + a + b * W]; return (c & 255) + (c >> 8 & 255) + (c >> 16 & 255) < 215; }) && (out[i] & 255) > 120 && out[i] !== 0xffffffff) out[i] = A.ink; // a lone dot caught in the outline
  const around = [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]; // points of outline that stick out on their own
  for (let pass = 0; pass < 4; pass++) { const spur = []; for (let i = W + 1; i < out.length - W - 1; i++) if ((out[i] === A.ink || out[i] === A.ink2) && around.filter((o) => out[i + o]).length < 3) spur.push(i); for (const i of spur) out[i] = 0; if (!spur.length) break; }

  if (cart) wheelchair();

  // ---------- turning over, leaving the ground, size and shadow ----------
  const res = new Uint32Array(W * H), mid = OX + 54;
  const c = cos(pose.turn), s = sin(pose.turn), cy = GROUND - 32, sw = 34 + A.long * 0.5 + (side ? 0 : -12);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let u = (x - W / 2 + 0.5) * (pose.flip ? -1 : 1) - 0.5, v = y - GROUND + round(pose.air), X = u + mid, Y = v + GROUND;
    if (pose.over) Y = A.back - v; // belly up
    if (pose.turn) { const a = X - mid, b = Y - cy; X = mid + a * c + b * s; Y = cy - a * s + b * c; }
    X = round(X); Y = round(Y);
    const px = X >= 0 && Y >= 0 && X < W && Y < H ? out[Y * W + X] : 0;
    if (px) res[y * W + x] = px;
    else { const q = sw * (1 - pose.air / 90), e = (u / q) ** 2 + ((y - GROUND + 1) / 6) ** 2; if (e < 1) res[y * W + x] = 0x50301e14; }
  }
  return scale2x(res, W, H);
}
const { ceil } = Math;
// one dog, one piece: whatever came loose goes (a halo floats on purpose)
export function tidy(px, floats) {
  const seen = new Uint8Array(W * H), runs = [];
  for (let s = 0; s < px.length; s++) {
    if (!px[s] || seen[s]) continue;
    const run = [s]; seen[s] = 1;
    for (let i = 0; i < run.length; i++) for (const o of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const n = run[i] + o; if (px[n] && !seen[n]) { seen[n] = 1; run.push(n); } }
    runs.push(run);
  }
  for (const run of runs.sort((a, b) => b.length - a.length).slice(1)) if (!floats || run.length < 60) { tidy.lost = max(tidy.lost || 0, run.length); for (const i of run) px[i] = 0; }
}
// small gaps inside the dog take the color next to them, so nothing behind it shows through
function plug(px) {
  const seen = new Uint8Array(W * H);
  for (let s = 0; s < px.length; s++) {
    if (px[s] || seen[s]) continue;
    const run = [s]; seen[s] = 1; let open = false;
    for (let i = 0; i < run.length; i++) { const x = run[i] % W; if (x === 0 || x === W - 1) open = true; for (const o of [1, -1, W, -W]) { const n = run[i] + o; if (n < 0 || n >= px.length) open = true; else if (!px[n] && !seen[n]) { seen[n] = 1; run.push(n); } } }
    if (!open && run.length < 10) for (const i of run) px[i] = px[i - 1] || px[i - W];
  }
}
// ---------- on the page ----------
// opts: wear {hat, face, neck, body}, grow 0 (newborn puppy) to 1, old 0 to 1 (gray face), mood happy | sad | sleep, still (no animation, full size), label (for screen readers)
export const scaleOf = (look, grow) => (0.66 + 0.34 * grow) * (0.55 + 0.41 * look.size); // how big the dog stands
export function drawDog(look, { wear = {}, grow = 1, old = 0, mood = 'happy', still = false, label = '' } = {}) {
  const spec = JSON.stringify({ look, wear, grow: round(grow * 20) / 20, old: round(old * 20) / 20 });
  return h`<canvas class="dog" width="${W * HD}" height="${H * HD}" style="--s:${still ? (grow ? (0.72 + 0.28 * grow).toFixed(2) : 1) : scaleOf(look, grow).toFixed(3)}" data-spec="${spec}" data-mood="${mood}" ${still ? 'data-still' : ''} ${label ? h`role="img" aria-label="${label}"` : h`aria-hidden="true"`}></canvas>`;
}

const frames = new Map(); // finished frames, about 0.4 MB each: phones limit canvas memory
function frameOf(spec, anim, n) {
  const key = `${spec}${anim}${n}`;
  if (!frames.has(key)) {
    if (frames.size > 120) frames.delete(frames.keys().next().value);
    const { look, ...rest } = JSON.parse(spec);
    frames.set(key, toCanvas(renderDog(look, { ...rest, key: spec }, anim, n)));
  }
  return frames.get(key);
}

// one clock for every dog on the page. The wrapper's classes say what it is doing: walk, or t-<trick>
function paintDogs(now) {
  if (!atlas) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, until = performance.now() + 24; // leave the page responsive while many new dogs appear
  for (const c of document.querySelectorAll('canvas.dog')) {
    if (c.still || performance.now() > until) continue;
    const box = c.getBoundingClientRect();
    if (!box.width || box.bottom < -200 || box.top > innerHeight + 200 || box.right < -200 || box.left > innerWidth + 200) continue; // painted once it comes near: phones limit canvas memory
    const host = c.closest('.pup, .actor'), trick = host && [...host.classList].find((x) => x.startsWith('t-'))?.slice(2);
    const anim = ANIMS[trick] ? trick : host?.classList.contains('walk') ? (c.closest('.g-run') ? 'run' : 'walk') : { sleep: 'sleep', sad: 'sad' }[c.dataset.mood] || 'idle';
    if (c.anim !== anim) { c.anim = anim; c.since = now; }
    const [count, fps, , once] = ANIMS[anim], n = floor(((now - c.since) / 1000) * fps);
    const frame = 'still' in c.dataset ? 0 : calm ? (anim === 'idle' ? 0 : count >> 1) : once ? min(count - 1, n) : n % count, key = `${c.dataset.spec}${anim}${frame}`;
    if (c.key === key) continue;
    c.key = key;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(frameOf(c.dataset.spec, anim, frame), 0, 0);
    if ('still' in c.dataset) c.still = true;
  }
}
if (typeof document !== 'undefined') { const tick = (now) => { paintDogs(now); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
// give a still picture a new look without rebuilding the page
export function relook(canvas, look) { canvas.dataset.spec = JSON.stringify({ ...JSON.parse(canvas.dataset.spec), look }); canvas.still = false; }
