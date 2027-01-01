// Draws any dog as one SVG from its look. Parts carry classes (leg, tail, head, eye) that pet.css animates.
import { h } from './html.js';

const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
const dark = (c, k = 0.25) => mix(c, 0, k), light = (c, k = 0.25) => mix(c, 255, k);
const n = (v) => Math.round(v * 10) / 10;
let clips = 0;

// closed outline around an oval; the coat decides the edge. pow > 2 is boxier
function blob(cx, cy, rx, ry, coat, pow = 2) {
  const at = (a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), q = (v) => Math.sign(v) * Math.abs(v) ** (2 / pow); return [n(cx + rx * k * q(c)), n(cy + ry * k * q(s))]; };
  const count = { fluffy: 15, curly: 17, wire: 24 }[coat] || 48, step = (Math.PI * 2) / count;
  let d = `M${at(0)}`;
  for (let i = 1; i <= count; i++) {
    const to = at(i * step), from = at((i - 1) * step);
    if (coat === 'curly') { const r = n(Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.56); d += `A${r} ${r} 0 0 1 ${to}`; }
    else if (coat === 'fluffy' || coat === 'wire') d += `Q${at((i - 0.25) * step, coat === 'fluffy' ? 1.16 : 1.12)} ${to}`;
    else d += `L${to}`;
  }
  return d + 'Z';
}

// near ear at 0,0 (top left of the head); the far one is the same path mirrored
const earPath = {
  point: 'M-12 10 C-15 -8 -12 -24 -6 -32 C3 -26 11 -12 15 2 Z',
  bat: 'M-13 9 C-24 -12 -18 -38 -6 -39 C6 -38 13 -14 13 3 Z',
  flop: 'M8 -5 C-8 -14 -24 -4 -25 14 C-26 30 -18 39 -10 36 C0 32 4 16 10 6 Z',
  long: 'M8 -5 C-10 -13 -25 0 -27 22 C-30 48 -22 62 -11 59 C1 55 2 26 10 7 Z',
  button: 'M-12 8 C-14 -6 -8 -18 0 -20 C10 -18 15 -8 14 2 C6 -2 -4 2 -14 17 C-17 15 -15 11 -12 8 Z',
  rose: 'M6 -4 C-4 -14 -18 -10 -20 0 C-16 8 -6 8 6 6 Z',
  puff: blob(-9, 10, 15, 21, 'curly'),
};
const hangs = new Set(['flop', 'long', 'button', 'puff', 'rose']);

const tails = {
  curl: ['M0 2 C-16 -6 -18 -34 0 -36 C14 -36 14 -18 2 -18', 9], whip: ['M0 2 C-14 0 -28 -12 -32 -34', 5.5], straight: ['M0 2 C-12 0 -26 -12 -32 -24', 9],
  plume: ['M0 4 C-14 2 -28 -12 -28 -34', 15], stub: ['M0 2 L-7 -4', 10], pom: ['M0 2 C-8 -4 -14 -16 -16 -28', 5.5],
};

