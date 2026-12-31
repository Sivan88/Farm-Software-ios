/* Only for the update test (tools/update-test.sh), never part of a release. Runs in iPhone Safari, first in the
   released older version, where it makes records, then in the new one after the app's own Update button. */
(async () => {
  const F = Farm, wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q);
  const say = t => fetch('/say', { method: 'POST', body: t }), ok = (n, y, more = '') => say(`${y ? 'PASS' : 'FAIL'} ${n} ${more}`);
  addEventListener('error', e => say('FAIL error ' + e.message)); addEventListener('unhandledrejection', e => say('FAIL promise ' + (e.reason && e.reason.message)));
  const tap = async q => { const b = $(q); if (!b) return say('FAIL nothing to tap: ' + q); b.click(); await wait(350); };
  const open = async (s, o = {}) => { const b = document.createElement('button'); b.dataset.act = 'open'; b.dataset.sheet = s; Object.assign(b.dataset, o); $('#app').append(b); b.click(); b.remove(); await wait(300); };
  const fill = o => { for (const [k, v] of Object.entries(o)) { let el = $('#form').elements[k]; if (el instanceof RadioNodeList) { el = [...el].find(x => x.value === v); el.checked = true; } else if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
  const all = () => JSON.stringify(F.store.everything().filter(r => r.type !== 'setting').sort((a, b) => a.id < b.id ? -1 : 1));
  await F.booted; await wait(500);
  const start = localStorage.getItem('upd-from');
  await say(`INFO version ${F.VERSION}, records ${F.store.everything().length}, offline copy ${!!navigator.serviceWorker.controller}`);
  if (!start) {
    await tap('[data-act=start]');
    await open('crop'); fill({ preset: 'Tomato', plotId: 'new', newPlot: 'Bed 1', newCents: '25', startDate: F.addDays(F.today(), -70) }); await tap('#save'); const c = F.store.list('crop')[0].id;
    await open('sale'); fill({ kg: '42.5', rate: '24', alsoPicked: true }); await tap('#save'); await open('expense'); fill({ amount: '680.50', category: 'Sprays', paid: false }); await tap('#save');
    await open('entry', { crop: c, kind: 'spray' }); fill({ product: 'Neem oil', waitDays: '3' }); await tap('#save'); await open('task', { crop: c }); fill({ title: 'Water tomato', repeat: 'd2', kind: 'water' }); await tap('#save'); await tap('[data-act=done]');
    localStorage.setItem('upd-from', F.VERSION); localStorage.setItem('upd-records', all()); localStorage.setItem('upd-backup', F.makeBackup(F.store.everything().filter(r => r.type !== 'setting')));
    await navigator.serviceWorker.ready; await wait(1500); return say(`READY ${F.VERSION} with ${F.store.everything().length} records`);
  }
  if (F.VERSION === start) {
    for (let i = 0; i < 100 && !/new version/.test($('#toast').textContent); i++) await wait(150);
    ok('the old version offers the update', /new version is ready/.test($('#toast').textContent), $('#toast').textContent); await say('SHOT offer'); await wait(2500);
    const b = $('#toast button'); if (b) b.click(); else say('END'); return;
  }
  ok('the new version runs', F.VERSION !== start, `${start} to ${F.VERSION}`); ok('every record is still there, unchanged', all() === localStorage.getItem('upd-records'), `${JSON.parse(all()).length} records`);
  await say('SHOT after'); await wait(2500);
  await open('place'); fill({ coords: '9.93, 78.12', placename: 'Madurai' }); await tap('#save'); for (let i = 0; i < 90 && !(F.wx.data() || F.wx.error); i++) await wait(300);
  ok('real forecast arrives in Safari', !!F.wx.data(), F.wx.error); await wait(300); await say('SHOT weather'); await wait(2500);
  await tap('[data-act=settings]'); const dt = new DataTransfer(); dt.items.add(new File([localStorage.getItem('upd-backup')], 'farm-backup.json', { type: 'application/json' })); const el = $('#restore'); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); await wait(800);
  await say('SHOT backup'); await wait(2500); await tap('[data-act=replace]'); await wait(500);
  ok('the old version’s backup file opens', all() === localStorage.getItem('upd-records')); ok('the place is kept', !!F.store.setting('place')); await say('END');
})();
