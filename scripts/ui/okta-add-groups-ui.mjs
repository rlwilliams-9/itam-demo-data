// okta-add-groups-ui: creates Okta groups in the sandbox org (integrator-7469313) through the admin console, as an admin does:
// Directory > Groups > Add group > Name > Save. Reads the signed-in tab; sign-in and the passkey step stay with the user (the admin host
// needs its own passkey sign-in; open https://<org>-admin.okta.com in the debug-port Chrome first).
// Idempotent: a group already in the list is skipped.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR. Usage: node scripts/ui/okta-add-groups-ui.mjs "<group>" ["<group>" ...]
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const names = process.argv.slice(2);
if (!names.length) throw new Error('usage: "<group>" ["<group>" ...]');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
if (!page) throw new Error('no Okta admin tab (open the -admin.okta.com console in this Chrome and sign in)');
const admin = new URL(page.url()).origin;
for (const name of names) {
  await page.goto(`${admin}/admin/groups`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  if (await page.getByRole('link', { name, exact: true }).count()) { console.log(`SKIP    group ${name} exists`); continue; }
  await page.getByText('Add group', { exact: true }).first().click();
  await page.locator('input[name="profile.name"]').fill(name);
  await page.locator('input[name="profile.description"]').fill('source:itam-demo-data').catch(() => {});
  await page.getByText('Save', { exact: true }).first().click();
  await page.waitForTimeout(3500);
  await page.goto(`${admin}/admin/groups`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const ok = (await page.getByRole('link', { name, exact: true }).count()) > 0;
  console.log(`${ok ? 'CREATED' : 'FAIL   '} group ${name}`);
}
await browser.close();
