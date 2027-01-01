// Virtual dog rules. Pure like logic.js: every op is a function of (db, who, ...args) so it can be replayed on a newer copy.
import { points } from './logic.js';

// ---------- breeds ----------
const K = '#3b363c', W = '#f8f4ec', T = '#c98b4e', G = '#e3ad60', R = '#b8642f', B = '#74492c', S = '#8f949c', C = '#eddbb8', F = '#dbb37d', U = '#6d7f93';
export const COATS = { smooth: 'Smooth', fluffy: 'Fluffy', curly: 'Curly', wire: 'Wiry', long: 'Long and silky' };
export const PATTERNS = { solid: 'One color', belly: 'Light belly', saddle: 'Saddle', points: 'Eyebrows and socks', tuxedo: 'Tuxedo', patches: 'Patches', spots: 'Spots', mask: 'Dark mask', brindle: 'Brindle stripes', merle: 'Merle' };
export const EARS = { point: 'Pointy', bat: 'Bat', flop: 'Floppy', long: 'Extra long', button: 'Folded', rose: 'Tiny', puff: 'Puffy' };
export const TAILS = { curl: 'Curled', whip: 'Whip', straight: 'Straight', plume: 'Feathery', stub: 'Stubby', pom: 'Pom-pom' };
export const EXTRAS = { none: 'None', beard: 'Beard', topknot: 'Topknot', wrinkles: 'Wrinkles', both: 'Beard and topknot' };
export const WHEELS = { '': 'No', back: 'Yes, back legs rest' };
export const RANGES = { size: ['Size', 0.6, 1.1, 0.02], leg: ['Leg length', 12, 52, 1], len: ['Body length', 60, 106, 1], h: ['Chubbiness', 30, 54, 1], snout: ['Snout length', 0, 30, 1] };

