/* Every form opens as a sheet. A form reads its fields, says what is wrong in words, or saves. */
(function (F) {
  'use strict';
  const h = F.h, f = F.field, S = F.sheets = {};
  const st = () => F.store, icon = F.icon;
  const bad = (id, text) => { const e = new Error(text); e.field = id; e.form = true; return e; };
  const names = (type, key) => [...new Set(st().list(type).sort((a, b) => b.updatedAt - a.updatedAt).map(r => r[key]).filter(Boolean))].slice(0, 30);
  const cropOpts = (keep, whole) => {
    const old = F.addDays(F.today(), -120);
    const l = [...F.liveCrops(), ...st().list('crop').filter(c => c.finishedOn && (c.finishedOn > old || c.id === keep))];
    return [...(whole ? [['', whole]] : []), ...l.map(c => [c.id, F.cropLabel(c) + (c.finishedOn ? ' (finished)' : '')])];
  };
  const del = r => r ? h`<button type="button" class="btn danger full" data-act="ask-delete" data-id="${r.id}">Delete</button>` : '';
  const date = v => { if (!F.isDate(v.date)) throw bad('date', 'Choose the date.'); return v.date; };
  const notFuture = v => { const d = date(v); if (d > F.today()) throw bad('date', 'This date has not come yet. Add a task for work to come.'); return d; };
  const clean = v => (v || '').trim();

  /* ---------- what to add ---------- */
  S.add = {
    title: () => 'Add', plain: true,
    body: () => h`<div class="addgrid">${[['spend', 'Expense', 'expense', ''], ['sale', 'Sale', 'sale', ''], ['pick', 'Picking', 'entry', 'harvest'], ['work', 'Field work', 'entry', 'water'], ['tasks', 'Task', 'task', ''], ['crops', 'Crop', 'crop', '']]
      .map(([i, l, s, k]) => h`<button type="button" data-act="open" data-sheet="${s}" data-kind="${k}">${icon(i)}<span>${l}</span></button>`)}</div>`
  };

  /* ---------- expense ---------- */
  S.expense = {
    label: 'expense', title: r => r ? 'Expense' : 'New expense',
    body: (r, o) => {
      r = r || { cropId: o.crop || '', date: F.today(), paid: true, mode: st().setting('mode') || 'Cash', category: '' };
      return h`${f.num('amount', 'Amount', F.plain(r.amount, 2), { pre: '₹', big: true })}
      ${f.pick('category', 'What for', r.category, F.OUT.map(c => [c, c]))}
      <div class="when pair2" data-when="category=Labour">${f.num('workers', 'Workers', r.workers ?? '', { whole: true })}${f.num('wage', 'Wage for each', F.plain(r.wage, 2), { pre: '₹' })}</div>
      ${f.select('cropId', 'Crop', r.cropId, cropOpts(r.cropId, 'Whole farm'))}
      ${f.text('party', 'Paid to', r.party, { list: names('money', 'party'), ph: 'Shop or person' })}
      ${f.check('paid', 'Already paid', r.paid, 'Turn off if you still owe this')}
      <div class="when" data-when="paid">${f.pick('mode', 'Paid by', r.mode, F.MODES.map(m => [m, m]))}</div>
      ${f.date('date', 'Date', r.date)}${f.area('note', 'Note', r.note)}`;
    },
    live: (v, set, changed) => {
      if (['workers', 'wage'].includes(changed) && v.category === 'Labour') { const w = F.parseRs(v.wage), n = +v.workers; if (w && n > 0) set('amount', F.plain(w * n, 2)); }
    },
    save: async (v, r) => {
      const amount = F.parseRs(v.amount);
      if (!amount) throw bad('amount', v.amount ? 'Write the amount in numbers, like 1250 or 1250.50.' : 'Write the amount.');
      if (!v.category) throw bad('category-0', 'Choose what it was for.');
      const lab = v.category === 'Labour';
      if (v.paid) await st().setSetting('mode', v.mode || 'Cash');
      await st().save({ ...r, type: 'money', dir: 'out', amount, category: v.category, workers: lab && +v.workers > 0 ? Math.round(+v.workers) : null, wage: lab ? F.parseRs(v.wage) : null, cropId: v.cropId || null, party: clean(v.party), paid: v.paid, mode: v.paid ? v.mode || 'Cash' : '', date: notFuture(v), note: clean(v.note) });
      return `Expense of ${F.fmtRs(amount)} saved`;
    }
  };
  /* check everything before anything is stored */
  const wrapSave = s => { const inner = s.save; s.save = async (v, r, o) => { if ('date' in v) date(v); return inner(v, r, o); }; };

  /* ---------- sale ---------- */
  S.sale = {
    label: 'sale', title: r => r ? 'Sale' : 'New sale',
    body: (r, o) => {
      const live = F.liveCrops(), isNew = !r;
      r = r || { cropId: o.crop || (live.length === 1 ? live[0].id : ''), date: F.today(), paid: true, mode: st().setting('mode') || 'Cash', category: F.IN[0] };
      return h`${f.pick('category', 'What came in', r.category, F.IN.map(c => [c, c]))}
      ${f.select('cropId', 'Crop', r.cropId, cropOpts(r.cropId, 'Whole farm'))}
      <div class="when" data-when="category=Vegetable sale"><div class="pair2">${f.num('kg', 'Weight', F.plain(r.grams, 3), { unit: 'kg' })}${f.num('rate', 'Rate', F.plain(r.rate, 2), { pre: '₹', unit: '/kg' })}</div><p class="hint" id="lastrate"></p>
      ${f.num('charges', 'Commission or charges taken off', r.charges ? F.plain(r.charges, 2) : '', { pre: '₹' })}</div>
      ${f.num('amount', 'You get', F.plain(r.amount, 2), { pre: '₹', big: true })}
      ${f.text('party', 'Sold to', r.party, { list: names('money', 'party'), ph: 'Market, shop or buyer' })}
      ${f.check('paid', 'Money received', r.paid, 'Turn off if the buyer still owes you')}
      <div class="when" data-when="paid">${f.pick('mode', 'Received by', r.mode, F.MODES.map(m => [m, m]))}</div>
      ${isNew ? h`<div class="when" data-when="category=Vegetable sale">${f.check('alsoPicked', 'Add this weight to picking too', false, 'If you have not entered the picking yet')}</div>` : ''}
      ${f.date('date', 'Date', r.date)}${f.area('note', 'Note', r.note)}`;
    },
    live: (v, set, changed, root) => {
      const g = F.parseKg(v.kg), rate = F.parseRs(v.rate), c = F.parseRs(v.charges) || 0, veg = v.category === F.IN[0];
      if (veg && ['kg', 'rate', 'charges'].includes(changed) && g && rate) set('amount', F.plain(Math.max(0, F.saleGross(g, rate) - c), 2));
      if (veg && changed === 'amount' && g) { const a = F.parseRs(v.amount); set('rate', a ? F.plain(Math.round((a + c) * 1000 / g), 2) : ''); }
      const el = root.querySelector('#lastrate');
      if (el) { const l = v.cropId && st().list('money').filter(m => m.dir === 'in' && m.cropId === v.cropId && m.rate).sort((a, b) => a.date < b.date ? 1 : -1)[0]; el.textContent = l ? `Last sold at ${F.fmtRs(l.rate)} a kg on ${F.fmtDate(l.date)}.` : ''; }
    },
    save: async (v, r) => {
      const veg = v.category === F.IN[0], amount = F.parseRs(v.amount), grams = veg ? F.parseKg(v.kg) : null, rate = veg ? F.parseRs(v.rate) : null, charges = veg ? F.parseRs(v.charges) : null;
      if (veg && v.kg && grams == null) throw bad('kg', 'Write the weight in numbers, like 42.5.');
      if (veg && v.charges && charges == null) throw bad('charges', 'Write the charges in numbers.');
      if (!amount) throw bad(veg && !v.amount && !v.kg ? 'kg' : 'amount', 'Write the weight and rate, or the amount you get.');
      if (veg && !v.cropId) throw bad('cropId', 'Choose the crop that was sold.');
      if (v.alsoPicked && !grams) throw bad('kg', 'Write the weight to add it to picking.');
      const d = notFuture(v), list = [{ ...r, type: 'money', dir: 'in', category: v.category, cropId: v.cropId || null, grams: grams || null, rate: grams ? rate : null, charges: charges || 0, amount, party: clean(v.party), paid: v.paid, mode: v.paid ? v.mode || 'Cash' : '', date: d, note: clean(v.note) }];
      if (veg && v.alsoPicked) list.push({ type: 'entry', kind: 'harvest', cropId: v.cropId, date: d, grams });
      if (v.paid) list.push({ id: 'setting-mode', type: 'setting', value: v.mode || 'Cash' });
      await st().save(list);
      return `Sale of ${F.fmtRs(amount)} saved`;
    }
  };

  /* ---------- field work and picking ---------- */
  S.entry = {
    label: 'field work entry', title: r => r ? 'Field work' : 'New field work',
    body: (r, o) => {
      const live = F.liveCrops();
      if (!r && !live.length) return h`<div class="empty"><h3>Add a crop first</h3><p>Field work and picking are kept in a crop’s diary.</p><button type="button" class="btn" data-act="open" data-sheet="crop">Add a crop</button></div>`;
      r = r || { cropId: o.crop || (live.length === 1 ? live[0].id : ''), date: F.today(), kind: o.kind || 'water', note: o.note || '', who: o.who || '' };
      return h`${f.pick('kind', 'What was done', r.kind, Object.entries(F.WORK))}
      ${f.select('cropId', 'Crop', r.cropId, [['', 'Choose a crop'], ...cropOpts(r.cropId)])}
      <div class="when" data-when="kind=harvest">${f.num('kg', 'Weight picked', F.plain(r.grams, 3), { unit: 'kg', big: true })}</div>
      <div class="when" data-when="kind=spray">${f.text('product', 'Product', r.product, { list: names('entry', 'product') })}
        ${f.text('dose', 'Dose', r.dose, { ph: 'As on the label' })}
        ${f.num('waitDays', 'Days to wait before picking', r.waitDays ?? '', { whole: true, unit: 'days', hint: 'Printed on the label as waiting period or PHI. The app then warns you until it is safe to pick.' })}</div>
      <div class="when" data-when="kind=fertilise">${f.text('fert', 'Fertiliser and quantity', r.kind === 'fertilise' ? r.product : '', { ph: 'Name and kg used' })}</div>
      ${f.text('who', 'Done by', r.who, { list: names('entry', 'who') })}
      ${f.date('date', 'Date', r.date)}${f.area('note', 'Note', r.note)}<div id="warnbox" role="alert"></div>`;
    },
    save: async (v, r, o) => {
      if (!v.cropId) throw bad('cropId', 'Choose the crop.');
      const k = v.kind, grams = k === 'harvest' ? F.parseKg(v.kg) : null, d = notFuture(v);
      if (k === 'harvest' && !grams) throw bad('kg', 'Write the weight picked, like 42.5.');
      if (k === 'spray' && !clean(v.product)) throw bad('product', 'Write the name of the product.');
      if (k === 'spray' && v.waitDays && !/^\d{1,3}$/.test(v.waitDays.trim())) throw bad('waitDays', 'Write the days as a whole number.');
      if (k === 'harvest' && !o.sure) {
        const w = F.sprayBlocks(v.cropId, st().list('entry'), d);
        if (w) { const e = bad('kg', `${w.product} was sprayed on ${F.fmtDate(w.sprayed)}. By the waiting days you entered, it is safe to pick from ${F.fmtDay(w.date)}.`); e.confirm = 'Save anyway'; throw e; }
      }
      const spray = k === 'spray';
      await st().save({ ...r, type: 'entry', kind: k, cropId: v.cropId, date: d, grams, product: spray ? clean(v.product) : k === 'fertilise' ? clean(v.fert) : '', dose: spray ? clean(v.dose) : '', waitDays: spray && v.waitDays ? +v.waitDays : null, who: clean(v.who), note: clean(v.note) });
      return `${F.WORK[k]} saved`;
    }
  };

  /* ---------- crop ---------- */
  S.crop = {
    label: 'crop', title: r => r ? 'Edit crop' : 'New crop',
    body: r => {
      const known = !r || F.CROPS[r.name], plots = st().list('plot').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const c = r || { startDate: F.today(), startWith: 'Seedlings' };
      return h`${f.pick('preset', 'Crop', r ? (known ? r.name : 'other') : '', [...Object.keys(F.CROPS).map(n => [n, n]), ['other', 'Another crop']])}
      <div class="when" data-when="preset=other">${f.text('name', 'Name of the crop', known ? '' : r.name)}</div>
      ${f.text('variety', 'Variety', c.variety)}
      ${f.select('plotId', 'Bed', c.plotId, [['', 'No bed'], ...plots.map(p => [p.id, p.name]), ['new', 'Add a new bed']])}
      <div class="when pair2" data-when="plotId=new">${f.text('newPlot', 'Name of the new bed', '')}${f.num('newCents', 'Size', '', { unit: 'cents' })}</div>
      ${f.pick('startWith', 'Started with', c.startWith, ['Seed', 'Seedlings', 'Bulbs'].map(x => [x, x]))}
      ${f.date('startDate', 'Sown or planted on', c.startDate)}
      ${f.date('firstHarvest', 'First picking expected', c.firstHarvest || '', { required: false, hint: 'Filled in from usual crop days. Change it to suit your variety.' })}
      ${r ? '' : h`<div id="plan"></div>`}${f.area('note', 'Note', c.note)}${del(r)}`;
    },
    live: (v, set, changed, root, r) => {
      const c = F.CROPS[v.preset];
      if (c && F.isDate(v.startDate) && ['preset', 'startDate'].includes(changed) && root.dataset.harvest !== 'typed') set('firstHarvest', F.addDays(v.startDate, c.first));
      if (c && changed === 'preset' && !r) set('startWith', c.start);
      if (changed === 'firstHarvest') root.dataset.harvest = 'typed';
      const box = root.querySelector('#plan');
      if (box && ['preset', 'startDate', ''].includes(changed)) {
        const l = c && F.isDate(v.startDate) ? F.planFor(v.preset, v.startDate).filter(t => t.due >= F.today()) : [];
        box.innerHTML = l.length ? h`<fieldset class="f"><legend>Add these tasks</legend>${l.map((t, i) => f.check('plan' + i, t.title, true, `Day ${t.day}, ${F.fmtDay(t.due)}`))}</fieldset>` : '';
      }
    },
    save: async (v, r) => {
      const name = v.preset === 'other' ? clean(v.name) : v.preset;
      if (!v.preset) throw bad('preset-0', 'Choose the crop.');
      if (!name) throw bad('name', 'Write the name of the crop.');
      if (!F.isDate(v.startDate)) throw bad('startDate', 'Choose the day it was sown or planted.');
      if (v.firstHarvest && v.firstHarvest < v.startDate) throw bad('firstHarvest', 'The first picking cannot be before planting.');
      const list = []; let plotId = v.plotId || null;
      if (plotId === 'new') {
        if (!clean(v.newPlot)) throw bad('newPlot', 'Write a name for the new bed.');
        plotId = 'plot-' + Date.now().toString(36);
        list.push({ id: plotId, type: 'plot', name: clean(v.newPlot), cents: F.parseRs(v.newCents) ? F.parseRs(v.newCents) / 100 : null });
      }
      const id = (r && r.id) || 'crop-' + Date.now().toString(36);
      list.push({ ...r, id, type: 'crop', name, variety: clean(v.variety), plotId, startWith: v.startWith || '', startDate: v.startDate, firstHarvest: v.firstHarvest || null, note: clean(v.note) });
      if (!r) F.planFor(name, v.startDate).filter(t => t.due >= F.today()).forEach((t, i) => { if (v['plan' + i]) list.push({ type: 'task', title: t.title, due: t.due, cropId: id, kind: t.kind, repeat: '' }); });
      await st().save(list);
      return `${name} saved`;
    }
  };

  /* ---------- bed ---------- */
  S.plot = {
    label: 'bed', title: r => r ? 'Edit bed' : 'New bed',
    body: r => h`${f.text('name', 'Name', r && r.name, { ph: 'Bed 1' })}${f.num('cents', 'Size', r && r.cents, { unit: 'cents', hint: '100 cents is 1 acre.' })}${f.area('note', 'Note', r && r.note)}${del(r)}`,
    save: async (v, r) => {
      if (!clean(v.name)) throw bad('name', 'Write a name for the bed.');
      const c = v.cents ? F.parseRs(v.cents) : null;
      if (v.cents && c == null) throw bad('cents', 'Write the size in numbers.');
      await st().save({ ...r, type: 'plot', name: clean(v.name), cents: c ? c / 100 : null, note: clean(v.note) });
      return `${clean(v.name)} saved`;
    }
  };

  /* ---------- task ---------- */
  S.task = {
    label: 'task', title: r => r ? 'Task' : 'New task',
    body: (r, o) => {
      const t = r || { due: F.today(), cropId: o.crop || '', repeat: '', kind: '' };
      return h`${f.text('title', 'What needs doing', t.title, { max: 120 })}
      ${f.date('due', 'Day', t.due)}
      ${f.select('repeat', 'Repeat', t.repeat || '', Object.entries(F.REPEATS))}
      ${f.select('cropId', 'Crop', t.cropId, cropOpts(t.cropId, 'Whole farm'))}
      ${f.select('kind', 'Kind of field work', t.kind || '', [['', 'Not field work'], ...Object.entries(F.WORK)], { hint: 'When you tick it off, you can add it to the crop’s diary.' })}
      ${f.text('who', 'Who does it', t.who, { list: names('task', 'who') })}
      ${f.time('time', 'Time', t.time, { hint: F.platform.native ? 'Your iPhone alerts you at this time.' : 'Shown on the list. This version cannot sound an alert.' })}
      ${f.check('important', 'Important', t.important, 'Goes to the top of the day')}${f.area('note', 'Note', t.note)}${del(r)}`;
    },
    save: async (v, r) => {
      if (!clean(v.title)) throw bad('title', 'Write what needs doing.');
      if (!F.isDate(v.due)) throw bad('due', 'Choose the day.');
      await st().save({ ...r, type: 'task', title: clean(v.title), due: v.due, anchorDay: r && r.due === v.due && r.anchorDay ? r.anchorDay : +v.due.slice(8), time: v.time || '', repeat: v.repeat || '', cropId: v.cropId || null, kind: v.kind || '', who: clean(v.who), important: v.important, note: clean(v.note) });
      return 'Task saved';
    }
  };

  /* ---------- finish a crop ---------- */
  S.finish = {
    title: r => `Finish ${r.name}`, button: 'Finish',
    body: r => { const n = st().list('task').filter(t => t.cropId === r.id && !t.doneOn).length; return h`<p>The bed becomes free, and the crop moves to Finished with its diary and profit.${n ? ` Its ${n} open ${n === 1 ? 'task is' : 'tasks are'} removed.` : ''}</p>${f.date('date', 'Last day', F.today())}`; },
    save: async (v, r) => {
      const d = notFuture(v);
      if (d < r.startDate) throw bad('date', 'The last day cannot be before planting.');
      const gone = st().list('task').filter(t => t.cropId === r.id && !t.doneOn).map(t => ({ id: t.id, type: 'task', deleted: true }));
      await st().save([{ ...r, finishedOn: d }, ...gone]);
      return `${r.name} is finished`;
    }
  };

  /* ---------- the farm's place, for the weather ---------- */
  S.place = {
    title: () => 'The farm’s place',
    body: () => {
      const p = st().setting('place');
      return h`<p>The forecast is for this place, wherever the phone is.</p>
      <div class="f"><label for="q">Find a village, town or PIN code</label><div class="ask"><input id="q" name="q" type="text" enterkeyhint="search" autocomplete="off" maxlength="80"><button type="button" class="btn small" data-act="findplace">Find</button></div><div id="found" role="status"></div></div>
      ${F.platform.native || !navigator.geolocation ? '' : h`<div class="f"><button type="button" class="btn ghost full" data-act="hereplace">${icon('pin')} Use where this phone is now</button><p class="hint" id="here">Only when you are at the farm.</p></div>`}
      ${f.text('coords', 'Or its latitude and longitude', p ? `${p.lat}, ${p.lon}` : '', { ph: '10.12, 78.12', hint: 'In Google Maps, press and hold on the farm to see them.' })}
      ${f.text('placename', 'Name to show', p && p.name, { ph: 'My farm', max: 40 })}
      <p class="hint">Kept on this phone, to about 1 km. It is sent only to MET Norway, to get the forecast. The words you search for go to OpenStreetMap. Your records are never sent.</p>
      ${p ? h`<button type="button" class="btn danger full" data-act="dropplace">Remove the place and stop the weather</button>` : ''}`;
    },
    save: async v => {
      if (!clean(v.coords)) throw bad(clean(v.q) ? 'q' : 'coords', clean(v.q) ? 'Tap Find, then choose the place from the list.' : 'Find the place, or write its latitude and longitude.');
      const c = F.wx.readCoords(v.coords);
      if (!c) throw bad('coords', 'Write two numbers, like 10.12, 78.12.');
      if (!F.wx.inIndia(c.lat, c.lon)) throw bad('coords', 'This place is not in India. The app shows India time only, so choose the farm’s own place.');
      const lat = F.wx.coord(c.lat), lon = F.wx.coord(c.lon), name = clean(v.placename) || 'My farm', was = st().setting('place');
      await st().setSetting('place', { lat, lon, name });
      if (!was || was.lat !== lat || was.lon !== lon) F.wx.forget();
      F.getWeather(true);
      return `Weather is set for ${name}`;
    }
  };

  /* ---------- delete, restore ---------- */
  S.confirm = {
    title: () => 'Delete', plain: true,
    body: r => {
      const what = r.type === 'crop' ? h`<p>This removes ${r.name}, its diary and its open tasks. Its sales and expenses stay in your accounts as whole-farm entries. To keep the diary, finish the crop instead.</p>` : h`<p>Delete ${r.type === 'money' ? `${F.fmtRs(r.amount)}, ${r.category}` : r.type === 'entry' ? F.WORK[r.kind].toLowerCase() : r.title || r.name}?</p>`;
      return h`${what}<button type="button" class="btn danger full" data-act="delete" data-id="${r.id}">Delete</button><button type="button" class="btn ghost full" data-act="close">Keep it</button>`;
    }
  };
  S.restore = {
    title: () => 'Backup file', plain: true,
    body: (r, o) => {
      const b = o.backup, n = t => b.records.filter(x => x.type === t && !x.deleted).length, here = st().everything().filter(x => !x.deleted && x.type !== 'setting').length;
      const row = (k, v) => h`<div><dt>${k}</dt><dd>${v}</dd></div>`;
      return h`<dl class="facts">${row('Saved on', F.isDate(String(b.savedAt).slice(0, 10)) ? F.fmtDate(String(b.savedAt).slice(0, 10)) : 'Not known')}${row('Crops', n('crop'))}${row('Money entries', n('money'))}${row('Field work', n('entry'))}${row('Tasks', n('task'))}</dl>
      ${here && !st().memory ? h`<button type="button" class="btn full" data-act="merge">Join with this phone</button><p class="quiet">Keeps everything on both. Where the same entry was changed twice, the newer change stays.</p><button type="button" class="btn danger full" data-act="replace">Replace this phone’s ${here} records</button><p class="quiet">Removes what is on this phone now. This cannot be undone.</p>` : h`<button type="button" class="btn full" data-act="replace">Bring everything in</button>`}`;
    }
  };
  for (const k of ['expense', 'sale', 'entry']) { const b = S[k].body; S[k].body = (r, o) => h`${b(r, o)}${del(r)}`; wrapSave(S[k]); }
})(globalThis.Farm = globalThis.Farm || {});
