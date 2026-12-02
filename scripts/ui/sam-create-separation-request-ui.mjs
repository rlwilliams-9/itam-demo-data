// sam-create-separation-request-ui: creates an employee-separation asset reclamation request the way a user does, by submitting the
// asset_reclamation_request form in the platform UI (classic form in the shell). Nothing computed is written: the insert starts the
// hardware, software and common reclamation flows, which create the lines and tasks (samp_asset_reclaim_line type user_reclamation,
// samp_asset_reclaim_task, sn_hamp_asset_reclaim_line). There is no UI button that does this differently; the form is the user's path.
// Purpose: answers two open SAM questions ("are user_reclamation lines created only for employee separation?" and "who gets the software
// line tasks?") by observing a real run. Observe the result afterwards with read-only REST reads.
//
// Form facts learned by driving it (2026-11-05):
//   - requested_by 'hr' (a choice) is rejected by the platform ("Invalid insert", nothing created) even for an admin with valid assets;
//     'asset_manager' is the value that works (same as the HAM seeds), so that is what this driver sets.
//   - Reference and list fields must be given their display value as the third argument of g_form.setValue and each field needs a pause,
//     otherwise a client script clears them and the insert is aborted. Match the INNER frame by URL prefix (the shell frame has no g_form).
//   - The form has no description field; work notes carry the source tag.
//
// DRY_RUN defaults to ON: opens the new-record form, checks the fields exist, prints exactly what would be set, and does not submit.
// DRY_RUN=0 submits it. Requires a signed-in debug browser (sign-in stays with the user).
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL, DRY_RUN.
// Usage: node scripts/ui/sam-create-separation-request-ui.mjs <requested_for sys_id> "<requested_for name>" <asset sys_id> "<asset display name>" [reclaim_method=drop_off] [days_ahead=3]
// Idempotency: refuses to submit when an open request (state 1 or 2) already holds the asset.

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

const VERSION = 'sam-2026.11.05.1';
const SOURCE = 'source:itam-demo-data';
const DRY_RUN = process.env.DRY_RUN !== '0';
const [requestedFor, requestedForName, asset, assetName, method = 'drop_off', daysAhead = '3'] = process.argv.slice(2);
if (!requestedFor || !requestedForName || !asset || !assetName) throw new Error('usage: <requested_for sys_id> "<name>" <asset sys_id> "<asset display name>" [method] [days_ahead]');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const d = new Date(); d.setDate(d.getDate() + Number(daysAhead));
const reclaimDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Order matters: later fields depend on earlier ones. [field, value, display value]
const steps = [
  ['requested_by', 'asset_manager'],
  ['requested_for', requestedFor, requestedForName],
  ['employee_separation', 'true'],
  ['assets', asset, assetName],
  ['reclaim_method', method],
  ['reclaim_date', reclaimDate],
  ['work_notes', `Employee separation test ${SOURCE};build:${VERSION}`],
];

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent('asset_reclamation_request.do?sys_id=-1')}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/asset_reclamation_request.do`));
if (!f) throw new Error('request form frame not found (signed in?)');

const present = await f.evaluate((names) => Object.fromEntries(names.map((n) => [n, g_form.hasField(n)])), steps.map((s) => s[0]));
console.log('fields on the form:', JSON.stringify(present));
const existing = await f.evaluate(async (id) => {
  const r = await fetch(`/api/now/table/asset_reclamation_request?sysparm_query=stateIN1,2^assetsCONTAINS${id}&sysparm_fields=number&sysparm_limit=5`, { headers: { Accept: 'application/json', 'X-UserToken': window.g_ck } });
  return r.ok ? (await r.json()).result.map((x) => x.number) : `HTTP ${r.status}`;
}, asset);
console.log('open requests already holding the asset:', JSON.stringify(existing));
console.log(`${DRY_RUN ? 'DRY RUN, would set' : 'setting'}:`, JSON.stringify(Object.fromEntries(steps.map((s) => [s[0], s[1]]))));
if (DRY_RUN) { console.log('dry run: nothing submitted (DRY_RUN=0 to submit)'); await browser.close(); process.exit(0); }
if (Array.isArray(existing) && existing.length) throw new Error(`asset already on open request ${existing.join(', ')}; not submitting`);

for (const [k, v, disp] of steps) {
  if (!present[k]) throw new Error(`field ${k} missing on the form`);
  await f.evaluate(([n, val, dv]) => (dv ? g_form.setValue(n, val, dv) : g_form.setValue(n, val)), [k, v, disp]);
  await page.waitForTimeout(2000);
}
const echoed = await f.evaluate((names) => Object.fromEntries(names.map((n) => [n, g_form.getValue(n)])), steps.map((s) => s[0]));
console.log('form now holds:', JSON.stringify(echoed));
for (const [k, v] of steps) if (k !== 'work_notes' && echoed[k] !== v) throw new Error(`field ${k} did not stick (${echoed[k]}); not submitting`);
await f.locator('#sysverb_insert').first().click();
await page.waitForTimeout(7000);
console.log('submitted; now at', page.url().slice(0, 140));
await browser.close();