// name, size, leg, body length, body height, snout, ears, tail, coat, pattern, main color, second, third, extra
export const BREEDS = Object.fromEntries([
  ['Mixed breed', 0.88, 34, 80, 40, 14, 'button', 'straight', 'smooth', 'patches', T, W, W],
  ['Affenpinscher', 0.68, 24, 64, 36, 2, 'button', 'stub', 'wire', 'solid', K, K, K, 'both'],
  ['Afghan Hound', 1, 50, 84, 36, 28, 'long', 'curl', 'long', 'mask', F, K, F, 'topknot'],
  ['Airedale Terrier', 0.96, 44, 78, 40, 20, 'button', 'straight', 'curly', 'saddle', T, K, T, 'beard'],
  ['Akita', 1.02, 40, 84, 48, 14, 'point', 'curl', 'fluffy', 'belly', R, W, W],
  ['Alaskan Malamute', 1.06, 40, 86, 50, 14, 'point', 'plume', 'fluffy', 'belly', '#5d6168', W, W],
  ['Australian Cattle Dog', 0.9, 32, 82, 42, 14, 'point', 'straight', 'smooth', 'merle', U, K, T],
  ['Australian Shepherd', 0.92, 34, 82, 42, 15, 'button', 'stub', 'fluffy', 'merle', '#8a9bb0', K, W],
  ['Basset Hound', 0.9, 14, 102, 44, 22, 'long', 'whip', 'smooth', 'saddle', R, K, W, 'wrinkles'],
  ['Beagle', 0.82, 28, 80, 40, 16, 'flop', 'whip', 'smooth', 'saddle', T, K, W],
  ['Belgian Malinois', 0.98, 42, 84, 40, 22, 'point', 'straight', 'smooth', 'mask', T, K, T],
  ['Bernese Mountain Dog', 1.08, 38, 88, 52, 14, 'flop', 'plume', 'fluffy', 'tuxedo', K, W, R],
  ['Bichon Frise', 0.72, 22, 66, 40, 6, 'puff', 'plume', 'curly', 'solid', W, W, W, 'topknot'],
  ['Bloodhound', 1.04, 40, 88, 44, 26, 'long', 'whip', 'smooth', 'saddle', R, K, R, 'wrinkles'],
  ['Border Collie', 0.92, 36, 82, 40, 17, 'button', 'plume', 'fluffy', 'tuxedo', K, W, K],
  ['Border Terrier', 0.74, 26, 70, 36, 10, 'button', 'straight', 'wire', 'mask', T, B, T, 'beard'],
  ['Borzoi', 1.06, 52, 90, 34, 30, 'rose', 'plume', 'long', 'patches', W, F, W],
  ['Boston Terrier', 0.74, 28, 68, 38, 2, 'bat', 'stub', 'smooth', 'tuxedo', K, W, K],
  ['Boxer', 0.98, 42, 78, 44, 5, 'button', 'stub', 'smooth', 'mask', R, K, W, 'wrinkles'],
  ['Brittany', 0.9, 36, 76, 40, 16, 'flop', 'stub', 'fluffy', 'patches', W, '#c96f2e', W],
  ['Bull Terrier', 0.88, 30, 80, 46, 24, 'point', 'whip', 'smooth', 'patches', W, K, W],
  ['Bulldog', 0.84, 16, 78, 52, 1, 'rose', 'stub', 'smooth', 'patches', W, T, W, 'wrinkles'],
  ['Bullmastiff', 1.06, 38, 88, 52, 6, 'button', 'straight', 'smooth', 'mask', F, K, F, 'wrinkles'],
  ['Cairn Terrier', 0.7, 20, 68, 38, 8, 'point', 'straight', 'wire', 'mask', C, B, C, 'beard'],
  ['Cane Corso', 1.06, 42, 86, 50, 8, 'button', 'straight', 'smooth', 'solid', '#4a4d54', S, S, 'wrinkles'],
  ['Cavalier King Charles', 0.74, 24, 72, 38, 6, 'long', 'plume', 'fluffy', 'patches', W, R, W],
  ['Chihuahua', 0.62, 26, 62, 32, 6, 'bat', 'curl', 'smooth', 'belly', F, W, W],
  ['Chinese Crested', 0.7, 32, 68, 32, 13, 'point', 'pom', 'smooth', 'spots', '#d9a99a', '#8d6a66', W, 'topknot'],
  ['Chow Chow', 0.94, 28, 78, 54, 3, 'rose', 'curl', 'fluffy', 'solid', R, R, R],
  ['Cocker Spaniel', 0.8, 26, 74, 42, 11, 'long', 'stub', 'long', 'solid', G, G, G, 'topknot'],
  ['Collie', 1, 40, 86, 44, 24, 'button', 'plume', 'long', 'belly', R, W, W],
  ['Corgi', 0.78, 14, 92, 42, 13, 'bat', 'stub', 'fluffy', 'belly', G, W, W],
  ['Dachshund', 0.72, 12, 106, 32, 20, 'flop', 'whip', 'smooth', 'points', B, T, T],
  ['Dalmatian', 0.98, 44, 82, 40, 18, 'flop', 'whip', 'smooth', 'spots', W, K, W],
  ['Doberman', 1.02, 48, 82, 40, 24, 'point', 'stub', 'smooth', 'points', K, T, T],
  ['English Setter', 0.98, 42, 84, 40, 20, 'long', 'plume', 'long', 'spots', W, U, W],
  ['English Springer Spaniel', 0.88, 34, 78, 42, 15, 'long', 'stub', 'fluffy', 'tuxedo', B, W, B],
  ['French Bulldog', 0.74, 18, 70, 46, 1, 'bat', 'stub', 'smooth', 'solid', '#7c8490', S, W, 'wrinkles'],
  ['German Shepherd', 1.02, 40, 88, 44, 22, 'point', 'plume', 'fluffy', 'saddle', T, K, T],
  ['German Shorthaired Pointer', 0.98, 44, 82, 40, 20, 'flop', 'stub', 'smooth', 'spots', '#c9bfb4', B, W],
  ['Golden Retriever', 1, 38, 86, 46, 16, 'flop', 'plume', 'fluffy', 'solid', G, C, C],
  ['Great Dane', 1.1, 52, 86, 44, 20, 'button', 'whip', 'smooth', 'mask', F, K, F],
  ['Great Pyrenees', 1.08, 38, 88, 54, 14, 'flop', 'plume', 'fluffy', 'solid', W, C, C],
  ['Greyhound', 1, 52, 88, 32, 28, 'rose', 'whip', 'smooth', 'brindle', F, B, W],
  ['Havanese', 0.7, 20, 72, 40, 7, 'long', 'curl', 'long', 'patches', C, B, W, 'topknot'],
  ['Irish Setter', 1, 44, 84, 40, 22, 'long', 'plume', 'long', 'solid', '#a04a22', R, R],
  ['Irish Wolfhound', 1.1, 52, 90, 42, 24, 'rose', 'straight', 'wire', 'solid', S, S, S, 'beard'],
  ['Italian Greyhound', 0.72, 44, 74, 30, 20, 'rose', 'whip', 'smooth', 'tuxedo', S, W, S],
  ['Jack Russell Terrier', 0.72, 26, 70, 36, 12, 'button', 'straight', 'smooth', 'patches', W, T, W],
  ['Keeshond', 0.84, 28, 72, 48, 10, 'point', 'curl', 'fluffy', 'mask', '#a6a8ad', K, W],
  ['Labradoodle', 0.96, 42, 80, 42, 14, 'puff', 'plume', 'curly', 'solid', C, C, C, 'topknot'],
  ['Labrador Retriever', 0.98, 38, 84, 46, 15, 'flop', 'straight', 'smooth', 'solid', '#e8c98e', C, C],
  ['Lhasa Apso', 0.7, 18, 74, 40, 4, 'long', 'curl', 'long', 'solid', F, C, C, 'both'],
  ['Maltese', 0.66, 18, 66, 36, 5, 'long', 'plume', 'long', 'solid', W, W, W, 'topknot'],
  ['Miniature Schnauzer', 0.76, 28, 68, 38, 12, 'button', 'stub', 'wire', 'points', '#70747b', W, W, 'beard'],
  ['Newfoundland', 1.1, 36, 90, 54, 11, 'flop', 'plume', 'fluffy', 'solid', K, K, K],
  ['Papillon', 0.66, 26, 64, 34, 8, 'puff', 'plume', 'fluffy', 'patches', W, R, W],
  ['Pekingese', 0.68, 12, 74, 44, 0, 'long', 'plume', 'long', 'mask', G, K, C],
  ['Pit Bull', 0.94, 34, 82, 46, 9, 'button', 'whip', 'smooth', 'tuxedo', U, W, U],
  ['Pomeranian', 0.66, 18, 62, 46, 5, 'rose', 'plume', 'fluffy', 'solid', '#e59a4c', C, C],
  ['Poodle', 0.94, 46, 74, 40, 20, 'puff', 'pom', 'curly', 'solid', '#f0e2cf', W, W, 'topknot'],
  ['Pug', 0.7, 20, 68, 44, 0, 'button', 'curl', 'smooth', 'mask', F, K, F, 'wrinkles'],
  ['Rhodesian Ridgeback', 1.02, 44, 86, 42, 18, 'flop', 'whip', 'smooth', 'solid', '#bd7440', R, W],
  ['Rottweiler', 1.06, 38, 88, 52, 10, 'flop', 'stub', 'smooth', 'points', K, R, R],
  ['Saint Bernard', 1.1, 36, 90, 54, 9, 'flop', 'plume', 'fluffy', 'patches', W, R, W, 'wrinkles'],
  ['Samoyed', 0.98, 36, 80, 50, 12, 'point', 'curl', 'fluffy', 'solid', W, W, W],
  ['Scottish Terrier', 0.72, 14, 76, 42, 14, 'point', 'straight', 'wire', 'solid', K, K, K, 'beard'],
  ['Shar-Pei', 0.9, 32, 78, 46, 8, 'rose', 'curl', 'smooth', 'mask', '#d6a468', B, F, 'wrinkles'],
  ['Shetland Sheepdog', 0.78, 28, 78, 42, 16, 'button', 'plume', 'long', 'belly', T, W, W],
  ['Shiba Inu', 0.82, 30, 74, 42, 10, 'point', 'curl', 'smooth', 'belly', '#d98a42', W, W],
  ['Shih Tzu', 0.68, 16, 70, 40, 1, 'long', 'curl', 'long', 'patches', W, '#a98963', W, 'topknot'],
  ['Siberian Husky', 0.98, 38, 82, 44, 14, 'point', 'plume', 'fluffy', 'belly', '#7a828e', W, W],
  ['Vizsla', 0.96, 44, 80, 38, 18, 'flop', 'straight', 'smooth', 'solid', '#bf6a34', R, R],
  ['Toy Poodle', 0.62, 30, 66, 38, 12, 'puff', 'pom', 'curly', 'solid', '#f0e2cf', W, W, 'topknot'],
  ['Weimaraner', 1, 46, 82, 40, 20, 'flop', 'straight', 'smooth', 'solid', '#9c9393', S, S],
  ['West Highland Terrier', 0.7, 18, 68, 40, 7, 'point', 'straight', 'wire', 'solid', W, W, W, 'beard'],
  ['Whippet', 0.88, 48, 80, 32, 24, 'rose', 'whip', 'smooth', 'tuxedo', F, W, F],
  ['Yorkshire Terrier', 0.62, 18, 66, 36, 6, 'point', 'stub', 'long', 'saddle', T, '#4d5563', T, 'topknot'],
].map(([name, size, leg, len, hgt, snout, ears, tail, coat, pattern, c1, c2, c3, extra = 'none']) =>
  [name, { size, leg, len, h: hgt, snout, ears, tail, coat, pattern, c1, c2, c3, eye: name === 'Siberian Husky' ? '#5fb4e8' : '#7a4a22', extra }]));

