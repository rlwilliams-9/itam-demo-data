// sam-set-number-field-ui: sets one numeric or currency field on an existing record by typing into its visible input (real keystrokes), then
// presses the form's own Update/Save button, the way an admin does. Used for samp_override_license_cost.license_cost (track 2 tier test,
// reference/flows/SAM_Oracle_stage_ladder.md). The currency field has no visible select, so sam-set-field-ui.mjs (select and checkbox only)
// cannot set it. Pattern from sam-update-license-rights-ui.mjs.
//
// DRY_RUN defaults to 1: prints the plan only. DRY_RUN=0 opens the form, types the value, saves and reads it back.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: DRY_RUN=0 node scripts/ui/sam-set-number-field-ui.mjs <table> <sys_id> <field> <value>

import { createRequire } from 'node:module';
const [table, sysId, field, value] = process.argv.slice(2);
if (!table || !sysId || !field || value === undefined) throw new Error('usage: <table> <sys_id> <field> <value>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open ${base}/${table}.do?sys_id=${sysId}, type ${field} = ${value}, Save, read back. created 0 / updated 1 / skipped 0`);
  process.exit(0);
}
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
const target = encodeURIComponent(`${table}.do?sys_id=${sysId}`);
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/${table}.do`));
if (!f) throw new Error(`${table} form frame not found (signed in?)`);
const before = await f.evaluate((fl) => g_form.getValue(fl), field);
// currency fields: the visible input is `<field>.display`; the plain `<field>` input is hidden
const input = f.locator(`input[id="${table}.${field}.display"], input[id="${table}.${field}"][type="text"]`).first();
if (!(await input.count())) throw new Error(`no visible input ${table}.${field}`);
await input.click(); await page.keyboard.press('Meta+A'); await page.keyboard.type(String(value), { delay: 60 }); await page.keyboard.press('Tab');
await page.waitForTimeout(1500);
const typed = await f.evaluate((fl) => g_form.getValue(fl), field);
await f.locator('#sysverb_update').first().click();
await page.waitForTimeout(6000);
const after = await f.evaluate((fl) => g_form.getValue(fl), field).catch(() => '(form reloaded)');
console.log(`${table}.${field}: ${before} -> typed ${typed} -> saved ${after}`);
await browser.close();
