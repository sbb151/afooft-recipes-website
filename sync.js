// Keeps the shopping list the same on every device that has a GitHub key saved (Editing settings).
//
// The list is one file, list.json, on this repository's "shopping-list" branch, so saving it never touches main,
// the published site or the Dropbox check. The repository is public, so the file is encrypted (AES-GCM) before it
// leaves the device. The list's secret is in the file too, wrapped once per GitHub key with a key derived from it:
// a device with the same GitHub key joins by itself, and one with a different key joins once through a sync link.
//
// What syncs is a log, { entry: [time, value] }, with value null once an entry is gone. Merging keeps the later
// change to each entry, so two people can check things off at the same time without undoing each other.
(function (root) {
  'use strict';
  const BRANCH = 'shopping-list', FILE = 'list.json';
  const FORGET = 60 * 864e5;                      // how long a removed entry is remembered

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // -> { log, news: a lacked something, owed: b lacked something }
  function merge(a, b, now = Date.now()) {
    const log = {};
    let news = false, owed = false;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[k], y = b[k];
      const later = !x ? y : !y ? x : x[0] !== y[0] ? (x[0] > y[0] ? x : y) : JSON.stringify(x[1]) >= JSON.stringify(y[1]) ? x : y;
      if (later[1] === null && later[0] < now - FORGET) continue;
      log[k] = later;
      if (!x || !same(x, later)) news = true;
      if (!y || !same(y, later)) owed = true;
    }
    return { log, news, owed };
  }

  const toB64 = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
  const fromB64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
  const toUrl = bytes => toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromUrl = s => fromB64(s.replace(/-/g, '+').replace(/_/g, '/'));
  const utf8 = s => new TextEncoder().encode(s);

  const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function seal(raw, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return [toB64(iv), toB64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(raw), bytes)))];
  }
  async function unseal(raw, [iv, data]) {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, await aes(raw), fromB64(data)));
  }
  // a GitHub key -> the name and key of its wrapped copy of the secret
  async function lockFor(token) {
    const base = await crypto.subtle.importKey('raw', utf8(token), 'HKDF', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: utf8('afooft-shopping-list'), info: utf8('wrap') }, base, 384));
    return { id: toUrl(bits.slice(0, 16)), raw: bits.slice(16) };
  }

  // ctx: { store, repo, getLog(), apply(log), onStatus(state) }
  // state: off (no GitHub key), ok, waiting (changes not sent yet), offline, badkey, locked (needs a sync link)
  function ListSync(ctx) {
    const { store } = ctx;
    const token = () => store.get('token', '');
    let state = token() ? 'waiting' : 'off', running = null, again = false, timer = null;
    let seen = { sha: null, log: {}, keys: {} };   // the file as last read or written
    let startOver = false;

    const set = s => { if (s !== state) { state = s; ctx.onStatus(s); } };

    class Refused extends Error {}
    async function gh(path, opts = {}) {
      const res = await fetch(`https://api.github.com/repos/${ctx.repo}/${path}`, {
        ...opts, cache: opts.method ? 'no-store' : 'no-cache', signal: AbortSignal.timeout?.(20000),
        headers: { Authorization: `Bearer ${token()}`, Accept: 'application/vnd.github+json' },
      });
      const limited = res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0';
      if (res.status === 401 || (res.status === 403 && !limited)) throw new Refused();
      if (limited || res.status >= 500) throw new Error(`GitHub said ${res.status}`);
      return res;
    }
    const post = (path, body, method = 'POST') => gh(path, { method, body: JSON.stringify(body) });

    async function pull() {
      const res = await gh(`contents/${FILE}?ref=${BRANCH}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`GitHub said ${res.status}`);
      const j = await res.json();
      return { sha: j.sha, ...JSON.parse(new TextDecoder().decode(fromB64(j.content))) };
    }

    // false: someone saved in between, so read again
    async function push(text, sha) {
      const message = 'Update shopping list';
      if (sha) {
        const res = await post(`contents/${FILE}`, { message, content: toB64(utf8(text)), sha, branch: BRANCH }, 'PUT');
        if (res.ok) return (await res.json()).content.sha;
        if (res.status === 409 || res.status === 422 || res.status === 404) return false;
        throw new Error(`GitHub said ${res.status}`);
      }
      // first save: a branch of its own, holding only this file
      const make = async (path, body) => { const r = await post(path, body); if (!r.ok) throw new Error(`GitHub said ${r.status}`); return r.json(); };
      const tree = await make('git/trees', { tree: [{ path: FILE, mode: '100644', type: 'blob', content: text }] });
      const commit = await make('git/commits', { message, tree: tree.sha, parents: [] });
      const ref = await post('git/refs', { ref: `refs/heads/${BRANCH}`, sha: commit.sha });
      return ref.ok ? tree.tree.find(f => f.path === FILE).sha : false;
    }

    async function open(file, lock) {              // -> the log, or null if this device can't read it
      const tries = [];
      const mine = store.get('syncSecret', '');
      if (mine) tries.push(mine);
      if (file.keys?.[lock.id]) { try { tries.push(toUrl(await unseal(lock.raw, file.keys[lock.id]))); } catch {} }
      for (const secret of tries) {
        try {
          const log = JSON.parse(new TextDecoder().decode(await unseal(fromUrl(secret), file.data)));
          store.set('syncSecret', secret);
          return log;
        } catch {}
      }
      return null;
    }

    async function once() {
      const lock = await lockFor(token());
      for (let attempt = 0; attempt < 5; attempt++) {
        if (attempt) await new Promise(ok => setTimeout(ok, 500 * attempt));   // GitHub can take a moment to show the last save
        const file = await pull();
        let keys = file?.keys || {};
        if (!file) seen = { sha: null, log: {}, keys: {} };
        else if (file.sha !== seen.sha) {
          const log = await open(file, lock);
          if (log) seen = { sha: file.sha, log, keys };
          else if (startOver) { seen = { sha: file.sha, log: {}, keys: {} }; keys = {}; store.set('syncSecret', ''); }
          else return 'locked';
        }
        startOver = false;
        const { log, news, owed } = merge(ctx.getLog(), seen.log);
        if (news) ctx.apply({ ...log });          // a copy: the list goes on changing its own
        if (!owed && (keys[lock.id] || !file)) return 'ok';

        let secret = store.get('syncSecret', '');
        if (!secret) { secret = toUrl(crypto.getRandomValues(new Uint8Array(32))); store.set('syncSecret', secret); }
        const wraps = Object.fromEntries([...Object.entries(keys).filter(([id]) => id !== lock.id).slice(-20), [lock.id, keys[lock.id] || await seal(lock.raw, fromUrl(secret))]]);
        const sha = await push(JSON.stringify({ about: 'AFOOFT shopping list, encrypted. Written by sync.js.', keys: wraps, data: await seal(fromUrl(secret), utf8(JSON.stringify(log))) }), file?.sha);
        if (sha) { seen = { sha, log, keys: wraps }; return 'ok'; }
      }
      throw new Error('Too many changes at once');
    }

    // One pass at a time; asking during a pass adds one more after it, and the promise covers both.
    function run() {
      clearTimeout(timer); timer = null;
      again = true;
      return running = running || (async () => {
        let next = 'off';
        await null;                               // so `running` is set before anything below clears it
        while (again && token() && crypto.subtle) {
          again = false;
          try { next = await once(); } catch (e) { next = e instanceof Refused ? 'badkey' : 'offline'; }
        }
        running = null;
        if (!token()) next = 'off';
        set(timer && next === 'ok' ? 'waiting' : next);
      })();
    }

    // a change here goes out two seconds later, together with whatever else was checked off by then
    function changed() {
      if (!token() || state === 'locked' || state === 'badkey') return;
      if (state === 'ok') set('waiting');
      timer = timer || setTimeout(run, 2000);
    }

    const visible = () => document.visibilityState === 'visible';
    document.addEventListener('visibilitychange', () => { if (visible() || timer) run(); });
    window.addEventListener('online', run);
    window.addEventListener('offline', () => { if (token()) set('offline'); });
    setInterval(() => { if (visible() && ctx.watching() && state !== 'badkey') run(); }, 5000);

    return {
      run, changed, state: () => state,
      join(secret) { store.set('syncSecret', secret); seen.sha = null; return run(); },
      startOver() { startOver = true; seen.sha = null; return run(); },
      link: () => { const s = store.get('syncSecret', ''); return s && `${location.origin}${location.pathname}#/shopping?sync=${s}`; },
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { merge };
  else root.ListSync = ListSync;
})(typeof self !== 'undefined' ? self : this);
