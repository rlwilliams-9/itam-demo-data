// sam-create-software-model-ui: creates a software model (cmdb_software_product_model) through its record form, as a SAM admin does
// (License operations > Licensing > Software models > New; the same form in classic UI at cmdb_software_product_model.do?sys_id=-1).
// Why classic URL: the workspace list route was not mapped; the form, its client scripts and business rules are the same. Reference fields are
// set with g_form.setValue (fires the form's onChange scripts), then Submit is clicked. Nothing computed is written.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-create-software-model-ui.mjs <manufacturer sys_id> <samp_sw_product sys_id> [<discovery map sys_id>] [field=value ...]
// Optional field=value pairs are set after the product, in the order given (for example edition_operator=is edition=Standard
// version_operator=is version=2016 for an edition- and version-specific model). Set an operator before its value: the form's
// onChange of the operator clears the value field.
// Prints "created: <sys_id>" on success. Caller does the natural-key check (re-running creates another model) and tags the record.
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const argv = process.argv.slice(2);
const extras = argv.filter((a) => /^[a-z_]+=/.test(a)).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]);
const [manufacturer, product, discoveryMap] = argv.filter((a) => !/^[a-z_]+=/.test(a));
if (!manufacturer || !product) throw new Error('usage: <manufacturer sys_id> <samp_sw_product sys_id> [discovery map sys_id]');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const page = await browser.contexts()[0].newPage();
await page.goto(`${base}/cmdb_software_product_model.do?sys_id=-1`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#sys_original\\.cmdb_software_product_model\\.sys_id, form', { timeout: 20000 });
await page.waitForTimeout(3000);
const set = async (field, id) => { await page.evaluate(([f, v]) => g_form.setValue(f, v), [field, id]); await page.waitForTimeout(1500); };
await set('manufacturer', manufacturer);
await set('product', product);
if (discoveryMap) await set('discovery_map', discoveryMap);
for (const [f, v] of extras) await set(f, v);
if (extras.length) console.log('fields:', JSON.stringify(await page.evaluate((fs) => fs.map((f) => [f, g_form.getValue(f)]), extras.map(([f]) => f))));
const state = await page.evaluate(() => ({ name: g_form.getDisplayValue ? g_form.getDisplayValue('product') : '', missing: g_form.getMissingFields() }));
console.log(`form: product ${state.name}, missing ${JSON.stringify(state.missing)}`);
if (state.missing.length) throw new Error('mandatory fields still empty; not submitting');
// Save (insert and stay), the form's context-menu Save. Clicking Submit (#sysverb_insert) inserts the record but returns to the previous
// page (home), so the new sys_id never shows in the URL (2026-12-02: the model was created, the driver reported a failure).
await page.evaluate(() => gsftSubmit(null, g_form.getFormElement(), 'sysverb_insert_and_stay'));
// Insert can take a minute or more: a model with a suite discovery map makes the form's rules create every suite component and downgrade
// model first (Microsoft 365 E5: 124 models, 2026-11-30). Wait for the saved record's sys_id in the URL; never read g_form's unique value
// of the unsaved form (it is not the inserted record's sys_id).
let id = '';
for (let i = 0; i < 60 && !id; i++) {
  await page.waitForTimeout(3000);
  id = page.url().match(/sys_id=([0-9a-f]{32})/)?.[1] ?? '';
}
if (!/^[0-9a-f]{32}$/.test(id)) throw new Error(`submit did not create a record (at ${page.url()})`);
console.log(`created: ${id}`);
await page.close(); await browser.close();
