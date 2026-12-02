// sam-open-license-cost-ui: opens a software license (alm_license) form in the browser the way a SAM admin does. The form's onLoad client
// script "Update total_cost on load W" recalculates total cost (unit_cost x purchased_rights, prorated for subscriptions) and saves it
// through GlideAjax SAMPAjaxProcessor.fixEntitlementTotalCost. `cost` has NO server-side calculation, so a license created or edited by
// script/REST keeps cost 0 (and samp_license_metric_result.total_spend stays 0) until someone opens it in the UI. Nothing computed is typed.
//
// DRY_RUN defaults to 1: prints the plan only (opening the form is the write). DRY_RUN=0 opens the form and prints the cost shown.
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: DRY_RUN=0 node scripts/ui/sam-open-license-cost-ui.mjs <alm_license sys_id>

import { createRequire } from 'node:module';
const license = process.argv[2];
if (!license) throw new Error('usage: <alm_license sys_id>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open ${base}/alm_license.do?sys_id=${license} and let the onLoad script save total cost. created 0 / updated 1 (cost) / skipped 0`);
  process.exit(0);
}
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages()[0];
const target = encodeURIComponent(`alm_license.do?sys_id=${license}`);
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_license.do`));
if (!f) throw new Error('license form frame not found (signed in?)');
console.log('form shows: unit_cost', await f.evaluate(() => g_form.getValue('unit_cost')), '| purchased_rights', await f.evaluate(() => g_form.getValue('purchased_rights')), '| cost', await f.evaluate(() => g_form.getValue('cost')));
await page.waitForTimeout(3000);
await browser.close();
