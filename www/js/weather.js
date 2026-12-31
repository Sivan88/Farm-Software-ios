/* The farm's weather: reads MET Norway's forecast, keeps the last one on the phone, and works out
   advice for spraying and watering. Where each limit comes from is listed in README.
   Days and hours are the farm's (India time), wherever the phone is. */
(function (F) {
  'use strict';
  const HOUR = 36e5, IST = 5.5 * HOUR;
  const W = F.wx = { HOUR };
  const sum = l => l.reduce((a, b) => a + b, 0), avg = l => l.length ? sum(l) / l.length : null;
  const round = (n, p = 0) => Math.round(n * 10 ** p) / 10 ** p;

  /* ---------- farm time ---------- */
  W.day = ms => new Date(ms + IST).toISOString().slice(0, 10);
  W.clock = ms => new Date(ms + IST).toISOString().slice(11, 16);
  W.at = (iso, hours) => Date.parse(iso + 'T00:00:00Z') - IST + hours * HOUR;
  W.dayIn = (ms, now) => { const w = W.dayName(W.day(ms), now); return /^(To|Yes)/.test(w) ? w.toLowerCase() : w; }; /* inside a sentence */
  W.dayName = (iso, now) => { const n = F.daysBetween(W.day(now), iso); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : F.fmtDay(iso); };

  /* ---------- the farm's place ---------- */
  /* Two decimals are about 1 km. The forecast's own squares are larger, so nothing is lost,
     and the weather service never learns exactly which field it is. */
  W.coord = n => round(n, 2);
  W.inIndia = (lat, lon) => lat >= 6 && lat <= 37.5 && lon >= 68 && lon <= 97.5;
  /* takes "9.93, 78.12", "9.93 N 78.12 E" and 9°55'48"N 78°7'12"E as the map apps write them */
  W.readCoords = text => {
    const s = String(text || '').trim(), part = /(-?\d+(?:\.\d+)?)\s*(?:°|deg)?\s*(?:(\d+(?:\.\d+)?)\s*['’′]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:["”″]|'')\s*)?([NSEW])?/gi;
    const l = []; let m;
    while ((m = part.exec(s))) l.push({ v: Math.sign(+m[1] || 1) * (Math.abs(+m[1]) + (+m[2] || 0) / 60 + (+m[3] || 0) / 3600), d: (m[4] || '').toUpperCase() });
    if (l.length !== 2 || /[a-z]{2}/i.test(s.replace(/deg/gi, ''))) return null;
    let [a, b] = l;
    if ('EW'.includes(a.d || '-') || 'NS'.includes(b.d || '-') || (!a.d && !b.d && !W.inIndia(a.v, b.v) && W.inIndia(b.v, a.v))) [a, b] = [b, a];
    const lat = a.d === 'S' ? -a.v : a.v, lon = b.d === 'W' ? -b.v : b.v;
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
  };

  /* ---------- MET Norway's answer, made small ---------- */
  /* Each step covers 1 hour for about 2 days, then 6 hours. Wind becomes km/h. */
  W.parse = j => {
    const p = j && j.properties, out = []; let end = 0;
    if (!p || !p.meta || !Array.isArray(p.timeseries)) throw new Error('The forecast could not be read.');
    for (const x of p.timeseries) {
      const t = Date.parse(x.time), i = x.data && x.data.instant && x.data.instant.details, one = x.data && x.data.next_1_hours, six = x.data && x.data.next_6_hours, n = one || six;
      if (!t || !i || !n || t < end || ![i.air_temperature, i.relative_humidity, i.wind_speed].every(Number.isFinite)) continue;
      const d = n.details || {}, h = one ? 1 : 6; end = t + h * HOUR;
      if (!Number.isFinite(d.precipitation_amount)) continue;
      out.push({ t, h, temp: i.air_temperature, hi: one ? i.air_temperature : d.air_temperature_max ?? i.air_temperature, lo: one ? i.air_temperature : d.air_temperature_min ?? i.air_temperature,
        rh: i.relative_humidity, dew: i.dew_point_temperature ?? null, wind: round(i.wind_speed * 3.6, 1), dir: i.wind_from_direction ?? null, cloud: i.cloud_area_fraction ?? null, rain: d.precipitation_amount, sym: String((n.summary || {}).symbol_code || '') });
    }
    const made = Date.parse(p.meta.updated_at);
    if (out.length < 12 || !made) throw new Error('The forecast could not be read.');
    return { made, steps: out };
  };

  /* ---------- how old it is ---------- */
  /* A new forecast comes about every 6 hours. Past 12 hours it is called old, past 24 hours the app
     gives no advice from it, and past 3 days it is not shown at all. */
  W.age = (d, now) => { const h = (now - d.made) / HOUR; return h > 72 || !W.ahead(d, now).length ? 'gone' : h > 24 ? 'stale' : h > 12 ? 'old' : 'fresh'; };
  W.ahead = (d, now) => d.steps.filter(s => s.t + s.h * HOUR > now);
  W.current = (d, now) => W.ahead(d, now)[0];
  W.rainIn = (d, from, to) => sum(d.steps.map(s => { const o = Math.min(to, s.t + s.h * HOUR) - Math.max(from, s.t); return o > 0 ? s.rain * o / (s.h * HOUR) : 0; }));

  /* ---------- sky ---------- */
  W.sky = sym => {
    const s = sym.replace(/_.*/, ''), thunder = /thunder/.test(s), wet = /rain|sleet|snow/.test(s);
    const key = wet ? (/^heavy/.test(s) ? 'heavy' : /^light/.test(s) ? 'light' : 'rain') : /^(clearsky|fair|partlycloudy|cloudy|fog)$/.test(s) ? s : 'cloudy';
    const text = { heavy: 'Heavy rain', rain: 'Rain', light: 'Light rain', clearsky: 'Clear', fair: 'Mostly clear', partlycloudy: 'Partly cloudy', cloudy: 'Cloudy', fog: 'Fog' }[key];
    return { key, thunder, night: /_night$/.test(sym), text: thunder ? `${text}, thunder` : text };
  };
  W.from = deg => deg == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];

  /* ---------- sun and water loss (FAO Irrigation and Drainage Paper 56) ---------- */
  const rad = Math.PI / 180;
  const sunOf = (iso, lat) => {
    const J = F.daysBetween(iso.slice(0, 4) + '-01-01', iso) + 1, f = lat * rad;
    const dr = 1 + 0.033 * Math.cos(2 * Math.PI * J / 365), dec = 0.409 * Math.sin(2 * Math.PI * J / 365 - 1.39), ws = Math.acos(-Math.tan(f) * Math.tan(dec));
    const b = 2 * Math.PI * (J - 81) / 364;
    return { ws, sc: 0.1645 * Math.sin(2 * b) - 0.1255 * Math.cos(b) - 0.025 * Math.sin(b), Ra: 24 * 60 / Math.PI * 0.082 * dr * (ws * Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.sin(ws)) };
  };
  W.sun = (iso, lat, lon) => { const s = sunOf(iso, lat), noon = 12 - (lon - 82.5) / 15 - s.sc, half = s.ws * 12 / Math.PI; return { rise: W.at(iso, noon - half), set: W.at(iso, noon + half) }; };
  const es = t => 0.6108 * Math.exp(17.27 * t / (t + 237.3));
  /* Water that a full grass cover would lose in a day, in mm. u10 is the wind in km/h at 10 m, as in
     the forecast. Sunshine is estimated from the day's high and low, because it is not in the forecast. */
  W.waterLoss = ({ iso, lat, hi, lo, rh, u10, ea, alt = 0, Rs }) => {
    const { Ra } = sunOf(iso, lat), T = (hi + lo) / 2, u2 = u10 / 3.6 * 4.87 / Math.log(67.8 * 10 - 5.42);
    const Rso = (0.75 + 2e-5 * alt) * Ra; Rs = Math.min(Rs ?? 0.16 * Math.sqrt(Math.max(0, hi - lo)) * Ra, Rso);
    const s = (es(hi) + es(lo)) / 2; ea = ea ?? s * rh / 100;
    const Rnl = 4.903e-9 * ((hi + 273.16) ** 4 + (lo + 273.16) ** 4) / 2 * (0.34 - 0.14 * Math.sqrt(ea)) * (1.35 * Rs / Rso - 0.35), Rn = 0.77 * Rs - Rnl;
    const D = 4098 * es(T) / (T + 237.3) ** 2, g = 0.000665 * 101.3 * ((293 - 0.0065 * alt) / 293) ** 5.26;
    return Math.max(0, (0.408 * D * Rn + g * 900 / (T + 273) * u2 * (s - ea)) / (D + g * (1 + 0.34 * u2)));
  };

  /* ---------- days ---------- */
  W.days = (d, now, lat) => {
    const by = {};
    for (const s of d.steps) (by[W.day(s.t + s.h * HOUR / 2)] ||= []).push(s); /* a step belongs to the day its middle is in */
    return Object.keys(by).sort().filter(k => k >= W.day(now)).map(iso => {
      const l = by[iso], hours = sum(l.map(s => s.h)), hi = Math.max(...l.map(s => s.hi)), lo = Math.min(...l.map(s => s.lo)), rain = sum(l.map(s => s.rain));
      const light = l.filter(s => !/_night$/.test(s.sym)), use = light.length ? light : l, count = {};
      for (const s of use) count[s.sym] = (count[s.sym] || 0) + s.h;
      const wet = l.filter(s => /rain|sleet|snow/.test(s.sym)).sort((a, b) => b.rain / b.h - a.rain / a.h)[0];
      let sym = rain >= 1 && wet ? wet.sym : Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (!/thunder/.test(sym) && l.some(s => /thunder/.test(s.sym))) sym = l.find(s => /thunder/.test(s.sym)).sym;
      const top = l.reduce((a, b) => b.wind > a.wind ? b : a), full = hours >= 23;
      return { iso, from: l[0].t, full, hi, lo, rain, wind: top.wind, dir: top.dir, sky: { ...W.sky(sym), night: false },
        loss: full && lat != null ? W.waterLoss({ iso, lat, hi, lo, rh: avg(l.map(s => s.rh)), u10: avg(l.map(s => s.wind)) }) : null };
    });
  };

  /* ---------- spraying ---------- */
  /* Delta T: how much cooler a wet thermometer reads (Stull 2011). High means drops dry before they land. */
  W.deltaT = (t, rh) => t - (t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331) + 0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035);
  const RULE = W.RULE = { calm: 3, wind: 15, breezy: 20, dry: 8, rain: 0.5, after: 6 };
  W.sprayHour = (d, s, place) => {
    const sun = W.sun(W.day(s.t), place.lat, place.lon), end = s.t + HOUR;
    if (s.t < sun.rise + HOUR || end > sun.set - HOUR) return { ok: 'dark', why: 'dark' };
    if (W.rainIn(d, s.t, end + RULE.after * HOUR) >= RULE.rain) return { ok: 'no', why: 'rain' };
    if (s.wind > RULE.breezy) return { ok: 'no', why: 'wind' };
    if (W.deltaT(s.temp, s.rh) > RULE.dry) return { ok: 'no', why: 'dry' };
    if (s.wind < RULE.calm) return { ok: 'no', why: 'calm' };
    return s.wind > RULE.wind ? { ok: 'maybe', why: 'wind' } : { ok: 'yes', why: '' };
  };
  const span = l => { const a = Math.round(Math.min(...l)), b = Math.round(Math.max(...l)); return a === b ? `${a}` : `${a} to ${b}`; };
  const cap = s => s[0].toUpperCase() + s.slice(1);
  W.spray = (d, now, place) => {
    const steps = W.ahead(d, now).filter(s => s.h === 1 && s.t < now + 48 * HOUR && s.t + HOUR - now >= HOUR / 2).map(s => ({ ...s, ...W.sprayHour(d, s, place) }));
    const runs = ok => { const out = []; for (const s of steps) { const l = out.at(-1); if (s.ok !== ok) continue; if (l && l.at(-1).t + HOUR === s.t) l.push(s); else out.push([s]); } return out; };
    const when = r => { return `${r[0].t <= now ? 'now' : `${W.dayIn(r[0].t, now)} ${W.clock(r[0].t)}`} to ${W.clock(r.at(-1).t + HOUR)}`; };
    const yes = runs('yes'), maybe = runs('maybe'), light = steps.filter(s => s.ok !== 'dark'), after = `No rain is forecast for ${RULE.after} hours after.`;
    if (yes.length) return { state: 'yes', steps, title: `Good time to spray: ${when(yes[0])}`, text: `Wind ${span(yes[0].map(s => s.wind))} km/h from ${W.from(yes[0][0].dir)}. ${after}${yes[1] ? ` Then ${when(yes[1])}.` : ''}` };
    if (maybe.length) { const r = maybe.sort((a, b) => avg(a.map(s => s.wind)) - avg(b.map(s => s.wind)))[0]; return { state: 'maybe', steps, title: `Breezy for spraying. Calmest: ${when(r)}`, text: `Wind ${span(r.map(s => s.wind))} km/h, a little less near the ground. Spray only if it feels light at the bed. ${after}` }; }
    if (!light.length) return { state: 'none', steps, title: 'No hourly forecast for spraying', text: 'The forecast has no daylight hours left in detail.' };
    const n = {}; for (const s of light) n[s.why] = (n[s.why] || 0) + 1;
    const why = Object.keys(n).sort((a, b) => n[b] - n[a]), words = { rain: 'rain would wash it off', wind: 'the wind is too strong', dry: 'the air is too hot and dry', calm: 'the air is too still, so fine drops hang and drift' };
    const end = steps.at(-1).t + HOUR, calm = why[0] === 'wind' && light.filter(s => s.why === 'wind').sort((a, b) => a.wind - b.wind)[0];
    return { state: 'no', steps, title: `No good time to spray ${end - now > 46 * HOUR ? 'in the next 2 days' : `up to ${W.dayIn(end, now)} ${W.clock(end)}`}`, text: `${cap(words[why[0]])}${why[1] ? `, or ${words[why[1]]}` : ''}.${calm ? ` Calmest: ${W.dayIn(calm.t, now)} ${W.clock(calm.t)}, about ${Math.round(calm.wind)} km/h.` : ''}` };
  };

  /* ---------- watering, heat, damp ---------- */
  const mm = W.mm = n => n > 0 && n < 0.1 ? 'under 0.1' : String(n >= 10 ? Math.round(n) : round(n, 1));
  W.water = (d, now, place) => {
    const rain = W.rainIn(d, now, now + 24 * HOUR), day = W.days(d, now, place.lat).find(x => x.loss != null), loss = day && day.loss;
    if (loss == null) return null;
    const need = `Crops and soil lose about ${mm(loss)} mm a day now.`;
    if (rain >= Math.max(4, loss)) return { state: 'skip', rain, loss, title: 'Hold back the watering', text: `${mm(rain)} mm of rain is forecast in the next 24 hours. ${need} Check the soil after the rain.` };
    if (rain >= Math.max(0.5, 0.2 * loss)) return { state: 'less', rain, loss, title: 'Some rain is coming, so check the soil first', text: `${mm(rain)} mm is forecast in the next 24 hours. ${need}` };
    return { state: 'water', rain, loss, title: 'No useful rain, so water as needed', text: `${rain < 0.05 ? 'No rain' : `Only ${mm(rain)} mm`} is forecast in the next 24 hours. ${need}` };
  };
  W.notes = (d, now, place) => {
    const out = [], next = W.ahead(d, now), days = W.days(d, now, place.lat).slice(0, 3);
    let wet = null; /* the wettest 24 hours of the next 3 days */
    for (const s of next.filter(s => s.t < now + 48 * HOUR)) { const r = W.rainIn(d, Math.max(now, s.t), Math.max(now, s.t) + 24 * HOUR); if (!wet || r > wet.r + 0.05) wet = { r, t: Math.max(now, s.t) }; }
    if (wet && wet.r >= 15.6) out.push({ icon: 'warn', title: wet.r >= 64.5 ? 'Heavy rain is forecast' : 'A lot of rain is forecast', text: `About ${mm(wet.r)} mm in 24 hours from ${W.dayIn(wet.t, now)} ${W.clock(wet.t)}. Clear the drains, and pick what is ripe before it.` });
    const thunder = next.find(s => s.t < now + 48 * HOUR && /thunder/.test(s.sym));
    if (thunder) out.push({ icon: 'warn', title: 'Thunder is possible', text: `From ${W.dayIn(thunder.t, now)} ${W.clock(thunder.t)}. Stay out of open fields and away from trees while it lasts.` });
    const hot = days.find(x => x.hi >= 35);
    if (hot) out.push({ icon: 'hot', title: `Hot ${W.dayIn(W.at(hot.iso, 12), now)}, up to ${Math.round(hot.hi)}°`, text: 'Above about 32° chilli can drop flowers, and above about 35° tomato sets less fruit. Water early in the morning.' });
    const damp = next.filter(s => s.h === 1 && s.t < now + 24 * HOUR && s.rh >= 90 && s.temp >= 21 && s.temp <= 30).length;
    if (damp >= 8) out.push({ icon: 'drop', title: `Damp air for about ${damp} hours`, text: 'Long damp spells bring leaf disease, like purple blotch in onion. Look over the leaves.' });
    return out;
  };

  /* ---------- fetching and keeping ---------- */
  const KEY = 'farm-weather', URL_ = 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
  const same = (d, p) => !!d && !!p && d.lat === p.lat && d.lon === p.lon;
  let kept = null, busy = null, tried = 0;
  W.error = '';
  W.place = () => F.store && (F.store.memory ? { name: 'Sample farm', lat: 10, lon: 78 } : F.store.setting('place') || null);
  W.busy = () => !!busy;
  W.data = () => {
    if (!F.store) return null;
    if (F.store.memory) return W.sample();
    if (!kept) try { kept = JSON.parse(localStorage.getItem(KEY)); if (kept && !Array.isArray(kept.steps)) kept = null; } catch { kept = null; }
    return same(kept, W.place()) ? kept : null;
  };
  W.forget = () => { kept = null; tried = 0; W.error = ''; try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };
  /* Says 'new', 'newest' (asked too soon for a newer one), 'failed' or '' (nothing to do).
     MET Norway asks apps to wait 3 hours, and until the time in its Expires header. */
  W.refresh = async asked => {
    const p = W.place(), now = F.now().getTime(), d = W.data();
    if (!p || F.store.memory) return '';
    if (busy) return busy;
    if (d && now >= d.got && now < Math.max(d.got + 3 * HOUR, d.next || 0)) return 'newest';
    if (!asked && now >= tried && now - tried < 5 * 6e4) return '';
    tried = now;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
    busy = (async () => {
      try {
        const r = await fetch(`${URL_}?lat=${p.lat}&lon=${p.lon}`, { signal: stop.signal, credentials: 'omit' });
        if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status });
        const n = W.parse(await r.json()), first = n.steps[0].t, today = W.day(now);
        if (!same(W.place(), p)) return '';
        /* the hours of today that have passed are kept from the last forecast, so today's high and low stay whole */
        const past = d ? d.steps.filter(s => s.h === 1 && s.t + HOUR <= first && W.day(s.t + HOUR / 2) === today) : [];
        kept = { lat: p.lat, lon: p.lon, got: now, next: Math.min(Date.parse(r.headers.get('expires')) || 0, now + 12 * HOUR), made: n.made, steps: [...past, ...n.steps] };
        try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* it is fetched again next time */ }
        W.error = ''; return 'new';
      } catch (e) {
        W.error = navigator.onLine === false ? 'There is no internet now.' : e.status ? 'The weather service is not answering properly now.' : e.name === 'AbortError' || e instanceof TypeError ? 'The weather service could not be reached.' : e.message;
        return 'failed';
      } finally { clearTimeout(timer); busy = null; }
    })();
    return busy;
  };
  /* Finds a village by name with OpenStreetMap. Only when the button is pressed, at most once a second. */
  const found = new Map(); let last = 0;
  W.find = async words => {
    const q = words.trim().toLowerCase(); if (found.has(q)) return found.get(q);
    const gap = last + 1100 - Date.now(); if (gap > 0) await new Promise(r => setTimeout(r, gap)); last = Date.now();
    const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', countrycodes: 'in', limit: '6', 'accept-language': 'en', q: words.trim() }), { credentials: 'omit' });
    if (!r.ok) throw new Error('The place search is not answering now.');
    const l = (await r.json()).map(x => ({ name: String(x.name || x.display_name).split(',')[0], more: String(x.display_name).split(', ').slice(1).filter(s => !/^(India|\d{6})$/.test(s)).join(', '), lat: W.coord(+x.lat), lon: W.coord(+x.lon) })).filter(x => W.inIndia(x.lat, x.lon));
    found.set(q, l); return l;
  };

  /* ---------- made-up weather for the sample farm ---------- */
  let made = null;
  W.sample = () => {
    const now = F.now().getTime(), start = Math.floor((now - HOUR / 2) / HOUR) * HOUR + HOUR / 2;
    if (made && made.key === start) return made;
    const steps = [], from = W.at(W.day(now), 0), one = t => {
      const h = +W.clock(t).slice(0, 2) + 0.5, n = Math.floor((t - from) / (24 * HOUR)), warm = Math.max(0, Math.sin((h - 7) / 14 * Math.PI)), rain = n === 1 && h > 15 && h < 21 ? 2.2 : n === 4 && h > 12 ? 1.4 : 0;
      return { temp: round(23 + 8.5 * warm - (rain ? 2 : 0), 1), rh: round(90 - 40 * warm + (rain ? 8 : 0)), wind: round(5 + 9 * warm, 1), rain, sym: (rain ? 'rain' : n === 1 ? 'partlycloudy' : warm > .9 ? 'fair' : 'clearsky') + (h > 6.5 && h < 18 ? '_day' : '_night') };
    };
    let t = from; const flip = start + 54 * HOUR;
    for (; t < flip || W.clock(t) !== '23:30' && W.clock(t) !== '05:30' && W.clock(t) !== '11:30' && W.clock(t) !== '17:30'; t += HOUR) { if (t === from) t -= HOUR / 2; const o = one(t); steps.push({ t, h: 1, ...o, hi: o.temp, lo: o.temp, dew: round(o.temp - (100 - o.rh) / 5, 1), dir: 60, cloud: 30 }); }
    for (; t < from + 9 * 24 * HOUR; t += 6 * HOUR) { const l = [0, 1, 2, 3, 4, 5].map(i => one(t + i * HOUR)); steps.push({ t, h: 6, ...l[0], hi: Math.max(...l.map(x => x.temp)), lo: Math.min(...l.map(x => x.temp)), rain: sum(l.map(x => x.rain)), sym: (l.find(x => x.rain) || l[3]).sym, dew: 19, dir: 60, cloud: 30 }); }
    return (made = { key: start, sample: true, made: start - 2 * HOUR, got: now, steps });
  };
})(globalThis.Farm = globalThis.Farm || {});
