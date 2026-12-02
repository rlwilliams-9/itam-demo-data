// sam-set-entitlement-end-date-ui: changes the End date of a subscription entitlement (alm_license) on the entitlement form, the
// way a SAM admin edits a renewal date. Used so the Renewals calendar shows entitlements with no contract (Slack, Asana). Only
// end_date is written; the date is an offset in days from the run, as the seeded data rules require.
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL.
// DRY_RUN defaults to 1: opens the form, prints current and new end date, saves nothing. DRY_RUN=0 presses Update.
// Sign-in stays with the user: attach to a headed browser the user has signed in.
// Usage: node scripts/ui/sam-set-entitlement-end-date-ui.mjs <alm_license sys_id> <days from today>

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const DRY_RUN = process.env.DRY_RUN !== '0';
const [sysId, offset] = process.argv.slice(2);
if (!sysId || offset === undefined) throw new Error('usage: <alm_license sys_id> <days from today>');
const d = new Date(); d.setUTCDate(d.getUTCDate() + Number(offset));
const newDate = d.toISOString().slice(0, 10);
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent(`alm_license.do?sys_id=${sysId}`)}`, { waitUntil: 'domcontentloaded' });
let f;
for (let i = 0; i < 20 && !f; i++) {
  const c = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_license.do`));
  if (c && (await c.evaluate(() => typeof g_form !== 'undefined').catch(() => false))) f = c; else await page.waitForTimeout(1000);
}
if (!f) throw new Error('entitlement form not ready (signed in?)');
const cur = await f.evaluate(() => `${g_form.getDisplayValue('display_name') || g_form.getValue('display_name')} | type ${g_form.getValue('license_type')} | rights ${g_form.getValue('rights')} | end_date ${g_form.getValue('end_date')}`);
console.log(`${cur} -> end_date ${newDate}`);
if (DRY_RUN) { console.log('DRY_RUN=1: nothing saved'); await browser.close(); process.exit(0); }
await f.evaluate((v) => g_form.setValue('end_date', v), newDate);
await page.waitForTimeout(1500);
await f.locator('#sysverb_update').first().click();
await page.waitForTimeout(6000);
console.log('saved; now at', page.url().slice(0, 100));
await browser.close();
