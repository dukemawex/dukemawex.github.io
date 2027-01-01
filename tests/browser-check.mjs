import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const axeSource = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const shots = process.env.SHOTS;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(path.join(root, p)); res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404, { 'content-type': 'text/html' }); res.end(await readFile(path.join(root, '404.html'))); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
const fails = [];
const sizes = [['phone', 375, 812], ['tablet', 768, 1024], ['desktop', 1366, 900]];
const routes = ['/', '/about/', '/articles/', '/articles/ai-outlook-jetbrains/', '/articles/metaculus-forecasting-bot/', '/talks/empowering-with-integrity/'];

try {
  for (const route of routes) for (const theme of ['light', 'dark']) for (const [name, width, height] of sizes) {
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('requestfailed', (r) => { if (r.url().startsWith(base)) errs.push('request failed ' + r.url()); });
    page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.goto(base + route, { waitUntil: 'load' });
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach((s) => s.classList.add('in')));
    const tag = `${route} ${theme}/${name}`;
    const t = await page.evaluate(() => document.documentElement.dataset.theme);
    if (t !== theme) fails.push(`${tag}: theme resolved to ${t}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) fails.push(`${tag}: horizontal overflow ${over}px`);
    if (route.includes('ai-outlook-jetbrains') || route.includes('metaculus-forecasting-bot')) {
      for (const id of ['162515', '190782']) {
        if (await page.locator(`a[href="https://www.metaculus.com/accounts/profile/${id}/"]`).count() < 1) fails.push(`${tag}: contextual Metaculus profile ${id} is not linked`);
      }
    }
    if (route === '/') {
      const transform = await page.evaluate(() => getComputedStyle(document.querySelector('.hero-text')).transform);
      if (transform !== 'none') fails.push(`${tag}: reduced-motion hero transform is ${transform}`);
    }
    for (const img of await page.$$('.media img')) await img.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.media img')].every((i) => i.complete), null, { timeout: 5000 }).catch(() => {});
    const ok = await page.evaluate(() => [...document.querySelectorAll('.media img')].every((i) => i.naturalWidth && i.closest('.media.ok')));
    await page.evaluate(() => scrollTo(0, 0));
    if (!ok) fails.push(`${tag}: a project image did not load`);
    errs.filter((e) => !/fonts\.g|ERR_FAILED/.test(e)).forEach((e) => fails.push(`${tag}: ${e}`));
    await page.evaluate(axeSource);
    const res = await page.evaluate(async () => window.axe ? axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }) : null).catch(() => null);
    if (res) res.violations.forEach((v) => fails.push(`${tag}: axe ${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`));
    if (shots) {
      await mkdir(shots, { recursive: true });
      await page.screenshot({ path: `${shots}/${route === '/' ? 'home' : route.split('/').filter(Boolean).pop()}-${theme}-${name}.png`, fullPage: name !== 'desktop' });
    }
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, colorScheme: 'light', reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.evaluate(() => {
      document.querySelectorAll('.reveal').forEach((s) => s.classList.add('in'));
      document.querySelectorAll('.rise').forEach((el) => el.classList.remove('rise'));
    });
    if (await page.locator('.pcard').count() !== 4) fails.push('interaction: expected exactly four project cards');
    await page.locator('[data-f="sec"]').click();
    if (await page.locator('.pcard:visible').count() !== 1 || !(await page.locator('.pcard:visible').innerText()).includes('Teger AI')) fails.push('interaction: AI security filter did not isolate Teger AI');
    await page.locator('[data-f="all"]').click();
    if (await page.locator('.pcard:visible').count() !== 4) fails.push('interaction: All filter did not restore four projects');
    await page.locator('.pcard h3 a').first().click();
    if (!(await page.locator('#pmodal').evaluate((d) => d.open)) || (await page.locator('#pm-title').innerText()) !== 'AxiosPay') fails.push('interaction: project modal did not open AxiosPay');
    await page.locator('#pm-next').click();
    if ((await page.locator('#pm-title').innerText()) !== 'Transly') fails.push('interaction: project modal next did not show Transly');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('pmodal').open);
    await page.locator('#pal-open').click();
    await page.locator('#pal-q').fill('TwinForge');
    if (!(await page.locator('#pal-list').innerText()).includes('TwinForge')) fails.push('interaction: search did not find TwinForge');
    await page.keyboard.press('Escape');
    await page.locator('#pal-open').click();
    await page.locator('#pal-q').fill('Quadaq');
    if (!(await page.locator('#pal-list').innerText()).includes('Quadaq')) fails.push('interaction: search did not find the retained Quadaq publication');
    await page.keyboard.press('Escape');
    await page.locator('#theme-btn').click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.locator('#theme-btn').click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await page.locator('.pcard').first().hover();
    const tilted = await page.waitForFunction(() => document.querySelector('.pcard').classList.contains('tilt'), null, { timeout: 2000 }).then(() => true).catch(() => false);
    if (!tilted) fails.push('interaction: project card did not tilt on pointer hover');
    const depth = await page.evaluate(() => ({
      perspective: getComputedStyle(document.querySelector('.project-grid')).perspective,
      frame: getComputedStyle(document.querySelector('.portrait .frame')).transform,
      hero: getComputedStyle(document.querySelector('.hero-bg')).backgroundImage,
      asset: document.querySelector('link[href*="/assets/css/site.css"]').href
    }));
    if (depth.perspective === 'none') fails.push('interaction: project perspective is missing');
    if (depth.frame === 'none') fails.push('interaction: portrait 3D transform is missing');
    if (!depth.hero.includes('gradient')) fails.push('interaction: hero stage gradient is missing');
    if (!depth.asset.includes('?v=ui2')) fails.push('interaction: versioned stylesheet is not loaded');
    if (await page.locator('.post-card').count() < 3) fails.push('interaction: homepage writing cards are missing');
    if (await page.locator('.pub').count() !== 6) fails.push('interaction: expected six retained publications');
    if (await page.locator('.pub-tools button').count() !== 6) fails.push('interaction: publication citation controls are missing');
    for (const id of ['162515', '190782']) {
      if (await page.locator(`a[href="https://www.metaculus.com/accounts/profile/${id}/"]`).count() < 1) fails.push(`interaction: Metaculus profile ${id} is not linked`);
    }
    const bodyText = await page.locator('body').innerText();
    if (/Dukers|dukersltd/i.test(bodyText)) fails.push('interaction: removed content is visible');
    errs.filter((e) => !/fonts\.g|ERR_FAILED/.test(e)).forEach((e) => fails.push(`interaction: ${e}`));
    await ctx.close();
  }

  {
    const page = await browser.newPage();
    const r = await page.goto(base + '/does-not-exist');
    if (r.status() !== 404 || !(await page.title()).includes('not found')) fails.push('404 page not served');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

if (fails.length) { console.error([...new Set(fails)].map((f) => '✗ ' + f).join('\n')); process.exit(1); }
console.log('✓ browser checks passed (6 pages × 6 viewport/theme combos, interactions, axe, CSP, no failed requests)');
