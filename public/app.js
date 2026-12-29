import { CITIES as C, AIRLINES as A, toAud, fromAud, quoteKey, fares, best, splits, anywhere } from '/fares.js';
const $ = (i) => document.getElementById(i), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const VIEWS = { route: 'airlines', split: 'split_trip', any: 'anywhere' };
let S = { o: 'PER', d: 'LHR', kg: 20, pay: 'pre', view: 'route', cur: 'AUD', fx: 1.54, quotes: {} };
const okKg = (n) => Number.isInteger(n) && n >= 5 && n <= 50;
try {
  const s = JSON.parse(localStorage.bagfares || '{}');
  if (C[s.o] && C[s.d] && s.o !== s.d && okKg(s.kg)) S = { ...S, ...s, view: 'route' };
} catch { /* private mode or old data: start fresh */ }
{ // A shared link: /?from=PER&to=LHR&kg=20&pay=airport
  const p = new URLSearchParams(location.search), o = p.get('from'), d = p.get('to'), kg = Number(p.get('kg'));
  if (C[o] && C[d] && o !== d) { S.o = o; S.d = d; if (okKg(kg)) S.kg = kg; if (p.has('pay')) S.pay = p.get('pay') === 'airport' ? 'air' : 'pre'; }
}
const save = () => { try { localStorage.bagfares = JSON.stringify(S); } catch { /* nothing to do */ } };
const show = (v) => ({ AUD: 'A$', USD: 'US$', SGD: 'S$' })[S.cur] + Math.round(fromAud(v, S.cur, S.fx)).toLocaleString('en-AU');
const price = (f) => Math.round(f.lo) < Math.round(f.hi) ? show(f.lo) + ' to ' + show(f.hi) : show(f.hi);

// Google Analytics events. Does nothing unless the Worker added the tag (GA_ID set).
function track() { if (document.querySelector('meta[name="ga-id"]')) (window.dataLayer ||= []).push(arguments); }
const trip = () => ({ origin: S.o, destination: S.d, payment_timing: S.pay === 'pre' ? 'before_flying' : 'at_airport', extra_kg: S.kg });
let timer, sent;
function settled() { // one calculate_fee a second after the last change, not one per slider step
  clearTimeout(timer);
  timer = setTimeout(() => {
    const t = trip(), k = JSON.stringify(t); if (k === sent) return; sent = k;
    const b = best(S.o, S.d, S); track('event', 'calculate_fee', { ...t, airline: b ? b.a : 'none', ...(b && { cheapest_fee_aud: Math.round(b.hi) }) });
  }, 1000);
}

