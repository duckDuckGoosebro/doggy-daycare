// node test.mjs
import { makeLevel, LEVELS } from './pet-puzzle.js';
import assert from 'node:assert/strict';
import * as L from './logic.js';
import * as P from './pet.js';
import * as Y from './yard-sim.js';
import * as M from './market.js';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { drawDog, renderDog, setAtlas, tidy, ANIMS } from './dog-art.js';
import { lock, unlock, userId, githubStore } from './store.js';

// the sprite sheet as pixels: 8-bit palette PNG, the way export saved it
function readPng(file) {
  const b = fs.readFileSync(new URL(file, import.meta.url)), idat = [];
  let pal, width, height;
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8), c = b.subarray(o + 8, o + 8 + n); if (type === 'IHDR') { width = c.readUInt32BE(0); height = c.readUInt32BE(4); } if (type === 'PLTE') pal = c; if (type === 'IDAT') idat.push(c); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), data = new Uint8Array(width * height * 4);
  let up = new Uint8Array(width);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (width + 1)], row = raw.subarray(y * (width + 1) + 1, (y + 1) * (width + 1));
    for (let x = 0; x < width; x++) {
      const a = x ? row[x - 1] : 0, u = up[x], c = x ? up[x - 1] : 0, pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      row[x] += [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][filter];
      data.set([...pal.subarray(row[x] * 3, row[x] * 3 + 3), 255], (y * width + x) * 4);
    }
    up = row;
  }
  return { data, width };
}

const db = L.empty(), date = '2027-01-01';
const dog = (id, extra) => ({ id, name: id, size: 'medium', energy: 3, friends: [], avoid: [], ...extra });
L.saveDog(db, 'A', dog('Tony', { energy: 5 }));
L.saveDog(db, 'A', dog('Greg', { energy: 5, avoid: ['Tony'] }));
L.saveDog(db, 'A', dog('Rebecca', { friends: ['Tony'], yard: 'top' }));
assert.deepEqual(db.dogs.Tony.avoid, ['Greg']);
assert.deepEqual(db.dogs.Tony.friends, ['Rebecca']);

{ // regulars: two visits or more, most first; deleted dogs never
  const r = { dogs: { a: { name: 'Ann' }, b: { name: 'Bo' }, c: { name: 'Cy' } }, days: { '2026-12-01': { dogs: { a: 'top' }, seen: { b: true, gone: true } }, '2026-12-02': { dogs: { a: 'top', b: 'top', gone: 'top' }, seen: { a: true } }, '2026-12-03': { dogs: { b: 'top', c: 'top' } } } };
  assert.deepEqual(L.regulars(r), ['b', 'a']);
  assert.deepEqual(L.regulars(L.empty()), []);
}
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

// ---------- virtual dog ----------
const v = L.empty(), H = 36e5, t0 = Date.parse('2027-01-04T09:00');
for (let i = 1; i <= 9; i++) L.dailyLogin(v, 'Jo', `2027-01-0${i}`); // 90 + streak 25 + 50 + regular 25
const work = L.points(v, 'Jo');
assert.equal(P.wallet(v, 'Jo'), work);
assert.ok(Object.keys(P.BREEDS).length >= 51);
for (const [name, breed] of Object.entries(P.BREEDS)) for (const grow of [0, 1]) assert.doesNotMatch(String(drawDog(breed, { grow })), /NaN|undefined/, name);
setAtlas(readPng('dog-sprites.png'));
const [part, parts] = (process.argv[2] || '0/1').split('/').map(Number); // `node test.mjs 0/4` draws a quarter of the breeds, so four runs can share the work
for (const [name, look] of Object.entries(P.BREEDS).filter((_, i) => i % parts === part)) for (const grow of [0, 1]) for (const [anim, [frames]] of Object.entries(ANIMS)) {
  tidy.lost = 0;
  const { data } = renderDog(look, { grow }, anim, frames >> 1);
  assert.ok(data.some(Boolean), `${name} ${anim} is drawn`);
  assert.ok(tidy.lost < 40, `${name} ${anim}: a part came loose`);
}
assert.throws(() => P.ops.use(v, 'Jo', 'water', t0), /Adopt/);
assert.throws(() => P.ops.adopt(v, 'Jo', { name: 'Rex', breed: 'constructor' }, t0), /Pick a breed/);
P.ops.adopt(v, 'Jo', { name: ' Rex ', breed: 'Beagle' }, t0);
assert.throws(() => P.ops.adopt(v, 'Jo', { name: 'Two', breed: 'Pug' }, t0), /already/);
const rex = v.pets.Jo;
assert.deepEqual([rex.name, P.stage(rex), P.growth(rex)], ['Rex', 'Puppy', 0]);

