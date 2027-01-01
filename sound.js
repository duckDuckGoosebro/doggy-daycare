// 8-bit sounds, made on the spot. Off and on is remembered on this phone.
let audio, on = globalThis.localStorage?.getItem('sound') !== 'off';
const noiseType = 'noise';
// [wave, from Hz, to Hz, seconds, starts after, loudness]
const notes = (wave, step, ...hz) => hz.map((f, i) => [wave, f, f, step * 1.3, i * step, 0.5]);
const SOUNDS = {
  tap: [['square', 660, 660, 0.03, 0, 0.25]], bark: [['sawtooth', 300, 620, 0.05, 0, 0.8], ['square', 620, 210, 0.1, 0.05, 0.8], [noiseType, 0, 0, 0.06, 0.03, 0.4], ['sawtooth', 320, 660, 0.05, 0.24, 0.8], ['square', 660, 220, 0.11, 0.29, 0.8]],
  whine: [['triangle', 900, 520, 0.35, 0, 0.7]], eat: [0, 0.18, 0.36, 0.54].flatMap((t) => [[noiseType, 0, 0, 0.06, t, 0.7], ['square', 190, 110, 0.05, t, 0.4]]), drink: [0, 0.16, 0.32, 0.48].map((t) => ['sine', 380, 760, 0.08, t, 0.8]),
  love: notes('triangle', 0.08, 784, 988, 1319), throw: [['square', 260, 900, 0.22, 0, 0.35]], pop: [['square', 420, 1250, 0.06, 0, 0.5]], coin: [['square', 988, 988, 0.07, 0, 0.45], ['square', 1319, 1319, 0.24, 0.07, 0.45]],
  jump: [['square', 250, 720, 0.16, 0, 0.45]], step: [['triangle', 170, 90, 0.05, 0, 0.6]], spin: [['square', 400, 1000, 0.12, 0, 0.35], ['square', 1000, 400, 0.14, 0.12, 0.35]], hurt: [['sawtooth', 260, 70, 0.28, 0, 0.6], [noiseType, 0, 0, 0.16, 0, 0.5]],
  dig: [[noiseType, 0, 0, 0.12, 0, 0.7], ['triangle', 140, 70, 0.12, 0, 0.6]], sleep: notes('triangle', 0.2, 659, 523, 392, 330), wake: notes('triangle', 0.1, 392, 523, 659, 784), no: [['square', 200, 200, 0.09, 0, 0.4], ['square', 150, 150, 0.16, 0.11, 0.4]],
  win: notes('square', 0.11, 523, 659, 784, 1047, 784, 1047), lose: notes('square', 0.15, 440, 392, 330, 262), level: notes('square', 0.09, 523, 523, 523, 698, 880, 1047, 1397), sold: notes('square', 0.08, 1319, 1047, 1319, 1568, 2093),
  // trick school: one note for each trick
  speak: notes('square', 0.25, 330), paw: notes('square', 0.25, 440), 'spin-note': notes('square', 0.25, 554), 'jump-note': notes('square', 0.25, 659),
};
export const soundOn = () => on;
export function setSound(next) { on = next; localStorage.setItem('sound', on ? 'on' : 'off'); play('coin'); }
export function play(name) {
  if (!on || !SOUNDS[name]) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } // no sound here: the game goes on
  if (audio.state === 'suspended') audio.resume();
  for (const [wave, from, to, long, after, loud] of SOUNDS[name]) {
    const at = audio.currentTime + after, gain = audio.createGain();
    let src;
    if (wave === noiseType) {
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * long), audio.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0, v = 0; i < data.length; i++) data[i] = i % 6 ? v : (v = Math.random() * 2 - 1); // held samples sound like an old console
      src = audio.createBufferSource(); src.buffer = buffer;
    } else { src = audio.createOscillator(); src.type = wave; src.frequency.setValueAtTime(from, at); src.frequency.exponentialRampToValueAtTime(to, at + long); }
    gain.gain.setValueAtTime(loud * 0.12, at); gain.gain.exponentialRampToValueAtTime(0.0008, at + long);
    src.connect(gain).connect(audio.destination); src.start(at); src.stop(at + long);
  }
}
