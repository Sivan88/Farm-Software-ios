/* The screens: Today, Weather, Crops, one crop, Money, Tasks, and Settings. */
(function (F) {
  'use strict';
  const h = F.h, icon = F.icon, V = F.views = {};
  const st = () => F.store, rs = F.fmtRs;
  const cropName = F.cropName = id => { const c = id && st().get(id); return c ? c.name : ''; };
  const cropLabel = F.cropLabel = c => { const p = c.plotId && st().get(c.plotId); return c.name + (p ? `, ${p.name}` : ''); };
  const liveCrops = F.liveCrops = () => st().list('crop').filter(c => !c.finishedOn).sort((a, b) => a.startDate < b.startDate ? -1 : 1);
  const dot = id => { const c = id && st().get(id); return h`<i class="dot" style="background:${c ? F.cropLook(c.name) : '#8d3f28'}"></i>`; };
  const empty = (title, text, act, label) => h`<div class="empty"><h3>${title}</h3><p>${text}</p>${act ? h`<button class="btn" data-act="open" data-sheet="${act}">${label}</button>` : ''}</div>`;

  const bedRow = (c, entries) => {
    const s = F.cropStage(c, entries), p = c.plotId && st().get(c.plotId), w = F.sprayBlocks(c.id, entries, F.today());
    return h`<li><button class="bedrow" data-act="crop" data-id="${c.id}">${F.bed(c, s)}<span class="bedtext"><b>${c.name}</b><span>${p ? p.name : ''}</span></span>
      <span class="stage">${s.text}</span>${w ? h`<span class="stop">${icon('warn')} Do not pick before ${F.fmtDay(w.date)}</span>` : ''}</button></li>`;
  };
  const taskRow = t => {
    const late = !t.doneOn && t.due < F.today(), name = cropName(t.cropId);
    const bits = [t.doneOn ? `Done ${F.relDay(t.doneOn)}` : late ? `Was due ${F.relDay(t.due)}` : (t.due === F.today() ? '' : F.fmtDay(t.due)), t.time && !t.doneOn ? t.time : '', name, t.who].filter(Boolean);
    return h`<li class="task ${t.doneOn ? 'done' : ''} ${late ? 'late' : ''}">
      <button class="tick" data-act="${t.doneOn ? 'undone' : 'done'}" data-id="${t.id}" aria-label="${t.doneOn ? 'Mark as not done' : 'Mark as done'}: ${t.title}"><span>${icon('check')}</span></button>
      <button class="taskbody" data-act="open" data-sheet="task" data-id="${t.id}"><b>${t.important && !t.doneOn ? h`<em>Important</em> ` : ''}${t.title}</b>${bits.length || t.repeat ? h`<span>${bits.join(', ')}${t.repeat && !t.doneOn ? h` ${icon('repeat', 'tiny')}<span class="sr">${F.REPEATS[t.repeat]}</span>` : ''}</span>` : ''}</button></li>`;
  };
  const moneyRow = m => h`<li><button class="mrow" data-act="open" data-sheet="${m.dir === 'in' ? 'sale' : 'expense'}" data-id="${m.id}">${dot(m.cropId)}<span class="grow"><b>${m.dir === 'in' && m.grams ? `${cropName(m.cropId) || 'Sale'}, ${F.fmtKg(m.grams)}` : m.category}</b>
      <span>${[F.fmtDate(m.date), m.party || (m.dir === 'out' && cropName(m.cropId)) || m.note, m.rate ? `${rs(m.rate)}/kg` : ''].filter(Boolean).join(', ')}</span></span>
      <span class="amt ${m.dir}">${m.dir === 'in' ? '+' : '−'}${rs(m.amount)}${m.paid ? '' : h`<small>${m.dir === 'in' ? 'To collect' : 'To pay'}</small>`}</span></button></li>`;
  const head = (title, right, back) => h`<header class="top">${back ? h`<button class="iconbtn" data-act="back" aria-label="Back">${icon('back')}</button>` : ''}<h1 id="page-title" tabindex="-1">${title}</h1><div class="right">${right || ''}</div></header>`;

  /* ---------- weather ---------- */
  const X = F.wx, deg = n => `${Math.round(n)}°`;
  /* everything a weather screen needs, or why there is nothing to show */
  const forecast = () => {
    const place = X.place(), now = F.now().getTime(), d = place && X.data(), age = d && X.age(d, now);
    return { place, now, d: age === 'gone' ? null : d, gone: age === 'gone', age, cur: d && age !== 'gone' && X.current(d, now) };
  };
  const madeOn = (d, now) => `${X.dayIn(d.made, now)} at ${X.clock(d.made)}`;
  const oldNote = w => {
    const why = X.error ? `${X.error} ` : '';
    if (w.age === 'stale') return h`<p class="stop wide">${icon('warn')}<span>Old forecast, made ${madeOn(w.d, w.now)}. ${why}The weather may have changed, so there is no advice for spraying or watering from it.</span></p>`;
    if (w.age === 'old') return h`<p class="stop wide">${icon('warn')}<span>This forecast is getting old. It was made ${madeOn(w.d, w.now)}. ${why}</span></p>`;
    return '';
  };
  const noForecast = w => X.busy() ? h`<p class="quiet">Getting the forecast…</p>` : h`<p class="quiet">${w.gone ? 'The last forecast on this phone is too old to show. ' : 'There is no forecast on this phone yet. '}${X.error || 'It needs internet.'}</p><button class="btn small ghost gap" data-act="wxagain">Try again</button>`;
  const advice = w => {
    const spray = X.spray(w.d, w.now, w.place), water = X.water(w.d, w.now, w.place);
    return [{ icon: 'spray', ...spray }, water && { icon: 'drop', ...water }].filter(Boolean);
  };
  const weatherCard = () => {
    const w = forecast();
    if (!w.place) return h`<section class="wx"><div class="sec"><h2>Weather</h2></div><p class="quiet">See rain, wind, and good times to spray and water.</p><button class="btn small ghost gap" data-act="open" data-sheet="place">${icon('pin')} Set the farm’s place</button></section>`;
    if (!w.cur) return h`<section class="wx"><div class="sec"><h2>Weather</h2><button class="link" data-act="weather">See more</button></div>${noForecast(w)}</section>`;
    const c = w.cur, sky = X.sky(c.sym), rain = X.rainIn(w.d, w.now, w.now + 24 * X.HOUR);
    return h`<section class="wx"><div class="sec"><h2>Weather</h2><button class="link" data-act="weather">See more</button></div>
      <button class="wxnow" data-act="weather">${F.skyIcon(sky, 'big')}<b>${deg(c.temp)}</b><span class="grow"><strong>${sky.text}</strong><span>${rain < 0.05 ? 'No rain' : `Rain ${X.mm(rain)} mm`} in 24 hours</span><span>Wind ${Math.round(c.wind)} km/h from ${X.from(c.dir)}</span></span></button>
      ${w.age === 'stale' ? oldNote(w) : h`${oldNote(w)}<ul class="says">${[...X.notes(w.d, w.now, w.place).filter(n => n.icon === 'warn'), ...advice(w)].map(a => h`<li>${icon(a.icon)}<span>${a.title}</span></li>`)}</ul>`}</section>`;
  };
  const SPRAY = { yes: 'Good', maybe: 'Breezy', no: 'No', dark: '' };
  V.weather = () => {
    const w = forecast(), c = w.cur, demo = st().memory;
    const place = w.place && h`<p class="wxplace">${icon('pin')}<span>${w.place.name}</span>${demo ? '' : h`<button class="link" data-act="open" data-sheet="place">Change</button>`}</p>`;
    const top = head('Weather', w.place && !demo ? h`<button class="iconbtn" data-act="wxagain" aria-label="Get the newest forecast">${icon('again')}</button>` : '', true);
    if (!w.place) return h`${top}<div class="empty"><h3>Where is the farm?</h3><p>The forecast is for the farm, not for where this phone is.</p><button class="btn" data-act="open" data-sheet="place">Set the farm’s place</button></div>`;
    if (!c) return h`${top}${place}<section>${noForecast(w)}</section>${aboutWeather(w)}`;
    const sky = X.sky(c.sym), days = X.days(w.d, w.now, w.place.lat).slice(0, 7), next = X.ahead(w.d, w.now).filter(s => s.h === 1 && s.t < w.now + 48 * X.HOUR).slice(0, 48), loss = days.find(x => x.loss != null), rain = X.rainIn(w.d, w.now, w.now + 24 * X.HOUR);
    const says = w.age === 'stale' ? [] : [...X.notes(w.d, w.now, w.place).filter(n => n.icon === 'warn'), ...advice(w), ...X.notes(w.d, w.now, w.place).filter(n => n.icon !== 'warn')];
    const fact = (k, v) => h`<div><dt>${k}</dt><dd>${v}</dd></div>`;
    let last = '';
    return h`${top}${place}${demo ? h`<p class="stop wide">${icon('warn')}<span>Made-up weather for the sample farm.</span></p>` : ''}${oldNote(w)}
    <section class="wxhead">${F.skyIcon(sky, 'huge')}<div><p class="huge">${deg(c.temp)}</p><p><strong>${sky.text}</strong></p><p class="quiet">Forecast for ${X.clock(c.t)}, farm time</p></div></section>
    ${says.length ? h`<section><div class="sec"><h2>For your work</h2></div><ul class="says full">${says.map(a => h`<li>${icon(a.icon)}<span><b>${a.title}</b>${a.text}</span></li>`)}</ul></section>` : ''}
    ${next.length ? h`<section><div class="sec"><h2>Next 2 days, by hour</h2></div></section>
    <div class="hours" tabindex="0" role="group" aria-label="Hours, slide sideways"><ol>${next.map(s => { const day = X.dayName(X.day(s.t), w.now), first = day !== last, sp = w.age === 'stale' ? null : X.sprayHour(w.d, s, w.place).ok; last = day; return h`<li class="${first ? 'first' : ''}"><i>${first ? day : F.fmtDay(X.day(s.t)).slice(0, 3)}</i><b>${X.clock(s.t)}</b>${F.skyIcon(X.sky(s.sym))}<span class="sr">${X.sky(s.sym).text}</span><strong>${deg(s.temp)}</strong><span class="${s.rain >= 0.05 ? 'wet' : 'dry'}">${s.rain >= 0.05 ? X.mm(s.rain) : '0'}<small> mm</small></span><span>${F.windArrow(s.dir)}<span class="sr">Wind from ${X.from(s.dir)}</span> ${Math.round(s.wind)}</span>${sp == null ? '' : h`<em class="sp ${sp}">${SPRAY[sp]}</em>`}</li>`; })}</ol></div>
    <section class="undo"><p class="quiet">Rain in mm for the hour. Wind in km/h, and the arrow shows where it blows to.${w.age === 'stale' ? '' : ' The last line is for spraying.'}</p></section>` : ''}
    <section><div class="sec"><h2>Next ${days.length} days</h2></div><ul class="list days">${days.map(x => h`<li><span class="dname"><b>${X.dayName(x.iso, w.now)}</b>${x.full || x.iso !== X.day(w.now) ? '' : h`<small>from ${X.clock(x.from)}</small>`}</span>${F.skyIcon(x.sky)}<span class="grow"><b>${x.sky.text}</b><span>${x.rain < 0.05 ? '0' : X.mm(x.rain)} mm, wind ${Math.round(x.wind)} km/h</span>${x.loss == null ? '' : h`<span>Water loss ${X.mm(x.loss)} mm</span>`}</span><span class="hilo"><b>${deg(x.hi)}</b> ${deg(x.lo)}</span></li>`)}</ul></section>
    <section><div class="sec"><h2>Now, by the forecast</h2></div><dl class="facts">${fact('Rain in the next 24 hours', `${X.mm(rain)} mm`)}${fact('Wind', `${Math.round(c.wind)} km/h from ${X.from(c.dir)}`)}${fact('Humidity', `${Math.round(c.rh)}%`)}${c.dew == null ? '' : fact('Dew forms at', deg(c.dew))}${c.cloud == null ? '' : fact('Cloud', `${Math.round(c.cloud)}% of the sky`)}${loss ? fact('Water lost by crops and soil', `${X.mm(loss.loss)} mm a day`) : ''}</dl>
      <p class="quiet">1 mm of water on 1 cent of land is about 40 litres.</p></section>
    ${aboutWeather(w)}`;
  };
  const aboutWeather = w => h`<section><div class="sec"><h2>About this forecast</h2></div>
    ${w.d && !st().memory ? h`<p>Made ${madeOn(w.d, w.now)}, farm time. A new one comes about every 6 hours. The app gets it when it is open and has internet.</p>` : ''}
    <p class="stop box">${icon('warn')}<span>Storm, cyclone and flood warnings are <b>not</b> in this app. For those, follow the <a href="https://mausam.imd.gov.in/" target="_blank" rel="noopener">India Meteorological Department</a>.</span></p>
    <p class="quiet">It gives rain in mm but not the chance of rain, and wind without gusts. Local showers can be missed. Look at the sky and feel the wind at the bed before you spray, and follow the label.</p>
    <p class="quiet">A good hour to spray has wind of ${X.RULE.calm} to ${X.RULE.wind} km/h, air that is not too hot and dry, no rain for ${X.RULE.after} hours after, and is not close to sunrise or sunset. “Breezy” is up to ${X.RULE.breezy} km/h.</p>
    <p class="quiet">Based on data from <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. The advice, day totals and water loss are worked out by this app.</p></section>`;

  /* ---------- Today ---------- */
  V.today = () => {
    const tasks = st().list('task'), g = F.taskGroups(tasks), entries = st().list('entry'), money = st().list('money'), crops = liveCrops();
    const ym = F.monthOf(F.today()), t = F.totals(money, F.monthRange(ym)), due = [...g.late, ...g.today], d = F.dues(money);
    const doneToday = g.done.filter(x => x.doneOn === F.today());
    const last = st().setting('backupDay'), n = st().unsaved();
    const nag = !st().memory && n >= 5 && (!last || F.daysBetween(last, F.today()) >= 7);
    return h`${head(F.fmtLong(F.today()), h`<button class="iconbtn" data-act="settings" aria-label="Settings and backup">${icon('gear')}</button>`)}
    ${F.draft ? h`<div class="note"><p>You have an unsaved ${F.draft.label}.</p><button class="btn small" data-act="draft">Continue</button><button class="btn small ghost" data-act="dropdraft">Discard</button></div>` : ''}
    ${nag ? h`<div class="note"><p>${last ? `Last backup was ${F.relDay(last)}` : 'There is no backup yet'}. ${n} changes are only on this phone.</p><button class="btn small" data-act="backup">Back up now</button></div>` : ''}
    ${weatherCard()}
    <section class="beds" aria-label="Your beds">${crops.length ? h`<ul>${crops.map(c => bedRow(c, entries))}</ul>` : empty('Nothing is growing yet', 'Add a crop to follow its days, work, harvest and profit.', 'crop', 'Add a crop')}</section>
    <section><div class="sec"><h2>To do${due.length ? h` <span class="count">${due.length}</span>` : ''}</h2>${due.length ? h`<button class="link" data-act="sharetasks">${icon('share')} Send list</button>` : ''}</div>
      ${due.length ? h`<ul class="list">${due.map(taskRow)}</ul>` : h`<p class="quiet">${doneToday.length ? 'All of today’s work is done.' : 'Nothing is due today.'}${g.week.length ? ` Next: ${g.week[0].title}, ${F.relDay(g.week[0].due)}.` : ''}</p>`}</section>
    <section><div class="sec"><h2>Money in ${F.fmtMonth(ym).split(' ')[0]}</h2><button class="link" data-act="tab" data-tab="money">See all</button></div>
      <div class="three"><div><span>Earned</span><b class="in">${rs(t.income)}</b></div><div><span>Spent</span><b class="out">${rs(t.spent)}</b></div><div><span>Left</span><b>${rs(t.left)}</b></div></div>
      ${d.collectTotal || d.payTotal ? h`<p class="quiet">${[d.collectTotal ? `${rs(d.collectTotal)} to collect` : '', d.payTotal ? `${rs(d.payTotal)} to pay` : ''].filter(Boolean).join(' and ')}.</p>` : ''}</section>`;
  };

  /* ---------- Crops ---------- */
  V.crops = () => {
    const entries = st().list('entry'), live = liveCrops(), old = st().list('crop').filter(c => c.finishedOn).sort((a, b) => a.finishedOn < b.finishedOn ? 1 : -1);
    const plots = st().list('plot').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), money = st().list('money');
    const used = id => live.filter(c => c.plotId === id).map(c => c.name).join(', ');
    return h`${head('Crops', h`<button class="iconbtn" data-act="open" data-sheet="crop" aria-label="Add a crop">${icon('plus')}</button>`)}
    <section class="beds" aria-label="Growing now">${live.length ? h`<ul>${live.map(c => bedRow(c, entries))}</ul>` : empty('Nothing is growing yet', 'Add a crop to follow its days, work, harvest and profit.', 'crop', 'Add a crop')}</section>
    <section><div class="sec"><h2>Beds</h2><button class="link" data-act="open" data-sheet="plot">${icon('plus')} Add a bed</button></div>
      ${plots.length ? h`<ul class="list">${plots.map(p => h`<li><button class="mrow" data-act="open" data-sheet="plot" data-id="${p.id}"><span class="grow"><b>${p.name}</b><span>${used(p.id) || 'Empty'}</span></span><span class="side">${p.cents ? `${p.cents} cents` : ''}</span></button></li>`)}</ul>` : h`<p class="quiet">Add your beds to see which are free and how much each one gives.</p>`}</section>
    ${old.length ? h`<section><div class="sec"><h2>Finished</h2></div><ul class="list">${old.map(c => { const s = F.cropStats(c, entries, money); return h`<li><button class="mrow" data-act="crop" data-id="${c.id}">${dot(c.id)}<span class="grow"><b>${c.name}</b><span>${F.fmtDate(c.startDate)} to ${F.fmtDate(c.finishedOn)}${s.picked ? `, ${F.fmtKg(s.picked)}` : ''}</span></span><span class="amt ${s.left < 0 ? 'out' : 'in'}">${rs(s.left)}</span></button></li>`; })}</ul></section>` : ''}`;
  };

  const verb = { water: 'Watered', fertilise: 'Fertilised', spray: 'Sprayed', weed: 'Weeded', harvest: 'Picked', other: 'Work done' };
  V.crop = id => {
    const c = st().get(id);
    if (!c) return V.crops();
    const entries = st().list('entry'), money = st().list('money'), plot = c.plotId && st().get(c.plotId), s = F.cropStage(c, entries), x = F.cropStats(c, entries, money, plot);
    const w = F.sprayBlocks(id, entries, F.today()), tasks = st().list('task').filter(t => t.cropId === id && !t.doneOn).sort((a, b) => a.due < b.due ? -1 : 1);
    const log = [...entries.filter(e => e.cropId === id).map(e => ({ d: e.date, at: e.createdAt, e })), ...money.filter(m => m.cropId === id).map(m => ({ d: m.date, at: m.createdAt, m }))]
      .sort((a, b) => a.d !== b.d ? (a.d < b.d ? 1 : -1) : b.at - a.at);
    const days = []; for (const l of log) { if (!days.length || days[days.length - 1].d !== l.d) days.push({ d: l.d, l: [] }); days[days.length - 1].l.push(l); }
    const entryRow = e => h`<li><button class="mrow" data-act="open" data-sheet="entry" data-id="${e.id}"><span class="grow"><b>${verb[e.kind]}${e.grams ? ` ${F.fmtKg(e.grams)}` : ''}${e.product ? ` with ${e.product}` : ''}</b><span>${[e.dose, e.waitDays ? `wait ${e.waitDays} days before picking` : '', e.note, e.who].filter(Boolean).join(', ')}</span></span></button></li>`;
    const quick = [['pick', 'Picking', 'entry', 'harvest'], ['sale', 'Sale', 'sale', ''], ['spend', 'Expense', 'expense', ''], ['work', 'Field work', 'entry', 'water']];
    return h`${head(c.name, h`<button class="link" data-act="open" data-sheet="crop" data-id="${id}">Edit</button>`, true)}
    <div class="cropbed">${F.bed(c, s)}</div>
    <p class="lead">${s.text}</p><p class="quiet">${[c.variety, plot && plot.name, `${c.startWith === 'Seed' ? 'Sown' : 'Planted'} ${F.fmtDate(c.startDate)}`].filter(Boolean).join(', ')}</p>
    ${w ? h`<p class="stop wide">${icon('warn')}<span>Do not pick before ${F.fmtDay(w.date)}. ${w.product} was sprayed on ${F.fmtDate(w.sprayed)}.</span></p>` : ''}
    ${c.finishedOn ? '' : h`<div class="quick">${quick.map(([i, l, sh, k]) => h`<button data-act="open" data-sheet="${sh}" data-crop="${id}" data-kind="${k}">${icon(i)}<span>${l}</span></button>`)}</div>`}
    <section><div class="sec"><h2>${x.left < 0 ? 'Loss so far' : 'Profit so far'}</h2></div><p class="huge ${x.left < 0 ? 'out' : ''}">${rs(Math.abs(x.left))}</p>
      <div class="three"><div><span>Earned</span><b class="in">${rs(x.income)}</b></div><div><span>Spent</span><b class="out">${rs(x.spent)}</b></div><div><span>Picked</span><b>${F.fmtKg(x.picked)}</b></div></div>
      ${x.picked ? h`<dl class="facts"><div><dt>Cost to grow 1 kg</dt><dd>${rs(x.costPerKg)}</dd></div>${x.pricePerKg != null ? h`<div><dt>Average sale price of 1 kg</dt><dd>${rs(x.pricePerKg)}</dd></div>` : ''}<div><dt>Sold</dt><dd>${F.fmtKg(x.sold)}</dd></div>${x.perCent ? h`<div><dt>Yield from 1 cent of land</dt><dd>${F.fmtKg(x.perCent)}</dd></div>` : ''}</dl>` : ''}
      <p class="quiet">Whole-farm costs, like pump repairs, are not counted here.</p></section>
    ${tasks.length || !c.finishedOn ? h`<section><div class="sec"><h2>Work ahead</h2><button class="link" data-act="open" data-sheet="task" data-crop="${id}">${icon('plus')} Add a task</button></div>${tasks.length ? h`<ul class="list">${tasks.map(taskRow)}</ul>` : h`<p class="quiet">No tasks for this crop.</p>`}</section>` : ''}
    <section><div class="sec"><h2>Diary</h2></div>${days.length ? days.map(g => h`<h3 class="day">${F.fmtDay(g.d)}</h3><ul class="list">${g.l.map(l => l.e ? entryRow(l.e) : moneyRow(l.m))}</ul>`) : h`<p class="quiet">Work, picking, sales and costs for this crop will show here by date.</p>`}</section>
    ${c.finishedOn ? h`<button class="btn ghost full" data-act="reopen" data-id="${id}">Open this crop again</button>` : h`<button class="btn ghost full" data-act="open" data-sheet="finish" data-id="${id}">Finish this crop</button>`}`;
  };

  /* ---------- Money ---------- */
  const PER = [['month', 'Month'], ['year', 'Farm year'], ['all', 'All']];
  F.moneyRange = s => s.period === 'all' ? null : s.period === 'year' ? F.farmYear(s.ym + '-01') : F.monthRange(s.ym);
  const chart = (list, ym) => {
    const max = Math.max(1, ...list.map(m => Math.max(m.income, m.spent)));
    const bar = (v, c) => h`<i class="${c}" style="height:${v ? Math.max(2, Math.round(v / max * 96)) : 0}px"></i>`;
    return h`<div class="chart" role="img" aria-label="${list.map(m => `${F.shortMonth(m.ym)}: earned ${rs(m.income)}, spent ${rs(m.spent)}`).join('. ')}"><div class="bars">${list.map(m => h`<div class="${m.ym === ym ? 'on' : ''}"><div class="pair">${bar(m.income, 'in')}${bar(m.spent, 'out')}</div><span>${F.shortMonth(m.ym)}</span></div>`)}</div>
      <p class="key"><i class="in"></i>Earned <i class="out"></i>Spent</p></div>`;
  };
  V.moneyEntries = s => {
    const money = st().list('money'), range = F.moneyRange(s);
    const q = (s.search || '').trim().toLowerCase();
    let l = money.filter(m => F.inRange(range, m) && (!s.dir || m.dir === s.dir));
    if (s.dir === 'due') l = money.filter(m => !m.paid);
    if (q) l = l.filter(m => [m.category, m.party, m.note, cropName(m.cropId), m.mode, String(m.amount / 100)].some(v => (v || '').toLowerCase().includes(q)));
    l.sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt);
    const shown = l.slice(0, s.limit || 60);
    return h`<div class="chips filter">${[['', 'All'], ['in', 'Earned'], ['out', 'Spent'], ['due', 'Not settled']].map(([k, n]) => h`<button class="chipbtn" data-act="dir" data-dir="${k}" aria-pressed="${(s.dir || '') === k}">${n}</button>`)}</div>
      ${shown.length ? h`<ul class="list">${shown.map(moneyRow)}</ul>${l.length > shown.length ? h`<button class="btn ghost full" data-act="more">Show more</button>` : ''}` : h`<p class="quiet">Nothing matches.</p>`}`;
  };
  V.money = s => {
    const money = st().list('money'), range = F.moneyRange(s), t = F.totals(money, range), d = F.dues(money), cats = F.byCategory(money, range);
    const label = s.period === 'all' ? 'Since the start' : s.period === 'year' ? `April ${range.from.slice(0, 4)} to March ${range.to.slice(0, 4)}` : F.fmtMonth(s.ym);
    const crops = st().list('crop').map(c => ({ c, t: F.totals(money.filter(m => m.cropId === c.id), range) })).filter(x => x.t.count).sort((a, b) => b.t.left - a.t.left);
    const shared = F.sharedCosts(money, range);
    return h`${head('Money', h`<button class="iconbtn" data-act="csv" aria-label="Save as a spreadsheet file">${icon('share')}</button>`)}
    <div class="seg" role="group" aria-label="Period">${PER.map(([k, n]) => h`<button data-act="period" data-p="${k}" aria-pressed="${s.period === k}">${n}</button>`)}</div>
    <div class="stepper">${s.period === 'all' ? h`<span></span>` : h`<button class="iconbtn" data-act="step" data-n="-1" aria-label="Earlier">${icon('back')}</button>`}<b>${label}</b>${s.period === 'all' ? h`<span></span>` : h`<button class="iconbtn" data-act="step" data-n="1" aria-label="Later">${icon('next')}</button>`}</div>
    <section class="tight"><p class="huge ${t.left < 0 ? 'out' : ''}">${rs(Math.abs(t.left))}</p><p class="quiet">${t.left < 0 ? 'more spent than earned' : 'left after costs'}</p>
      <div class="three two"><div><span>Earned</span><b class="in">${rs(t.income)}</b></div><div><span>Spent</span><b class="out">${rs(t.spent)}</b></div></div></section>
    ${money.length ? h`<section>${chart(F.months(money, s.ym, 6), s.ym)}</section>` : ''}
    ${d.collect.length || d.pay.length ? h`<section><div class="sec"><h2>Not settled yet</h2></div><ul class="list">${[...d.collect, ...d.pay].slice(0, 8).map(m => h`<li class="due"><button class="taskbody" data-act="open" data-sheet="${m.dir === 'in' ? 'sale' : 'expense'}" data-id="${m.id}"><b>${m.party || cropName(m.cropId) || m.category}</b><span>${m.dir === 'in' ? 'Collect' : 'Pay'} ${rs(m.amount)}, from ${F.fmtDate(m.date)}</span></button><button class="btn small" data-act="settle" data-id="${m.id}">${m.dir === 'in' ? 'Received' : 'Paid'}</button></li>`)}</ul>${d.collect.length + d.pay.length > 8 ? h`<button class="link" data-act="dir" data-dir="due">See all ${d.collect.length + d.pay.length}</button>` : ''}</section>` : ''}
    ${crops.length ? h`<section><div class="sec"><h2>Crop by crop</h2></div><ul class="list">${crops.map(({ c, t }) => h`<li><button class="mrow" data-act="crop" data-id="${c.id}">${dot(c.id)}<span class="grow"><b>${cropLabel(c)}</b><span>Earned ${rs(t.income)}, spent ${rs(t.spent)}</span></span><span class="amt ${t.left < 0 ? 'out' : 'in'}">${rs(t.left)}</span></button></li>`)}${shared ? h`<li class="mrow">${dot()}<span class="grow"><b>Whole farm</b><span>Costs not tied to one crop</span></span><span class="amt out">${rs(-shared)}</span></li>` : ''}</ul></section>` : ''}
    ${cats.length ? h`<section><div class="sec"><h2>Where it went</h2></div><ul class="cats">${cats.map(c => h`<li><p><span>${c.name}</span><b>${rs(c.amount)}</b></p><i style="width:${Math.max(1, Math.round(c.amount / cats[0].amount * 100))}%"></i></li>`)}</ul></section>` : ''}
    <section><div class="sec"><h2>Entries</h2></div>${money.length ? h`<input id="search" type="search" placeholder="Search name, crop, category" aria-label="Search entries" value="${s.search || ''}">
      <div id="entrylist">${V.moneyEntries(s)}</div>` : empty('No money entries yet', 'Add a sale or an expense and it is counted here at once.', 'expense', 'Add an expense')}</section>`;
  };

  /* ---------- Tasks ---------- */
  V.tasks = s => {
    const g = F.taskGroups(st().list('task')), part = (n, l) => l.length ? h`<section><div class="sec"><h2>${n} <span class="count">${l.length}</span></h2></div><ul class="list">${l.map(taskRow)}</ul></section>` : '';
    const open = g.late.length + g.today.length + g.week.length + g.later.length;
    return h`${head('Tasks', h`${g.late.length + g.today.length ? h`<button class="iconbtn" data-act="sharetasks" aria-label="Send today’s list">${icon('share')}</button>` : ''}<button class="iconbtn" data-act="open" data-sheet="task" aria-label="Add a task">${icon('plus')}</button>`)}
    <div class="seg" role="group" aria-label="Which tasks"><button data-act="taskview" data-v="open" aria-pressed="${s.taskView !== 'done'}">To do</button><button data-act="taskview" data-v="done" aria-pressed="${s.taskView === 'done'}">Done</button></div>
    ${s.taskView === 'done' ? (g.done.length ? h`<section><ul class="list">${g.done.slice(0, 100).map(taskRow)}</ul></section>` : empty('Nothing done yet', 'Tasks you tick off are kept here.'))
      : open ? h`${part('Late', g.late)}${part('Today', g.today)}${part('Next 7 days', g.week)}${part('Later', g.later)}` : empty('No tasks', 'Add watering, spraying or a payment to remember.', 'task', 'Add a task')}`;
  };

  /* ---------- Settings ---------- */
  V.settings = () => {
    const last = st().setting('backupDay'), n = st().unsaved(), all = st().everything().filter(r => !r.deleted && r.type !== 'setting').length, p = F.platform;
    return h`${head('Settings', '', true)}
    <section><div class="sec"><h2>Backup</h2></div>${st().memory && !p.demo ? h`<p>This is a sample farm. Leave it to back up or restore your own.</p><button class="btn full" data-act="leavesample">Leave the sample farm</button></section>` : h`${st().memory ? h`<p>This is a sample farm. Nothing you change here is kept.</p>` : h`<p>${all} records are kept on this phone only. ${last ? `Last backup ${F.relDay(last)}, ${n} ${n === 1 ? 'change' : 'changes'} since.` : 'There is no backup yet.'}</p>`}
      <button class="btn full" data-act="backup">Save a backup file</button><p class="quiet">Choose Save to Files and pick iCloud Drive, so the backup outlives this phone. You can also mail it to yourself.</p>
      <label class="btn ghost full" for="restore">Open a backup file</label><input class="sr" type="file" id="restore" accept=".json,application/json"><p class="quiet">Use this on a new phone, or to join entries made on another phone.</p></section>`}
    ${st().memory ? '' : h`<section><div class="sec"><h2>Weather</h2></div>${X.place() ? h`<p>The forecast is for ${X.place().name}.</p><button class="btn ghost full" data-act="open" data-sheet="place">Change the farm’s place</button>` : h`<p>Set the farm’s place to see rain, wind, and good times to spray and water.</p><button class="btn ghost full" data-act="open" data-sheet="place">Set the farm’s place</button>`}</section>`}
    <section><div class="sec"><h2>Accounts</h2></div><button class="btn ghost full" data-act="csv">Save money entries for Excel</button><p class="quiet">Saves the period picked on the Money screen.</p></section>
    <section><div class="sec"><h2>About</h2></div><dl class="facts"><div><dt>Version</dt><dd>${F.VERSION}</dd></div><div><dt>Alerts at a set time</dt><dd>${p.native ? 'On' : 'Not in this version'}</dd></div><div><dt>Your records are sent to</dt><dd>Nobody</dd></div><div><dt>The farm’s place is sent to</dt><dd>${!st().memory && X.place() ? 'MET Norway, for the forecast' : 'Nobody'}</dd></div></dl>${st().memory ? '' : h`<p class="quiet">MET Norway gets the place to about 1 km and this phone’s internet address. Words you type in the place search go to OpenStreetMap.</p>`}</section>`;
  };

  V.welcome = () => h`<div class="welcome"><div class="cropbed tall">${F.bed({ name: 'Tomato' }, { key: 'picking', grown: 1 })}${F.bed({ name: 'Small onion' }, { key: 'growing', grown: .7 })}${F.bed({ name: 'Green chilli' }, { key: 'picking', grown: 1 })}</div>
    <h1 id="page-title" tabindex="-1">Your farm’s money, crops and work, in one place</h1><p>It works without internet, and your records stay on this phone.</p>
    ${!F.platform.installed ? h`<p class="note"><span>To install it, open the Share menu in Safari and choose <b>Add to Home Screen</b>. Then start from the new icon. Entries made in Safari do not move there.</span></p>` : ''}
    <button class="btn full" data-act="start">Start my farm</button><button class="btn ghost full" data-act="sample">Look around a sample farm</button><label class="link center" for="restore">I have a backup file</label><input class="sr" type="file" id="restore" accept=".json,application/json"></div>`;
})(globalThis.Farm = globalThis.Farm || {});
