// sam-set-field-ui: sets one user-entered field on an existing record through its own form, then the form's Save button, the way an
// admin does in the UI. Used by Probe F (reference/flows/SAM_Oracle_stage_ladder.md): Standard NUP license install_status back to In use (1),
// and cmdb_software_product_model.auto_generate_client_access_for_allocations on Oracle Database Standard.
// Checkbox fields take "true" / "false"; choice fields take the choice value (e.g. "1" for In use); reference fields take the sys_id.
// The form is read back after Save.
//
// DRY_RUN defaults to 1: prints the plan only. DRY_RUN=0 opens the form, sets the field, saves, and reads the value back.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: DRY_RUN=0 node scripts/ui/sam-set-field-ui.mjs <table> <sys_id> <field> <value>

import { createRequire } from 'node:module';
const [table, sysId, field, value] = process.argv.slice(2);
if (!table || !sysId || !field || value === undefined) throw new Error('usage: <table> <sys_id> <field> <value>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
if ((process.env.DRY_RUN ?? '1') !== '0') {
  console.log(`DRY_RUN: would open ${base}/${table}.do?sys_id=${sysId}, set ${field} to "${value}", Save, read back. created 0 / updated 1 / skipped 0`);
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
// ServiceNow renders a checkbox as a hidden input plus a visible input id "ni.<table>.<field>"
const checkbox = f.locator(`[id="ni.${table}.${field}"][type="checkbox"]`);
const el = (await checkbox.count()) ? checkbox : f.locator(`[id="${table}.${field}"]`).first();
const tag = await el.evaluate((n) => n.tagName.toLowerCase() + ':' + (n.type || ''));
if (tag === 'input:checkbox') {
  const want = value === 'true';
  // the visible checkbox is covered by its label, so a plain click times out; force the click on the checkbox itself
  if ((await el.isChecked()) !== want) await el.click({ force: true });
} else if (tag.startsWith('select')) {
  await el.selectOption(String(value));
} else if (tag.startsWith('input:') && ['text', 'number', ''].includes(tag.split(':')[1])) {
  // text or number input: real keystrokes, as a user types, then Tab to commit
  await el.click(); await page.keyboard.press('Meta+A'); await page.keyboard.type(String(value), { delay: 60 }); await page.keyboard.press('Tab');
} else if (tag === 'input:hidden' && (await f.locator(`[id="sys_display.${table}.${field}"]`).count())) {
  // reference field: the value sits in a hidden input beside the visible display box; set it with g_form.setValue (fires the
  // form's onChange scripts, as picking from the lookup does). Value is the referenced record's sys_id. Added 2026-12-02.
  await f.evaluate(([fl, v]) => g_form.setValue(fl, v), [field, String(value)]);
  await page.waitForTimeout(1500);
} else {
  throw new Error(`unsupported control ${tag} for ${field}`);
}
await page.waitForTimeout(800);
await f.locator('#sysverb_update, button#sysverb_update_bottom').first().click();
await page.waitForTimeout(9000);
// Save can navigate the frame away (back to the list or the parent record): re-find the form frame; if it is gone, the caller reads by REST.
const f2 = page.frames().find((fr) => fr.url().startsWith(`${base}/${table}.do`) && fr.url().includes(sysId));
const after = f2 ? await f2.evaluate((fl) => g_form.getValue(fl), field).catch(() => '(not read)') : '(form closed after Save; read by REST)';
console.log(`${table}.${field}: ${before} -> ${after} (control ${tag}, saved)`);
await browser.close();
