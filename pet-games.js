// The mini games. Every loop stops by itself once its arena has left the page.
import { h } from './html.js';
import { today } from './logic.js';
import { BREEDS, GAMES } from './pet.js';
import { drawDog } from './dog-art.js';
import { sprite } from './pet-sprites.js';
import { play as sound } from './sound.js';
import { playPuzzle } from './pet-puzzle.js';

const any = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const STEP_KEYS = { ArrowLeft: -1, ArrowRight: 1 };

const howTo = {
  puzzle: 'Fit every puppy onto the blanket with no gaps. Drag them, or tap a puppy and then a square. Stuck? Use a hint.',
  walk: 'Your dog stops at every spot. Explore it or keep walking. Curious dogs find more.',
  catch: 'Drag, or use the arrow keys, to catch treats. Chocolate, grapes and onions are bad for dogs: three of those and it is over.',
  run: 'Tap, or press space, to jump. Grab bones in the air.',
  memory: 'Turn over two cards at a time and find the matching breeds.',
  school: 'Your dog shows a row of tricks. Repeat them in the same order. It gets longer every round.',
  frisbee: 'Five throws. Press Throw when the power bar matches the distance to the flag.',
  bubbles: 'Tap the bubbles before they float away. Gold ones count three. Do not pop a bee.',
  dig: 'Three bones are buried. Each empty hole tells you how many steps away the nearest one is. You have 12 digs.',
};

