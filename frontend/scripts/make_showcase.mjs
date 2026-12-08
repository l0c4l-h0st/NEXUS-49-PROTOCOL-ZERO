/**
 * Showcase images for the lobby, composed from the game's own art pack:
 *   marketing/lobby_tile_3x4.webp   (1200×1600)
 *   marketing/key_visual_16x9.webp  (1920×1080)
 *
 * Every claim comes from shared/game-data.json (maximum win, core values, levels).
 * Usage (from frontend/):  node scripts/make_showcase.mjs
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONT = path.resolve(HERE, '..');
const ROOT = path.resolve(FRONT, '..');
const ART = path.join(FRONT, 'src', 'assets', 'art');
const OUT = path.join(ROOT, 'marketing');
const GAME = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared', 'game-data.json'), 'utf8'));

const uri = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const art = (rel) => uri(path.join(ART, rel), 'image/webp');
const font = (rel) => uri(path.join(FRONT, 'node_modules', '@fontsource', rel), 'font/woff2');

const ATLAS = ['L1', 'L2', 'L3', 'L4', 'L5', 'H1', 'H2', 'H3', 'H4', 'H5', 'W', 'MW', 'EW', 'SW', 'DW', 'SC', 'EC', 'MC', 'CR', 'CR_open'];
const atlas = art('symbols/atlas_base.webp');
const sym = (s, cls = 'sym', label = '') => {
  const i = ATLAS.indexOf(s);
  const x = ((i % 5) / 4) * 100;
  const y = (Math.floor(i / 5) / 3) * 100;
  return `<span class="${cls}" style="background-image:url(${atlas});background-size:500% 400%;background-position:${x}% ${y}%">${label ? `<b>${label}</b>` : ''}</span>`;
};

const maxWin = GAME.maxWinX.toLocaleString('en-US');
const mc = [...GAME.base.mcValues].sort((a, b) => a - b);
const cores = [mc[Math.floor(mc.length / 2) - 1] ?? mc[0], mc[Math.floor(mc.length / 2)], mc[mc.length - 1]];
const coreTotal = cores.reduce((a, b) => a + b, 0);
const levels = Object.keys(GAME.levels).length;

const CSS = `
@font-face { font-family: Orbitron; font-weight: 900; src: url(${font('orbitron/files/orbitron-latin-900-normal.woff2')}); }
@font-face { font-family: Orbitron; font-weight: 700; src: url(${font('orbitron/files/orbitron-latin-700-normal.woff2')}); }
@font-face { font-family: Mono; src: url(${font('share-tech-mono/files/share-tech-mono-latin-400-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { width: var(--w); height: var(--h); overflow: hidden; background: #03060e; color: #fff; font-family: Orbitron, sans-serif; }
.frame { position: relative; width: 100%; height: 100%; overflow: hidden; }
.bg { position: absolute; inset: 0; background: url(${art('branding/loading_16x9.webp')}) no-repeat; }
.shade { position: absolute; inset: 0; }
.logo { position: absolute; filter: drop-shadow(0 0 18px rgba(0, 240, 255, 0.45)) drop-shadow(0 4px 6px #000); }
.sym { position: relative; display: inline-block; flex: 0 0 auto; }
.sym b { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 900; color: #fff; text-shadow: 0 0 6px #000, 0 0 3px #000, 0 0 2px #000; }
.cores { display: flex; align-items: center; justify-content: center; gap: 8px; }
.op { color: #9fb0d0; font-weight: 700; }
.total { font-weight: 900; color: #ff168f; text-shadow: 0 0 18px rgba(255, 22, 143, 0.85), 0 2px 2px #000; }
.claim { font-weight: 900; letter-spacing: 0.16em; }
.magenta { color: #ff5cb3; text-shadow: 0 0 14px rgba(255, 22, 143, 0.7); }
.lime { color: #b9ff35; text-shadow: 0 0 16px rgba(185, 255, 53, 0.6), 0 2px 2px #000; }
.cyan { color: #7ff6ff; text-shadow: 0 0 12px rgba(0, 240, 255, 0.6); }
.mono { font-family: Mono, monospace; letter-spacing: 0.04em; color: #c3d0e6; white-space: nowrap; }
`;

function tile() {
  // 600×800 CSS px, rendered at 2×
  return `<!doctype html><html><head><style>${CSS}
  body { --w: 600px; --h: 800px; }
  .bg { background-size: auto 112%; background-position: 50% 0%; }
  .shade { background: linear-gradient(180deg, rgba(3,6,14,0) 38%, rgba(3,6,14,0.85) 58%, #03060e 74%); }
  .logo { left: 50%; top: 440px; width: 520px; transform: translateX(-50%); }
  .block { position: absolute; left: 0; right: 0; text-align: center; }
  .b1 { top: 618px; }
  .b1 .sym { width: 64px; height: 64px; }
  .b1 .sym b { font-size: 16px; }
  .b1 .op { font-size: 22px; }
  .b1 .total { font-size: 40px; }
  .b1 .claim { margin-top: 2px; font-size: 18px; }
  .b2 { bottom: 26px; display: flex; justify-content: center; gap: 22px; align-items: baseline; }
  .b2 .claim { font-size: 15px; }
  .b2 .big { font-size: 30px; }
  .edge { position: absolute; inset: 10px; border: 1px solid rgba(0, 240, 255, 0.35); border-radius: 18px; box-shadow: inset 0 0 40px rgba(0, 240, 255, 0.12); }
  </style></head><body><div class="frame">
    <div class="bg"></div><div class="shade"></div>
    <img class="logo" src="${art('branding/logo_main.webp')}" alt="">
    <div class="block b1">
      <div class="cores">${cores.map((v, i) => `${i ? '<span class="op">+</span>' : ''}${sym('MC', 'sym', '×' + v)}`).join('')}<span class="op">=</span><span class="total">×${coreTotal}</span></div>
      <div class="claim magenta">MULTIPLIER CORES</div>
    </div>
    <div class="block b2">
      <span class="claim cyan">${levels} BONUS LEVELS</span>
      <span class="claim lime big">${maxWin}×</span>
    </div>
    <div class="edge"></div>
  </div></body></html>`;
}

function keyVisual() {
  // 960×540 CSS px, rendered at 2×
  return `<!doctype html><html><head><style>${CSS}
  body { --w: 960px; --h: 540px; }
  .bg { background-size: 128% auto; background-position: 0% 30%; left: 18%; }
  .shade { background: linear-gradient(90deg, #03060e 0%, #03060e 22%, rgba(3,6,14,0.75) 40%, rgba(3,6,14,0) 58%), linear-gradient(0deg, rgba(3,6,14,0.7), rgba(3,6,14,0) 28%); }
  .logo { left: 40px; top: 40px; width: 400px; }
  .col { position: absolute; left: 52px; top: 200px; width: 440px; display: grid; gap: 18px; }
  .col .cores { justify-content: flex-start; }
  .col .sym { width: 58px; height: 58px; }
  .col .sym b { font-size: 15px; }
  .col .op { font-size: 20px; }
  .col .total { font-size: 36px; }
  .claim { font-size: 17px; }
  .big { font-size: 40px; display: block; letter-spacing: 0.06em; }
  .line { display: grid; gap: 2px; }
  </style></head><body><div class="frame">
    <div class="bg"></div><div class="shade"></div>
    <img class="logo" src="${art('branding/logo_main.webp')}" alt="">
    <div class="col">
      <div class="line">
        <div class="cores">${cores.map((v, i) => `${i ? '<span class="op">+</span>' : ''}${sym('MC', 'sym', '×' + v)}`).join('')}<span class="op">=</span><span class="total">×${coreTotal}</span></div>
        <span class="claim magenta">MULTIPLIER CORES</span>
        <span class="mono">They add up and multiply the spin win</span>
      </div>
      <div class="line">
        <span class="claim cyan">${levels} BONUS LEVELS</span>
        <span class="mono">BREACH · OVERCLOCK · COLLAPSE · PROTOCOL ZERO</span>
      </div>
      <div class="line">
        <span class="claim lime big">${maxWin}×</span>
        <span class="mono">Maximum win</span>
      </div>
    </div>
  </div></body></html>`;
}

const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true });
for (const [name, html, w, h] of [
  ['lobby_tile_3x4', tile(), 600, 800],
  ['key_visual_16x9', keyVisual(), 960, 540],
]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: png });
  await page.close();
  console.log('wrote', png);
}
await browser.close();
