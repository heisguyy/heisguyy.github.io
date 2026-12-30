import { expect, test } from '@playwright/test';

const PAGES = ['/', '/projects/', '/writing/', '/blog/demystifying-loss-functions/', '/transcribe/'];
const SHOTS = process.env.SHOTS;

for (const path of PAGES) for (const width of [360, 390, 768, 1040, 1366, 1440]) for (const tone of [233, 24]) {
  test(`${path} at ${width} in ${tone === 24 ? 'dark' : 'light'}`, async ({ page }) => {
    const errors: string[] = [];
    // comments are checked on their own, with a server running
    await page.route('http://localhost:8088/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 500 ? 780 : 800 });
    await page.addInitScript((t) => localStorage.setItem('tone', String(t)), tone);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((ok) => setTimeout(ok, 30)); } });
    expect(await page.evaluate(() => { window.scrollTo({ left: 500, top: 0, behavior: 'instant' }); return window.scrollX; })).toBe(0);
    // nothing readable may stick out either: the page clips it, so scrolling alone would not show it
    const out = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,p,a,button,li')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.tags,.side,.veil,.katex,.prose table,.bus') && (r.right > innerWidth + 1 || r.left < -1); }).map((el) => el.outerHTML.slice(0, 120)));
    expect(out).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe(tone === 24 ? 'dark' : 'light');
    if (path === '/transcribe/') expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${path.replaceAll('/', '_')}${width}-${tone}.png`, fullPage: true });
  });
}
