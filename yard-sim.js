// What the dogs in the 3D yards do. Pure, so it can be tested: no page, no drawing.
// A yard is WIDTH x DEPTH around its own middle; z grows toward the viewer.
export const WIDTH = 16, DEPTH = 11, ROOM = 30; // ROOM: how many dogs a yard is built for
const X = WIDTH / 2 - 0.9, Z0 = -DEPTH / 2 + 1, Z1 = DEPTH / 2 - 0.7;
export const GATE = [-X + 0.6, Z1];
// things in each yard to walk around: x, z, radius. beds and bowls are walked to
export const PROPS = {
  small: { beds: [[-6, -3.6], [-4, -3.9], [-2, -3.6]], bowl: [6.4, 3.3], solid: [[4.4, -2.9, 1.7], [0.9, -0.2, 1.1]] },
  middle: { beds: [[5.8, -3.8], [3.8, -3.9]], bowl: [-6.5, -3.4], solid: [[-3.1, -2.6, 1.1], [1.2, 1.2, 0.9], [-2.6, 2, 0.5], [5, 1.4, 0.5]] },
  top: { beds: [[-5.8, -3.7], [-3.8, -3.9]], bowl: [6.4, -3.6], solid: [[2.6, -2.5, 1], [-3.2, 1, 1.5], [5, 2.2, 0.8]] },
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// how likely each thing is, by energy 1 (very mellow) to 5 (wild)
export function wishes({ energy, lays }) {
  const k = clamp((energy - 1) / 4, 0, 1);
  return { sleep: 3.5 * (1 - k) ** 2 + 0.1 + (lays ? 2 : 0), idle: 2.4 - k, stroll: 2, drink: 0.5, greet: 0.8 + k * 0.6, trick: 0.5 + k * 1.2, ball: 4 * k, chase: 4 * k * k, zoom: 3.5 * k * k };
}
const choose = (odds, rnd) => { let r = rnd() * Object.values(odds).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(odds)) if ((r -= v) < 0) return k; return 'idle'; };
const spot = (rnd) => ({ x: (rnd() * 2 - 1) * X, z: Z0 + rnd() * (Z1 - Z0) });
const does = (dog, doing, secs, more) => Object.assign(dog, { doing, left: secs, goal: null, buddy: null, anim: 'idle', mood: '', speed: 0 }, more);

export const newHerd = () => ({ dogs: new Map(), balls: Object.fromEntries(Object.keys(PROPS).map((y) => [y, { x: 1, z: 3, h: 0, vx: 0, vz: 0, vh: 0 }])) });

// list: who is in which yard now, [{id, yard, energy, ...}]. New dogs walk in through the gate, unless the yard was just opened on screen
export function gather(herd, list, rnd = Math.random) {
  const first = !herd.dogs.size, here = new Set(list.map((d) => d.id));
  for (const id of herd.dogs.keys()) if (!here.has(id)) herd.dogs.delete(id);
  for (const d of list) {
    const old = herd.dogs.get(d.id);
    if (old?.yard === d.yard) { Object.assign(old, d); continue; }
    const dog = { clock: rnd() * 9, left: 0, flip: rnd() < 0.5, ...d, ...(first ? spot(rnd) : { x: GATE[0], z: GATE[1] }) };
    does(dog, 'idle', 0);
    if (!first) does(dog, 'stroll', 12, { goal: spot(rnd), speed: 2.4, anim: 'walk' });
    herd.dogs.set(d.id, dog);
  }
}

function decide(dog, yard, ball, rnd) {
  const { beds, bowl } = PROPS[dog.yard], awake = yard.filter((o) => o !== dog && !['sleep', 'nap', 'chase', 'flee'].includes(o.doing)), pal = awake.find((o) => dog.friends?.includes(o.id) && rnd() < 0.7) || awake[Math.floor(rnd() * awake.length)];
  const want = choose(wishes(dog), rnd), k = (dog.energy - 1) / 4, walk = { speed: 1.1 + k * 0.5, anim: 'walk' }, run = { speed: 3.2 + k * 1.3, anim: 'run' };
  if (want === 'sleep') { // in a free bed, or right where it stands
    const bed = beds.find(([x, z]) => !yard.some((o) => o !== dog && Math.hypot((o.goal || o).x - x, (o.goal || o).z - z) < 1));
    return bed && rnd() < 0.7 ? does(dog, 'bedtime', 14, { goal: { x: bed[0], z: bed[1] }, ...walk }) : does(dog, 'nap', 20 + rnd() * 40, { anim: 'sleep', mood: 'Zz' });
  }
  if (want === 'drink') return does(dog, 'thirsty', 14, { goal: { x: bowl[0] + (bowl[0] > 0 ? -1 : 1), z: bowl[1] + 0.1 }, ...walk });
  if (want === 'greet' && pal) return does(dog, 'greet', 8, { buddy: pal, ...walk, speed: 1.8 });
  if (want === 'chase' && pal?.energy > 1) { does(pal, 'flee', 7 + rnd() * 5, { goal: spot(rnd), ...run, buddy: dog }); return does(dog, 'chase', pal.left, { buddy: pal, ...run }); }
  if (want === 'ball' && !yard.some((o) => o.doing === 'ball')) return does(dog, 'ball', 12, { ...run, kicks: 2 + Math.floor(rnd() * 3) });
  if (want === 'zoom') return does(dog, 'zoom', 5 + rnd() * 4, { goal: spot(rnd), ...run, speed: 5 });
  if (want === 'stroll') return does(dog, 'stroll', 12, { goal: spot(rnd), ...walk });
  if (want === 'trick') { const anim = choose({ speak: 2, roll: 1, beg: 1, jump: 2 * k + 0.1, spin: 2 * k + 0.1 }, rnd); return does(dog, anim, { roll: 1.45, jump: 0.7 }[anim] || 1.8, { anim, mood: anim === 'speak' ? 'Woof!' : '' }); }
  return does(dog, 'idle', 3 + rnd() * 5);
}

