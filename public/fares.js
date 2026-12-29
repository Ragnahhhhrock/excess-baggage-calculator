// Fee rules read from each airline's website on 27 December 2026. No page code in here, so it can be tested on its own.
// A fee is { lo, hi, n } in AUD with a note, or { un } when it can't be priced (no: 1 means the airline won't sell it).
export const CITIES = Object.fromEntries([
  // code, name, region, lat, lon
  ['PER', 'Perth', 'au', -31.9, 116], ['SYD', 'Sydney', 'au', -33.9, 151.2], ['MEL', 'Melbourne', 'au', -37.7, 144.8], ['BNE', 'Brisbane', 'au', -27.4, 153.1], ['ADL', 'Adelaide', 'au', -34.9, 138.5],
  ['AKL', 'Auckland', 'nz', -37, 174.8], ['NAN', 'Nadi', 'pac', -17.8, 177.4], ['DPS', 'Bali', 'sea', -8.7, 115.2], ['SIN', 'Singapore', 'sin', 1.4, 104], ['BKK', 'Bangkok', 'sea', 13.7, 100.7],
  ['HKG', 'Hong Kong', 'hk', 22.3, 113.9], ['NRT', 'Tokyo', 'jp', 35.8, 140.4], ['DEL', 'Delhi', 'ind', 28.6, 77.1], ['DXB', 'Dubai', 'ae', 25.3, 55.4], ['DOH', 'Doha', 'qa', 25.3, 51.6],
  ['LHR', 'London', 'eur', 51.5, -.5], ['CDG', 'Paris', 'eur', 49, 2.5], ['JNB', 'Johannesburg', 'afr', -26.1, 28.2], ['LAX', 'Los Angeles', 'us', 33.9, -118.4], ['JFK', 'New York', 'us', 40.6, -73.8],
].map(([c, n, g, a, o]) => [c, { c, n, g, a, o }]));

export const AIRLINES = {
  QF: ['Qantas', 'https://www.qantas.com/au/en/travel-info/baggage/additional-baggage.html'],
  VA: ['Virgin Australia', 'https://www.virginaustralia.com/au/en/plan/baggage/checked-baggage'],
  JQ: ['Jetstar', 'https://www.jetstar.com/au/en/help/excess-baggage-charges-at-the-airport'],
  SQ: ['Singapore Airlines', 'https://www.singaporeair.com/en_UK/travel-info/baggage/additional-baggage-charges/'],
  EK: ['Emirates', 'https://www.emirates.com/au/english/before-you-fly/baggage/purchase-additional-baggage-allowance'],
  CX: ['Cathay Pacific', 'https://www.cathaypacific.com/cx/en_AU/baggage/extra-baggage-charges.html'],
  QR: ['Qatar Airways', 'https://www.qatarairways.com/en-au/baggage/excess.html'],
};

export const SGD = .8464; // SGD per AUD
export const toAud = (v, cur, fx) => cur === 'USD' ? v * fx : cur === 'SGD' ? v / SGD : v;
export const fromAud = (v, cur, fx) => cur === 'USD' ? v / fx : cur === 'SGD' ? v * SGD : v;

