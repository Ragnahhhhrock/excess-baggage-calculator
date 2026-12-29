import test from 'node:test'; import assert from 'node:assert/strict';
import { CITIES, fares, best, splits, anywhere, pieces, quoteKey, toAud, fromAud } from '../public/fares.js';
const s = (o = {}) => ({ kg: 20, pay: 'pre', fx: 1.5, quotes: {}, ...o }), fee = (a, o, d, t) => fares(o, d, s(t)).find((f) => f.a === a);
test('known fees', () => {
  assert.equal(fee('QF', 'PER', 'LHR').hi, 4 * 294);
  assert.equal(fee('QF', 'PER', 'LHR', { pay: 'air' }).hi, 20 * 84);
  assert.equal(fee('QF', 'PER', 'SYD').hi, 80.5);
  assert.equal(fee('JQ', 'PER', 'SYD', { pay: 'air', kg: 25 }).hi, 120 + 5 * 30);
  assert.equal(fee('SQ', 'PER', 'SIN').hi, 20 * 20 * .75 * 1.5);
  assert.equal(fee('JQ', 'PER', 'SYD', { kg: 41 }).no, 1);
});
test('bags are split the cheapest way', () => {
  assert.deepEqual(pieces(23, 100, 50), { v: 100, n: 1, h: 0 });
  assert.deepEqual(pieces(30, 100, 50), { v: 150, n: 1, h: 1 });
  assert.deepEqual(pieces(30, 100, 150), { v: 200, n: 2, h: 0 });
  assert.equal(pieces(50, 100, 50, 1), null);
});
test('every route, weight and payment time gives sane fees, cheapest first', () => {
  for (const o in CITIES) for (const d in CITIES) if (o !== d) for (const kg of [5, 23, 24, 32, 33, 46, 50]) for (const pay of ['pre', 'air']) {
    const L = fares(o, d, s({ kg, pay })), P = L.filter((f) => f.hi);
    for (const f of L) assert.ok(f.un || (f.lo > 0 && f.lo <= f.hi && Number.isFinite(f.hi) && !/undefined|NaN/.test(f.n)), `${f.a} ${o}-${d} ${kg} ${pay} ${JSON.stringify(f)}`);
    for (const f of L) if (f.un) assert.doesNotMatch(f.un, /undefined/);
    assert.deepEqual(P.map((f) => f.hi), P.map((f) => f.hi).sort((a, b) => a - b));
  }
});
test('own quotes replace the published fee', () => {
  const quotes = { [quoteKey('JQ', 'PER', 'SYD', 20, 'pre')]: 10 }; assert.equal(best('PER', 'SYD', s({ quotes })).a, 'JQ');
});
test('splits and anywhere are sorted and add up', () => {
  const R = splits('PER', 'LHR', s()); assert.ok(R.length); for (const r of R) assert.equal(r.t, r.x.hi + r.y.hi);
  assert.ok(R.every((r, i) => !i || R[i - 1].t <= r.t)); assert.ok(anywhere('PER', s()).length > 10);
});
test('currency round trip', () => { for (const c of ['AUD', 'USD', 'SGD']) assert.ok(Math.abs(fromAud(toAud(50, c, 1.5), c, 1.5) - 50) < 1e-9); });
