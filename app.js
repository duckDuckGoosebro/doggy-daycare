import * as L from './logic.js';
import { h } from './html.js';
import { ops as petRules, wallet, checkLook } from './pet.js';
import { petUI, spriteForm, mountSprite, mixForm, spriteCards, readLook } from './pet-ui.js';
import { lookOf, lifeOf, ageText, guessParents, ownerOf, worth } from './market.js';
import { drawDog } from './dog-art.js';
import { yardScreen, mountYards } from './yard3d.js';
import { githubStore, demoStore, lock, unlock, userId, gh, canWrite } from './store.js';

const $ = (s, el = document) => el.querySelector(s);
const app = $('#app'), bar = $('#bar'), sheet = $('#sheet');
let shownPhotos = 30, users = null, store = null, me = null, db = L.empty(), timer = null, busy = false, saves = 0, shown = '';

// one simple drawing per achievement
const medalArt = {
  regular: h`<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1.5 1.5M16.5 16.5 18 18M18 6l-1.5 1.5M7.5 16.5 6 18"/>`,
  streak: h`<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 0-4 1-6 2-9.500z"/>`,
  profiles: h`<ellipse cx="6" cy="10" rx="1.5" ry="2"/><ellipse cx="10" cy="6.500" rx="1.5" ry="2"/><ellipse cx="14" cy="6.500" rx="1.5" ry="2"/><ellipse cx="18" cy="10" rx="1.5" ry="2"/><path d="M12 11c3 0 5 4 5 6s-2 2.500-5 1c-3 1.500-5 1-5-1s2-6 5-6z"/>`,
  moves: h`<path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500"/>`,
  photos: h`<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>`,
  notes: h`<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>`,
  tips: h`<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.5.5.5 1 .5 1h6s0-.5.5-1A6 6 0 0 0 12 3z"/>`,
  energy: h`<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>`,
  training: h`<path d="M2 9l10-5 10 5-10 5zM6 11.500V17c3 2.500 9 2.500 12 0v-5.500M22 9v6"/>`,
};
const TIERS = ['Locked', 'Bronze', 'Silver', 'Gold'];
const medal = (a) => h`<div class="medal t${a.tier}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${medalArt[a.id]}</svg></div>`;
const badges = (who) => {
  const list = L.achievements(db, who), got = list.filter((a) => a.tier);
  return h`<h2>Achievements</h2><p><b>${L.points(db, who)} points</b> · ${got.length} of ${list.length} earned</p>
    <div class="medals">${list.map((a) => h`<div class="card center">${medal(a)}<b>${a.name}</b><div>${TIERS[a.tier]}</div><div class="muted">${a.next ? `${a.value} / ${a.next} ${a.what}` : `${a.value} ${a.what}`}</div></div>`)}</div>`;
};

const icon = {
  cube: h`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/></svg>`,
  start: h`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M7 14a5 5 0 0 1 10 0M3 17h18M6 20h12M12 3v3M4 8l2 2M20 8l-2 2M2 14h2M20 14h2"/></svg>`,
  day: h`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M11 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4M3 9h16M7 2v4M15 2v4M7 13h2M12 13h1M7 16h2"/><circle cx="17" cy="17" r="5"/><path d="M17 15v2l1.5 1"/></svg>`,
  add: h`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><ellipse cx="4" cy="10" rx="1.6" ry="2.2"/><ellipse cx="8.5" cy="5.5" rx="1.7" ry="2.4"/><ellipse cx="14" cy="5.5" rx="1.7" ry="2.4"/><ellipse cx="18.5" cy="10" rx="1.6" ry="2.2"/><path d="M13 19c-2-1-6 2-7-1-.6-3 3-6.5 5.5-6.5 2 0 4 1.5 5 3.5M18 16v6M15 19h6"/></svg>`,
  view: h`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M11 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v7M7 14l1 1 2-2M7 18l1 1 2-2M12 14h2"/><circle cx="17" cy="17" r="3.5"/><path d="m20 20 2.5 2.5M9 9c1-3 3-3 4 0 0 1-4 1-4 0ZM8 6h.1M11 5h.1M14 6h.1"/></svg>`,
};

function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg; t.className = bad ? 'bad' : '';
  clearTimeout(t.timer); t.timer = setTimeout(() => (t.textContent = ''), bad ? 7000 : 2500);
}

async function save(change, message, ok = 'Saved') {
  flushPet(); // first, so this save's answer already includes the dog
  busy = true; saves++; toast('Saving…');
  try {
    const had = L.achievements(db, me);
    adopt(await store.update(change, `${me}: ${message}`));
    toast(unlocked(had) || ok);
    return true;
  }
  catch (e) { toast(e.message, true); return false; }
  finally { busy = false; }
}

const unlocked = (had) => {
  const won = L.achievements(db, me).filter((a, i) => a.tier > had[i].tier);
  return won.length ? `🏆 Unlocked: ${won.map((a) => `${a.name} (${TIERS[a.tier]})`).join(', ')}` : '';
};

// once per person per day, however often the app is opened
let counted = '';
function dailyLogin() {
  const date = L.today(), who = me, key = `${who} ${date}`;
  if (counted === key) return;
  counted = key;
  const fresh = !db.logins?.[who]?.includes(date);
  if (!fresh && db.people?.[who]) return;
  const had = L.achievements(db, who);
  saves++;
  store.update((x) => { (x.people ||= {})[who] ||= {}; L.dailyLogin(x, who, date); }, `${who}: daily login`) // people: so the training report lists everyone
    .then((next) => { adopt(next); saves++; if (fresh && me === who) toast(unlocked(had) || '+10 points for logging in today'); sync(); }) // sync redraws the new points
    .catch((e) => { counted = ''; toast(e.message, true); });
}

// ---------- virtual dog: shown at once, saved in batches, because every save is a commit and GitHub limits those ----------
let petOps = [], petTimer = 0, petSending = null;
const replay = (x, list) => { for (const [who, op, ...args] of list) try { petRules[op](x, who, ...args); } catch { /* no longer possible, e.g. the points were spent on another phone */ } };
// take a saved copy, and put back what this phone has not saved yet
function adopt(next) {
  db = petOps.length ? { ...next, pets: structuredClone(next.pets || {}) } : next;
  replay(db, petOps);
}
function petAct(op, ...args) {
  if (L.onShift(db, me, L.today())) { render(); throw new Error('Your puppy is sleeping while you are in a yard. Come back later'); }
  const next = { ...db, pets: { ...db.pets, [me]: structuredClone(db.pets?.[me]) } }, out = petRules[op](next, me, ...args); // throws before anything is kept
  db = next; saves++;
  petOps.push([me, op, ...args]);
  const soon = ['adopt', 'customize', 'buy', 'lead', 'finish'].includes(op);
  if (soon || !petTimer) { clearTimeout(petTimer); petTimer = setTimeout(flushPet, soon ? 3000 : 60000); }
  return out;
}
function flushPet() {
  clearTimeout(petTimer); petTimer = 0;
  if (!petOps.length || petSending) return petSending;
  const list = [...petOps];
  saves++;
  return petSending = store.update((x) => replay(x, list), `${list[0][0]}: virtual dog`)
    .then((next) => { petOps = petOps.slice(list.length); petSending = null; saves++; adopt(next); if (petOps.length && !petTimer) petTimer = setTimeout(flushPet, 60000); })
    .catch((e) => { petSending = null; toast(e.message, true); }); // kept, and tried again by sync
}
const pet = petUI({ get db() { return db; }, get me() { return me; }, act: petAct, save, toast, render: () => render() });

// background saves (watch progress): no "Saving" pop-up
function quiet(change, message) {
  flushPet();
  saves++;
  store.update(change, `${me}: ${message}`).then((next) => { adopt(next); saves++; }).catch((e) => toast(e.message, true));
}
function report(v) {
  if (!me || L.isOwner(me) || !v.played.length) return;
  const ranges = Array.from({ length: v.played.length }, (_, i) => [v.played.start(i), v.played.end(i)]);
  v.reported = Date.now();
  quiet((x) => L.watch(x, me, v.dataset.training, ranges, v.duration), 'watch progress');
}
const reportAll = () => app.querySelectorAll('video[data-training]').forEach(report);

const dogs = () => Object.values(db.dogs).sort((a, b) => a.name.localeCompare(b.name));
const name = (id) => db.dogs[id]?.name || '?';
const when = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const avatar = (d, cls = '') => d.photo
  ? h`<img class="avatar ${cls}" data-media="${JSON.stringify(d.photo)}" alt="${d.name}">`
  : h`<span class="avatar ${cls}" aria-hidden="true">${d.id ? drawDog(lookOf(d), { still: true, ...lifeOf(d) }) : d.name[0].toUpperCase()}</span>`; // a dog without a photo shows its sprite
