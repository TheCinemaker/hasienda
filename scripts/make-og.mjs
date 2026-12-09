// Draws the social sharing image (Facebook, WhatsApp, X, LinkedIn ...): public/og.jpg, 1200×630.
// Run by hand after changing the hero photo or the logo:  node scripts/make-og.mjs
// Needs Google Chrome on this machine (it renders the HTML below); the result is committed, so the
// Netlify build does not need Chrome.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const file = (p) => pathToFileURL(resolve(p)).href;
const font = (pkg, name) => file(`node_modules/@fontsource/${pkg}/files/${name}.woff2`);

const work = mkdtempSync(join(tmpdir(), 'og-'));
const photo = join(work, 'hero.jpg');
// the hotel's own photo, untouched apart from the crop
await sharp('public/images/hero.jpg').rotate().resize(1200, 630, { fit: 'cover', position: 'centre' }).jpeg({ quality: 92 }).toFile(photo);

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Cormorant; font-weight: 400; src: url(${font('cormorant-garamond', 'cormorant-garamond-latin-400-normal')}); }
@font-face { font-family: Cormorant; font-weight: 500; src: url(${font('cormorant-garamond', 'cormorant-garamond-latin-500-normal')}); }
@font-face { font-family: Jost; font-weight: 400; src: url(${font('jost', 'jost-latin-400-normal')}); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1200px; height: 630px; overflow: hidden; background: #0e0b09; }
.card { position: relative; width: 1200px; height: 630px; display: grid; place-items: center; text-align: center; color: #faf6ef; }
.photo { position: absolute; inset: 0; background: url(${pathToFileURL(photo).href}) center / cover; }
.shade { position: absolute; inset: 0; background:
  radial-gradient(ellipse 58% 62% at 50% 50%, rgba(10,8,6,.80), rgba(10,8,6,.42) 72%, rgba(10,8,6,.30) 100%),
  linear-gradient(180deg, rgba(10,8,6,.35), rgba(10,8,6,.10) 40%, rgba(10,8,6,.70)); }
.frame { position: absolute; inset: 22px; border: 1px solid rgba(212,176,117,.55); }
.frame::after { content: ''; position: absolute; inset: 6px; border: 1px solid rgba(212,176,117,.22); }
.content { position: relative; display: grid; justify-items: center; }
.seal { width: 118px; height: 118px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(212,176,117,.5), 0 10px 40px rgba(0,0,0,.55); }
.rule { display: flex; align-items: center; gap: 16px; margin-top: 26px; color: #d4b075; }
.rule i { display: block; width: 64px; height: 1px; background: linear-gradient(90deg, transparent, #d4b075); }
.rule i:last-child { transform: scaleX(-1); }
.rule b { width: 6px; height: 6px; transform: rotate(45deg); border: 1px solid #d4b075; }
h1 { font: 500 112px/1 Cormorant, serif; letter-spacing: .2em; margin: 14px 0 0 .2em; text-shadow: 0 4px 30px rgba(0,0,0,.6); }
.sub { font: 400 21px/1 Jost, sans-serif; letter-spacing: .62em; margin: 14px 0 0 .62em; color: #ead0a0; text-transform: uppercase; }
.tag { font: italic 400 30px/1 Cormorant, serif; letter-spacing: .06em; margin-top: 30px; color: #f4ece0; }
.place { position: absolute; bottom: 48px; left: 0; right: 0; font: 400 14px/1 Jost, sans-serif; letter-spacing: .5em; color: #d4b075; text-transform: uppercase; }
</style></head><body><div class="card">
  <div class="photo"></div><div class="shade"></div><div class="frame"></div>
  <div class="content">
    <img class="seal" src="${file('public/images/logo-seal.png')}" alt="">
    <h1>AURORA</h1>
    <p class="sub">Hacienda Zanzibar</p>
    <div class="rule"><i></i><b></b><i></i></div>
    <p class="tag">Boutique Hotel</p>
  </div>
  <p class="place">Nungwi · Zanzibar · Tanzania</p>
</div></body></html>`;

const page = join(work, 'og.html');
const shot = join(work, 'og.png');
writeFileSync(page, html);
execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile')}`, '--window-size=1200,630', '--force-device-scale-factor=1', '--virtual-time-budget=3000', `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: 'ignore' });
await sharp(shot).resize(1200, 630, { fit: 'cover', position: 'top' }).jpeg({ quality: 88, mozjpeg: true }).toFile('public/og.jpg');
rmSync(work, { recursive: true, force: true });
console.log('public/og.jpg written (1200×630)');
