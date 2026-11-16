// okta-delete-person-ui: deletes one Okta user in the sandbox through the admin console: person page > More Actions > Deactivate > confirm,
// then Delete > confirm (Okta requires deactivation before deletion). Needs the user's explicit OK before each run (a delete).
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR. Usage: node scripts/ui/okta-delete-person-ui.mjs "<full name>" <email>
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [name, email] = process.argv.slice(2);
if (!name || !email) throw new Error('usage: "<full name>" <email>');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
if (!page) throw new Error('no Okta admin tab');
const admin = new URL(page.url()).origin;
const confirm = async () => { await page.locator('input[type=button][value=Deactivate], input[type=button][value=Delete], input[type=submit][value=Delete], input[type=submit][value=Deactivate]').last().click({ timeout: 6000 }); await page.waitForTimeout(3500); };
await page.goto(`${admin}/admin/users`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4000);
if (!(await page.getByText(email).count())) { console.log(`SKIP    ${email} not found`); process.exit(0); }
await page.getByRole('link', { name, exact: true }).first().click(); await page.waitForTimeout(4500);
if (await page.getByText('More Actions', { exact: false }).count()) {
  await page.getByText('More Actions', { exact: false }).first().click(); await page.waitForTimeout(800);
  if (await page.getByText('Deactivate', { exact: true }).count()) { await page.getByText('Deactivate', { exact: true }).first().click(); await page.waitForTimeout(1500); await confirm(); console.log('deactivated'); }
}
await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4000);
await page.getByText('Delete', { exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(1500); await confirm();
await page.goto(`${admin}/admin/users`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4000);
console.log((await page.getByText(email).count()) ? 'FAIL    still listed' : `DELETED ${email}`);
await browser.close();