// ---------- mutts ----------
// The litter of two breeds: how much of the second parent, whose ears, tail, fur and extras (0 first, 1 second), whose markings, whose main color (2: in between)
const PUPS = [[0.5, 1, 0, 1, 0, 0, 2], [0.5, 0, 1, 0, 1, 1, 2], [0.3, 0, 1, 0, 1, 1, 0], [0.7, 1, 0, 1, 0, 0, 1], [0.4, 0, 0, 1, 1, 0, 0], [0.6, 1, 1, 0, 0, 1, 1]];
export const LITTER = PUPS.length;
const middle = (a, b) => {
  const [r, g, l] = [1, 3, 5].map((i) => (parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2);
  return `#${[r, Math.min(g, (r + l) / 2), l].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`; // blue and tan would turn green
};
export function mutt(a, b, pup = 0) {
  const both = [BREEDS[a], BREEDS[b]], [part, ears, tail, coat, extra, marks, main] = PUPS[pup], from = both[marks], c1 = both[main]?.c1 || middle(both[0].c1, both[1].c1);
  const size = (k) => Math.round((both[0][k] * (1 - part) + both[1][k] * part) * (k === 'size' ? 50 : 1)) / (k === 'size' ? 50 : 1);
  return { ...Object.fromEntries(Object.keys(RANGES).map((k) => [k, size(k)])), ears: both[ears].ears, tail: both[tail].tail, extra: both[extra].extra, eye: both[ears].eye,
    coat: both.some((p) => p.coat === 'curly') ? 'curly' : both[coat].coat, // curls always win, like in real doodles
    pattern: from.pattern, c1, c2: from.c2 === from.c1 ? c1 : from.c2, c3: from.c3 === from.c1 ? c1 : from.c3 };
}
// famous mutts, picked like any breed: name, parents, which pup of the litter, and its own colors or parts
const PIT = 'Pit Bull', POO = 'Poodle', paint = (pattern, c1, c2 = c1, c3 = c1) => ({ pattern, c1, c2, c3 }), teddy = { extra: 'none', tail: 'plume' };
const MUTTS = [
  // pit bull mixes
  ['Pitsky', PIT, 'Siberian Husky', 1], ['Labrabull', PIT, 'Labrador Retriever', 1, paint('tuxedo', K, W, K)], ['Golden Pit', PIT, 'Golden Retriever', 3], ['Shepherd Pit', PIT, 'German Shepherd', 1, paint('mask', T, K)],
  ['Pitweiler', PIT, 'Rottweiler', 1, paint('points', K, T, T)], ['Boxer Pit', PIT, 'Boxer', 4, paint('brindle', '#b5793f', '#4a3026')], ['Bullypit', PIT, 'Bulldog', 4, paint('patches', W, T, W)], ['Frenchie Pit', PIT, 'French Bulldog', 5, paint('brindle', '#8a93a0', '#4d5563')],
  ['Pit Corgi', PIT, 'Corgi', 1, paint('belly', G, W, W)], ['Beagle Pit', PIT, 'Beagle', 1, paint('saddle', T, K, W)], ['Pug Pit', PIT, 'Pug', 1, paint('mask', F, K)], ['Dalmatian Pit', PIT, 'Dalmatian', 2, paint('spots', W, K, W)],
  ['Dane Pit', PIT, 'Great Dane', 3, paint('merle', '#a9aeb6', K, W)], ['Dobie Pit', PIT, 'Doberman', 1, paint('points', B, T, T)], ['Mastiff Pit', PIT, 'Cane Corso', 1, paint('brindle', '#5f4435', '#2e2424')], ['Aussie Pit', PIT, 'Australian Shepherd', 1, paint('merle', '#d9a27a', '#8a4526', W)],
  ['Collie Pit', PIT, 'Border Collie', 4, paint('belly', K, W, W)], ['Heeler Pit', PIT, 'Australian Cattle Dog', 2, paint('merle', U, K, T)], ['Akita Pit', PIT, 'Akita', 1], ['Chow Pit', PIT, 'Chow Chow', 3, paint('solid', R)],
  ['Shar-Pit', PIT, 'Shar-Pei', 4, paint('solid', F)], ['Ridgeback Pit', PIT, 'Rhodesian Ridgeback', 3], ['Chipit', PIT, 'Chihuahua', 1, paint('tuxedo', F, W, F)], ['Dachspit', PIT, 'Dachshund', 1], ['Bassett Pit', PIT, 'Basset Hound', 1], ['Pitbullmastiff', PIT, 'Bullmastiff', 3],
  ['Jack Pit', PIT, 'Jack Russell Terrier', 5, paint('patches', W, K, W)], ['Weimar Pit', PIT, 'Weimaraner', 1, paint('solid', '#9c9391')], ['Saint Pit', PIT, 'Saint Bernard', 1, paint('patches', W, R, W)], ['Catahoula Pit', PIT, 'Australian Cattle Dog', 0, paint('merle', '#93a3b8', '#3b3f49', T)],
  ['Blue Brindle Pit', PIT, 'Cane Corso', 2, paint('brindle', '#8a93a0', '#4d5563')], ['Red Nose Mix', PIT, 'Vizsla', 2, paint('tuxedo', '#b8642f', W, '#b8642f')], ['Merle Pit', PIT, 'Australian Shepherd', 2, paint('merle', '#93a3b8', '#3b3f49', W)], ['Husky Pit', PIT, 'Siberian Husky', 5], ['Greypit', PIT, 'Greyhound', 1, paint('brindle', F, B)], ['Malinois Pit', PIT, 'Belgian Malinois', 1],
  ['Pocket Pit', PIT, 'Boston Terrier', 2, paint('tuxedo', K, W, K)], ['Newfie Pit', PIT, 'Newfoundland', 1, paint('tuxedo', K, W, K)], ['Pyrenees Pit', PIT, 'Great Pyrenees', 1, paint('patches', W, C, W)], ['Pointer Pit', PIT, 'German Shorthaired Pointer', 1], ['Springer Pit', PIT, 'English Springer Spaniel', 1, paint('tuxedo', B, W, B)], ['Shiba Pit', PIT, 'Shiba Inu', 3],
  // doodles
  ['Goldendoodle', 'Golden Retriever', POO, 2, { ...paint('solid', '#e9a66e'), ...teddy }], ['Bernedoodle', 'Bernese Mountain Dog', POO, 4, teddy], ['Sheepadoodle', 'Shetland Sheepdog', POO, 4, { ...paint('patches', W, K, W), size: 1 }], ['Aussiedoodle', 'Australian Shepherd', POO, 4, { extra: 'none' }],
  ['Cavapoo', 'Cavalier King Charles', POO, 2, { ...paint('belly', R, W, W), ...teddy }], ['Cockapoo', 'Cocker Spaniel', POO, 2, { ...paint('solid', '#c98b4e'), ...teddy }], ['Maltipoo', 'Maltese', POO, 2, { ...paint('solid', '#f6e3bd'), ...teddy }], ['Yorkipoo', 'Yorkshire Terrier', POO, 4],
  ['Schnoodle', 'Miniature Schnauzer', POO, 4, { extra: 'both' }], ['Shihpoo', 'Shih Tzu', POO, 4, { extra: 'beard' }], ['Huskydoodle', 'Siberian Husky', POO, 4, { extra: 'none' }], ['Corgipoo', 'Corgi', POO, 4, { extra: 'none' }], ['Pitdoodle', PIT, POO, 4, { extra: 'none' }], ['Red Nose Pitdoodle', PIT, POO, 4, { ...paint('tuxedo', R, W, R), extra: 'none' }], ['Brindle Pitdoodle', PIT, POO, 4, { ...paint('brindle', '#b5793f', '#4a3026'), extra: 'none' }], ['Boxerdoodle', 'Boxer', POO, 4], ['Shepadoodle', 'German Shepherd', POO, 4, { extra: 'none' }],
  ['Bordoodle', 'Border Collie', POO, 4, { extra: 'none' }], ['Rottle', 'Rottweiler', POO, 4], ['Doberdoodle', 'Doberman', POO, 4, paint('points', B, T, T)], ['Great Danoodle', 'Great Dane', POO, 2, paint('spots', W, K, W)], ['Irish Doodle', 'Irish Setter', POO, 2, { ...paint('solid', '#a84a22'), ...teddy }],
  ['Newfypoo', 'Newfoundland', POO, 2, { ...paint('solid', K), ...teddy }], ['Saint Berdoodle', 'Saint Bernard', POO, 4, { extra: 'none' }], ['Pyredoodle', 'Great Pyrenees', POO, 2, { ...paint('solid', W), ...teddy }], ['Springerdoodle', 'English Springer Spaniel', POO, 4, paint('patches', W, B, W)], ['Dalmadoodle', 'Dalmatian', POO, 4],
  ['Weimardoodle', 'Weimaraner', POO, 2, { ...paint('solid', '#9c9391'), ...teddy }], ['Vizsladoodle', 'Vizsla', POO, 2, { ...paint('solid', R), ...teddy }], ['Whoodle', 'Irish Wolfhound', POO, 2, { ...paint('solid', '#dbb37d'), extra: 'beard', size: 0.86 }], ['Airedoodle', 'Airedale Terrier', POO, 4], ['Beaglepoo', 'Beagle', POO, 4, { extra: 'none' }],
  ['Jackapoo', 'Jack Russell Terrier', POO, 4], ['Pomapoo', 'Pomeranian', POO, 4], ['Chipoo', 'Chihuahua', POO, 2, paint('tuxedo', B, W, B)], ['Peekapoo', 'Pekingese', POO, 4], ['Westiepoo', 'West Highland Terrier', POO, 4, { extra: 'both' }], ['Cairnoodle', 'Cairn Terrier', POO, 4, { extra: 'beard' }], ['Lhasapoo', 'Lhasa Apso', POO, 4],
  ['Havapoo', 'Havanese', POO, 4, paint('solid', B)], ['Bichpoo', 'Bichon Frise', POO, 4], ['Papipoo', 'Papillon', POO, 4, { extra: 'none' }], ['Merle Doodle', 'Labradoodle', 'Australian Shepherd', 1], ['Parti Doodle', 'Labradoodle', POO, 0, paint('patches', W, B, W)],
  // more mutts
  ['Puggle', 'Pug', 'Beagle', 3, paint('mask', F, K)], ['Chiweenie', 'Chihuahua', 'Dachshund', 3], ['Pomsky', 'Pomeranian', 'Siberian Husky', 1], ['Morkie', 'Maltese', 'Yorkshire Terrier', 1], ['Chorkie', 'Chihuahua', 'Yorkshire Terrier', 1], ['Shorkie', 'Shih Tzu', 'Yorkshire Terrier', 1, paint('patches', W, B, W)],
  ['Borador', 'Border Collie', 'Labrador Retriever', 2, paint('tuxedo', K, W, K)], ['Goldador', 'Golden Retriever', 'Labrador Retriever', 2], ['Sheprador', 'German Shepherd', 'Labrador Retriever', 4], ['Goberian', 'Golden Retriever', 'Siberian Husky', 1, paint('belly', '#d9a866', W, W)], ['Gerberian Shepsky', 'German Shepherd', 'Siberian Husky', 5], ['Horgi', 'Siberian Husky', 'Corgi', 3],
  ['Corgidor', 'Corgi', 'Labrador Retriever', 4, paint('tuxedo', K, W, K)], ['Auggie', 'Australian Shepherd', 'Corgi', 4], ['Beagador', 'Beagle', 'Labrador Retriever', 4], ['Jug', 'Jack Russell Terrier', 'Pug', 5, paint('patches', W, T, W)], ['Bugg', 'Boston Terrier', 'Pug', 4], ['Frug', 'French Bulldog', 'Pug', 1, paint('mask', F, K)], ['Texas Heeler', 'Australian Shepherd', 'Australian Cattle Dog', 5], ['Chug', 'Chihuahua', 'Pug', 5, paint('points', K, T, T)],
];
for (const [name, a, b, pup, own] of MUTTS) BREEDS[name] = { ...mutt(a, b, pup), ...own };
BREEDS['Wheelchair Toy Poodle'] = { ...BREEDS['Toy Poodle'], wheels: 'back' };
// what an adopted dog is called and looks like: one breed, or a pup from the litter of two
export function bred(breed, mix, pup = 0) {
  if (!Object.hasOwn(BREEDS, breed) || (mix && !Object.hasOwn(BREEDS, mix)) || !PUPS[pup]) throw new Error('Pick a breed');
  return mix && mix !== breed ? { breed: `${breed} x ${mix}`, look: mutt(breed, mix, pup) } : { breed, look: { ...BREEDS[breed] } };
}

// ---------- shop ----------
// food, drink, toy and groom raise a need. used: gone after one use. Everything else is kept for good. price 0: everyone has it.
const item = (kind, list) => list.map(([id, name, icon, price, more]) => [id, { id, kind, name, icon, price, ...more }]);
const eat = (food, fun = 0) => ({ need: 'food', gives: { food, fun }, used: true });
const toy = (fun, rest = 4) => ({ need: 'fun', gives: { fun, rest: -rest } });
export const ITEMS = Object.fromEntries([
  ...item('food', [
    ['kibble', 'Kibble', '🥣', 0, { need: 'food', gives: { food: 25 } }], ['carrot', 'Carrot', '🥕', 3, eat(20, 5)], ['bone', 'Bone', '🦴', 5, eat(25, 10)],
    ['bacon', 'Bacon', '🥓', 8, eat(30, 15)], ['chicken', 'Chicken', '🍗', 10, eat(45, 10)], ['salmon', 'Salmon', '🐟', 12, eat(50, 12)],
    ['pupcup', 'Pup cup', '🍦', 12, eat(20, 35)], ['steak', 'Steak', '🥩', 18, eat(80, 15)], ['pizza', 'Dog-safe pizza', '🍕', 20, eat(60, 35)], ['cake', 'Birthday cake', '🎂', 35, eat(100, 60)]]),
  ...item('drink', [['water', 'Water', '💧', 0, { need: 'water', gives: { water: 45 } }], ['broth', 'Bone broth', '🍲', 8, { need: 'water', gives: { water: 80, food: 15 }, used: true }]]),
  ...item('toy', [
    ['ball', 'Tennis ball', '🎾', 0, toy(15)], ['frisbee', 'Frisbee', '🥏', 25, toy(25, 6)], ['duck', 'Squeaky duck', '🦆', 40, toy(28)], ['teddy', 'Teddy', '🧸', 50, toy(30, 2)],
    ['soccer', 'Soccer ball', '⚽', 60, toy(34, 7)], ['yoyo', 'Tug rope', '🪢', 70, toy(38, 6)], ['drone', 'Flying saucer', '🛸', 150, toy(55, 6)]]),
  ...item('groom', [['soap', 'Soap', '🧼', 0, { need: 'clean', gives: { clean: 60 } }], ['bubbles', 'Bubble bath', '🫧', 10, { need: 'clean', gives: { clean: 100, fun: 15 }, used: true }], ['spa', 'Spa day', '🛁', 25, { need: 'clean', gives: { clean: 100, fun: 30, love: 30, rest: 20 }, used: true }]]),
  ...item('hat', [
    ['cap', 'Ball cap', '', 30], ['beanie', 'Beanie', '', 30], ['party', 'Party hat', '', 35], ['flowers', 'Flower crown', '', 45], ['bunny', 'Bunny ears', '', 50], ['chef', 'Chef hat', '', 60],
    ['cowboy', 'Cowboy hat', '', 75], ['grad', 'Graduation cap', '', 80], ['santa', 'Santa hat', '', 80], ['wizard', 'Wizard hat', '', 110], ['tophat', 'Top hat', '', 120], ['halo', 'Halo', '', 180], ['crown', 'Gold crown', '', 300]]),
  ...item('face', [['specs', 'Round glasses', '', 30], ['shades', 'Sunglasses', '', 45], ['hearts', 'Heart glasses', '', 55], ['patch', 'Eye patch', '', 40], ['stache', 'Mustache', '', 50]]),
  ...item('neck', [
    ['collar', 'Red collar', '', 15], ['collarblue', 'Blue collar', '', 15], ['bandana', 'Red bandana', '', 25], ['bandanagreen', 'Green bandana', '', 25],
    ['bow', 'Bow tie', '', 40], ['scarf', 'Winter scarf', '', 45], ['pearls', 'Pearls', '', 90], ['medal', 'Gold medal', '', 150]]),
  ...item('body', [['sweater', 'Striped sweater', '', 60], ['staff', 'Staff shirt', '', 50], ['raincoat', 'Raincoat', '', 65], ['cape', 'Hero cape', '', 120], ['tutu', 'Tutu', '', 85], ['wings', 'Angel wings', '', 220]]),
  ...item('room', [
    ['yard', 'Backyard', '🏡', 0], ['lounge', 'Living room', '🛋️', 60], ['park', 'Autumn park', '🍂', 80], ['beach', 'Beach', '🏖️', 100], ['snow', 'Snow day', '⛄', 100],
    ['city', 'Portland night', '🌃', 130], ['candy', 'Candy land', '🍭', 160], ['space', 'Moon base', '🌙', 250]]),
  ...item('decor', [
    ['tree', 'Little tree', '🪴', 20], ['bowl', 'Water fountain', '⛲', 60], ['bed', 'Comfy bed', '🛏️', 50], ['house', 'Dog house', '🛖', 90], ['balloon', 'Balloons', '🎈', 30],
    ['tv', 'TV', '📺', 80], ['gnome', 'Snow globe', '🔮', 45], ['trophy', 'Trophy', '🏆', 140]]),
]);
export const KINDS = { food: 'Food', drink: 'Drinks', toy: 'Toys', groom: 'Bath time', hat: 'Hats', face: 'Glasses and faces', neck: 'Collars and ties', body: 'Outfits', room: 'Places', decor: 'Decorations' };
export const WORN = ['hat', 'face', 'neck', 'body'];

export const TRICKS = [['speak', 'Speak', 1], ['paw', 'Paw', 1], ['beg', 'Beg', 2], ['spin', 'Spin', 3], ['jump', 'Jump', 4], ['roll', 'Roll over', 5], ['dance', 'Dance', 7], ['flip', 'Backflip', 9]].map(([id, name, level]) => ({ id, name, level }));

// pay: points for a score, before the daily limit
export const GAMES = {
  puzzle: { name: 'Puppy Pile', icon: '🧩', what: '300 levels: fit every puppy on the blanket', pay: () => 2 },
  walk: { name: 'Walkies', icon: '🦮', what: 'Stroll the neighborhood and explore every stop', pay: (s) => s },
  catch: { name: 'Treat Catch', icon: '🦴', what: 'Catch treats, dodge foods that are bad for dogs', pay: (s) => s / 4 },
  run: { name: 'Yard Run', icon: '🚧', what: 'Jump over everything in the way', pay: (s) => s / 10 },
  memory: { name: 'Breed Match', icon: '🃏', what: 'Find the matching dogs in as few turns as you can', pay: (s) => s - 10 },
  school: { name: 'Trick School', icon: '🎓', what: 'Watch the tricks, then repeat them in order', pay: (s) => s * 1.5 },
  frisbee: { name: 'Frisbee Toss', icon: '🥏', what: 'Time your throw to land the disc on the flag', pay: (s) => s / 10 },
  bubbles: { name: 'Bubble Pop', icon: '🫧', what: 'Pop bubbles, but watch out for bees', pay: (s) => s / 4 },
  dig: { name: 'Bone Dig', icon: '🕳️', what: 'Follow the hot and cold clues to the buried bones', pay: (s) => s / 4 },
};
export const GAME_MAX = 10, DAILY_MAX = 50, LEVEL_POINTS = 15, BADGE_POINTS = [15, 30, 60];

export const PET_BADGES = [
  ['food', '🍖', 'Good Cook', 'meals served', [5, 40, 150]], ['toy', '🎾', 'Playmate', 'play times', [5, 40, 150]], ['groom', '🛁', 'Squeaky Clean', 'baths given', [3, 20, 75]],
  ['love', '💗', 'Best Friend', 'pets given', [25, 200, 1000]], ['trick', '🎪', 'Trainer', 'tricks practiced', [10, 75, 300]], ['scoop', '💩', 'Super Scooper', 'messes scooped', [3, 25, 100]],
  ['walk', '🦮', 'Trail Blazer', 'walks finished', [3, 20, 75]], ['game', '🎮', 'Gamer', 'mini games finished', [5, 50, 200]], ['things', '🛍️', 'Collector', 'things owned for good', [3, 12, 30]], ['level', '⭐', 'Top Dog', 'dog level', [3, 7, 12]],
].map(([id, icon, name, what, goals]) => ({ id, icon, name, what, goals }));

// ---------- needs: worked out from the time since the last visit. Never below 5: nobody's dog gets sick or dies over a weekend ----------
export const NEEDS = { food: ['Food', 4], water: ['Water', 5], fun: ['Fun', 4], clean: ['Clean', 2.5], rest: ['Energy', 3], love: ['Love', 3] }; // [label, lost per hour]
const HOUR = 36e5, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function needs(pet, now) {
  const hours = Math.max(0, now - pet.at) / HOUR;
  return Object.fromEntries(Object.entries(NEEDS).map(([k, [, rate]]) => [k,
    pet.asleep && k === 'rest' ? Math.min(100, pet.need.rest + 40 * hours) : Math.max(Math.min(5, pet.need[k]), pet.need[k] - rate * hours * (pet.asleep ? 0.5 : 1))]));
}
export const isAsleep = (pet, now) => !!pet.asleep && needs(pet, now).rest < 100; // wakes up once rested
export const messes = (pet, now) => clamp(Math.floor((now - pet.scooped) / (5 * HOUR)), 0, 3);
export const level = (pet) => Math.floor(Math.sqrt(pet.xp / 20)) + 1;
export const xpFor = (lvl) => 20 * (lvl - 1) ** 2;
// every dog starts as a puppy and grows a little with all care, up to full size at level 6
export const GROWN_LEVEL = 6;
export const growth = (pet) => Math.min(1, pet.xp / xpFor(GROWN_LEVEL));
export const stage = (pet) => level(pet) < 3 ? 'Puppy' : level(pet) < 5 ? 'Big puppy' : level(pet) < GROWN_LEVEL ? 'Teenager' : 'Grown-up dog';
export const has = (pet, id) => ITEMS[id].price === 0 || (pet.owned[id] || 0) > 0;

export function petBadges(pet) {
  const value = { ...pet.did, things: Object.keys(pet.owned).filter((id) => ITEMS[id] && !ITEMS[id].used).length, level: level(pet) };
  return PET_BADGES.map((b) => { const v = value[b.id] || 0, tier = b.goals.filter((g) => v >= g).length; return { ...b, value: v, tier, next: b.goals[tier] }; });
}

// points to spend: work points and badges, plus what the dog earned, minus what was spent. Spending never lowers the leaderboard.
export function wallet(db, who) {
  const pet = db.pets?.[who], base = points(db, who) + (db.bank?.[who] || 0); // bank: dogs bought and sold
  if (!pet) return base;
  const badges = petBadges(pet).reduce((sum, b) => sum + BADGE_POINTS.slice(0, b.tier).reduce((x, y) => x + y, 0), 0);
  return base + pet.won + (level(pet) - 1) * LEVEL_POINTS + badges - pet.spent;
}

// everyone's best score in one game, highest first; ties share a place
export function gameBoard(db, game) {
  const rows = Object.entries(db.pets || {}).filter(([, pet]) => pet.best?.[game] > 0)
    .map(([who, pet]) => ({ who, score: pet.best[game], dog: pet.name })).sort((a, b) => b.score - a.score || a.who.localeCompare(b.who));
  return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.score === r.score) + 1 }));
}