const hats = {
  cap: h`<path d="M-21 4 C-21 -22 19 -22 20 3 Z" fill="#2f7fd1"/><path d="M6 3 C20 -3 38 0 40 7 C28 8 16 7 6 5 Z" fill="#1f5fa3"/><circle cy="-16" r="2.5" fill="#1f5fa3"/>`,
  beanie: h`<path d="M-22 2 C-22 -28 22 -28 22 2 Z" fill="#c8503c"/><rect x="-25" y="-3" width="50" height="10" rx="5" fill="#f2e3cf"/><circle cy="-23" r="7" fill="#f2e3cf"/>`,
  party: h`<path d="M-16 4 L2 -38 L18 4 Z" fill="#f06ea9"/><path d="M-11 -7 L13 -8 M-6 -20 L8 -21" stroke="#ffe58a" stroke-width="4"/><circle cx="2" cy="-38" r="6" fill="#ffe58a"/>`,
  flowers: h`<path d="M-26 5 Q0 -12 26 5" fill="none" stroke="#3f8f5a" stroke-width="5"/>${[[-22, 2, '#f06ea9'], [-9, -4, '#ffd54a'], [6, -4, '#b58cf0'], [20, 1, '#f06ea9']].map(([x, y, c]) => h`<circle cx="${x}" cy="${y}" r="7" fill="${c}"/><circle cx="${x}" cy="${y}" r="2.5" fill="#fff"/>`)}`,
  bunny: h`<path d="M-14 2 C-26 -40 -8 -48 -4 0 M6 0 C6 -48 26 -42 16 3" fill="#fff"/><path d="M-12 -6 C-18 -32 -9 -34 -7 -6 M8 -6 C9 -34 18 -32 14 -6" fill="#f8b8cf" stroke="none"/><path d="M-24 6 Q0 -8 24 6" fill="none" stroke="#f8b8cf" stroke-width="5"/>`,
  chef: h`<path d="M-17 -6 C-36 -12 -26 -34 -12 -28 C-6 -42 14 -42 16 -28 C32 -32 36 -12 18 -6 Z" fill="#fff"/><rect x="-18" y="-9" width="37" height="14" rx="3" fill="#fff"/>`,
  cowboy: h`<path d="M-42 -2 C-26 12 28 12 44 -3 C34 2 24 1 19 -2 C18 -28 8 -26 1 -21 C-7 -27 -17 -26 -18 -2 C-24 1 -34 2 -42 -2 Z" fill="#9a6232"/><path d="M-18 -3 Q0 5 19 -3" fill="none" stroke="#5a3415" stroke-width="5"/>`,
  grad: h`<path d="M-18 -6 V4 Q0 11 19 4 V-6 Z" fill="#23303f"/><path d="M-34 -10 L1 -24 L36 -10 L1 3 Z" fill="#2f4157"/><path d="M1 -11 L27 -6 V9" fill="none" stroke="#ffd54a" stroke-width="2.5"/><circle cx="27" cy="11" r="3.5" fill="#ffd54a"/>`,
  santa: h`<path d="M-22 2 C-18 -32 14 -40 36 -12 C26 -14 20 -12 22 2 Z" fill="#d23b34"/><rect x="-26" y="-4" width="52" height="11" rx="5.5" fill="#fff"/><circle cx="36" cy="-10" r="7" fill="#fff"/>`,
  wizard: h`<path d="M-19 2 L8 -46 L22 2 Z" fill="#5b46a8"/><ellipse cx="1" cy="4" rx="36" ry="7" fill="#4a3890"/><path d="M0 -12 l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z" fill="#ffd54a" stroke="none"/><circle cx="9" cy="-26" r="2.5" fill="#ffd54a" stroke="none"/>`,
  tophat: h`<path d="M-18 2 L-21 -36 H22 L19 2 Z" fill="#2b2f38"/><path d="M-19 -9 H20 V0 H-18 Z" fill="#c8503c" stroke="none"/><ellipse cx="0" cy="3" rx="33" ry="6" fill="#2b2f38"/>`,
  halo: h`<ellipse cy="-20" rx="25" ry="7" fill="none" stroke="#c99a0c" stroke-width="8"/><ellipse cy="-20" rx="25" ry="7" fill="none" stroke="#ffe58a" stroke-width="4.5"/>`,
  crown: h`<path d="M-24 5 L-28 -24 L-12 -10 L1 -32 L14 -10 L29 -24 L25 5 Z" fill="#ffcf3d"/><circle cx="1" cy="-4" r="4" fill="#d23b34" stroke="none"/><circle cx="-14" cy="-2" r="3" fill="#2f7fd1" stroke="none"/><circle cx="15" cy="-2" r="3" fill="#2f7fd1" stroke="none"/>`,
};
const lens = (d, fill, line) => h`<g fill="${fill}" stroke="${line}" stroke-width="2.8">${d}</g>`;
const faces = {
  specs: lens(h`<circle cx="-5" cy="-3" r="10.5"/><circle cx="18" cy="-4" r="9.5"/><path d="M5.500 -4 H8.500 M-15 -4 L-27 -7"/>`, '#ffffff44', '#3b2a1e'),
  shades: lens(h`<path d="M-17 -10 H7 C7 4 -1 8 -6 8 C-14 7 -17 0 -17 -10Z M8 -10 H29 C29 3 23 7 18 7 C11 6 8 0 8 -10Z M-17 -9 L-27 -10"/>`, '#1d232c', '#1d232c'),
  hearts: lens(h`<path d="M-5 8 C-24 -4 -13 -17 -5 -8 C3 -17 14 -4 -5 8Z M18 7 C2 -4 11 -16 18 -8 C25 -16 35 -4 18 7Z"/>`, '#ff6f9ccc', '#c9285f'),
  patch: h`<path d="M-30 -14 L32 -12" stroke="#222" stroke-width="2.5"/><path d="M-16 -11 H7 C7 5 0 9 -5 9 C-12 8 -16 2 -16 -11Z" fill="#222"/>`,
};
const necks = {
  band: (c) => h`<path d="M-22 -8 Q-4 13 20 3" fill="none" stroke="${dark(c, 0.45)}" stroke-width="11"/><path d="M-22 -8 Q-4 13 20 3" fill="none" stroke="${c}" stroke-width="7"/>`,
  cloth: (c) => h`<path d="M-23 -9 Q-4 10 20 2 L2 33 Z" fill="${c}" stroke="${dark(c, 0.45)}" stroke-width="2.5"/><g fill="#fff"><circle cx="-5" cy="9" r="2"/><circle cx="5" cy="11" r="2"/><circle cx="1" cy="19" r="2"/></g>`,
};
const neckwear = {
  collar: h`${necks.band('#d23b34')}<circle cx="1" cy="11" r="5.5" fill="#ffcf3d" stroke="#8a6508" stroke-width="2"/>`,
  collarblue: h`${necks.band('#2f7fd1')}<circle cx="1" cy="11" r="5.5" fill="#e4e9ef" stroke="#5c6876" stroke-width="2"/>`,
  bandana: necks.cloth('#d23b34'), bandanagreen: necks.cloth('#2f8f5b'),
  bow: h`${necks.band('#2b2f38')}<path d="M2 8 L-14 -1 V18 Z M2 8 L18 -1 V18 Z" fill="#c8503c" stroke="#6d2418" stroke-width="2.5" stroke-linejoin="round"/><circle cx="2" cy="8" r="4" fill="#a53c2b"/>`,
  scarf: h`<path d="M2 6 L-4 40 L10 41 L12 6 Z" fill="#2f8f8a" stroke="#174b48" stroke-width="2.5"/><path d="M-23 -8 Q-4 15 21 4" fill="none" stroke="#174b48" stroke-width="17"/><path d="M-23 -8 Q-4 15 21 4" fill="none" stroke="#37a8a1" stroke-width="12.5"/><path d="M-3 30 L10 31" stroke="#f2e3cf" stroke-width="4"/>`,
  pearls: h`${[[-21, -6], [-15, 0], [-8, 5], [0, 7], [8, 7], [15, 5], [21, 1]].map(([x, y]) => h`<circle cx="${x}" cy="${y}" r="4.5" fill="#fffaf0" stroke="#a89c88" stroke-width="1.5"/>`)}`,
  medal: h`<path d="M-21 -7 L1 20 L20 2" fill="none" stroke="#2f7fd1" stroke-width="6"/><circle cx="1" cy="23" r="10" fill="#ffcf3d" stroke="#8a6508" stroke-width="2.5"/><path d="M1 17 l2 4 4 0 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 0z" fill="#8a6508"/>`,
};