const media = (m, training) => !m ? '' : m.type.startsWith('video')
  ? h`<video class="media" controls playsinline data-media="${JSON.stringify(m)}" data-training="${training}"></video>`
  : h`<img class="media" alt="" data-media="${JSON.stringify(m)}">`;
const person = (who) => h`<a href="#person/${encodeURIComponent(who)}">${who}</a>`;
const marks = (d) => h`${d.noSmalls ? h`<span class="tag warn">No Smalls</span>` : ''}${d.avoid.length ? h`<span class="tag warn">Not with ${d.avoid.map(name).join(', ')}</span>` : ''}`;
const meterBox = (y) => {
  const e = L.yardEnergy(db, L.today(), y);
  return h`<div class="row between"><b class="${e.label === 'Chaotic' ? 'warn' : ''}">Energy: ${e.label}</b><span class="muted">${e.count ? e.avg.toFixed(1) + ' / 5' : ''}</span></div><meter min="0" max="5" low="2.5" high="3.5" optimum="1" value="${e.avg}">${e.avg}</meter>`;
};
// every staff member in a yard right now
const whosWhere = () => {
  const d = L.day(db, L.today()), here = d && !d.ended ? Object.entries(d.staff) : [];
  return here.length ? h`<div class="card"><b>Who's where</b>${here.map(([who, y]) => h`<div class="row between">${who === me ? h`<span>${who} (you)</span>` : person(who)}<span class="tag">${L.YARDS[y]}</span></div>`)}</div>` : '';
};
// only Austin sees these
const alertCards = () => !L.isOwner(me) ? '' : L.moveAlerts(db).map((a) => h`<div class="card alert" role="alert"><b class="warn">⚠ ${name(a.dog)} was moved ${a.moves.length} times this week</b>
  ${a.moves.slice(0, 5).map((m) => h`<div class="muted">${m.who}: ${L.YARDS[m.from]} → ${L.YARDS[m.to]} · "${m.why}"</div>`)}
  <div class="row"><a class="btn small" href="#dog/${a.dog}">Open profile</a><button class="small" data-act="seen" data-dog="${a.dog}">Got it</button></div></div>`);
// after a move that puts a dog over the limit, tell the person who made it
const managerCheck = (id) => {
  const n = L.weekMoves(db, id).length;
  if (n < L.MOVE_LIMIT) return;
  sheet.innerHTML = h`<h2>Talk to a manager</h2><p><b>${name(id)}</b> has been moved ${n} times this week.</p>${L.isOwner(me) ? '' : h`<p class="muted">Austin has been alerted.</p>`}<button type="button" class="primary" data-act="close">OK</button>`;
  sheet.showModal();
};
const dogTag = (id, cls = '') => h`<a class="tag ${cls}" href="#dog/${id}">${name(id)}</a>`;
const options = (entries, sel) => entries.map(([v, label]) => h`<option value="${v}" ${String(v) === String(sel) ? 'selected' : ''}>${label}</option>`);
const picks = (field, chosen = [], skip) => {
  const list = dogs().filter((d) => d.id !== skip);
  return h`<div class="picks">${list.length ? list.map((d) => h`<label class="check"><input type="checkbox" name="${field}" value="${d.id}" ${chosen.includes(d.id) ? 'checked' : ''}>${d.name}</label>`) : h`<p class="muted">No other dogs yet</p>`}</div>`;
};
const findDog = h`<input type="search" id="find" placeholder="Search by name" aria-label="Search dogs by name">`; // hides every [data-name] around it that does not match
const eventList = (list) => list.length
  ? list.map((e) => h`<div class="card"><b>${person(e.who)}</b> ${e.text}<div class="muted">${when(e.at)}</div></div>`)
  : h`<p class="muted">Nothing yet.</p>`;

// only download what is near the screen, so a dog can have any number of photos
const lazy = new IntersectionObserver((seen) => {
  for (const { isIntersecting, target: el } of seen) {
    if (!isIntersecting) continue;
    lazy.unobserve(el);
    store.url(JSON.parse(el.dataset.media)).then((u) => (el.src = u)).catch(() => (el.alt = 'Could not load'));
  }
}, { rootMargin: '400px' });
function loadMedia() {
  lazy.disconnect();
  for (const el of document.querySelectorAll('[data-media]:not([src])')) lazy.observe(el);
}

// ---------- screens ----------
const dogville = h`<div class="dogville"><img src="assets/dogville.jpg" alt="Dogville logo"><span>Dogville on Barbur · Portland, OR</span></div>`;
const hero = h`<img class="hero" src="assets/austins.jpg" alt="Austin's day care tracker, with four dogs">`;

// game look or the old one, for this phone only
const oldLook = () => localStorage.getItem('look') === 'old';
const dress = () => document.body.classList.toggle('pixel', !oldLook());
dress();
const lookSetting = () => h`<h2>App look</h2><div class="looks" role="group" aria-label="App look">${[['', 'Game look'], ['old', 'Old look']].map(([v, label]) => h`<button type="button" data-act="look" data-look="${v}" aria-pressed="${(v === 'old') === oldLook()}">${label}</button>`)}</div>`;