export function step(herd, dt, rnd = Math.random) {
  for (const [name, ball] of Object.entries(herd.balls)) {
    const yard = [...herd.dogs.values()].filter((d) => d.yard === name), { solid, beds, bowl } = PROPS[name];
    ball.x += ball.vx * dt; ball.z += ball.vz * dt; ball.h = Math.max(0, ball.h + ball.vh * dt); ball.vh -= 14 * dt;
    if (!ball.h) { ball.vh = ball.vh < -1.5 ? -ball.vh * 0.55 : 0; const slow = Math.exp(-dt * 1.3); ball.vx *= slow; ball.vz *= slow; }
    if (Math.abs(ball.x) > X) { ball.x = Math.sign(ball.x) * X; ball.vx *= -0.7; }
    if (ball.z < Z0 || ball.z > Z1) { ball.z = clamp(ball.z, Z0, Z1); ball.vz *= -0.7; }
    for (const [x, z, r] of solid) { const d = Math.hypot(ball.x - x, ball.z - z) || 0.01; if (d < r) { const nx = (ball.x - x) / d, nz = (ball.z - z) / d, into = ball.vx * nx + ball.vz * nz; ball.x = x + nx * r; ball.z = z + nz * r; if (into < 0) { ball.vx -= 1.7 * into * nx; ball.vz -= 1.7 * into * nz; } } }

    for (const dog of yard) {
      dog.clock += dt; dog.left -= dt;
      if (dog.buddy && (dog.buddy.yard !== name || !herd.dogs.has(dog.buddy.id))) dog.left = 0; // the friend went home
      if (dog.left <= 0) { decide(dog, yard, ball, rnd); dog.clock = ['idle', 'nap'].includes(dog.doing) ? rnd() * 5 : 0; }
      const to = dog.doing === 'ball' ? ball : ['greet', 'chase'].includes(dog.doing) ? dog.buddy : dog.goal;
      if (!to) continue;
      const far = dist(dog, to), near = { greet: 1.2, chase: 1.1, ball: 0.5 }[dog.doing] || 0.35;
      if (far < near) {
        if (dog.doing === 'ball') {
          if (dog.kicks-- > 0) { const a = rnd() * 6.283, v = 4 + rnd() * 3; Object.assign(ball, { vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.7, vh: 3 + rnd() * 2.5 }); dog.left = Math.max(dog.left, 5); } else does(dog, 'proud', 2.2, { anim: 'happy', mood: '♥' });
        } else if (dog.doing === 'greet') { const pal = dog.buddy; does(dog, 'hello', 2.6, { anim: 'happy', mood: '♥' }); if (['idle', 'stroll'].includes(pal.doing)) does(pal, 'hello', 2.6, { anim: 'happy', mood: '♥' }); }
        else if (['flee', 'zoom'].includes(dog.doing)) dog.goal = spot(rnd);
        else if (dog.doing === 'bedtime') does(dog, 'sleep', 30 + rnd() * 60, { anim: 'sleep', mood: 'Zz' });
        else if (dog.doing === 'thirsty') { does(dog, 'drink', 3.5, { anim: 'eat' }); dog.flip = bowl[0] < 0; }
        else if (dog.doing === 'stroll') dog.left = 0;
        continue;
      }
      const go = Math.min(far, dog.speed * dt), dx = (to.x - dog.x) / far;
      dog.x += dx * go; dog.z += ((to.z - dog.z) / far) * go;
      if (Math.abs(dx) > 0.15) dog.flip = dx < 0;
    }
    // nobody stands inside a tree, or inside another dog. Sleepers stay put
    const still = (d) => ['sleep', 'nap', 'drink'].includes(d.doing);
    for (const a of yard) {
      if (still(a)) continue;
      const push = (x, z, r, hard, slide = 0) => { // away from it, and around it on the side nearer to where the dog is going
        const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz) || 0.01, to = a.goal || a.buddy; if (d >= r) return;
        const side = to && dx * (to.z - z) - dz * (to.x - x) < 0 ? -1 : 1, f = ((r - d) / d) * hard, s = (side * slide * dt) / d;
        a.x = x + dx * (1 + f) - dz * s; a.z = z + dz * (1 + f) + dx * s;
      };
      for (const b of yard) if (b !== a) push(b.x, b.z, 1, Math.min(1, dt * 7), 0.6);
      for (const [x, z, r] of solid) push(x, z, r + 0.25, 1, a.speed * 0.8);
      if (!['bedtime', 'nap'].includes(a.doing)) for (const [x, z] of beds) push(x, z, 0.8, Math.min(1, dt * 4), 0.6);
      a.x = clamp(a.x, -X, X); a.z = clamp(a.z, Z0, Z1);
    }
  }
}

const SAYS = { sleep: 'is fast asleep in a bed', nap: 'is taking a nap', bedtime: 'is off to bed', idle: 'is looking around', stroll: 'is out for a stroll', thirsty: 'is thirsty', drink: 'is drinking water', greet: 'is saying hello', hello: 'made a friend', chase: 'is chasing', flee: 'is being chased by', ball: 'is after the ball', proud: 'won the ball', zoom: 'has the zoomies', speak: 'is barking', roll: 'wants a belly rub', beg: 'is begging for a treat', jump: 'is jumping for joy', spin: 'is spinning around' };
export const says = (dog) => `${dog.name} ${SAYS[dog.doing]}${['chase', 'flee', 'greet'].includes(dog.doing) && dog.buddy ? `${dog.doing === 'greet' ? ' to' : ''} ${dog.buddy.name}` : ''}`;
