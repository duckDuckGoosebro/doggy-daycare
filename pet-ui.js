// The Virtual dog tab: care, shop, closet, customizing. Games are in pet-games.js.
import { h } from './html.js';
import { today, onShift, YARDS } from './logic.js';
import * as P from './pet.js';
import * as M from './market.js';
import { drawDog, relook, scaleOf } from './dog-art.js';
import { playGame } from './pet-games.js';
import { sprite, itemSprite } from './pet-sprites.js';
import { play, soundOn, setSound } from './sound.js';

const decorAt = [[14, 40], [86, 38], [32, 46], [68, 46]];
const gameArt = { puzzle: 'cushion', walk: 'leash', catch: 'drumstick', run: 'cone', memory: 'paw', school: 'hoop', frisbee: 'disc', bubbles: 'bubble', dig: 'bone' };
const begging = { food: 'is hungry', water: 'is thirsty', fun: 'wants to play', clean: 'needs a bath', rest: 'is sleepy', love: 'wants some love' };
const TIERS = ['Locked', 'Bronze', 'Silver', 'Gold'];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const LOOKS = ['coat', 'pattern', 'ears', 'tail', 'extra', 'wheels', 'c1', 'c2', 'c3', 'eye'];

// ---------- the sprite maker, shared by the virtual dog and the day care profiles. Every field starts with l- ----------
const pickOne = (k, label, list, v) => h`<div><label for="l-${k}">${label}</label><select id="l-${k}" name="l-${k}">${Object.entries(list).map(([id, text]) => h`<option value="${id}" ${id === v ? 'selected' : ''}>${text}</option>`)}</select></div>`;
const figure = (look, opts, text) => h`<figure>${drawDog(look, opts)}<figcaption>${text}</figcaption></figure>`;
const preview = (look, wear, age) => { // a day care dog (with an age) is shown as it is today
  const now = M.lifeOf({ age, look }), today = figure(look, { ...now, wear }, `Now: ${now.label}`);
  return h`${now.label && now.stage === 'Puppy' ? today : figure(look, { grow: 0, wear }, 'As a puppy')}${now.label && now.stage !== 'Puppy' ? today : figure(look, { wear }, 'All grown up')}`;
};
const coat = (look, { name, ...paint }) => ({ ...look, ...paint });
export const spriteForm = (look, wear, age, picker, open) => {
  const parts = h`${picker || ''}<label>Coat color (${M.COLORS.length} to pick from)</label><div class="coats">${M.COLORS.map((c, i) => h`<label><input type="radio" name="l-paint" value="${i}" ${['pattern', 'c1', 'c2', 'c3'].every((k) => look[k] === c[k]) ? 'checked' : ''}>${drawDog(coat(look, c), { still: true })}<span>${c.name}</span></label>`)}</div>
  ${pickOne('wheels', 'Uses a wheelchair', P.WHEELS, look.wheels || '')}
  <p><button type="button" data-act="pet-random">${sprite('sparkle')} Surprise me</button></p>
  <details><summary>Fine-tune every part</summary>
  <div class="two">${pickOne('coat', 'Fur', P.COATS, look.coat)}${pickOne('pattern', 'Markings', P.PATTERNS, look.pattern)}${pickOne('ears', 'Ears', P.EARS, look.ears)}${pickOne('tail', 'Tail', P.TAILS, look.tail)}${pickOne('extra', 'Extras', P.EXTRAS, look.extra)}</div>
  <div class="colors">${[['c1', 'Main color'], ['c2', 'Markings'], ['c3', 'Accent'], ['eye', 'Eyes']].map(([k, label]) => h`<label>${label}<input type="color" name="l-${k}" value="${look[k]}"></label>`)}</div>
  ${Object.entries(P.RANGES).map(([k, [label, lo, hi, step]]) => h`<label for="l-${k}">${label}</label><input id="l-${k}" type="range" name="l-${k}" min="${lo}" max="${hi}" step="${step}" value="${look[k]}">`)}</details>`;
  return h`<div class="preview" id="preview">${preview(look, wear, age)}</div>${picker ? h`<details ${open ? 'open' : ''}><summary>Change the sprite (optional)</summary>${parts}</details>` : parts}`;
};
export const readLook = (form) => {
  const f = new FormData(form), out = Object.fromEntries(LOOKS.map((k) => [k, f.get(`l-${k}`)]));
  for (const k of Object.keys(P.RANGES)) out[k] = Number(f.get(`l-${k}`));
  return out;
};
const fill = (form, values) => { for (const [k, v] of Object.entries(values)) if (form.elements[`l-${k}`]) form.elements[`l-${k}`].value = v; };
function showLook(form, wear, coats) {
  const look = readLook(form);
  form.querySelector('#preview').innerHTML = preview(look, wear, form.elements.age?.value);
  if (coats) form.querySelectorAll('.coats canvas').forEach((c, i) => relook(c, coat(look, M.COLORS[i])));
}
export function mountSprite(form, parents, wear = {}) {
  mountMix(form, parents, (look) => { fill(form, look); showLook(form, wear, true); });
  form.addEventListener('input', (e) => {
    if (e.target.name === 'l-paint') fill(form, M.COLORS[e.target.value]);
    if (e.target.name === 'l-sprite') fill(form, P.BREEDS[e.target.value]);
    if (e.target.name?.startsWith('l-') || e.target.name === 'age') showLook(form, wear);
  });
  form.addEventListener('change', (e) => { // the coat gallery follows once the choice is made
    if (e.target.name?.startsWith('l-') && e.target.name !== 'l-paint') showLook(form, wear, true);
  });
}
// "Mix with" makes the chosen breed a mutt: the litter appears and any pup can be picked
const litter = (a, b, on) => !a || !b || a === b ? '' : h`${Array.from({ length: P.LITTER }, (_, i) => h`<label><input type="radio" name="pup" value="${i}" ${on && !i ? 'checked' : ''}>${drawDog(P.mutt(a, b, i), { still: true })}<span>Mix ${i + 1}</span></label>`)}`;
export const mixForm = (a, b) => h`<label for="mix">Mix with another breed (makes a mutt)</label><select id="mix" name="mix"><option value="">No mix</option>${Object.keys(P.BREEDS).map((k) => h`<option ${k === b ? 'selected' : ''}>${k}</option>`)}</select><div class="breeds" id="litter" role="group" aria-label="Pick how the mix looks">${litter(a, b)}</div>`;
// every sprite there is, to pick by eye. kind: the field it fills
export const spriteCards = (kind, { picked, grow = 1 } = {}) => h`<input type="search" id="find" placeholder="Search ${Object.keys(P.BREEDS).length} dogs" aria-label="Search dogs by breed"><div class="breeds ${kind === 'breed' ? '' : 'pick'}">${Object.entries(P.BREEDS).map(([b, look]) => h`<label data-name="${b.toLowerCase()}"><input type="radio" name="${kind}" value="${b}" ${b === picked ? 'checked' : ''}>${drawDog(look, { grow, still: true })}<span>${b}</span></label>`)}</div>`;
// parents(breed field): [first, second]. No second one: keep what is picked. use(look): a new dog was picked
export function mountMix(form, parents, use) {
  form.addEventListener('change', ({ target: { name, value } }) => {
    if (!['breed', 'mix', 'pup', 'color'].includes(name)) return;
    const { breed, mix } = form.elements, [a, b] = parents(breed.value);
    if (name === 'breed' && b !== undefined) mix.value = b;
    if (name !== 'pup') form.querySelector('#litter').innerHTML = litter(a, mix.value, true);
    const look = a && mix.value && a !== mix.value ? P.mutt(a, mix.value, name === 'pup' ? value : 0) : P.BREEDS[a || mix.value];
    const { color } = form.elements; // only a day care dog has this field: its words pick the colors
    if (look || color) use(color ? M.colored(breed.value, color.value, look || readLook(form)) : look);
  });
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ctx: { db, me, act(op, ...args), toast, render }
export function petUI(ctx) {
  let tray = '', shelf = 'food', cheered = false;
  const petOf = (who) => ctx.db.pets?.[who], now = () => Date.now();
  // the pet as shown: when a day care dog is out, it takes your own dog's place
  const shown = (who) => {
    const pet = petOf(who), dog = pet?.lead && M.ownerOf(ctx.db, pet.lead) === who && ctx.db.dogs[pet.lead];
    return dog ? { ...pet, name: dog.name, breed: dog.breed || 'Day care dog', look: M.lookOf(dog), life: M.lifeOf(dog) } : pet;
  };
  const mine = () => shown(ctx.me), growOf = (pet) => pet.life?.grow ?? P.growth(pet), pace = (life) => (life ? 1 + life.old * 0.8 - (life.stage === 'Puppy' ? 0.2 : 0) : 1); // old dogs take their time
  const link = (who, sub = '') => `#pet/${encodeURIComponent(who)}${sub && '/' + sub}`;
  const lowest = (pet) => Object.entries(P.needs(pet, now())).sort((a, b) => a[1] - b[1])[0];
  const mood = (pet) => P.isAsleep(pet, now()) ? 'sleep' : lowest(pet)[1] < 30 ? 'sad' : 'happy';
  const draw = (pet, opts) => drawDog(pet.look, { wear: pet.wear, grow: growOf(pet), old: pet.life?.old, mood: mood(pet), ...opts });
  const purse = () => h`<b class="purse" id="purse" title="Points to spend">${sprite('coin')} ${P.wallet(ctx.db, ctx.me)}</b>`;

  // does one thing and cheers for anything it unlocked
  function go(op, ...args) {
    const before = mine(), had = before && { stage: P.stage(before), level: P.level(before), badges: P.petBadges(before) };
    const out = ctx.act(op, ...args), pet = mine();
    if (had) {
      const won = P.petBadges(pet).filter((b, i) => b.tier > had.badges[i].tier);
      const news = [!pet.life && P.stage(pet) !== had.stage && `${pet.name} is growing up: ${P.stage(pet)}!`, P.level(pet) > had.level && `Level ${P.level(pet)}: +${P.LEVEL_POINTS} points`,
        ...won.map((b) => `Badge: ${b.name} (${TIERS[b.tier]}): +${P.BADGE_POINTS[b.tier - 1]} points`)].filter(Boolean);
      cheered = news.length > 0;
      if (cheered) { ctx.toast(news.join(' · ')); play('level'); }
    }
    return out;
  }

  // ---------- screens ----------
  const tabs = (who, on) => h`<nav class="tabs" aria-label="Profile sections"><a href="#person/${encodeURIComponent(who)}" class="${on === 'profile' ? 'on' : ''}">Profile</a><a href="${link(who)}" class="${on === 'pet' ? 'on' : ''}">Virtual dog</a></nav>`;
  const menu = (sub) => h`<nav class="petnav" aria-label="Virtual dog">${[['', 'home', 'Home'], ['games', 'pad', 'Games'], ['market', 'swap', 'Dogs'], ['shop', 'cart', 'Shop'], ['closet', 'shirt', 'Closet'], ['look', 'brush', 'Style'], ['badges', 'medal', 'Badges']].map(([k, icon, label]) => h`<a href="${link(ctx.me, k)}" class="${k === sub ? 'on' : ''}">${sprite(icon)}${label}</a>`)}</nav>`;

  // up to three more of your dogs wander around with the one that is out
  const pals = (pet, who) => {
    const raw = petOf(who), lead = shown(who) !== raw && raw.lead;
    return [...(lead ? [{ name: raw.name, look: raw.look, life: { grow: P.growth(raw), old: 0 } }] : []), ...M.ownedBy(ctx.db, who).filter((id) => id !== lead).map((id) => ({ name: ctx.db.dogs[id].name, look: M.lookOf(ctx.db.dogs[id]), life: M.lifeOf(ctx.db.dogs[id]) }))].slice(0, 3)
      .map((p, i) => h`<div class="pup pal" style="left:${[24, 76, 46][i]}%;bottom:${[20, 24, 30][i]}%" data-pace="${pace(p.life)}"><button class="pat" data-act="pet-pal" aria-label="Pet ${p.name}"><i class="hit"></i>${drawDog(p.look, { ...p.life, mood: P.isAsleep(pet, now()) ? 'sleep' : 'happy' })}</button></div>`);
  };
  const scene = (pet, who, own = who === ctx.me) => h`<div class="scene room-${pet.room} ${P.isAsleep(pet, now()) ? 'night' : ''}" id="scene">
    ${pet.decor.map((id, i) => h`<span class="prop" style="left:${decorAt[i][0]}%;bottom:${decorAt[i][1]}%">${itemSprite(P.ITEMS[id])}</span>`)}
    ${pals(pet, who)}
    <span id="messes">${own ? messes(pet) : ''}</span>
    <div class="pup" id="pup" style="left:50%"><span class="thought" id="thought" aria-hidden="true"></span>
      ${own ? h`<button class="pat" data-act="pet-love" aria-label="Pet ${pet.name}">${inPat(pet)}</button>` : h`<div class="pat">${draw(pet, { label: `${pet.name}, ${pet.breed}` })}</div>`}</div></div>`;
  const inPat = (pet) => h`<i class="hit"></i>${draw(pet)}`;
  const messes = (pet) => Array.from({ length: P.messes(pet, now()) }, (_, i) => h`<button class="mess" data-act="pet-scoop" aria-label="Scoop the mess" style="left:${[10, 74, 42][i]}%">${sprite('mess')}</button>`);

  function status(pet) {
    const lvl = P.level(pet), from = P.xpFor(lvl), to = P.xpFor(lvl + 1), grown = Math.floor(growOf(pet) * 100);
    return h`<div class="row between"><h1>${pet.name}</h1><span class="tag">${pet.life ? pet.life.stage || 'Day care dog' : P.stage(pet)} · Level ${lvl}</span></div>
      <p class="muted">${pet.breed} · ${pet.life ? pet.life.label || 'age not known' : grown < 100 ? `${grown}% grown. Care, play and walks help them grow up` : 'all grown up'}</p>
      <meter class="xp" min="${from}" max="${to}" value="${pet.xp}" aria-label="Progress to level ${lvl + 1}"></meter>`;
  }

  function care() {
    const pet = mine(), need = P.needs(pet, now()), asleep = P.isAsleep(pet, now()), [low, value] = lowest(pet);
    const big = (act, icon, label, id) => h`<button class="do ${tray && tray === id ? 'primary' : ''}" data-act="${act}" ${id ? h`data-id="${id}" aria-expanded="${tray === id}"` : ''}>${sprite(icon)}${label}</button>`;
    return h`${status(pet)}
      <p role="status">${asleep ? `${pet.name} is fast asleep` : value < 40 ? `${pet.name} ${begging[low]}` : `${pet.name} is happy`}</p>
      <div class="needs">${Object.entries(P.NEEDS).map(([k, [label]]) => h`<div><div class="row between"><span>${sprite(k)} ${label}</span><span class="muted">${Math.round(need[k])}</span></div><meter min="0" max="100" low="30" high="60" optimum="100" value="${need[k]}" aria-label="${label}"></meter></div>`)}</div>
      <div class="dos">${big('pet-tray', 'drumstick', 'Feed', 'food')}${big('pet-tray', 'ball', 'Play', 'toy')}${big('pet-tray', 'soap', 'Wash', 'groom')}${big('pet-tray', 'hoop', 'Tricks', 'trick')}
        ${big('pet-love', 'heart', 'Pet')}${big('pet-sleep', asleep ? 'sun' : 'moon', asleep ? 'Wake up' : 'Nap')}<a class="do btn" href="${link(ctx.me, 'walk')}">${sprite('leash')}Walk</a><a class="do btn" href="${link(ctx.me, 'games')}">${sprite('pad')}Games</a></div>
      ${tray && h`<div class="card tray">${tray === 'trick'
        ? P.TRICKS.map((t) => h`<button class="small" data-act="pet-trick" data-id="${t.id}" ${P.level(pet) < t.level ? 'disabled' : ''}>${t.name}${P.level(pet) < t.level ? ` · level ${t.level}` : ''}</button>`)
        : Object.values(P.ITEMS).filter((i) => (i.kind === tray || (tray === 'food' && i.kind === 'drink')) && P.has(pet, i.id)).map((i) => h`<button class="small" data-act="pet-use" data-id="${i.id}">${itemSprite(i)} ${i.name}${i.used ? ` ×${pet.owned[i.id]}` : ''}</button>`)}
        ${tray === 'trick' ? '' : h`<a class="btn small" href="${link(ctx.me, 'shop')}">Get more in the shop</a>`}</div>`}
      <p class="muted center">Tap the ground and ${pet.name} walks there.</p>`;
  }

  const adopt = () => h`<h1>Adopt a puppy</h1><p>Pick a breed, or mix two for a mutt. Your puppy grows up as you care for it. You can change colors, ears, tail and more at any time.</p>
    <form data-form="petadopt" id="petform"><div class="preview" id="preview">${preview(Object.values(P.BREEDS)[0])}</div>
      <label for="petname">Puppy's name</label><input id="petname" name="name" maxlength="20" required>
      ${mixForm()}
      <label for="find">Breed</label>${spriteCards('breed', { picked: Object.keys(P.BREEDS)[0], grow: 0 })}<p class="stick"><button class="primary big">Adopt</button></p></form>`;

  const look = (pet, [a, b] = pet.breed.split(' x ')) => h`<h1>Customize ${pet.name}</h1><form data-form="petlook" id="petform">
    <label for="petname">Name</label><input id="petname" name="name" maxlength="20" required value="${pet.name}">
    <label for="breed">Breed (picking one resets the look below)</label><select id="breed" name="breed">${Object.keys(P.BREEDS).map((k) => h`<option ${k === a ? 'selected' : ''}>${k}</option>`)}</select>${mixForm(a, b)}
    ${spriteForm(pet.look, pet.wear)}
    <p class="stick"><button class="primary">Save look</button></p></form>`;

  const wearing = (pet, i) => pet.wear[i.kind] === i.id || pet.room === i.id || pet.decor.includes(i.id);
  function itemCard(pet, i) {
    const own = P.has(pet, i.id), on = wearing(pet, i), worn = P.WORN.includes(i.kind);
    const pic = worn ? draw(pet, { wear: { ...pet.wear, [i.kind]: i.id }, still: true }) : i.kind === 'room' ? h`<div class="swatch room-${i.id}"></div>` : h`<div class="icon">${itemSprite(i)}</div>`;
    const does = i.gives && Object.entries(i.gives).filter(([, v]) => v > 0).map(([k, v]) => `+${v} ${P.NEEDS[k][0].toLowerCase()}`).join(', ');
    return h`<div class="card center ">${pic}<b>${i.name}</b>${does ? h`<div class="muted">${does}</div>` : ''}${i.used && pet.owned[i.id] ? h`<div class="muted">You have ${pet.owned[i.id]}</div>` : ''}
      ${own && !i.used ? i.gives ? h`<div class="muted">${i.price ? 'Yours' : 'Free, always'}</div>` : h`<button class="small ${on ? 'primary' : ''}" aria-pressed="${on}" data-act="pet-equip" data-id="${i.id}">${worn ? (on ? 'Take off' : 'Put on') : i.kind === 'room' ? (on ? 'You are here' : 'Go here') : on ? 'Put away' : 'Put out'}</button>`
        : h`<button class="small" data-act="pet-buy" data-id="${i.id}" ${P.wallet(ctx.db, ctx.me) < i.price ? 'disabled' : ''} aria-label="Buy ${i.name} for ${i.price} points">${sprite('coin')} ${i.price}</button>`}</div>`;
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
      <p><a class="btn small" href="${link(ctx.me, 'scores')}">${sprite('trophy')} Game leaderboards</a></p>
      <div class="gamegrid">${Object.entries(P.GAMES).map(([id, g]) => h`<a class="card" href="${link(ctx.me, id)}" title="${g.what}"><span class="thumb">${sprite(gameArt[id])}</span><b>${g.name}</b><span class="muted">${pet.best[id] ? `${id === 'puzzle' ? 'Level' : 'Best'} ${pet.best[id]}` : 'New'}</span></a>`)}</div>`;
  }

  function scores() {
    return h`<h1>Game leaderboards</h1>${Object.entries(P.GAMES).map(([id, g]) => {
      const board = P.gameBoard(ctx.db, id), shown = board.filter((r, i) => i < 5 || r.who === ctx.me); // top five, and you
      return h`<div class="card"><div class="row between"><b>${sprite(gameArt[id])} ${g.name}</b><a class="btn small" href="${link(ctx.me, id)}">Play</a></div>
        ${shown.length ? shown.map((r) => h`<div class="row score ${r.who === ctx.me ? 'me' : ''}"><b class="rank">${r.rank === 1 ? sprite('trophy') : r.rank}</b><span class="grow">${r.who} <span class="muted">${r.dog}</span></span><b>${id === 'puzzle' ? `Level ${r.score}` : r.score}</b></div>`) : h`<p class="muted">No scores yet. Be the first.</p>`}</div>`;
    })}`;
  }

  const medals = (pet) => h`<div class="medals">${P.petBadges(pet).map((b) => h`<div class="card center"><div class="medal t${b.tier}" aria-hidden="true">${sprite(b.id)}</div><b>${b.name}</b><div>${TIERS[b.tier]}</div><div class="muted">${b.next ? `${b.value} / ${b.next} ${b.what}` : `${b.value} ${b.what}`}</div></div>`)}</div>`;
  const badgesPage = (pet) => h`<h1>Dog badges</h1><p>Every badge pays points for the shop: bronze ${P.BADGE_POINTS[0]}, silver ${P.BADGE_POINTS[1]}, gold ${P.BADGE_POINTS[2]}. Your <a href="#person/${encodeURIComponent(ctx.me)}">work badges</a> and daily logins pay in too.</p>${medals(pet)}`;

  // ---------- the dog market ----------
  const points = (n) => h`<b class="price">${sprite('coin')} ${n}</b>`;
  const dogPic = (dog, still = true) => drawDog(M.lookOf(dog), { still, ...M.lifeOf(dog) });
  const tagOf = (id) => { const own = ctx.db.owners?.[id]; return own?.who === ctx.me ? 'Yours' : own?.ask ? `${own.who} is selling` : own ? `Owned by ${own.who}` : 'Free to buy'; };
  const dogCard = (id) => { const dog = ctx.db.dogs[id], own = ctx.db.owners?.[id]; return h`<a class="card center dogcard ${own?.who === ctx.me ? 'mine' : ''}" data-name="${dog.name.toLowerCase()}" href="${link(ctx.me, `dog-${id}`)}">${dogPic(dog)}<b>${dog.name}</b><span class="muted">${M.lifeOf(dog).label || 'Age not set'}</span><span class="muted">${tagOf(id)}</span>${points(own?.ask || M.worth(ctx.db, id).price)}</a>`; };
  const offerCard = (t) => { const name = (id) => ctx.db.dogs[id].name, deal = [t.give && name(t.give), t.points && `${t.points} points`].filter(Boolean).join(' and ');
    return h`<div class="card offer">${t.give ? dogPic(ctx.db.dogs[t.give]) : sprite('coin')}${sprite('swap')}${dogPic(ctx.db.dogs[t.want])}<p>${t.to === ctx.me ? h`<b>${t.from}</b> offers ${deal} for <b>${name(t.want)}</b>` : h`You offered <b>${t.to}</b> ${deal} for <b>${name(t.want)}</b>`}</p>
      <div class="row">${t.to === ctx.me ? h`<button class="small primary" data-act="mk-answer" data-id="${t.id}" data-yes="1">Accept</button>` : ''}<button class="small" data-act="mk-answer" data-id="${t.id}">${t.to === ctx.me ? 'No thanks' : 'Take it back'}</button></div></div>`; };
  function market() {
    const own = M.ownedBy(ctx.db, ctx.me), offers = M.offersFor(ctx.db, ctx.me), rest = Object.keys(ctx.db.dogs).filter((id) => !own.includes(id)).map((id) => [id, M.worth(ctx.db, id).price]).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    return h`<h1>Dog market</h1><p>Own the dogs from the day care. Each one has a single owner. Photos, friends and visits make a dog worth more. Puppies cost more, seniors and wild dogs less.</p>
      ${offers.length ? h`<h2>Offers</h2>${offers.map(offerCard)}` : ''}
      ${own.length ? h`<h2>Your dogs (${own.length})</h2><div class="goods">${own.map(dogCard)}</div>` : ''}
      <h2>All dogs</h2><input type="search" id="find" placeholder="Search by name" aria-label="Search dogs by name"><div class="goods">${rest.map(dogCard)}</div>${rest.length ? '' : h`<p class="muted">No dogs here yet.</p>`}
      ${ctx.db.sales?.length ? h`<h2>Latest deals</h2><div class="card">${ctx.db.sales.slice(0, 10).map((s) => h`<div>${s.text}</div>`)}</div>` : ''}`;
  }
  function dogPage(id) {
    const dog = ctx.db.dogs[id];
    if (!dog) return h`<p>That dog is gone.</p>`;
    const own = ctx.db.owners?.[id], yours = own?.who === ctx.me, w = M.worth(ctx.db, id), cost = own?.ask || w.price, have = P.wallet(ctx.db, ctx.me), mineToo = M.ownedBy(ctx.db, ctx.me), out = petOf(ctx.me)?.lead === id, early = yours && now() - own.since < M.KEEP_FOR;
    const gain = yours && own.paid ? w.price - own.paid : 0;
    return h`<div class="scene room-yard still"><div class="pup" style="left:50%">${dogPic(dog, false)}</div></div>
      <div class="row between"><h1>${dog.name}</h1>${points(w.price)}</div><p class="muted">${[dog.breed || 'Day care dog', w.life.label, w.life.stage].filter(Boolean).join(' · ')}<br>${tagOf(id)}${gain ? ` · ${gain > 0 ? `up ${gain}` : `down ${-gain}`} since you got them` : ''}</p>
      ${!own || own.ask && !yours ? h`<button class="primary big" data-act="mk-buy" data-id="${id}" data-price="${cost}" ${have < cost ? 'disabled' : ''}>${have < cost ? `You need ${cost - have} more points` : `Buy for ${cost} points`}</button>` : ''}
      ${yours ? h`<div class="dos two"><button class="do ${out ? 'primary' : ''}" data-act="mk-lead" data-id="${out ? '' : id}" ${petOf(ctx.me) ? '' : 'disabled'}>${sprite('home')}${out ? 'Is out to play' : 'Play with them'}</button>
        <button class="do" data-act="mk-sell" data-id="${id}" data-price="${M.sellPrice(ctx.db, id)}" ${early ? 'disabled' : ''}>${sprite('coin')}Sell for ${M.sellPrice(ctx.db, id)}</button></div>
        ${early ? h`<p class="muted">You can sell to the day care one day after you got them. To another person, any time.</p>` : ''}${petOf(ctx.me) ? '' : h`<p class="muted"><a href="${link(ctx.me)}">Adopt your free puppy</a> first, then your day care dogs can join.</p>`}
        <form class="card" data-form="mkask" data-id="${id}"><label for="ask">Price for other people (empty: not for sale)</label><div class="row"><input id="ask" class="grow" name="ask" type="number" inputmode="numeric" min="1" max="99999" value="${own.ask}"><button class="small">Set price</button></div></form>` : ''}
      ${own && !yours ? h`<form class="card" data-form="mkoffer" data-id="${id}"><b>Make ${own.who} an offer</b><label for="give">One of your dogs</label><select id="give" name="give"><option value="">No dog</option>${mineToo.map((x) => h`<option value="${x}">${ctx.db.dogs[x].name} (worth ${M.worth(ctx.db, x).price})</option>`)}</select>
        <label for="pts">Points on top</label><input id="pts" name="points" type="number" inputmode="numeric" min="0" max="${Math.max(0, have)}"><p><button class="primary">Send offer</button></p></form>` : ''}
      ${M.offersFor(ctx.db, ctx.me).filter((t) => t.want === id || t.give === id).map(offerCard)}
      <h2>Why this price</h2><div class="card">${[['Photos and videos', w.photos], ['Dog friends', w.friends], ['Good notes with other dogs', w.notes], ['Day care visits', w.visits]].map(([label, n]) => h`<div class="row between"><span>${label}</span><b>${n}</b></div>`)}<div class="row between"><span>Age (puppies cost more, seniors less)</span><b>${w.life.label || 'Not set'}</b></div><div class="row between"><span>Energy (wild dogs cost less)</span><b>${w.energy}/5</b></div></div>
      <p><a class="btn small" href="#dog/${id}">Day care profile</a> <a class="btn small" href="#edit/${id}/sprite">Change sprite</a></p>`;
  }

  // full screen: a title bar with a way out, the page, and the section buttons at the bottom
  const soundButton = () => h`<button class="round" data-act="pet-sound" aria-pressed="${soundOn()}" aria-label="Sound">${sprite(soundOn() ? 'note' : 'mute')}</button>`;
  const frame = (title, body, { close = '#', back = '', nav = null } = {}) => h`<div class="petfull">
    <header class="pethead">${back ? h`<a class="round" href="${back}" aria-label="Back">‹</a>` : ''}<b class="grow">${title}</b>${nav === null ? '' : purse()}${soundButton()}<a class="round" href="${close}" aria-label="Close virtual dog">✕</a></header>
    <div class="petbody ${nav === '' ? 'home' : ''}">${body}</div>${nav === null ? '' : menu(nav)}</div>`;

  function view(id, sub = '') {
    const who = id ? decodeURIComponent(id) : ctx.me, pet = shown(who);
    const theirs = who === ctx.me ? {} : { close: `#person/${encodeURIComponent(who)}` };
    const yard = onShift(ctx.db, who, today());
    if (yard && pet) return frame(`${pet.name} is sleeping`, h`<div class="scene room-${pet.room} night shift-sleep"><div class="pup" style="left:50%"><span class="thought" aria-hidden="true">${sprite('moon')}</span><div class="pat">${draw(pet, { mood: 'sleep', label: `${pet.name}, asleep` })}</div></div></div>
      <p class="center">${who === ctx.me ? `You're in the ${YARDS[yard]} yard. Come back later, after you leave the yard or the day ends.` : `${who} is in the ${YARDS[yard]} yard.`}</p>`, theirs);
    if (who !== ctx.me) return frame(`${who}'s dog`, pet ? h`${scene(pet, who)}${status(pet)}${M.ownedBy(ctx.db, who).length ? h`<h2>Day care dogs</h2><div class="goods">${M.ownedBy(ctx.db, who).map(dogCard)}</div>` : ''}<h2>Dog badges</h2>${medals(pet)}` : h`<p>${who} has not adopted a virtual dog yet.</p>`, theirs);
    if (sub.startsWith('dog-')) return frame('Dog market', dogPage(sub.slice(4)), { back: link(ctx.me, 'market'), nav: 'market' });
    if (sub === 'market') return frame('Dog market', market(), { nav: sub });
    if (!pet) return frame('Virtual dog', adopt());
    if (P.GAMES[sub]) return frame(P.GAMES[sub].name, h`<div id="game"></div>`, { back: link(who, 'games') });
    const page = { games, scores, shop, closet, look, badges: badgesPage }[sub];
    return page ? frame('Virtual dog', page(sub === 'look' ? petOf(who) : pet), { nav: sub === 'scores' ? 'games' : sub }) : frame(pet.name, h`${scene(pet, who)}<div id="care">${care()}</div>`, { nav: '' });
  }

  // ---------- the living scene ----------
  const $ = (s) => document.querySelector(s);
  let pos = 50, task = 0; // a newer task cancels the older one
  async function walkTo(x, fast = 1) {
    const pup = $('#pup'), to = Math.min(84, Math.max(16, x)), mineTask = ++task;
    if (!pup) return false;
    const ms = (Math.abs(to - pos) * 42 * pace(mine()?.life)) / fast;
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
      const e = Object.assign(document.createElement('span'), { className: 'float' }); e.innerHTML = `${sprite(icon)}`;
      e.style.left = `${pos + (Math.random() * 16 - 8)}%`; e.style.animationDelay = `${i * 120}ms`;
      s.append(e); setTimeout(() => e.remove(), 1500 + i * 120);
    }
  }
  const thing = (icon, x) => { const e = Object.assign(document.createElement('span'), { className: 'thing' }); e.innerHTML = `${icon}`; e.style.left = `${x}%`; $('#scene')?.append(e); return e; };

  async function fetchToy(icon) {
    const home = pos, to = pos > 50 ? 16 + Math.random() * 14 : 70 + Math.random() * 14, e = thing(icon, home);
    await wait(40);
    e.style.left = `${to}%`; e.classList.add('thrown');
    await wait(500);
    const ok = await walkTo(to, 2);
    if (ok) { const ms = Math.abs(home - to) * 21; e.style.transition = `left ${ms}ms linear`; e.style.left = `${home}%`; if (await walkTo(home, 2)) { float('heart', 2); play('bark'); perform('jump', 700); } }
    e.remove();
  }
  async function eatIt(icon) {
    const e = thing(icon, pos + ($('#pup')?.classList.contains('flip') ? -13 : 13));
    await perform('eat', 1300);
    e.remove(); float('heart');
  }
  function bathe() {
    const s = $('#scene');
    s?.querySelectorAll('.bubble').forEach((b) => b.remove());
    let left = 9;
    for (let i = 0; s && i < left; i++) {
      const b = Object.assign(document.createElement('button'), { className: 'bubble' }); b.innerHTML = `${sprite('bubble')}`;
      b.setAttribute('aria-label', 'Pop the bubble');
      b.style.left = `${pos - 16 + (i % 3) * 13 + Math.random() * 5}%`; b.style.bottom = `${8 + Math.floor(i / 3) * 14}%`;
      b.onclick = (ev) => { ev.stopPropagation(); play('pop'); b.remove(); if (--left === 0) { float('sparkle', 5); perform('spin', 800); } };
      s.append(b);
    }
  }

  let drawn = '';
  function refresh(pressed) {
    const pet = mine(), box = $('#care');
    if (!box) return;
    box.innerHTML = care();
    if (pressed) box.querySelector(`[data-act="${pressed.dataset.act}"]${pressed.dataset.id ? `[data-id="${pressed.dataset.id}"]` : ''}`)?.focus({ preventScroll: true }); // the redraw replaced the button
    $('#purse').outerHTML = purse();
    $('#messes').innerHTML = h`${messes(pet)}`;
    $('#scene').classList.toggle('night', P.isAsleep(pet, now()));
    const [low, value] = lowest(pet);
    $('#thought').innerHTML = P.isAsleep(pet, now()) ? `${sprite('moon')}` : value < 40 ? `${sprite(low)}` : '';
    $('#thought').style.top = `${62 - 56 * scaleOf(pet.look, growOf(pet))}%`; // just above the head, whatever the size
    const key = `${mood(pet)} ${Math.round(growOf(pet) * 50)}`; // redraw only on a visible change, so animations don't restart
    if (key !== drawn) { drawn = key; $('#pup .pat').innerHTML = inPat(pet); }
  }

  function mountScene(own) {
    const s = $('#scene'), pup = $('#pup'), others = [...s.querySelectorAll('.pal')];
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
      const pet = own && mine(), friend = others[Math.floor(Math.random() * others.length)];
      if (friend && !calm() && !document.hidden && !s.classList.contains('night')) wander(friend);
      if (calm() || document.hidden || [...pup.classList].some((c) => c === 'walk' || c.startsWith('t-')) || s.querySelector('.thing,.bubble') || s.classList.contains('night') || (own && !pet)) return;
      if (Math.random() < 0.65) walkTo(16 + Math.random() * 68); else perform(['paw', 'speak', 'beg'][Math.floor(Math.random() * 3)]);
    }, 4500);
  }

  // a day care dog strolls about on its own
  async function wander(el) {
    const from = parseFloat(el.style.left), to = 14 + Math.random() * 72, ms = Math.abs(to - from) * 55 * el.dataset.pace;
    if (el.classList.contains('walk')) return;
    el.classList.toggle('flip', to < from); el.classList.add('walk');
    el.style.transition = `left ${ms}ms linear`; el.style.left = `${to}%`;
    await wait(ms); el.classList.remove('walk');
  }

  // after the page is drawn
  function mount() {
    const [page, id, sub] = location.hash.slice(1).split('/');
    if (page !== 'pet') return;
    if ($('#scene')) mountScene(!!$('#care'));
    if ($('#game')) playGame($('#game'), sub, { pet: mine(), draw, go, now, asleep: P.isAsleep(mine(), now()), back: link(ctx.me) });
    const form = $('#petform');
    if (form?.dataset.form === 'petlook') mountSprite(form, (b) => [b], petOf(ctx.me).wear);
    else if (form) mountMix(form, (b) => [b], (look) => { $('#preview').innerHTML = preview(look); });
  }

  const actions = {
    'pet-sound'(b) { setSound(!soundOn()); b.outerHTML = soundButton(); },
    'pet-pal'(b) { const el = b.parentElement; if (P.isAsleep(mine(), now())) return ctx.toast('Shh, sleeping'); go('love', now()); play('bark'); el.classList.add('t-happy'); setTimeout(() => el.classList.remove('t-happy'), 900); refresh(); },
    'pet-tray'(b) { play('tap'); tray = tray === b.dataset.id ? '' : b.dataset.id; refresh(b); },
    'pet-love'(b) {
      if (P.isAsleep(mine(), now())) return ctx.toast('Shh, sleeping');
      go('love', now()); play('love'); float('heart', 3); perform('happy', 700);
      if (b.closest('#care')) refresh(b); else refresh();
    },
    'pet-use'(b) {
      const it = P.ITEMS[b.dataset.id];
      go('use', it.id, now());
      refresh(b);
      if (it.kind === 'toy') { play('throw'); fetchToy(itemSprite(it)); } else if (it.kind === 'groom') { play('drink'); bathe(); } else { play(it.kind === 'drink' ? 'drink' : 'eat'); eatIt(itemSprite(it)); }
    },
    'pet-trick'(b) {
      go('trick', b.dataset.id, now());
      refresh(b); perform(b.dataset.id, { dance: 2000, roll: 1450 }[b.dataset.id] || 1100);
      play({ speak: 'bark', jump: 'jump', flip: 'jump', spin: 'spin', roll: 'spin', dance: 'win' }[b.dataset.id] || 'love');
      if (b.dataset.id === 'speak') float('woof');
    },
    'pet-scoop'() { go('scoop', now()); play('pop'); float('sparkle', 3); refresh(); },
    'pet-sleep'(b) { const on = !P.isAsleep(mine(), now()); if (on) { task++; $('#pup').classList.remove('walk'); } go('sleep', on, now()); play(on ? 'sleep' : 'wake'); refresh(b); },
    'pet-shelf'(b) { play('tap'); shelf = b.dataset.id; redraw(b); },
    'pet-buy'(b) { const it = P.ITEMS[b.dataset.id]; go('buy', it.id, now()); if (!cheered) { play('coin'); ctx.toast(`${it.name} is yours`); } redraw(b); },
    'pet-equip'(b) { go('equip', b.dataset.id, now()); play('pop'); redraw(b); },
    'pet-random'(b) {
      const form = b.closest('form'), any = (list) => list[Math.floor(Math.random() * list.length)], looks = Object.values(P.BREEDS);
      fill(form, { ...Object.fromEntries(Object.keys(looks[0]).map((k) => [k, any(looks)[k]])), ...any(M.COLORS) }); // each part from a different breed
      play('spin'); showLook(form, form.dataset.form === 'petlook' ? petOf(ctx.me).wear : {}, true);
    },
    async 'mk-buy'(b) {
      const { id, price } = b.dataset, name = ctx.db.dogs[id].name;
      if (!confirm(`Buy ${name} for ${price} points?`)) return;
      if (await ctx.save((x) => M.buyDog(x, ctx.me, id, Number(price), now()), `bought ${name}`, `${name} is yours`)) play('sold'); else play('no');
      ctx.render();
    },
    async 'mk-sell'(b) {
      const { id, price } = b.dataset, name = ctx.db.dogs[id].name;
      if (!confirm(`Sell ${name} back to the day care for ${price} points?`)) return;
      if (await ctx.save((x) => M.sellDog(x, ctx.me, id, Number(price), now()), `sold ${name}`, `Sold ${name}`)) play('coin'); else play('no');
      ctx.render();
    },
    async 'mk-answer'(b) {
      const yes = !!b.dataset.yes;
      if (yes && !confirm('Accept this trade? It cannot be undone.')) return;
      if (await ctx.save((x) => M.answerTrade(x, ctx.me, b.dataset.id, yes, now()), 'answered an offer', yes ? 'Deal!' : 'Offer removed')) play(yes ? 'sold' : 'tap');
      ctx.render();
    },
    'mk-lead'(b) { go('lead', b.dataset.id, now()); play('bark'); if (b.dataset.id) location.hash = link(ctx.me); else ctx.render(); },
  };
  function redraw(b) { ctx.render(); document.querySelector(`#app [data-act="${b.dataset.act}"][data-id="${b.dataset.id}"], #app [data-id="${b.dataset.id}"]`)?.focus({ preventScroll: true }); }

  const forms = {
    async mkask(f, form) {
      const price = Number(f.get('ask'));
      if (await ctx.save((x) => M.askFor(x, ctx.me, form.dataset.id, price), 'set a price', price ? `For sale for ${price}` : 'Not for sale')) play('coin');
      ctx.render();
    },
    async mkoffer(f, form) {
      if (await ctx.save((x) => M.offerTrade(x, ctx.me, { want: form.dataset.id, give: f.get('give'), points: Number(f.get('points')) }, now()), 'made an offer', 'Offer sent')) play('sold');
      ctx.render();
    },
    petadopt(f) { go('adopt', { name: f.get('name'), breed: f.get('breed'), mix: f.get('mix'), pup: f.get('pup') || 0 }, now()); play('win'); ctx.toast(`Welcome home, ${mine().name}!`); ctx.render(); scrollTo(0, 0); },
    petlook(f, form) { go('customize', { name: f.get('name'), breed: f.get('breed'), mix: f.get('mix'), look: readLook(form) }, now()); ctx.toast('Saved'); location.hash = link(ctx.me); },
  };
  return { view, mount, tabs, actions, forms };
}
