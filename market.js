// The dog market: each day care dog can belong to one person. Pure like logic.js.
import { energyOf, uid, today } from './logic.js';
import { BREEDS, mutt, wallet } from './pet.js';

// ---------- what a day care dog looks like as a sprite ----------
// [name, markings, main color, second, accent]
export const COLORS = [
  ['Golden', 'solid', '#e3ad60', '#f6e3bd', '#e3ad60'], ['Cream', 'solid', '#f0dcb4', '#fff7e6', '#f0dcb4'], ['Snow white', 'solid', '#f8f4ec', '#f8f4ec', '#f8f4ec'], ['Jet black', 'solid', '#3b363c', '#3b363c', '#3b363c'],
  ['Chocolate', 'solid', '#74492c', '#a87a50', '#74492c'], ['Red', 'solid', '#b8642f', '#e5b98a', '#b8642f'], ['Blue gray', 'solid', '#6d7f93', '#f8f4ec', '#6d7f93'], ['Silver', 'solid', '#a9aeb6', '#e8ebee', '#a9aeb6'],
  ['Apricot', 'solid', '#e9a66e', '#fbe2c4', '#e9a66e'], ['Lilac', 'solid', '#b3a0a8', '#eee4e6', '#b3a0a8'],
  ['Tuxedo', 'tuxedo', '#3b363c', '#f8f4ec', '#3b363c'], ['Blue tuxedo', 'tuxedo', '#6d7f93', '#f8f4ec', '#6d7f93'], ['Chocolate tuxedo', 'tuxedo', '#74492c', '#f8f4ec', '#74492c'], ['Fawn and white', 'tuxedo', '#dbb37d', '#f8f4ec', '#dbb37d'], ['Three colors', 'tuxedo', '#3b363c', '#f8f4ec', '#b8642f'],
  ['Red and white', 'belly', '#c9692f', '#f8f4ec', '#f8f4ec'], ['Gray wolf', 'belly', '#7c8796', '#f8f4ec', '#f8f4ec'], ['Black and white', 'belly', '#45454d', '#f8f4ec', '#f8f4ec'], ['Sable', 'belly', '#a06a3c', '#f2e0c0', '#f2e0c0'],
  ['Black and tan', 'points', '#3b363c', '#c07a3e', '#c07a3e'], ['Chocolate and tan', 'points', '#74492c', '#d19a62', '#d19a62'], ['Blue and tan', 'points', '#66717f', '#d19a62', '#d19a62'],
  ['Tan saddle', 'saddle', '#cf8f52', '#3f3a40', '#f8f4ec'], ['Red saddle', 'saddle', '#b8642f', '#5b3a2a', '#f8f4ec'], ['Lemon saddle', 'saddle', '#f0d9a8', '#dba64f', '#f8f4ec'],
  ['Brown patches', 'patches', '#f8f4ec', '#a8622f', '#f8f4ec'], ['Black patches', 'patches', '#f8f4ec', '#3b363c', '#f8f4ec'], ['Golden patches', 'patches', '#f8f4ec', '#e0a24e', '#f8f4ec'], ['Gray patches', 'patches', '#f8f4ec', '#7f8b99', '#f8f4ec'],
  ['Black spots', 'spots', '#f8f4ec', '#3b363c', '#f8f4ec'], ['Brown spots', 'spots', '#f8f4ec', '#7a4a2c', '#f8f4ec'], ['Roan', 'spots', '#b9a49a', '#6b412a', '#b9a49a'],
  ['Fawn mask', 'mask', '#dbb37d', '#3b363c', '#dbb37d'], ['Red mask', 'mask', '#b8642f', '#3b2a28', '#b8642f'], ['Brindle', 'brindle', '#b5793f', '#4a3026', '#b5793f'], ['Dark brindle', 'brindle', '#5f4435', '#2e2424', '#5f4435'], ['Blue brindle', 'brindle', '#8a93a0', '#4d5563', '#8a93a0'],
  ['Blue merle', 'merle', '#93a3b8', '#3b3f49', '#f8f4ec'], ['Red merle', 'merle', '#d9a27a', '#8a4526', '#f8f4ec'], ['Lilac merle', 'merle', '#c9b9c6', '#85707f', '#f8f4ec'],
  ['Bubblegum', 'belly', '#f58fb6', '#fff0f6', '#fff0f6'], ['Cotton candy', 'merle', '#8fd0f0', '#f59ac6', '#ffffff'], ['Mint chip', 'spots', '#9fe3c6', '#5b3b30', '#9fe3c6'], ['Ocean', 'belly', '#2f86c9', '#c9f0ff', '#c9f0ff'],
  ['Galaxy', 'merle', '#4a3a8c', '#8d5fd3', '#f2b5ff'], ['Lava', 'brindle', '#e2532d', '#5a1f24', '#e2532d'], ['Grape', 'tuxedo', '#7d55b5', '#f0e4ff', '#7d55b5'], ['Lime', 'points', '#8cc63f', '#f3f7b0', '#f3f7b0'],
  ['Rainbow', 'patches', '#ffd257', '#ef5f8e', '#5cc1e8'], ['Zombie', 'patches', '#8fb58a', '#57705a', '#8fb58a'], ['Solid gold', 'solid', '#ffc933', '#ffe88a', '#ffc933'], ['Midnight', 'points', '#26304f', '#5f7fd6', '#5f7fd6'],
].map(([name, pattern, c1, c2, c3]) => ({ name, pattern, c1, c2, c3 }));

