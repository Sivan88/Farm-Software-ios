/* Only for the iPhone test, never part of a release. It uses the app like a person would,
   says "TOUR SHOT name" when a picture is due, and measures that nothing sticks out sideways. */
(async () => {
  const F = Farm, say = t => console.log('TOUR ' + t), wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q);
  addEventListener('error', e => say('FAIL error ' + e.message)); addEventListener('unhandledrejection', e => say('FAIL promise ' + (e.reason && e.reason.message)));
  const tap = async q => { const b = $(q); if (!b) return say('FAIL nothing to tap: ' + q); b.click(); await wait(350); };
  const open = async (s, o = {}) => { const b = document.createElement('button'); b.dataset.act = 'open'; b.dataset.sheet = s; Object.assign(b.dataset, o); $('#app').append(b); b.click(); b.remove(); await wait(350); };
  const fill = o => { for (const [k, v] of Object.entries(o)) { let el = $('#form').elements[k]; if (el instanceof RadioNodeList) { el = [...el].find(x => x.value === v); el.checked = true; } else if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
  const ok = (name, yes, more = '') => say(`${yes ? 'PASS' : 'FAIL'} ${name} ${more}`);
  const shot = async name => {
    const w = innerWidth, out = [...document.querySelectorAll('#app *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg,.sr,[hidden],.hours') && (r.right > w + 1 || r.left < -1); });
    const cut = [...document.querySelectorAll('#app b,#app span,#app h1,#app h2,#app button,#app p,#app dd')].filter(e => !e.closest('svg,.sr,[hidden],.addgrid,.hours') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline');
    ok('width ' + name, !out.length && !cut.length, [...out, ...cut].slice(0, 4).map(e => `${e.tagName}.${e.className && e.className.baseVal === undefined ? e.className : ''}:${(e.textContent || '').trim().slice(0, 20)}`).join(' | '));
    const small = [...document.querySelectorAll('.f input:not([type=radio]):not([type=checkbox]),.f select,.f textarea')].filter(e => !e.closest('[hidden]') && (e.offsetHeight < 44 || e.offsetWidth < (e.closest('.unit') ? 40 : e.closest('.ask') ? 200 : e.closest('.f').offsetWidth - 2)));
    if ($('#form')) { const r = $('#form header').getBoundingClientRect(), v = visualViewport, y = r.top + scrollY; ok('boxes ' + name, !small.length, small.map(e => `${e.id} ${e.offsetWidth}x${e.offsetHeight}`).join(' | ')); ok('Save in reach ' + name, y >= v.pageTop - 1 && y + r.height < v.pageTop + v.height, `header ${Math.round(r.top)}, scrolled ${Math.round(scrollY)}, view ${Math.round(v.offsetTop)} page ${Math.round(v.pageTop)} height ${Math.round(v.height)}, window ${innerHeight}, app ${$('#app').style.cssText}`); ok('no message on top ' + name, !$('#toast').textContent); }
    say('SHOT ' + name); await wait(5200);
  };
  const scroll = y => { const s = $('.sheetbody') || $('#screen'); s.scrollTop = y; return wait(250); };
  const turn = +(localStorage.getItem('tour') || 0) + 1; localStorage.setItem('tour', turn);
  await F.booted; await wait(800);
  say(`INFO ${navigator.userAgent} ${innerWidth}x${innerHeight} native=${F.platform.native}`);
  if (F.store.isEmpty()) {
    await shot('welcome'); await tap('[data-act=start]');
    await open('crop'); fill({ preset: 'Tomato', plotId: 'new', newPlot: 'Bed 1', newCents: '25', startDate: F.addDays(F.today(), -70) }); await shot('newcrop'); await scroll(700); await shot('newcrop-end'); await tap('#save');
    ok('crop is stored', F.store.list('crop').length === 1);
    await open('sale'); fill({ kg: '42.5', rate: '24' }); ok('weight times rate', $('#amount').value === '1020', $('#amount').value); await shot('sale'); await scroll(700); await shot('sale-end'); await tap('#save'); await wait(300);
    ok('sale is stored', F.store.list('money')[0].amount === 102000); await shot('saved');
    /* the real weather service and the real place search, for a big city that is not the farm */
    await open('place'); await shot('place'); fill({ q: 'Madurai' }); await tap('[data-act=findplace]'); for (let i = 0; i < 40 && !$('#found .mrow'); i++) await wait(300);
    ok('place search answers', !!$('#found .mrow'), $('#found').textContent.slice(0, 120)); await shot('place-found'); fill({ coords: '9.93, 78.12', placename: 'Madurai' }); await tap('#save');
    for (let i = 0; i < 90 && !(F.wx.data() || F.wx.error); i++) await wait(300);
    ok('real forecast arrives', !!F.wx.data(), F.wx.error); await wait(300); await shot('live-today'); await tap('[data-act=weather]'); await shot('live-weather'); await scroll(520); await shot('live-weather-2'); await tap('[data-act=back]');
  } else {
    ok('records are still there after closing', F.store.list('crop').length === 1 && F.store.list('money').length === 1 && F.store.list('money')[0].amount === 102000);
    await shot('reopened');
    if (turn === 2) return say('END');
  }
  F.real = F.store; F.store = await F.createStore({ memory: true, records: F.sample() }); F.state.sub = null; F.state.tab = 'today'; F.draw(true); await wait(300);
  await shot('today'); await scroll(9999); await shot('today-end');
  await scroll(0); await tap('[data-act=weather]'); await shot('weather'); await scroll(560); $('.hours').scrollLeft = 1500; await shot('weather-hours'); await scroll(1150); await shot('weather-days'); await scroll(9999); await shot('weather-end'); await tap('[data-act=back]');
  if (turn > 2) { await tap('[data-tab=money]'); await shot('money'); await open('sale'); await shot('sale'); return say('END'); }
  await tap('[data-tab=crops]'); await tap('#screen [data-id=c3]'); await shot('crop'); await scroll(520); await shot('crop-diary');
  await tap('[data-tab=money]'); await shot('money'); await scroll(560); await shot('money-lists'); await scroll(1250); await shot('money-entries');
  await tap('[data-tab=tasks]'); await shot('tasks'); await tap('[data-act=done]'); await shot('undo');
  await open('add'); await shot('add'); await tap('[data-act=close]');
  await open('expense'); fill({ category: 'Labour', workers: '3', wage: '450' }); await shot('expense'); await tap('[data-act=close]');
  await open('entry', { crop: 'c3', kind: 'harvest' }); fill({ kg: '20' }); await tap('#save'); await shot('spray-stop'); await tap('[data-act=close]');
  await open('task'); await shot('task'); $('#note').focus(); await wait(1200); await shot('task-keyboard'); await tap('[data-act=close]'); await tap('[data-tab=today]'); await tap('[data-act=settings]'); await shot('settings');
  say('END');
})();