P.ops.use(v, 'Jo', 'kibble', t0);
assert.equal(rex.need.food, 85);
assert.equal(P.needs(rex, t0 + 5 * H).food, 65);
assert.equal(P.needs(rex, t0 + 500 * H).food, 5); // a long break never goes below 5
assert.equal(P.messes(rex, t0 + 500 * H), 3);
P.ops.use(v, 'Jo', 'kibble', t0);
assert.throws(() => P.ops.use(v, 'Jo', 'kibble', t0), /full/);

assert.throws(() => P.ops.use(v, 'Jo', 'frisbee', t0), /no frisbee/);
assert.throws(() => P.ops.equip(v, 'Jo', 'cap', t0), /Buy/);
assert.throws(() => P.ops.buy(v, 'Jo', 'crown', t0), /more points/);
assert.throws(() => P.ops.buy(v, 'Jo', 'kibble', t0), /not for sale/);
P.ops.buy(v, 'Jo', 'cap', t0);
assert.equal(P.wallet(v, 'Jo'), work - 30);
assert.equal(L.points(v, 'Jo'), work); // spending leaves the leaderboard alone
assert.throws(() => P.ops.buy(v, 'Jo', 'cap', t0), /already/);
P.ops.equip(v, 'Jo', 'cap', t0); assert.equal(rex.wear.hat, 'cap');
P.ops.equip(v, 'Jo', 'cap', t0); assert.equal(rex.wear.hat, undefined);
P.ops.buy(v, 'Jo', 'bone', t0);
P.ops.use(v, 'Jo', 'bone', t0 + 10 * H);
assert.throws(() => P.ops.use(v, 'Jo', 'bone', t0 + 20 * H), /no bone/);

assert.equal(P.ops.finish(v, 'Jo', 'catch', 20, date, t0), 5);
assert.throws(() => P.ops.finish(v, 'Jo', 'catch', NaN, date, t0), /Unknown/);
let wonToday = 5;
for (let i = 0; i < 9; i++) wonToday += P.ops.finish(v, 'Jo', 'catch', 1e9, date, t0);
assert.equal(wonToday, P.DAILY_MAX);
assert.equal(P.ops.finish(v, 'Jo', 'catch', 40, '2027-01-05', t0), 10); // a new day

rex.need.rest = 20; P.ops.sleep(v, 'Jo', true, rex.at);
assert.throws(() => P.ops.use(v, 'Jo', 'water', rex.at), /asleep/);
assert.equal(P.isAsleep(rex, rex.at + H), true);
assert.equal(P.isAsleep(rex, rex.at + 3 * H), false); // rested, so awake
rex.xp = P.xpFor(P.GROWN_LEVEL);
assert.deepEqual([P.stage(rex), P.growth(rex)], ['Grown-up dog', 1]);

const bad = (change) => () => P.ops.customize(v, 'Jo', { name: 'Rex', breed: 'Pug', look: { ...P.BREEDS.Pug, ...change } }, t0);
assert.throws(bad({ c1: 'red;x' }), /color/);
assert.throws(bad({ ears: 'toString' }), /ears/);
bad({ size: 99 })();
assert.equal(rex.look.size, P.RANGES.size[2]);

