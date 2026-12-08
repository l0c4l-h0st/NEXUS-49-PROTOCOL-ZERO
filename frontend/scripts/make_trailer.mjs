/**
 * ~20 s trailer recorded from the demo build (real books from the demo pack,
 * nothing staged outside the game): the welcome screen, a base spin multiplied
 * by its cores, a short bonus (sped up in the edit), then the key visual.
 *
 * Needs: `npm run build:demo`, `node scripts/make_showcase.mjs`, ffmpeg.
 * Usage (from frontend/):  node scripts/make_trailer.mjs
 * Output: ../marketing/trailer.mp4 (1280×720, H.264, no sound: the game's
 * audio is synthesized live and is not captured by the recorder).
 */
import { chromium } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONT = path.resolve(HERE, '..');
const OUT = path.resolve(FRONT, '..', 'marketing');
const PORT = 4181;
const URL = `http://localhost:${PORT}/`;
const W = 1280;
const H = 720;

// ---------------------------------------------------------------- the two books
const pack = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(FRONT, 'demo-public', 'demo', 'books_dynamic.json.gz'))).toString('utf8'));
const has = (b, type) => b.events.some((e) => e.type === type);
const coreMult = (b) => Math.max(0, ...b.events.filter((e) => e.type === 'spinWin').map((e) => e.coreMult));
const spins = (b) => b.events.filter((e) => e.type === 'freeSpin').length;
const level = (b) => b.events.find((e) => e.type === 'scatterTrigger')?.level;

const baseBooks = pack.books
  .filter((b) => !has(b, 'freeSpin') && coreMult(b) >= 5 && b.payoutMultiplier >= 1500 && b.payoutMultiplier <= 20000 && b.events.length < 40)
  .sort((a, b) => coreMult(b) - coreMult(a));
// a short bonus that pays well: BREACH or OVERCLOCK (key count 3 or 4), at most 20 free spins
const KEYS = { breach: 'k3', overclock: 'k4' };
const bonusBooks = pack.books
  .filter((b) => KEYS[level(b)] && spins(b) <= 20 && b.payoutMultiplier >= 5000)
  .sort((a, b) => b.payoutMultiplier - a.payoutMultiplier);
if (!baseBooks.length || !bonusBooks.length) throw new Error(`no suitable book (base ${baseBooks.length}, bonus ${bonusBooks.length})`);
const A = baseBooks[0];
const B = bonusBooks[0];
const KEY = KEYS[level(B)];
console.log(`base book ${A.id}: ${A.payoutMultiplier / 100}× (cores ×${coreMult(A)}); bonus book ${B.id}: ${level(B)}, ${B.payoutMultiplier / 100}×, ${spins(B)} free spins`);
const trailerPack = JSON.stringify({ ...pack, books: [A, B], draw: [0], showcase: { [KEY]: [1] } });

// ---------------------------------------------------------------- record
// own process group, so that stopping it also stops the Vite child of npx
const server = spawn('npx', ['vite', 'preview', '--outDir', 'dist-demo', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
  cwd: FRONT,
  stdio: 'ignore',
  detached: true,
});
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {
    /* already stopped */
  }
};
process.on('exit', stop);
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(URL)).ok) break;
  } catch {
    /* not up yet */
  }
  await new Promise((r) => setTimeout(r, 500));
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'n49-trailer-'));
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } } });
await context.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('nexus49.settings.v1', JSON.stringify({ turbo: 1, sound: false, welcome: true }));
});
await context.route('**/demo/books_dynamic.json.gz', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: trailerPack }));
const page = await context.newPage();
const t0 = Date.now();
const mark = () => (Date.now() - t0) / 1000;
const rounds = async () => Number(await page.locator('.shell').getAttribute('data-rounds'));
const roundDone = async (before) => {
  while ((await rounds()) <= before) await page.waitForTimeout(100);
};

await page.goto(`${URL}?local=1&lang=en`);
// marketing cut: no demo banner, developer button invisible (still clickable)
await page.addStyleTag({ content: '.demo-banner { display: none !important; } .dev { opacity: 0 !important; }' });
await page.getByTestId('welcome').waitFor({ timeout: 60_000 });
await page.waitForTimeout(600);
const tWelcome = mark();
await page.waitForTimeout(2600);
await page.getByTestId('welcome-play').click();
await page.waitForTimeout(500);

await page.getByTestId('spin').click();
await roundDone(0);
await page.waitForTimeout(1400);
const tBonus = mark();

await page.getByRole('button', { name: 'DEV' }).click();
await page.getByTestId(`force-${KEY}`).click();
await page.getByRole('button', { name: 'DEV' }).click();
await page.getByTestId('spin').click();
await roundDone(1);
await page.waitForTimeout(1200);
const tEnd = mark();

const visual = fs.readFileSync(path.join(OUT, 'key_visual_16x9.png')).toString('base64');
await page.setContent(
  `<body style="margin:0;background:#03060e;overflow:hidden"><img src="data:image/png;base64,${visual}" style="width:100vw;height:100vh;object-fit:cover;animation:in 0.8s ease-out both"><style>@keyframes in{from{opacity:0;transform:scale(1.04)}}</style></body>`,
);
await page.waitForTimeout(3600);
const tStop = mark();
await page.close();
const raw = await page.video().path();
await context.close();
await browser.close();
stop();

// ---------------------------------------------------------------- edit
// welcome + base spin at 1×, the bonus squeezed to ~9 s, the key visual at 1×.
const bonusLen = tEnd - tBonus;
const speed = Math.max(1, bonusLen / 9);
console.log(`welcome ${tWelcome.toFixed(1)} s, bonus ${tBonus.toFixed(1)}–${tEnd.toFixed(1)} s (×${speed.toFixed(2)}), end ${tStop.toFixed(1)} s`);
const out = path.join(OUT, 'trailer.mp4');
const filter = [
  `[0:v]trim=${tWelcome}:${tBonus},setpts=PTS-STARTPTS[a]`,
  `[0:v]trim=${tBonus}:${tEnd},setpts=(PTS-STARTPTS)/${speed}[b]`,
  `[0:v]trim=${tEnd + 0.15}:${tStop},setpts=PTS-STARTPTS[c]`,
  `[a][b][c]concat=n=3:v=1:a=0,fps=30,format=yuv420p[v]`,
].join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-filter_complex', filter, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-movflags', '+faststart', out]);
fs.rmSync(tmp, { recursive: true, force: true });
const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim();
console.log(`wrote ${out} (${Number(dur).toFixed(1)} s)`);
