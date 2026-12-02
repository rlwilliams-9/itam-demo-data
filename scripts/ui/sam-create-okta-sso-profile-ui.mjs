// sam-create-okta-sso-profile-ui: creates ONE Okta SSO integration profile (samp_sso_integration_profile, profile_type okta) the way a SAM admin
// does in the Software Asset Workspace: License operations > User subscription > SSO integration profiles > New > Integration Type "Okta" >
// Continue > fill > Submit. Observed 2026-10-29 on rlwap4: Display name is the only required field; Status starts Draft; "Download applications,
// users, and groups" is checked and locked; "Download activity" and "Reclaim subscription" default on; no credentials needed to submit.
// Direct URL used for the form: /now/softwareasset/record/samp_sso_integration_profile/-1/params/query/profile_type%3Dokta (what Continue opens).
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-create-okta-sso-profile-ui.mjs "<display name>" [--create-subscriptions]
// Prints "created: <sys_id>". Caller does the natural-key check (re-running creates another profile).
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const args = process.argv.slice(2);
const createSubs = args.includes('--create-subscriptions');
const [name] = args.filter((a) => !a.startsWith('--'));
if (!name) throw new Error('usage: "<display name>" [--create-subscriptions]');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const page = browser.contexts()[0].pages().find((p) => p.url().includes('/now/softwareasset')) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/softwareasset/record/samp_sso_integration_profile/-1/params/query/profile_type%3Dokta`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
await page.getByRole('button', { name: 'Dismiss' }).click({ timeout: 1500 }).catch(() => {});
await page.getByRole('textbox', { name: /Display name/i }).first().fill(name);
if (createSubs) {
  // the input is not click-visible; the visible label toggles it
  await page.getByText('Create Okta subscriptions', { exact: true }).click(); await page.waitForTimeout(800);
  if (!(await page.getByRole('checkbox', { name: /Create Okta subscriptions/i }).isChecked())) throw new Error('Create Okta subscriptions did not tick');
}
await page.keyboard.press('Tab'); await page.waitForTimeout(1000);
await page.getByRole('button', { name: 'Submit', exact: true }).click();
await page.waitForTimeout(9000);
const id = page.url().match(/samp_sso_integration_profile\/([0-9a-f]{32})/)?.[1];
if (!id) throw new Error(`submit did not reach the record (at ${page.url()})`);
console.log(`created: ${id}`);
await browser.close();
