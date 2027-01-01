// Saving and login. Online: data lives in a private GitHub repo. Demo: this browser only.
import { empty, uid } from './logic.js';

const API = 'https://api.github.com';
const ITERATIONS = 600000;
const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0));
const utf8 = new TextEncoder();

async function keyFor(password, salt) {
  const base = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Each login is the GitHub key locked with that person's password, so the file is safe to publish.
export async function lock(password, secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(password, salt), utf8.encode(JSON.stringify(secret)));
  return { salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) };
}

export const userId = async (name) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(name.trim().toLowerCase()))));

export async function unlock(password, entry) {
  try {
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(entry.iv) }, await keyFor(password, unb64(entry.salt)), unb64(entry.data));
    return JSON.parse(new TextDecoder().decode(out));
  } catch { throw new Error('Wrong name or password'); }
}

export async function gh(cfg, path, opts = {}) {
  const res = await fetch(`${API}/repos/${cfg.repo}${path}`, {
    cache: 'no-store', ...opts,
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', ...opts.headers },
  });
  if (res.status === 401) throw new Error('The GitHub key no longer works. Ask your admin for a new login');
  return res;
}
export const canWrite = async (cfg) => (await gh(cfg, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: 'check' }) })).ok; // an unused blob, no commit
const fail = async (res) => {
  if (res.status === 403 && (await res.clone().text()).includes('not accessible')) throw new Error('Saving is blocked: the GitHub token needs Contents set to "Read and write". Tell your admin'); throw new Error(`GitHub said ${res.status}: ${(await res.json().catch(() => ({}))).message || res.statusText}`); };

export function githubStore(cfg) {
  let cache = null, sha = null, etag = null;
  const blobs = new Map();

  async function load() {
    const res = await gh(cfg, '/contents/data.json', { headers: etag ? { 'If-None-Match': etag } : {} }); // 304s are free of rate limit
    if (res.status === 304) return cache;
    if (res.status === 404) {
      const repo = await gh(cfg, ''); // a 404 here means no access, not "no data yet"
      if (!repo.ok) await fail(repo);
      sha = null; etag = null; return (cache = empty());
    }
    if (!res.ok) await fail(res);
    const file = await res.json();
    const content = file.content || (await (await gh(cfg, `/git/blobs/${file.sha}`)).json()).content; // >1MB has no inline content
    cache = JSON.parse(new TextDecoder().decode(unb64(content)));
    sha = file.sha; etag = res.headers.get('etag');
    return cache;
  }

  const put = (path, bytes, message, prev) => gh(cfg, `/contents/${path}`, {
    method: 'PUT', body: JSON.stringify({ message, content: b64(bytes), sha: prev || undefined }),
  });

  let queue = Promise.resolve();
  async function apply(change, message) {
    for (let attempt = 0; attempt < 6; attempt++) {
      etag = null;
      const db = structuredClone(await load());
      change(db);
      const res = await put('data.json', utf8.encode(JSON.stringify(db)), message, sha);
      if (res.ok) { sha = (await res.json()).content.sha; etag = null; return (cache = db); }
      if (res.status !== 409 && res.status !== 422) await fail(res);
      await new Promise((r) => setTimeout(r, 300 + Math.random() * 700)); // someone saved first: redo on their copy
    }
    throw new Error('Too many people saving at once. Try again');
  }

  return {
    load,
    update: (change, message) => (queue = queue.catch(() => {}).then(() => apply(change, message))),
    async upload(blob, ext) {
      const path = `media/${Date.now()}-${uid()}.${ext}`;
      const res = await put(path, new Uint8Array(await blob.arrayBuffer()), `upload ${path}`);
      if (!res.ok) await fail(res);
      return { path, type: blob.type };
    },
    async url(media) {
      if (!blobs.has(media.path)) {
        const p = gh(cfg, `/contents/${media.path}`, { headers: { Accept: 'application/vnd.github.raw+json' } })
          .then(async (r) => { if (!r.ok) await fail(r); return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: media.type })); });
        p.catch(() => blobs.delete(media.path));
        blobs.set(media.path, p);
      }
      return blobs.get(media.path);
    },
  };
}

export function demoStore() {
  const KEY = 'austins-demo';
  const load = async () => JSON.parse(localStorage.getItem(KEY)) || empty();
  const dataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  const save = (db) => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch { throw new Error('Demo storage is full. Connect GitHub to keep more photos and videos'); }
  };
  return {
    load,
    async update(change) { const db = await load(); change(db); save(db); return db; },
    upload: async (blob) => ({ path: await dataUrl(blob), type: blob.type }),
    url: async (media) => media.path,
  };
}