const NICKNAMES = { lab: 'Labrador Retriever', golden: 'Golden Retriever', gsd: 'German Shepherd', doodle: 'Labradoodle', pit: 'Pit Bull', pitbull: 'Pit Bull', pittie: 'Pit Bull', staffy: 'Pit Bull', aussie: 'Australian Shepherd', frenchie: 'French Bulldog', heeler: 'Australian Cattle Dog', yorkie: 'Yorkshire Terrier', husky: 'Siberian Husky', berner: 'Bernese Mountain Dog', doxie: 'Dachshund', malinois: 'Belgian Malinois', schnauzer: 'Miniature Schnauzer', gsp: 'German Shorthaired Pointer', rottie: 'Rottweiler', poo: 'Poodle', dane: 'Great Dane', dobie: 'Doberman' };
const score = (s) => [...s].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
// color and marking words people write about a dog
const PAINTS = { black: '#3b363c', white: '#f8f4ec', cream: '#f0dcb4', ivory: '#f5ead2', yellow: '#e8cf98', blonde: '#e8cf98', golden: '#e3ad60', gold: '#e3ad60', apricot: '#e9a66e', orange: '#dd8738', red: '#b8642f', rust: '#a84a22', ginger: '#c9692f', copper: '#b8642f',
  tan: '#c98b4e', fawn: '#dbb37d', sand: '#dbb37d', sable: '#a06a3c', brown: '#74492c', chocolate: '#74492c', liver: '#6b412a', gray: '#8f949c', grey: '#8f949c', silver: '#a9aeb6', blue: '#6d7f93', lilac: '#b3a0a8', pink: '#f58fb6', purple: '#7d55b5', green: '#8cc63f' };
