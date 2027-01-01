// Pure data rules: no DOM, no network. Every change is a function of (db, args) so it can be replayed on a newer copy.
export const YARDS = { small: 'Smalls', middle: 'Middle', top: 'Top' };
export const YARD_HINT = {
  small: 'Very small, super shy, puppies and seniors',
  middle: 'High energy, excitable, wild',
  top: 'Balanced and relaxed (plus some wild ones). Inside + outside, room to lie down',
};

export const empty = () => ({ dogs: {}, days: {}, photos: [], events: [], pairs: {} });
export const uid = () => crypto.randomUUID().slice(0, 8);
export const today = (d = new Date()) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
export const pairKey = (a, b) => [a, b].sort().join('|');

const log = (db, who, text, dogs = []) => {
  db.events.unshift({ id: uid(), at: Date.now(), who, text, dogs });
  db.events.length = Math.min(db.events.length, 400); // older history stays in the Git commits
};

const credit = (dog, who, what) => (dog.history ||= []).unshift({ who, what, at: Date.now() });

const same = (v) => JSON.stringify(Array.isArray(v) ? [...v].sort() : v);

export const yardsOf = (dog) => dog.yards ?? (dog.yard ? [dog.yard] : []);

export const day = (db, date) => db.days[date];

// why a dog may not be put in a yard, or null if it may
export function blocked(db, date, dogId, yard) {
  const dog = db.dogs[dogId];
  if (yard === 'small' && dog.noSmalls) return `${dog.name} can't go into Smalls`;
  const other = Object.entries(day(db, date)?.dogs || {}).find(([id, y]) => y === yard && id !== dogId && dog.avoid.includes(id));
  return other ? `${dog.name} can't be with ${db.dogs[other[0]].name}` : null;
}

export function startDay(db, who, date) {
  if (db.days[date]) return;
  db.days[date] = { startedBy: who, open: ['small', 'middle'], staff: {}, dogs: {} };
  log(db, who, 'started the day. Smalls and Middle are open');
}

export function joinYard(db, who, date, yard) {
  const d = need(db, date);
  if (!d.open.includes(yard)) { d.open.push(yard); log(db, who, `opened the ${YARDS[yard]} yard`); }
  if (d.staff[who] === yard) return;
  d.staff[who] = yard;
  (d.worked ||= {})[who] = true;
  log(db, who, `is now in the ${YARDS[yard]} yard`);
}

export function leaveYard(db, who, date) {
  delete need(db, date).staff[who];
  log(db, who, 'left the yards');
}

// the yard someone is working in right now, or undefined once they leave or the day ends
export const onShift = (db, who, date) => { const d = db.days[date]; return d && !d.ended ? d.staff[who] : undefined; };

// dogs who came on at least 2 of the last 20 recorded days, most visits first
export function regulars(db) {
  const visits = {};
  for (const date of Object.keys(db.days).sort().slice(-20)) for (const id of Object.keys({ ...db.days[date].seen, ...db.days[date].dogs })) if (db.dogs[id]) visits[id] = (visits[id] || 0) + 1;
  return Object.keys(visits).filter((id) => visits[id] > 1).sort((a, b) => visits[b] - visits[a] || db.dogs[a].name.localeCompare(db.dogs[b].name));
}

export function checkIn(db, who, date, dogId, yard) {
  const d = need(db, date), dog = db.dogs[dogId];
  if (d.dogs[dogId]) return; // someone else already checked them in
  if (!d.open.includes(yard)) throw new Error(`The ${YARDS[yard]} yard is not open yet`);
  const no = blocked(db, date, dogId, yard);
  if (no) throw new Error(no);
  d.dogs[dogId] = yard;
  (d.seen ||= {})[dogId] = true;
  enter(d, dogId, yard);
  credit(dog, who, `checked them into ${YARDS[yard]}`);
  log(db, who, `checked ${dog.name} into ${YARDS[yard]}`, [dogId]);
}