// ---------- mutts ----------
for (const [a, b] of [['Pit Bull', 'Poodle'], ['Corgi', 'Great Dane'], ['Pug', 'Siberian Husky']]) {
  const pups = Array.from({ length: P.LITTER }, (_, i) => P.checkLook(P.mutt(a, b, i)));
  assert.equal(new Set(pups.map((x) => JSON.stringify(x))).size, P.LITTER, `${a} x ${b}: every pup differs`);
}
for (const look of Object.values(P.BREEDS)) assert.deepEqual(P.checkLook(look), look);
P.ops.customize(v, 'Jo', { name: 'Rex', breed: 'Pug', mix: 'Beagle', look: P.mutt('Pug', 'Beagle', 2) }, t0);
assert.equal(rex.breed, 'Pug x Beagle');
assert.throws(() => P.bred('Pug', 'Cat'), /breed/);
assert.throws(() => P.bred('Pug', 'Beagle', 9), /breed/);
for (const [text, pair] of Object.entries({ 'Lab / pit mix': ['Labrador Retriever', 'Pit Bull'], 'pitbull x husky': ['Pit Bull', 'Siberian Husky'], 'Golden Retriever mix': ['Golden Retriever', ''], 'Miniature Poodle mix': ['Poodle', ''], 'Goldendoodle': ['Goldendoodle', ''], 'Beagle': ['Beagle', ''], 'mutt': [undefined, ''] })) assert.deepEqual(M.guessParents(text), pair, text);

// ---------- ages ----------
for (const [age, years] of Object.entries({ 7: 7, '7 yrs old': 7, '6 months': 0.5, '10 weeks': 0.19, '1 year 6 months': 1.5, '1 1/2': 1.5, '3-4 years': 4, two: 2, '1/2027': 0, '5/12/2019': 7.67, 2019: 7.5, puppy: 0.4 })) assert.ok(Math.abs(M.yearsOld({ age }, t0) - years) < 0.03, `${age}: ${M.yearsOld({ age }, t0)}`);
for (const age of ['', undefined, 'unknown', '99', 'constructor']) assert.equal(M.yearsOld({ age }, t0), null);
const lab = (age, more) => M.lifeOf({ age, look: P.BREEDS['Labrador Retriever'], ...more }, t0), gray = (life) => Buffer.from(renderDog({ ...P.BREEDS['Labrador Retriever'], c1: '#3b363c' }, life).data.buffer).toString('hex');
assert.deepEqual(['8 weeks', '1 year', '18 months', '4', '7', '10'].map((a) => lab(a).stage), ['Puppy', 'Puppy', 'Young dog', 'Adult', 'Older dog', 'Senior']);
assert.deepEqual(['8 weeks', '1', '18 months', '4'].map((a) => lab(a).label), ['8 weeks old', '1 year old', '18 months old', '4 years old']);
assert.ok(lab('1').grow < 0.5 && lab('3').grow === 1 && lab('4').old === 0 && lab('7').old > 0 && lab('10').old > lab('7').old);
assert.equal(lab('6', { aged: t0 - 365.25 * 864e5 }).label, '7 years old'); // a year after it was written
assert.notEqual(gray(lab('4')), gray(lab('10')));

// ---------- typed colors ----------
const dressed = (breed, color = '') => M.lookOf({ id: 'x', breed, color }), coats = ({ pattern, c1, c2 }) => [pattern, c1, c2], [BLACK, WHITE, RED, GRAY] = ['#3b363c', '#f8f4ec', '#b8642f', '#8f949c'];
assert.deepEqual(coats(dressed('Black lab')).slice(0, 2), ['solid', BLACK]);
assert.deepEqual(coats(dressed('Goldendoodle', 'red and gray')), ['patches', GRAY, RED]);
assert.equal(dressed('red and gray goldendoodle').coat, 'curly');
assert.deepEqual(coats(dressed('black and white pit bull')), ['tuxedo', BLACK, WHITE]);
assert.deepEqual(coats(dressed('Pit mix', 'brindle')).slice(0, 1), ['brindle']);
assert.deepEqual(coats(dressed('German Shepherd', 'black and tan')), ['saddle', '#c98b4e', BLACK]);
assert.deepEqual(coats(dressed('brindle pit')), ['brindle', '#b5793f', '#4a3026']);
assert.equal(dressed('tricolor beagle').pattern, 'saddle');
assert.equal(M.guessBreed('old toy poodle'), 'Toy Poodle');
assert.equal(dressed('Poodle').wheels, undefined);
assert.equal(P.checkLook(dressed('toy poodle in a wheelchair', 'black')).wheels, 'back');
assert.equal(P.checkLook({ ...P.BREEDS.Pug, wheels: 'constructor' }).wheels, undefined);
for (const plain of ['Golden Retriever', 'Beagle', 'Merle Doodle', 'Blue Brindle Pit']) assert.deepEqual(dressed(plain), P.BREEDS[plain], plain);
for (const text of ['tricolor beagle', 'light brown and white mutt', 'merle', 'red tri aussie', 'constructor', 'black white red gray pug']) P.checkLook(dressed(text));
assert.deepEqual(M.guessParents('red pit mix'), ['Pit Bull', '']);

