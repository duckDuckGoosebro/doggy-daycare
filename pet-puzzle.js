// Puppy Pile: fit every sleepy puppy onto the blanket. Levels are made from their number, so everyone gets the same ones.
import { h } from './html.js';
import { Stage, toCanvas, scale2x } from './pixel.js';
import { play } from './sound.js';

export const LEVELS = 300;
// [from level, width, height, cushions (squares to leave empty)]
const STAGES = [[1, 4, 4, 0], [16, 5, 4, 0], [36, 5, 5, 0], [61, 6, 5, 0], [91, 6, 6, 0], [131, 6, 6, 2], [171, 7, 6, 2], [221, 7, 7, 3], [261, 8, 7, 4]];

function random(seed) { // mulberry32
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeLevel(level) {
  const [, w, h_, cushions] = STAGES.findLast((s) => level >= s[0]), rand = random(level * 7919);
  const next = (i) => [i % w > 0 && i - 1, i % w < w - 1 && i + 1, i >= w && i - w, i < w * (h_ - 1) && i + w].filter((n) => n !== false);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  for (;;) {
    const holes = new Set();
    while (holes.size < cushions) holes.add(Math.floor(rand() * w * h_));
    const owner = Array(w * h_).fill(-1), pieces = [], free = (i) => owner[i] < 0 && !holes.has(i);
    for (;;) {
      // start in the tightest corner, so few squares get stranded
      const open = owner.map((_, i) => i).filter(free).sort((a, b) => next(a).filter(free).length - next(b).filter(free).length);
      if (!open.length) break;
      const cells = [open[0]], size = 3 + Math.floor(rand() * 3);
      owner[open[0]] = pieces.length;
      while (cells.length < size) {
        const around = cells.flatMap(next).filter(free);
        if (!around.length) break;
        const c = pick(around);
        owner[c] = pieces.length; cells.push(c);
      }
      pieces.push(cells);
    }
    // stranded scraps join a neighbor
    for (const cells of pieces) {
      if (cells.length >= 3) continue;
      const host = pieces[owner[cells.flatMap(next).find((n) => owner[n] >= 0 && owner[n] !== owner[cells[0]] && pieces[owner[n]].length + cells.length <= 6)]];
      if (!host) continue;
      for (const c of cells) { owner[c] = pieces.indexOf(host); host.push(c); }
      cells.length = 0;
    }
    const kept = pieces.filter((c) => c.length);
    if (kept.some((c) => c.length < 3)) continue;
    const out = kept.map((cells) => {
      const xs = cells.map((c) => c % w), ys = cells.map((c) => Math.floor(c / w)), x = Math.min(...xs), y = Math.min(...ys);
      // cells are [dx, dy] from the piece's corner, top-left first; at: where it sits in the answer
      return { at: [x, y], cells: cells.map((c) => [(c % w) - x, Math.floor(c / w) - y]).sort((a, b) => a[1] - b[1] || a[0] - b[0]) };
    });
    return { w, h: h_, holes: [...holes], pieces: out.map((p) => [rand(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p) };
  }
}

const COLORS = ['#f2a65a', '#c98b5c', '#f6d58e', '#b9c0cc', '#e9b7a0', '#a8836a', '#f3efe6', '#d9774f', '#8f9bb3', '#e8c39e', '#9c7b92', '#cfa15e'];
const pictures = new Map(), C = 26; // pixels per square

// a stretched-out puppy covering its squares
export function pieceArt(cells, color, asleep) {
  const key = JSON.stringify([cells, color, asleep]);
  if (!pictures.has(key)) {
    const has = new Set(cells.map(String)), at = (x, y) => has.has(`${x},${y}`), mid = ([x, y]) => [x * C + C / 2 - 0.5, y * C + C / 2 - 0.5];
    const s = new Stage((Math.max(...cells.map((c) => c[0])) + 1) * C, (Math.max(...cells.map((c) => c[1])) + 1) * C);
    const ends = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(c[0] + dx, c[1] + dy)).length;
    const head = [...cells].sort((a, b) => ends(a) - ends(b))[0], tail = [...cells].reverse().find((c) => c !== head && ends(c) === 1) || cells.at(-1), [hx, hy] = mid(head), [tx, ty] = mid(tail);
    s.blob(cells.flatMap(([x, y]) => [[x, y], at(x + 1, y) && [x + 1, y], at(x, y + 1) && [x, y + 1]].filter(Boolean).map((to) => [...mid([x, y]), 0, 11.5, ...mid(to), 0, 11.5, color])), { soft: 2, paint: (x, y) => ((x * 7 + y * 3) % 61 === 0 ? '#f8f4ec' : undefined) });
    s.blob([[tx - 3, ty + 4, 12, 3, tx + 5, ty + 1, 12, 2, color]]);
    s.blob([[hx, hy, 14, 9.5, hx, hy, 14, 9.5, color]]);
    for (const d of [-1, 1]) s.blob([[hx + d * 8, hy - 5, 20, 3, hx + d * 9.5, hy + 3, 20, 3.4, '#8a5230']]);
    s.blob([[hx, hy + 4, 20, 4.2, hx, hy + 4, 20, 4.2, '#fff3e0']]);
    const dot = (x, y, c) => { const i = Math.round(y) * s.w + Math.round(x); s.flat[i] = c; };
    for (const d of [-1, 1]) if (asleep) for (const [u, v] of [[-1, 0], [0, 1], [1, 0]]) dot(hx + d * 4 + u, hy - 2 + v, '#2a1e22'); else for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, -1], [1, -1]]) dot(hx + d * 4 + u - (d > 0 ? 0 : 1), hy - 2 + v, u && v < 0 ? '#ffffff' : '#2a1e22');
    for (const [u, v] of [[-1, 2], [0, 2], [1, 2], [0, 3], [-1, 5], [0, 5], [1, 5]]) dot(hx + u, hy + v, '#2a1e22');
    pictures.set(key, toCanvas(scale2x(new Uint32Array(s.pixels().data.buffer), s.w, s.h)).toDataURL());
  }
  return h`<img src="${pictures.get(key)}" alt="" draggable="false">`;
}

