import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { remark } from './remark';

const ESSAY = '/blog/demystifying-loss-functions/';
const API = 'https://fhotcnzhy3vowhhvg3usulozai0ufpjj.lambda-url.eu-central-1.on.aws';
test.beforeEach(({ page }) => remark(page));

// counts sounds and records how loud they are, since a test cannot listen
const listen = (page: Page) => page.addInitScript(() => {
  const w = window as any; w.sounds = 0; w.loud = 0;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a: any) { w.sounds++; w.loud = Math.max(w.loud, ...this.buffer!.getChannelData(0).filter((_, i) => i % 50 === 0)); return start.apply(this, a); };
});

test('the headline parrot calls without scrolling, and leaves a stereo recording', async ({ page }) => {
  test.setTimeout(75000);
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Talk to the parrot' }).click();
  await expect(page.locator('.line')).toContainText('Hello! I speak for Oluwatosin.');
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await page.evaluate(() => [...document.querySelectorAll('.line canvas')].some((c) => { const e = c as HTMLCanvasElement; return e.getContext('2d')!.getImageData(0, 0, e.width, e.height).data.some((x) => x > 0); }))).toBe(true);
  await expect(page.locator('.line')).toContainText('You can too. Keep scrolling.', { timeout: 50000 });
  const tape = page.getByRole('group', { name: 'Your recording' });
  await expect(tape).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(() => (window as any).sounds)).toBe(13);
  expect(await page.evaluate(() => (window as any).loud)).toBeGreaterThan(0.05);
  await tape.getByRole('button', { name: 'Play the recording' }).click();
  await expect(tape.getByRole('button', { name: 'Stop the recording' })).toBeVisible();
  await tape.getByRole('button', { name: 'Stop the recording' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), tape.getByRole('button', { name: 'Download' }).click()]);
  expect(file.suggestedFilename()).toBe('call-with-the-parrot.wav');
  const d = readFileSync(await file.path());
  expect([d.toString('latin1', 0, 4), d.readUInt16LE(22), d.readUInt32LE(24), d.length]).toEqual(['RIFF', 2, 24000, 44 + d.readUInt32LE(40)]);
  const top = [0, 0];
  for (let i = 44; i < d.length; i += 40) { top[0] = Math.max(top[0], d.readInt16LE(i)); top[1] = Math.max(top[1], d.readInt16LE(i + 2)); }
  expect(Math.min(...top)).toBeGreaterThan(1000);
  await tape.getByRole('button', { name: 'Close the recording' }).click();
  await expect(tape).toBeHidden();
});

test('hanging up early stops the call for good', async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Talk to the parrot' }).click();
  await expect(page.locator('.line')).toContainText('Hello!');
  await page.getByRole('button', { name: 'Hang up' }).click();
  const n = await page.evaluate(() => (window as any).sounds);
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => (window as any).sounds)).toBe(n);
  await expect(page.getByRole('button', { name: 'Talk to the parrot' })).toBeVisible();
});