const MARKS = { brindle: 'brindle', merle: 'merle', spots: 'spots', spotted: 'spots', speckled: 'spots', ticked: 'spots', roan: 'spots', dapple: 'merle', harlequin: 'merle', patches: 'patches', patched: 'patches', patchy: 'patches', parti: 'patches', piebald: 'patches', pied: 'patches', saddle: 'saddle', tuxedo: 'tuxedo', mask: 'mask', masked: 'mask', solid: 'solid', tricolor: 'tuxedo', tri: 'tuxedo' };
const wordsOf = (text) => String(text || '').toLowerCase().match(/[a-z]+/g) || [];
const isPaint = (w) => w !== 'golden' && (Object.hasOwn(PAINTS, w) || Object.hasOwn(MARKS, w));
const light = (hex) => [3, 4, 1].reduce((n, k, i) => n + k * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);
const toward = (hex, to, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`;
// a look in the colors the text talks about: "black lab", "red and gray goldendoodle", "blue merle", "light brown and white"
export function colored(breed, color, look) {
  if (/wheel/i.test(breed)) look = { ...look, wheels: 'back' }; // "poodle in a wheelchair"
  const named = wordsOf(guessParents(breed).join(' ')), words = [...wordsOf(breed).filter((w) => !named.includes(w)), ...wordsOf(color)], marks = words.find((w) => Object.hasOwn(MARKS, w));
  const colors = [...new Set(words.flatMap((w, i) => (Object.hasOwn(PAINTS, w) ? [{ light: toward(PAINTS[w], 255, 0.35), dark: toward(PAINTS[w], 20, 0.35) }[words[i - 1]] || PAINTS[w]] : [])))].slice(0, 3);
  if (/^tri/.test(marks) && colors.length < 3) colors.splice(0, 3, PAINTS.black, PAINTS.white, PAINTS.red);
  if (!colors.length && !marks) return look;
  const [a, b, c] = colors.length ? colors.sort((x, y) => light(x) - light(y)) : [look.c1]; // dark to light
  if (!colors.length && marks === 'brindle') return { ...look, pattern: 'brindle', c1: '#b5793f', c2: '#4a3026', c3: '#b5793f' };
  if (!colors.length && MARKS[marks] === 'merle') return look.pattern === 'merle' ? look : { ...look, pattern: 'merle', c1: '#93a3b8', c2: '#3b3f49', c3: PAINTS.white };
  const pattern = /^tri/.test(marks) && ['saddle', 'merle'].includes(look.pattern) ? look.pattern : marks ? MARKS[marks] : colors.length < 2 ? look.pattern : look.pattern !== 'solid' ? look.pattern : light(c || b) < light(PAINTS.cream) ? 'patches' : 'tuxedo';
  if (c) return pattern === 'tuxedo' || pattern === 'points' || pattern === 'belly' ? { ...look, pattern, c1: a, c2: c, c3: b } : { ...look, pattern, c1: pattern === 'saddle' ? b : c, c2: a, c3: pattern === 'saddle' ? c : b };
  if (b) return ['tuxedo', 'points', 'belly', 'solid'].includes(pattern) ? { ...look, pattern, c1: a, c2: b, c3: b } : { ...look, pattern, c1: b, c2: a, c3: b };
  if (pattern === 'merle') return { ...look, pattern, c1: toward(a, 255, 0.3), c2: toward(a, 20, 0.6), c3: look.pattern === 'merle' ? look.c3 : PAINTS.white };
  if (pattern === 'brindle') return { ...look, pattern, c1: a, c2: toward(a, 20, 0.6), c3: a };
  if ((pattern === 'patches' || pattern === 'spots') && a !== PAINTS.white) return { ...look, pattern, c1: PAINTS.white, c2: a, c3: PAINTS.white };
  const second = { saddle: PAINTS.black, mask: PAINTS.black, tuxedo: PAINTS.white }[pattern]; // markings just asked for need a color of their own
  return { ...look, pattern, c1: a, c2: marks && look.pattern !== pattern && second || (look.c2 === look.c1 ? a : look.c2), c3: look.c3 === look.c1 ? a : look.c3 };
}
// the closest breed we can draw, or nothing
export function guessBreed(text = '') {
  const words = String(text || '').toLowerCase().match(/[a-z]{3,}/g) || [], nick = words.find((w) => Object.hasOwn(NICKNAMES, w));
  const fits = (b) => { const hit = words.filter((w) => !/^(dog|mix|miniature|toy|standard)$/.test(w) && b.toLowerCase().split(' ').includes(w)); return hit.every(isPaint) || !wordsOf(b).every((w) => !isPaint(w) || words.includes(w)) ? 0 : hit.length; }; // "red" alone is no breed, and a plain pit is no Blue Brindle Pit
  if (words.includes('toy') && words.includes('poodle')) return 'Toy Poodle';
  const best = Object.keys(BREEDS).filter((b) => !BREEDS[b].wheels).map((b) => [b, fits(b)]).sort((a, b) => b[1] - a[1])[0];
  return best[1] > (nick ? 1 : 0) ? best[0] : nick && NICKNAMES[nick];
}
// "lab / pit mix" has two parents. Words like "miniature" alone never make a second one
export function guessParents(text = '') {
  const a = guessBreed(text), used = `${a} ${Object.keys(NICKNAMES).filter((n) => NICKNAMES[n] === a).join(' ')} american english german french great toy miniature standard terrier spaniel retriever shepherd`.toLowerCase().split(' ');
  const rest = String(text || '').toLowerCase().split(/[^a-z]+/).filter((w) => !used.includes(w)).join(' ');
  return [a, a && /mix|mutt|cross|\bx\b|\band\b|[/+&]/i.test(text) ? guessBreed(rest) || '' : ''];
}
// a dog without a saved sprite gets one from its breed; an unknown breed always gets the same surprise
export function lookOf(dog) {
  if (dog.look) return dog.look;
  const names = Object.keys(BREEDS), n = score(dog.id || ''), [breed, mix] = guessParents(dog.breed), { name, ...paint } = COLORS[n % 40]; // the first 40 are real dog colors
  return colored(dog.breed, dog.color, mix ? mutt(breed, mix) : { ...BREEDS[breed || names[(n >>> 6) % names.length]], ...(!breed && paint) });
}

// ---------- how old a dog is ----------
const YEAR = 365.25 * 864e5, WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
const isDate = (age) => /\b(?:(\d{1,2})[/.-](?:\d{1,2}[/.-])?)?((?:19|20)\d\d)\b/.exec(age || '');
// the age field is free text: "7", "7 yrs", "8 months", "1 year 3 months", "two", "puppy", "5/12/2019". Nothing when it can't be read
export function yearsOld(dog, now = Date.now()) {
  const born = isDate(dog.age), text = String(dog.age || '').toLowerCase().replace(/[a-z]+/g, (w) => (WORDS.includes(w) ? WORDS.indexOf(w) : w)).replace(/\s*(½|\b1\/2)/g, '.5');
  if (born) return Math.max(0, (now - Date.UTC(born[2], Math.min(12, born[1] || 7) - 1, 1)) / YEAR);
  const parts = [...text.matchAll(/(\d*\.?\d+)\s*-?\s*(y|m|w|d)/g)], plain = /\d*\.?\d+/.exec(text);
  const then = parts.length ? parts.reduce((n, [, v, unit]) => n + v / { y: 1, m: 12, w: 52.18, d: 365.25 }[unit], 0) : plain ? Number(plain[0]) : /pup|baby/.test(text) ? 0.4 : /senior|old|elder/.test(text) ? 11 : /young/.test(text) ? 1.5 : /adult|grown/.test(text) ? 4 : null;
  return then === null || then > 30 ? null : then + Math.max(0, now - (dog.aged || dog.createdAt || now)) / YEAR; // birthdays pass after the profile was written
}
// stage, age in words, and how to draw it: grow 0 to 1, old 0 to 1 (gray face). Big dogs turn old sooner than small ones
export function lifeOf(dog, now) {
  const years = yearsOld(dog, now), months = Math.floor(years * 12 + 0.01);
  if (years === null) return { years, stage: '', label: '', grow: 1, old: 0, value: 1 };
  const old = Math.min(1, Math.max(0, (years - 5.6 - (1 - lookOf(dog).size) * 5) / 5)), many = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} old`;
  const [stage, value] = months <= 12 ? ['Puppy', 1.3] : years < 2.5 ? ['Young dog', 1.15] : old >= 0.7 ? ['Senior', 0.8] : old > 0.2 ? ['Older dog', 0.9] : ['Adult', 1];
  return { years, stage, value, old, label: months < 4 ? many(Math.round(years * 52.18), 'week') : months < 24 && months !== 12 ? many(months, 'month') : many(Math.floor(years + 0.001), 'year'),
    grow: months <= 12 ? Math.max(0.02, Math.min(0.45, years * 0.45)) : Math.min(1, 0.75 + (years - 1) * 0.25) };
}
// what the age field shows: the age today, unless it holds a birthday or words
export const ageText = (dog) => (/\d/.test(dog.age || '') && !isDate(dog.age) && lifeOf(dog).label.replace(' old', '')) || dog.age || '';