// ui: { arena, say, pads, cleared (highest level solved), solved(level) -> points won }
export function playPuzzle({ arena, say, pads, cleared, solved }) {
  let level = Math.min(LEVELS, cleared + 1), puzzle, placed, history, picked, done;

  const size = (p) => [Math.max(...p.cells.map((c) => c[0])) + 1, Math.max(...p.cells.map((c) => c[1])) + 1];
  const taken = (skip) => new Set(placed.flatMap((pos, i) => pos && i !== skip ? puzzle.pieces[i].cells.map(([x, y]) => `${pos[0] + x},${pos[1] + y}`) : []));
  const fits = (i, x, y) => {
    const used = taken(i);
    return puzzle.pieces[i].cells.every(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < puzzle.w && y + dy < puzzle.h && !puzzle.holes.includes((y + dy) * puzzle.w + x + dx) && !used.has(`${x + dx},${y + dy}`));
  };

  function load(n) {
    level = n; puzzle = makeLevel(n); placed = puzzle.pieces.map(() => null); history = []; picked = null; done = false;
    draw();
  }

  function draw() {
    const { w, h: rows, holes, pieces } = puzzle;
    const label = (p, where) => `Puppy ${p + 1}, ${pieces[p].cells.length} squares, ${where}`;
    const unit = pieces.length > 9 ? 18 : pieces.length > 6 ? 22 : 30; // smaller puppies when there are many, so it all fits
    arena.innerHTML = h`<div class="pz">
      <div class="row between"><button class="small" data-pz="prev" ${level > 1 ? '' : 'disabled'} aria-label="Previous level">‹</button><b>Level ${level} of ${LEVELS}</b><button class="small" data-pz="next" ${level <= Math.min(cleared, LEVELS - 1) ? '' : 'disabled'} aria-label="Next level">›</button></div>
      <div class="pz-board" style="aspect-ratio:${w}/${rows};grid-template-columns:repeat(${w},1fr);--w:min(${w * 72}px, ${(36 * w / rows).toFixed(1)}dvh)">
        ${Array.from({ length: w * rows }, (_, i) => holes.includes(i) ? h`<span class="cushion" role="img" aria-label="Cushion"></span>` : h`<button class="cell" data-cell="${i}" aria-label="Row ${Math.floor(i / w) + 1}, column ${(i % w) + 1}"></button>`)}
        ${pieces.map((p, i) => placed[i] && h`<button class="placed" data-piece="${i}" aria-label="${label(i, 'on the blanket. Take it back')}" style="left:${(placed[i][0] / w) * 100}%;top:${(placed[i][1] / rows) * 100}%;width:${(size(p)[0] / w) * 100}%;height:${(size(p)[1] / rows) * 100}%">${pieceArt(p.cells, COLORS[i % COLORS.length], true)}</button>`)}
      </div>
      <div class="pz-tray">${pieces.map((p, i) => !placed[i] && h`<button class="loose ${picked === i ? 'picked' : ''}" data-piece="${i}" aria-pressed="${picked === i}" aria-label="${label(i, 'waiting')}" style="width:${size(p)[0] * unit}px;height:${size(p)[1] * unit}px">${pieceArt(p.cells, COLORS[i % COLORS.length], false)}</button>`)}</div>
    </div>`;
    pads.innerHTML = h`<button data-pz="undo" ${history.length && !done ? '' : 'disabled'}>↶ Undo</button><button data-pz="restart">⟳ Restart</button><button data-pz="hint" ${done ? 'disabled' : ''}>Hint</button>${done && level < LEVELS ? h`<button class="primary" data-pz="next">Next level ›</button>` : ''}`;
    if (!done) say(picked === null ? 'Fill every square with puppies.' : 'Now tap the square for its top-left end.');
  }

  function move(i, pos) {
    history.push([...placed]);
    placed[i] = pos; picked = null; play(pos ? 'pop' : 'tap');
    check();
  }

  function check() {
    done = placed.every(Boolean); // pieces cover the blanket exactly, so all placed means solved
    draw();
    if (!done) return;
    const won = solved(level);
    cleared = Math.max(cleared, level);
    draw();
    say(`All tucked in! ${won ? `+${won} points` : ''}`);
    play('win'); arena.querySelector('.pz-board').classList.add('won');
    pads.querySelector('.primary')?.focus({ preventScroll: true });
  }

  function hint() {
    const i = puzzle.pieces.findIndex((p, k) => String(placed[k]) !== String(p.at));
    if (i < 0) return;
    history.push([...placed]);
    const target = new Set(puzzle.pieces[i].cells.map(([x, y]) => `${puzzle.pieces[i].at[0] + x},${puzzle.pieces[i].at[1] + y}`));
    puzzle.pieces.forEach((p, k) => { if (placed[k] && p.cells.some(([x, y]) => target.has(`${placed[k][0] + x},${placed[k][1] + y}`))) placed[k] = null; });
    placed[i] = [...puzzle.pieces[i].at]; picked = null;
    check();
  }

  let dragged = false;
  arena.onpointerdown = (e) => {
    const b = e.target.closest('[data-piece]');
    if (!b || done) return;
    const i = Number(b.dataset.piece), board = arena.querySelector('.pz-board'), box = board.getBoundingClientRect(), cell = box.width / puzzle.w, [pw, ph] = size(puzzle.pieces[i]);
    const from = [e.clientX, e.clientY], lift = e.pointerType === 'touch' ? 50 : 0; // above the finger, so it can be seen
    const was = b.getBoundingClientRect(), grab = [((e.clientX - was.left) / was.width) * pw * cell, ((e.clientY - was.top) / was.height) * ph * cell];
    let ghost = null;
    const where = (ev) => [ev.clientX - grab[0], ev.clientY - grab[1] - lift];
    const onMove = (ev) => {
      if (!ghost && Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 6) return;
      if (!ghost) {
        ghost = Object.assign(document.createElement('div'), { className: 'ghost' });
        ghost.innerHTML = b.innerHTML;
        ghost.style.width = `${pw * cell}px`; ghost.style.height = `${ph * cell}px`;
        document.body.append(ghost);
        b.style.opacity = '0.25';
      }
      const [x, y] = where(ev);
      ghost.style.transform = `translate(${x}px, ${y}px)`;
    };
    const stop = (ev) => {
      removeEventListener('pointermove', onMove); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop);
      if (!ghost) return;
      ghost.remove();
      dragged = true; setTimeout(() => (dragged = false));
      if (!arena.isConnected) return;
      const [x, y] = where(ev), gx = Math.round((x - box.left) / cell), gy = Math.round((y - box.top) / cell);
      if (ev.type === 'pointerup' && fits(i, gx, gy)) return move(i, [gx, gy]);
      if (placed[i]) return move(i, null); // dropped off the blanket: back to the tray
      draw();
    };
    addEventListener('pointermove', onMove); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  };

  const press = (e) => {
    if (dragged) return;
    const act = e.target.closest('[data-pz]')?.dataset.pz;
    if (act === 'prev') return load(level - 1);
    if (act === 'next') return load(level + 1);
    if (act === 'restart') return load(level);
    if (act === 'undo') { placed = history.pop() || placed; picked = null; return draw(); }
    if (act === 'hint') return hint();
    if (done) return;
    const piece = e.target.closest('[data-piece]');
    if (piece) {
      const i = Number(piece.dataset.piece);
      if (placed[i]) return move(i, null);
      picked = picked === i ? null : i;
      draw();
      return arena.querySelector(`.pz-tray [data-piece="${i}"]`)?.focus({ preventScroll: true });
    }
    const cell = e.target.closest('[data-cell]');
    if (!cell || picked === null) return;
    const c = Number(cell.dataset.cell), [dx, dy] = puzzle.pieces[picked].cells[0], x = (c % puzzle.w) - dx, y = Math.floor(c / puzzle.w) - dy;
    if (fits(picked, x, y)) return move(picked, [x, y]);
    play('no'); say('It does not fit there.');
  };
  arena.onclick = pads.onclick = press;
  load(level);
}
