/* Runs the real app in jsdom (a pretend browser with no picture) and fake-indexeddb. */
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const www = path.join(__dirname, '..', 'www');
const wait = ms => new Promise(r => setTimeout(r, ms));
exports.wait = wait;
exports.start = async ({ idb, demo, local, now, setup } = {}) => {
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message)); vc.on('error', e => errors.push(String(e && e.message || e)));
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="app"></div></body></html>', { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  if (idb) { w.indexedDB = idb.indexedDB; w.IDBKeyRange = idb.IDBKeyRange; }
  if (demo) w.FARM_DEMO = true;
  for (const k in local || {}) w.localStorage.setItem(k, local[k]);
  if (setup) setup(w);
  w.setInterval = f => { w.tick = f; return 0; }; /* a running timer would keep the tests from ending */
  for (const f of ['core', 'weather', 'store', 'platform', 'ui', 'sample', 'views', 'forms', 'app']) {
    w.eval(fs.readFileSync(path.join(www, 'js', f + '.js'), 'utf8'));
    if (f === 'core' && now) w.eval(`Farm.now = () => new Date(globalThis.testNow || '${now}')`);
  }
  await w.Farm.booted;
  const d = w.document, $ = q => d.querySelector(q);
  const api = {
    w, d, $, F: w.Farm, errors, text: q => ($(q || '#screen').textContent || '').replace(/\s+/g, ' ').trim(),
    at: t => { w.testNow = t; }, async tap(q) { const el = typeof q === 'string' ? $(q) : q; if (!el) throw new Error('Nothing to tap: ' + q); el.click(); await wait(25); },
    async say(q, words) { const el = [...d.querySelectorAll(q)].find(e => e.textContent.includes(words) && !e.closest('[hidden]')); if (!el) throw new Error(`No ${q} with "${words}"`); await api.tap(el); },
    fill(o) {
      for (const [k, v] of Object.entries(o)) {
        const form = $('#form'); let el = form.elements[k];
        if (!el) throw new Error('No field ' + k);
        if (el instanceof w.RadioNodeList) { el = [...el].find(x => x.value === v); if (!el) throw new Error(`No choice ${v} in ${k}`); el.checked = true; }
        else if (el.type === 'radio' || el.type === 'checkbox') el.checked = v; else el.value = v;
        el.dispatchEvent(new w.Event('input', { bubbles: true }));
      }
    },
    async save() { await api.tap('#save'); await wait(25); },
    open: (sheet, o = {}) => { const b = d.createElement('button'); b.dataset.act = 'open'; b.dataset.sheet = sheet; Object.assign(b.dataset, o); $('#app').append(b); b.click(); b.remove(); return wait(25); },
    visible: q => { const e = $(q); return !!e && !e.closest('[hidden]'); }
  };
  return api;
};
