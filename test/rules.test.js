const { test } = require('node:test');
const eq = require('node:assert/strict');
require('../www/js/core.js');
const F = globalThis.Farm;
F.today = () => '2026-12-31';

test('dates', () => {
  eq.equal(F.addDays('2026-12-31', 1), '2027-01-01');
  eq.equal(F.addDays('2028-02-28', 1), '2028-02-29');
  eq.equal(F.addMonths('2027-01-31', 1), '2027-02-28');
  eq.equal(F.addMonths('2027-02-28', 1, 31), '2027-03-31');
  eq.equal(F.addMonths('2026-12-15', -12), '2025-12-15');
  eq.equal(F.daysBetween('2026-12-01', '2027-01-01'), 31);
  eq.equal(F.isDate('2027-02-29'), false); eq.equal(F.isDate(''), false); eq.equal(F.isDate(null), false);
  eq.deepEqual(F.monthRange('2027-02'), { from: '2027-02-01', to: '2027-02-28' });
  eq.equal(F.fmtDay('2026-12-31'), 'Thu 31 Dec'); eq.equal(F.fmtDate('2027-01-02'), '2 Jan'); eq.equal(F.fmtDate('2027-12-02'), '2 Dec 2027');
});
test('farm year runs April to March', () => {
  eq.equal(F.farmYear('2027-03-31').label, '2026-27'); eq.equal(F.farmYear('2027-04-01').from, '2027-04-01');
  eq.equal(F.farmYear('2099-05-01').label, '2099-00');
});
test('rupees and weights', () => {
  eq.equal(F.parseRs('1,20,000.50'), 12000050); eq.equal(F.parseRs('₹ 45'), 4500); eq.equal(F.parseRs('0.1'), 10);
  for (const x of ['', 'abc', '-5', '1.2.3', '1e5', null]) eq.equal(F.parseRs(x), null);
  eq.equal(F.fmtRs(12345678900), '₹12,34,56,789'); eq.equal(F.fmtRs(100000), '₹1,000'); eq.equal(F.fmtRs(9999900), '₹99,999'); eq.equal(F.fmtRs(10000000), '₹1,00,000');
  eq.equal(F.fmtRs(-1205), '−₹12.05'); eq.equal(F.fmtRs(0), '₹0');
  eq.equal(F.fmtKg(42500), '42.5 kg'); eq.equal(F.fmtKg(1250005), '1,250.005 kg');
  eq.equal(F.saleGross(F.parseKg('12.345'), F.parseRs('33.33')), 41146);
});
test('spray waiting time', () => {
  const e = [{ cropId: 'a', kind: 'spray', date: '2026-12-30', waitDays: 5, product: 'X' }, { cropId: 'a', kind: 'spray', date: '2026-12-31', waitDays: 1, product: 'Y' }];
  eq.equal(F.sprayBlocks('a', e, '2026-12-31').date, '2027-01-04');
  eq.equal(F.sprayBlocks('a', e, '2027-01-04'), null);
  eq.equal(F.sprayBlocks('a', e, '2026-12-29'), null, 'a picking before the spray is not blocked');
  eq.equal(F.sprayBlocks('b', e, '2026-12-31'), null);
});
test('repeats', () => {
  const t = (repeat, due, anchorDay) => ({ repeat, due, anchorDay });
  eq.equal(F.nextDue(t('d2', '2026-12-20'), '2026-12-31'), '2027-01-02', 'watering counts from the day it was done');
  eq.equal(F.nextDue(t('w1', '2026-12-28'), '2026-12-31'), '2027-01-04');
  eq.equal(F.nextDue(t('w1', '2026-12-01'), '2026-12-31'), '2027-01-05', 'missed weeks are skipped');
  eq.equal(F.nextDue(t('w1', '2027-01-05'), '2026-12-31'), '2027-01-12', 'done early');
  eq.equal(F.nextDue(t('m1', '2027-01-31', 31), '2027-01-31'), '2027-02-28');
  eq.equal(F.nextDue(t('m1', '2027-02-28', 31), '2027-02-28'), '2027-03-31');
  eq.equal(F.nextDue(t('', '2026-12-31'), '2026-12-31'), null);
});
test('totals, dues and crop profit', () => {
  const m = [{ dir: 'in', amount: 300000, date: '2026-12-10', cropId: 'a', grams: 100000, paid: true, category: 'Vegetable sale' }, { dir: 'in', amount: 100000, date: '2026-12-31', cropId: 'a', grams: 40000, paid: false, category: 'Vegetable sale' },
    { dir: 'out', amount: 150000, date: '2026-12-01', cropId: 'a', paid: true, category: 'Labour' }, { dir: 'out', amount: 50000, date: '2026-11-30', cropId: null, paid: false, category: 'Transport' }];
  eq.deepEqual(F.totals(m, F.monthRange('2026-12')), { income: 400000, spent: 150000, left: 250000, count: 3 });
  const d = F.dues(m); eq.equal(d.collectTotal, 100000); eq.equal(d.payTotal, 50000);
  eq.equal(F.sharedCosts(m), 50000); eq.equal(F.months(m, '2026-12', 6)[4].spent, 50000);
  const s = F.cropStats({ id: 'a' }, [{ cropId: 'a', kind: 'harvest', grams: 150000 }], m, { cents: 25 });
  eq.equal(s.costPerKg, 1000); eq.equal(s.pricePerKg, 2857); eq.equal(s.perCent, 6000); eq.equal(s.left, 250000);
  eq.equal(F.cropStats({ id: 'z' }, [], m).costPerKg, null);
});
test('crop plan and stage', () => {
  eq.deepEqual(F.planFor('Green chilli', '2026-12-31').map(t => t.due), ['2027-01-30', '2027-03-01', '2027-03-11', '2027-03-31']);
  eq.deepEqual(F.planFor('Brinjal', '2026-12-31'), []);
  eq.equal(F.cropStage({ id: 'a', startDate: '2027-01-02' }, []).key, 'planned');
  eq.equal(F.cropStage({ id: 'a', startDate: '2026-10-01', firstHarvest: '2026-12-01' }, []).key, 'ready');
});
test('backup is checked before it is used', () => {
  const ok = { id: 'a', type: 'money', dir: 'in', amount: 5, date: '2026-12-31', updatedAt: 1 };
  eq.equal(F.readBackup(F.makeBackup([ok])).records.length, 1);
  for (const x of ['', '{', '{}', '[]', '{"app":"farm-manager","format":1}', '{"app":"farm-manager","format":2,"records":[]}',
    F.makeBackup([{ ...ok, amount: 1.5 }]), F.makeBackup([{ ...ok, date: 'x' }]), F.makeBackup([{ ...ok, id: '"><img>' }]), F.makeBackup([{ ...ok, type: 'zz' }])]) eq.throws(() => F.readBackup(x));
});
test('joining two phones: newest change wins, deletes stay deleted', () => {
  const mine = [{ id: 'a', updatedAt: 5 }, { id: 'b', updatedAt: 9, deleted: true }], theirs = [{ id: 'a', updatedAt: 6, x: 1 }, { id: 'b', updatedAt: 2 }, { id: 'c', updatedAt: 1 }];
  eq.deepEqual(F.mergeChanges(mine, theirs).map(r => r.id), ['a', 'c']);
});
test('spreadsheet file', () => {
  const c = F.moneyCsv([{ dir: 'out', date: '2026-12-31', category: 'Labour', amount: 125050, party: '=HYPERLINK("x")', note: 'two, men', paid: true, mode: 'Cash' }], () => '');
  const l = c.split('\r\n')[1];
  eq.ok(l.includes('1250.50')); eq.ok(l.includes(`"'=HYPERLINK(""x"")"`)); eq.ok(l.includes('"two, men"')); eq.ok(l.includes('Whole farm'));
});
test('day list to send', () => {
  const x = F.taskListText([{ title: 'Water', due: '2026-12-31', time: '06:30', who: 'Ravi', cropId: 'c' }, { title: 'Late one', due: '2026-12-29' }, { title: 'Later', due: '2027-01-05' }], id => id ? 'Tomato' : '');
  eq.equal(x, 'Farm work for Thu 31 Dec\n\n1. Late one\n2. Water at 06:30 (Tomato) - Ravi');
});
test('release numbers agree', () => {
  const fs = require('fs'), p = f => fs.readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  eq.equal(p('www/sw.js').match(/VERSION = '([^']+)'/)[1], F.VERSION); eq.equal(JSON.parse(p('package.json')).version, F.VERSION);
  for (const f of p('www/sw.js').match(/FILES = \[([^\]]+)/)[1].match(/'[^']+'/g).map(x => x.slice(1, -1)).filter(x => x !== './')) eq.ok(fs.existsSync(require('path').join(__dirname, '..', 'www', f)), f);
  for (const m of p('www/index.html').matchAll(/(?:src|href)="([^"]+)"/g)) eq.ok(p('www/sw.js').includes(`'${m[1]}'`), m[1] + ' is kept offline');
});