const km = (p, q) => { const r = Math.PI / 180, h = Math.sin((q.a - p.a) * r / 2) ** 2 + Math.cos(p.a * r) * Math.cos(q.a * r) * Math.sin((q.o - p.o) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const via = (o, h, d) => (km(o, h) + km(h, d)) / km(o, d) <= 1.45;
const hub = (o, d, h, no = '') => !no.includes(o.c) && !no.includes(d.c) && !(o.g === 'au' && d.g === 'au') && (o.c === h || d.c === h || via(o, CITIES[h], d));
const by5 = (k) => Math.ceil(k / 5) * 5;
// Cheapest mix of bags: up to 23 kg each, or up to 32 kg with a heavy fee
export const pieces = (kg, p, heavy, cap = 5) => {
  let b = null;
  for (let n = Math.ceil(kg / 32); n <= cap; n++) {
    const h = Math.max(0, Math.ceil((kg - 23 * n) / 9)); if (h > n) continue;
    const v = n * p + h * heavy; if (!b || v < b.v) b = { v, n, h };
  }
  return b;
};
const bags = (b) => b.n + (b.n > 1 ? ' bags' : ' bag') + (b.h ? `, ${b.h} over 23 kg with a heavy fee` : ' up to 23 kg' + (b.n > 1 ? ' each' : ''));
const other = (o, d, g) => o.g === g ? d.g : d.g === g ? o.g : null;
const asia = ['sea', 'sin', 'hk', 'jp', 'ind'];

const RULES = {
  QF(o, d, kg, pre, aud) {
    const x = other(o, d, 'au');
    if (o.g === 'au' && d.g === 'au') { const b = pieces(kg, pre ? 80.5 : 161, 64); return b && { lo: b.v, hi: b.v, n: bags(b) }; }
    if (x === 'us') { const n = Math.ceil(kg / 32), out = o.g === 'au', p = out ? (pre ? 236 : 315) : (pre ? 158 : 210), v = aud(n * p, out ? 'AUD' : 'USD'); return { lo: v, hi: v, n: n + (n > 1 ? ' bags' : ' bag') + ' up to 32 kg' + (n > 1 ? ' each' : '') }; }
    let r = ['nz', 'pac'].includes(x) ? [74, 21] : asia.includes(x) ? [129, 37] : ['eur', 'afr'].includes(x) ? [294, 84] : null;
    if ([o.c, d.c].sort().join() === 'LHR,SIN') r = [221, 63];
    if (!r) return null;
    const v = pre ? by5(kg) / 5 * r[0] : kg * r[1];
    return { lo: v, hi: v, n: pre ? `A$${r[0]} per 5 kg block` : `A$${r[1]} per kg` };
  },
  VA(o, d, kg, pre) {
    const dom = o.g === 'au' && d.g === 'au', x = other(o, d, 'au'); if (!dom && !(x && /DPS|NAN/.test(o.c + d.c))) return null;
    const [l, h] = dom ? (pre ? [67, 107] : [120, 170]) : (pre ? [87, 107] : [170, 170]), w = dom ? 65 : 110, cap = pre ? 2 : 5, a = pieces(kg, l, w, cap), b = pieces(kg, h, w, cap);
    return a && { lo: a.v, hi: b.v, n: bags(b) + (l < h ? dom ? '; varies by route and date' : '; cheapest when added while booking' : '') };
  },
  JQ(o, d, kg, pre, aud) {
    const dom = o.g === 'au' && d.g === 'au', x = other(o, d, 'au'); if (!dom && !(x && /AKL|NAN|DPS|SIN|BKK|NRT/.test(o.c + d.c))) return null;
    if (kg > 40) return { un: 'Sells at most 40 kg per passenger', no: 1 };
    if (pre) return { un: 'Online price depends on the flight. Look it up and add it here' };
    if (o.g === 'au' || o.c === 'SIN') {
      const [f, k] = dom ? [120, 30] : [170, 50], c = o.c === 'SIN' ? 'SGD' : 'AUD', s = c === 'SGD' ? 'S$' : 'A$', v = aud(f + k * Math.max(0, kg - 20), c);
      return { lo: v, hi: v, n: `First 20 kg ${s}${f}, then ${s}${k} per kg. Already bought a bag? Every kilo over costs ${s}${k}` };
    }
    return { un: ({ AKL: 'NZ$170 for the first 20 kg, then NZ$50 per kg.', NAN: 'FJ$260 for the first 20 kg, then FJ$75 per kg.', DPS: 'Rp1,850,000 for the first 20 kg, then Rp550,000 per kg.', BKK: '฿3,600 for the first 20 kg, then ฿1,190 per kg.', NRT: '¥17,250 for the first 20 kg, then ¥5,600 per kg.' })[o.c] + ' Add it here in your currency' };
  },
  SQ(o, d, kg, pre, aud) {
    if (!hub(o, d, 'SIN', 'NAN DOH')) return null;
    const u = other(o, d, 'us');
    if (u) { if (u === 'us') return null; const [p, h] = u === 'jp' ? [150, 100] : u === 'sin' ? [200, 150] : ['sea', 'au', 'nz', 'ind'].includes(u) ? [250, 200] : [350, 225], b = pieces(kg, p, h), v = aud(b.v, 'USD'); return { lo: v, hi: v, n: bags(b) + (pre ? '; standard rate, online may be less' : '') }; }
    const z = { sin: 0, sea: 1, hk: 2, jp: 2, au: 3, nz: 3, ind: 3, ae: 3, eur: 4, afr: 4 }, a = z[o.g], b = z[d.g];
    const r = a && b ? 20 + 5 * (a + b - 2) : 10 + 5 * (a + b - 1), v = aud(pre ? by5(kg) * r * .75 : kg * r, 'USD');
    return { lo: v, hi: v, n: pre ? `US$${(r * .75).toFixed(2)} per kg, 25% off when bought over 48 hours ahead` : `US$${r} per kg` };
  },
  EK(o, d, kg, pre, aud) {
    if (!hub(o, d, 'DXB', 'NAN DOH')) return null;
    const g = (x) => ({ au: 'A', nz: 'A', sea: 'F', sin: 'F', hk: 'F', jp: 'F', ind: 'S', ae: 'M', eur: 'E', afr: 'Z', us: 'U' })[x], k = g(o.g), l = g(d.g); let p;
    if (k === 'U' || l === 'U') p = ({ M: 225, S: 250, Z: 250, F: 325, E: 200, A: 350, U: 125 })[k === 'U' ? l : k];
    else if (k === 'Z' || l === 'Z') p = ({ F: 300, A: 300 })[k === 'Z' ? l : k] || 250;
    if (p) { const b = pieces(kg, p, 75), v = aud(b.v, 'USD'); return { lo: v, hi: v, n: bags(b) + (pre ? '; airport rate, some routes cheaper online' : '') }; }
    const m = { M: { M: 15, F: 25, E: 25, A: 40 }, F: { M: 25, F: 15, E: 30, A: 30 }, E: { M: 25, F: 30, E: 40, A: 50 }, A: { M: 40, F: 30, E: 50, A: 15 } }, n = (x) => x === 'S' ? 'M' : x, r = m[n(k)][n(l)], v = aud((pre ? by5(kg) : kg) * r, 'USD');
    return { lo: pre ? v * .55 : v, hi: v, n: pre ? `US$${r} per kg at the airport; up to 45% less online` : `US$${r} per kg` };
  },
  CX(o, d, kg, pre, aud) {
    if (!hub(o, d, 'HKG', 'NAN DOH ADL') || [o.c, d.c].sort().join() === 'AKL,HKG') return null;
    const z = { hk: 0, sea: 1, sin: 1, jp: 1, ind: 2, ae: 2, au: 3, nz: 3, eur: 3, afr: 3, us: 4 }, a = z[o.g], b = z[d.g];
    const p = [[0, 100, 130, 150, 200], [100, 120, 150, 170, 210], [130, 150, 170, 200, 230], [150, 170, 200, 220, 250], [200, 210, 230, 250, 260]][a][b], h = [[0, 60, 100, 130, 150], [60, 80, 100, 130, 150], [100, 100, 100, 150, 150], [130, 130, 150, 150, 150], [150, 150, 150, 150, 150]][a][b], x = pieces(kg, p, h), v = aud(x.v, 'USD');
    return { lo: pre ? v * .9 : v, hi: v, n: bags(x) + (pre ? '; up to 10% off online on some routes' : '') + '. Tax may be added' };
  },
  QR(o, d, kg, pre, aud) {
    if (!hub(o, d, 'DOH', 'NAN') || o.g === 'us' || d.g === 'us' || o.g === 'afr' || d.g === 'afr') return null;
    const t = { eur: { ind: 40, sea: 40, sin: 40, hk: 40, jp: 50, au: 60, nz: 60, ae: 25, qa: 30 }, ind: { eur: 40, sea: 40, sin: 40, hk: 40, jp: 55, au: 60, nz: 60, ae: 30, qa: 30 } }, r = (t[o.g] || {})[d.g] || (t[d.g] || {})[o.g];
    if (!r) return { un: 'We could not confirm this rate. Look it up and add it here' };
    const v = aud(kg * r, 'USD'); return { lo: v, hi: v, n: `US$${r} per kg` + (pre ? ' at the airport; less online, discount not published' : '') };
  },
};

export const quoteKey = (a, o, d, kg, pay) => [a, o, d, kg, pay].join();
// s: { kg, pay: 'pre' | 'air', fx: AUD per USD, quotes: { quoteKey: AUD } }. Cheapest first, unpriced last.
export const fares = (o, d, s) => Object.keys(AIRLINES).flatMap((a) => {
  const f = RULES[a](CITIES[o], CITIES[d], s.kg, s.pay === 'pre', (v, c) => toAud(v, c, s.fx)); if (!f) return [];
  const q = s.quotes?.[quoteKey(a, o, d, s.kg, s.pay)];
  return [q ? { a, lo: q, hi: q, n: 'Your own quote', own: 1 } : { a, ...f }];
}).sort((x, y) => (x.hi ?? 1e9) - (y.hi ?? 1e9));
export const best = (o, d, s) => fares(o, d, s).find((f) => f.hi);
export const splits = (o, d, s) => Object.keys(CITIES).filter((h) => h !== o && h !== d && via(CITIES[o], CITIES[h], CITIES[d]))
  .map((h) => { const x = best(o, h, s), y = best(h, d, s); return x && y && { h, x, y, t: x.hi + y.hi }; }).filter(Boolean).sort((a, b) => a.t - b.t);
export const anywhere = (o, s) => Object.keys(CITIES).filter((d) => d !== o).map((d) => ({ d, f: best(o, d, s) })).filter((r) => r.f).sort((a, b) => a.f.hi - b.f.hi);