const views = {
  home() {
    const started = L.day(db, L.today());
    return h`${hero}
      ${alertCards()}
      ${started ? h`<a class="big" href="#day">${icon.day}View day</a>` : h`<button class="big" data-act="start">${icon.start}Start day</button>`}
      ${whosWhere()}
      <a class="big" href="#new">${icon.add}Create new dog</a>
      <a class="big" href="#dogs">${icon.view}View dogs</a>
      <button class="dogville" data-act="menu" aria-haspopup="dialog"><img src="assets/dogville.jpg" alt=""><span>Dogville on Barbur · Portland, OR<b>☰ Menu</b></span></button>`;
  },

  day() {
    const date = L.today(), d = L.day(db, date);
    if (!d) return h`<h1>Today</h1><p>The day has not been started yet.</p><button class="big" data-act="start">${icon.start}Start day</button>${pastDays()}`;
    if (d.ended) return recapView(date);
    const mine = d.staff[me], out = dogs().filter((x) => !d.dogs[x.id]), tips = L.suggestions(db, date);
    return h`<h1>Today</h1><p class="muted">Started by ${d.startedBy}</p>
      <a class="big" href="#yards">${icon.cube}3D view</a>
      ${alertCards()}
      ${whosWhere()}
      <p><button class="big primary" data-act="arrive">Check in a dog</button></p>
      <h2>What yard are you in?</h2>
      <div class="row">${Object.entries(L.YARDS).map(([y, label]) => h`<button class="${mine === y ? 'primary' : ''}" aria-pressed="${mine === y}" data-act="join" data-yard="${y}">${label}${d.open.includes(y) ? '' : ' (open it)'}</button>`)}
      ${mine ? h`<button class="small" data-act="leave">I left</button>` : ''}</div>
      ${tips.length ? h`<h2>Suggested moves</h2>${tips.map((s) => h`<div class="card"><b>${name(s.id)}</b>: ${L.YARDS[s.from]} → ${L.YARDS[s.to]}
        <div class="muted">${[...s.why, ...s.here.filter((w) => w.startsWith('⚠'))].join(' · ')}</div>
        <button class="small" data-act="move" data-dog="${s.id}" data-to="${s.to}">Move…</button></div>`)}` : ''}
      ${d.open.map((y) => {
        const here = dogs().filter((x) => d.dogs[x.id] === y), staff = Object.keys(d.staff).filter((s) => d.staff[s] === y);
        return h`<section class="card ${mine === y ? 'mine' : ''}">
          <div class="row between"><h2>${L.YARDS[y]} · ${here.length} dog${here.length === 1 ? '' : 's'}</h2><button class="small" data-act="checkin" data-yard="${y}">+ Add dog</button></div>
          <p class="muted">${L.YARD_HINT[y]}</p>
          ${meterBox(y)}
          <p>${staff.length ? h`Staff: <b>${staff.map((s, i) => h`${i ? ', ' : ''}${person(s)}`)}</b>` : h`<span class="warn">No staff assigned</span>`}</p>
          ${here.map((x) => {
            const clash = here.filter((o) => (L.friendship(db, x.id, o.id) ?? 100) < 40 && o.id !== x.id);
            return h`<div class="row">${avatar(x)}<a class="grow" href="#dog/${x.id}"><b>${x.name}</b><div><span class="tag">Energy ${L.energyOf(x)}/5</span>${marks(x)}</div>${x.allergies ? h`<div class="warn">Allergy: ${x.allergies}</div>` : ''}${x.lays ? h`<div class="muted">Likes to lie down</div>` : ''}${clash.length ? h`<div class="warn">⚠ With ${clash.map((c) => c.name).join(', ')}</div>` : ''}</a>
              <button class="small" data-act="move" data-dog="${x.id}">Move</button>
              ${out1(d, x.id)}
              <button class="small" data-act="gohome" data-dog="${x.id}">Went home</button></div>`;
          })}
        </section>`;
      })}
      ${out.length ? h`<p class="muted">${out.length} dog${out.length === 1 ? '' : 's'} not checked in.</p>` : ''}
      <button class="big" data-act="rate">How did two dogs get along?</button>
      <button class="big" data-act="note">Add a note about a dog</button>
      <a class="big" href="#recap">See today's recap</a>
      <button class="big primary" data-act="end">End day</button>
      <h2>Live updates</h2>${eventList(db.events.filter((e) => L.today(new Date(e.at)) === date).slice(0, 40))}`;
  },

  yards: () => yardScreen(),
  recap: (date) => recapView(date || L.today()),
  calendar: (arg) => calendarView(arg),

  dogs() {
    return h`<h1>Dogs (${dogs().length})</h1>${findDog}
      <p><a class="btn" href="#pet/${encodeURIComponent(me)}/market">Buy, sell and trade dogs</a></p>
      ${dogs().length ? dogs().map((d, i) => h`<a class="card row" data-name="${d.name.toLowerCase()}" href="#dog/${d.id}"><b class="rank">${i + 1}</b>${avatar(d)}<span class="grow"><b>${d.name}</b><div class="muted">${[d.breed, L.yardsOf(d).map((y) => L.YARDS[y]).join(', ')].filter(Boolean).join(' · ')}</div>${marks(d)}${d.createdBy ? h`<div class="muted">Created by ${d.createdBy}</div>` : ''}</span><span class="tag">${ownerOf(db, d.id) || `${worth(db, d.id).price} pts`}</span></a>`)
        : h`<p>No dogs yet.</p>`}
      <a class="big" href="#new">${icon.add}Create new dog</a>`;
  },

  leaders() {
    return h`<h1>Leaderboard</h1><p><a class="btn" href="#pet/${encodeURIComponent(me)}/scores">Game leaderboards</a></p>${L.leaderboard(db).map((r) => h`<a class="card row ${r.who === me ? 'mine' : ''}" href="#person/${encodeURIComponent(r.who)}"><b class="rank">${['🥇', '🥈', '🥉'][r.rank - 1] || r.rank}</b>${avatar({ name: r.who, photo: db.people?.[r.who]?.photo })}<span class="grow"><b>${r.who}</b><div class="muted">${r.badges} badge${r.badges === 1 ? '' : 's'}</div></span><b>${r.points} pts</b></a>`)}`;
  },
  person(id) {
    const who = decodeURIComponent(id || ''), p = db.people?.[who] || {};
    const line = (label, value) => value ? h`<p><b>${label}:</b> ${value}</p>` : '';
    return h`${pet.tabs(who, 'profile')}<div class="row">${avatar({ name: who || '?', photo: p.photo }, 'large')}<div class="grow"><h1>${who}</h1><div class="muted">${p.pronouns}</div></div></div>
      ${(() => { const given = L.timeouts(db).filter((t) => t.by === who); return given.length ? h`<p><b>Time outs given:</b> ${given.length} (${tallyBy(given, 'dog').map(([id, n]) => h`<a class="tag" href="#dog/${id}">${name(id)} ${n}×</a>`)})</p>` : ''; })()}
      <div class="card">${p.bio || p.pets || p.favorite ? h`${line('Bio', p.bio)}${line('My pets', p.pets)}${line('Favorite thing at work', p.favorite)}` : h`<p class="muted">Nothing here yet.</p>`}</div>
      ${badges(who)}
      ${who === me ? h`<h2>Edit my profile</h2><form data-form="profile">
        <label for="pic">Profile picture</label><input id="pic" type="file" name="file" accept="image/*">
        <label for="pronouns">Pronouns</label><input id="pronouns" name="pronouns" value="${p.pronouns}" maxlength="40">
        <label for="bio">Bio</label><textarea id="bio" name="bio" rows="3" maxlength="500">${p.bio}</textarea>
        <label for="pets">My pets</label><textarea id="pets" name="pets" rows="2" maxlength="300">${p.pets}</textarea>
        <label for="favorite">Favorite thing at work</label><input id="favorite" name="favorite" value="${p.favorite}" maxlength="200">
        <p><button class="primary">Save profile</button></p></form>${lookSetting()}<p class="muted">Only changes this device.</p>` : ''}`;
  },

  pet: (id, sub) => pet.view(id, sub),

  training(id) {
    const list = db.training || [];
    if (!id) return h`<h1>Employee training</h1>
      ${L.isOwner(me) ? h`<form class="card" data-form="training"><b>Post new training</b>
        <label for="title">Title</label><input id="title" name="title" required maxlength="120">
        <label for="text">Written instructions (optional with a video)</label><textarea id="text" name="text" rows="3"></textarea>
        <label for="file">Video or photo (25 MB max)</label><input id="file" type="file" name="file" accept="image/*,video/*">
        <p><button class="primary">Post training</button></p></form>` : ''}
      ${list.length ? list.map((t) => h`<a class="card row" href="#training/${t.id}"><span class="grow"><b>${t.title}</b><div class="muted">${status(t, t.views[me])}</div></span></a>`) : h`<p>No training posted yet.</p>`}`;
    const t = list.find((x) => x.id === id);
    if (!t) return h`<p>Training not found.</p>`;
    const staff = [...new Set([...Object.keys(db.people || {}), ...Object.keys(t.views)])].filter((w) => !L.isOwner(w)).sort();
    return h`<h1>${t.title}</h1><p class="muted">Posted by ${t.by} · ${when(t.at)}</p>
      ${t.text ? h`<div class="card" style="white-space:pre-wrap">${t.text}</div>` : ''}${media(t.media, t.id)}
      ${L.isOwner(me) ? h`<h2>Who has done it</h2>${staff.length ? staff.map((w) => h`<div class="card"><b>${person(w)}</b><div class="${t.views[w]?.ack ? 'muted' : 'warn'}">${status(t, t.views[w])}</div></div>`) : h`<p class="muted">No staff have logged in yet.</p>`}`
        : h`<p class="muted">${status(t, t.views[me])}</p>${t.views[me]?.ack ? '' : h`<button class="big" data-act="ack" data-id="${t.id}">I have watched / read this</button>`}`}
      <h2>Comments</h2>${t.comments.map((c) => h`<div class="card"><b>${person(c.by)}</b> <span class="muted">${when(c.at)}</span><div>${c.text}</div></div>`)}
      <form data-form="comment" data-id="${t.id}"><label for="c">Add a comment</label><textarea id="c" name="text" rows="2" required></textarea><p><button class="primary">Comment</button></p></form>`;
  },

  new: () => dogForm(),
  edit: (id) => dogForm(db.dogs[id]), // #edit/<dog>/sprite opens at the sprite

  dog(id) {
    const d = db.dogs[id];
    if (!d) return h`<p>Dog not found.</p>`;
    const photos = db.photos.filter((p) => p.dogs.includes(id));
    const helpers = [...new Set((d.history || []).map((e) => e.who))].filter((w) => w !== d.createdBy);
    const together = [...new Set(photos.flatMap((p) => p.dogs))].filter((x) => x !== id);
    const meters = dogs().map((o) => [o, o.id === id ? null : L.friendship(db, id, o.id)]).filter(([, f]) => f !== null).sort((a, b) => b[1] - a[1]);
    return h`<div class="row">${avatar(d, 'large')}<div class="grow"><h1>${d.name}</h1><div class="muted">${[[d.color, d.breed].filter(Boolean).join(' '), lifeOf(d).label || d.age, lifeOf(d).stage, d.size === 'small' ? 'Small' : d.size === 'large' ? 'Large' : 'Medium'].filter(Boolean).join(' · ')}</div></div></div>
      <div class="card row dogcard">${drawDog(lookOf(d), lifeOf(d))}<span class="grow"><b>Their game sprite</b><div class="muted">${[lifeOf(d).stage, lifeOf(d).label].filter(Boolean).join(', ') || 'Add their age to draw them at the right age'}</div><a class="btn small" href="#edit/${id}/sprite">Change sprite</a></span></div>
      ${d.createdBy ? h`<p>Created by <b>${person(d.createdBy)}</b> <span class="muted">${when(d.createdAt)}</span>${helpers.length ? h`<br>Added to by ${helpers.map((w, i) => h`${i ? ', ' : ''}<b>${person(w)}</b>`)}` : ''}</p>` : ''}
      <p><span class="tag">Energy ${L.energyOf(d)}/5</span>${L.yardsOf(d).map((y) => h`<span class="tag">Does well in ${L.YARDS[y]}</span>`)}${d.best ? h`<span class="tag"><b>★ BEST in ${L.YARDS[d.best]}</b></span>` : ''}${d.shy ? h`<span class="tag">Shy</span>` : ''}${d.noSmalls ? h`<span class="tag warn">Can't go into Smalls</span>` : ''}${d.lays ? h`<span class="tag">Likes to lie down</span>` : ''}</p>
      <p><button class="small primary" data-act="best" data-dog="${id}">★ Find their BEST yard</button></p>
      <div class="card">${d.allergies ? h`<p class="warn">Allergies: ${d.allergies}</p>` : h`<p>No allergies listed</p>`}${d.tricks ? h`<p><b>Tricks:</b> ${d.tricks}</p>` : ''}${d.notes ? h`<p><b>Notes:</b> ${d.notes}</p>` : ''}</div>
      <a class="btn" href="#edit/${id}">Edit profile</a>
      <div class="card row between"><span><b>${ownerOf(db, id) ? `Owned by ${ownerOf(db, id)}` : 'No owner yet'}</b><div class="muted">Worth ${worth(db, id).price} points</div></span><a class="btn small" href="#pet/${encodeURIComponent(me)}/dog-${id}">${ownerOf(db, id) === me ? 'Play, sell or trade' : ownerOf(db, id) ? 'Make an offer' : `Buy ${d.name}`}</a></div>
      <h2>Energy: ${L.energyOf(d)}/5</h2><p class="muted">How are they with you? Most votes wins.</p>
      <div class="row">${[1, 2, 3, 4, 5].map((v) => h`<button class="small ${d.votes?.[me] === v ? 'primary' : ''}" aria-pressed="${d.votes?.[me] === v}" data-act="vote" data-dog="${id}" data-level="${v}">${v}</button>`)}</div>
      <p class="muted">1 very mellow, 3 balanced, 5 wild</p>
      <p>${Object.entries(L.energyVotes(d)).map(([w, v]) => h`<span class="tag">${w}: ${v}</span>`)}</p>
      ${dogHistory(id)}
      <h2>Friends</h2><p>${d.friends.length ? d.friends.map((f) => dogTag(f)) : h`<span class="muted">None listed</span>`}</p>
      ${d.avoid.length ? h`<h2>Keep apart</h2><p>${d.avoid.map((f) => dogTag(f, 'warn'))}</p>` : ''}
      <h2>Friendship meter</h2>${meters.length ? meters.map(([o, f]) => h`<div class="card"><div class="row between"><a href="#dog/${o.id}"><b>${o.name}</b></a><span>${f}%</span></div><meter min="0" max="100" low="40" high="60" optimum="100" value="${f}">${f}%</meter></div>`) : h`<p class="muted">No notes yet.</p>`}
      <button class="small" data-act="rate" data-dog="${id}">Add a got-along note</button>
      <h2>Notes and comments</h2>
      <form data-form="note" data-dog="${id}"><label for="note">Say something about ${d.name}</label><textarea id="note" name="text" rows="2" required></textarea><p><button class="primary">Add note</button></p></form>
      ${(d.comments || []).map((c) => noteCard(c))}
      <h2>Tips and tricks</h2>
      <form class="card" data-form="tip" data-dog="${id}"><label for="tip">What works with ${d.name}?</label><textarea id="tip" name="text" rows="2"></textarea>
        <label for="tipfile">Photo or video (optional, 25 MB max)</label><input id="tipfile" type="file" name="file" accept="image/*,video/*"><p><button class="primary">Post tip</button></p></form>
      ${d.tips.map((t) => h`<div class="card"><b>${person(t.by)}</b> <span class="muted">${when(t.at)}</span><div>${t.text}</div>${media(t.media)}</div>`)}
      <h2>Photos (${photos.length})</h2><a class="btn" href="#photos/${id}">Add a photo</a>
      ${together.length ? h`<p>Seen in photos with: ${together.map((x) => dogTag(x))}</p>` : ''}
      ${photos.map(photoCard)}
      <h2>Who added and moved what</h2>${(d.history || []).map((e) => h`<div class="card"><b>${person(e.who)}</b> ${e.what}<div class="muted">${when(e.at)}</div></div>`)}
      <h2>Moves and check-ins</h2>${eventList(db.events.filter((e) => e.dogs.includes(id)).slice(0, 20))}`;
  },

  photos(preset) {
    return h`<h1>Photos</h1><form class="card" data-form="photo"><label for="file">Photos or videos (pick as many as you like; videos 25 MB max)</label><input id="file" type="file" name="file" accept="image/*,video/*" multiple required>
      <label>Tag the dogs in it</label>${picks('dogs', preset ? [preset] : [])}
      <label for="cap">Caption</label><input id="cap" name="caption"><p><button class="primary">Post</button></p></form>
      ${db.photos.slice(0, shownPhotos).map(photoCard)}
      ${db.photos.length > shownPhotos ? h`<button class="big" data-act="more">Show older photos</button>` : ''}`;
  },

  updates: () => h`<h1>Updates</h1><p class="muted">Every check-in, move and note, newest first.</p>${eventList(db.events.slice(0, 100))}`,
};

const status = (t, v) => !v ? 'Not opened' : [t.media?.type.startsWith('video') ? (v.done ? 'Watched the full video' : `Stopped at ${v.pct}% watched`) : 'Opened', v.ack ? 'acknowledged ' + when(v.ack) : 'not acknowledged'].join(' · ');

const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayName = (date) => new Date(date + 'T12:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
const pastDays = (skip) => {
  const dates = Object.keys(db.days).filter((x) => x !== skip && x !== L.today()).sort().reverse().slice(0, 30);
  return dates.length ? h`<h2>Past days</h2><p>${dates.map((x) => h`<a class="tag" href="#recap/${x}">${dayName(x)}</a>`)}</p>` : '';
};
const noteCard = (c, showDog) => h`<div class="card">${showDog ? h`${dogTag(c.dog)} ` : ''}<b>${person(c.by)}</b> <span class="muted">${when(c.at)}</span><div>${c.text}</div></div>`;
function recapView(date) {
  const d = L.day(db, date);
  if (!d) return h`<h1>Recap</h1><p>No day recorded.</p>${pastDays()}`;
  const r = L.recap(db, date), n = (count, word) => h`<div class="card grow center"><h1>${count}</h1><div class="muted">${word}</div></div>`;
  return h`<h1>Recap · ${dayName(date)}</h1><p class="muted">Started by ${d.startedBy}${d.ended ? ` · ended by ${d.ended.by} ${when(d.ended.at)}` : ' · day still open'}</p>
    <div class="row">${n(r.dogs.length, 'dogs came')}${n(r.moved, 'dogs moved')}${n(r.yardMoves, 'yard moves')}${n(r.wentHome, 'went home')}</div>
    <p><b>Staff:</b> ${r.staff.length ? r.staff.map((s, i) => h`${i ? ', ' : ''}${person(s)}`) : 'none recorded'}</p>
    <h2>Dogs</h2><p>${r.dogs.length ? r.dogs.map((id) => dogTag(id)) : h`<span class="muted">No dogs checked in.</span>`}</p>
    <h2>Moves</h2>${r.moves.length ? r.moves.map((m) => h`<div class="card">${dogTag(m.dog)} ${L.YARDS[m.from]} → ${m.to === 'home' ? 'home' : L.YARDS[m.to]}${m.causes.length ? h`<div>Because of ${m.causes.map((id) => dogTag(id))}</div>` : ''}<div>"${m.why}"</div><div class="muted">${person(m.who)} · ${when(m.at)}</div></div>`) : h`<p class="muted">No moves.</p>`}
    ${r.pairs.length ? h`<h2>Got along</h2>${r.pairs.map((p) => h`<div class="card ${p.good ? '' : 'warn'}">${name(p.ids[0])} and ${name(p.ids[1])} ${p.good ? 'got along' : 'did not get along'} <span class="muted">(${p.who})</span></div>`)}` : ''}
    <h2>Time outs (${r.timeouts.length})</h2>${r.timeouts.length ? r.timeouts.map((t) => timeoutCard(t, true)) : h`<p class="muted">None.</p>`}
    <h2>Notes about dogs</h2>${r.notes.length ? r.notes.map((c) => noteCard(c, true)) : h`<p class="muted">No notes yet.</p>`}
    <button class="big" data-act="note" data-date="${date}">Add a note about a dog</button>
    ${date === L.today() && d.ended ? h`<button class="big" data-act="reopen">Reopen the day</button>` : ''}
    ${pastDays(date)}`;
}

const out1 = (d, id) => {
  const t = L.inTimeout(d, id);
  return t ? h`<button class="small primary" data-act="letout" data-dog="${id}">Let out · <span data-since="${t.at}" data-mins="${t.mins || 0}">${L.timeLeft(t)}</span></button>` : h`<button class="small" data-act="timeout" data-dog="${id}">Time out</button>`;
};
const timeoutCard = (t, showDog) => h`<div class="card">${showDog ? h`${dogTag(t.dog)} ` : ''}<b>${t.date ? dayName(t.date) + ' · ' : ''}${clock(t.at)}${t.out ? ` to ${clock(t.out)} (${L.duration(t.out - t.at)})` : ' · still in'}</b>
  <div>${t.mins ? h`<span class="tag">set for ${L.duration(t.mins * 60000)}</span> ` : ''}"${t.why}"${t.causes.length ? h` because of ${t.causes.map((id) => dogTag(id))}` : ''}</div><div class="muted">Put in by ${person(t.by)}${t.outBy ? h` · let out by ${person(t.outBy)}` : ''}</div></div>`;
const tallyBy = (list, key) => Object.entries(list.reduce((n, x) => ((n[x[key]] = (n[x[key]] || 0) + 1), n), {})).sort((a, b) => b[1] - a[1]);

function dogHistory(id) {
  const outs = L.timeouts(db).filter((t) => t.dog === id), fitness = L.learned(db);
  const mates = Object.entries(fitness.mates[id] || {}).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const days = Object.keys(db.days).filter((date) => L.dayReport(db, date, id).stays.length).sort().reverse();
  return h`<h2>Group fit</h2>${Object.entries(fitness.yards[id] || {}).map(([y, n]) => h`<p><b>${L.YARDS[y]}:</b> ${n.good} all-day fit${n.good === 1 ? '' : 's'}, <span class="${n.rough ? 'warn' : ''}">${n.rough} rough</span></p>`)}
    ${mates.length ? h`<p>Good days with: ${mates.map(([m, n]) => h`<a class="tag" href="#dog/${m}">${name(m)} ${n}×</a>`)}</p>` : h`<p class="muted">The app learns this after finished days.</p>`}
    <h2>Time outs (${outs.length})</h2>${outs.length ? h`<p>Total time ${L.duration(outs.reduce((s, t) => s + (t.out ?? Date.now()) - t.at, 0))}. By person: ${tallyBy(outs, 'by').map(([w, n]) => h`<span class="tag">${w} ${n}×</span>`)}</p>${outs.slice(0, 20).map((t) => timeoutCard(t))}` : h`<p class="muted">Never.</p>`}
    <h2>Calendar</h2><p>${days.length ? days.slice(0, 60).map((date) => h`<a class="tag ${L.dayReport(db, date, id).rough ? 'warn' : ''}" href="#calendar/${date}">${dayName(date)}</a>`) : h`<span class="muted">No days yet.</span>`}</p>`;
}

function calendarView(arg) {
  const selected = arg?.length === 10 ? arg : null, month = (arg || L.today()).slice(0, 7), [y, m] = month.split('-').map(Number);
  const shift = (k) => L.today(new Date(y, m - 1 + k, 1)).slice(0, 7), blanks = new Date(y, m - 1, 1).getDay();
  const cells = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const present = selected && db.days[selected] ? L.recap(db, selected).dogs.sort((a, b) => name(a).localeCompare(name(b))) : [];
  return h`<h1>Calendar</h1><div class="row between"><a class="btn" href="#calendar/${shift(-1)}" aria-label="Previous month">‹</a><b>${new Date(y, m - 1, 1).toLocaleDateString([], { month: 'long', year: 'numeric' })}</b><a class="btn" href="#calendar/${shift(1)}" aria-label="Next month">›</a></div>
    <div class="cal">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w) => h`<span class="muted">${w}</span>`)}${Array.from({ length: blanks }, () => h`<span></span>`)}
      ${cells.map((date) => h`<a class="${db.days[date] ? 'has' : ''} ${date === selected ? 'sel' : ''}" href="#calendar/${date}" aria-label="${dayName(date)}">${Number(date.slice(8))}</a>`)}</div>
    ${!selected ? h`<p class="muted">Tap a highlighted day.</p>` : !db.days[selected] ? h`<p>Nothing recorded on ${dayName(selected)}.</p>` : h`<h2>${dayName(selected)}</h2><a class="btn" href="#recap/${selected}">Full recap</a>
      ${present.map((id) => { const r = L.dayReport(db, selected, id); return h`<div class="card"><a href="#dog/${id}"><b>${name(id)}</b></a>
        ${r.done ? h`<span class="tag ${r.rough ? 'warn' : ''}">${r.rough ? 'Rough day' : 'Good fit all day'}</span>` : ''}
        <div>${r.stays.map((s) => h`<span class="tag">${L.YARDS[s.yard]} ${clock(s.from)}${s.to ? ' – ' + clock(s.to) : ''}</span>`)}</div>
        <div class="muted">With: ${r.mates.length ? r.mates.map(name).join(', ') : 'no one'}</div>
        ${r.moves.length || r.timeouts.length ? h`<div class="warn">Moved ${r.moves.length}× · time out ${r.timeouts.length}×</div>` : ''}</div>`; })}`}`;
}

const photoCard = (p) => h`<div class="card">${media(p.media)}<p>${p.caption}</p><p>${p.dogs.map((x) => dogTag(x))}</p><div class="muted">Uploaded by <b>${person(p.by)}</b> · ${when(p.at)}</div></div>`;

function dogForm(d) {
  const v = d || { id: L.uid(), name: '', size: 'medium', energy: 3, friends: [], avoid: [] };
  const text = (field, label) => h`<label for="${field}">${label}</label><input id="${field}" name="${field}" value="${v[field]}">`;
  return h`<h1>${d ? 'Edit ' + d.name : 'Create new dog'}</h1><form data-form="dog" data-dog="${v.id}">
    <label for="name">Name</label><input id="name" name="name" value="${v.name}" required>
    <label for="pic">Profile photo</label><input id="pic" type="file" name="file" accept="image/*">
    ${text('breed', 'Breed (for a mutt, type both: "lab / pit mix")')}<label for="color">Coat colors</label><input id="color" name="color" value="${v.color}" placeholder="black, red and gray, blue merle…"><label for="age">Age or birthday</label><input id="age" name="age" value="${ageText(v)}" placeholder="7 years, 5 months or 4/20/2021"><p class="muted">The game draws them at this age: small puppies, full size from about 2 years, gray faces when old. They get older by themselves.</p>
    <h2 id="sprite">Their game sprite</h2><p class="muted">You can skip this: they get the basic sprite of their breed, in the colors and age above. It shows in the game and the dog market, and you can change it any time.</p>
    ${spriteForm(lookOf(d || { breed: 'Mixed breed' }), {}, v.age, h`<label for="find">Pick the dog that looks most like them</label>${spriteCards('l-sprite')}${mixForm(...guessParents(v.breed))}`, location.hash.endsWith('/sprite'))}
    <label for="size">Size</label><select id="size" name="size">${options([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']], v.size)}</select>
    <label for="energy">Energy</label><select id="energy" name="energy">${options([[1, '1 - very mellow'], [2, '2 - relaxed'], [3, '3 - balanced'], [4, '4 - excitable'], [5, '5 - wild']], v.energy)}</select>
    <label>Does well in (tick all that fit)</label><div class="picks">${Object.entries(L.YARDS).map(([y, label]) => h`<label class="check"><input type="checkbox" name="yards" value="${y}" ${L.yardsOf(v).includes(y) ? 'checked' : ''}>${label}</label>`)}</div>
    <label class="check"><input type="checkbox" name="shy" ${v.shy ? 'checked' : ''}>Super shy, puppy or senior</label>
    <label class="check"><input type="checkbox" name="noSmalls" ${v.noSmalls ? 'checked' : ''}>Can't go into Smalls</label>
    <label class="check"><input type="checkbox" name="lays" ${v.lays ? 'checked' : ''}>Likes to lie down</label>
    ${text('allergies', 'Allergies')}${text('tricks', 'Tricks they know')}
    <label for="notes">Notes</label><textarea id="notes" name="notes" rows="3">${v.notes}</textarea>
    <label>Friends</label>${picks('friends', v.friends, v.id)}
    <label>Keep apart from</label>${picks('avoid', v.avoid, v.id)}
    <p><button class="primary">Save dog</button></p></form>`;
}

function loginScreen() {
  document.body.classList.remove('petmode');
  bar.hidden = true;
  const demo = h`<p class="center"><button data-act="demo">Try the demo (saves on this phone only)</button></p>`;
  app.innerHTML = h`${hero}${users
    ? h`<form data-form="login"><label for="u">Name</label><input id="u" name="user" autocomplete="username" required>
        <label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required>
        <p><button class="primary big">Log in</button></p></form>`
    : h`<div class="card"><b>Not connected to GitHub yet.</b><p>The admin sets up logins on the <a href="#setup">setup page</a>.</p></div>${demo}`}
    ${dogville}`;
}

const pending = []; // logins made on the setup page, never stored
function setupScreen() {
  bar.hidden = true;
  app.innerHTML = h`<h1>Admin setup</h1><p>Makes the staff logins. Nothing here is sent anywhere except a check with GitHub. Steps are in README.md.</p>
    <form data-form="setup">
      <label for="repo">Private data repository (owner/name)</label><input id="repo" name="repo" autocapitalize="off" placeholder="yourname/daycare-data" required>
      <label for="token">GitHub token for that repository only</label><input id="token" name="token" type="password" autocomplete="off" required>
      <label for="n">Staff name</label><input id="n" name="user" required>
      <label for="pw">Their password (12+ characters)</label><input id="pw" name="password" autocomplete="new-password" minlength="12" required>
      <p><button type="button" class="small" data-act="genpw">Make a random password</button></p>
      <p><button class="primary">Add this login</button></p>
    </form>
    ${users ? h`<label class="check"><input type="checkbox" id="keep" checked>Keep the ${Object.keys(users).length} existing logins (untick if you changed the token)</label>` : ''}
    <div id="made"></div><p><a href="#">Back</a></p>`;
  showPending();
}
function showPending() {
  if (!pending.length) return;
  $('#made').innerHTML = h`<div class="card">${pending.map((p) => h`<div>✓ ${p.name}</div>`)}
    <p><button class="primary" data-act="dl-users">1. Download users.json (goes in the app)</button></p>
    <p><button data-act="dl-sheet">2. Download the password sheet (keep private)</button></p></div>`;
}
const download = (filename, text) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// ---------- routing and sync ----------
function render() {
  const [view, id, sub] = location.hash.slice(1).split('/');
  if (view === 'setup') return setupScreen();
  if (!me) return loginScreen();
  const key = views[view] ? view : 'home';
  bar.hidden = key === 'home';
  bar.innerHTML = h`<nav>${[['', 'Menu'], ['day', 'Day'], ['dogs', 'Dogs'], ['calendar', 'Calendar'], ['photos', 'Photos'], ['training', 'Training'], ['leaders', 'Leaders'], ['updates', 'Updates']].map(([k, label]) => h`<a href="#${k}" class="${k === key ? 'on' : ''}">${label}</a>`)}</nav>`;
  const old = new Map([...app.querySelectorAll('video[data-media]')].map((v) => [v.dataset.media, v]));
  document.body.classList.toggle('petmode', ['pet', 'yards'].includes(key));
  if (['pet', 'yards'].includes(key)) bar.hidden = true; // full screen, with its own way out
  const scrolled = app.dataset.page === location.hash ? app.querySelector('.petbody')?.scrollTop : 0;
  app.innerHTML = views[key](id, sub);
  if (sub === 'sprite' && app.dataset.page !== location.hash) setTimeout(() => app.querySelector('#sprite')?.scrollIntoView());
  app.dataset.page = location.hash;
  if (scrolled) app.querySelector('.petbody').scrollTop = scrolled;
  for (const v of app.querySelectorAll('video[data-media]')) old.get(v.dataset.media) && v.replaceWith(old.get(v.dataset.media)); // keep the viewer's place
  const t = key === 'training' && (db.training || []).find((x) => x.id === id);
  if (t && !L.isOwner(me) && !t.views[me] && !t.media?.type.startsWith('video')) quiet((x) => L.watch(x, me, id), 'opened training');
  shown = JSON.stringify(db); app.dataset.date = L.today();
  loadMedia();
  pet.mount();
  if (key === 'yards') mountYards(app, yardDogs);
  const form = app.querySelector('[data-form=dog]');
  if (form) mountSprite(form, guessParents);
}

// who the 3D yards show right now
function yardDogs() {
  const date = L.today(), d = L.day(db, date), on = d && !d.ended;
  return {
    dogs: on ? dogs().filter((x) => d.dogs[x.id]).map((x) => ({ id: x.id, name: x.name, yard: d.dogs[x.id], energy: L.energyOf(x), friends: x.friends, lays: x.lays, look: lookOf(x), ...lifeOf(x) })) : [],
    notes: Object.fromEntries(Object.keys(L.YARDS).map((y) => [y, on ? L.yardEnergy(db, date, y).label : 'Empty'])),
    empty: on ? 'No dogs are checked in yet' : d ? 'The day has ended' : 'The day has not started yet',
  };
}

async function sync() {
  if (!me || busy || document.hidden) return;
  try {
    dailyLogin();
    if (petOps.length) { if (!petTimer) await flushPet(); return; } // the last save failed: try again
    const before = saves, next = await store.load();
    if (busy || saves !== before) return; // a save happened meanwhile; this copy may be older
    db = next;
    // never redraw over something being typed or picked
    const dirty = sheet.open || [...app.querySelectorAll('input,textarea,select')].some((e) => e.type === 'checkbox' ? e.checked !== e.defaultChecked : e.tagName === 'SELECT' ? ![...e.options].some((o) => o.selected && o.defaultSelected) && e.selectedIndex > 0 : e.value !== e.defaultValue);
    const playing = [...app.querySelectorAll('video')].some((v) => !v.paused);
    if (!dirty && !playing && location.hash !== '#yards' && (!location.hash.startsWith('#pet/') || /\/(market|dog-[^/]*)$/.test(location.hash) || !!L.onShift(db, me, L.today()) !== !!app.querySelector('.shift-sleep')) && (JSON.stringify(db) !== shown || app.dataset.date !== L.today())) render();
  } catch (e) { toast(e.message, true); }
}

async function enter(who, s) {
  me = who; store = s;
  db = await store.load();
  dailyLogin();
  clearInterval(timer); timer = setInterval(sync, 15000);
  render();
}

// ---------- pop-ups ----------
function ask(title, body, onOk) {
  sheet.innerHTML = h`<form data-form="sheet"><h2>${title}</h2>${body}<div class="row"><button class="primary">Save</button><button type="button" data-act="close">Cancel</button></div></form>`;
  sheet.onOk = onOk;
  sheet.showModal();
  loadMedia();
}

const actions = {
  ...pet.actions,
  start() {
    ask('Start the day', h`<p>Which yard are you in?</p>${[...Object.entries(L.YARDS), ['', 'Not in a yard yet']].map(([y, label], i) => h`<label class="check"><input type="radio" name="yard" value="${y}" ${i === 0 ? 'checked' : ''}>${label}</label>`)}`, (f) => {
      const yard = f.get('yard'), date = L.today();
      location.hash = 'day';
      return [(x) => { L.startDay(x, me, date); if (yard) L.joinYard(x, me, date, yard); }, 'start day'];
    });
  },
  join: async (b) => { await save((x) => L.joinYard(x, me, L.today(), b.dataset.yard), 'join yard'); render(); },
  leave: async () => { await save((x) => L.leaveYard(x, me, L.today()), 'leave yard'); render(); },
  arrive() {
    const d = L.day(db, L.today());
    if (!d || d.ended) return toast(d ? 'The day has ended' : 'Start the day first, on the Day page', true);
    const out = dogs().filter((x) => !d.dogs[x.id]);
    if (!out.length) return toast(dogs().length ? 'Every dog is already checked in' : 'Create a dog first', true);
    const top = L.regulars(db).filter((id) => !d.dogs[id]).slice(0, 12).map((id) => db.dogs[id]), rest = out.filter((x) => !top.includes(x));
    const pick = (x) => h`<button type="button" data-act="match" data-dog="${x.id}" data-name="${x.name.toLowerCase()}">${avatar(x)}<b>${x.name}</b><span class="muted">Energy ${L.energyOf(x)}</span></button>`;
    sheet.innerHTML = h`<div class="row between"><h2>Who just arrived?</h2><button type="button" data-act="close" aria-label="Close">✕</button></div>${findDog}
      ${top.length ? h`<h3>Regulars</h3><div class="arrivals">${top.map(pick)}</div>` : ''}${rest.length ? h`<h3>${top.length ? 'Everyone else' : 'All dogs'}</h3><div class="arrivals">${rest.map(pick)}</div>` : ''}`;
    sheet.showModal();
    loadMedia();
  },
  match(b) {
    const id = b.dataset.dog, date = L.today(), list = L.rank(db, date, id), d = L.day(db, date);
    const ruledOut = d.open.map((y) => L.blocked(db, date, id, y)).filter(Boolean);
    sheet.close();
    if (!list.length) return toast(ruledOut.join('. ') || 'No yard is open for this dog', true);
    ask(`Where should ${name(id)} go?`, h`${list.map((r, i) => {
      const e = L.yardEnergy(db, date, r.yard);
      return h`<label class="card check"><input type="radio" name="yard" value="${r.yard}" ${i === 0 ? 'checked' : ''}><span><b>${L.YARDS[r.yard]}</b>${i === 0 ? ' · best match now' : ''}<div class="muted">${e.count} dog${e.count === 1 ? '' : 's'} · energy ${e.label}</div><div class="muted">${r.why.join(' · ')}</div></span></label>`;
    })}${ruledOut.map((t) => h`<p class="warn">${t}</p>`)}`, (f) => {
      const yard = f.get('yard');
      return [(x) => L.checkIn(x, me, date, id, yard), 'check in'];
    });
  },
  checkin(b) {
    const yard = b.dataset.yard, d = L.day(db, L.today()), out = dogs().filter((x) => !d.dogs[x.id]);
    if (!out.length) return toast(dogs().length ? 'Every dog is already checked in' : 'Create a dog first', true);
    ask(`Add dogs to ${L.YARDS[yard]}`, h`${meterBox(yard)}${findDog}<div class="picks">${out.map((x) => {
      const no = L.blocked(db, L.today(), x.id, yard), best = L.rank(db, L.today(), x.id)[0];
      return h`<label class="check" data-name="${x.name.toLowerCase()}"><input type="checkbox" name="dogs" value="${x.id}" ${no ? 'disabled' : ''}>${avatar(x)}<span>${x.name} <span class="muted">energy ${L.energyOf(x)}</span>${no ? h` <span class="warn">${no}</span>` : best?.score > 0 && best.yard !== yard ? h` <span class="muted">(suggest ${L.YARDS[best.yard]})</span>` : ''}</span></label>`;
    })}</div>`, (f) => {
      const ids = f.getAll('dogs'), date = L.today();
      if (!ids.length) throw new Error('Pick at least one dog');
      return [(x) => ids.forEach((id) => L.checkIn(x, me, date, id, yard)), 'check in'];
    });
  },
  move(b) {
    const id = b.dataset.dog, date = L.today(), d = L.day(db, date), from = d.dogs[id];
    const others = Object.keys(L.YARDS).filter((y) => y !== from);
    const to = others.filter((y) => !L.blocked(db, date, id, y));
    const causes = dogs().filter((x) => x.id !== id).sort((a, c) => (d.dogs[c.id] === from) - (d.dogs[a.id] === from));
    ask(`Move ${name(id)}`, h`<label for="to">To</label><select id="to" name="to">${options([...to.map((y) => [y, L.YARDS[y] + (d.open.includes(y) ? '' : ' (opens it)')]), ['home', 'Going home']], b.dataset.to || to[0])}</select>
      ${others.filter((y) => !to.includes(y)).map((y) => h`<p class="warn">${L.YARDS[y]}: ${L.blocked(db, date, id, y)}</p>`)}
      <label>Did another dog cause this? (tick any)</label><div class="picks">${causes.map((x) => h`<label class="check"><input type="checkbox" name="cause" value="${x.id}">${x.name}</label>`)}</div>
      <label class="check"><input type="checkbox" name="clash">They did not get along (lowers friendship meter)</label>
      <label for="why">What happened? (required)</label><textarea id="why" name="reason" rows="3" required></textarea>`,
      (f) => [(x) => L.moveDog(x, me, date, id, f.get('to'), f.get('reason'), f.getAll('cause'), f.has('clash')), 'move dog', () => f.get('to') !== 'home' && managerCheck(id)]);
  },
  rate(b) {
    if (dogs().length < 2) return toast('Add at least two dogs first', true);
    const first = b.dataset.dog || dogs()[0].id, second = dogs().find((d) => d.id !== first).id;
    const list = dogs().map((d) => [d.id, d.name]);
    ask('How did they get along?', h`<label for="a">Dog</label><select id="a" name="a">${options(list, first)}</select>
      <label for="b">With</label><select id="b" name="b">${options(list, second)}</select>
      <label for="good">Today they…</label><select id="good" name="good"><option value="1">got along</option><option value="">did not get along</option></select>`,
      (f) => [(x) => L.ratePair(x, me, L.today(), f.get('a'), f.get('b'), !!f.get('good')), 'friendship note']);
  },
  close: () => sheet.close(),
  async seen(b) { await save((x) => L.seeAlert(x, me, b.dataset.dog), 'saw move alert'); render(); },
  menu() {
    const links = [['#day', '📅', 'Day'], ['#dogs', '🐕', 'Dogs'], ['#calendar', '🗓️', 'Calendar'], ['#photos', '📷', 'Photos'], ['#training', '🎓', 'Training'], ['#leaders', '🏆', 'Leaderboard'], ['#updates', '🔔', 'Updates'],
      [`#person/${encodeURIComponent(me)}`, '👤', 'My profile'], [`#pet/${encodeURIComponent(me)}`, '🐶', 'Virtual dog'], [`#pet/${encodeURIComponent(me)}/market`, '🏷️', 'Dog market']];
    sheet.innerHTML = h`<div class="row between"><h2>Menu</h2><button type="button" data-act="close" aria-label="Close menu">✕</button></div>
      <nav class="apps">${links.map(([href, icon, label]) => h`<a href="${href}"><span aria-hidden="true">${icon}</span>${label}</a>`)}</nav>
      ${lookSetting()}
      <p class="center muted">${L.points(db, me)} pts · ${wallet(db, me)} to spend</p>
      <p class="center muted">Signed in as <b>${me}</b>${store.demo ? ' (demo: saves on this phone only)' : ''} · <a href="#" data-act="logout">Log out</a></p>`;
    sheet.showModal();
  },
  look(b) {
    localStorage.setItem('look', b.dataset.look);
    dress();
    document.querySelectorAll('[data-act=look]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.look === b.dataset.look));
  },
  best(b) {
    const id = b.dataset.dog, list = L.bestYard(db, id);
    ask(`BEST yard for ${name(id)}`, h`${list.map((r, i) => h`<label class="card check"><input type="radio" name="yard" value="${r.yard}" ${i === 0 ? 'checked' : ''}><span><b>${L.YARDS[r.yard]}</b>${i === 0 ? ' · top pick' : ''}<div class="muted">${r.why.length ? r.why.join(' · ') : 'nothing known yet'}</div></span></label>`)}
      <p class="muted">Based on their profile, past days and friends. Save to mark it on their profile.</p>`,
      (f) => [(x) => L.setBest(x, me, id, f.get('yard')), 'best yard']);
  },
  // one tap, no reason needed; "+ Add dog" brings them back if it was a mistake
  async gohome(b) { await save((x) => L.moveDog(x, me, L.today(), b.dataset.dog, 'home', 'Went home'), 'went home', `${name(b.dataset.dog)} went home`); render(); },
  async vote(b) { await save((x) => L.voteEnergy(x, me, b.dataset.dog, Number(b.dataset.level)), 'energy vote'); render(); },
  timeout(b) {
    const id = b.dataset.dog, date = L.today(), d = L.day(db, date);
    const others = dogs().filter((x) => x.id !== id && d.dogs[x.id] === d.dogs[id]);
    ask(`Time out for ${name(id)}`, h`<label for="mins">How long?</label><select id="mins" name="mins">${options([['5', '5 minutes'], ['10', '10 minutes'], ['15', '15 minutes'], ['20', '20 minutes'], ['30', '30 minutes'], ['45', '45 minutes'], ['60', '1 hour'], ['0', 'Until I let them out']], '10')}</select><label for="why">Why? (required)</label><textarea id="why" name="why" rows="3" required></textarea>
      ${others.length ? h`<label>Because of another dog? (optional)</label><div class="picks">${others.map((x) => h`<label class="check"><input type="checkbox" name="cause" value="${x.id}">${x.name}</label>`)}</div>` : ''}`,
      (f) => [(x) => L.timeoutStart(x, me, date, id, f.get('why'), f.getAll('cause'), Number(f.get('mins'))), 'time out']);
  },
  async letout(b) { await save((x) => L.timeoutEnd(x, me, L.today(), b.dataset.dog), 'end time out'); render(); },
  end() { const date = L.today(); ask('End the day?', h`<p>Everyone will see the recap. You can reopen the day if this was a mistake.</p>`, () => [(x) => L.endDay(x, me, date), 'end day']); },
  reopen: async () => { await save((x) => L.reopenDay(x, me, L.today()), 'reopen day'); render(); },
  note(b) {
    if (!dogs().length) return toast('Create a dog first', true);
    const date = b.dataset.date || L.today();
    ask('Note about a dog', h`<label for="who">Dog</label><select id="who" name="dog">${options(dogs().map((d) => [d.id, d.name]), dogs()[0].id)}</select>
      <label for="text">Note</label><textarea id="text" name="text" rows="3" required></textarea>`,
      (f) => [(x) => L.addNote(x, me, date, f.get('dog'), f.get('text')), 'dog note']);
  },
  async ack(b) { reportAll(); await save((x) => L.acknowledge(x, me, b.dataset.id), 'acknowledged training'); render(); },
  more() { shownPhotos += 30; render(); },
  async logout() { await flushPet(); forget(); location.hash = ''; location.reload(); },
  async demo() { localStorage.setItem('demo', '1'); const who = prompt('Your first name?')?.trim(); if (who) { localStorage.setItem('me', who); await enter(who, Object.assign(demoStore(), { demo: true })); } },
  genpw() {
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    $('#pw').value = Array.from(crypto.getRandomValues(new Uint32Array(15)), (n, i) => (i % 5 === 0 && i ? '-' : '') + abc[n % abc.length]).join('');
  },
  'dl-users': () => download('users.json', JSON.stringify({ ...($('#keep')?.checked ? users : {}), ...Object.fromEntries(pending.map((p) => [p.id, p.entry])) }, null, 1)),
  'dl-sheet': () => download('PRIVATE-logins.txt', `Austin's Day Care Tracker logins - keep private\n\n${pending.map((p) => `Name: ${p.name}\nPassword: ${p.password}\n`).join('\n')}`),
};

// resize big phone photos before saving
async function prepare(file) {
  if (!file?.size) return null;
  if (file.type.startsWith('image/')) {
    const img = await createImageBitmap(file).catch(() => { throw new Error('That picture format is not supported. Try a JPG or PNG'); });
    const k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
    return store.upload(blob, 'jpg');
  }
  if (!file.type.startsWith('video/')) throw new Error('Only photos and videos');
  if (file.size > 25e6) throw new Error('Video is over 25 MB. Trim it and try again');
  return store.upload(file, file.type.includes('quicktime') ? 'mov' : file.type.includes('webm') ? 'webm' : 'mp4');
}

const SAVED = ['me', 'cfg', 'uid', 'demo'];
const forget = () => SAVED.forEach((k) => localStorage.removeItem(k)); // not clear(): that would wipe the demo's data

const forms = {
  ...pet.forms,
  async login(f) {
    const uid = await userId(f.get('user')), entry = users[uid];
    if (!entry) throw new Error('Wrong name or password');
    const { name: who, ...cfg } = await unlock(f.get('password'), entry);
    localStorage.setItem('me', who); localStorage.setItem('cfg', JSON.stringify(cfg)); localStorage.setItem('uid', uid);
    await enter(who, githubStore(cfg));
  },
  async setup(f) {
    const cfg = { repo: f.get('repo').trim(), token: f.get('token').trim() }, who = f.get('user').trim(), password = f.get('password');
    if (!cfg.token.startsWith('github_pat_')) throw new Error('Use a fine-grained token (starts with github_pat_), limited to the data repository');
    if (password.length < 12) throw new Error('Use at least 12 characters');
    const res = await gh(cfg, '');
    if (!res.ok) throw new Error('GitHub could not open that repository with this token');
    const repo = await res.json();
    if (!repo.private) throw new Error('That repository is PUBLIC. Make it private first');
    if (!(await canWrite(cfg))) throw new Error('That token cannot save. Set Contents to "Read and write"');
    const i = pending.findIndex((p) => p.name.toLowerCase() === who.toLowerCase());
    if (i >= 0) pending.splice(i, 1);
    pending.push({ name: who, password, id: await userId(who), entry: await lock(password, { ...cfg, name: who }) });
    $('#n').value = ''; $('#pw').value = '';
    showPending(); toast(`Added ${who}`);
  },
  async dog(f, form) {
    const id = form.dataset.dog, photo = await prepare(f.get('file'));
    const dog = { id, friends: f.getAll('friends'), avoid: f.getAll('avoid'), shy: f.has('shy'), lays: f.has('lays'), noSmalls: f.has('noSmalls'), energy: Number(f.get('energy')), look: checkLook(readLook(form)) };
    dog.yards = f.getAll('yards');
    for (const k of ['name', 'breed', 'color', 'age', 'size', 'allergies', 'tricks', 'notes']) dog[k] = f.get(k).trim();
    const old = db.dogs[id], same = old && dog.age === ageText(old); // an untouched age keeps counting from when it was written
    Object.assign(dog, same ? { age: old.age || '', aged: old.aged || old.createdAt || Date.now() } : { aged: Date.now() });
    if (photo) dog.photo = photo;
    if (dog.friends.some((x) => dog.avoid.includes(x))) throw new Error('A dog cannot be both a friend and kept apart');
    if (await save((x) => L.saveDog(x, me, dog), `save ${dog.name}`)) location.hash = `dog/${id}`;
  },
  async training(f) {
    const m = await prepare(f.get('file'));
    if (await save((x) => L.addTraining(x, me, { title: f.get('title'), text: f.get('text'), media: m }), 'training')) render();
  },
  async note(f, form) {
    if (await save((x) => L.addNote(x, me, L.today(), form.dataset.dog, f.get('text')), 'dog note')) { form.reset(); render(); }
  },
  async comment(f, form) {
    if (await save((x) => L.comment(x, me, form.dataset.id, f.get('text')), 'comment')) { form.reset(); render(); }
  },
  async profile(f) {
    const photo = await prepare(f.get('file')), profile = {};
    for (const k of ['pronouns', 'bio', 'pets', 'favorite']) profile[k] = f.get(k).trim();
    if (photo) profile.photo = photo;
    if (await save((x) => L.saveProfile(x, me, profile), 'profile')) render();
  },
  async tip(f, form) {
    const m = await prepare(f.get('file'));
    if (await save((x) => L.addTip(x, me, form.dataset.dog, f.get('text'), m), 'tip')) render();
  },
  async photo(f) {
    const files = f.getAll('file').filter((x) => x.size), uploaded = [];
    if (!files.length) throw new Error('Choose a photo or video');
    for (const [i, file] of files.entries()) { toast(`Uploading ${i + 1} of ${files.length}…`); uploaded.push(await prepare(file)); }
    if (await save((x) => uploaded.forEach((m) => L.addPhoto(x, me, m, f.getAll('dogs'), f.get('caption'))), 'photos')) render();
  },
  async sheet(f) {
    const [change, message, after] = sheet.onOk(f);
    if (await save(change, message)) { sheet.close(); if (location.hash !== '#yards') render(); after?.(); } // the 3D yards keep running and pick it up themselves
  },
};

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  e.preventDefault();
  b.disabled = true;
  try { await actions[b.dataset.act](b); } catch (err) { toast(err.message, true); }
  b.disabled = false;
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target, button = e.submitter;
  if (button?.disabled) return;
  if (button) button.disabled = true;
  try { await forms[form.dataset.form](new FormData(form), form); } catch (err) { toast(err.message, true); }
  if (button) button.disabled = false;
});
document.addEventListener('keydown', (e) => { if (e.target.id === 'find' && e.key === 'Enter') e.preventDefault(); }); // searching must not save the form
document.addEventListener('input', (e) => {
  if (e.target.id !== 'find') return;
  for (const c of (e.target.closest('dialog') || app).querySelectorAll('[data-name]')) c.style.display = c.dataset.name.includes(e.target.value.trim().toLowerCase()) ? '' : 'none';
});
for (const type of ['play', 'pause', 'ended', 'timeupdate']) {
  document.addEventListener(type, (e) => {
    const v = e.target;
    if (!v.dataset?.training) return;
    if (type !== 'timeupdate' || Date.now() - (v.reported || 0) > 20000) report(v);
  }, true);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { reportAll(); flushPet(); } }); // clicked off
addEventListener('hashchange', () => { reportAll(); if (!location.hash.startsWith('#pet/')) flushPet(); sheet.close(); scrollTo(0, 0); render(); });
document.addEventListener('visibilitychange', sync);
setInterval(() => app.querySelectorAll('[data-since]').forEach((e) => (e.textContent = L.timeLeft({ at: Number(e.dataset.since), mins: Number(e.dataset.mins) }))), 15000);
addEventListener('online', sync);

(async () => {
  try {
    const res = await fetch('users.json', { cache: 'no-store' });
    users = res.ok ? await res.json() : null;
    const who = localStorage.getItem('me'), cfg = localStorage.getItem('cfg');
    if (cfg && users && !users[localStorage.getItem('uid')]) forget(); // that login was removed
    else if (who && cfg) return await enter(who, githubStore(JSON.parse(cfg)));
    else if (who && !users && localStorage.getItem('demo')) return await enter(who, Object.assign(demoStore(), { demo: true }));
  } catch (e) {
    if (e.message.startsWith('GitHub said 401')) { forget(); me = null; } // the saved token was replaced: log in again
    toast(e.message, true);
  }
  render();
})();
