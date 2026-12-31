const { test } = require('node:test'); const eq = require('node:assert/strict'); const fs = require('fs'), path = require('path');
const { start, wait } = require('./helper.js'); const met = require('./met.js');
require('../www/js/core.js'); require('../www/js/weather.js');
const F = globalThis.Farm, W = F.wx, H = W.HOUR, place = { lat: 10.12, lon: 78.12, name: 'My farm' };
const T = Date.parse('2026-12-31T03:10:00Z'); /* 08:40 at the farm, 07:10 in Dubai */
const kept = (o, s = '2026-12-31T03:00:00Z') => ({ ...W.parse(met(s, o)), lat: place.lat, lon: place.lon, got: T, next: 0 });
const freshIdb = () => { const { IDBFactory, IDBKeyRange } = require('fake-indexeddb'); return { indexedDB: new IDBFactory(), IDBKeyRange }; };

test('days and hours are the farm’s, not the phone’s', () => {
  eq.equal(W.day(Date.parse('2026-12-31T18:29:00Z')), '2026-12-31'); eq.equal(W.day(Date.parse('2026-12-31T18:31:00Z')), '2027-01-01'); eq.equal(W.clock(T), '08:40');
  eq.equal(W.dayName('2027-01-01', Date.parse('2026-12-31T19:00:00Z')), 'Today');
});
test('coordinates as people copy them', () => {
  for (const s of ['9.93, 78.12', '78.12 9.93', '9.93 N 78.12 E', '78.12E, 9.93N', '9°55\'48"N 78°7\'12"E', '9.93° N, 78.12° E']) { const c = W.readCoords(s); eq.equal(W.coord(c.lat), 9.93, s); eq.equal(W.coord(c.lon), 78.12, s); }
  for (const s of ['', '12', 'Madurai', 'Madurai 625001 2', '1 2 3', '95, 200']) eq.equal(W.readCoords(s), null, s);
  eq.equal(W.inIndia(25.2, 55.3), false); eq.equal(W.inIndia(10, 78), true);
});
test('MET Norway’s answer: hours, then 6 hours, nothing counted twice', () => {
  const d = kept({ at: (t, h) => ({ rain: h }) }); const h1 = d.steps.filter(s => s.h === 1);
  for (let i = 1; i < d.steps.length; i++) eq.equal(d.steps[i].t, d.steps[i - 1].t + d.steps[i - 1].h * H);
  eq.equal(h1.length, 63); eq.equal(d.steps[0].wind, 9); eq.ok(Math.abs(W.rainIn(d, T, T + 24 * H) - 24) < 1e-9); eq.ok(Math.abs(W.rainIn(d, T + 90 * H, T + 100 * H) - 10) < 1e-9);
  const days = W.days(d, T, place.lat); eq.equal(days[0].iso, '2026-12-31'); eq.equal(days[0].full, false); eq.equal(days[0].loss, null);
  for (const x of days.slice(1, 8)) { eq.equal(x.full, true, x.iso); eq.ok(Math.abs(x.rain - 24) < 1e-9, x.iso); eq.ok(x.loss > 1 && x.loss < 9); }
  for (const bad of [null, {}, { properties: {} }, { properties: { meta: {}, timeseries: [] } }, met('2026-12-31T03:00:00Z', { hours: 2, days: 0 })]) eq.throws(() => W.parse(bad), /could not be read/);
});
test('water loss agrees with FAO’s worked example', () => {
  /* FAO paper 56, example 18: Brussels, 6 July, 3.9 mm a day */
  eq.equal(W.waterLoss({ iso: '2027-07-06', lat: 50.8, hi: 21.5, lo: 12.3, ea: 1.409, u10: 10, alt: 100, Rs: 22.07 }).toFixed(1), '3.9');
  const s = W.sun('2026-12-31', 9.93, 78.12); eq.match(W.clock(s.rise), /^06:3/); eq.match(W.clock(s.set), /^18:0/);
});
test('a good time to spray', () => {
  const s = W.spray(kept(), T, place); eq.equal(s.state, 'yes'); eq.match(s.title, /^Good time to spray: now to 16:30$/); eq.match(s.text, /Wind 9 km\/h from NE\. No rain is forecast for 6 hours after\. Then tomorrow 08:30 to 16:30/);
});
test('no spraying before rain, in strong wind, in still air or in hot dry air', () => {
  const rainAt = Date.parse('2026-12-31T11:00:00Z'); /* rain at 16:30: the last good hour ends 6 hours before it */
  eq.match(W.spray(kept({ at: t => ({ rain: t === rainAt ? 3 : 0 }) }), T, place).title, /now to 10:30$/);
  const no = (o, why) => { const s = W.spray(kept({ at: () => o }), T, place); eq.equal(s.state, 'no'); eq.match(s.title, /^No good time to spray in the next 2 days$/); eq.match(s.text, why); };
  no({ rain: 1, sym: 'rain' }, /^Rain would wash it off/); no({ wind: 6 }, /^The wind is too strong\. Calmest: today 08:30, about 22 km\/h\./); no({ wind: 0.4 }, /^The air is too still/); no({ temp: 36, rh: 30 }, /^The air is too hot and dry/);
  const b = W.spray(kept({ at: () => ({ wind: 5 }) }), T, place); eq.equal(b.state, 'maybe'); eq.match(b.title, /^Breezy/); eq.match(b.text, /18 km\/h/);
  for (const s of W.spray(kept(), T, place).steps) { const h = +W.clock(s.t).slice(0, 2); if (h < 7 || h >= 17) eq.equal(s.ok, 'dark'); }
});
test('watering follows the rain and what crops lose', () => {
  const w = r => W.water(kept({ at: t => ({ rain: t === Date.parse('2026-12-31T12:00:00Z') ? r : 0 }) }), T, place);
  eq.equal(w(0).state, 'water'); eq.match(w(0).text, /^No rain/); eq.equal(w(0.3).state, 'water'); eq.match(w(0.3).text, /^Only 0\.3 mm/); eq.equal(w(2).state, 'less'); eq.equal(w(12).state, 'skip'); eq.match(w(12).text, /^12 mm of rain/);
});
test('heavy rain, thunder, heat and damp are pointed out', () => {
  const n = at => W.notes(kept({ at }), T, place).map(x => x.title).join('|');
  eq.equal(n(() => ({})), ''); eq.match(n(() => ({ rain: 3 })), /Heavy rain is forecast/); eq.match(n(() => ({ rain: 1 })), /A lot of rain/);
  eq.match(n(() => ({ sym: 'rainandthunder' })), /Thunder is possible/); eq.match(n(() => ({ temp: 36 })), /Hot today, up to 36°/); eq.match(n(() => ({ rh: 94, temp: 24 })), /Damp air for about 2\d hours/);
});

