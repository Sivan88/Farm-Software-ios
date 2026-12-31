/* Starts the app, draws the screens and answers every tap. */
(function (F) {
  'use strict';
  const h = F.h, icon = F.icon, P = F.platform;
  const app = document.getElementById('app');
  const s = F.state = { tab: 'today', sub: null, period: 'month', ym: '', dir: '', search: '', limit: 60, taskView: 'open', sheet: null };
  const TABS = [['today', 'Today', 'today'], ['crops', 'Crops', 'crops'], ['add', 'Add', 'plus'], ['money', 'Money', 'money'], ['tasks', 'Tasks', 'tasks']];
  const $ = q => app.querySelector(q);
  let lastFocus = null, toastTimer = 0, day = '';

  app.innerHTML = h`<div id="samplebar" hidden></div><main id="screen"></main><nav id="tabs" aria-label="Main" hidden>${TABS.map(([k, n, i]) => h`<button data-act="${k === 'add' ? 'open' : 'tab'}" ${k === 'add' ? F.raw('data-sheet="add" class="add"') : h`data-tab="${k}"`}>${icon(i)}<span>${n}</span></button>`)}</nav><div id="toast" role="status" aria-live="polite"></div><div id="sheet" hidden></div>`;
  const screen = $('#screen'), sheet = $('#sheet'), tabs = $('#tabs');

  function draw(top) {
    const y = screen.scrollTop, side = $('.hours') && $('.hours').scrollLeft;
    day = F.today();
    const started = F.store && (!F.store.isEmpty() || F.store.setting('started') || F.store.memory);
    tabs.hidden = !started;
    if (!started) screen.innerHTML = F.views.welcome();
    else if (s.sub && s.sub.crop) screen.innerHTML = F.views.crop(s.sub.crop);
    else if (s.sub && s.sub.settings) screen.innerHTML = F.views.settings();
    else if (s.sub && s.sub.weather) screen.innerHTML = F.views.weather();
    else screen.innerHTML = F.views[s.tab](s);
    for (const b of tabs.querySelectorAll('[data-tab]')) b.toggleAttribute('aria-current', b.dataset.tab === s.tab);
    for (const b of tabs.querySelectorAll('[aria-current]')) b.setAttribute('aria-current', 'page');
    const bar = $('#samplebar');
    bar.hidden = !(F.store && F.store.memory);
    bar.innerHTML = h`Sample farm. Changes are not kept.${P.demo ? '' : h` <button data-act="leavesample">Leave</button>`}`;
    screen.scrollTop = top ? 0 : y;
    if (side && !top && $('.hours')) $('.hours').scrollLeft = side;
    if (F.store && !F.store.memory) P.syncAlerts(F.store.list('task'));
  }
  F.draw = draw;
  function go(tab, sub) { s.tab = tab || s.tab; s.sub = sub || null; draw(true); const t = $('#page-title'); if (t) t.focus({ preventScroll: true }); }

  function toast(text, acts = []) {
    clearTimeout(toastTimer);
    const t = $('#toast');
    t.innerHTML = h`<div><span>${text}</span>${acts.map((a, i) => h`<button data-toast="${i}">${a[0]}</button>`)}</div>`;
    t.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { t.innerHTML = ''; acts[i][1](); }; });
    toastTimer = setTimeout(() => { t.innerHTML = ''; }, acts.length ? 7000 : 3500);
  }
  F.toast = toast;
  const failed = e => /^(Files can|This file|The backup)/.test((e && e.message) || '') ? toast(e.message) : toast(e && e.form ? e.message : `That was not saved. ${e && e.name === 'QuotaExceededError' ? 'The phone is out of space.' : (e && e.message) || ''}`);

  /* ---------- sheets ---------- */
  const values = form => {
    const v = {};
    for (const el of form.elements) if (el.name) { if (el.type === 'radio') { if (el.checked) v[el.name] = el.value; else v[el.name] ??= ''; } else v[el.name] = el.type === 'checkbox' ? el.checked : el.value; }
    return v;
  };
  const setter = form => (name, value) => {
    const el = form.elements[name]; if (!el) return;
    if (el instanceof RadioNodeList) { for (const x of el) x.checked = x.value === value; } else if (el.type === 'checkbox') el.checked = !!value; else el.value = value;
  };
  function react(changed) {
    const form = $('#form'), d = s.sheet && F.sheets[s.sheet.name];
    if (!form || !d) return;
    if (d.live) d.live(values(form), setter(form), changed, form, s.sheet.rec);
    const v = values(form);
    for (const w of form.querySelectorAll('[data-when]')) { const [k, x] = w.dataset.when.split('='); w.hidden = x === undefined ? !v[k] : v[k] !== x; }
  }
  function open(name, o = {}, prefill) {
    const d = F.sheets[name], rec = o.id ? F.store.get(o.id) : null;
    if (o.id && !rec) return;
    if (!s.sheet) lastFocus = document.activeElement;
    clearTimeout(toastTimer); $('#toast').innerHTML = '';
    s.sheet = { name, o, rec, sure: false };
    sheet.innerHTML = h`<form id="form" role="dialog" aria-modal="true" aria-labelledby="sheet-title" novalidate autocomplete="off"><header><button type="button" class="link" data-act="close">${d.plain ? 'Close' : 'Cancel'}</button><h2 id="sheet-title" tabindex="-1">${d.title(rec)}</h2>${d.plain ? h`<span class="link ghosty" aria-hidden="true">Close</span>` : h`<button type="submit" class="link strong" id="save">${d.button || 'Save'}</button>`}</header><div class="sheetbody">${d.body(rec, o)}</div></form>`;
    sheet.hidden = false; sheet.className = d.plain ? 'low' : '';
    screen.inert = tabs.inert = true;
    if (prefill) { const set = setter($('#form')); react(''); for (const k in prefill) set(k, prefill[k]); }
    react('');
    if (prefill) { const set = setter($('#form')); for (const k in prefill) set(k, prefill[k]); }
    $('#sheet-title').focus({ preventScroll: true });
  }
  function close(keepDraft) {
    sheet.hidden = true; sheet.innerHTML = ''; s.sheet = null; screen.inert = tabs.inert = false;
    if (!keepDraft) setDraft(null);
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }
  /* If iPhone shuts the app in the middle of an entry, the half-filled form is offered again. */
  function setDraft(d) { F.draft = d; if (F.store && F.store.memory) return; try { d ? localStorage.setItem('farm-draft', JSON.stringify(d)) : localStorage.removeItem('farm-draft'); } catch { /* a draft is a convenience only */ } }
  const readDraft = () => { try { const d = JSON.parse(localStorage.getItem('farm-draft')); return d && F.sheets[d.name] && F.sheets[d.name].label && (!d.o.id || F.store.get(d.o.id)) ? d : null; } catch { return null; } };

  /* moves only the form, because scrollIntoView would also push the bar with Save off the screen */
  function bring(el) {
    const box = el && el.closest('.sheetbody'); if (!box) return;
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    box.scrollTop += a.top + a.height / 2 - b.top - b.height / 2;
  }
  let saving = false;
  async function submit() {
    if (saving || !s.sheet) return;
    const form = $('#form'), d = F.sheets[s.sheet.name];
    if (!d.save) return;
    form.querySelectorAll('.err').forEach(e => e.remove());
    form.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
    saving = true;
    try {
      const text = await d.save(values(form), s.sheet.rec, { sure: s.sheet.sure });
      close(); draw(); toast(text);
    } catch (e) {
      if (!e.form) { console.error(e); failed(e); }
      else {
        const el = form.querySelector('#' + e.field), box = el && el.closest('.f');
        const p = document.createElement('p'); p.className = 'err'; p.setAttribute('role', 'alert'); p.textContent = e.message;
        (box || $('.sheetbody')).append(p);
        if (e.confirm) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small danger'; b.textContent = e.confirm; b.onclick = () => { s.sheet.sure = true; submit(); }; p.append(b); }
        if (el) { el.setAttribute('aria-invalid', 'true'); if (el.type !== 'radio') el.focus(); bring(box); }
      }
    } finally { saving = false; }
  }

  /* ---------- weather ---------- */
  /* draws again only where weather is on the screen, so it never disturbs typing */
  const onWeather = () => F.store && !s.sheet && ((s.tab === 'today' && !s.sub) || (s.sub && s.sub.weather));
  F.getWeather = async asked => {
    if (!F.store || F.store.memory) return;
    const p = F.wx.refresh(asked);
    if (F.wx.busy() && onWeather()) draw();
    const r = await p;
    if (r && r !== 'newest' && onWeather()) draw();
    return r;
  };
  const choosePlace = (name, lat, lon) => { const set = setter($('#form')); set('coords', `${lat}, ${lon}`); if (name) set('placename', name); };
  async function findPlace() {
    const box = $('#found'), q = $('#q').value.trim();
    if (q.length < 3) { box.innerHTML = h`<p class="hint">Write at least 3 letters.</p>`; return; }
    box.innerHTML = h`<p class="hint">Looking…</p>`;
    let html;
    try {
      const l = await F.wx.find(q);
      html = l.length ? h`<ul class="list">${l.map(x => h`<li><button type="button" class="mrow" data-act="pickplace" data-name="${x.name}" data-lat="${x.lat}" data-lon="${x.lon}"><span class="grow"><b>${x.name}</b><span>${x.more}</span></span></button></li>`)}</ul><p class="hint">Search by <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p>` : h`<p class="hint">Nothing found. Try the nearest town, or write the latitude and longitude.</p>`;
    } catch { html = h`<p class="hint">${navigator.onLine === false ? 'There is no internet now.' : 'The place search could not be reached.'} You can write the latitude and longitude instead.</p>`; }
    if (box.isConnected) box.innerHTML = html;
  }
  function herePlace() {
    const say = t => { const el = $('#here'); if (el) el.textContent = t; };
    say('Finding this phone…');
    navigator.geolocation.getCurrentPosition(p => {
      if (!$('#here')) return;
      const lat = F.wx.coord(p.coords.latitude), lon = F.wx.coord(p.coords.longitude);
      if (!F.wx.inIndia(lat, lon)) return say('This phone is not in India now, so it is not at the farm. Find the farm by name instead.');
      choosePlace('', lat, lon); say('Found. Tap Save if you are at the farm.');
    }, e => say(e.code === 1 ? 'This phone did not allow it. Find the farm by name instead.' : 'This phone could not find where it is. Try outside, or find the farm by name.'), { maximumAge: 6e5, timeout: 20000 });
  }

  /* ---------- actions ---------- */
  async function setDone(id) {
    const t = F.store.get(id); if (!t || t.doneOn) return;
    const on = F.today(), next = F.nextDue(t, on), list = [{ ...t, doneOn: on }];
    if (next) { const { id: _, createdAt, updatedAt, ...rest } = t; list.push({ ...rest, due: next }); }
    const out = await F.store.save(list);
    draw();
    const undo = ['Undo', async () => { try { await F.store.save([t, ...out.slice(1).map(x => ({ id: x.id, type: 'task', deleted: true }))]); draw(); } catch (e) { failed(e); } }];
    const log = t.kind && t.cropId && F.store.get(t.cropId) ? [['Add to diary', () => open('entry', { crop: t.cropId, kind: t.kind, who: t.who })]] : [];
    toast(next ? `Done. Next on ${F.fmtDay(next)}.` : 'Done.', [...log, undo]);
  }
  async function remove(id) {
    const r = F.store.get(id); if (!r) return;
    const list = [r];
    if (r.type === 'crop') list.push(...F.store.list('entry').filter(e => e.cropId === id), ...F.store.list('task').filter(t => t.cropId === id && !t.doneOn));
    const freed = r.type === 'crop' ? F.store.list('money').filter(m => m.cropId === id) : [];
    await F.store.save([...list.map(x => ({ id: x.id, type: x.type, deleted: true })), ...freed.map(m => ({ ...m, cropId: null }))]);
    close(); if (s.sub && s.sub.crop === id) s.sub = null; draw();
    toast('Deleted.', [['Undo', async () => { try { await F.store.save([...list, ...freed]); draw(); } catch (e) { failed(e); } }]]);
  }
  async function backup() {
    const mark = Math.max(0, ...F.store.everything().map(r => r.updatedAt)), name = `farm-backup-${F.today()}.json`;
    const r = await P.saveFile(name, F.makeBackup(F.store.everything().filter(x => x.type !== 'setting')), 'application/json');
    if (r !== 'saved') return toast('No backup was saved.');
    if (!F.store.memory) { await F.store.setSetting('backup', mark); await F.store.setSetting('backupDay', F.today()); }
    draw(); toast(`Backup ready: ${name}`);
  }
  async function csv() {
    const range = F.moneyRange(s), l = F.store.list('money').filter(m => F.inRange(range, m));
    if (!l.length) return toast('There are no money entries in this period.');
    const r = await P.saveFile(`farm-money-${s.period === 'month' ? s.ym : s.period === 'year' ? range.from.slice(0, 4) + '-' + range.to.slice(0, 4) : 'all'}.csv`, F.moneyCsv(l, F.cropName), 'text/csv');
    if (r === 'saved') toast(`${l.length} entries saved.`);
  }
  async function useStore(st) { F.store = st; s.sheet = null; F.draft = st.memory ? null : readDraft(); s.sub = null; s.tab = 'today'; draw(true); F.getWeather(); }

  const acts = {
    weather: () => { go(s.tab, { weather: true }); F.getWeather(); },
    wxagain: async () => { const r = await F.getWeather(true); toast(r === 'new' ? 'This is the newest forecast.' : r === 'newest' ? 'You already have the newest forecast. A new one comes about every 6 hours.' : F.wx.error); },
    findplace: findPlace, hereplace: herePlace,
    pickplace: d => { choosePlace(d.name, d.lat, d.lon); $('#found').innerHTML = h`<p class="hint">Chosen: ${d.name}. Tap Save.</p>`; },
    dropplace: async () => { await F.store.setSetting('place', null); F.wx.forget(); close(); draw(); toast('The place is removed.'); },
    tab: d => go(d.tab), back: () => go(s.tab), settings: () => go(s.tab, { settings: true }), crop: d => { if (s.tab === 'today' || s.tab === 'tasks') s.tab = 'crops'; go(null, { crop: d.id }); },
    open: d => open(d.sheet, { id: d.id, crop: d.crop, kind: d.kind }), close: () => close(),
    done: d => setDone(d.id),
    undone: async d => { const t = F.store.get(d.id); await F.store.save({ ...t, doneOn: null }); draw(); toast('Back on the list.'); },
    settle: async d => { const m = F.store.get(d.id), mode = F.store.setting('mode') || 'Cash'; await F.store.save({ ...m, paid: true, mode: m.mode || mode, paidOn: F.today() }); draw(); toast(`${F.fmtRs(m.amount)} ${m.dir === 'in' ? 'received' : 'paid'}.`, [['Undo', async () => { try { await F.store.save(m); draw(); } catch (e) { failed(e); } }]]); },
    'ask-delete': d => open('confirm', { id: d.id }), delete: d => remove(d.id),
    reopen: async d => { await F.store.save({ ...F.store.get(d.id), finishedOn: null }); draw(true); toast('The crop is open again.'); },
    period: d => { s.period = d.p; s.limit = 60; draw(); }, dir: d => { s.dir = d.dir; s.limit = 60; draw(); if (d.dir === 'due' && $('#entrylist').scrollIntoView) $('#entrylist').scrollIntoView({ block: 'nearest' }); }, more: () => { s.limit += 60; draw(); },
    step: d => { s.ym = F.monthOf(F.addMonths(s.ym + '-01', +d.n * (s.period === 'year' ? 12 : 1))); s.limit = 60; draw(); },
    taskview: d => { s.taskView = d.v; draw(true); },
    sharetasks: async () => { const r = await P.shareText(F.taskListText(F.store.list('task'), F.cropName)); if (r === 'copied') toast('List copied. Paste it into WhatsApp.'); if (r === 'failed') toast('The list could not be shared here.'); },
    backup, csv, draft: () => { const d = F.draft; open(d.name, d.o, d.v); }, dropdraft: () => { setDraft(null); draw(); },
    start: async () => { await F.store.setSetting('started', true); P.keepStorage(); draw(true); },
    sample: async () => { F.real = F.store; await useStore(await F.createStore({ memory: true, records: F.sample() })); },
    leavesample: async () => { await useStore(F.real || await F.createStore()); },
    merge: async () => { const n = await F.store.merge(s.sheet.o.backup.records); close(); draw(true); toast(n ? `${n} records brought in.` : 'This phone already has everything in that file.'); },
    replace: async () => { const b = s.sheet.o.backup, place = F.store.setting('place'); await F.store.replaceAll(b.records.filter(r => r.type !== 'setting')); if (!F.store.memory) { await F.store.setSetting('started', true); if (place) await F.store.setSetting('place', place); P.keepStorage(); } close(); s.sub = null; s.tab = 'today'; draw(true); toast('Your farm is here.'); }
  };
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || !acts[b.dataset.act]) return;
    Promise.resolve().then(() => acts[b.dataset.act](b.dataset)).catch(err => { console.error(err); failed(err); });
  });
  app.addEventListener('submit', e => { e.preventDefault(); submit(); });
  app.addEventListener('input', e => {
    if (e.target.id === 'search') { s.search = e.target.value; s.limit = 60; $('#entrylist').innerHTML = F.views.moneyEntries(s); return; }
    if (s.sheet && e.target.closest('#form')) {
      s.sheet.sure = false; react(e.target.name);
      const d = F.sheets[s.sheet.name]; if (d.label) setDraft({ name: s.sheet.name, o: { id: s.sheet.o.id, crop: s.sheet.o.crop, kind: s.sheet.o.kind }, v: values($('#form')), label: d.label });
    }
  });
  app.addEventListener('change', e => {
    if (e.target.id !== 'restore' || !e.target.files[0]) return;
    const file = e.target.files[0]; e.target.value = '';
    file.text().then(t => open('restore', { backup: F.readBackup(t) })).catch(err => toast(err.message));
  });
  document.addEventListener('keydown', e => {
    if (!s.sheet) return;
    if (e.key === 'Escape') { close(); draw(); }
    if (e.key === 'Enter' && e.target.id === 'q') { e.preventDefault(); findPlace(); }
    if (e.key === 'Tab') { const l = [...sheet.querySelectorAll('button,input,select,textarea')].filter(x => !x.closest('[hidden]') && !x.disabled); const a = l[0], z = l[l.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement.id === 'sheet-title')) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  /* iPhone slides the whole page up behind the keyboard. Fit the app into the visible part instead, so Save stays in reach. */
  const vv = globalThis.visualViewport;
  if (vv) {
    /* innerHeight itself shrinks with the keyboard here, so remember the tallest it was at this width */
    let wide = 0, tall = 0;
    const fit = () => {
      if (wide !== innerWidth) { wide = innerWidth; tall = 0; }
      tall = Math.max(tall, innerHeight, vv.height);
      const up = innerWidth < 620 && tall - vv.height > 120 && vv.scale < 1.01;
      if (up && scrollY) scrollTo(0, 0);
      const was = document.body.classList.contains('keyboard');
      document.body.classList.toggle('keyboard', up);
      app.style.height = up ? vv.height + 'px' : ''; app.style.top = up ? vv.offsetTop + 'px' : ''; app.style.bottom = up ? 'auto' : '';
      const el = document.activeElement;
      app.scrollTop = sheet.scrollTop = 0;
      if (up && !was && el) bring(el);
    };
    fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
  }
  /* the phone may sleep for days with the app open: show the new day when it wakes */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !F.store) return;
    if (!s.sheet && day !== F.today()) { s.ym = F.monthOf(F.today()); draw(); } else if (onWeather()) draw();
    F.getWeather();
  });
  addEventListener('online', () => F.getWeather());
  /* while the app stays open, the hours move on */
  setInterval(() => { if (!document.hidden && onWeather()) { draw(); F.getWeather(); } }, 10 * 6e4);

  F.boot = async restored => {
    s.ym = F.monthOf(F.today());
    try {
      F.store = P.demo ? await F.createStore({ memory: true, records: (restored && restored.records) || F.sample() }) : await F.createStore();
      F.draft = P.demo ? null : readDraft();
      if (restored && restored.state) Object.assign(s, restored.state, { sheet: null });
      draw(true);
      if (restored && restored.draft) open(restored.draft.name, restored.draft.o, restored.draft.v);
      if (!P.demo && !F.store.isEmpty()) P.keepStorage();
      F.getWeather();
    } catch (e) {
      console.error(e);
      screen.innerHTML = h`<div class="empty"><h3>The app could not open its records</h3><p>${e.message || 'Close the app fully and open it again.'} Private browsing in Safari does not allow records to be kept.</p></div>`;
    }
  };
  /* on the try-it page, a page update must not wipe what someone was typing */
  const hot = globalThis.claude && claude.hot;
  if (P.demo && hot && hot.ready) {
    hot.snapshot && hot.snapshot(() => ({ records: F.store.everything(), state: { ...s, sheet: null }, draft: s.sheet && F.draft }));
    hot.ready(d => { F.booted = F.boot(d); });
  } else F.booted = F.boot(P.demo && hot ? hot.data : null);

  /* works without internet: the app's own files are kept on the phone */
  if (!P.demo && !P.native && 'serviceWorker' in navigator && location.protocol === 'https:') {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => {
      const ready = w => w && had && toast('A new version is ready.', [['Update', () => w.postMessage('go')]]);
      if (r.waiting) ready(r.waiting);
      r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') ready(r.waiting || w); }); });
    }).catch(e => console.warn('Offline copy was not made', e));
    let once = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
  }
})(globalThis.Farm = globalThis.Farm || {});
