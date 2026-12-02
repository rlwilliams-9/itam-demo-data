// sam-update-license-rights-ui: changes purchased_rights on an existing software license (alm_license) the way a SAM admin does: open the
// license form, set "Purchased rights", Save. The form's onLoad script then recalculates total cost (see sam-open-license-cost-ui.mjs).
// Used by Probe step 4 (Enterprise Per Processor restored to 12 rights after the LNX05 host added 2 processors; see
// reference/flows/SAM_Oracle_stage_ladder.md, Probe E1 traps).
//
// DRY_RUN defaults to 1: prints the plan only. DRY_RUN=0 opens the form, sets the rights and saves.
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: DRY_RUN=0 node scripts/ui/sam-update-license-rights-ui.mjs <alm_license sys_id> <new purchased rights>

import { createRequire } from 'node:module';
const [license, rights] = process.argv.slice(2);
if (!license || !rights) throw new Error('usage: <alm_license sys_id> <purchased rights>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open ${base}/alm_license.do?sys_id=${license}, set purchased_rights to ${rights}, Save. created 0 / updated 1 / skipped 0`);
  process.exit(0);
}
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
const target = encodeURIComponent(`alm_license.do?sys_id=${license}`);
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_license.do`));
if (!f) throw new Error('license form frame not found (signed in?)');
const before = await f.evaluate(() => g_form.getValue('purchased_rights'));
// real keystrokes into the field, then the form's own Save button (g_form.save() from script did not commit)
const field = f.locator('input[id="alm_license.purchased_rights"]').first();
await field.click(); await page.keyboard.press('Meta+A'); await page.keyboard.type(String(rights), { delay: 60 }); await page.keyboard.press('Tab');
await page.waitForTimeout(1500);
await f.locator('#sysverb_update, button#sysverb_update_bottom').first().click();
await page.waitForTimeout(9000);
const after = await f.evaluate(() => g_form.getValue('purchased_rights'));
console.log(`purchased_rights ${before} -> ${after} (saved, cost recalculated on load)`);
await browser.close();
