// Checks the running app on a phone and a desktop, including the Analytics events. Needs Playwright. Run: npm run e2e
import { createRequire } from 'node:module'; import { spawn, execSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import assert from 'node:assert/strict';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const U = 'http://localhost:8799', out = process.env.SHOTS || '/tmp/shots'; mkdirSync(out, { recursive: true });
const srv = spawn('npx', ['wrangler', 'dev', '--port', '8799', '--var', 'GA_ID:G-TEST12345'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-srv.pid); } catch { /* already gone */ } };
try {
  for (let i = 0; ; i++) { try { if ((await fetch(U)).ok) break; } catch { /* starting */ } if (i > 60) throw Error('server did not start'); await new Promise((r) => setTimeout(r, 500)); }
  const h = (await fetch(U)).headers; assert.match(h.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal((await fetch(U + '/nope')).status, 404); assert.equal((await fetch(U + '/privacy')).status, 200);
  for (const f of ['/robots.txt', '/sitemap.xml', '/site.webmanifest', '/og-image.png', '/og-square.png', '/icon-192.png', '/favicon.ico', '/apple-touch-icon.png', '/sw.js']) assert.equal((await fetch(U + f)).status, 200, f);
  const b = await pw.chromium.launch();
  await Promise.all([['phone', { ...pw.devices['iPhone 13'], defaultBrowserType: undefined }], ['small', { viewport: { width: 320, height: 568 }, hasTouch: true }], ['desktop', { viewport: { width: 1280, height: 800 } }], ['dark', { ...pw.devices['iPhone 13'], defaultBrowserType: undefined, colorScheme: 'dark' }]].map(async ([name, o]) => {
    const ctx = await b.newContext(o), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await ctx.route('**://www.googletagmanager.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await ctx.route('**://sea.marcusholmes.me/**', (r) => r.fulfill({ contentType: 'image/gif', body: '' }));
    await ctx.route('**://www.qantas.com/**', (r) => r.fulfill({ body: 'ok' }));
    const events = () => p.evaluate(() => (window.dataLayer || []).filter((a) => a[0] === 'event').map((a) => [a[1], a[2]]));
    const wide = async (w) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: ${w} is wider than the screen`);
    await p.goto(U);
    const shown = () => p.$$eval('.type i', (x) => x.map((i) => +getComputedStyle(i).opacity)), first = await shown(); await p.waitForTimeout(400); const next = await shown();
    assert.ok(first.length > 40 && first.includes(0), 'header starts hidden'); assert.ok(next.filter(Boolean).length > first.filter(Boolean).length && next.includes(0), 'header types in'); assert.deepEqual([...next].sort((a, b) => b - a), next, 'in order');
    await p.screenshot({ path: `${out}/${name}-typing.png` }); await p.waitForTimeout(2200); assert.equal(await p.locator('.type i').count(), 0); assert.equal(await p.textContent('h1'), 'Excess baggage calculator');
    await p.waitForSelector('.big'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${name}-airlines.png` }); await wide('airlines');
    await p.waitForTimeout(1200); assert.deepEqual(await events(), [], 'nothing is sent before a change');
    for (let i = 0; i < 5; i++) await p.click('#more');
    assert.equal(await p.textContent('#kgo'), '25 kg extra'); await p.waitForTimeout(1300);
    let e = await events(); assert.equal(e.length, 1); assert.equal(e[0][0], 'calculate_fee');
    assert.deepEqual(Object.keys(e[0][1]).sort(), ['airline', 'cheapest_fee_aud', 'destination', 'extra_kg', 'origin', 'payment_timing']); assert.equal(e[0][1].extra_kg, 25);
    const [tab] = await Promise.all([ctx.waitForEvent('page'), p.click('[data-check=QF]')]); await tab.close();
    e = await events(); assert.deepEqual(e[1], ['check_airline_fee', { origin: 'PER', destination: 'LHR', payment_timing: 'before_flying', extra_kg: 25, airline: 'QF' }]);
    await p.click('[data-view=split]'); await p.waitForSelector('#split .leg'); await wide('split'); await p.screenshot({ path: `${out}/${name}-split.png` });
    await p.click('[data-view=any]'); await wide('anywhere'); await p.screenshot({ path: `${out}/${name}-anywhere.png` });
    assert.deepEqual((await events()).slice(2).map((x) => x[1].view_name), ['split_trip', 'anywhere']);
    await p.click('[data-d=SYD]'); assert.equal(await p.textContent('#dc'), 'SYD'); await p.fill('#q-JQ', '45'); await p.click('form[data-a=JQ] button');
    assert.match(await p.textContent('#win'), /Jetstar.*A\$45/s); assert.equal((await events()).at(-1)[0], 'add_quote');
    await p.reload(); assert.match(await p.textContent('#win'), /A\$45/, 'quotes are remembered'); await p.click('[data-rm]'); assert.doesNotMatch(await p.textContent('#win'), /A\$45/);
    await p.selectOption('#from', 'SYD'); assert.equal(await p.textContent('#dc'), 'PER', 'picking the same city swaps them');
    await p.goto(U + '/?from=SIN&to=HKG&kg=12&pay=airport'); assert.equal(await p.textContent('#oc'), 'SIN'); assert.equal(await p.textContent('#kgo'), '12 kg extra'); assert.equal(await p.getAttribute('[data-pay=air]', 'aria-pressed'), 'true');
    const small = await p.$$eval('button,select,input,.check', (els) => els.filter((x) => x.offsetParent && x.getBoundingClientRect().height < 43).map((x) => x.outerHTML.slice(0, 90))); assert.deepEqual(small, [], `${name}: tap targets under 44px`);
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}-footer.png` });
    assert.equal(await p.locator('footer a[href="https://malgordon.com"]').isVisible(), true);
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500); await ctx.setOffline(true); await p.goto(U + '/?from=PER&to=DPS&kg=9'); assert.equal(await p.textContent('#dc'), 'DPS', 'opens offline'); await ctx.setOffline(false);
    assert.deepEqual(errs.filter((x) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(x)), [], name); await ctx.close(); console.log('ok', name);
  }));
  { const p = await b.newPage({ reducedMotion: 'reduce' }); await p.goto(U); assert.equal(await p.locator('.type i').count(), 0, 'no typing with reduced motion'); assert.equal(await p.$eval('h1', (x) => getComputedStyle(x).opacity), '1'); console.log('ok reduced motion'); }
  await b.close();
} finally { stop(); }
