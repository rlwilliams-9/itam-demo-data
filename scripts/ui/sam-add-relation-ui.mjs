// sam-add-relation-ui: adds one CI relationship (cmdb_rel_ci) the way an admin does: New relationship form, pick parent and child from the
// reference lists, pick the type, Save. Used by Probe E2 (VMware) to attach the Oracle instance ORCLWSV1 (parent) to VM ITD-WSV-VM01 (child)
// with type "Runs on::Runs", because the IRE cannot host an Oracle instance on a VM (see reference/flows/SAM_Oracle_stage_ladder.md, Probe E2).
// Typing and picking from the list (not setting sys_ids by script). Save only after the three values are checked on the form.
//
// DRY_RUN defaults to 1: prints the plan only. DRY_RUN=0 creates the relationship.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: DRY_RUN=0 node scripts/ui/sam-add-relation-ui.mjs "<parent name>" "<child name>" "<relation type>"

import { createRequire } from 'node:module';
const [parentName, childName, typeName] = process.argv.slice(2);
if (!parentName || !childName || !typeName) throw new Error('usage: "<parent>" "<child>" "<relation type>"');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open a new relationship (cmdb_rel_ci), parent "${parentName}", child "${childName}", type "${typeName}", Save. created 1 / updated 0 / skipped 0`);
  process.exit(0);
}
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
await page.goto(`${base}/cmdb_rel_ci.do?sys_id=-1`, { waitUntil: 'domcontentloaded' });
let f;
for (let i = 0; i < 30; i++) { await page.waitForTimeout(1000); const c = page.frames().find((fr) => fr.url().includes('cmdb_rel_ci.do')); if (c && await c.evaluate(() => typeof g_form !== 'undefined').catch(() => false)) { f = c; break; } }
if (!f) throw new Error('relationship form not ready (signed in?)');

// reference pick: type the name, open the list, take the match, Tab out
const pickRef = async (field, text) => {
  const box = f.locator(`[id="sys_display.cmdb_rel_ci.${field}"]`).first();
  await box.click(); await box.fill(''); await page.keyboard.type(text, { delay: 30 });
  await page.waitForTimeout(2000);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(1000);
  await page.keyboard.press('Tab'); await page.waitForTimeout(800);
  const value = await f.evaluate((n) => g_form.getDisplayValue(n), field);
  console.log(`${field}: ${value}`);
  return value;
};
const parent = await pickRef('parent', parentName);
const child = await pickRef('child', childName);
const type = await pickRef('type', typeName);
if (!parent.includes(parentName) || !child.includes(childName) || !type.includes(typeName.split('::')[0])) {
  throw new Error(`a picked value does not match: parent="${parent}" child="${child}" type="${type}"`);
}
await f.locator('#sysverb_insert, #sysverb_insert_bottom').first().click();
await page.waitForTimeout(9000);
console.log('saved');
await browser.close();