// ---------- what a dog is worth ----------
const ENERGY = { 1: 1.25, 2: 1.1, 3: 1, 4: 0.8, 5: 0.6 }; // wild dogs cost less
export const SELL_RATE = 0.9, KEEP_FOR = 864e5; // the day care pays a little less, and not on the first day
export function worth(db, id) {
  const dog = db.dogs[id], perDay = {};
  const photos = db.photos.filter((p) => p.dogs.includes(id) && (perDay[today(new Date(p.at))] = (perDay[today(new Date(p.at))] || 0) + 1) <= 3).length; // three a day count, so a burst of photos can't inflate a price
  const friends = dog.friends.filter((f) => db.dogs[f]).length, visits = Object.values(db.days).filter((d) => d.seen?.[id] || d.dogs[id]).length;
  const notes = Object.entries(db.pairs).filter(([k]) => k.split('|').includes(id)).reduce((n, [, p]) => n + Math.min(5, p.good) - Math.min(5, p.bad), 0);
  const popularity = Math.max(0, Math.min(photos, 60) * 5 + Math.min(friends, 15) * 8 + Math.min(visits, 100) * 2 + Math.min(30, notes) * 3 - dog.avoid.length * 6);
  const energy = energyOf(dog), life = lifeOf(dog); // puppies cost more, seniors less
  return { price: Math.max(25, Math.round(((50 + popularity) * ENERGY[energy] * life.value) / 5) * 5), life, popularity, photos, friends, visits, notes, energy };
}
export const ownerOf = (db, id) => db.owners?.[id]?.who;
export const ownedBy = (db, who) => Object.keys(db.owners || {}).filter((id) => db.dogs[id] && db.owners[id].who === who);
export const sellPrice = (db, id) => Math.round(worth(db, id).price * SELL_RATE);
export const offersFor = (db, who) => (db.trades || []).filter((t) => (t.to === who || t.from === who) && stands(db, t));
const stands = (db, t) => db.dogs[t.want] && ownerOf(db, t.want) === t.to && (!t.give || (db.dogs[t.give] && ownerOf(db, t.give) === t.from));

