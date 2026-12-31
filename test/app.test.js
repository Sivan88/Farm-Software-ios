const { test } = require('node:test');
const eq = require('node:assert/strict');
const { start, wait } = require('./helper.js');
const freshIdb = () => { const { IDBFactory, IDBKeyRange } = require('fake-indexeddb'); return { indexedDB: new IDBFactory(), IDBKeyRange }; };
const now = '2026-12-31T09:00:00';
const begin = async (o = {}) => { const a = await start({ idb: freshIdb(), now, ...o }); await a.tap('[data-act=start]'); return a; };
const addCrop = async (a, o = {}) => { await a.open('crop'); a.fill({ preset: 'Tomato', plotId: 'new', newPlot: 'Bed 1', newCents: '25', startDate: '2026-10-20', ...o }); await a.save(); return a.F.store.list('crop').at(-1); };

test('first start, then a crop with its bed and planned tasks', async () => {
  const a = await start({ idb: freshIdb(), now });
  eq.match(a.text(), /in one place/); eq.equal(a.$('#tabs').hidden, true);
  await a.tap('[data-act=start]'); eq.equal(a.$('#tabs').hidden, false); eq.match(a.text(), /Nothing is growing yet/);
  await a.open('crop');
  a.fill({ preset: 'Green chilli', startDate: '2026-12-30' });
  eq.equal(a.$('#firstHarvest').value, '2027-03-10'); eq.equal(a.d.querySelectorAll('#plan input').length, 4);
  a.fill({ plan1: false, plotId: 'new', newPlot: 'Bed <b>2</b>', newCents: '20' }); await a.save();
  eq.equal(a.F.store.list('task').length, 3); eq.equal(a.F.store.list('plot')[0].cents, 20);
  eq.match(a.text(), /Green chilli.*Bed <b>2<\/b>.*Day 1/); eq.equal(a.d.querySelectorAll('#screen b b').length, 0, 'typed text is never run as HTML');
  eq.deepEqual(a.errors, []);
});
test('sale: total from weight and rate, charges, unpaid, and the picking', async () => {
  const a = await begin(), c = await addCrop(a);
  await a.open('sale'); eq.equal(a.$('#cropId').value, c.id, 'the only crop is chosen already');
  a.fill({ kg: '42.5', rate: '24', charges: '20' }); eq.equal(a.$('#amount').value, '1000');
  a.fill({ party: 'Uzhavar Sandhai', paid: false, alsoPicked: true }); await a.save();
  const m = a.F.store.list('money')[0]; eq.equal(m.amount, 100000); eq.equal(m.grams, 42500); eq.equal(m.paid, false);
  eq.equal(a.F.store.list('entry')[0].grams, 42500);
  await a.tap('[data-tab=money]'); eq.match(a.text(), /Not settled yet.*Collect ₹1,000/);
  await a.tap('[data-act=settle]'); eq.equal(a.F.store.list('money')[0].paid, true); await a.say('#toast button', 'Undo'); eq.equal(a.F.store.list('money')[0].paid, false);
  await a.open('sale'); a.fill({ kg: '10', amount: '300' }); eq.equal(a.$('#rate').value, '30', 'typing the amount works out the rate');
  eq.match(a.$('#lastrate').textContent, /Last sold at ₹24/);
  eq.deepEqual(a.errors, []);
});
test('expense: labour helper, wrong input, edit and delete with undo', async () => {
  const a = await begin();
  await a.open('expense'); await a.save(); eq.match(a.$('.err').textContent, /Write the amount/);
  a.fill({ amount: 'ten' }); await a.save(); eq.match(a.$('.err').textContent, /in numbers/); eq.equal(a.F.store.list('money').length, 0);
  a.fill({ category: 'Labour' }); eq.ok(a.visible('#workers')); a.fill({ workers: '3', wage: '450' }); eq.equal(a.$('#amount').value, '1350');
  a.fill({ date: '2027-02-01' }); await a.save(); eq.match(a.$('.err').textContent, /has not come yet/);
  a.fill({ date: '2026-12-31' }); await a.save(); eq.equal(a.F.store.list('money')[0].amount, 135000);
  const id = a.F.store.list('money')[0].id;
  await a.open('expense', { id }); eq.equal(a.$('#amount').value, '1350'); a.fill({ amount: '1,400' }); await a.save();
  eq.equal(a.F.store.list('money').length, 1); eq.equal(a.F.store.get(id).amount, 140000);
  await a.open('expense', { id }); await a.tap('[data-act=ask-delete]'); await a.tap('[data-act=delete]'); eq.equal(a.F.store.list('money').length, 0);
  await a.say('#toast button', 'Undo'); eq.equal(a.F.store.get(id).amount, 140000); eq.deepEqual(a.errors, []);
});
test('spray stops picking until it is safe', async () => {
  const a = await begin(), c = await addCrop(a);
  await a.open('entry', { crop: c.id, kind: 'spray' }); a.fill({ product: 'Neem', waitDays: '3' }); await a.save();
  await a.tap('[data-tab=today]'); eq.match(a.text(), /Do not pick before Sun 3 Jan/);
  await a.open('entry', { crop: c.id, kind: 'harvest' }); a.fill({ kg: '12' }); await a.save();
  eq.match(a.$('.err').textContent, /Neem was sprayed/); eq.equal(a.F.store.list('entry').length, 1);
  await a.say('.err button', 'Save anyway'); eq.equal(a.F.store.list('entry').length, 2); eq.deepEqual(a.errors, []);
});
test('tasks: repeat, undo, add to diary', async () => {
  const a = await begin(), c = await addCrop(a);
  await a.open('task', { crop: c.id }); a.fill({ title: 'Water tomato', repeat: 'd2', kind: 'water', due: '2026-12-29' }); await a.save();
  await a.tap('[data-tab=tasks]'); eq.match(a.text(), /Late 1/);
  await a.tap('[data-act=done]'); let t = a.F.store.list('task').filter(x => x.title === 'Water tomato'); eq.equal(t.length, 2); eq.equal(t.find(x => !x.doneOn).due, '2027-01-02');
  await a.say('#toast button', 'Undo'); t = a.F.store.list('task').filter(x => x.title === 'Water tomato'); eq.equal(t.length, 1); eq.equal(t[0].doneOn ?? null, null);
  await a.tap('[data-act=done]'); await a.say('#toast button', 'Add to diary'); eq.equal(a.$('#form').elements.kind.value, 'water'); await a.save();
  eq.equal(a.F.store.list('entry')[0].kind, 'water'); eq.deepEqual(a.errors, []);
});
test('records are still there after the app is closed; a half-filled form is offered again', async () => {
  const idb = freshIdb(), a = await begin({ idb }); await addCrop(a);
  await a.open('expense'); a.fill({ amount: '250', category: 'Transport' });
  const draft = a.w.localStorage.getItem('farm-draft'); eq.ok(draft);
  const b = await start({ idb, now, local: { 'farm-draft': draft } });
  eq.match(b.text(), /Tomato/); eq.match(b.text(), /unsaved expense/);
  await b.tap('[data-act=draft]'); eq.equal(b.$('#amount').value, '250'); await b.save();
  eq.equal(b.F.store.list('money')[0].category, 'Transport'); eq.equal(b.w.localStorage.getItem('farm-draft'), null);
  const c = await start({ idb, now }); eq.equal(c.F.store.list('money').length, 1); eq.deepEqual([...a.errors, ...b.errors, ...c.errors], []);
});
test('nothing changes on screen when the phone refuses to store it', async () => {
  const a = await begin(); await a.open('expense'); a.fill({ amount: '99', category: 'Other' });
  a.F.store.save = async () => { throw Object.assign(new Error('x'), { name: 'QuotaExceededError' }); };
  await a.save(); eq.match(a.$('#toast').textContent, /not saved.*out of space/); eq.ok(a.$('#form'), 'the form stays open'); eq.equal(a.$('#amount').value, '99');
});
test('backup, new phone, and joining two phones', async () => {
  let file;
  const share = w => { w.navigator.canShare = () => true; w.navigator.share = async x => { file = x.files[0]; }; };
  const a = await begin({ setup: share }); await addCrop(a); await a.open('expense'); a.fill({ amount: '500', category: 'Sprays' }); await a.save();
  await a.tap('[data-tab=today]'); await a.tap('[data-act=settings]'); await a.tap('[data-act=backup]'); await wait(30);
  eq.equal(file.name, 'farm-backup-2026-12-31.json'); const text = await new Promise(r => { const f = new a.w.FileReader(); f.onload = () => r(f.result); f.readAsText(file); });
  eq.equal(a.F.store.unsaved(), 0);
  const b = await start({ idb: freshIdb(), now });
  const give = async (x, t) => { const el = x.$('#restore'); Object.defineProperty(el, 'files', { value: [{ text: async () => t }], configurable: true }); el.dispatchEvent(new x.w.Event('change', { bubbles: true })); await wait(30); };
  await give(b, 'rubbish'); eq.match(b.$('#toast').textContent, /not a farm backup/);
  await give(b, text); await b.tap('[data-act=replace]'); eq.equal(b.F.store.list('crop').length, 1); eq.equal(b.F.store.list('money')[0].amount, 50000);
  /* each phone adds one, the second one is joined into the first */
  await a.open('expense'); a.fill({ amount: '10', category: 'Other' }); await a.save();
  await b.open('expense'); b.fill({ amount: '20', category: 'Other' }); await b.save();
  await a.tap('[data-act=settings]').catch(() => {}); await a.tap('[data-tab=today]'); await a.tap('[data-act=settings]');
  await give(a, b.F.makeBackup(b.F.store.everything())); await a.tap('[data-act=merge]');
  eq.equal(a.F.store.list('money').map(m => m.amount).sort((x, y) => x - y).join(), '1000,2000,50000'); eq.deepEqual([...a.errors, ...b.errors], []);
});
test('finish a crop, delete a crop, late sale', async () => {
  const a = await begin(), c = await addCrop(a);
  await a.open('sale'); a.fill({ kg: '5', rate: '20' }); await a.save(); await a.open('task', { crop: c.id }); a.fill({ title: 'Tie plants' }); await a.save();
  await a.tap('[data-tab=crops]'); await a.tap('[data-act=crop]'); await a.say('#screen button', 'Finish this crop'); await a.save();
  eq.equal(a.F.store.get(c.id).finishedOn, '2026-12-31'); eq.equal(a.F.store.list('task').filter(t => !t.doneOn).length, 0);
  await a.open('sale'); eq.ok([...a.$('#cropId').options].some(o => o.value === c.id)); await a.tap('[data-act=close]');
  await a.open('crop', { id: c.id }); await a.tap('[data-act=ask-delete]'); await a.tap('[data-act=delete]');
  eq.equal(a.F.store.list('crop').length, 0); eq.equal(a.F.store.list('money')[0].cropId, null); await a.say('#toast button', 'Undo'); eq.equal(a.F.store.list('money')[0].cropId, c.id); eq.deepEqual(a.errors, []);
});
test('every screen and form of the sample farm draws, on any day', async () => {
  for (const day of ['2026-12-31', '2027-04-01', '2028-02-29']) {
    const a = await start({ demo: true, now: day + 'T10:00:00' });
    for (const t of ['today', 'crops', 'money', 'tasks']) { await a.tap(`[data-tab=${t}]`); eq.doesNotMatch(a.text(), /undefined|NaN|null|\[object/); }
    await a.tap('[data-tab=money]');
    for (const p of ['year', 'all', 'month']) { await a.tap(`[data-p=${p}]`); eq.doesNotMatch(a.text(), /undefined|NaN|null/); }
    for (const c of a.F.store.list('crop')) { await a.tap('[data-tab=crops]'); await a.tap(`#screen [data-act=crop][data-id=${c.id}]`); eq.doesNotMatch(a.text(), /undefined|NaN|null/); }
    for (const s of ['add', 'expense', 'sale', 'entry', 'crop', 'plot', 'task']) { await a.open(s); eq.doesNotMatch(a.$('#sheet').innerHTML, /undefined|NaN|\[object/, s); const ids = [...a.d.querySelectorAll('[id]')].map(e => e.id); eq.equal(new Set(ids).size, ids.length, 'ids are used once'); for (const l of a.d.querySelectorAll('label[for]')) eq.ok(a.d.getElementById(l.htmlFor), l.htmlFor); await a.tap('[data-act=close]'); }
    for (const r of a.F.store.everything()) eq.equal(a.F.recordProblem(r), null);
    eq.deepEqual(a.errors, []);
  }
});
test('search and filters on Money', async () => {
  const a = await start({ demo: true, now }); await a.tap('[data-tab=money]'); await a.tap('[data-p=all]');
  const s = a.$('#search'); s.value = 'pump'; s.dispatchEvent(new a.w.Event('input', { bubbles: true })); eq.equal(a.d.querySelectorAll('#entrylist li').length, 1); eq.equal(a.$('#search'), s, 'the keyboard stays open');
  s.value = ''; s.dispatchEvent(new a.w.Event('input', { bubbles: true })); await a.tap('[data-dir=due]'); eq.equal(a.d.querySelectorAll('#entrylist li').length, 3);
});
test('a message does not cover the next form', async () => {
  const a = await start({ demo: true, now }); await a.tap('[data-act=done]'); eq.match(a.$('#toast').textContent, /Done/); await a.open('add'); eq.equal(a.$('#toast').textContent, '');
});
test('every form box is covered by the shared box style', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '../www/app.css'), 'utf8');
  eq.match(css, /\.f input:not\(\[type=radio\]\):not\(\[type=checkbox\]\),\.f select,\.f textarea\{width:100%;min-height:50px/);
});