// ---------- 3D yards ----------
{
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, herd = Y.newHerd(), spent = {};
  const list = Array.from({ length: 90 }, (_, i) => ({ id: `d${i}`, name: `D${i}`, yard: ['small', 'middle', 'top'][i % 3], energy: 1 + Math.floor(i / 3) % 5 }));
  Y.gather(herd, list, rnd);
  for (let i = 0; i < 30 * 120; i++) {
    Y.step(herd, 1 / 30, rnd);
    for (const d of herd.dogs.values()) { assert.ok(Math.abs(d.x) < Y.WIDTH / 2 && Math.abs(d.z) < Y.DEPTH / 2, `${d.name} left the yard while ${d.doing}`); const s = (spent[d.energy] ||= { sleep: 0, run: 0 }); if (d.anim in s) s[d.anim]++; }
  }
  assert.ok(spent[1].sleep > spent[3].sleep && spent[3].sleep > spent[5].sleep, 'mellow dogs sleep more');
  assert.ok(spent[5].run > spent[3].run && spent[3].run > spent[1].run, 'wild dogs run more');
  Y.gather(herd, list.slice(1).map((d) => (d.id === 'd1' ? { ...d, yard: 'top' } : d)), rnd); // one went home, one changed yards
  assert.equal(herd.dogs.size, 89); assert.equal(herd.dogs.get('d1').yard, 'top');
  Y.step(herd, 1 / 30, rnd); assert.ok([...herd.dogs.values()].every((d) => Y.says(d).startsWith(d.name)));
}

// ---------- dog market ----------
{
const m = L.empty(), t1 = t0 + M.KEEP_FOR, buy = (who, id, now = t0) => M.buyDog(m, who, id, m.owners?.[id]?.ask || M.worth(m, id).price, now);
for (const [id, energy] of [['Calm', 1], ['Wild', 5], ['Star', 3]]) L.saveDog(m, 'A', dog(id, { energy }));
for (const who of ['A', 'B']) for (let i = 1; i <= 20; i++) L.dailyLogin(m, who, `2027-01-${String(i).padStart(2, '0')}`);
const priced = (age) => { m.dogs.Star.age = age; const { price } = M.worth(m, 'Star'); delete m.dogs.Star.age; return price; };
assert.ok(priced('3 months') > priced('4') && priced('4') > priced('12'));
assert.ok(M.worth(m, 'Calm').price > M.worth(m, 'Star').price && M.worth(m, 'Star').price > M.worth(m, 'Wild').price); // wild dogs cost less
const before = M.worth(m, 'Star').price, start = P.wallet(m, 'A'), total = () => P.wallet(m, 'A') + P.wallet(m, 'B');
assert.throws(() => M.buyDog(m, 'A', 'Star', before - 5, t0), /now costs/);
assert.throws(() => M.buyDog(m, 'Nobody', 'Star', before, t0), /more points/);
buy('A', 'Star');
assert.deepEqual([M.ownerOf(m, 'Star'), P.wallet(m, 'A')], ['A', start - before]);
assert.throws(() => buy('B', 'Star'), /not for sale/); // one owner only
assert.throws(() => M.sellDog(m, 'A', 'Star', M.sellPrice(m, 'Star'), t0), /for a day/);
for (let i = 0; i < 4; i++) m.photos.push({ id: `p${i}`, by: 'A', at: t0 + i * 864e5, dogs: ['Star'] });
assert.ok(M.worth(m, 'Star').price > before); // photos make a dog worth more
for (const n of [-5, 1.5, NaN, 1e9]) assert.throws(() => M.askFor(m, 'A', 'Star', n), /whole number/);
assert.throws(() => M.askFor(m, 'B', 'Star', 5), /not yours/);
M.askFor(m, 'A', 'Star', 60);
const sum = total(); buy('B', 'Star');
assert.deepEqual([M.ownerOf(m, 'Star'), total(), m.owners.Star.ask], ['B', sum, undefined]);
buy('A', 'Wild');
assert.throws(() => M.offerTrade(m, 'A', { want: 'Star', points: -9 }, t0), /whole number/);
assert.throws(() => M.offerTrade(m, 'A', { want: 'Star', give: 'Calm' }, t0), /not yours/);
M.offerTrade(m, 'A', { want: 'Star', give: 'Wild', points: 10 }, t0);
const offer = M.offersFor(m, 'B')[0], sum2 = total();
assert.throws(() => M.answerTrade(m, 'A', offer.id, true, t0), /Only the owner/);
M.answerTrade(m, 'B', offer.id, true, t0);
assert.deepEqual([M.ownerOf(m, 'Star'), M.ownerOf(m, 'Wild'), total(), m.trades.length], ['A', 'B', sum2, 0]);
M.sellDog(m, 'A', 'Star', M.sellPrice(m, 'Star'), t1);
assert.equal(M.ownerOf(m, 'Star'), undefined);
for (const text of ['', '???', 'pitbull mix', 'GOLDEN retriever', 'constructor']) P.checkLook(M.lookOf({ ...m.dogs.Star, breed: text }));
}

