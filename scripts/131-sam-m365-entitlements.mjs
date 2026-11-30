// 131-sam-m365-entitlements: probe P2 of reference/use-cases/SAM_microsoft_copilot_e7.md. Creates the Microsoft 365 user subscription
// entitlements of the Copilot / E7 story on the Software Asset Workspace form (Create entitlement > standard form > Save > Publish), as a SAM
// admin does, through scripts/ui/sam-create-entitlement-ui.mjs, then tags each record (the form has no comments field).
// Models come from script 130. Metric "User Subscription". All terms end on the EA anniversary (END_DAYS from the run date), dates relative
// to the run and set once at creation (a re-run skips existing records and never moves dates).
//   Subscription: Microsoft 365 E5 600, Microsoft 365 Copilot 400, Microsoft 365 E7 50, Agent 365 80 (annual unit cost = monthly list x 12).
//   From SA:      Microsoft 365 E5 200 (the probe question: what the form requires for From SA, e.g. a perpetual + SA base).
//   eval "$(<env loader>)"; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>; PW_CDP=http://localhost:9222
//   node scripts/131-sam-m365-entitlements.mjs                 default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/131-sam-m365-entitlements.mjs [key ...]   (keys limit the run, e.g. copilot)
// Idempotent: natural key = software model + license type + this build's tag role in comments.
// Verify: one entitlement per key, metric User Subscription, license type, rights, end date, state.
import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-m365-2026.11.30.1';
const TAG = sourceTag(BUILD_VERSION);
const METRIC = 'User Subscription';
const START_DAYS = -320; // term began about 10.5 months ago
const END_DAYS = 45; // EA anniversary
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const ENTS = [
  { key: 'e5', model: 'Microsoft Microsoft 365 Enterprise E5', type: 'Subscription', rights: 600, unit: 720 },
  { key: 'copilot', model: 'Microsoft Microsoft 365 Copilot', type: 'Subscription', rights: 400, unit: 360 },
  { key: 'e7', model: 'Microsoft Microsoft 365 Enterprise E7', type: 'Subscription', rights: 50, unit: 1188 },
  { key: 'agent365', model: 'Microsoft Agent 365', type: 'Subscription', rights: 80, unit: 180 },
  { key: 'e5_from_sa', model: 'Microsoft Microsoft 365 Enterprise E5', type: 'From SA', rights: 200, unit: 540 },
];
const only = process.argv.slice(2);
const todo = only.length ? ENTS.filter((e) => only.includes(e.key)) : ENTS;

await confirmInstance();
for (const e of todo) {
  const role = `role:m365-${e.key}`;
  const [m] = await query('cmdb_software_product_model', `display_name=${e.model}^descriptionSTARTSWITHsource:itam-demo-data`, ['sys_id'], 1);
  if (!m) { counts.failed++; console.log(`FAIL    ${e.key}: model "${e.model}" not found (run script 130)`); continue; }
  e.modelId = m.sys_id;
  const [have] = await query('alm_license', `software_model=${m.sys_id}^commentsENDSWITH${role}`, ['sys_id', 'display_name'], 1);
  if (have) { counts.skipped++; console.log(`SKIP    ${e.key}: exists ${have.sys_id}`); continue; }
  // a record this build's driver made but could not tag (driver or tag step stopped): same model, type and end date, no comments -> adopt it
  const typeValue = { Subscription: 'subscription', 'From SA': 'from_sa' }[e.type];
  const [orphan] = await query('alm_license', `software_model=${m.sys_id}^product_type=${typeValue}^end_date=${day(END_DAYS)}^commentsISEMPTY`, ['sys_id'], 1);
  if (orphan) {
    if (DRY_RUN) { counts.updated++; console.log(`WOULD   ${e.key}: adopt untagged ${orphan.sys_id}`); continue; }
    await update('alm_license', orphan.sys_id, { comments: `${TAG};${role}` }); counts.updated++; console.log(`ADOPT   ${e.key} ${orphan.sys_id}`); continue;
  }
  const argv = ['scripts/ui/sam-create-entitlement-ui.mjs', e.model, METRIC, String(e.rights), String(e.unit), '--type', e.type, '--start', day(START_DAYS), '--end', day(END_DAYS), '--period', 'Annually'];
  if (DRY_RUN) { counts.created++; console.log(`WOULD   ${e.key}: ${e.type}, ${METRIC}, ${e.rights} x ${e.unit}, ${day(START_DAYS)}..${day(END_DAYS)}; tag ${TAG};${role}`); continue; }
  const started = new Date(Date.now() - 60000).toISOString().replace('T', ' ').slice(0, 19);
  let r = spawnSync('node', argv, { encoding: 'utf8', env: process.env, timeout: 300000 });
  if (r.status !== 0 && !/saved in Build/.test(r.stdout || '')) { console.log(`RETRY   ${e.key}: driver stopped before Save (workspace first load), once more`); r = spawnSync('node', argv, { encoding: 'utf8', env: process.env, timeout: 300000 }); }
  process.stdout.write((r.stdout || '').split('\n').map((l) => `   | ${l}`).join('\n') + '\n');
  if (r.status !== 0) process.stdout.write((r.stderr || '').split('\n').slice(0, 6).map((l) => `   ! ${l}`).join('\n') + '\n');
  // the new record: this model, created since the driver started, not yet tagged
  const [made] = await query('alm_license', `software_model=${m.sys_id}^sys_created_on>=${started}^commentsISEMPTY^ORDERBYDESCsys_created_on`, ['sys_id', 'install_status'], 1);
  if (!made) { counts.failed++; console.log(`FAIL    ${e.key}: no new entitlement found`); continue; }
  await update('alm_license', made.sys_id, { comments: `${TAG};${role}` });
  counts.created++; console.log(`CREATED ${e.key} ${made.sys_id} (driver exit ${r.status})`);
}

let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN) {
  let ok = true;
  for (const e of todo) {
    const rows = e.modelId ? await query('alm_license', `software_model=${e.modelId}^commentsENDSWITHrole:m365-${e.key}`, ['sys_id', 'product_type', 'license_metric.name', 'rights', 'unit_cost', 'cost', 'start_date', 'end_date', 'install_status', 'maintenance', 'subscription_period'], 5) : [];
    if (rows.length !== 1) { ok = false; console.log(`${e.key}: ${rows.length} entitlements (expected 1)`); continue; }
    const x = rows[0];
    console.log(`${e.key}: type ${x.product_type} | metric ${x['license_metric.name']} | rights ${x.rights} | unit ${x.unit_cost} | cost ${x.cost} | ${x.start_date}..${x.end_date} | status ${x.install_status} | maintenance ${x.maintenance} | period ${x.subscription_period}`);
    if (x['license_metric.name'] !== METRIC || Number(x.rights) !== e.rights) ok = false;
  }
  verify = ok ? 'PASS' : 'FAIL (see above)';
}
printSummary(verify);
