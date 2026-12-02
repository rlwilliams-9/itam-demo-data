// sam-create-m365-profile-ui: creates ONE Microsoft 365 integration profile (samp_sw_subscription_profile, profile_type microsoft_office_365)
// the way a SAM admin does in the Software Asset Workspace (Direct integration profiles > New > Microsoft 365 > Create New Integration
// Profile > Submit). Observed 2026-11-30 on rlwap4: required fields Display name, Client Id, Tenant name or Id, Client secret; Permission
// type Application; Download subscriptions checked and locked; Download activity checked; Reclaim subscriptions optional. The form's
// business rules ("Create Office 365 OAuth app and REST msg", "Manage M365 OAuth permissions") create the OAuth app and REST message.
// MOCK FEED: there is no Microsoft tenant (decision 2026-11-30). The caller passes PLACEHOLDER values that are not credentials for anything;
// never pass a real client secret here. Reclaim subscriptions is left OFF so nothing ever tries to remove a Microsoft licence.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-create-m365-profile-ui.mjs "<display name>" <placeholder client id> <placeholder tenant> <placeholder secret>
// Prints "created: <sys_id>". Caller does the natural-key check (re-running creates another profile).
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [name, clientId, tenant, secret] = process.argv.slice(2);
if (!name || !clientId || !tenant || !secret) throw new Error('usage: "<display name>" <client id> <tenant> <secret> (placeholders only)');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/softwareasset/record/samp_sw_subscription_profile/-1/params/query/profile_type%3Dmicrosoft_office_365`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(12000);
await page.getByRole('button', { name: 'Dismiss' }).click({ timeout: 1500 }).catch(() => {});
const fill = async (label, value) => {
  const box = page.getByRole('textbox', { name: new RegExp(`^${label}`, 'i') }).first();
  await box.click(); await box.fill(value); await page.keyboard.press('Tab'); await page.waitForTimeout(800);
};
await fill('Display name', name);
await fill('Client Id', clientId);
await fill('Tenant name or Id', tenant);
await fill('Client secret', secret);
// Reclaim subscriptions must stay off (no tenant to reclaim from)
const reclaim = page.getByRole('checkbox', { name: /Reclaim subscriptions/i }).first();
if (await reclaim.isChecked().catch(() => false)) { await reclaim.click(); await page.waitForTimeout(800); }
await page.getByRole('button', { name: 'Submit', exact: true }).click();
let id = '';
for (let i = 0; i < 20 && !id; i++) { await page.waitForTimeout(3000); id = page.url().match(/samp_sw_subscription_profile\/([0-9a-f]{32})/)?.[1] ?? ''; }
if (!id) { await page.screenshot({ path: 'captures/m365-profile-submit-failed.png' }).catch(() => {}); throw new Error(`submit did not reach the record (at ${page.url()}); screenshot captures/m365-profile-submit-failed.png`); }
console.log(`created: ${id}`);
await browser.close();
