// sam-create-resource-value-ui: creates one Resource Value record (samp_sw_resource_value) for a software model, the way a SAM admin enters
// consumed units for a resource metric (Employee, Resource Value Unit, ...): the classic form at samp_sw_resource_value.do?sys_id=-1, fields
// set with g_form, then Submit. Nothing computed is written: only name, software model and units consumed. Used by track 2 (Java SE Employee,
// reference/flows/SAM_Oracle_stage_ladder.md, Track 2).
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright), SN_INSTANCE_URL. Sign-in stays with
// the user. DRY_RUN defaults to 1 (prints the plan only; no browser). DRY_RUN=0 submits the form and prints the new sys_id.
// Usage: DRY_RUN=0 node scripts/ui/sam-create-resource-value-ui.mjs "<record name>" <software model sys_id> <units consumed>
// Re-running creates another record: the caller checks the natural key (name + model) first.

import { createRequire } from 'node:module';
const [name, model, units] = process.argv.slice(2);
if (!name || !model || !units) throw new Error('usage: <record name> <software model sys_id> <units consumed>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open ${base}/samp_sw_resource_value.do?sys_id=-1, set name "${name}", software_model ${model}, units_consumed ${units}, Submit. created 1 / updated 0 / skipped 0`);
  process.exit(0);
}
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent('samp_sw_resource_value.do?sys_id=-1')}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/samp_sw_resource_value.do`));
if (!f) throw new Error('resource value form frame not found (signed in?)');
await f.evaluate(([n, m, u]) => { g_form.setValue('name', n); g_form.setValue('software_model', m); g_form.setValue('units_consumed', u); }, [name, model, units]);
await page.waitForTimeout(1500);
console.log('name:', await f.evaluate(() => g_form.getValue('name')), '| model:', await f.evaluate(() => g_form.getDisplayValue('software_model')), '| units:', await f.evaluate(() => g_form.getValue('units_consumed')));
await f.locator('#sysverb_insert').first().click();
await page.waitForTimeout(6000);
console.log('submitted; now at', page.url().slice(0, 140));
await browser.close();
