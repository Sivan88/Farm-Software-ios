/* Small pieces every screen uses: safe HTML, icons, the crop beds, form fields. */
(function (F) {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const val = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : v == null || v === false ? '' : esc(v);
  /* everything put into h`...` is escaped unless it came from h`...` itself */
  const h = F.h = (t, ...v) => new Raw(t.reduce((s, x, i) => s + x + (i < v.length ? val(v[i]) : ''), ''));
  F.raw = s => new Raw(s);

  const I = {
    today: '<path d="M4 11.5 12 5l8 6.5V20h-5v-5h-6v5H4z"/>',
    crops: '<path d="M12 21v-9M12 13c0-4-3-6.500-7.500-6.500C4.500 11 7.500 13 12 13zM12 10.500c0-3.500 2.500-6 7.500-6.500 0 4.500-3 6.500-7.500 6.500z"/>',
    money: '<path d="M7 5h10M7 9.500h10M7 5h3.500a4.500 4.500 0 0 1 0 9H7l7.500 6.500"/>',
    tasks: '<path d="m4 6.500 1.500 1.500L8 5.500M4 12.500 5.500 14 8 11.500M4 18.500 5.500 20 8 17.500M11.500 7H20M11.500 13H20M11.500 19H20"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    gear: '<path d="M10.36 4.89L10.73 2.38L13.27 2.38L13.64 4.89L15.87 5.81L17.90 4.30L19.70 6.10L18.19 8.13L19.11 10.36L21.62 10.73L21.62 13.27L19.11 13.64L18.19 15.87L19.70 17.90L17.90 19.70L15.87 18.19L13.64 19.11L13.27 21.62L10.73 21.62L10.36 19.11L8.13 18.19L6.10 19.70L4.30 17.90L5.81 15.87L4.89 13.64L2.38 13.27L2.38 10.73L4.89 10.36L5.81 8.13L4.30 6.10L6.10 4.30L8.13 5.81z"/><circle cx="12" cy="12" r="3"/>', /* a closed outline with teeth: loose rays looked like a sun */
    back: '<path d="m14.500 5-7 7 7 7"/>', next: '<path d="m9.500 5 7 7-7 7"/>', check: '<path d="m5.500 12.500 4.200 4.200L18.500 8"/>',
    share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M6 11.500V20h12v-8.500"/>', repeat: '<path d="M5 11a6 6 0 0 1 6-6h7M15.500 2.500 18 5l-2.500 2.500M19 13a6 6 0 0 1-6 6H6M8.500 21.500 6 19l2.500-2.500"/>',
    sale: '<path d="M4 9h16l-1.500 10h-13zM8.500 9 12 4l3.500 5"/>', spend: '<path d="M4 7h16v11H4zM4 10.500h16M15.500 14.500H17"/>',
    pick: '<path d="M12 8c-4 0-6 2.500-6 5.500S8.500 20 12 20s6-3.500 6-6.500S16 8 12 8zM12 8V4M12 5.500c1.500-2 3.500-2 4.500-1.500"/>',
    work: '<path d="M5 20 15 10M13 5.500c2-1.500 4.500-1.500 6 0-1 .5-2 1.500-2 3 1.500 0 2.500-1 3-2 1.500 2-.5 5-3 5-1 0-1.500-.200-2-.500L9 17"/>',
    warn: '<path d="M12 4 3 19.500h18zM12 10v4.500M12 17v.200"/>',
    drop: '<path d="M12 3.500c3.500 4.300 5.500 7.300 5.500 10.200a5.500 5.500 0 0 1-11 0c0-2.900 2-5.900 5.500-10.200z"/>',
    spray: '<path d="M8 10.500h6.500V20H8zM9.500 10.500V7H13v3.500M9.500 7 8 4.500h6M17.500 4.500h.010M20.500 3h.010M20.500 6h.010"/>',
    hot: '<path d="M14 13.700V6a2.500 2.500 0 0 0-5 0v7.700a4 4 0 1 0 5 0zM11.500 9.500v7"/>',
    pin: '<path d="M12 21c4-4.500 6.500-7.800 6.500-11a6.500 6.500 0 0 0-13 0c0 3.200 2.500 6.500 6.500 11z"/><circle cx="12" cy="10" r="2.200"/>',
    again: '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4v5h-5"/>', up: '<path d="M12 20V4M6 10l6-6 6 6"/>'
  };
  F.icon = (n, cls) => h`<svg class="i ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${F.raw(I[n])}</svg>`;

  F.windArrow = from => h`<svg class="i tiny" style="transform:rotate(${(Math.round(from || 0) + 180) % 360}deg)" viewBox="0 0 24 24" aria-hidden="true">${F.raw(I.up)}</svg>`;
  /* The sky in colour and filled in, so a sun here never looks like a button. Always shown with words beside it. */
  F.skyIcon = (sky, cls) => {
    const cloud = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" fill="${c}" d="M8 26a7 7 0 0 1-.6-14A9.500 9.500 0 0 1 25.500 10.500 8 8 0 0 1 25 26z"/>`;
    const sun = (x, y, r) => { let o = `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--sun)"/>`; for (let a = 0; a < 360; a += 45) o += `<path d="M${x} ${y - r - 2.500}v-3" stroke="var(--sun)" stroke-width="2.600" stroke-linecap="round" transform="rotate(${a} ${x} ${y})"/>`; return o; };
    const moon = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" fill="var(--moon)" d="M20 17.500A9.500 9.500 0 0 1 8.500 6 10 10 0 1 0 20 17.500z"/>`;
    const orb = (x, y, r) => sky.night ? moon(x - 12 * r / 7, y - 12 * r / 7, r / 7) : sun(x, y, r);
    const drops = n => [[11, 28], [18, 30], [25, 28]].slice(3 - n).map(([x, y]) => `<path d="M${x} ${y}l-2 5" stroke="var(--rain)" stroke-width="2.800" stroke-linecap="round"/>`).join('');
    const wet = { light: 1, rain: 2, heavy: 3 }[sky.key], bolt = sky.thunder ? '<path d="M19 21l-5 8h4l-2 6 7-9h-4l3-5z" fill="var(--sun)"/>' : '';
    const pic = wet ? cloud(1, 0, 1, 'var(--cloud)') + (bolt ? '' : drops(wet)) + bolt : sky.key === 'clearsky' ? orb(18, 18, 7.5) : sky.key === 'fair' ? orb(17, 16, 7) + cloud(16, 17, .55, 'var(--cloud)')
      : sky.key === 'partlycloudy' ? orb(23, 13, 6) + cloud(1, 9, .85, 'var(--cloud)') : sky.key === 'fog' ? '<path d="M6 12h24M9 18h20M6 24h24" stroke="var(--cloud)" stroke-width="3" stroke-linecap="round"/>' : cloud(9, 1, .75, 'var(--cloud2)') + cloud(1, 7, .95, 'var(--cloud)');
    return h`<svg class="sky ${cls || ''}" viewBox="0 0 36 36" aria-hidden="true">${F.raw(pic)}${wet ? '' : F.raw(bolt)}</svg>`;
  };

  /* A bed seen from the path beside it: red soil, rows of plants that grow with the
     crop's days, and fruit in the crop's own colour once picking starts. */
  let n = 0;
  F.bed = (crop, stage) => {
    const id = 'bed' + (++n), g = stage.grown, fruit = F.cropLook(crop.name), s = 0.32 + 0.68 * g;
    const bare = stage.key === 'finished' || stage.key === 'planned';
    const ripe = ['picking', 'ready'].includes(stage.key);
    const plant = (x, y) => {
      const l = (dx, dy, rx, ry, a, c) => `<ellipse cx="${(x + dx * s).toFixed(1)}" cy="${(y + dy * s).toFixed(1)}" rx="${(rx * s).toFixed(1)}" ry="${(ry * s).toFixed(1)}" fill="${c}" transform="rotate(${a} ${(x + dx * s).toFixed(1)} ${(y + dy * s).toFixed(1)})"/>`;
      let o = `<ellipse cx="${x}" cy="${y + 1}" rx="${(13 * s).toFixed(1)}" ry="${(3 * s).toFixed(1)}" fill="#4a1f14" opacity=".55"/>`;
      if (crop.name === 'Small onion') {
        for (const [a, d] of [[-24, -5], [-9, -2], [8, 2], [24, 5]]) o += l(d, -11, 2.1, 12, a, a < 0 ? '#2c7a3a' : '#55a548');
        if (ripe) o += `<circle cx="${x}" cy="${y - 1}" r="4.500" fill="${fruit}"/>`;
      } else {
        o += l(-7, -8, 8, 4.4, -28, '#1f6b34') + l(7, -8, 8, 4.4, 28, '#2f8740') + l(-4, -15, 7, 4, -52, '#2f8740') + l(5, -16, 7, 4, 48, '#57a84a') + l(0, -20, 4, 6.500, 0, '#74bb5a');
        if (ripe) for (const [dx, dy] of [[-8, -6], [3, -9], [9, -13], [-3, -16]])
          o += crop.name === 'Tomato' || !F.CROPS[crop.name] ? `<circle cx="${x + dx}" cy="${y + dy}" r="3.300" fill="${fruit}"/>`
            : `<ellipse cx="${x + dx}" cy="${y + dy}" rx="1.700" ry="5" fill="${fruit}" stroke="#12401f" stroke-width=".5" transform="rotate(12 ${x + dx} ${y + dy})"/>`;
      }
      return o;
    };
    const rows = bare ? '' : [[14, 27], [46, 27]].concat([[-2, 50], [30, 50], [62, 50]]).map(p => plant(...p)).join('');
    return h`<svg class="bed" role="presentation" aria-hidden="true"><defs><pattern id="${id}" width="64" height="58" patternUnits="userSpaceOnUse">${F.raw(
      `<rect width="64" height="58" fill="#8d3f28"/><path d="M0 0h64v7H0z" fill="#a9543a"/><path d="M0 29h64v5H0z" fill="#a24e35"/><path d="M0 25h64v4H0zM0 53h64v5H0z" fill="#6f2e1d"/>` + rows)
      }</pattern></defs><rect width="100%" height="58" fill="url(#${id})"/></svg>`;
  };

  /* ---------- form fields ---------- */
  const F_ = F.field = {};
  const wrap = (id, label, control, hint) => h`<div class="f"><label for="${id}">${label}</label>${control}${hint ? h`<p class="hint" id="${id}-hint">${hint}</p>` : ''}</div>`;
  F_.text = (id, label, value, o = {}) => wrap(id, label, h`<input id="${id}" name="${id}" value="${value}" type="text" autocomplete="off" maxlength="${o.max || 80}" ${o.required ? F.raw('required') : ''} ${o.list ? h`list="${id}-list"` : ''} placeholder="${o.ph || ''}">${o.list ? h`<datalist id="${id}-list">${o.list.map(x => h`<option value="${x}">`)}</datalist>` : ''}`, o.hint);
  F_.num = (id, label, value, o = {}) => wrap(id, label, h`<div class="unit ${o.big ? 'big' : ''}">${o.pre ? h`<span>${o.pre}</span>` : ''}<input id="${id}" name="${id}" value="${value}" type="text" inputmode="${o.whole ? 'numeric' : 'decimal'}" autocomplete="off" maxlength="14" ${o.required ? F.raw('required') : ''} placeholder="${o.ph ?? '0'}">${o.unit ? h`<span>${o.unit}</span>` : ''}</div>`, o.hint);
  F_.date = (id, label, value, o = {}) => wrap(id, label, h`<input id="${id}" name="${id}" type="date" value="${value}" ${o.required === false ? '' : F.raw('required')}>`, o.hint);
  F_.time = (id, label, value, o = {}) => wrap(id, label, h`<input id="${id}" name="${id}" type="time" value="${value}">`, o.hint);
  F_.area = (id, label, value) => wrap(id, label, h`<textarea id="${id}" name="${id}" rows="2" maxlength="500">${value}</textarea>`);
  F_.select = (id, label, value, opts, o = {}) => wrap(id, label, h`<select id="${id}" name="${id}">${opts.map(([v, t]) => h`<option value="${v}" ${v === (value ?? '') ? F.raw('selected') : ''}>${t}</option>`)}</select>`, o.hint);
  F_.pick = (id, label, value, opts) => h`<fieldset class="f"><legend>${label}</legend><div class="chips">${opts.map(([v, t], i) => h`<label class="chip"><input type="radio" id="${id}-${i}" name="${id}" value="${v}" ${v === value ? F.raw('checked') : ''}><span>${t}</span></label>`)}</div></fieldset>`;
  F_.check = (id, label, on, sub) => h`<label class="row-check" for="${id}"><span>${label}${sub ? h`<small>${sub}</small>` : ''}</span><input type="checkbox" role="switch" id="${id}" name="${id}" ${on ? F.raw('checked') : ''}></label>`;
})(globalThis.Farm = globalThis.Farm || {});
