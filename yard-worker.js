// Draws dogs off the main thread, so a yard of 30 stays smooth. In: {atlas} once, then {key, spec, anim, frame}. Out: the frame cut to the dog
import { renderDog, setAtlas } from './dog-art.js';

onmessage = ({ data: { atlas, key, spec, anim, frame } }) => {
  if (atlas) return setAtlas(atlas);
  const { look, ...rest } = JSON.parse(spec), { w, h, data } = renderDog(look, { ...rest, key: spec }, anim, frame), W = w / 2, H = h / 2;
  const at = (x, y) => (y * 2 * w + x * 2) * 4; // one dot of the drawing is 2 x 2 here; the yard needs it once
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[at(x, y) + 3] > 200) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = at(x + x0, y + y0); if (data[i + 3] > 200) out.set([data[i], data[i + 1], data[i + 2], 255], (y * cw + x) * 4); } // its own shadow is left out: the yard lays one on the grass
  postMessage({ key, x: x0, y: y0, w: cw, h: ch, out }, [out.buffer]);
};