/* ---------- the screens, with a pretend internet ---------- */
const net = (o = {}) => { const calls = []; return { calls, o, setup: w => {
  w.AbortController = AbortController; w.fetch = async u => { calls.push(String(u)); if (o.down) throw new w.TypeError('Load failed'); if (o.status) return { ok: false, status: o.status }; const j = /nominatim/.test(u) ? o.places || [] : met(o.start || '2026-12-31T03:00:00Z', o); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(j)), headers: { get: k => k === 'expires' ? o.expires || null : null } }; };
} }; };
const app = async (n, o = {}) => { const a = await start({ idb: o.idb || freshIdb(), now: '2026-12-31T03:10:00Z', setup: n.setup, ...o }); if (a.$('[data-act=start]')) await a.tap('[data-act=start]'); await wait(20); return a; };
const setPlace = async a => { await a.open('place'); a.fill({ coords: '10.1234, 78.1234', placename: 'My farm' }); await a.save(); await wait(40); };

test('nothing is asked of the internet until a place is set; then only a rounded place is sent', async () => {
  const n = net(), a = await app(n); eq.equal(n.calls.length, 0); eq.match(a.text(), /Set the farm’s place/);
  await setPlace(a); eq.deepEqual(n.calls, ['https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=10.12&lon=78.12']);
  eq.match(a.text(), /28°.*Mostly clear.*No rain in 24 hours.*Wind 9 km\/h from NE.*Good time to spray: now to 16:30.*No useful rain, so water as needed/);
  await a.tap('.wxnow'); const t = a.text(); eq.match(t, /Forecast for 08:30, farm time/); eq.match(t, /Next 7 days/); eq.match(t, /Storm, cyclone and flood warnings are not in this app/); eq.match(t, /MET Norway/); eq.doesNotMatch(a.$('#screen').innerHTML, /undefined|NaN|&quot;/);
  eq.equal(a.d.querySelectorAll('.hours li').length, 48); eq.equal(a.d.querySelectorAll('.days li').length, 7);
  await a.tap('[data-act=wxagain]'); eq.equal(n.calls.length, 1, 'not asked again within 3 hours'); eq.match(a.$('#toast').textContent, /already have the newest/);
  await a.tap('[data-act=back]'); eq.match(a.text(), /To do/); eq.deepEqual(a.errors, []);
  eq.ok(!a.F.makeBackup(a.F.store.everything().filter(x => x.type !== 'setting')).includes('10.12'), 'the place is not in the backup file');
});
test('the app works out when a new forecast is due', async () => {
  const n = net({ expires: 'Thu, 31 Dec 2026 07:30:00 GMT' }), a = await app(n); await setPlace(a);
  a.at('2026-12-31T06:30:00Z'); await a.F.getWeather(); eq.equal(n.calls.length, 1, 'waits for the Expires time');
  a.at('2026-12-31T07:40:00Z'); n.o.start = '2026-12-31T07:00:00Z'; await a.F.getWeather(); eq.equal(n.calls.length, 2);
  const d = a.F.wx.data(); eq.equal(a.F.wx.clock(d.steps[0].t), '08:30', 'the morning’s hours are kept'); eq.equal(d.steps.filter(s => s.t === d.steps[5].t).length, 1); eq.deepEqual(a.errors, []);
});
test('without internet: the last forecast stays, then is called old, then gives no advice, then goes', async () => {
  const n = net(), a = await app(n); await setPlace(a); n.o.down = true;
  const at = async t => { a.at(t); await a.F.getWeather(true); await a.tap('[data-tab=today]'); return a.text(); };
  let t = await at('2026-12-31T08:00:00Z'); eq.match(t, /Good time to spray/); eq.doesNotMatch(t, /old/i);
  t = await at('2026-12-31T17:00:00Z'); eq.match(t, /getting old\. It was made today at 08:00/); eq.match(t, /spray/);
  t = await at('2027-01-01T06:00:00Z'); eq.match(t, /Old forecast, made yesterday at 08:00\. The weather service could not be reached/); eq.doesNotMatch(t, /Good time to spray|water as needed/);
  await a.tap('[data-act=weather]'); eq.doesNotMatch(a.text(), /Good time to spray|water as needed|For your work/); eq.equal(a.d.querySelectorAll('.sp').length, 0);
  t = await at('2027-01-04T06:00:00Z'); eq.match(t, /too old to show/); eq.doesNotMatch(t, /°/); await a.tap('[data-act=weather]'); eq.match(a.text(), /too old to show/);
  n.o.down = false; n.o.start = '2027-01-04T06:00:00Z'; a.at('2027-01-04T06:20:00Z'); await a.tap('[data-act=wxagain]'); await wait(30); eq.match(a.text(), /Good time to spray/); eq.deepEqual(a.errors, []);
});
test('first use with no internet, and a service that refuses', async () => {
  const n = net({ down: true }), a = await app(n); await setPlace(a); eq.match(a.text(), /There is no forecast on this phone yet\. The weather service could not be reached/);
  n.o.down = false; n.o.status = 429; await a.tap('[data-act=wxagain]'); await wait(20); eq.match(a.text(), /not answering properly/);
  const c = n.calls.length; await a.F.getWeather(); eq.equal(n.calls.length, c, 'does not keep knocking'); eq.deepEqual(a.errors, []);
});
test('finding the place by name, wrong places, changing and removing it', async () => {
  const n = net({ places: [{ name: 'Test <b>village</b>', display_name: 'Test village, Some taluk, Some district, Tamil Nadu, 600001, India', lat: '10.4567', lon: '78.4567' }] }), a = await app(n);
  await a.open('place'); await a.save(); eq.match(a.$('.err').textContent, /Find the place/); a.fill({ coords: '25.2, 55.3' }); await a.save(); eq.match(a.$('.err').textContent, /not in India/);
  a.fill({ q: 'test village' }); await a.tap('[data-act=findplace]'); await wait(30); eq.equal(n.calls.length, 1); eq.match(n.calls[0], /countrycodes=in.*q=test\+village/); eq.match(a.$('#found').textContent, /Some taluk, Some district, Tamil Nadu.*OpenStreetMap/); eq.equal(a.$('#found b b'), null);
  await a.tap('[data-act=pickplace]'); eq.equal(a.$('#coords').value, '10.46, 78.46'); await a.save(); await wait(30); eq.equal(a.F.store.setting('place').lat, 10.46);
  await a.open('place'); a.fill({ coords: '11, 79' }); await a.save(); await wait(30); eq.match(n.calls.at(-1), /lat=11&lon=79/); eq.equal(a.F.wx.data().lat, 11);
  await a.open('place'); await a.tap('[data-act=dropplace]'); eq.equal(a.F.wx.data(), null); eq.equal(a.w.localStorage.getItem('farm-weather'), null); eq.match(a.text(), /Set the farm’s place/); const c = n.calls.length; await a.F.getWeather(true); eq.equal(n.calls.length, c); eq.deepEqual(a.errors, []);
});
test('the phone in Dubai is not taken for the farm', async () => {
  const n = net(); const a = await app({ ...n, setup: w => { n.setup(w); Object.defineProperty(w.navigator, 'geolocation', { value: { getCurrentPosition: ok => ok({ coords: { latitude: 25.2, longitude: 55.3 } }) } }); } });
  await a.open('place'); await a.tap('[data-act=hereplace]'); eq.match(a.$('#here').textContent, /not in India/); eq.equal(a.$('#coords').value, '');
});
test('the weather never draws over a half-filled form or an open search', async () => {
  const n = net(), a = await app(n); await setPlace(a); await a.open('expense'); a.fill({ amount: '77' }); a.w.tick(); a.at('2026-12-31T09:00:00Z'); await a.F.getWeather(); eq.equal(a.$('#amount').value, '77');
  await a.tap('[data-act=close]'); await a.tap('[data-tab=money]'); a.at('2026-12-31T15:00:00Z'); const h = a.$('#page-title'); await a.F.getWeather(); a.w.tick(); eq.equal(a.$('#page-title'), h);
});