test('the essay parrot reads along, lights up passages and follows the reader', async ({ page }) => {
  test.setTimeout(90000);
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(ESSAY);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Talk about this essay' }).first().click();
  await expect(page.locator('mark.lit[data-m=loss]')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.chat')).toContainText('Scroll on.', { timeout: 20000 });
  for (const [id, mark] of [['maximum-likelihood', 'larger'], ['cross-entropy', 'logs']]) {
    await page.evaluate((h) => document.getElementById(h)!.scrollIntoView({ behavior: 'instant' }), id);
    await expect(page.locator(`mark.lit[data-m=${mark}]`)).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.chat')).toContainText(id === 'cross-entropy' ? 'That’s the whole essay.' : 'Scroll on.', { timeout: 25000 });
  }
  await expect(page.getByRole('group', { name: 'Your recording' })).toBeVisible({ timeout: 8000 });
});

test('the essay’s figures, contents and progress work', async ({ page }) => {
  await page.goto(ESSAY);
  const p = page.getByLabel('Chance given to the right answer, in percent');
  await p.fill('100');
  await expect(page.locator('[data-figure=penalty]')).toContainText('0.00');
  await page.getByLabel('Chance of rabbit for picture 1, in percent').fill('10');
  await expect(page.locator('[data-figure=four-guesses]')).toContainText('0.10 × 0.42 × 0.39 × 0.80');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('.crumbs button').click();
  await page.locator('#toc').getByRole('link', { name: 'The equation' }).click();
  await expect(page.locator('.crumbs button')).toContainText(/Cross entropy/, { timeout: 5000 });
  await expect(page.locator('#toc a[aria-current]')).toHaveText('The equation');
});

test('light and dark: remembered, and set before the page paints', async ({ page }) => {
  await page.setViewportSize({ width: 1040, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to dark mode' }).first().click();
  expect(await page.evaluate(() => localStorage.getItem('tone'))).toBe('24');
  await page.goto('/projects/', { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bg'))).toBe('#181818');
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.locator('#tone').fill('200');
  await expect(page.locator('output')).toHaveText('#c8c8c8');
});

test('the phone menu opens, traps focus and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByRole('button', { name: 'Close the menu' })).toBeFocused();
  expect(await page.evaluate(() => document.querySelector('main')!.inert)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open the menu' })).toBeFocused();
  for (const [section, link] of [['#work', 'See all projects'], ['#writing', 'See all writing']]) {
    const y = await page.locator(section).getByRole('link', { name: link }).evaluate((a) => a.getBoundingClientRect().top);
    const last = await page.locator(`${section} article`).last().evaluate((a) => a.getBoundingClientRect().bottom);
    expect(y).toBeGreaterThanOrEqual(last);
  }
});

test('news, booking, chess, films and the feather', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.mouse.move(700, 400); await page.mouse.move(710, 410);
  await expect(page.locator('#feather')).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: 'Schedule a call' }).click();
  await expect(page.getByRole('link', { name: '15 minutes' })).toHaveAttribute('href', 'https://cal.com/heisguyy/15min');
  await page.getByRole('button', { name: 'See all the news' }).click();
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  const film = page.locator('video').first();
  await film.scrollIntoViewIfNeeded();
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
  await page.locator('#play').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'C5, move here' }).click();
  await expect(page.locator('#play')).toContainText('02/36');
  await page.getByRole('button', { name: 'Show me how' }).click();
  await expect(page.locator('#play')).toContainText('Every square. Well played.', { timeout: 12000 });
});

test('project filter', async ({ page }) => {
  await page.goto('/projects/');
  await page.getByRole('button', { name: 'Vision' }).click();
  await expect(page.locator('.cards article:visible')).toHaveCount(2);
  await page.getByRole('button', { name: 'All' }).click();
  await expect(page.locator('.cards article:visible')).toHaveCount(9);
});

test('reduced motion shows stills and the whole call still works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/projects/');
  await expect(page.locator('video').first()).toBeHidden();
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Talk to the parrot' }).click();
  await expect(page.locator('.line')).toContainText('He lives in Lagos,', { timeout: 10000 });
});

test('old addresses still arrive, unknown ones get the 404', async ({ page }) => {
  for (const [from, to] of [['/project.html', '/projects/'], ['/blog.html', '/writing/'], ['/audio-transcription.html', '/transcribe/'], ['/project/', '/projects/'], ['/blog/', '/writing/'], ['/audio-transcription/', '/transcribe/']]) {
    await page.goto(from).catch(() => { /* the redirect can interrupt the first load */ });
    await page.waitForURL('**' + to);
  }
  // Brimble answers unknown paths with the home page
  await page.route('**/nope', async (r) => r.fulfill({ response: await r.fetch({ url: 'http://localhost:4329/' }) }));
  await page.goto('/nope').catch(() => {});
  await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
});

const wavFile = { name: 'My Talk.wav', mimeType: 'audio/wav', buffer: Buffer.concat([Buffer.from('524946462408000057415645666d7420100000000100010040 1f0000803e0000020010006461746100080000'.replace(' ', ''), 'hex'), Buffer.alloc(2048, 40)]) };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

