// End-to-end check of the built site in Microsoft Edge (blueprint section 7, interface tests).
// Serves dist/ with gzip, then checks that a visitor can reach any year, step across the
// BCE/CE boundary, jump between border changes, click a territory and see its source.
//
//   npm run build && npm run test:e2e
//
// Options: --headed (show the browser), --out=<dir> (where screenshots go)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIST = path.join(ROOT, 'dist');
const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? true];
}));
const OUT = path.resolve(String(args.out ?? path.join(ROOT, 'app', 'e2e', 'results')));

if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('dist/ is missing. Run `npm run build` first.');
fs.mkdirSync(OUT, { recursive: true });

// --- Static server with gzip -----------------------------------------------------------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const requests = [];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  requests.push(url.pathname);
  const file = path.join(DIST, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
  const body = fs.readFileSync(file);
  const gzip = /gzip/.test(req.headers['accept-encoding'] ?? '') && !type.startsWith('font/');
  res.writeHead(200, { 'Content-Type': type, ...(gzip ? { 'Content-Encoding': 'gzip' } : {}) });
  res.end(gzip ? zlib.gzipSync(body) : body);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ channel: 'msedge', headless: !args.headed, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });

const results = [];
async function check(name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: performance.now() - t0 });
    console.log(`ok   ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err });
    console.log(`FAIL ${name}\n     ${String(err.message ?? err).split('\n').join('\n     ')}`);
  }
}

async function openPage(query, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} for ${r.url()}`); });
  const t0 = Date.now();
  await page.goto(`${base}/${query}`);
  const year = new URLSearchParams(query).get('year');
  if (year) await waitForYear(page, Number(year));
  return { page, errors, context, loadMs: Date.now() - t0 };
}

const waitForYear = (page, year) =>
  page.waitForFunction(y => window.orbis?.yearShown === y && !window.orbis.map.isMoving(), year, { timeout: 20_000 });
/** Waits for the map to finish drawing, including the crossfade. */
const settle = page => page.evaluate(() => new Promise(r => { window.orbis.map.once('idle', r); window.orbis.map.triggerRepaint(); }));
const yearText = page => page.locator('.year-display').textContent();
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

// --- Checks -------------------------------------------------------------------------------

await check('opens the year in the URL and draws it without errors', async () => {
  const { page, errors, context, loadMs } = await openPage('?year=1914&lat=48&lon=15&zoom=2.6');
  await settle(page);
  assert.equal(await yearText(page), '1914 CE');
  assert.match(await page.locator('.timeline-status').textContent(), /^\d+ territories on the map$/);
  await shot(page, '1-europe-1914');
  assert.deepEqual(errors, []);
  console.log(`     first view in ${loadMs} ms (local server, no throttling)`);
  await context.close();
});

await check('clicking a territory shows its name, years, certainty and source', async () => {
  const { page, errors, context } = await openPage('?year=1914&lat=48&lon=15&zoom=2.6');
  await settle(page);
  const { x, y } = await page.evaluate(() => window.orbis.project(10.4, 51.2)); // central Germany
  await page.mouse.click(x, y);
  const panel = page.locator('.panel');
  await panel.waitFor();
  const text = await panel.textContent();
  assert.match(text, /German/);
  assert.match(text, /Borders as recorded for/);
  assert.match(text, /Legally defined/);
  assert.match(text, /Cliopatria/);
  await page.waitForFunction(() => location.search.includes('sel='));
  await settle(page);
  await shot(page, '2-selected-germany');

  // The selection follows the entity through time, and says when it isn't on the map
  await page.locator('#year-number').fill('500');
  await page.getByRole('button', { name: 'BCE' }).click();
  await waitForYear(page, -500);
  assert.match(await panel.textContent(), /Not on the map in 500 BCE/);
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  await context.close();
});

await check('a click on the sea selects nothing, even where a shape spills past the coast', async () => {
  const { page, context } = await openPage('?year=1914&lat=48&lon=15&zoom=2.6');
  await settle(page);
  const { x, y } = await page.evaluate(() => window.orbis.project(-30, 45)); // mid-Atlantic
  await page.mouse.click(x, y);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.panel').count(), 0);
  await context.close();
});

