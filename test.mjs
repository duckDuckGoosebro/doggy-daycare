// node test.mjs
import assert from 'node:assert/strict';
import * as L from './logic.js';
import { lock, unlock, userId, githubStore } from './store.js';

const db = L.empty(), date = '2027-01-01';
const dog = (id, extra) => ({ id, name: id, size: 'medium', energy: 3, friends: [], avoid: [], ...extra });
L.saveDog(db, 'A', dog('Tony', { energy: 5 }));
L.saveDog(db, 'A', dog('Greg', { energy: 5, avoid: ['Tony'] }));
L.saveDog(db, 'A', dog('Rebecca', { friends: ['Tony'], yard: 'top' }));
assert.deepEqual(db.dogs.Tony.avoid, ['Greg']);
assert.deepEqual(db.dogs.Tony.friends, ['Rebecca']);

L.startDay(db, 'A', date);
assert.deepEqual(db.days[date].open, ['small', 'middle']);
assert.throws(() => L.checkIn(db, 'A', date, 'Tony', 'top'), /not open/);
L.checkIn(db, 'A', date, 'Tony', 'middle');
assert.throws(() => L.checkIn(db, 'A', date, 'Greg', 'middle'), /can't be with Tony/);
L.checkIn(db, 'A', date, 'Greg', 'small');
L.joinYard(db, 'B', date, 'top');
L.checkIn(db, 'B', date, 'Rebecca', 'top');
assert.deepEqual(L.rank(db, date, 'Tony').map((r) => r.yard), ['middle', 'top']); // Smalls is ruled out: Greg is in it
assert.throws(() => L.moveDog(db, 'B', date, 'Tony', 'top', '  '), /what happened/i);
L.moveDog(db, 'B', date, 'Tony', 'top', 'with Rebecca');
assert.equal(db.days[date].dogs.Tony, 'top');
assert.match(db.events[0].text, /Tony from Middle to Top: "with Rebecca"/);

L.saveProfile(db, 'A', { bio: 'hi', photo: 'p' });
L.saveProfile(db, 'A', { bio: 'yo' });
assert.deepEqual(db.people.A, { bio: 'yo', photo: 'p' });

assert.equal(db.dogs.Tony.createdBy, 'A');
const { history, createdBy, createdAt, tips, ...form } = db.dogs.Tony; // what the edit form sends
L.saveDog(db, 'Bo', { ...form, allergies: 'beef' });
assert.equal(db.dogs.Tony.history[0].what, 'changed allergies');
assert.equal(db.dogs.Tony.createdBy, 'A');
for (let i = 0; i < 500; i++) L.addPhoto(db, 'Cy', { path: 'p', type: 'image/jpeg' }, ['Tony'], '');
assert.equal(db.photos.length, 500);
assert.equal(db.dogs.Tony.history.length, 504); // created, edit, check-in, move, 500 photos: none dropped by the feed cap
assert.equal(db.dogs.Tony.history.at(-1).who, 'A');

const m = L.empty();
for (const [id, extra] of [['Brody'], ['Griffin'], ['Teaspoon'], ['Bart', { avoid: ['Brody'] }], ['Max', { noSmalls: true }]]) L.saveDog(m, 'A', dog(id, extra));
L.startDay(m, 'A', date);
for (const id of ['Brody', 'Griffin', 'Teaspoon']) L.checkIn(m, 'A', date, id, 'middle');
assert.throws(() => L.checkIn(m, 'A', date, 'Bart', 'middle'), /can't be with Brody/);
assert.throws(() => L.checkIn(m, 'A', date, 'Max', 'small'), /can't go into Smalls/);
assert.ok(!L.rank(m, date, 'Max').some((r) => r.yard === 'small'));
L.checkIn(m, 'A', date, 'Bart', 'small');
assert.throws(() => L.moveDog(m, 'A', date, 'Bart', 'middle', 'x'), /can't be with/);
assert.throws(() => L.moveDog(m, 'A', date, 'Brody', 'small', 'x'), /can't be with Bart/);
L.moveDog(m, 'Jo', date, 'Brody', 'home', 'third wheeling', ['Griffin', 'Teaspoon']);
assert.equal(m.days[date].dogs.Brody, undefined);
assert.match(m.dogs.Brody.history[0].what, /because of Griffin, Teaspoon: "third wheeling"/);
assert.equal(m.dogs.Griffin.history[0].who, 'Jo');

assert.throws(() => L.addTraining(db, 'Sam', { title: 't', text: 'x' }), /Only Austin/);
L.addTraining(db, 'Austin', { title: 'Gates', text: '', media: { path: 'v', type: 'video/mp4' } });
const tid = db.training[0].id;
L.watch(db, 'Sam', tid, [[0, 10], [90, 100]], 100); // skipped the middle
assert.deepEqual([db.training[0].views.Sam.pct, db.training[0].views.Sam.done], [20, false]);
L.watch(db, 'Sam', tid, [[5, 96]], 100);
assert.equal(db.training[0].views.Sam.done, true);
L.acknowledge(db, 'Sam', tid);
assert.ok(db.training[0].views.Sam.ack);
L.comment(db, 'Sam', tid, 'got it');

L.addNote(m, 'Jo', date, 'Brody', 'calmer after lunch');
assert.equal(m.dogs.Brody.comments[0].text, 'calmer after lunch');
L.endDay(m, 'Jo', date);
assert.throws(() => L.checkIn(m, 'A', date, 'Brody', 'middle'), /day has ended/);
const r = L.recap(m, date);
assert.deepEqual([r.dogs.length, r.wentHome, r.yardMoves, r.notes.length], [4, 1, 0, 1]);
L.reopenDay(m, 'Jo', date);
L.checkIn(m, 'A', date, 'Brody', 'middle');

const g = L.empty(), past = '2020-05-01';
for (const id of ['A1', 'B1', 'H1']) L.saveDog(g, 'A', dog(id));
L.startDay(g, 'A', past);
for (const id of ['A1', 'B1', 'H1']) L.checkIn(g, 'A', past, id, 'middle');
assert.throws(() => L.timeoutStart(g, 'Jo', past, 'H1', ' '), /why/i);
L.timeoutStart(g, 'Jo', past, 'H1', 'humping');
L.timeoutEnd(g, 'Al', past, 'H1');
L.endDay(g, 'Jo', past);
assert.deepEqual(L.timeouts(g).map((t) => [t.by, t.outBy, t.why]), [['Jo', 'Al', 'humping']]);
assert.deepEqual(L.dayReport(g, past, 'A1').mates.sort(), ['B1', 'H1']);
assert.equal(L.learned(g).mates.A1.B1, 1); // both stayed all day
assert.equal(L.learned(g).mates.A1.H1, undefined);
assert.deepEqual(L.learned(g).yards.H1.middle, { good: 0, rough: 1 });
assert.ok(L.friendship(g, 'A1', 'B1') > 50);
assert.ok(L.fit(g, '2020-05-02', 'A1', 'middle').score > L.fit(g, '2020-05-02', 'H1', 'middle').score);
assert.equal(L.duration(65 * 60000), '1 h 5 min');
assert.equal(L.timeLeft({ at: 0, mins: 10 }, 4 * 60000), '6 min left');
assert.equal(L.timeLeft({ at: 0, mins: 10 }, 11 * 60000), "time's up");
assert.equal(L.timeLeft({ at: 0 }, 3 * 60000), 'in 3 min');

const e = L.empty();
L.saveDog(e, 'A', dog('Zed', { energy: 2 }));
assert.equal(L.energyOf(e.dogs.Zed), 2);
L.voteEnergy(e, 'B', 'Zed', 5);
assert.equal(L.energyOf(e.dogs.Zed), 4); // tie between 2 and 5
L.voteEnergy(e, 'C', 'Zed', 5);
assert.equal(L.energyOf(e.dogs.Zed), 5); // majority
assert.throws(() => L.voteEnergy(e, 'C', 'Zed', 9), /1 to 5/);
L.startDay(e, 'A', date);
assert.equal(L.yardEnergy(e, date, 'middle').label, 'Empty');
for (const id of ['Zed', 'Y', 'X']) { if (id !== 'Zed') L.saveDog(e, 'A', dog(id, { energy: 5 })); L.checkIn(e, 'A', date, id, 'middle'); }
assert.equal(L.yardEnergy(e, date, 'middle').label, 'Chaotic');

const o = L.empty();
L.saveDog(o, 'A', dog('Q'));
L.startDay(o, 'A', date);
L.checkIn(o, 'A', date, 'Q', 'middle');
for (const to of ['top', 'small', 'middle']) { L.moveDog(o, 'A', date, 'Q', to, 'rotate'); assert.equal(o.days[date].dogs.Q, to); }
assert.ok(o.days[date].open.includes('top'));

const y = L.empty();
assert.deepEqual(L.yardsOf(dog('old', { yard: 'top' })), ['top']);
assert.throws(() => L.saveDog(y, 'A', dog('N', { noSmalls: true, yards: ['small', 'top'] })), /untick Smalls/);
L.saveDog(y, 'A', dog('N', { yards: ['middle', 'top'] }));
for (const yard of ['middle', 'top']) assert.match(L.fit(y, date, 'N', yard).why.join(), /does best/);

const a = L.empty();
L.dailyLogin(a, 'Jo', '2026-12-31'); L.dailyLogin(a, 'Jo', '2026-12-31');
assert.equal(a.logins.Jo.length, 1); // once per day
assert.equal(L.points(a, 'Jo'), 10 + 25);
L.dailyLogin(a, 'Jo', '2027-01-01'); L.dailyLogin(a, 'Jo', '2027-01-02');
assert.equal(L.stats(a, 'Jo').streak, 3); // across the new year
L.saveDog(a, 'Jo', dog('R'));
L.startDay(a, 'Jo', date);
L.checkIn(a, 'Jo', date, 'R', 'middle');
for (const to of ['top', 'small', 'middle']) L.moveDog(a, 'Jo', date, 'R', to, 'rotate');
assert.equal(L.stats(a, 'Jo').moves, 1); // back and forth counts once
assert.equal(L.stats(a, 'Jo').profiles, 1);
assert.equal(L.achievements(a, 'Jo').find((x) => x.id === 'profiles').tier, 1);
assert.equal(L.points(a, 'Nobody'), 0);

L.saveProfile(a, 'Al', {});
L.saveProfile(a, 'Bea', {});
assert.deepEqual(L.leaderboard(a).map((r) => [r.who, r.rank]), [['Jo', 1], ['Al', 2], ['Bea', 2]]);

const b = L.empty();
L.saveDog(b, 'A', dog('Me'));
L.saveDog(b, 'A', dog('Pal', { yards: ['middle'] }));
L.saveDog(b, 'A', dog('Foe', { yards: ['top'] }));
b.dogs.Me.friends = ['Pal']; b.dogs.Me.avoid = ['Foe'];
assert.equal(L.bestYard(b, 'Me')[0].yard, 'middle'); // follows the friend, away from the foe
assert.equal(L.bestYard(b, 'Me').at(-1).yard, 'top');
assert.match(L.bestYard(b, 'Me')[0].why.join(), /Pal/);
L.setBest(b, 'A', 'Me', 'middle');
assert.equal(b.dogs.Me.best, 'middle');

const c = L.empty();
for (const [id, energy] of [['Hi', 5], ['Lo', 1], ['New', 5]]) L.saveDog(c, 'A', dog(id, { energy }));
L.startDay(c, 'A', date);
L.checkIn(c, 'A', date, 'Hi', 'middle');
L.checkIn(c, 'A', date, 'Lo', 'small');
assert.equal(L.rank(c, date, 'New')[0].yard, 'middle'); // joins the yard with matching energy
assert.match(L.fit(c, date, 'New', 'small').why.join(), /against a yard/);

const before = L.friendship(db, 'Tony', 'Rebecca');
L.ratePair(db, 'A', date, 'Tony', 'Rebecca', false);
assert.ok(L.friendship(db, 'Tony', 'Rebecca') < before);
assert.equal(L.friendship(db, 'Greg', 'Rebecca'), null);

const entry = await lock('correct-horse-battery', { repo: 'a/b', token: 't' });
assert.ok(!JSON.stringify(entry).includes('a/b'));
assert.deepEqual(await unlock('correct-horse-battery', entry), { repo: 'a/b', token: 't' });
await assert.rejects(unlock('wrong-password-123', entry), /Wrong/);

assert.equal(await userId(' Austin '), await userId('austin'));

// two people saving at once: the second save is replayed on the first one's copy
let file = JSON.stringify(L.empty()), version = 1, raced = false;
const json = (status, body) => new Response(JSON.stringify(body), { status });
globalThis.fetch = async (url, opts) => {
  if (opts.method !== 'PUT') return json(200, { sha: String(version), content: Buffer.from(file).toString('base64') });
  const body = JSON.parse(opts.body);
  if (!raced) { raced = true; const other = JSON.parse(file); L.startDay(other, 'Other', date); file = JSON.stringify(other); version++; }
  if (body.sha !== String(version)) return json(409, { message: 'conflict' });
  file = Buffer.from(body.content, 'base64').toString(); version++;
  return json(200, { content: { sha: String(version) } });
};
await githubStore({ repo: 'a/b', token: 't' }).update((d) => L.saveDog(d, 'Me', dog('Zoë')), 'x');
assert.ok(JSON.parse(file).days[date] && JSON.parse(file).dogs['Zoë']);

// what one phone saves, another already-open phone picks up on its next poll
globalThis.fetch = async (url, opts) => {
  if (opts.method === 'PUT') { file = Buffer.from(JSON.parse(opts.body).content, 'base64').toString(); version++; return json(200, { content: { sha: String(version) } }); }
  if (opts.headers['If-None-Match'] === `"${version}"`) return new Response(null, { status: 304 });
  return new Response(JSON.stringify({ sha: String(version), content: Buffer.from(file).toString('base64') }), { headers: { etag: `"${version}"` } });
};
const phoneA = githubStore({ repo: 'a/b', token: 't' }), phoneB = githubStore({ repo: 'a/b', token: 't' });
await phoneB.load(); await phoneB.load();
await phoneA.update((d) => L.saveProfile(d, 'Sam', { bio: 'synced' }), 'x');
assert.equal((await phoneB.load()).people.Sam.bio, 'synced');

console.log('all checks passed');
