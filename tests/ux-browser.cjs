// Run with TEST_BASE_URL and DATABASE_URL for the isolated test deployment.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://localhost:3100';
const db = new PrismaClient();
const email = `ux-${crypto.randomBytes(10).toString('hex')}@example.invalid`;
const password = crypto.randomBytes(20).toString('hex');
let browser;
async function visible(locator) { await locator.waitFor({ state: 'visible' }); }
async function main() {
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/register');
  await page.getByRole('link', { name: 'how your data is used' }).click();
  await visible(page.getByRole('heading', { name: 'How your data is used' }));
  assert.equal(new URL(page.url()).pathname, '/privacy');
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('Name', { exact: true }).fill('UX regression');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.route('**/api/register', route => route.abort());
  await page.getByRole('button', { name: 'Create account' }).click();
  await visible(page.locator('[role="alert"]:not(#__next-route-announcer__):visible'));
  assert.equal(await page.getByRole('button', { name: 'Create account' }).isEnabled(), true);
  await page.unroute('**/api/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await visible(page.getByRole('navigation', { name: 'Mobile main', exact: true }));
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  const course = await db.course.create({ data: { userId: user.id, name: 'UX calendar course' } });
  const due = new Date(); due.setHours(18, 0, 0, 0);
  for (let index = 1; index <= 5; index++) await db.assignment.create({ data: {
    userId: user.id, courseId: course.id, title: `UX calendar task ${index}`, dueDate: due, estimatedHours: 2,
  } });
  await page.reload();
  await page.getByRole('button', { name: '+ Add', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill('UX retry course');
  const abortAction = route => route.request().method() === 'POST' && route.request().headers()['next-action'] ? route.abort() : route.continue();
  await page.route('**/dashboard', abortAction);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await visible(dialog.getByRole('alert'));
  assert.equal(await dialog.getByRole('button', { name: 'Create', exact: true }).isEnabled(), true);
  await page.unroute('**/dashboard', abortAction);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await visible(page.getByText('UX retry course', { exact: true }));
  await page.getByRole('button', { name: 'Delete UX retry course', exact: true }).click();
  await page.getByText('UX retry course', { exact: true }).waitFor({ state: 'hidden' });
  const task = page.locator('[id^="assignment-"]').filter({ has: page.getByRole('heading', { name: 'UX calendar task 1', exact: true }) });
  await page.route('**/dashboard', abortAction);
  await task.getByRole('button', { name: 'Complete', exact: true }).click();
  await visible(page.locator('[role="alert"]:not(#__next-route-announcer__):visible'));
  assert.equal(await db.assignment.count({ where: { userId: user.id, progressPercent: 100 } }), 0);
  await page.unroute('**/dashboard', abortAction);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await visible(task.getByRole('button', { name: 'Reopen', exact: true }));
  await page.route('**/dashboard', abortAction);
  await task.getByRole('button', { name: 'Delete', exact: true }).click();
  await visible(page.locator('[role="alert"]:not(#__next-route-announcer__):visible'));
  assert.equal(await db.assignment.count({ where: { userId: user.id } }), 5);
  await page.unroute('**/dashboard', abortAction);
  await page.getByRole('navigation', { name: 'Mobile main', exact: true }).getByRole('link', { name: 'Calendar', exact: true }).click();
  await page.waitForURL('**/calendar');
  const region = page.getByRole('region', { name: 'Monthly calendar' });
  assert.equal(await region.evaluate(el => el.scrollWidth > el.clientWidth), true);
  const expand = page.getByRole('button', { name: /Show 2 more assignments for/ });
  await expand.click();
  assert.equal(await page.getByRole('button', { name: /Show fewer assignments for/ }).getAttribute('aria-expanded'), 'true');
  await page.getByRole('button', { name: 'UX calendar task 5', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'UX calendar task 5', exact: true });
  await visible(dialog);
  await page.keyboard.press('Tab');
  assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('navigation', { name: 'Mobile main', exact: true }).getByRole('link', { name: 'Dashboard', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL('**/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.route('**/login', abortAction);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await visible(page.locator('[role="alert"]:not(#__next-route-announcer__):visible'));
  assert.equal(await page.getByRole('button', { name: 'Sign in', exact: true }).isEnabled(), true);
  await page.unroute('**/login', abortAction);
  let documentRequests = 0;
  page.on('request', request => { if (request.resourceType() === 'document') documentRequests++; });
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await visible(page.getByRole('button', { name: 'New assignment', exact: true }));
  assert.equal(documentRequests, 0, 'Login must use client navigation');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'Mobile page must not overflow');
  // A full document load must use browser-local dates even when SSR runs in
  // another timezone. Attribute-only hydration mismatches can be silent in production.
  const state = await context.storageState();
  for (const timezoneId of ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    const timezoneContext = await browser.newContext({ storageState: state, timezoneId });
    try {
      const calendar = await timezoneContext.newPage();
      calendar.on('pageerror', error => errors.push(error.message));
      calendar.on('console', message => {
        if (message.type() === 'error' && /hydration|hydrated|did not match/i.test(message.text())) errors.push(message.text());
      });
      await calendar.goto(base + '/calendar');
      const grid = calendar.getByRole('region', { name: 'Monthly calendar' });
      await visible(grid);
      const local = await calendar.evaluate(() => {
        const date = new Date();
        return { day: String(date.getDate()), month: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
      });
      assert.equal(await calendar.getByRole('heading', { level: 1 }).innerText(), local.month, `Local month in ${timezoneId}`);
      assert.deepEqual(await grid.locator('span.bg-blue-600').allTextContents(), [local.day], `Today highlight in ${timezoneId}`);
    } finally { await timezoneContext.close(); }
  }
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log('UX browser regression passed: privacy, auth network recovery, mobile navigation, course save/delete, progress/delete recovery, fifth calendar task, modal keyboard and client login.');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});