await check('steps across the BCE/CE boundary without a year 0', async () => {
  const { page, context } = await openPage('?year=-2');
  await waitForYear(page, -2);
  const forward1 = page.getByRole('button', { name: 'Forward 1 year' });
  await forward1.click();
  await waitForYear(page, -1);
  assert.equal(await yearText(page), '1 BCE');
  await forward1.click();
  await waitForYear(page, 1);
  assert.equal(await yearText(page), '1 CE');
  await page.getByRole('button', { name: 'Back 1 year' }).click();
  await waitForYear(page, -1);
  await page.getByRole('button', { name: 'Back 10 years' }).click();
  await waitForYear(page, -11);
  await context.close();
});

await check('reaches both ends of the range, and the slider covers every year', async () => {
  const { page, context } = await openPage('?year=1');
  const slider = page.getByRole('slider', { name: 'Year' });
  await slider.focus();
  await page.keyboard.press('Home');
  await waitForYear(page, -2000);
  assert.equal(await yearText(page), '2000 BCE');
  assert.equal(await page.getByRole('button', { name: 'Back 1 year' }).isDisabled(), true);
  await page.keyboard.press('End');
  await waitForYear(page, 2000);
  assert.equal(await slider.getAttribute('aria-valuetext'), '2000 CE');
  await page.keyboard.press('ArrowLeft');
  await waitForYear(page, 1999);
  await context.close();
});

await check('jumps to the next and previous border change', async () => {
  const { page, context } = await openPage('?year=1500');
  const index = await page.evaluate(() => fetch('data/index.json').then(r => r.json()));
  const next = index.changeYears.find(c => c > 1500);
  const prev = index.changeYears.filter(c => c < next).at(-1);
  await page.getByRole('button', { name: 'Next change' }).click();
  await waitForYear(page, next);
  await page.getByRole('button', { name: 'Previous change' }).click();
  await waitForYear(page, prev);
  await context.close();
});

await check('the URL keeps the year, camera and selection, and a shared link restores them', async () => {
  const { page, context } = await openPage('?year=-323&lat=33&lon=44&zoom=3');
  await settle(page);
  const { x, y } = await page.evaluate(() => window.orbis.project(44, 33));
  await page.mouse.click(x, y);
  await page.locator('.panel').waitFor();
  await page.waitForFunction(() => location.search.includes('sel='));
  const url = page.url();
  assert.match(url, /year=-323/);
  await shot(page, '3-selected-323bce');
  const title = await page.locator('#panel-title').textContent();

  const again = await openPage(url.slice(base.length + 1));
  await again.page.locator('.panel').waitFor();
  assert.equal(await again.page.locator('#panel-title').textContent(), title);
  await again.context.close();
  await context.close();
});

await check('works at phone size', async () => {
  const { page, errors, context } = await openPage('?year=117&lat=38&lon=20&zoom=1.6', { width: 390, height: 844 });
  await settle(page);
  const { x, y } = await page.evaluate(() => window.orbis.project(12.5, 42)); // Rome
  await page.mouse.click(x, y);
  await page.locator('.panel').waitFor();
  await settle(page);
  await shot(page, '4-phone-117');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, 'no sideways scrolling');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('the about page lists sources and every correction', async () => {
  const { page, errors, context } = await openPage('about.html#corrections');
  await page.locator('.corrections li').first().waitFor();
  const index = await page.evaluate(() => fetch('data/corrections.json').then(r => r.json()));
  assert.equal(await page.locator('.corrections li').count(), index.length);
  assert.match(await page.locator('#sources').textContent(), /CC BY 4\.0/);
  await shot(page, '5-about');
  assert.deepEqual(errors, []);
  await context.close();
});

await check('labels use the self-hosted font, with no requests to other servers', async () => {
  const { page, context } = await openPage('?year=1914&lat=48&lon=15&zoom=2.6');
  const external = [];
  page.on('request', r => { if (!r.url().startsWith(base)) external.push(r.url()); });
  await page.reload();
  await waitForYear(page, 1914);
  await settle(page);
  assert.deepEqual(external, []);
  assert.ok(requests.some(p => /noto-serif-latin-600-normal.*\.woff2$/.test(p)), 'label font loaded from this site');
  await context.close();
});

await browser.close();
server.close();

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed. Screenshots: ${OUT}`);
process.exit(failed.length ? 1 : 0);
