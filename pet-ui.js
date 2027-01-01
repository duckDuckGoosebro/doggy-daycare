// The Virtual dog tab: care, shop, closet, customizing. Games are in pet-games.js.
import { h } from './html.js';
import { today, onShift, YARDS } from './logic.js';
import * as P from './pet.js';
import { drawDog } from './dog-art.js';
import { playGame } from './pet-games.js';
import { sprite } from './pet-sprites.js';

// what stands around in each place: [icon, left %, bottom %, size]
const rooms = {
  yard: [['🌳', 3, 34, 3.2], ['🏡', 66, 36, 3.6], ['🌼', 26, 8, 1.1], ['🌷', 88, 12, 1.2]], lounge: [['🖼️', 14, 62, 2], ['🛋️', 60, 32, 4], ['🪟', 40, 58, 2.6]],
  park: [['🍁', 12, 72, 1.5], ['🌳', 2, 34, 3.6], ['🍂', 34, 10, 1.2], ['🍁', 78, 8, 1.2], ['🏞️', 74, 36, 2.6]], beach: [['🌴', 3, 32, 4], ['⛱️', 72, 30, 3.2], ['🐚', 30, 7, 1.1], ['🦀', 86, 9, 1.2]],
  snow: [['🌲', 4, 34, 3.6], ['⛄', 76, 30, 3], ['❄️', 30, 74, 1.2], ['❄️', 60, 82, 1]], city: [['🌉', 4, 36, 4], ['🌃', 70, 36, 3.6], ['🌙', 46, 78, 1.8]],
  candy: [['🍭', 5, 32, 3.4], ['🧁', 78, 32, 2.8], ['🍬', 32, 8, 1.2], ['🍩', 50, 72, 1.8]], space: [['🪐', 12, 68, 2.6], ['🚀', 76, 38, 3], ['⭐', 48, 80, 1.1], ['🌍', 62, 74, 1.8]],
};
const decorAt = [[22, 27], [50, 29], [84, 25], [4, 6]];
const crave = { food: '🍖', water: '💧', fun: '🎾', clean: '🛁', rest: '💤', love: '💗' };
const begging = { food: 'is hungry', water: 'is thirsty', fun: 'wants to play', clean: 'needs a bath', rest: 'is sleepy', love: 'wants some love' };
const TIERS = ['Locked', 'Bronze', 'Silver', 'Gold'];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ctx: { db, me, act(op, ...args), toast, render }
export function petUI(ctx) {
  let tray = '', shelf = 'food', cheered = false;
  const petOf = (who) => ctx.db.pets?.[who], mine = () => petOf(ctx.me), now = () => Date.now();
  const link = (who, sub = '') => `#pet/${encodeURIComponent(who)}${sub && '/' + sub}`;
  const lowest = (pet) => Object.entries(P.needs(pet, now())).sort((a, b) => a[1] - b[1])[0];
  const mood = (pet) => P.isAsleep(pet, now()) ? 'sleep' : lowest(pet)[1] < 30 ? 'sad' : 'happy';
  const draw = (pet, opts) => drawDog(pet.look, { wear: pet.wear, grow: P.growth(pet), mood: mood(pet), ...opts });
  const purse = () => h`<b class="purse" id="purse" title="Points to spend">🪙 ${P.wallet(ctx.db, ctx.me)}</b>`;

  // does one thing and cheers for anything it unlocked
  function go(op, ...args) {
    const before = mine(), had = before && { stage: P.stage(before), level: P.level(before), badges: P.petBadges(before) };
    const out = ctx.act(op, ...args), pet = mine();
    if (had) {
      const won = P.petBadges(pet).filter((b, i) => b.tier > had.badges[i].tier);
      const news = [P.stage(pet) !== had.stage && `🎉 ${pet.name} is growing up: ${P.stage(pet)}!`, P.level(pet) > had.level && `⭐ Level ${P.level(pet)}: +${P.LEVEL_POINTS} points`,
        ...won.map((b) => `${b.icon} ${b.name} (${TIERS[b.tier]}): +${P.BADGE_POINTS[b.tier - 1]} points`)].filter(Boolean);
      cheered = news.length > 0;
      if (cheered) ctx.toast(news.join(' · '));
    }
    return out;
  }

  // ---------- screens ----------
  const tabs = (who, on) => h`<nav class="tabs" aria-label="Profile sections"><a href="#person/${encodeURIComponent(who)}" class="${on === 'profile' ? 'on' : ''}">Profile</a><a href="${link(who)}" class="${on === 'pet' ? 'on' : ''}">🐶 Virtual dog</a></nav>`;
  const menu = (sub) => h`<nav class="petnav" aria-label="Virtual dog">${[['', '🏠', 'Home'], ['games', '🎮', 'Games'], ['shop', '🛒', 'Shop'], ['closet', '👕', 'Closet'], ['look', '🎨', 'Style'], ['badges', '🏅', 'Badges']].map(([k, icon, label]) => h`<a href="${link(ctx.me, k)}" class="${k === sub ? 'on' : ''}"><span aria-hidden="true">${icon}</span>${label}</a>`)}</nav>`;

  const scene = (pet, own) => h`<div class="scene room-${pet.room} ${P.isAsleep(pet, now()) ? 'night' : ''}" id="scene">
    ${(rooms[pet.room] || rooms.yard).map(([i, x, y, s]) => h`<span class="prop" aria-hidden="true" style="left:${x}%;bottom:${y}%;font-size:${s}rem">${i}</span>`)}
    ${pet.decor.map((id, i) => h`<span class="prop" aria-hidden="true" style="left:${decorAt[i][0]}%;bottom:${decorAt[i][1]}%;font-size:2.3rem">${P.ITEMS[id]?.icon}</span>`)}
    <span id="messes">${own ? messes(pet) : ''}</span>
    <div class="pup" id="pup" style="left:50%"><span class="thought" id="thought" aria-hidden="true"></span>
      ${own ? h`<button class="pat" data-act="pet-love" aria-label="Pet ${pet.name}">${draw(pet)}</button>` : h`<div class="pat">${draw(pet, { label: `${pet.name}, ${pet.breed}` })}</div>`}</div></div>`;
  const messes = (pet) => Array.from({ length: P.messes(pet, now()) }, (_, i) => h`<button class="mess" data-act="pet-scoop" aria-label="Scoop the mess" style="left:${[10, 74, 42][i]}%">💩</button>`);

  function status(pet) {
    const lvl = P.level(pet), from = P.xpFor(lvl), to = P.xpFor(lvl + 1), grown = Math.floor(P.growth(pet) * 100);
    return h`<div class="row between"><h1>${pet.name}</h1><span class="tag">${P.stage(pet)} · Level ${lvl}</span></div>
      <p class="muted">${pet.breed} · ${grown < 100 ? `${grown}% grown. Care, play and walks help them grow up` : 'all grown up'}</p>
      <meter class="xp" min="${from}" max="${to}" value="${pet.xp}" aria-label="Progress to level ${lvl + 1}"></meter>`;
  }

  function care() {
    const pet = mine(), need = P.needs(pet, now()), asleep = P.isAsleep(pet, now()), [low, value] = lowest(pet);
    const big = (act, icon, label, id) => h`<button class="do ${tray && tray === id ? 'primary' : ''}" data-act="${act}" ${id ? h`data-id="${id}" aria-expanded="${tray === id}"` : ''}><span aria-hidden="true">${icon}</span>${label}</button>`;
    return h`${status(pet)}
      <p role="status">${asleep ? `${pet.name} is fast asleep 💤` : value < 40 ? `${pet.name} ${begging[low]}` : `${pet.name} is happy`}</p>
      <div class="needs">${Object.entries(P.NEEDS).map(([k, [label]]) => h`<div><div class="row between"><span>${crave[k]} ${label}</span><span class="muted">${Math.round(need[k])}</span></div><meter min="0" max="100" low="30" high="60" optimum="100" value="${need[k]}" aria-label="${label}"></meter></div>`)}</div>
      <div class="dos">${big('pet-tray', '🍖', 'Feed', 'food')}${big('pet-tray', '🎾', 'Play', 'toy')}${big('pet-tray', '🛁', 'Wash', 'groom')}${big('pet-tray', '🎪', 'Tricks', 'trick')}
        ${big('pet-love', '💗', 'Pet')}${big('pet-sleep', asleep ? '☀️' : '💤', asleep ? 'Wake up' : 'Nap')}<a class="do btn" href="${link(ctx.me, 'walk')}"><span aria-hidden="true">🦮</span>Walk</a><a class="do btn" href="${link(ctx.me, 'games')}"><span aria-hidden="true">🎮</span>Games</a></div>
      ${tray && h`<div class="card tray">${tray === 'trick'
        ? P.TRICKS.map((t) => h`<button class="small" data-act="pet-trick" data-id="${t.id}" ${P.level(pet) < t.level ? 'disabled' : ''}>${t.name}${P.level(pet) < t.level ? ` · level ${t.level}` : ''}</button>`)
        : Object.values(P.ITEMS).filter((i) => (i.kind === tray || (tray === 'food' && i.kind === 'drink')) && P.has(pet, i.id)).map((i) => h`<button class="small" data-act="pet-use" data-id="${i.id}">${i.icon} ${i.name}${i.used ? ` ×${pet.owned[i.id]}` : ''}</button>`)}
        ${tray === 'trick' ? '' : h`<a class="btn small" href="${link(ctx.me, 'shop')}">Get more in the shop</a>`}</div>`}
      <p class="muted center">Tap the ground and ${pet.name} walks there.</p>`;
  }

  const breedCards = h`<input type="search" id="find" placeholder="Search ${Object.keys(P.BREEDS).length} breeds" aria-label="Search breeds"><div class="breeds">${Object.entries(P.BREEDS).map(([b, look], i) => h`<label data-name="${b.toLowerCase()}"><input type="radio" name="breed" value="${b}" ${i ? '' : 'checked'}>${drawDog(look, { grow: 0 })}<span>${b}</span></label>`)}</div>`;
  const preview = (look, wear) => h`<figure>${drawDog(look, { grow: 0, wear })}<figcaption>As a puppy</figcaption></figure><figure>${drawDog(look, { wear })}<figcaption>All grown up</figcaption></figure>`;

  const adopt = () => h`<h1>Adopt a puppy</h1><p>Pick a breed. Your puppy grows up as you care for it. You can change colors, ears, tail and more at any time.</p>
    <form data-form="petadopt" id="petform"><div class="preview" id="preview">${preview(Object.values(P.BREEDS)[0])}</div>
      <label for="petname">Puppy's name</label><input id="petname" name="name" maxlength="20" required>
      <label for="find">Breed</label>${breedCards}<p class="stick"><button class="primary big">Adopt</button></p></form>`;

  const pickOne = (k, label, list, v) => h`<div><label for="l-${k}">${label}</label><select id="l-${k}" name="${k}">${Object.entries(list).map(([id, text]) => h`<option value="${id}" ${id === v ? 'selected' : ''}>${text}</option>`)}</select></div>`;
  const look = (pet) => h`<h1>Customize ${pet.name}</h1><form data-form="petlook" id="petform"><div class="preview" id="preview">${preview(pet.look, pet.wear)}</div>
    <label for="petname">Name</label><input id="petname" name="name" maxlength="20" required value="${pet.name}">
    <label for="breed">Breed (picking one resets the look below)</label><select id="breed" name="breed">${Object.keys(P.BREEDS).map((b) => h`<option ${b === pet.breed ? 'selected' : ''}>${b}</option>`)}</select>
    <div class="two">${pickOne('coat', 'Coat', P.COATS, pet.look.coat)}${pickOne('pattern', 'Markings', P.PATTERNS, pet.look.pattern)}${pickOne('ears', 'Ears', P.EARS, pet.look.ears)}${pickOne('tail', 'Tail', P.TAILS, pet.look.tail)}${pickOne('extra', 'Extras', P.EXTRAS, pet.look.extra)}</div>
    <div class="colors">${[['c1', 'Main color'], ['c2', 'Markings'], ['c3', 'Accent'], ['eye', 'Eyes']].map(([k, label]) => h`<label>${label}<input type="color" name="${k}" value="${pet.look[k]}"></label>`)}</div>
    ${Object.entries(P.RANGES).map(([k, [label, lo, hi, step]]) => h`<label for="l-${k}">${label}</label><input id="l-${k}" type="range" name="${k}" min="${lo}" max="${hi}" step="${step}" value="${pet.look[k]}">`)}
    <div class="row stick"><button class="primary">Save look</button><button type="button" data-act="pet-random">🎲 Surprise me</button></div></form>`;

  const wearing = (pet, i) => pet.wear[i.kind] === i.id || pet.room === i.id || pet.decor.includes(i.id);
  function itemCard(pet, i) {
    const own = P.has(pet, i.id), on = wearing(pet, i), worn = P.WORN.includes(i.kind);
    const pic = worn ? draw(pet, { wear: { ...pet.wear, [i.kind]: i.id }, mood: 'happy' }) : i.kind === 'room' ? h`<div class="swatch room-${i.id}">${i.icon}</div>` : h`<div class="icon" aria-hidden="true">${i.icon}</div>`;
    const does = i.gives && Object.entries(i.gives).filter(([, v]) => v > 0).map(([k, v]) => `+${v} ${P.NEEDS[k][0].toLowerCase()}`).join(', ');
    return h`<div class="card center ${worn && P.growth(pet) < 0.5 ? 'pupsize' : ''}">${pic}<b>${i.name}</b>${does ? h`<div class="muted">${does}</div>` : ''}${i.used && pet.owned[i.id] ? h`<div class="muted">You have ${pet.owned[i.id]}</div>` : ''}
      ${own && !i.used ? i.gives ? h`<div class="muted">${i.price ? 'Yours' : 'Free, always'}</div>` : h`<button class="small ${on ? 'primary' : ''}" aria-pressed="${on}" data-act="pet-equip" data-id="${i.id}">${worn ? (on ? 'Take off' : 'Put on') : i.kind === 'room' ? (on ? 'You are here' : 'Go here') : on ? 'Put away' : 'Put out'}</button>`
        : h`<button class="small" data-act="pet-buy" data-id="${i.id}" ${P.wallet(ctx.db, ctx.me) < i.price ? 'disabled' : ''} aria-label="Buy ${i.name} for ${i.price} points">🪙 ${i.price}</button>`}</div>`;
  }
  const shop = (pet) => h`<h1>Pet shop</h1><div class="chips">${Object.entries(P.KINDS).map(([k, label]) => h`<button class="small ${k === shelf ? 'primary' : ''}" aria-pressed="${k === shelf}" data-act="pet-shelf" data-id="${k}">${label}</button>`)}</div>
    <div class="goods">${Object.values(P.ITEMS).filter((i) => i.kind === shelf).map((i) => itemCard(pet, i))}</div>`;
  function closet(pet) {
    const kinds = [...P.WORN, 'room', 'decor'], owned = (k) => Object.values(P.ITEMS).filter((i) => i.kind === k && P.has(pet, i.id));
    return h`<h1>Closet</h1><div class="preview one">${draw(pet, { mood: 'happy' })}</div>${kinds.filter((k) => owned(k).length).map((k) => h`<h2>${P.KINDS[k]}</h2><div class="goods">${owned(k).map((i) => itemCard(pet, i))}</div>`)}
      ${kinds.some((k) => k !== 'room' && owned(k).length) ? '' : h`<p>Nothing to wear yet. <a href="${link(ctx.me, 'shop')}">Visit the shop</a>.</p>`}`;
  }

  function games(pet) {
    const won = pet.day.date === today() ? pet.day.won : 0;
    return h`<h1>Mini games</h1><p>Won today: <b>${won} of ${P.DAILY_MAX} points</b>${won >= P.DAILY_MAX ? '. Play on for fun, more points tomorrow.' : ''}</p>
      <p><a class="btn small" href="${link(ctx.me, 'scores')}">🏆 Game leaderboards</a></p>
      <div class="gamegrid">${Object.entries(P.GAMES).map(([id, g]) => h`<a class="card" href="${link(ctx.me, id)}" title="${g.what}"><span class="thumb t-${id}" aria-hidden="true">${sprite({ puzzle: 'paw', walk: 'tree', catch: 'drumstick', run: 'cone', memory: 'paw', school: 'star', frisbee: 'disc', bubbles: 'bee', dig: 'bone' }[id])}</span><b>${g.name}</b><span class="muted">${pet.best[id] ? `${id === 'puzzle' ? 'Level' : 'Best'} ${pet.best[id]}` : 'New'}</span></a>`)}</div>`;
  }

  function scores() {
    return h`<h1>Game leaderboards</h1>${Object.entries(P.GAMES).map(([id, g]) => {
      const board = P.gameBoard(ctx.db, id), shown = board.filter((r, i) => i < 5 || r.who === ctx.me); // top five, and you
      return h`<div class="card"><div class="row between"><b>${g.icon} ${g.name}</b><a class="btn small" href="${link(ctx.me, id)}">Play</a></div>
        ${shown.length ? shown.map((r) => h`<div class="row score ${r.who === ctx.me ? 'me' : ''}"><b class="rank">${['🥇', '🥈', '🥉'][r.rank - 1] || r.rank}</b><span class="grow">${r.who} <span class="muted">${r.dog}</span></span><b>${id === 'puzzle' ? `Level ${r.score}` : r.score}</b></div>`) : h`<p class="muted">No scores yet. Be the first.</p>`}</div>`;
    })}`;
  }

  const medals = (pet) => h`<div class="medals">${P.petBadges(pet).map((b) => h`<div class="card center"><div class="medal t${b.tier}" aria-hidden="true">${b.icon}</div><b>${b.name}</b><div>${TIERS[b.tier]}</div><div class="muted">${b.next ? `${b.value} / ${b.next} ${b.what}` : `${b.value} ${b.what}`}</div></div>`)}</div>`;
  const badgesPage = (pet) => h`<h1>Dog badges</h1><p>Every badge pays points for the shop: bronze ${P.BADGE_POINTS[0]}, silver ${P.BADGE_POINTS[1]}, gold ${P.BADGE_POINTS[2]}. Your <a href="#person/${encodeURIComponent(ctx.me)}">work badges</a> and daily logins pay in too.</p>${medals(pet)}`;

  // full screen: a title bar with a way out, the page, and the section buttons at the bottom
  const frame = (title, body, { close = '#', back = '', nav = null } = {}) => h`<div class="petfull">
    <header class="pethead">${back ? h`<a class="round" href="${back}" aria-label="Back">‹</a>` : ''}<b class="grow">${title}</b>${nav === null ? '' : purse()}<a class="round" href="${close}" aria-label="Close virtual dog">✕</a></header>
    <div class="petbody ${nav === '' ? 'home' : ''}">${body}</div>${nav === null ? '' : menu(nav)}</div>`;

  function view(id, sub = '') {
    const who = id ? decodeURIComponent(id) : ctx.me, pet = petOf(who);
    const theirs = who === ctx.me ? {} : { close: `#person/${encodeURIComponent(who)}` };
    const yard = onShift(ctx.db, who, today());
    if (yard && pet) return frame(`${pet.name} is sleeping`, h`<div class="scene room-${pet.room} night shift-sleep"><div class="pup" style="left:50%"><span class="thought" aria-hidden="true">💤</span><div class="pat">${draw(pet, { mood: 'sleep', label: `${pet.name}, asleep` })}</div></div></div>
      <p class="center">${who === ctx.me ? `You're in the ${YARDS[yard]} yard. Come back later, after you leave the yard or the day ends.` : `${who} is in the ${YARDS[yard]} yard.`}</p>`, theirs);
    if (who !== ctx.me) return frame(`${who}'s dog`, pet ? h`${scene(pet)}${status(pet)}<h2>Dog badges</h2>${medals(pet)}` : h`<p>${who} has not adopted a virtual dog yet.</p>`, theirs);
    if (!pet) return frame('Virtual dog', adopt());
    if (P.GAMES[sub]) return frame(`${P.GAMES[sub].icon} ${P.GAMES[sub].name}`, h`<div id="game"></div>`, { back: link(who, 'games') });
    const page = { games, scores, shop, closet, look, badges: badgesPage }[sub];
    return page ? frame('Virtual dog', page(pet), { nav: sub === 'scores' ? 'games' : sub }) : frame(pet.name, h`${scene(pet, true)}<div id="care">${care()}</div>`, { nav: '' });
  }

  // ---------- the living scene ----------
  const $ = (s) => document.querySelector(s);
  let pos = 50, task = 0; // a newer task cancels the older one
  async function walkTo(x, fast = 1) {
    const pup = $('#pup'), to = Math.min(84, Math.max(16, x)), mineTask = ++task;
    if (!pup) return false;
    const ms = Math.abs(to - pos) * 42 / fast;
    pup.classList.toggle('flip', to < pos);
    pup.classList.add('walk');
    pup.style.transition = `left ${ms}ms linear`;
    pup.style.left = `${to}%`;
    pos = to;
    await wait(ms);
    if (task !== mineTask || !pup.isConnected) return false;
    pup.classList.remove('walk');
    return true;
  }
  const perform = async (id, ms = 1100) => {
    const pup = $('#pup');
    if (!pup) return;
    task++;
    pup.classList.remove('walk');
    // stop where the dog is right now instead of sliding on
    pos = (pup.offsetLeft / pup.parentElement.clientWidth) * 100; pup.style.transition = 'none'; pup.style.left = `${pos}%`;
    pup.classList.add(`t-${id}`);
    await wait(ms);
    pup.classList.remove(`t-${id}`);
  };
  function float(icon, n = 1) {
    const s = $('#scene');
    for (let i = 0; s && i < n; i++) {
      const e = Object.assign(document.createElement('span'), { className: 'float', textContent: icon });
      e.style.left = `${pos + (Math.random() * 16 - 8)}%`; e.style.animationDelay = `${i * 120}ms`;
      s.append(e); setTimeout(() => e.remove(), 1500 + i * 120);
    }
  }
  const thing = (icon, x) => { const e = Object.assign(document.createElement('span'), { className: 'thing', textContent: icon }); e.style.left = `${x}%`; $('#scene')?.append(e); return e; };

  async function fetchToy(icon) {
    const home = pos, to = pos > 50 ? 16 + Math.random() * 14 : 70 + Math.random() * 14, e = thing(icon, home);
    await wait(40);
    e.style.left = `${to}%`; e.classList.add('thrown');
    await wait(500);
    const ok = await walkTo(to, 2);
    if (ok) { const ms = Math.abs(home - to) * 21; e.style.transition = `left ${ms}ms linear`; e.style.left = `${home}%`; if (await walkTo(home, 2)) { float('💗', 2); perform('jump', 700); } }
    e.remove();
  }
  async function eatIt(icon) {
    const e = thing(icon, pos + ($('#pup')?.classList.contains('flip') ? -13 : 13));
    await perform('eat', 1300);
    e.remove(); float('😋');
  }
  function bathe() {
    const s = $('#scene');
    s?.querySelectorAll('.bubble').forEach((b) => b.remove());
    let left = 9;
    for (let i = 0; s && i < left; i++) {
      const b = Object.assign(document.createElement('button'), { className: 'bubble', textContent: '🫧' });
      b.setAttribute('aria-label', 'Pop the bubble');
      b.style.left = `${pos - 16 + (i % 3) * 13 + Math.random() * 5}%`; b.style.bottom = `${8 + Math.floor(i / 3) * 14}%`;
      b.onclick = (ev) => { ev.stopPropagation(); b.remove(); if (--left === 0) { float('✨', 5); perform('spin', 800); } };
      s.append(b);
    }
  }

  let drawn = '';
  function refresh(pressed) {
    const pet = mine(), box = $('#care');
    if (!box) return;
    box.innerHTML = care();
    if (pressed) box.querySelector(`[data-act="${pressed.dataset.act}"]${pressed.dataset.id ? `[data-id="${pressed.dataset.id}"]` : ''}`)?.focus({ preventScroll: true }); // the redraw replaced the button
    $('#purse').textContent = `🪙 ${P.wallet(ctx.db, ctx.me)}`;
    $('#messes').innerHTML = h`${messes(pet)}`;
    $('#scene').classList.toggle('night', P.isAsleep(pet, now()));
    const [low, value] = lowest(pet);
    $('#thought').textContent = P.isAsleep(pet, now()) ? '💤' : value < 40 ? crave[low] : '';
    $('#thought').style.top = `${40 - 38 * P.growth(pet)}%`; // just above the head, whatever the size
    const key = `${mood(pet)} ${Math.round(P.growth(pet) * 50)}`; // redraw only on a visible change, so animations don't restart
    if (key !== drawn) { drawn = key; $('#pup .pat').innerHTML = draw(pet); }
  }

  function mountScene(own) {
    const s = $('#scene'), pup = $('#pup');
    pos = 50; task++; drawn = '';
    if (own) refresh();
    if (own) s.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (P.isAsleep(mine(), now())) return ctx.toast('Shh, sleeping');
      const box = s.getBoundingClientRect();
      walkTo(((e.clientX - box.left) / box.width) * 100);
    });
    const live = setInterval(() => { if (!s.isConnected) return clearInterval(live); if (own && !document.hidden) refresh(); }, 20000);
    const idle = setInterval(() => {
      if (!s.isConnected) return clearInterval(idle);
      const pet = petOf(own ? ctx.me : s.dataset.who);
      if (calm() || document.hidden || [...pup.classList].some((c) => c === 'walk' || c.startsWith('t-')) || s.querySelector('.thing,.bubble') || s.classList.contains('night') || (own && !pet)) return;
      if (Math.random() < 0.65) walkTo(16 + Math.random() * 68); else perform(['paw', 'speak', 'beg'][Math.floor(Math.random() * 3)]);
    }, 4500);
  }

  const readLook = (form) => {
    const f = new FormData(form), out = Object.fromEntries(['coat', 'pattern', 'ears', 'tail', 'extra', 'c1', 'c2', 'c3', 'eye'].map((k) => [k, f.get(k)]));
    for (const k of Object.keys(P.RANGES)) out[k] = Number(f.get(k));
    return out;
  };
  const fill = (form, values) => { for (const [k, v] of Object.entries(values)) form.elements[k].value = v; };

  // after the page is drawn
  function mount() {
    const [page, id, sub] = location.hash.slice(1).split('/');
    if (page !== 'pet') return;
    if ($('#scene')) mountScene(!!$('#care'));
    if ($('#game')) playGame($('#game'), sub, { pet: mine(), draw, go, now, asleep: P.isAsleep(mine(), now()), back: link(ctx.me) });
    $('#petform')?.addEventListener('input', (e) => {
      const form = e.currentTarget, adopting = form.dataset.form === 'petadopt';
      if (!adopting && e.target.name === 'breed') fill(form, P.BREEDS[e.target.value]);
      $('#preview').innerHTML = adopting ? preview(P.BREEDS[new FormData(form).get('breed')]) : preview(readLook(form), mine().wear);
    });
  }

  const actions = {
    'pet-tray'(b) { tray = tray === b.dataset.id ? '' : b.dataset.id; refresh(b); },
    'pet-love'(b) {
      if (P.isAsleep(mine(), now())) return ctx.toast('Shh, sleeping');
      go('love', now()); float('💗', 3); perform('happy', 700);
      if (b.closest('#care')) refresh(b); else refresh();
    },
    'pet-use'(b) {
      const it = P.ITEMS[b.dataset.id];
      go('use', it.id, now());
      refresh(b);
      if (it.kind === 'toy') fetchToy(it.icon); else if (it.kind === 'groom') bathe(); else eatIt(it.icon);
    },
    'pet-trick'(b) {
      go('trick', b.dataset.id, now());
      refresh(b); perform(b.dataset.id, b.dataset.id === 'dance' ? 2000 : 1100);
      if (b.dataset.id === 'speak') float('💬 Woof!');
    },
    'pet-scoop'() { go('scoop', now()); float('✨', 3); refresh(); },
    'pet-sleep'(b) { const on = !P.isAsleep(mine(), now()); if (on) { task++; $('#pup').classList.remove('walk'); } go('sleep', on, now()); refresh(b); },
    'pet-shelf'(b) { shelf = b.dataset.id; redraw(b); },
    'pet-buy'(b) { const it = P.ITEMS[b.dataset.id]; go('buy', it.id, now()); if (!cheered) ctx.toast(`${it.icon || '🎁'} ${it.name} is yours`); redraw(b); },
    'pet-equip'(b) { go('equip', b.dataset.id, now()); redraw(b); },
    'pet-random'() {
      const form = $('#petform'), any = (list) => list[Math.floor(Math.random() * list.length)], looks = Object.values(P.BREEDS);
      fill(form, Object.fromEntries(Object.keys(looks[0]).map((k) => [k, any(looks)[k]]))); // each part from a different breed
      $('#preview').innerHTML = preview(readLook(form), mine().wear);
    },
  };
  function redraw(b) { ctx.render(); document.querySelector(`#app [data-act="${b.dataset.act}"][data-id="${b.dataset.id}"], #app [data-id="${b.dataset.id}"]`)?.focus({ preventScroll: true }); }

  const forms = {
    petadopt(f) { go('adopt', { name: f.get('name'), breed: f.get('breed') }, now()); ctx.toast(`Welcome home, ${mine().name}!`); ctx.render(); scrollTo(0, 0); },
    petlook(f, form) { go('customize', { name: f.get('name'), breed: f.get('breed'), look: readLook(form) }, now()); ctx.toast('Saved'); location.hash = link(ctx.me); },
  };
  return { view, mount, tabs, actions, forms };
}
