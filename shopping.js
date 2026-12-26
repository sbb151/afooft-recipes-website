// The shopping list screen (#/shopping). The list is kept on this device, so it works with no signal,
// and sync.js keeps it the same on every device with a GitHub key.
//   recipes: [{ id, title, scale, lines, skip, at }]  a copy of each recipe's ingredient lines, so the list works with no signal
//   extras:  [{ id, line, skip }]                 typed in by hand
//   need:    { itemKey: true }                    staples moved up from "Check your pantry" for this trip
//   checked: { itemKey: { source: scale } }       what the check mark covered, so an item un-checks if a later recipe needs more
// Reading and combining the lines is groceries.js; this file only shows the result.
(() => {
  const SCALES = [.5, 1, 1.5, 2, 3];
  const SHARE = /[?&]l=([\w-]+)/;                // a copy of a list
  const JOIN = /[?&]sync=([\w-]{43})(?![\w-])/; // the list itself, from another of your devices

  window.Shopping = function (ctx) {
    const { store, esc, fmtQty, scaleLine, toast, detailEl, app } = ctx;
    const $ = (s, el = document) => el.querySelector(s);

    const blank = () => ({ recipes: [], extras: [], need: {}, checked: {} });
    let list, staples, items;
    let hidePicked = store.get('shoppingHide', false);
    const open = new Set();                     // items showing their details

    let log;                                    // when each entry last changed: { entry: [time, value] }, see sync.js

    function read() {
      list = { ...blank(), ...store.get('shopping', {}) };
      staples = store.get('staples', {});       // items this kitchen always (or never) has; kept between lists
      log = store.get('shoppingLog', {});
      items = work(list);
    }

    // The list and the staples as one flat set of entries, which is what syncs and what Undo puts back
    function flat() {
      const f = {};
      for (const { id, ...r } of list.recipes) f['r:' + id] = r;
      for (const { id, ...x } of list.extras) f['x:' + id] = x;
      for (const k of Object.keys(list.need)) f['n:' + k] = true;
      for (const [k, c] of Object.entries(list.checked)) if (Object.keys(c).length) f['c:' + k] = c;
      for (const [k, s] of Object.entries(staples)) f['s:' + k] = s;
      return f;
    }
    function unflat(f) {
      list = blank(); staples = {};
      for (const [k, v] of Object.entries(f)) {
        const kind = k[0], id = k.slice(2);
        if (kind === 'r') list.recipes.push({ id, ...v });
        else if (kind === 'x') list.extras.push({ id, ...v });
        else if (kind === 'n') list.need[id] = true;
        else if (kind === 'c') list.checked[id] = v;
        else if (kind === 's') staples[id] = v;
      }
      list.recipes.sort((a, b) => (a.at || 0) - (b.at || 0));
    }
    const differ = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

    // ---------- the list ----------
    const sourceKey = s => s.rid ? `${s.rid}:${s.i}` : `x:${s.xid}`;
    const skipped = (skip, i) => (skip || []).filter(k => k.startsWith(i + '|')).map(k => k.slice(String(i).length + 1));

    function work(l) {
      const entries = l.recipes.flatMap(r => r.lines.map((line, i) => ({ line, i, rid: r.id, title: r.title, scale: r.scale, skip: skipped(r.skip, i) })))
        .concat(l.extras.map(x => ({ line: x.line, i: 0, xid: x.id, byHand: true, scale: 1, skip: skipped(x.skip, 0) })));
      return Groceries.combine(entries).map(it => {
        const mine = it.sources.some(s => s.byHand);
        // "milk" typed in with no amount: no guess at a size
        if (it.need === 'as needed' && it.sources.every(s => s.byHand)) it = { ...it, need: '', buy: '' };
        const covered = l.checked[it.key] || {};
        const got = it.sources.filter(s => (covered[sourceKey(s)] || 0) >= s.scale - 1e-9).length;
        const staple = staples[it.key] ?? it.pantry;
        return { ...it, staple, home: staple && !mine && !l.need[it.key], done: got === it.sources.length, more: got > 0 && got < it.sources.length };
      });
    }

    function keep() {
      store.set('shopping', list); store.set('staples', staples); store.set('shoppingLog', log);
      items = work(list);
      badge();
    }
    function save() {
      const now = flat(), was = {};
      for (const [k, e] of Object.entries(log)) if (e[1] !== null) was[k] = e[1];
      const moved = differ(was, now);
      for (const k of moved) log[k] = [Math.max(Date.now(), (log[k]?.[0] || 0) + 1), now[k] ?? null];
      keep();
      if (moved.length) sync?.changed();
    }
    const snapshot = () => JSON.stringify(flat());
    // Undo puts back only what this change touched, not anything that synced in since
    function undoable(message, before) {
      const was = JSON.parse(before), touched = differ(was, flat());
      toast(message, { label: 'Undo', run: () => {
        const f = flat();
        for (const k of touched) if (k in was) f[k] = was[k]; else delete f[k];
        unflat(f); save(); show();
      } });
    }

    // ---------- the same list on every device (sync.js) ----------
    const onScreen = () => !!$('.shopping', detailEl);
    const sync = window.ListSync?.({
      store, repo: ctx.repo,
      getLog: () => log,
      apply: merged => {
        log = merged;
        unflat(Object.fromEntries(Object.entries(merged).filter(([, e]) => e[1] !== null).map(([k, e]) => [k, e[1]])));
        keep();
        if (onScreen()) show();
      },
      onStatus: () => { const s = $('#shopSync'); if (s) s.innerHTML = syncLine(); },
      watching: onScreen,
    });
    const SYNC = {
      off: ['Only on this device.', 'Sync my devices'], ok: ['✓ Synced', 'Devices'], waiting: ['Syncing…', ''],
      offline: ['Can’t reach GitHub. Changes will sync later.', ''], badkey: ['Not syncing. GitHub refused the key.', 'Fix'], locked: ['Not syncing yet.', 'Finish setup'],
    };
    function syncLine() {
      if (!sync) return '';
      const [text, button] = SYNC[sync.state()];
      return `<span class="muted">${text}</span>${button ? ` <button data-do="sync">${button}</button>` : ''}`;
    }
    function sheet(title, body, buttons) {      // buttons: [[label, run], …], the first one stands out
      const d = document.createElement('div');
      d.className = 'modal';
      d.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}
        <div class="row">${buttons.map(([label], i) => `<button class="btn ${i ? '' : 'on'}" data-i="${i}">${esc(label)}</button>`).join('')}</div></div>`;
      document.body.appendChild(d);
      d.onclick = e => {
        const i = e.target.dataset.i;
        if (i === undefined && e.target !== d) return;
        d.remove();
        if (i !== undefined) buttons[i][1]?.();
      };
    }
    function syncSheet() {
      const s = sync.state();
      if (s === 'off') return ctx.openSettings('To keep the shopping list the same on all your devices, each one needs a GitHub key. It’s the same key that lets you edit recipes.');
      if (s === 'badkey') return ctx.openSettings('GitHub refused the key saved here. It may have expired. Paste a new one to keep syncing.');
      if (s === 'locked') return sheet('Finish setting up sync',
        `<p>This device’s GitHub key is different from the one your list was saved with, so it needs a link once.</p>
         <p>On a device that already syncs, open the shopping list, tap <b>Devices</b> and send the link here. Open it, or paste it into <b>Add an item</b>.</p>`,
        [['OK'], ['Start over with this device’s list', () => { if (confirm('Replace the synced list with the one on this device? Other devices may need a new link.')) sync.startOver(); }]]);
      return sheet('Syncing between your devices',
        `<p>Any device with the same GitHub key shares this list automatically. If a device has its own key, send it this link once.</p>
         <p class="muted">Keep the link to people you shop with. Your list is stored encrypted, and the link unlocks it.</p>`,
        [['Send sync link', () => pass(sync.link(), 'Sync the shopping list')], ['Close']]);
    }
    async function join(secret) {
      toast('Setting up sync…');
      await sync?.join(secret);
      if (sync?.state() === 'off') ctx.openSettings('Almost there. To sync the shopping list, this device needs a GitHub key too.');
      else if (sync?.state() === 'ok') toast('This device now shares your shopping list');
      else if (sync?.state() === 'locked') toast('That sync link is out of date. Send a new one.');
      else toast('Saved. The list will sync when GitHub can be reached.');
    }

    const linesOf = r => (r.ingredients || []).filter(x => typeof x === 'string');
    const entryOf = id => list.recipes.find(r => r.id === id);

    function put(r, scale) {
      const lines = linesOf(r), old = entryOf(r.id);
      if (!old) list.recipes.push({ id: r.id, title: r.title, scale, lines, skip: [], at: Date.now() });
      else {
        if (JSON.stringify(old.lines) !== JSON.stringify(lines)) { old.lines = lines; old.skip = []; forget(r.id); }
        old.title = r.title; old.scale = scale;
      }
    }
    function forget(rid) {                       // drop check marks tied to a recipe
      for (const c of Object.values(list.checked)) for (const k of Object.keys(c)) if (k.startsWith(rid + ':')) delete c[k];
    }
    const find = key => items.find(it => it.key === key);

    function toggle(key) {
      const it = find(key);
      if (!it) return;
      if (it.done) delete list.checked[key];
      else list.checked[key] = Object.fromEntries(it.sources.map(s => [sourceKey(s), s.scale]));
      save();
    }

    function drop(key, only) {                   // take an item, or one recipe's part of it, off the list
      for (const s of find(key).sources) {
        if (only && sourceKey(s) !== only) continue;
        const owner = s.rid ? entryOf(s.rid) : list.extras.find(x => x.id === s.xid);
        owner.skip = [...(owner.skip || []), `${s.i}|${key}`];
      }
      list.extras = list.extras.filter(x => !x.skip?.length || Groceries.combine([{ line: x.line, byHand: true, skip: skipped(x.skip, 0) }]).length);
    }

    function addByHand(text) {
      const added = text.split(/\n/).map(l => l.trim()).filter(Boolean).slice(0, 200)
        .map(line => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), line: line.slice(0, 300) }));
      list.extras.push(...added);
      save();
      return items.filter(it => it.sources.some(s => added.some(x => x.id === s.xid)));
    }

    // ---------- button on a recipe ----------
    function recipeButton(r, scale) {
      if (!linesOf(r).length) return '';
      const e = entryOf(r.id);
      const same = e && e.scale === scale && JSON.stringify(e.lines) === JSON.stringify(linesOf(r));
      const label = !e ? 'Add to shopping list' : same ? '✓ On shopping list' : e.scale !== scale ? `Change list to × ${fmtQty(scale)}` : 'Update shopping list';
      return `<button class="btn shop-add ${same ? 'on' : ''}" id="shopAdd">${label}</button>`;
    }
    function wireRecipe(r, scale, redraw) {
      const b = $('#shopAdd');
      if (!b) return;
      b.onclick = () => {
        const e = entryOf(r.id);
        if (e && b.classList.contains('on')) { location.hash = '#/shopping'; return; }
        put(r, scale); save(); redraw();
        toast(e ? 'Shopping list updated' : `Added${scale === 1 ? '' : ` × ${fmtQty(scale)}`} to your shopping list`, { label: 'View list', run: () => { location.hash = '#/shopping'; } });
      };
    }

    // ---------- sending the list to another device ----------
    const pack = o => { let s = ''; new TextEncoder().encode(JSON.stringify(o)).forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    const unpack = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

    async function pass(url, title) {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(url); toast('Link copied. Open it on the other phone or computer.'); }
      catch { prompt('Copy this link and open it on the other phone or computer:', url); }
    }

    // a copy, for someone without a key
    function send() {
      pass( location.origin + location.pathname + '#/shopping?l=' + pack({
        r: list.recipes.map(r => [r.id, r.scale, r.skip]), x: list.extras.map(x => [x.line, x.skip || []]),
        n: Object.keys(list.need), c: items.filter(it => it.done).map(it => it.key),
      }), 'Shopping list');
    }

    async function receive(code) {
      let p;
      try { p = unpack(code); if (!Array.isArray(p.r) || !Array.isArray(p.x)) throw 0; } catch { toast('That list link is incomplete. Try sending it again.'); return; }
      const strings = a => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string');
      const got = blank();
      const found = await Promise.all(p.r.slice(0, 60).map(async ([id, scale, skip]) => {
        const r = /^[\w-]+$/.test(id) ? await ctx.getRecipe(id).catch(() => null) : null;
        return r && linesOf(r).length ? { id, title: r.title, scale: SCALES.includes(scale) ? scale : 1, lines: linesOf(r), skip: strings(skip), at: Date.now() } : null;
      }));
      got.recipes = found.filter(Boolean);
      const missing = p.r.length - got.recipes.length;
      got.extras = p.x.slice(0, 200).filter(x => typeof x?.[0] === 'string').map(([line, skip], i) => ({ id: 's' + Date.now().toString(36) + i, line: line.slice(0, 300), skip: strings(skip) }));
      if (!got.recipes.length && !got.extras.length) { toast(missing ? 'Couldn’t load those recipes. Check your connection and open the link again.' : 'That list is empty.'); return; }
      strings(p.n).forEach(k => { got.need[k] = true; });
      const picked = new Set(strings(p.c));
      for (const it of work(got)) if (picked.has(it.key)) got.checked[it.key] = Object.fromEntries(it.sources.map(s => [sourceKey(s), s.scale]));

      const before = snapshot();
      const use = merge => {
        if (!merge) list = got;
        else {
          for (const r of got.recipes) { forget(r.id); const i = list.recipes.findIndex(x => x.id === r.id); if (i < 0) list.recipes.push(r); else list.recipes[i] = r; }
          const have = new Set(list.extras.map(x => x.line));
          list.extras.push(...got.extras.filter(x => !have.has(x.line)));
          Object.assign(list.need, got.need);
          for (const [k, c] of Object.entries(got.checked)) list.checked[k] = { ...list.checked[k], ...c };
        }
        save(); show();
        undoable(missing ? `List loaded, but ${missing} recipe${missing > 1 ? 's' : ''} couldn’t be found` : 'List loaded', before);
      };
      if (!list.recipes.length && !list.extras.length) return use(false);
      const count = [got.recipes.length && `${got.recipes.length} recipe${got.recipes.length > 1 ? 's' : ''}`, got.extras.length && `${got.extras.length} added item${got.extras.length > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
      sheet('Shopping list received', `<p>It has ${count}. This device already has a list.</p>`,
        [['Add to my list', () => use(true)], ['Replace my list', () => use(false)], ['Cancel']]);
    }

    // ---------- screen ----------
    const main = () => items.filter(it => !it.home);

    function badge() {
      const n = main().filter(it => !it.done).length;
      document.querySelectorAll('.shop-count').forEach(el => { el.textContent = n || ''; });
      $('#shopBtn')?.setAttribute('aria-label', n ? `Shopping list, ${n} to get` : 'Shopping list');
    }

    function row(it) {
      const k = esc(it.key), isOpen = open.has(it.key);
      const buy = it.buy.replace(/\([^)]{1,14}\)/g, x => x.replace(/ /g, '\u00a0'));       // keep "(14.5 fl oz)" on one line
      const right = it.home ? '' : buy || it.need;
      const need = it.need && it.need !== 'as needed' ? it.need : '';
      const under = [it.home ? need || 'as needed' : it.buy && need ? `need ${need}` : '', it.optional ? 'optional' : '', it.more ? '<b class="shop-more-needed">need more than you checked off</b>' : '']
        .map((x, i) => i < 2 ? esc(x) : x).filter(Boolean).join(' · ');
      return `<li class="shop-item ${it.done ? 'done' : ''}" data-key="${k}">
        <button class="shop-check" role="checkbox" aria-checked="${it.done}">
          <span class="box" aria-hidden="true"></span>
          <span class="what"><span class="name">${esc(it.name)}${it.note ? ` <span class="muted">(${esc(it.note)})</span>` : ''}</span>${under ? `<small>${under}</small>` : ''}</span>
          ${right ? `<span class="buy">${esc(right)}</span>` : ''}
        </button>
        ${it.home ? '<button class="shop-need" data-do="need">Need it</button>' : ''}
        <button class="shop-open" data-do="open" aria-expanded="${isOpen}" aria-label="Details for ${esc(it.name)}">⌄</button>
        ${isOpen ? details(it) : ''}
      </li>`;
    }

    function details(it) {
      const mine = it.sources.some(s => s.byHand);
      return `<div class="shop-detail"><ul>${it.sources.map(s => `<li><span>${s.rid
          ? `${scaleLine(s.line, s.scale)} <a href="#/r/${esc(s.rid)}">${esc(s.title)}${s.scale === 1 ? '' : ` × ${fmtQty(s.scale)}`}</a>`
          : `${esc(s.line)} <span class="muted">added by hand</span>`}</span>
          ${it.sources.length > 1 ? `<button data-do="drop" data-source="${esc(sourceKey(s))}" aria-label="Leave this one out">✕</button>` : ''}</li>`).join('')}</ul>
        <div class="row"><button class="btn" data-do="remove">Remove from list</button>
        ${mine ? '' : it.home ? '<button class="btn" data-do="unstaple">Not a pantry item</button>'
          : it.staple ? '<button class="btn" data-do="home">Back to pantry check</button>' : '<button class="btn" data-do="staple">Always in my pantry</button>'}</div></div>`;
    }

    function progress() {
      const todo = main(), n = todo.filter(it => it.done).length;
      return todo.length ? `<div class="shop-progress"><span>${n === todo.length ? 'All picked up' : `${n} of ${todo.length} picked up`}</span>
        <div class="bar"><i style="width:${Math.round(100 * n / todo.length)}%"></i></div>
        <button class="btn" id="shopHide" aria-pressed="${hidePicked}">${hidePicked ? 'Show' : 'Hide'} picked up</button></div>` : '';
    }

    function show() {
      const keep = $('.shopping', detailEl) ? { top: detailEl.scrollTop, typed: $('#shopText')?.value || '', focus: document.activeElement?.id === 'shopText' } : { top: 0, typed: '', focus: false };
      const todo = main(), home = items.filter(it => it.home);
      const aisles = Groceries.AISLES.map(a => [a, todo.filter(it => it.aisle === a)]).filter(x => x[1].length);
      const empty = !items.length && !list.recipes.length;
      detailEl.innerHTML = `
      <article class="recipe shopping ${hidePicked ? 'hide-picked' : ''}" aria-live="off">
        <div class="toolbar">
          <a class="btn back" href="#/">‹<span class="lbl"> Recipes</span></a>
          <span class="spacer"></span>
          <button class="btn ${ctx.isAwake() ? 'on' : ''}" id="awakeBtn" title="Keep the screen on while shopping">☀︎<span class="lbl"> Keep awake</span></button>
          ${empty ? '' : '<button class="btn" id="shopSend" title="Open this list on another phone or computer">Send list</button><button class="btn" id="shopClear">Clear</button>'}
        </div>
        <h1>Shopping list</h1>
        <div class="shop-sync" id="shopSync" role="status">${syncLine()}</div>
        ${list.recipes.length ? `<ul class="shop-recipes" aria-label="Recipes on this list">${list.recipes.map(r => `<li data-id="${esc(r.id)}"><a href="#/r/${esc(r.id)}">${esc(r.title)}</a>
          <button class="btn" data-do="scale" title="Scale quantities" aria-label="Scale ${esc(r.title)}, now times ${r.scale}">× ${fmtQty(r.scale)}</button>
          <button class="x" data-do="unrecipe" aria-label="Take ${esc(r.title)} off the list">✕</button></li>`).join('')}</ul>` : ''}
        <form class="shop-new" id="shopNew"><input id="shopText" placeholder="Add an item, like 2 lb apples" aria-label="Add an item" autocomplete="off" enterkeyhint="done"><button class="btn on">Add</button></form>
        ${empty ? '<p class="shop-empty">Nothing here yet. Open a recipe and tap <b>Add to shopping list</b>, or type an item above.</p>' : ''}
        <div id="shopProgress">${progress()}</div>
        ${aisles.map(([a, its]) => `<section class="shop-aisle"><h2>${esc(a)}</h2><ul>${its.map(row).join('')}</ul></section>`).join('')}
        ${home.length ? `<section class="shop-aisle shop-home"><h2>Check your pantry</h2>
          <p class="muted">You may have these already. Tap <b>Need it</b> to move one up to the list, or check it off if you have enough.</p>
          <ul>${home.map(row).join('')}</ul></section>` : ''}
        ${items.length ? '<p class="shop-foot muted">Bold sizes are the smallest usual US package that covers what your recipes need. Stores vary.</p>' : ''}
      </article>`;
      detailEl.scrollTop = keep.top;
      if (keep.typed) $('#shopText').value = keep.typed;
      if (keep.focus) $('#shopText').focus({ preventScroll: true });
      emptied();

      $('#awakeBtn').onclick = ctx.toggleWake;
      $('#shopNew').onsubmit = e => { e.preventDefault(); const box = $('#shopText'), text = box.value; box.value = ''; take(text); };
      $('#shopText').onpaste = e => {
        const text = e.clipboardData?.getData('text') || '';
        if (/\n\s*\S/.test(text) || SHARE.test(text) || JOIN.test(text)) { e.preventDefault(); take(text); }
      };
      if (!empty) {
        $('#shopSend').onclick = send;
        $('#shopClear').onclick = () => { const before = snapshot(); list = blank(); open.clear(); save(); show(); detailEl.scrollTop = 0; undoable('Shopping list cleared', before); };
      }
      $('.shopping', detailEl).onclick = act;
    }

    function take(text) {
      const link = text.match(SHARE), secret = text.match(JOIN);
      if (secret) return join(secret[1]);
      if (link) return receive(link[1]);
      const added = addByHand(text);
      if (!added.length) return;
      show();
      toast(added.length === 1 ? `${added[0].name} added under ${added[0].aisle}` : `${added.length} items added`);
    }

    // with "Hide picked up" on, an aisle with nothing left goes too
    function emptied() {
      detailEl.querySelectorAll('.shop-aisle:not(.shop-home)').forEach(s => s.classList.toggle('all-done', !s.querySelector('.shop-item:not(.done)')));
    }

    function act(e) {
      if (e.target.closest('#shopHide')) { hidePicked = !hidePicked; store.set('shoppingHide', hidePicked); show(); return; }
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (what === 'sync') return syncSheet();
      const rec = e.target.closest('.shop-recipes li');
      if (rec && what) {
        const r = entryOf(rec.dataset.id), before = snapshot();
        if (what === 'scale') r.scale = SCALES[(SCALES.indexOf(r.scale) + 1) % SCALES.length];
        else { list.recipes = list.recipes.filter(x => x !== r); forget(r.id); }
        save(); show();
        if (what === 'unrecipe') undoable(`${r.title} is off the list`, before);
        return;
      }
      const li = e.target.closest('.shop-item');
      if (!li) return;
      const key = li.dataset.key, it = find(key);
      if (e.target.closest('.shop-check')) {      // change the row in place so the page never jumps mid-aisle
        toggle(key);
        const now = find(key);
        li.classList.toggle('done', now.done);
        $('.shop-check', li).setAttribute('aria-checked', now.done);
        if (now.done) $('.shop-more-needed', li)?.remove();
        $('#shopProgress').innerHTML = progress();
        emptied();
        return;
      }
      if (!what) return;
      const before = snapshot();
      if (what === 'open') open.has(key) ? open.delete(key) : open.add(key);
      else if (what === 'need') { list.need[key] = true; delete list.checked[key]; }
      else if (what === 'home') delete list.need[key];
      else if (what === 'staple' || what === 'unstaple') { staples[key] = what === 'staple'; delete list.need[key]; }
      else if (what === 'remove') drop(key);
      else if (what === 'drop') drop(key, e.target.closest('[data-source]').dataset.source);
      if (what !== 'open') save();
      show();
      if (what === 'remove') undoable(`${it.name} removed`, before);
      else if (what === 'staple') toast(`${it.name} will be under “Check your pantry” from now on`);
    }

    // Called by the router for #/shopping; a list link carries the list after "?l="
    function route(hash) {
      const link = hash.match(SHARE), secret = hash.match(JOIN);
      app.dataset.view = 'detail';
      document.title = 'Shopping list · AFOOFT Recipes';
      if (link || secret) history.replaceState(null, '', '#/shopping');
      if (!onScreen()) { show(); detailEl.scrollTop = 0; }
      if (secret) join(secret[1]);
      else if (link) receive(link[1]);
      else sync?.run();
    }

    read();
    badge();
    if (location.hash.includes('/shopping')) { /* route() starts the sync */ } else sync?.run();
    // the list changed in another tab
    window.addEventListener('storage', e => { if (e.key === 'shoppingLog') { read(); badge(); if (onScreen()) show(); } });

    return { route, recipeButton, wireRecipe, scaleOf: id => entryOf(id)?.scale || 1, isOpen: onScreen, keyChanged: () => sync?.run() };
  };
})();
