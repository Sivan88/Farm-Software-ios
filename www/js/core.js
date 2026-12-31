/* Rules of the farm: dates, rupees, crop days, repeats, totals, backups.
   No screen code here, so every rule can be tested on its own (see test/). */
(function (F) {
  'use strict';

  /* ---------- dates: always 'YYYY-MM-DD' in the phone's own day ---------- */
  const pad = n => String(n).padStart(2, '0');
  const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  F.now = () => new Date();
  F.today = () => isoOf(F.now());
  const utc = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  F.isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !isNaN(utc(s)) && new Date(utc(s)).toISOString().slice(0, 10) === s;
  F.addDays = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
  F.daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  F.addMonths = (iso, n, day) => {
    const [y, m, d] = iso.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1 + n, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    return `${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-${pad(Math.min(day || d, last))}`;
  };
  F.monthOf = iso => iso.slice(0, 7);
  F.monthRange = ym => ({ from: ym + '-01', to: F.addDays(F.addMonths(ym + '-01', 1), -1) });
  /* Indian farm and tax year: 1 April to 31 March */
  F.farmYear = iso => {
    const y = +iso.slice(0, 4) - (iso.slice(5, 7) < '04' ? 1 : 0);
    return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `${y}-${pad((y + 1) % 100)}` };
  };
  const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ML = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  F.fmtDate = (iso, ref) => {
    const [y, m, d] = iso.split('-').map(Number);
    return `${d} ${M[m - 1]}` + (Math.abs(F.daysBetween(iso, ref || F.today())) > 180 ? ` ${y}` : '') /* the year only when it could be unclear */;
  };
  F.fmtDay = iso => `${D[new Date(utc(iso)).getUTCDay()]} ${F.fmtDate(iso)}`;
  F.fmtLong = iso => `${DL[new Date(utc(iso)).getUTCDay()]} ${+iso.slice(8)} ${ML[+iso.slice(5, 7) - 1]}`;
  F.fmtMonth = ym => `${ML[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
  F.shortMonth = ym => M[+ym.slice(5, 7) - 1];
  F.relDay = iso => {
    const n = F.daysBetween(F.today(), iso);
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    if (n < 0 && n > -31) return `${-n} days ago`;
    if (n > 0 && n < 31) return `in ${n} days`;
    return F.fmtDate(iso);
  };

  /* ---------- rupees are whole paise, weights are whole grams ---------- */
  const parseNum = (s, places) => {
    s = String(s ?? '').replace(/[₹,\s]/g, '');
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const n = Math.round(parseFloat(s) * 10 ** places);
    return Number.isSafeInteger(n) ? n : null;
  };
  F.parseRs = s => parseNum(s, 2);
  F.parseKg = s => parseNum(s, 3);
  const group = n => {
    const s = String(n);
    return s.length <= 3 ? s : s.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + s.slice(-3);
  };
  F.fmtRs = p => {
    const a = Math.abs(p), r = Math.floor(a / 100), c = a % 100;
    return (p < 0 ? '−' : '') + '₹' + group(r) + (c ? '.' + pad(c) : '');
  };
  F.fmtKg = g => {
    const k = Math.floor(g / 1000), r = g % 1000;
    return group(k) + (r ? '.' + String(r).padStart(3, '0').replace(/0+$/, '') : '') + ' kg';
  };
  F.plain = (n, places) => n == null ? '' : String(n / 10 ** places);
  F.saleGross = (g, rateP) => Math.round(g * rateP / 1000);

  /* ---------- lists ---------- */
  F.OUT = ['Labour', 'Seeds and plants', 'Fertiliser', 'Sprays', 'Water and power', 'Transport', 'Tools and repairs', 'Land and rent', 'Other'];
  F.IN = ['Vegetable sale', 'Other income'];
  F.MODES = ['Cash', 'UPI', 'Bank'];
  F.WORK = {
    water: 'Watering', fertilise: 'Fertiliser', spray: 'Spray', weed: 'Weeding', harvest: 'Picking', other: 'Other work'
  };

  /* Day counts are Tamil Nadu Agricultural University figures (sources in README).
     They only fill in the form: the farmer can change every date. */
  F.CROPS = {
    'Green chilli': { fruit: '#2f9e2f', start: 'Seedlings', first: 70, end: 150, plan: [[30, 'Top-dress chilli', 'fertilise'], [60, 'Second top-dressing for chilli', 'fertilise'], [70, 'Check chilli for first picking', 'harvest'], [90, 'Third top-dressing for chilli', 'fertilise']] },
    'Ladies finger': { fruit: '#8fc04a', start: 'Seed', first: 45, end: 100, plan: [[30, 'Weed ladies finger by hand', 'weed'], [45, 'Check ladies finger for first picking', 'harvest']] },
    'Tomato': { fruit: '#d8321f', start: 'Seedlings', first: 60, end: 0, plan: [[30, 'Put up stakes for tomato', 'other'], [60, 'Check tomato for first picking', 'harvest']] },
    'Small onion': { fruit: '#b0467a', start: 'Bulbs', first: 70, end: 90, plan: [[30, 'Top-dress small onion', 'fertilise'], [60, 'Stop watering small onion if it will be lifted in 10 days', 'water'], [70, 'Check small onion for harvest', 'harvest']] }
  };
  F.cropLook = name => (F.CROPS[name] || { fruit: '#d99a00' }).fruit;
  F.planFor = (name, startDate) => ((F.CROPS[name] || {}).plan || [])
    .map(([day, title, kind]) => ({ title, kind, due: F.addDays(startDate, day), day }));

  /* ---------- crops ---------- */
  F.cropAge = (c, on) => F.daysBetween(c.startDate, on || F.today());
  F.cropStage = (c, entries, on) => {
    on = on || F.today();
    if (c.finishedOn) return { key: 'finished', text: `Finished ${F.fmtDate(c.finishedOn)}`, grown: 1 };
    const age = F.cropAge(c, on);
    if (age < 0) return { key: 'planned', text: `Planting ${F.relDay(c.startDate)}`, grown: 0 };
    const picked = entries.some(e => e.cropId === c.id && e.kind === 'harvest');
    if (picked) return { key: 'picking', text: `Day ${age}, picking`, grown: 1 };
    if (!c.firstHarvest) return { key: 'growing', text: `Day ${age}`, grown: Math.min(1, age / 60) };
    const total = Math.max(1, F.daysBetween(c.startDate, c.firstHarvest));
    const left = F.daysBetween(on, c.firstHarvest);
    return {
      key: left <= 0 ? 'ready' : 'growing', grown: Math.min(1, age / total),
      text: left <= 0 ? `Day ${age}, check for picking` : `Day ${age}, first picking ${F.relDay(c.firstHarvest)}`
    };
  };
  /* Latest day on which any spray's waiting time is over. Picking is safe from that day. */
  F.safeFrom = (cropId, entries) => entries.reduce((m, e) => {
    if (e.cropId !== cropId || e.kind !== 'spray' || !e.waitDays) return m;
    const d = F.addDays(e.date, e.waitDays);
    return !m || d > m.date ? { date: d, product: e.product || 'the spray', sprayed: e.date } : m;
  }, null);
  F.sprayBlocks = (cropId, entries, on) => {
    /* only sprays done on or before that day can block it */
    const s = F.safeFrom(cropId, entries.filter(e => e.date <= on));
    return s && s.date > on ? s : null;
  };

  /* ---------- money ---------- */
  F.sum = (list, f) => list.reduce((t, x) => t + (f ? f(x) : x), 0);
  F.inRange = (r, x) => !r || (x.date >= r.from && x.date <= r.to);
  F.totals = (money, range) => {
    const l = money.filter(m => F.inRange(range, m));
    const income = F.sum(l.filter(m => m.dir === 'in'), m => m.amount);
    const spent = F.sum(l.filter(m => m.dir === 'out'), m => m.amount);
    return { income, spent, left: income - spent, count: l.length };
  };
  F.dues = money => {
    const l = money.filter(m => !m.paid).sort((a, b) => a.date < b.date ? -1 : 1);
    const collect = l.filter(m => m.dir === 'in'), pay = l.filter(m => m.dir === 'out');
    return { collect, pay, collectTotal: F.sum(collect, m => m.amount), payTotal: F.sum(pay, m => m.amount) };
  };
  F.byCategory = (money, range) => {
    const t = {};
    for (const m of money) if (m.dir === 'out' && F.inRange(range, m)) t[m.category] = (t[m.category] || 0) + m.amount;
    return Object.entries(t).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  };
  F.months = (money, lastYm, n) => Array.from({ length: n }, (_, i) => {
    const ym = F.monthOf(F.addMonths(lastYm + '-01', i - n + 1));
    return { ym, ...F.totals(money, F.monthRange(ym)) };
  });
  F.cropStats = (crop, entries, money, plot) => {
    const mine = money.filter(m => m.cropId === crop.id);
    const t = F.totals(mine);
    const picked = F.sum(entries.filter(e => e.cropId === crop.id && e.kind === 'harvest'), e => e.grams || 0);
    const sales = mine.filter(m => m.dir === 'in' && m.grams);
    const sold = F.sum(sales, m => m.grams);
    return {
      ...t, picked, sold,
      costPerKg: picked ? Math.round(t.spent * 1000 / picked) : null,
      pricePerKg: sold ? Math.round(F.sum(sales, m => m.amount) * 1000 / sold) : null,
      perCent: plot && plot.cents && picked ? Math.round(picked / plot.cents) : null
    };
  };
  F.sharedCosts = (money, range) => F.sum(money.filter(m => m.dir === 'out' && !m.cropId && F.inRange(range, m)), m => m.amount);

  /* ---------- tasks ---------- */
  F.REPEATS = { '': 'Does not repeat', d1: 'Every day', d2: 'Every 2 days', d3: 'Every 3 days', w1: 'Every week', w2: 'Every 2 weeks', m1: 'Every month' };
  /* Day repeats count from the day the work was really done (watering).
     Week and month repeats keep their weekday or date, and skip any that were missed. */
  F.nextDue = (task, doneOn) => {
    if (!task.repeat) return null;
    const n = +task.repeat.slice(1), u = task.repeat[0];
    if (u === 'd') return F.addDays(doneOn, n);
    let k = 1, next;
    do {
      next = u === 'w' ? F.addDays(task.due, 7 * n * k) : F.addMonths(task.due, n * k, task.anchorDay);
      k++;
    } while (next <= doneOn);
    return next;
  };
  F.taskGroups = (tasks, on) => {
    on = on || F.today();
    const open = tasks.filter(t => !t.doneOn).sort((a, b) =>
      a.due !== b.due ? (a.due < b.due ? -1 : 1) : (b.important ? 1 : 0) - (a.important ? 1 : 0) || (a.time || '99').localeCompare(b.time || '99'));
    return {
      late: open.filter(t => t.due < on), today: open.filter(t => t.due === on),
      week: open.filter(t => t.due > on && t.due <= F.addDays(on, 7)), later: open.filter(t => t.due > F.addDays(on, 7)),
      done: tasks.filter(t => t.doneOn).sort((a, b) => a.doneOn !== b.doneOn ? (a.doneOn < b.doneOn ? 1 : -1) : b.updatedAt - a.updatedAt)
    };
  };
  F.taskListText = (tasks, cropName, on) => {
    const g = F.taskGroups(tasks, on), l = [...g.late, ...g.today];
    const line = (t, i) => `${i + 1}. ${t.title}` + (t.time ? ` at ${t.time}` : '') + (cropName(t.cropId) ? ` (${cropName(t.cropId)})` : '') +
      (t.who ? ` - ${t.who}` : '') + (t.note ? `\n   ${t.note}` : '');
    return `Farm work for ${F.fmtDay(on || F.today())}\n\n` + (l.length ? l.map(line).join('\n') : 'Nothing is due today.');
  };

  /* ---------- records, backups ---------- */
  F.TYPES = ['plot', 'crop', 'entry', 'money', 'task', 'setting'];
  F.VERSION = '0.1.0';
  F.makeBackup = records => JSON.stringify({ app: 'farm-manager', format: 1, version: F.VERSION, savedAt: F.now().toISOString(), records });
  const okInt = v => Number.isSafeInteger(v) && v >= 0;
  const optDate = v => v == null || v === '' || F.isDate(v);
  F.recordProblem = r => {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[\w-]{1,64}$/.test(r.id)) return 'a record without an id';
    if (!F.TYPES.includes(r.type)) return 'an unknown kind of record';
    if (!okInt(r.updatedAt)) return 'a record without a time';
    if (r.deleted) return null;
    if (r.type === 'crop' && (!r.name || !F.isDate(r.startDate) || !optDate(r.firstHarvest) || !optDate(r.finishedOn))) return 'a crop without a name or date';
    if (r.type === 'plot' && !r.name) return 'a bed without a name';
    if (r.type === 'entry' && (!F.isDate(r.date) || !F.WORK[r.kind] || (r.grams != null && !okInt(r.grams)) || (r.waitDays != null && !okInt(r.waitDays)))) return 'field work that is not complete';
    if (r.type === 'money' && (!F.isDate(r.date) || !okInt(r.amount) || !['in', 'out'].includes(r.dir))) return 'a money entry that is not complete';
    if (r.type === 'task' && (!r.title || !F.isDate(r.due) || !optDate(r.doneOn) || !(r.repeat == null || r.repeat in F.REPEATS))) return 'a task that is not complete';
    return null;
  };
  F.readBackup = text => {
    let j;
    try { j = JSON.parse(text); } catch { throw new Error('This file is not a farm backup, or it was cut short.'); }
    if (!j || j.app !== 'farm-manager' || !Array.isArray(j.records)) throw new Error('This file is not a farm backup.');
    if (j.format !== 1) throw new Error('This backup is from a newer version of the app. Update the app first.');
    for (const r of j.records) { const p = F.recordProblem(r); if (p) throw new Error(`The backup has ${p}, so nothing was changed.`); }
    return j;
  };
  /* Joining two phones: for each record the newest change wins, and a delete counts as a change. */
  F.mergeChanges = (mine, theirs) => {
    const have = new Map(mine.map(r => [r.id, r]));
    return theirs.filter(r => !have.has(r.id) || r.updatedAt > have.get(r.id).updatedAt);
  };
  const cell = v => {
    v = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; /* stop a spreadsheet running text as a formula */
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  F.moneyCsv = (money, cropName) => '\ufeff' + [['Date', 'In or out', 'Category', 'Crop', 'Amount (Rs)', 'Kg', 'Rate per kg (Rs)', 'Charges taken off (Rs)', 'Person or shop', 'Paid by', 'Settled', 'Note'],
    ...[...money].sort((a, b) => a.date < b.date ? -1 : 1).map(m => [m.date, m.dir === 'in' ? 'In' : 'Out', m.category, cropName(m.cropId) || 'Whole farm',
      (m.amount / 100).toFixed(2), m.grams ? m.grams / 1000 : '', m.rate ? (m.rate / 100).toFixed(2) : '', m.charges ? (m.charges / 100).toFixed(2) : '', m.party, m.mode, m.paid ? 'Yes' : 'No', m.note])
  ].map(r => r.map(cell).join(',')).join('\r\n');
})(globalThis.Farm = globalThis.Farm || {});
