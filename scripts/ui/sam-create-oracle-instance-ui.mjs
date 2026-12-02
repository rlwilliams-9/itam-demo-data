// sam-create-oracle-instance-ui: creates an Oracle database instance (cmdb_ci_db_ora_instance) the way a user does: New record, fill the fields, Save.
// Used by Probe E2 (VMware) because the IRE cannot host an Oracle instance on a VM (see reference/flows/SAM_Oracle_stage_ladder.md, Probe E2).
// The VM relation is added separately (Related Items).
// View note: on this instance the Default view form has version/sid/edition/cdb_yn/tcp_port but no comments; the CMDB view (cmdb_browse) has
// comments but no version. So the record is created on the Default view and the source tag is added on the saved record in cmdb_browse.
// Fields sid, edition, cdb_yn, tcp_port are on the form through the form-layout change recorded in the doc (cache cleared 2026-11-06).
//
// DRY_RUN defaults to 1: prints the plan only. DRY_RUN=0 creates the record and then tags it.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: DRY_RUN=0 node scripts/ui/sam-create-oracle-instance-ui.mjs <name> <sid> <edition> <version> <cdb_yn YES|NO> <tcp_port> "<comments tag>"

import { createRequire } from 'node:module';
const [name, sid, edition, version, cdb, port, tag] = process.argv.slice(2);
if (!name || !sid || !edition || !version || !cdb || !port || !tag) throw new Error('usage: <name> <sid> <edition> <version> <YES|NO> <port> "<tag>"');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open a new cmdb_ci_db_ora_instance (view Default view) and set name=${name}, sid=${sid}, edition=${edition}, version=${version}, cdb_yn=${cdb}, tcp_port=${port}, Save; then open the saved record (view cmdb_browse) and set comments=${tag}, Save. created 1 / updated 1 / skipped 0`);
  process.exit(0);
}
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
const formFrame = () => page.frames().find((fr) => fr.url().startsWith(`${base}/cmdb_ci_db_ora_instance.do`));
const setText = async (f, field, value) => {
  const id = await f.evaluate((n) => g_form.getControl(n).id, field);
  const el = f.locator(`[id="${id}"]`).first();
  await el.click(); await page.keyboard.press('Meta+A'); await page.keyboard.type(String(value), { delay: 30 }); await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
};

// 1. create on the Default view
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent('cmdb_ci_db_ora_instance.do?sys_id=-1&sysparm_view=Default view')}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(10000);
let f = formFrame();
if (!f) throw new Error('instance form frame not found (signed in?)');
await setText(f, 'name', name);
await setText(f, 'sid', sid);
await setText(f, 'edition', edition);
await setText(f, 'version', version);
await setText(f, 'tcp_port', port);
await setText(f, 'cdb_yn', cdb);
await f.locator('#sysverb_insert, #sysverb_insert_bottom').first().click();
await page.waitForTimeout(9000);
const id = page.url().match(/cmdb_ci_db_ora_instance\.do\?sys_id=([0-9a-f]{32})/)?.[1];
if (!id) throw new Error(`save did not reach the record (at ${page.url()})`);
console.log(`created ${id}`);

// 2. tag the saved record on the CMDB view (comments)
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent(`cmdb_ci_db_ora_instance.do?sys_id=${id}&sysparm_view=cmdb_browse`)}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(10000);
f = formFrame();
await setText(f, 'comments', tag);
await f.locator('#sysverb_update, #sysverb_update_bottom').first().click();
await page.waitForTimeout(9000);
console.log(`tagged ${id}`);
await browser.close();