export function moveDog(db, who, date, dogId, to, reason, causes = [], clash = false) {
  const d = need(db, date), dog = db.dogs[dogId], from = d.dogs[dogId];
  if (!reason?.trim()) throw new Error('Say what happened');
  if (!from || from === to) return;
  const no = to !== 'home' && blocked(db, date, dogId, to);
  if (no) throw new Error(no);
  if (to !== 'home' && !d.open.includes(to)) { d.open.push(to); log(db, who, `opened the ${YARDS[to]} yard`); } // moving a dog there opens it
  (d.seen ||= {})[dogId] = true;
  if (to === 'home') delete d.dogs[dogId];
  else d.dogs[dogId] = to;
  exit(d, dogId);
  if (to !== 'home') enter(d, dogId, to);
  else if (inTimeout(d, dogId)) release(inTimeout(d, dogId), who);
  const others = causes.filter((id) => id !== dogId && db.dogs[id]);
  const move = `from ${YARDS[from]} to ${to === 'home' ? 'home' : YARDS[to]}`;
  const why = `${others.length ? ` because of ${others.map((id) => db.dogs[id].name).join(', ')}` : ''}: "${reason.trim()}"`;
  credit(dog, who, `moved them ${move}${why}`);
  (d.moves ||= []).push({ dog: dogId, from, to, who, why: reason.trim(), causes: others, at: Date.now() });
  for (const id of others) credit(db.dogs[id], who, `noted they caused ${dog.name}'s move ${move}: "${reason.trim()}"`);
  log(db, who, `moved ${dog.name} ${move}${why}`, [dogId, ...others]);
  if (clash) for (const id of others) ratePair(db, who, date, dogId, id, false);
}

// who was in which yard, and when: the base for the calendar and for learning good groups
const enter = (d, dog, yard) => (d.stays ||= []).push({ dog, yard, from: Date.now() });
const exit = (d, dog) => (d.stays || []).forEach((s) => { if (s.dog === dog && !s.to) s.to = Date.now(); });

export const inTimeout = (d, dogId) => (d?.timeouts || []).find((t) => t.dog === dogId && !t.out);
const release = (t, who) => { t.out = Date.now(); t.outBy = who; };

export function timeoutStart(db, who, date, dogId, why, causes = [], mins = 0) {
  const d = need(db, date), dog = db.dogs[dogId];
  if (!why?.trim()) throw new Error('Say why they are going in time out');
  if (!d.dogs[dogId]) throw new Error(`${dog.name} is not checked in`);
  if (inTimeout(d, dogId)) return;
  const others = causes.filter((id) => id !== dogId && db.dogs[id]);
  (d.timeouts ||= []).push({ id: uid(), dog: dogId, yard: d.dogs[dogId], by: who, why: why.trim(), causes: others, at: Date.now(), mins });
  const text = `${others.length ? ` because of ${others.map((id) => db.dogs[id].name).join(', ')}` : ''}: "${why.trim()}"`;
  credit(dog, who, `put them in time out${text}`);
  log(db, who, `put ${dog.name} in time out${mins ? ` for ${duration(mins * 60000)}` : ''}${text}`, [dogId, ...others]);
}

export function timeoutEnd(db, who, date, dogId) {
  const d = need(db, date), t = inTimeout(d, dogId);
  if (!t) return;
  release(t, who);
  credit(db.dogs[dogId], who, 'let them out of time out');
  log(db, who, `let ${db.dogs[dogId].name} out of time out after ${duration(t.out - t.at)}`, [dogId]);
}

export const duration = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

// time left on a set length; the dog stays in until someone lets them out
export const timeLeft = (t, now = Date.now()) => {
  if (!t.mins) return `in ${duration(now - t.at)}`;
  const left = t.at + t.mins * 60000 - now;
  return left > 0 ? `${duration(Math.ceil(left / 60000) * 60000)} left` : "time's up";
};

export const timeouts = (db) => Object.entries(db.days).flatMap(([date, d]) => (d.timeouts || []).map((t) => ({ ...t, date }))).sort((a, b) => b.at - a.at);

export function dayReport(db, date, dogId) {
  const d = db.days[date] || {}, mine = (d.stays || []).filter((s) => s.dog === dogId);
  const end = (s) => s.to ?? Infinity, mates = new Set();
  for (const a of mine) for (const b of d.stays) if (b.dog !== dogId && b.yard === a.yard && a.from <= end(b) && b.from <= end(a)) mates.add(b.dog);
  const moves = (d.moves || []).filter((m) => m.dog === dogId && m.to !== 'home'), outs = (d.timeouts || []).filter((t) => t.dog === dogId);
  return { stays: mine, mates: [...mates].filter((id) => db.dogs[id]), moves, timeouts: outs, rough: moves.length + outs.length > 0, done: !!d.ended || date < today() };
}

