// Every ${} is HTML-escaped unless it came from h`` itself.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(esc).join('') : v === false || v == null ? '' :
  String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const h = (parts, ...vals) => new Safe(parts.reduce((out, p, i) => out + esc(vals[i - 1]) + p));
