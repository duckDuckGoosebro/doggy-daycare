// The mini games. Every loop stops by itself once its arena has left the page.
import { h } from './html.js';
import { today } from './logic.js';
import { BREEDS, GAMES } from './pet.js';
import { drawDog } from './dog-art.js';

const any = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const STEP_KEYS = { ArrowLeft: -1, ArrowRight: 1 };

const howTo = {
  walk: 'Your dog stops at every spot. Explore it or keep walking. Curious dogs find more.',
  catch: 'Drag, or use the arrow keys, to catch treats. Chocolate, grapes and onions are bad for dogs: three of those and it is over.',
  run: 'Tap, or press space, to jump. Grab bones in the air.',
  memory: 'Turn over two cards at a time and find the matching breeds.',
  school: 'Your dog shows a row of tricks. Repeat them in the same order. It gets longer every round.',
};

// t: { pet, draw, go, now, asleep, back }
export function playGame(root, id, t) {
  const { pet } = t;
  root.innerHTML = h`<div class="hud" id="hud" aria-live="polite"></div><div class="arena g-${id}" id="arena" tabindex="0" aria-label="${GAMES[id].name}"></div><div class="pads" id="pads"></div>`;
  const arena = root.querySelector('#arena'), hud = root.querySelector('#hud'), pads = root.querySelector('#pads');
  const alive = () => arena.isConnected;
  const say = (text) => { hud.textContent = text; };
  const panel = (title, text, button) => {
    const p = Object.assign(document.createElement('div'), { className: 'panel' });
    p.innerHTML = h`<h2>${title}</h2><p>${text}</p>${button ? h`<button class="primary">${button}</button>` : ''} <a class="btn" href="${t.back}">Back to ${pet.name}</a>`;
    arena.append(p);
    const b = p.querySelector('button');
    b?.focus({ preventScroll: true });
    b?.addEventListener('click', start);
  };
  const start = () => { arena.innerHTML = ''; pads.innerHTML = ''; say(''); arena.focus({ preventScroll: true }); play[id](); };
  function end(score, text) {
    if (!alive()) return;
    pads.innerHTML = '';
    const best = t.best ?? pet.best[id] ?? 0, won = t.go('finish', id, score, today(), t.now());
    t.best = Math.max(best, score);
    say(`Score ${score}`);
    panel(score > best ? 'New best!' : 'Nice one!', `${text} Score ${score}, best ${t.best}. ${won ? `You won ${won} points.` : 'No points this time.'}`, 'Play again');
  }
  const frames = (step) => { // step(seconds) returns false to stop
    let last = performance.now();
    const tick = (at) => { const dt = Math.min(0.05, (at - last) / 1000); last = at; if (alive() && step(dt) !== false) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const actor = (cls = '') => { const e = Object.assign(document.createElement('div'), { className: `actor ${cls}` }); e.innerHTML = t.draw(pet, { mood: 'happy' }); arena.append(e); return e; };
  const icon = (text, cls = 'bit') => { const e = Object.assign(document.createElement('span'), { className: cls, textContent: text }); arena.append(e); return e; };

  const play = {
    catch() {
      const W = arena.clientWidth, H = arena.clientHeight, dog = actor('walk'), bits = [], size = 130;
      let x = W / 2, to = x, key = 0, next = 0, time = 45, score = 0, lives = 3;
      arena.onpointerdown = arena.onpointermove = (e) => { to = e.clientX - arena.getBoundingClientRect().left; };
      arena.onkeydown = (e) => { if (STEP_KEYS[e.key]) { key = STEP_KEYS[e.key]; e.preventDefault(); } };
      arena.onkeyup = (e) => { if (STEP_KEYS[e.key] === key) { key = 0; to = x; } };
      frames((dt) => {
        time -= dt; next -= dt;
        if (key) to = x + key * 60;
        const move = Math.max(-430 * dt, Math.min(430 * dt, to - x));
        x = Math.min(W - 40, Math.max(40, x + move));
        if (Math.abs(move) > 0.5) dog.classList.toggle('flip', move < 0);
        dog.classList.toggle('walk', Math.abs(move) > 0.5);
        dog.style.transform = `translateX(${x - size / 2}px)`;
        if (next <= 0) {
          const roll = Math.random(), bad = roll < 0.28, star = roll > 0.94;
          bits.push({ e: icon(bad ? any(['🍫', '🍇', '🧅']) : star ? '⭐' : any(['🦴', '🥩', '🥕', '🍗'])), x: 24 + Math.random() * (W - 48), y: -30, v: 120 + (45 - time) * 3.5 + Math.random() * 50, bad, worth: star ? 3 : 1 });
          next = 0.75 - (45 - time) * 0.007;
        }
        for (const b of [...bits]) {
          b.y += b.v * dt;
          b.e.style.transform = `translate(${b.x - 16}px, ${b.y}px)`;
          const caught = b.y > H - 105 && b.y < H - 40 && Math.abs(b.x - x) < 42;
          if (!caught && b.y < H) continue;
          b.e.remove(); bits.splice(bits.indexOf(b), 1);
          if (caught && b.bad) { lives--; arena.classList.add('ouch'); setTimeout(() => arena.classList.remove('ouch'), 250); } else if (caught) score += b.worth;
        }
        say(`Treats ${score} · ${'❤️'.repeat(lives)} · ${Math.ceil(time)} s`);
        if (time > 0 && lives > 0) return;
        arena.onpointerdown = arena.onpointermove = arena.onkeydown = null;
        end(score, lives ? `${pet.name} caught a feast.` : `Too many foods that are bad for dogs.`);
        return false;
      });
    },

    run() {
      const W = arena.clientWidth, dog = actor('walk'), things = [], dx = 70;
      let y = 0, vy = 0, speed = 210, next = 1.2, time = 0, bones = 0;
      dog.style.left = `${dx - 65}px`;
      const jump = (e) => { if (e.type === 'keydown' && ![' ', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); if (y === 0) vy = 600; };
      arena.onpointerdown = arena.onkeydown = jump;
      frames((dt) => {
        time += dt; speed += 5 * dt; next -= dt;
        if (y > 0 || vy > 0) { y = Math.max(0, y + vy * dt); vy = y ? vy - 1500 * dt : 0; }
        dog.style.transform = `translateY(${-y}px)`;
        arena.style.setProperty('--shift', `${-(time * 120) % 400}px`);
        if (next <= 0) {
          const bone = Math.random() < 0.3;
          things.push({ e: icon(bone ? '🦴' : any(['🚧', '🪨', '🪵', '🌵']), 'bit low'), x: W + 20, up: bone ? 85 : 0, bone });
          next = bone ? 0.9 : 1.05 + Math.random() * 0.85;
        }
        let hit = false;
        for (const o of [...things]) {
          o.x -= speed * dt;
          o.e.style.transform = `translate(${o.x - 16}px, ${-o.up}px)`;
          const near = Math.abs(o.x - dx) < 28;
          if (o.bone && near && Math.abs(y + 25 - o.up) < 45) { bones++; o.e.remove(); things.splice(things.indexOf(o), 1); } else if (!o.bone && near && y < 26) hit = true;
          else if (o.x < -30) { o.e.remove(); things.splice(things.indexOf(o), 1); }
        }
        const score = Math.floor(time * 2) + bones * 5;
        say(`Score ${score} · 🦴 ${bones}`);
        if (!hit) return;
        arena.onpointerdown = arena.onkeydown = null;
        dog.classList.remove('walk');
        end(score, `${pet.name} ran for ${Math.round(time)} seconds.`);
        return false;
      });
    },

    memory() {
      const cards = shuffle(shuffle(Object.keys(BREEDS)).slice(0, 6).flatMap((b) => [b, b]));
      arena.innerHTML = h`<div class="cards">${cards.map((_, i) => h`<button class="flip-card" data-i="${i}" aria-label="Card ${i + 1}, face down">🐾</button>`)}</div>`;
      let open = [], turns = 0, pairs = 0;
      const face = (b, up) => { b.classList.toggle('up', up); const breed = cards[b.dataset.i]; b.innerHTML = up ? h`${drawDog(BREEDS[breed])}<small>${breed}</small>` : '🐾'; b.setAttribute('aria-label', up ? breed : `Card ${Number(b.dataset.i) + 1}, face down`); };
      say('Turns 0');
      arena.querySelector('.cards').onclick = async (e) => {
        const b = e.target.closest('.flip-card');
        if (!b || b.classList.contains('up') || open.length === 2) return;
        face(b, true); open.push(b);
        if (open.length < 2) return;
        say(`Turns ${++turns}`);
        const [one, two] = open;
        if (cards[one.dataset.i] === cards[two.dataset.i]) { open = []; one.classList.add('done'); two.classList.add('done'); if (++pairs === 6) { await wait(900); arena.innerHTML = ''; end(Math.max(0, 30 - turns), `All matched in ${turns} turns.`); } return; }
        await wait(1000);
        face(one, false); face(two, false); open = [];
      };
    },

    async school() {
      const dog = actor('center'), tricks = [['speak', '💬', 'Speak'], ['paw', '🐾', 'Paw'], ['spin', '🌀', 'Spin'], ['jump', '⬆️', 'Jump']], order = [];
      let told = [], turn = false;
      pads.innerHTML = h`${tricks.map(([k, i, label]) => h`<button data-k="${k}"><span aria-hidden="true">${i}</span> ${label}</button>`)}`;
      const show = async (k, ms) => {
        const pad = pads.querySelector(`[data-k="${k}"]`);
        pad?.classList.add('primary'); dog.classList.add(`t-${k}`);
        await wait(ms);
        pad?.classList.remove('primary'); dog.classList.remove(`t-${k}`);
        await wait(140);
      };
      const round = async () => {
        turn = false; told = []; order.push(any(tricks)[0]);
        say(`Round ${order.length}: watch ${pet.name}`);
        await wait(700);
        for (const k of order) { if (!alive()) return; say(`Watch: ${tricks.find((x) => x[0] === k)[2]}`); await show(k, Math.max(380, 800 - order.length * 35)); }
        turn = true; say('Your turn');
      };
      pads.onclick = async (e) => {
        const k = e.target.closest('[data-k]')?.dataset.k;
        if (!k || !turn) return;
        told.push(k);
        const right = k === order[told.length - 1], full = told.length === order.length;
        if (!right || full) turn = false;
        if (!right) { pads.onclick = null; return end(order.length - 1, `The next trick was ${order[told.length - 1]}.`); }
        say(`${told.length} of ${order.length}`);
        await show(k, 300);
        if (full && alive()) round();
      };
      round();
    },

    walk() {
      const stops = shuffle([
        ['🌳', 'Sniff the tree', ['A squirrel was here.', 'Smells like the neighbor\'s beagle.']], ['🐿️', 'Chase the squirrel', ['It got away, as always.', 'So close!']], ['🐩', 'Say hi', ['New friend made!', 'Tails everywhere.']],
        ['💧', 'Splash in the puddle', ['Muddy paws, big smile.', 'Splash!']], ['🌼', 'Smell the flowers', ['Achoo!', 'A bee says hello.']], ['🕳️', 'Dig here', ['Found an old bone!', 'Found a lost sock.']], ['📮', 'Greet the mail carrier', ['Got a biscuit!', 'Best friends forever.']],
        ['🐈', 'Meet the cat', ['The cat is not impressed.', 'They touched noses!']], ['🍂', 'Jump in the leaves', ['Leaves everywhere!', 'Found a tennis ball!']], ['👧', 'Let her pet you', ['"Good dog!"', 'Ear scratches, the best kind.']], ['🦆', 'Watch the ducks', ['Quack.', 'The ducks waddle along.']], ['🚒', 'Howl along', ['Awoooo!', 'The firefighters wave.']],
      ]).slice(0, 8);
      const gap = 260, world = Object.assign(document.createElement('div'), { className: 'world' });
      world.innerHTML = h`${stops.map(([i], k) => h`<span class="stop" style="left:${(k + 1) * gap + 80}px">${i}</span>`)}<span class="stop home" style="left:${(stops.length + 1) * gap + 70}px">🏠</span>${stops.map((_, k) => h`<span class="stop back" style="left:${k * gap + 190}px">${any(['🏡', '🌲', '🏘️', '🌳', '⛪'])}</span>`)}`;
      arena.append(world);
      const dog = actor('stroll');
      let at = 0, next = 0, seen = 0, going = false;
      const buttons = (list) => { pads.innerHTML = h`${list.map(([label], i) => h`<button class="${i ? '' : 'primary'}" data-i="${i}">${label}</button>`)}`; pads.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) list[b.dataset.i][1](); }; pads.querySelector('button')?.focus({ preventScroll: true }); };
      const stroll = () => {
        if (going) return;
        going = true; pads.innerHTML = ''; say(`${seen} explored · out for a walk`); dog.classList.add('walk');
        frames((dt) => {
          at = Math.min(at + 150 * dt, (next + 1) * gap);
          world.style.transform = `translateX(${-at}px)`; arena.style.setProperty('--shift', `${-(at * 0.3) % 400}px`);
          if (at < (next + 1) * gap) return;
          going = false; dog.classList.remove('walk');
          if (next === stops.length) { end(seen, `Home again after ${stops.length} stops, ${seen} explored.`); return false; }
          const [i, label, results] = stops[next++];
          say(`${seen} explored · what's this? ${i}`);
          buttons([[`${i} ${label}`, async () => {
            const lucky = Math.random() < 0.3;
            seen += lucky ? 2 : 1;
            pads.innerHTML = ''; say(`${any(results)}${lucky ? ' Lucky find: counts double!' : ''}`);
            const trick = any(['jump', 'spin', 'speak', 'beg']);
            dog.classList.add(`t-${trick}`);
            await wait(1100);
            dog.classList.remove(`t-${trick}`);
            if (alive()) buttons([['Keep walking', stroll]]);
          }], ['Keep walking', stroll]]);
          return false;
        });
      };
      stroll();
    },
  };

  if (t.asleep) panel(`${pet.name} is asleep`, 'Let them rest, or wake them up first.');
  else if (pet.need.rest < 8) panel(`${pet.name} is worn out`, 'Time for a nap. Energy comes back while they sleep.');
  else panel(GAMES[id].name, howTo[id], 'Start');
}