/* ---------- the update on a phone that already has records ---------- */
const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'old/phone-0.1.1.json'), 'utf8')), oldBackup = fs.readFileSync(path.join(__dirname, 'old/backup-0.1.1.json'), 'utf8');
const phone011 = async () => { const idb = freshIdb(); await new Promise((ok, no) => { const q = idb.indexedDB.open('farm-manager', old.dbVersion); q.onupgradeneeded = () => q.result.createObjectStore('records', { keyPath: 'id' }); q.onerror = no; q.onsuccess = () => { const tx = q.result.transaction('records', 'readwrite'); for (const r of old.records) tx.objectStore('records').put(r); tx.oncomplete = () => { q.result.close(); ok(); }; }; }); return idb; };
const strip = l => Object.fromEntries(l.map(r => [r.id, JSON.stringify(r)]));
test('records made in 0.1.1 are all there after the update, unchanged', async () => {
  eq.equal(old.madeBy, '0.1.1'); eq.ok(old.records.length >= 15); for (const k of ['plot', 'crop', 'entry', 'money', 'task', 'setting']) eq.ok(old.records.some(r => r.type === k), k); eq.ok(old.records.some(r => r.deleted));
  const n = net(), idb = await phone011(), a = await app(n, { idb }); eq.deepEqual(strip(a.F.store.everything()), strip(old.records));
  eq.match(a.text(), /Tomato.*Brinjal/); eq.match(a.text(), /Do not pick before/); eq.equal(n.calls.length, 0); eq.match(a.text(), /Set the farm’s place/);
  await setPlace(a); await a.open('expense'); a.fill({ amount: '12', category: 'Other' }); await a.save(); a.F.wx.forget();
  const b = await app(n, { idb }), now = strip(b.F.store.everything()); for (const r of old.records) if (r.type !== 'setting') eq.equal(now[r.id], JSON.stringify(r)); eq.equal(b.F.store.setting('place').lat, 10.12); eq.equal(b.F.store.list('money').length, old.records.filter(r => r.type === 'money' && !r.deleted).length + 1); eq.deepEqual([...a.errors, ...b.errors], []);
});
test('a 0.1.1 backup file still opens, and opening it keeps the farm’s place', async () => {
  const n = net(), a = await app(n); await setPlace(a); await a.tap('[data-tab=today]'); await a.tap('[data-act=settings]');
  const el = a.$('#restore'); Object.defineProperty(el, 'files', { value: [{ text: async () => oldBackup }], configurable: true }); el.dispatchEvent(new a.w.Event('change', { bubbles: true })); await wait(30);
  await a.tap('[data-act=replace]'); await wait(30); const want = JSON.parse(oldBackup).records; eq.deepEqual(strip(a.F.store.everything().filter(r => r.type !== 'setting')), strip(want)); eq.equal(a.F.store.setting('place').lat, 10.12); eq.match(a.text(), /Tomato/); eq.deepEqual(a.errors, []);
});
test('the settings button is a closed gear, not loose rays', () => {
  const g = fs.readFileSync(path.join(__dirname, '../www/js/ui.js'), 'utf8').match(/gear: '(.*?)'/)[1]; eq.equal((g.match(/M/g) || []).length, 1); eq.match(g, /z"/); eq.equal((g.match(/L/g) || []).length, 31);
});
test('the app may talk to two services only, and both are named in the app', () => {
  const p = f => fs.readFileSync(path.join(__dirname, '../www', f), 'utf8'), csp = p('index.html').match(/connect-src ([^;]+);/)[1]; eq.equal(csp, "'self' https://api.met.no https://nominatim.openstreetmap.org");
});