// ---------- changes ----------
function mine(db, who, now) {
  const pet = db.pets?.[who];
  if (!pet) throw new Error('Adopt a dog first');
  const need = needs(pet, now);
  if (pet.asleep && need.rest >= 100) pet.asleep = false;
  pet.need = need;
  pet.at = Math.max(pet.at, now);
  return pet;
}
const add = (pet, gives) => { for (const [k, v] of Object.entries(gives)) pet.need[k] = clamp(pet.need[k] + v, 0, 100); };
const count = (pet, key, xp, n = 1) => { pet.did[key] = (pet.did[key] || 0) + n; pet.xp += xp; };
const awake = (pet) => { if (pet.asleep) throw new Error(`${pet.name} is asleep. Shh!`); };
const petName = (v) => { const name = String(v || '').trim().slice(0, 20); if (!name) throw new Error('Your dog needs a name'); return name; };

export function checkLook(look) {
  const oneOf = { coat: COATS, pattern: PATTERNS, ears: EARS, tail: TAILS, extra: EXTRAS }, out = {};
  for (const [k, list] of Object.entries(oneOf)) { if (!Object.hasOwn(list, look[k])) throw new Error(`Pick a ${k}`); out[k] = look[k]; }
  for (const k of ['c1', 'c2', 'c3', 'eye']) { if (!/^#[0-9a-f]{6}$/i.test(look[k])) throw new Error('Pick a color'); out[k] = look[k]; }
  for (const [k, [label, lo, hi]] of Object.entries(RANGES)) { if (!Number.isFinite(look[k])) throw new Error(`Set the ${label.toLowerCase()}`); out[k] = clamp(look[k], lo, hi); }
  if (Object.hasOwn(WHEELS, look.wheels) && look.wheels) out.wheels = look.wheels;
  return out;
}

export const ops = {
  adopt(db, who, { name, breed, mix, pup }, now) {
    if (db.pets?.[who]) throw new Error('You already have a dog');
    (db.pets ||= {})[who] = { name: petName(name), ...bred(breed, mix, pup), born: now, at: now, scooped: now, asleep: false, xp: 0, won: 0, spent: 0,
      need: { food: 60, water: 60, fun: 50, clean: 80, rest: 90, love: 50 }, owned: {}, wear: {}, room: 'yard', decor: [], did: {}, best: {}, day: {} };
  },
  customize(db, who, { name, breed, mix, look }, now) {
    const clean = checkLook(look), called = petName(name), kind = bred(breed, mix).breed;
    Object.assign(mine(db, who, now), { name: called, breed: kind, look: clean });
  },
  // which dog is out: your own, or a day care dog you own
  lead(db, who, id, now) {
    const pet = mine(db, who, now);
    if (!id) { delete pet.lead; return; }
    if (db.owners?.[id]?.who !== who) throw new Error('That dog is not yours');
    pet.lead = id;
  },
  // food, drinks, toys and baths
  use(db, who, id, now) {
    const pet = mine(db, who, now), it = ITEMS[id];
    awake(pet);
    if (!it?.need) throw new Error('That can\'t be used');
    if (!has(pet, id)) throw new Error(`You have no ${it.name.toLowerCase()} left`);
    if (pet.need[it.need] >= 95) throw new Error(`${pet.name} ${{ food: 'is full', water: 'is not thirsty', fun: 'is all played out', clean: 'is already sparkling' }[it.need]}`);
    if (it.kind === 'toy' && pet.need.rest < 10) throw new Error(`${pet.name} is too tired. Time for a nap`);
    if (it.used && --pet.owned[id] === 0) delete pet.owned[id];
    add(pet, it.gives);
    count(pet, it.kind, 5);
  },
  love(db, who, now) {
    const pet = mine(db, who, now);
    if (pet.need.love >= 100) return; // still wags, earns nothing
    add(pet, { love: 4 });
    count(pet, 'love', 1);
  },
  trick(db, who, id, now) {
    const pet = mine(db, who, now), t = TRICKS.find((x) => x.id === id);
    awake(pet);
    if (!t || level(pet) < t.level) throw new Error(`${pet.name} learns that at level ${t?.level}`);
    if (pet.need.fun >= 95 || pet.need.rest < 5) return; // still does it, earns nothing
    add(pet, { fun: 5, rest: -2 });
    count(pet, 'trick', 2);
  },
  scoop(db, who, now) {
    const pet = mine(db, who, now), n = messes(pet, now);
    if (!n) return;
    pet.scooped = now;
    add(pet, { clean: 5 * n });
    count(pet, 'scoop', 3 * n, n);
  },
  sleep(db, who, on, now) {
    const pet = mine(db, who, now);
    if (on && pet.need.rest >= 95) throw new Error(`${pet.name} is wide awake`);
    pet.asleep = on;
  },
  buy(db, who, id, now) {
    const pet = mine(db, who, now), it = ITEMS[id];
    if (!it || !it.price) throw new Error('That is not for sale');
    if (!it.used && has(pet, id)) throw new Error('You already have that');
    const short = it.price - wallet(db, who);
    if (short > 0) throw new Error(`You need ${short} more points for that`);
    pet.spent += it.price;
    pet.owned[id] = (pet.owned[id] || 0) + 1;
  },
  // puts on, or takes off again
  equip(db, who, id, now) {
    const pet = mine(db, who, now), it = ITEMS[id];
    if (!it || !has(pet, id)) throw new Error('Buy that first');
    if (it.kind === 'room') pet.room = id;
    else if (it.kind === 'decor') pet.decor = pet.decor.includes(id) ? pet.decor.filter((x) => x !== id) : [...pet.decor, id].slice(-4);
    else if (WORN.includes(it.kind)) { if (pet.wear[it.kind] === id) delete pet.wear[it.kind]; else pet.wear[it.kind] = id; }
  },
  // returns the points won
  finish(db, who, game, score, date, now) {
    const pet = mine(db, who, now);
    if (!Object.hasOwn(GAMES, game) || !Number.isFinite(score)) throw new Error('Unknown game');
    if (pet.day.date !== date) pet.day = { date, won: 0 };
    const won = Math.min(clamp(Math.round(GAMES[game].pay(score)), 0, GAME_MAX), DAILY_MAX - pet.day.won);
    pet.day.won += won;
    pet.won += won;
    pet.best[game] = Math.max(pet.best[game] || 0, score);
    add(pet, { fun: 15, rest: game === 'puzzle' ? 0 : -6, love: 5, ...(game === 'walk' && { clean: -8 }) });
    count(pet, game === 'walk' ? 'walk' : 'game', 8);
    return won;
  },
};