const s = L.empty();
L.startDay(s, 'A', date);
assert.equal(L.onShift(s, 'A', date), undefined);
L.joinYard(s, 'A', date, 'top');
assert.equal(L.onShift(s, 'A', date), 'top');
L.endDay(s, 'A', date);
assert.equal(L.onShift(s, 'A', date), undefined); // the puppy wakes when the day ends

for (const game of Object.keys(P.GAMES)) for (const score of [0, 25, 1000]) {
  const won = P.GAMES[game].pay(score);
  assert.ok(Number.isFinite(won), `${game} pays a number`);
}

for (let n = 1; n <= LEVELS; n++) {
  const { w, h, holes, pieces } = makeLevel(n), seen = new Set(holes);
  for (const { at, cells } of pieces) {
    assert.ok(cells.length >= 3 && cells.length <= 6, `level ${n}: piece size`);
    for (const [x, y] of cells) { const i = (at[1] + y) * w + at[0] + x; assert.ok(at[0] + x < w && at[1] + y < h && !seen.has(i), `level ${n}: overlap`); seen.add(i); }
    const joined = [cells[0]];
    for (const a of joined) for (const b of cells) if (!joined.includes(b) && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1) joined.push(b);
    assert.equal(joined.length, cells.length, `level ${n}: a piece is in two parts`);
  }
  assert.equal(seen.size, w * h, `level ${n}: gaps`);
}
assert.deepEqual(makeLevel(42), makeLevel(42)); // everyone gets the same level

assert.deepEqual(P.gameBoard({ pets: { A: { name: 'x', best: { run: 5 } }, B: { name: 'y', best: { run: 9 } }, C: { name: 'z', best: { run: 9 } }, D: { name: 'w', best: {} } } }, 'run').map((r) => [r.who, r.rank]), [['B', 1], ['C', 1], ['A', 3]]);

const w = L.empty();
L.saveDog(w, 'A', dog('M'));
for (const [d, to] of [['2026-12-24', 'top'], ['2026-12-30', 'top'], ['2027-01-01', 'small']]) { L.startDay(w, 'A', d); L.checkIn(w, 'A', d, 'M', 'middle'); L.moveDog(w, 'Jo', d, 'M', to, 'rowdy'); }
assert.equal(L.weekMoves(w, 'M', '2027-01-01').length, 2); // the 24th is over a week ago
assert.deepEqual(L.moveAlerts(w, '2027-01-01'), []);
L.moveDog(w, 'Jo', '2027-01-01', 'M', 'middle', 'again');
assert.equal(L.moveAlerts(w, '2027-01-01')[0].moves.length, 3);
assert.throws(() => L.seeAlert(w, 'Jo', 'M'), /Austin/);
w.seenAlerts = { M: Date.now() };
assert.deepEqual(L.moveAlerts(w, '2027-01-01'), []);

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
