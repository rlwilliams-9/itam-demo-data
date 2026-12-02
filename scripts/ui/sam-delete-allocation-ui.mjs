// sam-delete-allocation-ui: removes one device allocation (alm_entitlement_asset) the way a SAM admin does, by opening the
// allocation form and pressing Delete (the form's own sysverb_delete button, then the confirmation). Nothing computed is written.
// Used by probe "Track 2" (option allocation removal, reference/flows/SAM_Oracle_stage_ladder.md) to measure whether removing an
// option allocation changes the option count.
//
// DRY_RUN defaults to ON: the script opens the form, prints the allocation it would delete and exits without deleting.
// Set DRY_RUN=0 only on the user's explicit instruction.
//
// Environment: DRY_RUN (default 1), PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL.
// Sign-in stays with the user: attach to a headed browser the user has signed in.
// Usage: DRY_RUN=0 node scripts/ui/sam-delete-allocation-ui.mjs <alm_entitlement_asset sys_id> <expected allocated_to display value>

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [sysId, expectedHost] = process.argv.slice(2);
if (!sysId || !expectedHost) throw new Error('usage: <alm_entitlement_asset sys_id> <expected allocated_to display value>');
const dryRun = process.env.DRY_RUN !== '0';
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const target = encodeURIComponent(`alm_entitlement_asset.do?sys_id=${sysId}`);

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_entitlement_asset.do`));
if (!f) throw new Error('allocation form frame not found (signed in?)');

const before = await f.evaluate(() => ({
  host: g_form.getDisplayValue('allocated_to'),
  qty: g_form.getValue('quantity'),
  licensed_by: g_form.getDisplayValue('licensed_by'),
}));
console.log('form:', JSON.stringify(before));
if (before.host !== expectedHost) {
  throw new Error(`allocated_to is "${before.host}", expected "${expectedHost}": stopping, nothing deleted`);
}
if (dryRun) {
  console.log('DRY_RUN: would press Delete on this allocation. Nothing deleted.');
  await browser.close();
  process.exit(0);
}

await f.locator('#sysverb_delete').first().click();
await page.waitForTimeout(1500);
// Confirmation: the delete modal (#delete_confirm_form) sits inside the form frame; its OK button is #ok_button ("Delete").
await f.locator('#ok_button').first().waitFor({ state: 'visible', timeout: 10000 });
await f.locator('#ok_button').first().click();
console.log('confirmation accepted');
await page.waitForTimeout(5000);
console.log('submitted; now at', page.url().slice(0, 120));
await browser.close();