// learned from finished days: a day with no moves and no time outs is a good fit with that group
const cache = new WeakMap();
export function learned(db) {
  const stamp = `${db.events[0]?.id} ${today()}`, hit = cache.get(db);
  if (hit?.stamp === stamp) return hit;
  const yards = {}, mates = {};
  for (const [date, d] of Object.entries(db.days)) {
    const reports = new Map([...new Set((d.stays || []).map((s) => s.dog))].filter((id) => db.dogs[id]).map((id) => [id, dayReport(db, date, id)]));
    for (const [id, r] of reports) {
      if (!r.done) continue;
      const tally = (yard, key) => (((yards[id] ||= {})[yard] ||= { good: 0, rough: 0 })[key]++);
      if (r.rough) for (const yard of new Set([...r.moves.map((m) => m.from), ...r.timeouts.map((t) => t.yard)])) tally(yard, 'rough');
      else {
        for (const yard of new Set(r.stays.map((s) => s.yard))) tally(yard, 'good');
        for (const other of r.mates) if (reports.get(other) && !reports.get(other).rough) ((mates[id] ||= {})[other] = (mates[id][other] || 0) + 1);
      }
    }
  }
  const result = { stamp, yards, mates };
  cache.set(db, result);
  return result;
}

// one vote per person; the profile setting counts as its creator's vote
export function energyVotes(dog) {
  const votes = { ...dog.votes };
  votes[dog.createdBy || 'profile'] ??= dog.energy;
  return votes;
}

// the level most people picked; a tie lands in the middle of the tied levels
export function energyOf(dog) {
  const n = {};
  for (const v of Object.values(energyVotes(dog))) n[v] = (n[v] || 0) + 1;
  const top = Math.max(...Object.values(n)), tied = Object.keys(n).filter((k) => n[k] === top).map(Number);
  return Math.round(tied.reduce((a, b) => a + b, 0) / tied.length);
}

export function voteEnergy(db, who, dogId, level) {
  const dog = db.dogs[dogId];
  if (![1, 2, 3, 4, 5].includes(level)) throw new Error('Pick 1 to 5');
  (dog.votes ||= {})[who] = level;
  credit(dog, who, `rated their energy ${level}/5`);
  log(db, who, `rated ${dog.name}'s energy ${level}/5`, [dogId]);
}

export function yardEnergy(db, date, yard) {
  const levels = Object.entries(day(db, date)?.dogs || {}).filter(([id, y]) => y === yard && db.dogs[id]).map(([id]) => energyOf(db.dogs[id]));
  const count = levels.length, avg = count ? levels.reduce((a, b) => a + b, 0) / count : 0;
  const wild = levels.filter((v) => v === 5).length;
  const label = !count ? 'Empty' : wild >= 3 || (count >= 3 && avg >= 4) ? 'Chaotic' : avg >= 3.5 ? 'High' : avg > 2.4 ? 'Medium' : 'Low';
  return { count, avg, label };
}

export function endDay(db, who, date) {
  const d = db.days[date];
  if (!d) throw new Error('Start the day first');
  if (d.ended) return;
  d.ended = { by: who, at: Date.now() };
  for (const id of Object.keys(d.dogs)) exit(d, id);
  for (const t of d.timeouts || []) if (!t.out) release(t, who);
  log(db, who, 'ended the day');
}

export function reopenDay(db, who, date) {
  if (!db.days[date]?.ended) return;
  delete db.days[date].ended;
  for (const [id, yard] of Object.entries(db.days[date].dogs)) enter(db.days[date], id, yard);
  log(db, who, 'reopened the day');
}

export function addNote(db, who, date, dogId, text) {
  if (!text.trim()) throw new Error('Write a note first');
  const dog = db.dogs[dogId];
  (dog.comments ||= []).unshift({ id: uid(), by: who, at: Date.now(), date, text: text.trim() });
  credit(dog, who, 'added a note');
  log(db, who, `added a note about ${dog.name}: "${text.trim()}"`, [dogId]);
}

