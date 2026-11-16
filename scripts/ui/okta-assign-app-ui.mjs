// okta-assign-app-ui: assigns Okta groups and people to an app through the admin console: app > Assignments > Assign > Assign to Groups /
// Assign to People > Assign (one click per row; the row then reads "Assigned"). Idempotent: an "Assigned" row is skipped.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR.
// Usage: node scripts/ui/okta-assign-app-ui.mjs <app key> '{"groups":["Sales"],"people":["Allan Schwantd"]}'
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [key, spec] = process.argv.slice(2);
const { groups = [], people = [] } = JSON.parse(spec ?? '{}');
if (!key) throw new Error('usage: <app key> <json {groups,people}>');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
if (!page) throw new Error('no Okta admin tab');
const admin = new URL(page.url()).origin;
await page.goto(`${admin}/admin/apps/active`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4500);
const href = await page.locator(`a[href*="/admin/app/${key}/instance/"]`).first().getAttribute('href');
if (!href) throw new Error(`app ${key} not found in Applications`);
const app = new URL(href, admin).href.split('#')[0];

const assign = async (menuItem, names) => {
  if (!names.length) return;
  await page.goto(`${app}#tab-assignments`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(5500);
  await page.getByText('Assign', { exact: true }).first().click(); await page.waitForTimeout(800);
  await page.getByText(menuItem, { exact: true }).first().click(); await page.waitForTimeout(2500);
  // Searching narrows the dialog to one row, so its only Assign / Assigned link is the last such text on the page (the page's own Assign
  // button sits earlier in the DOM); the dialog's search box is the last "Search..." input.
  for (const name of names) {
    const search = page.getByPlaceholder('Search...').last();
    // the dialog search matches one word (first name), not "First Last"
    await search.fill(''); await search.pressSequentially(name.split(' ')[0], { delay: 60 }); await page.waitForTimeout(2500);
    // the dialog hides already-assigned entries and shows "... doesn't exist or is already assigned this app" (the page behind it has its own "No users found" empty state, do not match that)
    if (await page.getByText(/already assigned this app/i).first().isVisible().catch(() => false)) { console.log(`SKIP    ${key}: ${name} already assigned (or not found)`); continue; }
    await page.getByText(name, { exact: true }).last().waitFor({ timeout: 8000 });
    await page.getByText('Assign', { exact: true }).last().click(); await page.waitForTimeout(2500);
    // person assignments open a per-user step (username / credentials); group assignments do not
    if (await page.getByText('Save and Go Back', { exact: true }).first().isVisible().catch(() => false)) { await page.getByText('Save and Go Back', { exact: true }).first().click(); await page.waitForTimeout(3000); }
    const done = await page.getByText('Assigned', { exact: true }).last().isVisible().catch(() => false);
    console.log(`${done ? 'ASSIGNED' : 'CHECK   '} ${key}: ${name}`);
  }
  await page.getByText('Done', { exact: true }).last().click().catch(() => {}); await page.waitForTimeout(2000);
};
await assign('Assign to Groups', groups);
await assign('Assign to People', people);
await browser.close();
