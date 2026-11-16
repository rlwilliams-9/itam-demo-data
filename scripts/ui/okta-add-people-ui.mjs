// okta-add-people-ui: creates Okta users (sandbox org) through the admin console: Directory > People > Add person.
// Each user: first, last, username = primary email, one group. "Activate now" with "I will set password": Okta sends no activation email
// (the addresses are @example.com). The password is random, generated here, never printed or stored; these users never sign in.
// Idempotent: a person whose email already appears in the People list is skipped. Sign-in and passkey stay with the user.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR.
// Usage: node scripts/ui/okta-add-people-ui.mjs '[{"first":"Abel","last":"Tuter","email":"abel.tuter@example.com","group":"Product Management"}]'
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const people = JSON.parse(process.argv[2] ?? '[]');
if (!people.length) throw new Error('usage: <json array of {first,last,email,group}>');
const pw = () => `Aa1!${randomBytes(12).toString('base64url')}`;
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
if (!page) throw new Error('no Okta admin tab (open the -admin.okta.com console in this Chrome and sign in)');
const admin = new URL(page.url()).origin;
for (const u of people) {
  await page.goto(`${admin}/admin/users`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4500);
  if ((await page.getByText(u.email, { exact: false }).count()) > 0) { console.log(`SKIP    ${u.email} exists`); continue; }
  await page.getByText('Add person', { exact: true }).first().click();
  await page.waitForSelector('input[name="profile.firstName"]', { timeout: 10000 });
  await page.locator('input[name="profile.firstName"]').fill(u.first);
  await page.locator('input[name="profile.lastName"]').fill(u.last);
  await page.locator('input[name="profile.login"]').fill(u.email);
  await page.locator('input[name="profile.email"]').fill(u.email);
  const g = page.locator('input[name="groupIds"]'); await g.click(); await g.pressSequentially(u.group.slice(0, 7), { delay: 80 }); await page.waitForTimeout(2500);
  // the suggestion list only opens on real keystrokes; click the row that shows the full group name
  await page.getByText(u.group, { exact: true }).last().click({ timeout: 5000 });
  await page.getByText('I will set password', { exact: true }).click();
  await page.locator('input[name="credentials.password.value"]').fill(pw());
  // default is "must change password at first login", which leaves the user in status Password expired instead of Active
  const chg = page.locator('input[name="__changePasswordFirstLogin__"]');
  if (await chg.isChecked().catch(() => false)) await page.getByText('User must change password on first login', { exact: false }).first().click();
  if (await chg.isChecked().catch(() => false)) throw new Error('could not clear "must change password on first login"');
  await page.locator('input[type=submit][value="Save"], input.button-primary[type=submit]').first().click();
  await page.waitForTimeout(4000);
  await page.goto(`${admin}/admin/users`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3500);
  const ok = (await page.getByText(u.email, { exact: false }).count()) > 0;
  console.log(`${ok ? 'CREATED' : 'FAIL   '} ${u.email} -> ${u.group}`);
}
await browser.close();