export function recap(db, date) {
  const d = db.days[date] || {}, moves = d.moves || [], yardMoves = moves.filter((m) => m.to !== 'home');
  return {
    dogs: Object.keys({ ...d.seen, ...d.dogs }).filter((id) => db.dogs[id]),
    staff: Object.keys({ ...d.worked, ...d.staff }),
    moves,
    timeouts: d.timeouts || [],
    moved: new Set(yardMoves.map((m) => m.dog)).size,
    yardMoves: yardMoves.length,
    wentHome: moves.length - yardMoves.length,
    notes: Object.values(db.dogs).flatMap((dog) => (dog.comments || []).filter((c) => c.date === date).map((c) => ({ ...c, dog: dog.id }))).sort((a, b) => a.at - b.at),
    pairs: Object.entries(db.pairs).flatMap(([k, p]) => p.history.filter((x) => x.date === date).map((x) => ({ ...x, ids: k.split('|') }))),
  };
}

const need = (db, date) => {
  if (!db.days[date]) throw new Error('Start the day first');
  if (db.days[date].ended) throw new Error('The day has ended. Reopen it to make changes');
  return db.days[date];
};

export function saveDog(db, who, dog) {
  const name = dog.name.trim();
  if (!name) throw new Error('The dog needs a name');
  if (dog.noSmalls && yardsOf(dog).includes('small')) throw new Error(`${name} is marked "can't go into Smalls", so untick Smalls`);
  const isNew = !db.dogs[dog.id];
  const old = db.dogs[dog.id] || { tips: [] };
  // friends / avoid are kept two-way
  for (const list of ['friends', 'avoid']) {
    for (const other of Object.values(db.dogs)) {
      if (other.id === dog.id) continue;
      const has = dog[list].includes(other.id), was = (old[list] || []).includes(other.id);
      if (has && !other[list].includes(dog.id)) other[list].push(dog.id);
      if (!has && was) other[list] = other[list].filter((i) => i !== dog.id);
    }
  }
  const changed = Object.keys(dog).filter((k) => k !== 'id' && k !== 'aged' && same(k === 'name' ? name : dog[k]) !== same(old[k] ?? (Array.isArray(dog[k]) ? [] : '')));
  db.dogs[dog.id] = { ...old, ...dog, name, tips: old.tips };
  if (isNew) Object.assign(db.dogs[dog.id], { createdBy: who, createdAt: Date.now() });
  if (isNew || changed.length) credit(db.dogs[dog.id], who, isNew ? 'created the profile' : `changed ${changed.join(', ')}`);
  log(db, who, `${isNew ? 'added' : 'updated'} ${name}'s profile`, [dog.id]);
}

// Only ever writes the caller's own profile.
export function saveProfile(db, who, profile) {
  (db.people ||= {})[who] = { ...db.people[who], ...profile };
  log(db, who, 'updated their profile');
}

// ---------- achievements: counted from what is already saved, so past work counts too ----------
export function dailyLogin(db, who, date) {
  const days = ((db.logins ||= {})[who] ||= []);
  if (!days.includes(date)) days.push(date);
}

const LOGIN_POINTS = 10, TIER_POINTS = [25, 50, 100]; // bronze, silver, gold

export const ACHIEVEMENTS = [
  { id: 'regular', name: 'Regular', what: 'days logged in', goals: [1, 10, 50] },
  { id: 'streak', name: 'On a Roll', what: 'days in a row', goals: [3, 7, 30] },
  { id: 'profiles', name: 'Welcome Wagon', what: 'dog profiles created', goals: [1, 10, 30] },
  { id: 'moves', name: 'Yard Master', what: 'dogs moved', goals: [5, 50, 200] },
  { id: 'photos', name: 'Shutterbug', what: 'photos and videos posted', goals: [1, 25, 100] },
  { id: 'notes', name: 'Storyteller', what: 'dog notes written', goals: [1, 20, 100] },
  { id: 'tips', name: 'Dog Whisperer', what: 'tips shared', goals: [1, 10, 50] },
  { id: 'energy', name: 'Energy Reader', what: 'dogs given an energy rating', goals: [5, 25, 100] },
  { id: 'training', name: 'Top Student', what: 'trainings acknowledged', goals: [1, 5, 15] },
];