function drawBags() {
  const n = Math.ceil(S.kg / 23), w = S.kg / n, out = []; let base = 166;
  for (let i = 0; i < Math.min(n, 3); i++) {
    const h = 34 + w * 1.1, y = base - h, c = ['#17150c', '#0b57c4', '#c22f1d'][i]; base = y - 7;
    out.push(`<path d="M37 ${y + 1}v-6q0-4 4-4h14q4 0 4 4v6" fill="none" stroke="${c}" stroke-width="4"/><rect x="16" y="${y}" width="64" height="${h}" rx="7" fill="${c}"/><path d="M80 ${y + 7}v${h - 14}q0 7-7 7h-9v-${h}h9q7 0 7 7" fill="#000" opacity=".22"/><path d="M29 ${y + 9}v${h - 18}M41 ${y + 9}v${h - 18}M53 ${y + 9}v${h - 18}" stroke="#fff" opacity=".3" stroke-width="2.5" stroke-linecap="round"/>`);
  }
  $('bag').innerHTML = out.join('') + '<path d="M0 166h96v24H0z" fill="#17150c"/><path d="M0 178h96" stroke="#ffcb05" stroke-width="2" stroke-dasharray="14 10"/>';
}
function route() {
  const L = fares(S.o, S.d, S), P = L.filter((f) => f.hi), b = P[0], max = Math.max(1, ...P.map((f) => f.hi));
  const alt = b && best(S.o, S.d, { ...S, pay: S.pay === 'pre' ? 'air' : 'pre' }), rival = b && P.slice(1).find((f) => f.lo < b.hi);
  $('win').innerHTML = b ? `<p>Cheapest: ${A[b.a][0]}</p><p class="big">${price(b)}</p><p>${show(b.hi / S.kg)} per kg for ${S.kg} kg extra</p>`
    + (alt ? `<p class="mute">${S.pay === 'pre' ? 'Best price at the airport' : 'Best price before flying'}: ${price(alt)} with ${A[alt.a][0]}</p>` : '')
    + (rival ? `<p class="mute">${A[rival.a][0]} could be cheaper at the low end of its range.</p>` : '')
    : '<p class="big">No fee found</p><p>None of the seven airlines here publishes a fee we can price for this route. Try Split trip.</p>';
  $('list').innerHTML = L.map((f) => {
    const [n, u] = A[f.a], k = quoteKey(f.a, S.o, S.d, S.kg, S.pay);
    return `<div class="row"><div class="top"><span>${n}</span><span>${f.hi ? price(f) : f.no ? 'Not available' : 'Not priced'}</span></div>`
      + (f.hi ? `<div class="bar"><i style="width:${f.hi / max * 100}%"></i>${f.lo < f.hi - 1 ? `<i style="left:${f.lo / max * 100}%;width:${(f.hi - f.lo) / max * 100}%"></i>` : ''}</div>` : '')
      + `<p class="mute">${esc(f.n || f.un)}. <a class="check" href="${u}" data-check="${f.a}" target="_blank" rel="noopener" aria-label="Check fee with ${n}">Check fee</a></p>`
      + (f.un && !f.no ? `<form data-k="${k}" data-a="${f.a}"><input id="q-${f.a}" type="number" inputmode="decimal" min="1" step="any" required aria-label="${n} quote for ${S.kg} kg in ${S.cur}" placeholder="Quote for ${S.kg} kg, ${S.cur}"><button class="act">Add</button></form>` : '')
      + (f.own ? `<button class="link" data-rm="${k}">Remove quote</button>` : '') + '</div>';
  }).join('');
  const W = [5, 10, 15, 20, 25, 30, 40, 50].map((k) => [k, best(S.o, S.d, { ...S, kg: k })]), mx = Math.max(1, ...W.map((w) => w[1]?.hi || 0));
  $('steps').innerHTML = W.map(([k, f]) => `<button data-kg="${k}" aria-current="${k === S.kg}" aria-label="${k} kg, ${f ? price(f) + ' with ' + A[f.a][0] : 'no price'}">${f ? show(f.hi).replace(/^\D+/, '$') : '-'}<i style="height:${f ? 8 + f.hi / mx * 90 : 2}px"></i><b>${k}</b><br>${f ? f.a : ''}</button>`).join('');
}
function split() {
  const b = best(S.o, S.d, S), R = splits(S.o, S.d, S), r = R[0], win = r && (!b || r.t < b.hi * .98);
  $('split').innerHTML = `<h2>${!r ? 'No split found for this route' : win ? `Split in ${C[r.h].n} and pay ${b ? show(b.hi - r.t) + ' less' : show(r.t)}` : 'One ticket is cheaper for this bag'}</h2>`
    + `<p>${b ? `One ticket costs ${show(b.hi)} with ${A[b.a][0]}.` : 'We have no one-ticket fee for this route.'}${r ? ` The cheapest split costs ${show(r.t)}.` : ''}</p>`
    + R.slice(0, 4).map((r) => `<div class="leg"><b>Via ${C[r.h].n}</b><b>${show(r.t)}</b><span class="mute">${S.o} to ${r.h}, ${A[r.x.a][0]}</span><span class="mute">${show(r.x.hi)}</span><span class="mute">${r.h} to ${S.d}, ${A[r.y.a][0]}</span><span class="mute">${show(r.y.hi)}</span></div>`).join('')
    + (r ? '<p class="mute">Splitting means separate tickets. You collect and recheck your bags, may need a transit visa, and a missed connection is not covered. Compare the airfares too. Totals use the top of each price range.</p>' : '');
}
function any() {
  const R = anywhere(S.o, S), mx = Math.max(1, ...R.map((r) => r.f.hi));
  $('any').innerHTML = `<h2>Where ${S.kg} kg extra costs least from ${C[S.o].n}</h2><div>` + R.map((r) => `<button class="dest" data-d="${r.d}"><span class="top"><span>${C[r.d].n}</span><span>${show(r.f.hi)}</span></span><span class="bar"><i style="width:${r.f.hi / mx * 100}%"></i></span><span class="mute">${A[r.f.a][0]}</span></button>`).join('') + '</div><p class="mute">Shows the top of each price range. Tap a destination to compare airlines.</p>';
}
function draw() {
  const had = document.activeElement?.closest?.('#steps [data-kg]')?.dataset.kg;
  $('oc').textContent = S.o; $('on').textContent = C[S.o].n; $('dc').textContent = S.d; $('dn').textContent = C[S.d].n;
  $('from').value = S.o; $('to').value = S.d; $('kg').value = S.kg; $('kg').setAttribute('aria-valuetext', S.kg + ' kg extra'); $('kgo').textContent = S.kg + ' kg extra';
  $('less').disabled = S.kg <= 5; $('more').disabled = S.kg >= 50; $('cur').value = S.cur;
  if (document.activeElement !== $('fx')) $('fx').value = S.fx;
  document.querySelectorAll('[data-pay]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pay === S.pay));
  document.querySelectorAll('[data-view]').forEach((b) => { const on = b.dataset.view === S.view; if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); $(b.dataset.view).hidden = !on; });
  drawBags(); ({ route, split, any })[S.view](); save();
  if (had) document.querySelector(`#steps [data-kg="${had}"]`)?.focus();
}
const change = (o) => { Object.assign(S, o); draw(); settled(); };
let toastTimer; const toast = (t) => { $('toast').textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3000); };
async function share() {
  const url = `${location.origin}/?from=${S.o}&to=${S.d}&kg=${S.kg}&pay=${S.pay === 'pre' ? 'before' : 'airport'}`, b = best(S.o, S.d, S);
  const text = `${S.kg} kg of extra baggage, ${C[S.o].n} to ${C[S.d].n}` + (b ? `: from ${show(b.lo)} with ${A[b.a][0]}` : '');
  try { if (navigator.share) await navigator.share({ title: 'Excess Baggage Calculator', text, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } }
  catch (e) { if (e.name !== 'AbortError') toast('Could not share the link'); }
}

// Types the header in, one character at a time. Any change redraws the text in full, so it never gets in the way.
function typeIn() {
  const els = [...document.querySelectorAll('.type')], still = matchMedia('(prefers-reduced-motion: reduce)').matches; let n = 0;
  for (const el of els) {
    const text = el.textContent; el.classList.add('typing'); if (still) continue;
    el.innerHTML = [...text].map((c) => `<i style="--n:${n++}">${esc(c)}</i>`).join('');
    setTimeout(() => { if (el.querySelector('i')) el.textContent = text; }, n * 35 + 100); // back to plain text for screen readers
  }
}

$('from').innerHTML = $('to').innerHTML = Object.values(C).map((c) => `<option value="${c.c}">${c.n} (${c.c})</option>`).join('');
$('from').onchange = (e) => change({ o: e.target.value, d: e.target.value === S.d ? S.o : S.d });
$('to').onchange = (e) => change({ d: e.target.value, o: e.target.value === S.o ? S.d : S.o });
$('swap').onclick = () => change({ o: S.d, d: S.o });
$('kg').oninput = (e) => change({ kg: +e.target.value });
$('less').onclick = () => change({ kg: Math.max(5, S.kg - 1) });
$('more').onclick = () => change({ kg: Math.min(50, S.kg + 1) });
$('share').onclick = share;
$('cur').onchange = (e) => { S.cur = e.target.value; draw(); };
$('fx').oninput = (e) => { const v = +e.target.value; if (v >= .5 && v <= 3) { S.fx = v; draw(); } };
document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-check]'); if (link) return track('event', 'check_airline_fee', { ...trip(), airline: link.dataset.check });
  const x = e.target.closest('button')?.dataset; if (!x) return;
  if (x.pay) change({ pay: x.pay });
  else if (x.view) { if (x.view !== S.view) track('event', 'select_view', { view_name: VIEWS[x.view] }); S.view = x.view; draw(); if (scrollY > $('main').offsetTop) scrollTo(0, $('main').offsetTop); }
  else if (x.kg) change({ kg: +x.kg });
  else if (x.d) { change({ d: x.d, view: 'route' }); scrollTo(0, 0); }
  else if (x.rm) { delete S.quotes[x.rm]; draw(); }
});
document.addEventListener('submit', (e) => {
  e.preventDefault(); const v = +e.target.querySelector('input').value; if (!(v > 0)) return;
  S.quotes[e.target.dataset.k] = toAud(v, S.cur, S.fx); draw(); track('event', 'add_quote', { ...trip(), airline: e.target.dataset.a });
});
draw();
typeIn();
if (location.search) settled(); // opened from a shared trip
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
