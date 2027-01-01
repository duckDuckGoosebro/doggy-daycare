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
L.checkIn(db, 'A', date, 'Greg', 'middle');
L.joinYard(db, 'B', date, 'top');
L.checkIn(db, 'B', date, 'Rebecca', 'top');
assert.equal(L.suggestions(db, date).find((s) => s.id === 'Tony').to, 'top');
assert.throws(() => L.moveDog(db, 'B', date, 'Tony', 'top', '  '), /why/i);
L.moveDog(db, 'B', date, 'Tony', 'top', 'with Rebecca');
assert.equal(db.days[date].dogs.Tony, 'top');
assert.match(db.events[0].text, /Tony from Middle to Top: "with Rebecca"/);

L.saveProfile(db, 'A', { bio: 'hi', photo: 'p' });
L.saveProfile(db, 'A', { bio: 'yo' });
assert.deepEqual(db.people.A, { bio: 'yo', photo: 'p' });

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