// opts: wear {hat, face, neck, body}, grow 0 (newborn puppy) to 1, mood happy | ok | sad | sleep, label (for screen readers)
export function drawDog(look, { wear = {}, grow = 1, mood = 'happy', label = '' } = {}) {
  const g = 1 - grow, { coat, pattern, c1, c2, c3, extra } = look, id = `dog${++clips}`;
  // a puppy is smaller, with short legs, a stubby body, a short snout and a big head; its pointy ears still flop
  const scale = look.size * (1 - 0.34 * g), leg = look.leg * (1 - 0.35 * g), len = look.len * (1 - 0.22 * g), H = look.h * (1 - 0.06 * g), snout = look.snout * (1 - 0.55 * g);
  const r = 32 * (1 + 0.14 * g), ears = g > 0.6 && look.ears === 'point' ? 'button' : look.ears;
  const ground = 182, left = 92 - len / 2, right = 92 + len / 2, bottom = ground - leg, top = bottom - H, mid = (top + bottom) / 2;
  const hx = right + 7, hy = top - 11 - leg * 0.1, line = dark(c1, 0.55), ink = '#2a2024';
  const long = coat === 'long', edge = long ? 'smooth' : coat;
  const socks = { belly: c2, points: c2, tuxedo: c2, saddle: c3, merle: c3, patches: c1 }[pattern] || c1;
  const muzzle = { belly: c2, points: c2, tuxedo: c2, mask: c2, saddle: c3, merle: c3 }[pattern] || (extra === 'beard' || extra === 'both' ? c3 : light(c1, 0.14));
  const earColor = { mask: c2, patches: c2, saddle: c1, spots: c2 }[pattern] || dark(c1, 0.1);

  const body = blob(92, mid, len / 2, H / 2, edge, 2.7), skull = blob(0, 0, r, r * 0.93, edge, 2.2);
  const w = Math.min(17, Math.max(10, H * 0.31)) * (coat === 'fluffy' || coat === 'curly' ? 1.15 : 1);
  const legAt = (x, cls, far) => { const c = far ? dark(c1, 0.18) : c1, s = far ? dark(socks, 0.18) : socks, L = leg + 8; return h`<g transform="translate(${n(x)} ${n(bottom - 8)})"><g class="leg ${cls}">
    <rect x="${n(-w / 2)}" y="-4" width="${n(w)}" height="${n(L + 4)}" rx="${n(w / 2)}" fill="${c}" stroke="${line}" stroke-width="2.5"/>
    <path d="M${n(-w / 2 + 1.2)} ${n(L * 0.55)} H${n(w / 2 - 1.2)} V${n(L - 5)} H${n(-w / 2 + 1.2)}Z" fill="${s}"/>
    <ellipse cx="2.5" cy="${n(L - 4.5)}" rx="${n(w / 2 + 2.5)}" ry="5.5" fill="${s}" stroke="${line}" stroke-width="2.5"/></g></g>`; };

  const [tailPath, tailWidth] = tails[look.tail], tailColor = pattern === 'saddle' ? c2 : c1, fuzzy = coat !== 'smooth' ? 3 : 0;
  const tail = h`<g transform="translate(${n(left + 7)} ${n(top + H * 0.3)}) scale(${n(1 - 0.3 * g)})"><g class="tail" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${tailPath}" stroke="${line}" stroke-width="${tailWidth + fuzzy + 5}"/><path d="${tailPath}" stroke="${tailColor}" stroke-width="${tailWidth + fuzzy}"/>
    ${look.tail === 'plume' && ['belly', 'tuxedo'].includes(pattern) ? h`<path d="M-28 -28 L-28 -34" stroke="${c2}" stroke-width="${tailWidth + fuzzy - 1}"/>` : ''}
    ${look.tail === 'pom' ? h`<path d="${blob(-16, -33, 11, 11, 'curly')}" fill="${c1}" stroke="${line}" stroke-width="2.5"/>` : ''}</g></g>`;

  const spot = (x, y, a, b = a) => h`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}"/>`;
  const along = (k) => left + len * k, down = (k) => top + H * k;
  const coatMarks = {
    solid: '',
    belly: h`<g fill="${c2}">${spot(96, bottom + 1, len * 0.42, H * 0.34)}${spot(right - 2, mid + 6, 15, H * 0.5)}</g>`,
    saddle: h`<g fill="${c3}">${spot(98, bottom + 2, len * 0.4, H * 0.24)}${spot(right, mid + 8, 13, H * 0.45)}</g><g fill="${c2}">${spot(along(0.4), top + H * 0.14, len * 0.45, H * 0.46)}</g>`,
    points: h`<g fill="${c2}">${spot(right - 1, mid + 9, 10, H * 0.28)}${spot(left + 8, bottom, 12, 7)}</g>`,
    tuxedo: h`<g fill="${c2}">${spot(right - 1, mid + 5, 15, H * 0.55)}${spot(100, bottom + 2, len * 0.34, H * 0.2)}</g>`,
    patches: h`<g fill="${c2}">${spot(along(0.22), down(0.2), 19, 15)}${spot(along(0.64), down(0.1), 15, 12)}</g>`,
    spots: h`<g fill="${c2}">${[[0.1, 0.45, 4], [0.2, 0.18, 5], [0.28, 0.66, 4], [0.38, 0.35, 5.5], [0.48, 0.78, 3.5], [0.54, 0.14, 4], [0.62, 0.52, 5], [0.74, 0.24, 4], [0.8, 0.72, 4.5], [0.16, 0.8, 3]].map(([x, y, a]) => spot(along(x), down(y), a, a * 0.85))}</g>`,
    mask: '',
    brindle: h`<g fill="none" stroke="${c2}" stroke-width="3.5" stroke-linecap="round" opacity=".75">${[0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82].map((k, i) => h`<path d="M${n(along(k))} ${n(top - 2)} q${i % 2 ? 7 : -5} ${n(H * 0.35)} 1 ${n(H * (i % 2 ? 0.85 : 0.65))}"/>`)}</g>`,
    merle: h`<g fill="${c3}">${spot(right, mid + 6, 14, H * 0.5)}</g><g fill="${c2}" opacity=".8">${[[0.12, 0.3, 9, 6], [0.3, 0.12, 10, 5], [0.36, 0.55, 7, 5], [0.55, 0.28, 11, 6], [0.72, 0.1, 7, 5], [0.2, 0.72, 6, 4], [0.64, 0.68, 6, 3.5]].map(([x, y, a, b]) => spot(along(x), down(y), a, b))}</g>`,
  }[pattern];
  const faceMarks = {
    belly: h`<g fill="${c2}">${spot(8, r * 0.72, r * 0.95, r * 0.66)}${spot(-5, -13, 4.5, 3)}${spot(18, -14, 4, 3)}</g>`,
    saddle: h`<g fill="${c3}">${spot(12, r * 0.8, r * 0.7, r * 0.5)}</g>`,
    points: h`<g fill="${c2}">${spot(-5, -14, 4.5, 3)}${spot(18, -15, 4, 3)}${spot(10, r * 0.8, r * 0.7, r * 0.45)}</g>`,
    tuxedo: h`<path d="M4 ${-r - 4} C1 -14 3 0 -8 ${r} H${r} C22 8 10 0 12 ${-r - 4}Z" fill="${c2}"/>${c3 === c1 ? '' : h`<g fill="${c3}">${spot(-6, -14, 4.5, 3)}${spot(20, -14, 4, 3)}${spot(-12, 12, 8, 6)}</g>`}`,
    patches: h`<g fill="${c2}">${spot(-13, -7, 19, 22)}</g>`,
    spots: h`<g fill="${c2}">${spot(-20, 5, 3)}${spot(3, -20, 3.5, 3)}${spot(-16, -16, 3)}${spot(26, -14, 2.5)}</g>`,
    mask: h`<g fill="${c2}" opacity=".85">${spot(14, r * 0.55, r * 0.66, r * 0.5)}</g>`,
    brindle: h`<g fill="none" stroke="${c2}" stroke-width="3" opacity=".7"><path d="M-22 -18 q6 4 4 14 M-8 -32 q3 6 0 12 M6 -32 q2 5 4 10"/></g>`,
    merle: h`<g fill="${c3}">${spot(8, r * 0.85, r * 0.7, r * 0.45)}</g><g fill="${c2}" opacity=".8">${spot(-14, -14, 10, 7)}${spot(20, -22, 8, 5)}</g>`,
  }[pattern] || '';

  const ear = (x, y, far) => h`<g transform="translate(${n(x)} ${n(y)}) scale(${far ? -0.86 : 1} ${far ? 0.9 : 1})"><g class="ear"><path d="${earPath[ears]}" fill="${far ? dark(earColor, 0.14) : earColor}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>
    ${ears === 'point' || ears === 'bat' ? h`<path d="M-7 4 C-11 -8 -9 -20 -5 -24 C1 -18 6 -8 8 1 Z" fill="#e9a9a0" opacity=".75"/>` : ''}
    ${long && (ears === 'long' || ears === 'flop') ? h`<path d="M-20 18 q3 16 7 30 M-12 14 q2 12 2 30" fill="none" stroke="${dark(earColor, 0.25)}" stroke-width="2"/>` : ''}</g></g>`;
  const nearEar = ear(-r * 0.56, -r * 0.6, false), farEar = ear(r * 0.6, -r * 0.62, true);

  const sr = 12.5 + (snout < 5 ? 1.5 : 0), nose = 9 + snout + sr * 0.45, sy = r * 0.36;
  const beard = (extra === 'beard' || extra === 'both') && h`<path d="${blob(nose - 9, sy + 17, 15, 12, 'wire')}" fill="${c3}" stroke="${line}" stroke-width="2.2"/>`;
  const eye = (x, y, k) => mood === 'sleep' ? h`<path d="M${x - 6} ${y} q6 6 12 0" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`
    : h`<g transform="translate(${x} ${y}) scale(${n(k * (1 + 0.18 * g))})"><g class="eye"><circle r="7" fill="${ink}"/><circle r="5.4" fill="${look.eye}"/><circle cx=".6" r="3.7" fill="#15100f"/><circle cx="2.2" cy="-2.4" r="2.1" fill="#fff"/><circle cx="-2" cy="2.3" r="1" fill="#fff" opacity=".8"/></g></g>`;
  const head = h`<g transform="translate(${n(hx)} ${n(hy)})"><g class="head">
    ${farEar}${hangs.has(ears) ? '' : nearEar}
    <path d="M9 ${n(sy)} H${n(9 + snout)}" stroke="${line}" stroke-width="${sr * 2 + 5}" stroke-linecap="round"/>
    <path d="${skull}" fill="${c1}" stroke="${line}" stroke-width="5" paint-order="stroke"/>
    <g clip-path="url(#${id}h)">${faceMarks}</g>
    <path d="M9 ${n(sy)} H${n(9 + snout)}" stroke="${muzzle}" stroke-width="${sr * 2}" stroke-linecap="round"/>
    ${extra === 'wrinkles' ? h`<g fill="none" stroke="${line}" stroke-width="1.8" stroke-linecap="round" opacity=".6"><path d="M0 -18 q7 -5 14 0 M2 -23 q5 -4 10 0 M-10 ${n(sy + 2)} q2 9 9 12"/></g>` : ''}
    ${beard}
    <g fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round">${mood === 'happy' ? h`<path d="M${n(nose - 16)} ${n(sy + 6)} q3 15 12 2" fill="#e8677a"/>` : ''}
      <path d="${mood === 'sad' ? `M${n(nose - 15)} ${n(sy + 9)} q7 -6 14 -1` : `M${n(nose)} ${n(sy - 2)} v5 q-7 9 -17 2`}"/></g>
    <ellipse cx="${n(nose)}" cy="${n(sy - 5)}" rx="6.5" ry="5" fill="${ink}"/><ellipse cx="${n(nose + 1.5)}" cy="${n(sy - 7)}" rx="2.2" ry="1.3" fill="#fff" opacity=".65"/>
    ${eye(-5, -3, 1)}${eye(18, -4, 0.9)}
    ${mood === 'sad' ? h`<path d="M-13 -11 L-1 -16 M14 -16 L25 -12" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>` : ''}
    <ellipse cx="-14" cy="9" rx="5.5" ry="3.5" fill="#f08a8a" opacity=".4"/>
    ${hangs.has(ears) ? nearEar : ''}
    ${extra === 'topknot' || extra === 'both' ? h`<path d="${blob(2, -r * 0.95, 17, 11, long ? 'fluffy' : 'curly')}" fill="${c1}" stroke="${line}" stroke-width="2.2"/>` : ''}
    ${faces[wear.face]}
    ${wear.face === 'stache' ? h`<path transform="translate(${n(nose - 3)} ${n(sy + 3)})" d="M0 0 C-6 -6 -14 -2 -22 -5 C-20 6 -8 9 0 3 C6 9 13 6 15 -3 C9 0 5 -5 0 0Z" fill="#3a241a"/>` : ''}
    ${hats[wear.hat] ? h`<g transform="translate(1 ${n(-r * 0.86)}) scale(${n(r / 32)})" stroke="#2a202488" stroke-width="2" stroke-linejoin="round">${hats[wear.hat]}</g>` : ''}
  </g></g>`;

  const shirt = { sweater: ['#c8503c', '#f2e3cf'], staff: ['#112a46', '#112a46'], raincoat: ['#ffd02e', '#ffd02e'] }[wear.body];
  const a = along(0.2), b = along(0.84);
  const outfit = shirt && h`<g clip-path="url(#${id}b)"><rect x="${n(a)}" y="${n(top - 9)}" width="${n(b - a)}" height="${n(H + 18)}" fill="${shirt[0]}"/>
      ${wear.body === 'sweater' ? [0.1, 0.34, 0.58, 0.82].map((k) => h`<rect x="${n(a + (b - a) * k)}" y="${n(top - 9)}" width="6" height="${n(H + 18)}" fill="${shirt[1]}"/>`) : ''}
      <path d="M${n(a)} ${n(top - 9)} V${n(bottom + 9)} M${n(b)} ${n(top - 9)} V${n(bottom + 9)}" stroke="#2a202477" stroke-width="3"/></g>
      ${wear.body === 'staff' ? h`<text x="${n(a + (b - a) * 0.4)}" y="${n(mid + 4)}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">STAFF</text>` : ''}
      ${wear.body === 'raincoat' ? [0.3, 0.55, 0.8].map((k) => h`<circle cx="${n(a + (b - a) * k)}" cy="${n(mid)}" r="2.5" fill="#8a6508"/>`) : ''}`
    || wear.body === 'cape' && h`<path class="cape" d="M${n(right - 6)} ${n(top + 4)} C${n(along(0.5))} ${n(top - 14)} ${n(left)} ${n(top - 4)} ${n(left - 24)} ${n(bottom + 2)} C${n(left)} ${n(bottom - 8)} ${n(along(0.3))} ${n(bottom + 4)} ${n(along(0.5))} ${n(mid + 6)} Z" fill="#d23b34" stroke="#7d1d18" stroke-width="2.5" stroke-linejoin="round"/>`
    || wear.body === 'tutu' && h`<path d="${blob(along(0.34), mid, 15, H / 2 + 13, 'curly')}" fill="#f9a8cb" stroke="#c9588b" stroke-width="2.5" opacity=".95"/><path d="M${n(along(0.34))} ${n(top - 6)} V${n(bottom + 6)}" stroke="#c9588b" stroke-width="2"/>`
    || wear.body === 'wings' && h`<g class="wing" fill="#fff" stroke="#9fb0c4" stroke-width="2.5" stroke-linejoin="round"><path d="M${n(along(0.66))} ${n(top + 12)} c-8 -34 -34 -48 -52 -42 c2 8 6 11 10 13 c-6 0 -8 2 -10 4 c5 8 10 9 16 10 c-4 2 -6 4 -6 6 c12 8 30 12 42 9Z"/></g>`;

  // the drop is how far the body sinks when the legs fold for sleep
  return h`<svg class="dog ${mood}" viewBox="-16 -40 260 232" ${label ? h`role="img" aria-label="${label}"` : h`aria-hidden="true"`} style="--drop:${n((leg + 8) * 0.72)}px">
    <defs><clipPath id="${id}b"><path d="${body}"/></clipPath><clipPath id="${id}h"><path d="${skull}"/></clipPath></defs>
    <g transform="translate(${n(104 * (1 - scale))} ${n(ground * (1 - scale))}) scale(${n(scale * 100) / 100})">
      <ellipse class="shadow" cx="98" cy="184" rx="${n(len * 0.72)}" ry="6" fill="#000" opacity=".16"/>
      <g class="bod">${legAt(left + w * 1.5, 'b', true)}${legAt(right - w * 0.6, 'a front', true)}${tail}${legAt(left + w * 0.75, 'a', false)}${legAt(right - w * 1.45, 'b front', false)}
        <path d="M${n(right - H * 0.5)} ${n(mid - 2)} L${n(hx - 3)} ${n(hy + 6)}" stroke="${line}" stroke-width="${n(H * 0.62 + 5)}" stroke-linecap="round"/>
        <path d="${body}" fill="${c1}" stroke="${line}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>
        <g clip-path="url(#${id}b)">${coatMarks}</g>
        <path d="M${n(right - H * 0.5)} ${n(mid - 2)} L${n(hx - 3)} ${n(hy + 6)}" stroke="${c1}" stroke-width="${n(H * 0.62)}" stroke-linecap="round"/>
        ${long ? h`<path d="M${n(left + 3)} ${n(mid + 4)} L${n(left + 1)} ${n(ground - leg * 0.4)} ${Array.from({ length: 7 }, (_, i) => `q${n(len / 28)} 7 ${n((len - 2) / 7)} ${i % 2 ? 2 : -2}`).join(' ')} L${n(right - 3)} ${n(mid + 4)} Z" fill="${pattern === 'belly' || pattern === 'tuxedo' ? c2 : c1}" stroke="${line}" stroke-width="2.3" stroke-linejoin="round"/><path d="M${n(left + 5)} ${n(mid - 2)} H${n(right - 5)} V${n(mid + 9)} H${n(left + 5)}Z" fill="${pattern === 'belly' || pattern === 'tuxedo' ? c2 : c1}"/>` : ''}
        ${outfit}
        <g transform="translate(${n(hx - 7)} ${n(hy + r * 0.86)})">${neckwear[wear.neck]}</g>
        ${head}</g></g></svg>`;
}