test('transcription, from upload to download', async ({ page }) => {
  test.setTimeout(45000);
  let polls = 0;
  await page.route(API + '/job', (r) => r.fulfill({ headers: cors, json: { data: { job_id: 'j1', presigned_url: JSON.stringify({ url: 'https://upload.test/', fields: { key: 'k' } }) } } }));
  await page.route('https://upload.test/', (r) => r.fulfill({ status: 204, headers: cors }));
  await page.route(API + '/status/j1', (r) => r.fulfill({ headers: cors, json: { data: polls++ ? { job_status: 'DONE', transcript_presigned_url: 'https://text.test/t' } : { job_status: 'TRANSCRIBING' } } }));
  await page.route('https://text.test/t', (r) => r.fulfill({ headers: cors, body: 'Words came out.' }));
  await page.goto('/transcribe/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Audio file').setInputFiles(wavFile);
  await expect(page.getByText('Transcribing…')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Transcript' })).toHaveText('Words came out.', { timeout: 15000 });
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .txt' }).click()]);
  expect(file.suggestedFilename()).toBe('my-talk.txt');
  await page.getByRole('button', { name: 'Transcribe another' }).click();
  await expect(page.getByText('Drop audio file here')).toBeVisible();
});

test('transcription explains a busy service and a failed upload', async ({ page }) => {
  await page.route(API + '/job', (r) => r.fulfill({ status: 429, headers: cors, json: { message: 'Try again at noon.' } }));
  await page.goto('/transcribe/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Audio file').setInputFiles(wavFile);
  await expect(page.getByRole('alert')).toHaveText('Try again at noon.');
  await page.unroute(API + '/job');
  await page.route(API + '/job', (r) => r.fulfill({ headers: cors, json: { data: { job_id: 'j', presigned_url: JSON.stringify({ url: 'https://upload.test/', fields: {} }) } } }));
  await page.route('https://upload.test/', (r) => r.fulfill({ status: 403, headers: cors, body: '<Error><Message>Too large</Message></Error>' }));
  await page.getByRole('button', { name: 'Transcribe another' }).click();
  await page.getByLabel('Audio file').setInputFiles(wavFile);
  await expect(page.getByRole('alert')).toHaveText('Too large');
});

test('equation tints are visible behind their symbols', async ({ page }) => {
  await page.goto(ESSAY);
  const box = page.locator('.prose li [style*="background-color:#3f6db3"]').first();
  const size = await box.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height]; });
  expect(Math.min(...size)).toBeGreaterThan(10);
});

test('comments: a name, a reply by email code, and staying signed in', async ({ page }) => {
  await page.goto(ESSAY);
  const box = page.locator('#comments');
  await box.scrollIntoViewIfNeeded();
  await expect(box.getByText('First!')).toBeVisible();
  await box.getByLabel('Your comment').fill('Hello there');
  await box.getByLabel('Name').fill('A');
  await box.getByRole('button', { name: 'Post' }).click();
  await expect(box.getByRole('alert')).toContainText('3 to 64');
  await box.getByLabel('Name').fill('Tobi');
  await box.getByRole('button', { name: 'Post' }).click();
  await expect(box.getByText('Hello there')).toBeVisible();
  await expect(box.getByText('Commenting as Tobi')).toBeVisible();
  await expect(box.getByLabel('Your comment')).toHaveValue('');
  await box.getByRole('button', { name: 'Sign out' }).click();

  const first = box.locator('li', { hasText: 'First!' });
  await first.getByRole('button', { name: 'Reply to Ada' }).click();
  await expect(first.getByLabel('Your reply')).toBeFocused();
  await first.getByLabel('Your reply').fill('Well said');
  await first.getByLabel('Name').fill('Grace');
  await first.getByLabel(/^Email/).fill('grace@example.com');
  await first.getByRole('button', { name: 'Email me a code' }).click();
  await expect(first.getByLabel('Code from the email')).toBeFocused();
  await first.getByLabel('Code from the email').fill('bad');
  await first.getByRole('button', { name: 'Reply', exact: true }).click();
  await expect(first.getByRole('alert')).toContainText('didn’t work');
  await first.getByLabel('Code from the email').fill('good-code');
  await first.getByRole('button', { name: 'Reply', exact: true }).click();
  await expect(box.locator('.kids').getByText('Well said')).toBeVisible();

  await page.reload();
  await box.scrollIntoViewIfNeeded();
  await expect(box.getByText('Commenting as Grace')).toBeVisible();
});
