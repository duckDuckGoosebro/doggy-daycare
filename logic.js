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

export function checkIn(db, who, date, dogId, yard) {
  const d = need(db, date), dog = db.dogs[dogId];
  if (d.dogs[dogId]) return; // someone else already checked them in
  if (!d.open.includes(yard)) throw new Error(`The ${YARDS[yard]} yard is not open yet`);
  const no = blocked(db, date, dogId, yard);
  if (no) throw new Error(no);
  d.dogs[dogId] = yard;
  (d.seen ||= {})[dogId] = true;
  credit(dog, who, `checked them into ${YARDS[yard]}`);
  log(db, who, `checked ${dog.name} into ${YARDS[yard]}`, [dogId]);
}

export function moveDog(db, who, date, dogId, to, reason, causes = [], clash = false) {
  const d = need(db, date), dog = db.dogs[dogId], from = d.dogs[dogId];
  if (!reason?.trim()) throw new Error('Say what happened');
  if (!from || from === to) return;
  if (to !== 'home' && !d.open.includes(to)) throw new Error(`The ${YARDS[to]} yard is not open yet`);
  const no = to !== 'home' && blocked(db, date, dogId, to);
  if (no) throw new Error(no);
  (d.seen ||= {})[dogId] = true;
  if (to === 'home') delete d.dogs[dogId];
  else d.dogs[dogId] = to;
  const others = causes.filter((id) => id !== dogId && db.dogs[id]);
  const move = `from ${YARDS[from]} to ${to === 'home' ? 'home' : YARDS[to]}`;
  const why = `${others.length ? ` because of ${others.map((id) => db.dogs[id].name).join(', ')}` : ''}: "${reason.trim()}"`;
  credit(dog, who, `moved them ${move}${why}`);
  (d.moves ||= []).push({ dog: dogId, from, to, who, why: reason.trim(), causes: others, at: Date.now() });
  for (const id of others) credit(db.dogs[id], who, `noted they caused ${dog.name}'s move ${move}: "${reason.trim()}"`);
  log(db, who, `moved ${dog.name} ${move}${why}`, [dogId, ...others]);
  if (clash) for (const id of others) ratePair(db, who, date, dogId, id, false);
}

export function endDay(db, who, date) {
  const d = db.days[date];
  if (!d) throw new Error('Start the day first');
  if (d.ended) return;
  d.ended = { by: who, at: Date.now() };
  log(db, who, 'ended the day');
}

export function reopenDay(db, who, date) {
  if (!db.days[date]?.ended) return;
  delete db.days[date].ended;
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
  if (dog.noSmalls && dog.yard === 'small') throw new Error(`${name} is marked "can't go into Smalls", so pick another best yard`);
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
  const changed = Object.keys(dog).filter((k) => k !== 'id' && same(k === 'name' ? name : dog[k]) !== same(old[k] ?? ''));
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
  if (!p && !listed && !avoid) return null;
  const base = avoid ? 10 : listed ? 80 : 50;
  const n = p ? p.good + p.bad : 0;
  return n ? Math.round((base * 2 + 100 * p.good) / (2 + n)) : base; // the listing counts as two notes
}

export function fit(db, date, dogId, yard) {
  const dog = db.dogs[dogId], why = [];
  let score = 0;
  if (dog.yard === yard) { score += 30; why.push(`usually does best in ${YARDS[yard]}`); }
  const wants = dog.size === 'small' || dog.shy ? 'small' : dog.energy >= 4 ? 'middle' : 'top';
  if (wants === yard) { score += 15; why.push('size and energy match'); }
  if (dog.lays && yard === 'top') { score += 10; why.push('likes to lie down'); }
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

export function suggestions(db, date) {
  return Object.entries(day(db, date)?.dogs || {}).flatMap(([id, yard]) => {
    const here = fit(db, date, id, yard), best = rank(db, date, id)[0];
    return best && best.yard !== yard && best.score - here.score >= 20 ? [{ id, from: yard, to: best.yard, why: best.why, here: here.why }] : [];
  });
}