function longestRun(dates) {
  let best = 0, run = 0, last;
  for (const t of [...new Set(dates)].map((d) => Date.parse(d)).sort((a, b) => a - b)) {
    run = t - last === 864e5 ? run + 1 : 1;
    last = t;
    best = Math.max(best, run);
  }
  return best;
}

export function stats(db, who) {
  const dogs = Object.values(db.dogs), logins = db.logins?.[who] || [];
  // repeats on the same dog the same day count once, so tapping back and forth earns nothing
  const perDogDay = (list) => new Set(list.filter((x) => x.by === who).map((x) => `${today(new Date(x.at))}|${x.dog}`)).size;
  const onDogs = (key) => dogs.flatMap((d) => (d[key] || []).map((x) => ({ by: x.by, at: x.at, dog: d.id })));
  return {
    regular: logins.length,
    streak: longestRun(logins),
    profiles: dogs.filter((d) => d.createdBy === who).length,
    moves: perDogDay(Object.values(db.days).flatMap((d) => (d.moves || []).filter((m) => m.to !== 'home').map((m) => ({ ...m, by: m.who })))),
    photos: db.photos.filter((p) => p.by === who).length,
    notes: perDogDay(onDogs('comments')),
    tips: perDogDay(onDogs('tips')),
    energy: dogs.filter((d) => d.votes?.[who]).length,
    training: (db.training || []).filter((t) => t.views[who]?.ack).length,
  };
}

export function achievements(db, who) {
  const s = stats(db, who);
  return ACHIEVEMENTS.map((a) => {
    const value = s[a.id], tier = a.goals.filter((g) => value >= g).length;
    return { ...a, value, tier, next: a.goals[tier] };
  });
}

export const points = (db, who) => (db.logins?.[who]?.length || 0) * LOGIN_POINTS +
  achievements(db, who).reduce((sum, a) => sum + TIER_POINTS.slice(0, a.tier).reduce((x, y) => x + y, 0), 0);

export function leaderboard(db) {
  const rows = [...new Set([...Object.keys(db.people || {}), ...Object.keys(db.logins || {})])]
    .map((who) => ({ who, points: points(db, who), badges: achievements(db, who).filter((a) => a.tier).length }))
    .sort((a, b) => b.points - a.points || a.who.localeCompare(b.who));
  return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.points === r.points) + 1 })); // ties share a place
}

// a dog moved between yards this often in seven days needs a manager
export const MOVE_LIMIT = 3;
export function weekMoves(db, dogId, date = today()) {
  const from = today(new Date(Date.parse(`${date}T12:00`) - 6 * 864e5));
  return Object.entries(db.days).filter(([d]) => d >= from && d <= date)
    .flatMap(([, d]) => (d.moves || []).filter((m) => m.dog === dogId && m.to !== 'home')).sort((a, b) => b.at - a.at);
}

// what Austin has not yet marked as seen; a newer move brings a dog back
export const moveAlerts = (db, date = today()) => Object.keys(db.dogs).flatMap((id) => {
  const moves = weekMoves(db, id, date);
  return moves.length >= MOVE_LIMIT && moves[0].at > (db.seenAlerts?.[id] || 0) ? [{ dog: id, moves }] : [];
});

export function seeAlert(db, who, dogId) {
  if (!isOwner(who)) throw new Error('Only Austin can clear alerts');
  (db.seenAlerts ||= {})[dogId] = weekMoves(db, dogId)[0]?.at || Date.now();
}

// Only this login may post training. shortcut: checked in the app only; a server would be needed to enforce it against a determined staff member.
export const isOwner = (who) => who.trim().toLowerCase() === 'austin';

const item = (db, id) => (db.training || []).find((t) => t.id === id);
const view = (t, who) => (t.views[who] ||= { opened: Date.now(), ranges: [], pct: 0, done: false });

