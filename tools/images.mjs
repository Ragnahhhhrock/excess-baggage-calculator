// Draws the icons and share image into public/. Run from the repo root: node tools/images.mjs (needs Playwright)
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const b = await pw.chromium.launch(), icon = readFileSync('public/favicon.svg', 'utf8'), font = readFileSync('public/fonts/overpass-latin-wght-normal.woff2').toString('base64');
const shot = async (w, h, html, transparent) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>*{margin:0;box-sizing:border-box}svg{display:block}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); const s = await p.screenshot({ omitBackground: transparent }); await p.close(); return s; };
const square = icon.replace(' rx="14"', ''); // phones round the corners themselves
writeFileSync('public/icon-192.png', await shot(192, 192, icon, true)); writeFileSync('public/icon-512.png', await shot(512, 512, icon, true));
writeFileSync('public/apple-touch-icon.png', await shot(180, 180, square));
writeFileSync('public/icon-maskable-512.png', await shot(512, 512, `<div style="background:#ffcb05;padding:62px">${square}</div>`));
const png = await shot(32, 32, icon, true), ico = Buffer.alloc(22); ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4); ico[6] = 32; ico[7] = 32; ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12); ico.writeUInt32LE(png.length, 14); ico.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([ico, png]));
const bag = (y, h, c) => `<path d="M130 ${y + 2}v-20q0-14 14-14h72q14 0 14 14v20" fill="none" stroke="${c}" stroke-width="14"/><rect x="40" y="${y}" width="280" height="${h}" rx="22" fill="${c}"/><path d="M90 ${y + 28}v${h - 56}M150 ${y + 28}v${h - 56}M210 ${y + 28}v${h - 56}M270 ${y + 28}v${h - 56}" stroke="#fff" opacity=".28" stroke-width="8" stroke-linecap="round"/>`;
writeFileSync('public/og-image.png', await shot(1200, 630, `<style>@font-face{font-family:O;font-weight:100 900;src:url(data:font/woff2;base64,${font})}body{font-family:O;background:#ffcb05;color:#17150c;width:1200px;height:630px;position:relative;overflow:hidden}
h1{position:absolute;left:64px;top:62px;font:800 84px/1 O;letter-spacing:-.02em}.r{position:absolute;left:64px;top:290px;display:flex;align-items:center;gap:26px;font:800 132px/1 O;letter-spacing:-.03em}p{position:absolute;left:66px;top:434px;font:700 40px/1.2 O}.f{position:absolute;inset:auto 0 0;height:74px;background:#17150c}.bags{position:absolute;right:50px;bottom:74px}</style>
<h1>Excess Baggage<br>Calculator</h1><div class="r">PER<svg width="96" height="60" viewBox="0 0 96 60" fill="none" stroke="#17150c" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path d="M8 30h78M64 8l22 22-22 22"/></svg>LHR</div><p>20 kg extra. Which airline costs least?</p><div class="f"></div>
<svg class="bags" width="360" height="440" viewBox="0 0 360 440">${bag(50, 150, '#0b57c4')}${bag(250, 190, '#17150c')}</svg>`));
await b.close();