// t: { pet, draw, go, now, asleep, back }
export function playGame(root, id, t) {
  const { pet } = t;
  root.innerHTML = h`<div class="hud" id="hud" aria-live="polite"></div><div class="arena g-${id} ${['catch', 'school', 'frisbee', 'bubbles'].includes(id) ? `room-${pet.room}` : ''}" id="arena" tabindex="0" aria-label="${GAMES[id].name}"></div><div class="pads" id="pads"></div>`;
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
  const start = () => { sound('tap'); arena.innerHTML = ''; pads.innerHTML = ''; say(''); arena.focus({ preventScroll: true }); play[id](); };
  function end(score, text) {
    if (!alive()) return;
    pads.innerHTML = '';
    const best = t.best ?? pet.best[id] ?? 0, won = t.go('finish', id, score, today(), t.now());
    t.best = Math.max(best, score); sound(score > best ? 'win' : won ? 'level' : 'lose');
    say(`Score ${score}`);
    panel(score > best ? 'New best!' : 'Nice one!', `${text} Score ${score}, best ${t.best}. ${won ? `You won ${won} points.` : 'No points this time.'}`, 'Play again');
  }
  const frames = (step) => { // step(seconds) returns false to stop
    let last = performance.now();
    const tick = (at) => { const dt = Math.min(0.05, (at - last) / 1000); last = at; if (alive() && step(dt) !== false) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const actor = (cls = '') => { const e = Object.assign(document.createElement('div'), { className: `actor ${cls}` }); e.innerHTML = t.draw(pet, { mood: 'happy' }); arena.append(e); return e; };
  const icon = (name, cls = 'bit') => { const e = Object.assign(document.createElement('span'), { className: cls }); e.innerHTML = sprite(name); arena.append(e); return e; };
  const pop = (text, x, y) => { const e = Object.assign(document.createElement('span'), { className: 'float', textContent: text }); e.style.cssText = `left:${x}px;top:${y}px;bottom:auto`; arena.append(e); setTimeout(() => e.remove(), 900); };

  const play = {
    puzzle() {
      playPuzzle({ arena, say, pads, cleared: Math.max(t.best ?? 0, pet.best.puzzle || 0), solved: (level) => { t.best = Math.max(t.best ?? 0, level); return t.go('finish', 'puzzle', level, today(), t.now()); } });
    },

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
          bits.push({ e: icon(bad ? any(['chocolate', 'grapes', 'onion']) : star ? 'star' : any(['bone', 'meat', 'carrot', 'drumstick'])), x: 24 + Math.random() * (W - 48), y: -30, v: 120 + (45 - time) * 3.5 + Math.random() * 50, bad, worth: star ? 3 : 1 });
          next = 0.75 - (45 - time) * 0.007;
        }
        for (const b of [...bits]) {
          b.y += b.v * dt;
          b.e.style.transform = `translate(${b.x - 16}px, ${b.y}px)`;
          const caught = b.y > H - 105 && b.y < H - 40 && Math.abs(b.x - x) < 42;
          if (!caught && b.y < H) continue;
          b.e.remove(); bits.splice(bits.indexOf(b), 1);
          if (caught && b.bad) { lives--; sound('hurt'); arena.classList.add('ouch'); setTimeout(() => arena.classList.remove('ouch'), 250); } else if (caught) { score += b.worth; sound('coin'); pop(`+${b.worth}`, b.x - 10, H - 120); }
        }
        say(`Treats ${score} · Lives ${lives} · ${Math.ceil(time)} s`);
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
      const jump = (e) => { if (e.type === 'keydown' && ![' ', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); if (y === 0) { vy = 600; sound('jump'); } };
      arena.onpointerdown = arena.onkeydown = jump;
      frames((dt) => {
        time += dt; speed += 5 * dt; next -= dt;
        if (y > 0 || vy > 0) { y = Math.max(0, y + vy * dt); vy = y ? vy - 1500 * dt : 0; }
        dog.style.transform = `translateY(${-y}px)`;
        arena.style.setProperty('--shift', `${-time * 120}px`);
        if (next <= 0) {
          const bone = Math.random() < 0.3;
          things.push({ e: icon(bone ? 'bone' : any(['cone', 'rock', 'log', 'cactus']), 'bit low'), x: W + 20, up: bone ? 85 : 0, bone });
          next = bone ? 0.9 : 1.05 + Math.random() * 0.85;
        }
        let hit = false;
        for (const o of [...things]) {
          o.x -= speed * dt;
          o.e.style.transform = `translate(${o.x - 16}px, ${-o.up}px)`;
          const near = Math.abs(o.x - dx) < 28;
          if (o.bone && near && Math.abs(y + 25 - o.up) < 45) { bones++; sound('coin'); pop('+5', dx - 10, arena.clientHeight - 150); o.e.remove(); things.splice(things.indexOf(o), 1); } else if (!o.bone && near && y < 26) hit = true;
          else if (o.x < -30) { o.e.remove(); things.splice(things.indexOf(o), 1); }
        }
        const score = Math.floor(time * 2) + bones * 5;
        say(`Score ${score} · Bones ${bones}`);
        if (!hit) return;
        sound('hurt');
        arena.onpointerdown = arena.onkeydown = null;
        dog.classList.remove('walk');
        end(score, `${pet.name} ran for ${Math.round(time)} seconds.`);
        return false;
      });
    },

    memory() {
      const cards = shuffle(shuffle(Object.keys(BREEDS)).slice(0, 6).flatMap((b) => [b, b]));
      arena.innerHTML = h`<div class="cards">${cards.map((_, i) => h`<button class="flip-card" data-i="${i}" aria-label="Card ${i + 1}, face down">${sprite('paw')}</button>`)}</div>`;
      let open = [], turns = 0, pairs = 0;
      const face = (b, up) => { b.classList.toggle('up', up); const breed = cards[b.dataset.i]; b.innerHTML = up ? h`${drawDog(BREEDS[breed], { still: true })}<small>${breed}</small>` : sprite('paw'); b.setAttribute('aria-label', up ? breed : `Card ${Number(b.dataset.i) + 1}, face down`); };
      say('Turns 0');
      arena.querySelector('.cards').onclick = async (e) => {
        const b = e.target.closest('.flip-card');
        if (!b || b.classList.contains('up') || open.length === 2) return;
        face(b, true); open.push(b); sound('tap');
        if (open.length < 2) return;
        say(`Turns ${++turns}`);
        const [one, two] = open;
        if (cards[one.dataset.i] === cards[two.dataset.i]) { open = []; sound('coin'); one.classList.add('done'); two.classList.add('done'); if (++pairs === 6) { await wait(900); arena.innerHTML = ''; end(Math.max(0, 30 - turns), `All matched in ${turns} turns.`); } return; }
        await wait(1000);
        face(one, false); face(two, false); open = [];
      };
    },

    async school() {
      const dog = actor('center'), tricks = [['speak', 'woof', 'Speak'], ['paw', 'paw', 'Paw'], ['spin', 'swap', 'Spin'], ['jump', 'star', 'Jump']], order = [];
      let told = [], turn = false;
      pads.innerHTML = h`${tricks.map(([k, i, label]) => h`<button data-k="${k}">${sprite(i)} ${label}</button>`)}`;
      const show = async (k, ms) => {
        const pad = pads.querySelector(`[data-k="${k}"]`);
        pad?.classList.add('primary'); sound(k === 'spin' || k === 'jump' ? `${k}-note` : k); dog.classList.add(`t-${k}`);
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

    frisbee() {
      const W = arena.clientWidth, dog = actor(), home = 70, reach = W - 120;
      const meter = Object.assign(document.createElement('div'), { className: 'power' });
      meter.innerHTML = '<i></i><b></b>';
      arena.append(meter);
      const flag = icon('flag', 'bit low xl'), disc = icon('disc', 'bit low');
      const fill = meter.querySelector('i'), mark = meter.querySelector('b');
      let throws = 0, score = 0, power = 0, dir = 1, target = 0, flying = null;
      const place = (e, x, up = 0) => { e.style.transform = `translate(${x - 16}px, ${-up}px)`; };
      const aim = () => {
        flying = null; target = 0.3 + Math.random() * 0.65; mark.style.left = `${target * 100}%`;
        place(flag, home + target * reach); place(disc, home);
        dog.classList.remove('walk', 'flip'); dog.style.transform = `translateX(${home - 100}px)`;
        say(`Throw ${throws + 1} of 5 · score ${score}`);
      };
      const toss = () => { if (!flying) { flying = { to: power, t: 0 }; throws++; sound('throw'); } };
      pads.innerHTML = h`<button class="primary" data-throw>Throw</button>`;
      pads.onclick = (e) => { if (e.target.closest('[data-throw]')) toss(); };
      arena.onkeydown = (e) => { if (e.key === ' ') { e.preventDefault(); toss(); } };
      aim();
      frames((dt) => {
        if (!flying) { power += dir * dt * (0.7 + throws * 0.12); if (power >= 1 || power <= 0) { power = Math.min(1, Math.max(0, power)); dir = -dir; } fill.style.width = `${power * 100}%`; return; }
        flying.t += dt;
        const k = Math.min(1, flying.t / 0.9), x = home + flying.to * reach * k;
        place(disc, x, Math.sin(k * Math.PI) * 150);
        dog.style.transform = `translateX(${home - 100 + (x - home) * k}px)`; dog.classList.add('walk');
        if (k < 1 || flying.scored) { if (flying.t < 1.8) return; } else {
          flying.scored = true;
          const got = Math.max(0, Math.round(20 - Math.abs(flying.to - target) * 100));
          score += got; sound(got >= 17 ? 'win' : got ? 'coin' : 'no'); dog.classList.remove('walk');
          pop(got >= 17 ? `Perfect! +${got}` : got ? `+${got}` : 'Missed', Math.min(x - 30, W - 130), 150);
          say(`Throw ${throws} of 5 · score ${score}`);
          return;
        }
        if (throws < 5) return aim();
        pads.onclick = arena.onkeydown = null;
        end(score, `${pet.name} chased five throws.`);
        return false;
      });
    },

    bubbles() {
      const W = arena.clientWidth, H = arena.clientHeight, dog = actor('center'), list = [];
      let time = 30, next = 0, score = 0;
      const burst = (b) => {
        if (!list.includes(b)) return;
        list.splice(list.indexOf(b), 1); b.e.remove();
        score = Math.max(0, score + b.worth); sound(b.worth > 0 ? 'pop' : 'hurt');
        pop(b.worth > 0 ? `+${b.worth}` : 'Ouch!', b.x, b.y);
        if (b.worth > 0) { dog.classList.add('t-jump'); setTimeout(() => dog.classList.remove('t-jump'), 500); }
      };
      frames((dt) => {
        time -= dt; next -= dt;
        if (next <= 0) {
          const roll = Math.random(), bee = roll < 0.18, gold = roll > 0.9;
          const e = Object.assign(document.createElement('button'), { className: `soap ${gold ? 'gold' : ''}` });
          e.setAttribute('aria-label', bee ? 'Bee, do not pop' : gold ? 'Golden bubble' : 'Bubble');
          e.innerHTML = bee ? sprite('bee') : '';
          const b = { e, x: 8 + Math.random() * (W - 72), y: H, v: 70 + (30 - time) * 3 + Math.random() * 40, worth: bee ? -3 : gold ? 3 : 1, sway: Math.random() * 6 };
          e.onpointerdown = e.onclick = () => burst(b);
          arena.append(e); list.push(b);
          next = 0.6 - (30 - time) * 0.009;
        }
        for (const b of [...list]) {
          b.y -= b.v * dt; b.sway += dt * 2;
          b.e.style.transform = `translate(${b.x + Math.sin(b.sway) * 10}px, ${b.y}px)`;
          if (b.y < -60) { list.splice(list.indexOf(b), 1); b.e.remove(); }
        }
        say(`Score ${score} · ${Math.max(0, Math.ceil(time))} s`);
        if (time > 0) return;
        for (const b of list) b.e.remove();
        end(score, `${pet.name} loved the bubbles.`);
        return false;
      });
    },

    dig() {
      const size = 5, bones = shuffle(Array.from({ length: size * size }, (_, i) => i)).slice(0, 3);
      let digs = 12, found = 0;
      arena.innerHTML = h`<div class="plot">${Array.from({ length: size * size }, (_, i) => h`<button data-i="${i}" aria-label="Dig spot ${i + 1}">${sprite('mound')}</button>`)}</div>`;
      const status = () => say(`Bones ${found} of 3 · ${digs} digs left`);
      status();
      arena.querySelector('.plot').onclick = async (e) => {
        const b = e.target.closest('[data-i]');
        if (!b || b.disabled || digs <= 0 || found === 3) return;
        b.disabled = true; digs--; sound('dig');
        const i = Number(b.dataset.i), left = bones.filter((x) => !arena.querySelector(`[data-i="${x}"] .sprite.found`));
        if (bones.includes(i)) { found++; sound('coin'); b.innerHTML = sprite('bone'); b.firstElementChild.classList.add('found'); b.setAttribute('aria-label', 'Bone found'); }
        else {
          const steps = Math.min(...left.map((x) => Math.abs((x % size) - (i % size)) + Math.abs(Math.floor(x / size) - Math.floor(i / size))));
          b.textContent = steps; b.className = steps === 1 ? 'hot' : steps === 2 ? 'warm' : 'cold'; b.setAttribute('aria-label', `Empty, ${steps} steps from a bone`);
        }
        status();
        if (found < 3 && digs > 0) return;
        await wait(900);
        const score = found * 10 + (found === 3 ? digs : 0);
        arena.innerHTML = '';
        end(score, found === 3 ? `All bones found with ${digs} digs to spare.` : `${pet.name} found ${found} of 3 bones.`);
      };
    },

    walk() {
      const stops = shuffle([
        ['tree', 'Sniff the tree', ['A squirrel was here.', 'Smells like the neighbor\'s beagle.']], ['squirrel', 'Chase the squirrel', ['It got away, as always.', 'So close!']], ['dog', 'Say hi', ['New friend made!', 'Tails everywhere.']],
        ['puddle', 'Splash in the puddle', ['Muddy paws, big smile.', 'Splash!']], ['flowers', 'Smell the flowers', ['Achoo!', 'A bee says hello.']], ['hole', 'Dig here', ['Found an old bone!', 'Found a lost sock.']], ['mailbox', 'Greet the mail carrier', ['Got a biscuit!', 'Best friends forever.']],
        ['cat', 'Meet the cat', ['The cat is not impressed.', 'They touched noses!']], ['leaves', 'Jump in the leaves', ['Leaves everywhere!', 'Found a tennis ball!']], ['kid', 'Let them pet you', ['"Good dog!"', 'Ear scratches, the best kind.']], ['duck', 'Watch the ducks', ['Quack.', 'The ducks waddle along.']], ['truck', 'Howl along', ['Awoooo!', 'The firefighters wave.']],
      ]).slice(0, 8);
      const look = (name) => name === 'dog' ? drawDog(BREEDS[any(Object.keys(BREEDS))], { still: true }) : sprite(name);
      const gap = 340, world = Object.assign(document.createElement('div'), { className: 'world' });
      world.innerHTML = h`${stops.map(([i], k) => h`<span class="stop" style="left:${(k + 1) * gap + 205}px">${look(i)}</span>`)}<span class="stop home" style="left:${(stops.length + 1) * gap + 205}px">${sprite('house')}</span>${stops.map((_, k) => h`<span class="stop back" style="left:${k * gap + 30}px">${sprite(any(['house', 'pine', 'tree']))}</span>`)}`;
      arena.append(world);
      const dog = actor('stroll');
      let at = 0, next = 0, seen = 0, going = false;
      const buttons = (list) => { pads.innerHTML = h`${list.map(([label], i) => h`<button class="${i ? '' : 'primary'}" data-i="${i}">${label}</button>`)}`; pads.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) list[b.dataset.i][1](); }; pads.querySelector('button')?.focus({ preventScroll: true }); };
      const stroll = () => {
        if (going) return;
        going = true; pads.innerHTML = ''; say(`${seen} explored · out for a walk`); dog.classList.add('walk');
        frames((dt) => {
          at = Math.min(at + 150 * dt, (next + 1) * gap);
          world.style.transform = `translateX(${-at}px)`; arena.style.setProperty('--shift', `${-at * 0.5}px`);
          if (at < (next + 1) * gap) return;
          going = false; dog.classList.remove('walk');
          if (next === stops.length) { end(seen, `Home again after ${stops.length} stops, ${seen} explored.`); return false; }
          const [i, label, results] = stops[next++];
          say(`${seen} explored · what's this?`);
          buttons([[label, async () => {
            const lucky = Math.random() < 0.3;
            seen += lucky ? 2 : 1;
            pads.innerHTML = ''; say(`${any(results)}${lucky ? ' Lucky find: counts double!' : ''}`);
            const trick = any(['jump', 'spin', 'speak', 'beg']);
            dog.classList.add(`t-${trick}`); sound(lucky ? 'level' : 'bark');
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
  else if (pet.need.rest < 8 && id !== 'puzzle') panel(`${pet.name} is worn out`, 'Time for a nap. Energy comes back while they sleep.');
  else panel(GAMES[id].name, howTo[id], 'Start');
}
