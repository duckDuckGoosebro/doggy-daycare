// Drawings for the mini games, so they look the same on every phone (emoji don't).
import { h } from './html.js';

const ink = '#3a2a2a';
const art = (body, box = '0 0 48 48') => h`<svg class="sprite" viewBox="${box}" aria-hidden="true" stroke="${ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const bone = h`<path d="M13 19c-4-8-14-2-7 5-7 7 3 13 7 5h22c4 8 14 2 7-5 7-7-3-13-7-5z" fill="#fff6e0"/><path d="M14 22h18" stroke="#e3d2ad" fill="none"/>`;
const leaf = (x, y, r, fill) => h`<ellipse cx="${x}" cy="${y}" rx="9" ry="5" fill="${fill}" transform="rotate(${r} ${x} ${y})"/>`;

const SPRITES = {
  bone: () => art(bone),
  meat: () => art(h`<path d="M8 27c-3-12 9-20 21-18s15 13 9 22-27 10-30-4z" fill="#d6455c"/><path d="M15 25c0-7 8-10 14-8s7 9 3 13-17 4-17-5z" fill="#f28a9a" stroke="none"/><circle cx="24" cy="24" r="5" fill="#fff6e0"/>`),
  carrot: () => art(h`<path d="M30 12c8 3 9 10 4 13L9 42c-3 2-5 0-4-3L22 13c2-4 5-3 8-1z" fill="#f58a1f"/><path d="M31 14c0-8 5-11 8-11-1 4 1 5 6 4-2 6-7 8-12 9z" fill="#4fae52"/><path d="M19 22l5 4M14 31l4 3" fill="none"/>`),
  drumstick: () => art(h`<path d="M29 5c11 0 17 11 12 19s-15 9-20 7l-7 7c1 6-7 9-9 3-6-1-4-9 3-9l7-7c-3-9 2-20 14-20z" fill="#c9773a"/><path d="M27 11c5-2 10 1 11 5" stroke="#f0b073" fill="none"/>`),
  chocolate: () => art(h`<rect x="9" y="7" width="30" height="34" rx="4" fill="#6b3f26"/><path d="M19 7v20M29 7v20M9 17h30" stroke="#8d5a3b" fill="none"/><path d="M7 27h34v13c0 2-1 3-3 3H10c-2 0-3-1-3-3z" fill="#c8334a"/>`),
  grapes: () => art(h`${[[15, 17], [25, 16], [34, 18], [20, 26], [30, 26], [25, 35]].map(([x, y]) => h`<circle cx="${x}" cy="${y}" r="7" fill="#8b52c4"/>`)}<path d="M25 11c0-5 3-7 7-7" fill="none"/>${leaf(18, 9, 20, '#4fae52')}`),
  onion: () => art(h`<path d="M24 10c12 7 18 14 15 23s-27 11-31 0 4-16 16-23z" fill="#d9a05b"/><path d="M24 11c-7 9-9 19-4 29M24 11c7 9 9 19 4 29" stroke="#f3cd97" fill="none"/><path d="M24 10V3M24 10l5-5" fill="none"/>`),
  star: () => art(h`<path d="M24 4l6 13 14 2-10 10 3 14-13-7-13 7 3-14L4 19l14-2z" fill="#ffd54a"/>`),
  cone: () => art(h`<path d="M20 6h8l10 32H10z" fill="#ff7a2f"/><path d="M16 19h16l3 9H13z" fill="#fff"/><rect x="5" y="37" width="38" height="7" rx="3" fill="#ff7a2f"/>`),
  rock: () => art(h`<path d="M4 44l5-17 12-10 14 4 9 13 1 10z" fill="#98a0ab"/><path d="M13 29l9-7 8 3" stroke="#c9cfd7" fill="none"/>`),
  log: () => art(h`<path d="M9 22h30c8 0 8 21 0 21H9z" fill="#9a6a3f"/><ellipse cx="10" cy="32.500" rx="7" ry="10.500" fill="#e2bd8b"/><ellipse cx="10" cy="32.500" rx="3" ry="5" fill="none"/><path d="M22 29h12M20 37h16" stroke="#6f4a2a" fill="none"/>`),
  cactus: () => art(h`<path d="M19 45V11c0-8 11-8 11 0v14h4v-7c0-6 8-6 8 0v9c0 5-4 7-12 7v11zM19 31c-9 0-13-2-13-8v-6c0-6 8-6 8 0v5h5" fill="#3fa35a"/><path d="M24 12v28" stroke="#7bd08d" fill="none"/>`),
  tree: () => art(h`<path d="M21 46V30h7v16z" fill="#8a5a36"/><circle cx="15" cy="22" r="11" fill="#4f9f4a"/><circle cx="33" cy="22" r="11" fill="#4f9f4a"/><circle cx="24" cy="13" r="12" fill="#62b356"/><path d="M19 10c2-3 6-4 9-2" stroke="#a6dd8f" fill="none"/>`),
  pine: () => art(h`<path d="M21 46v-8h6v8z" fill="#8a5a36"/><path d="M24 3l13 17h-7l11 17H7l11-17h-7z" fill="#3c8a62"/>`),
  house: () => art(h`<path d="M8 22h32v23H8z" fill="#f6dfb8"/><path d="M3 24L24 5l21 19z" fill="#c8503c"/><path d="M20 45V31h9v14z" fill="#8a5a36"/><path d="M11 28h6v7h-6zM33 28h5v7h-5z" fill="#9fd3f5"/>`),
  squirrel: () => art(h`<path d="M30 40c16 2 18-26 4-31-9-2-12 9-5 12 5 2 3 9-3 9z" fill="#b8662e"/><ellipse cx="21" cy="32" rx="9" ry="11" fill="#cf7d3c"/><circle cx="16" cy="18" r="8" fill="#cf7d3c"/><path d="M15 11l1-7 5 8z" fill="#cf7d3c"/><circle cx="13" cy="17" r="1.500" fill="${ink}"/><ellipse cx="18" cy="34" rx="4" ry="6" fill="#f3d5ae" stroke="none"/><circle cx="12" cy="29" r="4" fill="#a8773f"/>`),
  cat: () => art(h`<path d="M36 44c10-2 10-18 2-20" fill="none" stroke-width="6"/><ellipse cx="24" cy="34" rx="13" ry="11" fill="#7c828c"/><path d="M10 20L9 5l9 7h8l9-7-1 15c0 13-24 13-24 0z" fill="#9aa0aa"/><circle cx="17" cy="20" r="2" fill="#5fc46a"/><circle cx="27" cy="20" r="2" fill="#5fc46a"/><path d="M20 25h4l-2 2zM15 26l-9-1M29 26l9-1" fill="none"/>`),
  duck: () => art(h`<path d="M6 30c0 14 26 16 34 4 4-6 4-12 2-14-4 6-10 6-14 6 6-6 5-20-6-20s-13 12-6 19c-5 0-10 1-10 5z" fill="#ffd54a"/><path d="M13 13l-10 2 9 5z" fill="#f58a1f"/><circle cx="19" cy="12" r="2" fill="${ink}"/><path d="M19 33c4 4 12 3 15-2" fill="none"/>`),
  flowers: () => art(h`${[[12, 22, '#f06ea9'], [25, 12, '#ffd54a'], [37, 24, '#b58cf0']].map(([x, y, c]) => h`<path d="M${x} ${y}L24 45" stroke="#3f8f5a" fill="none"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/><circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`)}${leaf(17, 39, 30, '#4fae52')}${leaf(31, 39, -30, '#4fae52')}`),
  puddle: () => art(h`<ellipse cx="24" cy="38" rx="21" ry="7" fill="#6cc4ee"/><path d="M12 38h10M27 40h8" stroke="#fff" fill="none"/><path d="M14 26l-3-6M24 24v-8M34 26l3-6" stroke="#3fa9d8" fill="none"/>`),
  hole: () => art(h`<path d="M2 44c6-18 16-18 20-6" fill="#b98352"/><ellipse cx="31" cy="39" rx="14" ry="6" fill="#4a2f1e"/><circle cx="10" cy="25" r="2.500" fill="#b98352"/><circle cx="19" cy="19" r="2" fill="#b98352"/>`),
  mailbox: () => art(h`<path d="M22 46V26h5v20z" fill="#8a5a36"/><path d="M8 28V16c0-12 20-12 20 0v12zM18 7h14c10 2 10 12 8 21H28" fill="#2f7fd1"/><path d="M34 16V5h8v5h-8" fill="#e0463e"/><path d="M13 18h10" stroke="#fff" fill="none"/>`),
  leaves: () => art(h`${[[14, 38, -20, '#e07a2f'], [27, 40, 15, '#c8503c'], [36, 35, -35, '#e8b33a'], [21, 31, 30, '#d9622b'], [31, 27, -5, '#e8b33a'], [13, 25, 50, '#c8503c'], [38, 18, 20, '#e07a2f']].map(([x, y, r, c]) => leaf(x, y, r, c))}`),
  kid: () => art(h`<path d="M13 46l4-19h14l4 19z" fill="#f06ea9"/><circle cx="24" cy="16" r="11" fill="#f3c7a0"/><path d="M13 17c-2-18 24-18 22 0-6-2-9-6-10-8-2 4-7 7-12 8z" fill="#7a4b2a"/><circle cx="20" cy="18" r="1.500" fill="${ink}"/><circle cx="28" cy="18" r="1.500" fill="${ink}"/><path d="M21 22q3 3 6 0M17 31l-9 7" fill="none"/>`),
  truck: () => art(h`<path d="M3 16h29v22H3zM32 22h8l5 9v7H32z" fill="#e0463e"/><path d="M35 25h5l3 6h-8z" fill="#9fd3f5"/><path d="M5 12h26M9 12v4M17 12v4M25 12v4" fill="none"/><circle cx="12" cy="39" r="5" fill="#333"/><circle cx="36" cy="39" r="5" fill="#333"/><path d="M8 24h18" stroke="#fff" fill="none"/>`),
  paw: () => art(h`<ellipse cx="24" cy="33" rx="12" ry="10" fill="currentColor"/>${[[8, 22], [17, 11], [31, 11], [40, 22]].map(([x, y]) => h`<ellipse cx="${x}" cy="${y}" rx="5.500" ry="7" fill="currentColor"/>`)}`),
  disc: () => art(h`<ellipse cx="24" cy="26" rx="22" ry="9" fill="#e0463e"/><ellipse cx="24" cy="23" rx="13" ry="4.500" fill="#ff8a80"/>`),
  flag: () => art(h`<path d="M12 45V5" fill="none" stroke-width="3"/><path d="M13 6l28 9-28 11z" fill="#ffd54a"/><ellipse cx="13" cy="45" rx="9" ry="2.500" fill="#0003" stroke="none"/>`),
  bee: () => art(h`<ellipse cx="17" cy="15" rx="7" ry="10" fill="#dff3ff" transform="rotate(-25 17 15)"/><ellipse cx="30" cy="15" rx="7" ry="10" fill="#dff3ff" transform="rotate(25 30 15)"/><ellipse cx="25" cy="29" rx="16" ry="11" fill="#ffd54a"/><path d="M22 18v22M31 19v20" stroke-width="4" fill="none"/><path d="M41 29l6 1-6 4z" fill="${ink}"/><circle cx="14" cy="27" r="2" fill="${ink}"/>`),
  mound: () => art(h`<path d="M4 42c4-26 36-26 40 0z" fill="#b98352"/><path d="M14 32l3-3M27 25l4 2M31 35l4-2" stroke="#8a5a36" fill="none"/>`),
  cloud: () => h`<svg class="sprite" viewBox="0 0 80 40" aria-hidden="true"><path d="M14 36C0 36 0 18 15 18 16 4 38 0 44 13c10-8 24-1 22 9 16-1 17 14 3 14z" fill="#fff"/></svg>`,
};

export const sprite = (name) => SPRITES[name]();

// sky, sun, drifting clouds and hills behind a game
export const scenery = () => h`<div class="sky" aria-hidden="true"><i class="sun"></i>${[[8, 60, 0], [22, 44, -17], [4, 36, -31]].map(([top, w, delay]) => h`<span class="cloud" style="top:${top}%;width:${w * 1.4}px;animation-delay:${delay}s">${sprite('cloud')}</span>`)}<i class="hills far"></i><i class="hills near"></i></div>`;