const pay = (db, who, n) => { (db.bank ||= {})[who] = (db.bank[who] || 0) + n; };
const wholePoints = (n, lo) => { if (!Number.isInteger(n) || n < lo || n > 99999) throw new Error('Pick a whole number of points'); return n; };
const afford = (db, who, n) => { const short = n - wallet(db, who); if (short > 0) throw new Error(`${who} needs ${short} more points for that`); };
const mine = (db, who, id) => { if (!db.dogs[id] || ownerOf(db, id) !== who) throw new Error('That dog is not yours'); return db.dogs[id]; };
function hand(db, id, to, paid, now) { // a new owner ends the old price tag and every offer about this dog
  (db.owners ||= {})[id] = { who: to, since: now, paid };
  db.trades = (db.trades || []).filter((t) => t.want !== id && t.give !== id);
}
const record = (db, text, now) => { db.sales = [{ at: now, text }, ...(db.sales || [])].slice(0, 40); };

// seen: the price on the buyer's screen. If it changed since, nothing is bought
export function buyDog(db, who, id, seen, now) {
  const dog = db.dogs[id], own = db.owners?.[id];
  if (!dog) throw new Error('That dog is gone');
  if (own?.who === who) throw new Error(`${dog.name} is already yours`);
  if (own && !own.ask) throw new Error(`${dog.name} belongs to ${own.who} and is not for sale`);
  const price = own ? own.ask : worth(db, id).price;
  if (price !== seen) throw new Error(`${dog.name} now costs ${price} points. Check and try again`);
  afford(db, who, price);
  pay(db, who, -price);
  if (own) pay(db, own.who, price);
  hand(db, id, who, price, now);
  record(db, `${who} bought ${dog.name}${own ? ` from ${own.who}` : ''} for ${price}`, now);
}
export function sellDog(db, who, id, seen, now) {
  const dog = mine(db, who, id), price = sellPrice(db, id);
  if (now - db.owners[id].since < KEEP_FOR) throw new Error(`Keep ${dog.name} for a day before selling to the day care. You can sell to another person any time`);
  if (price !== seen) throw new Error(`${dog.name} now sells for ${price} points. Check and try again`);
  pay(db, who, price);
  hand(db, id, who, 0, now);
  delete db.owners[id];
  record(db, `${who} sold ${dog.name} back for ${price}`, now);
}
// a price tag anyone can pay; 0 takes it off
export function askFor(db, who, id, points) {
  mine(db, who, id);
  if (wholePoints(points, 0)) db.owners[id].ask = points; else delete db.owners[id].ask;
}
// offer points, one of your dogs, or both, for someone else's dog
export function offerTrade(db, who, { want, give = '', points = 0 }, now) {
  const to = ownerOf(db, want);
  if (!db.dogs[want] || !to || to === who) throw new Error('Pick a dog someone else owns');
  if (give) mine(db, who, give);
  wholePoints(points, 0);
  if (!give && !points) throw new Error('Offer a dog, points or both');
  afford(db, who, points);
  db.trades = [{ id: uid(), from: who, to, want, give, points, at: now }, ...(db.trades || []).filter((t) => t.from !== who || t.want !== want)];
}
export function answerTrade(db, who, tradeId, yes, now) {
  const t = (db.trades || []).find((x) => x.id === tradeId);
  if (!t || (t.to !== who && t.from !== who)) throw new Error('That offer is gone');
  if (!yes) { db.trades = db.trades.filter((x) => x !== t); return; }
  if (t.to !== who) throw new Error('Only the owner can accept');
  if (!stands(db, t)) throw new Error('One of these dogs has a new owner');
  afford(db, t.from, t.points);
  pay(db, t.from, -t.points); pay(db, t.to, t.points);
  const value = t.give ? worth(db, t.give).price : 0;
  hand(db, t.want, t.from, t.points + value, now);
  if (t.give) hand(db, t.give, t.to, value, now);
  record(db, `${t.from} got ${db.dogs[t.want].name} from ${t.to} for ${[t.give && db.dogs[t.give].name, t.points && `${t.points} points`].filter(Boolean).join(' and ')}`, now);
}

