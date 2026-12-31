/* A made-up farm to look around in. Dates move with today, so it always looks mid-season. */
(function (F) {
  'use strict';
  F.sample = () => {
    const t = F.today(), d = n => F.addDays(t, n), rs = n => Math.round(n * 100), kg = n => Math.round(n * 1000);
    let n = 0; const L = [], at = Date.now() - 6e7;
    const add = (type, id, r) => { L.push({ id: id || 's' + (++n), type, updatedAt: at + L.length, createdAt: at + L.length, ...r }); };
    [['p1', 'Bed 1, near the well', 25], ['p2', 'Bed 2', 20], ['p3', 'Bed 3', 25], ['p4', 'Bed 4, road side', 20]].forEach(([id, name, cents]) => add('plot', id, { name, cents }));
    add('crop', 'c1', { name: 'Tomato', variety: 'Hybrid', plotId: 'p1', startDate: d(-78), firstHarvest: d(-18), startWith: 'Seedlings' });
    add('crop', 'c2', { name: 'Green chilli', variety: 'Local', plotId: 'p2', startDate: d(-52), firstHarvest: d(18), startWith: 'Seedlings' });
    add('crop', 'c3', { name: 'Ladies finger', variety: 'Hybrid', plotId: 'p3', startDate: d(-61), firstHarvest: d(-16), startWith: 'Seed' });
    add('crop', 'c4', { name: 'Small onion', variety: 'CO (On) 5', plotId: 'p4', startDate: d(-24), firstHarvest: d(46), startWith: 'Bulbs' });
    const E = (cropId, day, kind, r) => add('entry', null, { cropId, date: d(day), kind, ...r });
    E('c1', -18, 'harvest', { grams: kg(64) }); E('c1', -13, 'harvest', { grams: kg(118) }); E('c1', -8, 'harvest', { grams: kg(142) }); E('c1', -3, 'harvest', { grams: kg(131) });
    E('c1', -48, 'other', { note: 'Stakes put up' }); E('c1', -30, 'fertilise', { note: 'Second top-dressing' });
    E('c3', -14, 'harvest', { grams: kg(28) }); E('c3', -10, 'harvest', { grams: kg(36) }); E('c3', -6, 'harvest', { grams: kg(41) }); E('c3', -2, 'harvest', { grams: kg(39) });
    E('c3', -1, 'spray', { product: 'Sample spray', dose: '2 ml per litre', waitDays: 4, note: 'Shoot borer' });
    E('c2', -22, 'fertilise', { note: 'First top-dressing' }); E('c2', -9, 'weed', { note: 'By hand' }); E('c4', -4, 'water', {});
    const S = (cropId, day, k, r, party, paid, charges) => { const c = charges || 0; add('money', null, { dir: 'in', category: 'Vegetable sale', cropId, date: d(day), grams: kg(k), rate: rs(r), charges: rs(c), amount: rs(k * r - c), party, mode: 'Cash', paid }); };
    S('c1', -18, 60, 24, 'Uzhavar Sandhai', true); S('c1', -13, 112, 26, 'Uzhavar Sandhai', true); S('c1', -8, 138, 22, 'Wholesale buyer', true, 240); S('c1', -3, 126, 25, 'Wholesale buyer', false, 220);
    S('c3', -14, 27, 38, 'Uzhavar Sandhai', true); S('c3', -10, 35, 40, 'Uzhavar Sandhai', true); S('c3', -6, 40, 36, 'Uzhavar Sandhai', true); S('c3', -2, 38, 42, 'Village shop', false);
    const X = (cropId, day, amount, category, party, note, paid = true, mode = 'Cash') => add('money', null, { dir: 'out', category, cropId, date: d(day), amount: rs(amount), party, note, mode, paid });
    X('c1', -79, 2400, 'Seeds and plants', 'Nursery', 'Tomato seedlings'); X('c2', -53, 2100, 'Seeds and plants', 'Nursery', 'Chilli seedlings', true, 'UPI'); X('c3', -62, 950, 'Seeds and plants', 'Seed shop', ''); X('c4', -25, 5200, 'Seeds and plants', 'Onion seller', 'Seed bulbs');
    X('c1', -48, 1500, 'Labour', 'Two workers', 'Staking'); X('c1', -30, 1350, 'Fertiliser', 'Fertiliser shop', ''); X('c2', -22, 1150, 'Fertiliser', 'Fertiliser shop', ''); X('c2', -9, 1200, 'Labour', 'Three workers', 'Weeding');
    X('c1', -13, 600, 'Labour', 'Picking team', ''); X('c1', -8, 700, 'Labour', 'Picking team', ''); X('c1', -3, 700, 'Labour', 'Picking team', ''); X('c3', -6, 500, 'Labour', 'Picking team', ''); X('c3', -1, 680, 'Sprays', 'Fertiliser shop', '', false);
    X(null, -35, 850, 'Tools and repairs', 'Pump mechanic', 'Well pump seal'); X(null, -12, 420, 'Transport', 'Auto driver', 'To market', true, 'UPI'); X(null, -5, 380, 'Transport', 'Auto driver', 'To market');
    const T = (title, day, r) => add('task', null, { title, due: d(day), ...r });
    T('Water the onion bed', 0, { cropId: 'c4', kind: 'water', repeat: 'd2', time: '06:30', who: 'Morning worker' });
    T('Collect money from the wholesale buyer', -1, { kind: '', important: true, note: 'Tomato, last sale' });
    T('Pick tomato', 1, { cropId: 'c1', kind: 'harvest', repeat: 'd3', who: 'Picking team' });
    T('Weed the onion bed', 3, { cropId: 'c4', kind: 'weed' });
    T('Second top-dressing for chilli', 8, { cropId: 'c2', kind: 'fertilise' });
    T('Service the well pump', 12, { repeat: 'm1', anchorDay: +d(12).slice(8) });
    T('Buy crates', -2, { doneOn: d(-2) });
    return L;
  };
})(globalThis.Farm = globalThis.Farm || {});