export function addTraining(db, who, { title, text, media }) {
  if (!isOwner(who)) throw new Error('Only Austin can post training');
  if (!title.trim() || (!text.trim() && !media)) throw new Error('Add a title, plus a video, photo or written instructions');
  (db.training ||= []).unshift({ id: uid(), title: title.trim(), text: text.trim(), media, by: who, at: Date.now(), comments: [], views: {} });
  log(db, who, `posted training: ${title.trim()}`);
}

// ranges are the seconds actually played, so skipping ahead does not count
export function watch(db, who, id, ranges = [], duration = 0) {
  const t = item(db, id);
  if (!t) return;
  const v = view(t, who), merged = [];
  for (const [a, b] of [...v.ranges, ...ranges].sort((x, y) => x[0] - y[0])) {
    const last = merged.at(-1);
    if (last && a <= last[1] + 0.5) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  v.ranges = merged;
  v.last = Date.now();
  if (Number.isFinite(duration) && duration > 0) v.pct = Math.min(100, Math.round((merged.reduce((sum, [a, b]) => sum + b - a, 0) / duration) * 100));
  v.done ||= v.pct >= 95;
}

export function acknowledge(db, who, id) {
  const t = item(db, id), v = view(t, who);
  if (v.ack) return;
  v.ack = Date.now();
  log(db, who, `acknowledged training: ${t.title}`);
}

export function comment(db, who, id, text) {
  if (!text.trim()) throw new Error('Write a comment first');
  const t = item(db, id);
  t.comments.push({ by: who, at: Date.now(), text: text.trim() });
  log(db, who, `commented on training: ${t.title}`);
}

export function addTip(db, who, dogId, text, media) {
  if (!text.trim() && !media) throw new Error('Write a tip or attach a photo or video');
  const dog = db.dogs[dogId];
  dog.tips.unshift({ id: uid(), by: who, at: Date.now(), text: text.trim(), media });
  credit(dog, who, 'added a tip');
  log(db, who, `left a tip on ${dog.name}`, [dogId]);
}

export function addPhoto(db, who, media, dogIds, caption) {
  db.photos.unshift({ id: uid(), by: who, at: Date.now(), media, dogs: dogIds, caption: caption.trim() });
  for (const id of dogIds) credit(db.dogs[id], who, media.type.startsWith('video') ? 'uploaded a video' : 'uploaded a photo');
  log(db, who, `posted a photo${dogIds.length ? ' of ' + dogIds.map((i) => db.dogs[i].name).join(', ') : ''}`, dogIds);
}

export function ratePair(db, who, date, a, b, good) {
  if (a === b) throw new Error('Pick two different dogs');
  const p = (db.pairs[pairKey(a, b)] ||= { good: 0, bad: 0, history: [] });
  p[good ? 'good' : 'bad']++;
  p.history = [{ date, who, good }, ...p.history].slice(0, 20);
  log(db, who, `noted ${db.dogs[a].name} and ${db.dogs[b].name} ${good ? 'got along' : 'did not get along'}`, [a, b]);
}

// 0-100, or null when nothing is known about the pair
export function friendship(db, a, b) {
  const p = db.pairs[pairKey(a, b)];
  const listed = db.dogs[a]?.friends.includes(b), avoid = db.dogs[a]?.avoid.includes(b);
  const together = learned(db).mates[a]?.[b] || 0;
  if (!p && !listed && !avoid && !together) return null;
  const base = avoid ? 10 : listed ? 80 : 50;
  const good = (p?.good || 0) + together, n = good + (p?.bad || 0);
  return n ? Math.round((base * 2 + 100 * good) / (2 + n)) : base; // the listing counts as two notes
}

export function fit(db, date, dogId, yard) {
  const dog = db.dogs[dogId], why = [];
  let score = 0;
  if (dog.best === yard) { score += 20; why.push(`marked BEST in ${YARDS[yard]}`); }
  if (yardsOf(dog).includes(yard)) { score += 30; why.push(`usually does best in ${YARDS[yard]}`); }
  const wants = dog.size === 'small' || dog.shy ? 'small' : energyOf(dog) >= 4 ? 'middle' : 'top';
  if (wants === yard) { score += 15; why.push('size and energy match'); }
  if (dog.lays && yard === 'top') { score += 10; why.push('likes to lie down'); }
  const past = learned(db).yards[dogId]?.[yard];
  if (past) {
    score += (20 * (past.good - past.rough)) / (past.good + past.rough);
    if (past.good) why.push(`stayed all day in ${YARDS[yard]} ${past.good}×`);
    if (past.rough) why.push(`⚠ rough days in ${YARDS[yard]}: ${past.rough}`);
  }
  // how their energy sits with the dogs in there right now
  const here = Object.entries(day(db, date)?.dogs || {}).filter(([id, y]) => y === yard && id !== dogId && db.dogs[id]);
  if (here.length) {
    const avg = here.reduce((sum, [id]) => sum + energyOf(db.dogs[id]), 0) / here.length, gap = Math.abs(energyOf(dog) - avg);
    if (gap <= 1) { score += 15; why.push(`energy matches the ${here.length} in there (${avg.toFixed(1)})`); }
    else if (gap >= 2) { score -= 15; why.push(`⚠ energy ${energyOf(dog)} against a yard at ${avg.toFixed(1)}`); }
  }
  for (const [id, y] of Object.entries(day(db, date)?.dogs || {})) {
    if (id === dogId || y !== yard) continue;
    const f = friendship(db, dogId, id);
    if (f === null) continue;
    if (f >= 60) { score += (f - 50) / 2; why.push(`friends with ${db.dogs[id].name}`); }
    if (f < 40) { score -= 60 - f; why.push(`⚠ clashes with ${db.dogs[id].name}`); }
  }
  return { yard, score, why };
}

export const rank = (db, date, dogId) =>
  (day(db, date)?.open || ['small', 'middle']).filter((y) => !blocked(db, date, dogId, y)).map((y) => fit(db, date, dogId, y)).sort((a, b) => b.score - a.score);

// the all-round best yard, whoever is here today: the dog's own record plus where friends and foes usually are
export function bestYard(db, dogId) {
  const dog = db.dogs[dogId], past = learned(db).yards;
  const homes = (id) => {
    const good = Object.entries(past[id] || {}).filter(([, n]) => n.good > n.rough).map(([y]) => y);
    return good.length ? good : yardsOf(db.dogs[id]);
  };
  const others = Object.values(db.dogs).filter((o) => o.id !== dogId).map((o) => {
    const apart = dog.avoid.includes(o.id) || o.avoid.includes(dogId);
    return { o, apart, f: apart ? 10 : friendship(db, dogId, o.id) ?? friendship(db, o.id, dogId), yards: homes(o.id) };
  }).filter((x) => x.f !== null && (x.f >= 60 || x.f < 40));
  return Object.keys(YARDS).filter((y) => !(y === 'small' && dog.noSmalls)).map((yard) => {
    const r = fit(db, '', dogId, yard), friends = [], foes = [];
    let bonus = 0;
    for (const { o, apart, f, yards } of others) {
      if (!yards.includes(yard)) continue;
      if (f >= 60) { bonus += (f - 50) / 2 / yards.length; friends.push(o.name); }
      else { r.score -= apart ? 100 : 60 - f; foes.push(o.name); }
    }
    r.score += Math.min(bonus, 45); // a big friend group helps, but cannot outweigh everything else
    if (friends.length) r.why.push(`friends usually there: ${friends.join(', ')}`);
    if (foes.length) r.why.push(`⚠ usually there and does not get along: ${foes.join(', ')}`);
    return r;
  }).sort((a, b) => b.score - a.score);
}

export function setBest(db, who, dogId, yard) {
  const dog = db.dogs[dogId];
  if (!YARDS[yard] || (yard === 'small' && dog.noSmalls)) throw new Error('Pick a yard this dog can go in');
  dog.best = yard;
  credit(dog, who, `set their best yard to ${YARDS[yard]}`);
  log(db, who, `set ${dog.name}'s best yard to ${YARDS[yard]}`, [dogId]);
}

export function suggestions(db, date) {
  return Object.entries(day(db, date)?.dogs || {}).flatMap(([id, yard]) => {
    const here = fit(db, date, id, yard), best = rank(db, date, id)[0];
    return best && best.yard !== yard && best.score - here.score >= 20 ? [{ id, from: yard, to: best.yard, why: best.why, here: here.why }] : [];
  });
}
