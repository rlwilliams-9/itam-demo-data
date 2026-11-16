// 61-sam-adobe-user-subscription: builds an Adobe Acrobat "User Subscription" entitlement THROUGH THE REAL FLOW and assigns users to it, so the
// Software asset analytics > SaaS overview tab has data. Why: the SaaS indicators (Total spend, True-up cost, Over-licensed amount) only sum
// samp_license_metric_result rows with product.subscription_software=true AND license metric User Subscription; the demo's Adobe licenses use
// Per Device (script 57), so the tab read 0 (reference/tables/SAM_Analytics_and_Dashboards.md).
//
// Steps (all UI drivers, nothing computed is written): create the entitlement (Create entitlement form, Save in Build, Publish) with
// scripts/ui/sam-create-entitlement-ui.mjs, tag it (the form has no comments field), allocate users one at a time with
// scripts/ui/sam-allocate-user-license-ui.mjs (users from scripts/lib/allocation-targets.mjs, never named by the user).
// Then re-run reconciliation (scripts/ui/sam-run-reconciliation-ui.mjs) and the PA jobs (scripts/60-sam-pa-jobs.server.js).
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>
//   PW_CDP=<signed-in headed Chrome debug URL>   node scripts/61-sam-adobe-user-subscription.mjs      default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> PW_CDP=... node scripts/61-sam-adobe-user-subscription.mjs
// Idempotent: the license is found by model + metric + source tag; allocations already present are counted, only the missing ones are added.

import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';
import { pickUsers } from './lib/allocation-targets.mjs';

const BUILD_VERSION = 'sam-2026.10.29.1';
const TAG = sourceTag(BUILD_VERSION);
const day = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const SPEC = { model: 'Adobe Systems Acrobat', metric: 'User Subscription', type: 'Subscription', rights: 20, cost: 180, start: day(-30), end: day(335), users: 12 };

const ui = (script, args) => {
  const r = spawnSync('node', [script, ...args.map(String)], { encoding: 'utf8', env: process.env });
  process.stdout.write(r.stdout);
  if (r.status !== 0) throw new Error(`${script} failed: ${(r.stderr || '').split('\n').find((l) => l.trim()) ?? r.status}`);
  return r.stdout;
};
const createdId = (out) => out.match(/published \(In use\): ([0-9a-f]{32})/)?.[1] ?? (() => { throw new Error('driver did not report a published id'); })();

await confirmInstance();
const [model] = await query('cmdb_software_product_model', `display_name=${SPEC.model}`, ['sys_id'], 1);
if (!model) throw new Error(`software model ${SPEC.model} not found`);
const found = await query('alm_license', `software_model=${model.sys_id}^license_metric.name=${SPEC.metric}^commentsLIKE${TAG}`, ['sys_id', 'rights', 'allocations_available'], 5);
let lic = found[0];
const users = await pickUsers(model.sys_id, SPEC.users);
const have = lic ? await query('alm_entitlement_user', `licensed_by=${lic.sys_id}`, ['assigned_to'], 200) : [];
const haveIds = new Set(have.map((a) => a.assigned_to));
const todoUsers = users.filter((u) => !haveIds.has(u.sys_id));

console.log(`Plan: ${SPEC.model} | ${SPEC.metric} | ${SPEC.type} | ${SPEC.rights} rights x $${SPEC.cost} | ${SPEC.start}..${SPEC.end}`);
console.log(lic ? `SKIP    license exists (${lic.sys_id})` : `${DRY_RUN ? 'WOULD' : 'DO'}     create the entitlement through the form, then tag it ${TAG}`);
for (const u of todoUsers) console.log(`${DRY_RUN ? 'WOULD' : 'DO'}     allocate 1 right to ${u.name} (${u.why})`);
if (!todoUsers.length) console.log('SKIP    all picked users already allocated');

if (!DRY_RUN) {
  try {
    if (!lic) {
      const id = createdId(ui('scripts/ui/sam-create-entitlement-ui.mjs', [SPEC.model, SPEC.metric, SPEC.rights, SPEC.cost, '--type', SPEC.type, '--start', SPEC.start, '--end', SPEC.end]));
      await update('alm_license', id, { comments: TAG });
      lic = { sys_id: id };
      counts.created++;
    } else counts.skipped++;
    for (const u of todoUsers) { ui('scripts/ui/sam-allocate-user-license-ui.mjs', [lic.sys_id, u.sys_id, 1]); counts.created++; }
  } catch (e) { counts.failed++; console.log(`FAIL    ${e.message}`); }
} else { counts.created += (lic ? 0 : 1) + todoUsers.length; }

// verify (read-only): license published with the expected rights and one allocation row per picked user
let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN && lic) {
  const [l] = await query('alm_license', `sys_id=${lic.sys_id}`, ['install_status', 'rights', 'allocations_available', 'license_metric.name', 'product_type'], 1);
  const rows = await query('alm_entitlement_user', `licensed_by=${lic.sys_id}`, ['assigned_to', 'quantity'], 200);
  const ok = l['license_metric.name'] === SPEC.metric && Number(l.rights) === SPEC.rights && rows.length >= users.length && Number(l.allocations_available) === SPEC.rights - rows.reduce((s, r) => s + Number(r.quantity), 0);
  console.log(`license: state ${l.install_status}, metric ${l['license_metric.name']}, type ${l.product_type}, rights ${l.rights}, available ${l.allocations_available}; user allocations ${rows.length}`);
  verify = ok ? 'PASS' : 'FAIL (see above)';
}
printSummary(verify);
