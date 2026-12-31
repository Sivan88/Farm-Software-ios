/* The offline copy (sw.js) with a pretend cache: installs every file, then answers without internet. */
const { test } = require('node:test'); const eq = require('node:assert/strict'); const fs = require('fs'), path = require('path');
test('the app opens without internet after the first start', async () => {
  const on = {}, caches_ = new Map([['farm-old', new Map()], ['other', new Map()]]); let net = true, seen = 0;
  const abs = r => new URL(typeof r === 'string' ? r : r.url, 'https://x.test/app/').href.split('?')[0];
  const get = async r => { if (!net) throw new Error('no internet'); seen++; const u = abs(r).replace('https://x.test/app/', ''); eq.ok(u === '' || fs.existsSync(path.join(__dirname, '../www', u)), u); return { body: u }; };
  const caches = { open: async n => { if (!caches_.has(n)) caches_.set(n, new Map()); const m = caches_.get(n); return { addAll: async l => { for (const r of l) m.set(abs(r), await get(r)); }, match: async r => m.get(abs(r)) }; }, keys: async () => [...caches_.keys()], delete: async n => caches_.delete(n) };
  const self = { addEventListener: (n, f) => { on[n] = f; }, clients: { claim: async () => {} }, skipWaiting() { self.skipped = true; } };
  class Req { constructor(u, o) { this.url = abs(u); Object.assign(this, o); } }
  new Function('self', 'caches', 'Request', 'fetch', 'location', fs.readFileSync(path.join(__dirname, '../www/sw.js'), 'utf8'))(self, caches, Req, get, { origin: 'https://x.test' });
  const run = async n => { let p; on[n]({ waitUntil: x => { p = x; } }); await p; };
  await run('install'); await run('activate'); eq.deepEqual([...caches_.keys()], ['other', 'farm-' + require('../package.json').version]);
  net = false; let a; const ask = async r => { a = undefined; on.fetch({ request: { method: 'GET', mode: '', ...r }, respondWith: x => { a = x; } }); return a && await a; };
  eq.equal((await ask({ url: 'https://x.test/app/?from=home', mode: 'navigate' })).body, 'index.html');
  eq.equal((await ask({ url: 'https://x.test/app/js/app.js' })).body, 'js/app.js'); eq.equal(await ask({ url: 'https://else.test/x' }), undefined);
  on.message({ data: 'go' }); eq.equal(self.skipped, true); eq.ok(seen > 10);
});
