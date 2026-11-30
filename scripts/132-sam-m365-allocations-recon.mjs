// 132-sam-m365-allocations-recon: probe P3 of reference/use-cases/SAM_microsoft_copilot_e7.md. Question: with no Microsoft 365 subscription
// rows (no tenant), what does reconciliation show for the User Subscription entitlements of script 131, and do user allocations count as
// consumption? Steps, each the way a SAM admin does it:
//   recon     click Execute Now on "SAM - Software License Reconciliation" (scripts/ui/sam-execute-job-ui.mjs), wait for the new run, print the
//             positions of the five demo entitlements' models.
//   allocate  allocate users on each entitlement's User Allocations form (scripts/ui/sam-allocate-user-license-ui.mjs), in three patterns:
//               3 users: E7 + Copilot              (pays twice: E7 includes Copilot)
//               3 users: E5 + Copilot + Agent 365  (cheaper on E7)
//               4 users: E5 + Copilot              (stays on E5 + add-on)
//             Users come from scripts/lib/allocation-targets.mjs (pickUsers), never named by hand.
//   report    print the positions of the latest completed run (read-only).
//   eval "$(<env loader>)"; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>; PW_CDP=http://localhost:9222
//   node scripts/132-sam-m365-allocations-recon.mjs <recon|allocate|report>        default DRY_RUN: plan only
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/132-sam-m365-allocations-recon.mjs <step>
// Idempotent: an allocation is skipped when the user already holds one on that entitlement; recon always starts a new run (that is the probe).
import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { pickUsers } from './lib/allocation-targets.mjs';

const BUILD_VERSION = 'sam-m365-2026.11.30.1';
const KEYS = ['e5', 'copilot', 'e7', 'agent365', 'e5_from_sa'];
const PATTERNS = [
  { n: 3, keys: ['e7', 'copilot'], why: 'E7 + Copilot (pays twice)' },
  { n: 3, keys: ['e5', 'copilot', 'agent365'], why: 'E5 + Copilot + Agent 365 (cheaper on E7)' },
  { n: 4, keys: ['e5', 'copilot'], why: 'E5 + Copilot' },
];
const step = process.argv[2];
if (!['recon', 'allocate', 'report'].includes(step)) throw new Error('usage: <recon|allocate|report>');

await confirmInstance();
const ents = {};
for (const k of KEYS) {
  const [l] = await query('alm_license', `commentsENDSWITHrole:m365-${k}^commentsLIKE${BUILD_VERSION}`, ['sys_id', 'software_model', 'software_model.display_name', 'rights'], 1);
  if (!l) throw new Error(`entitlement ${k} missing (run script 131)`);
  ents[k] = l;
}

async function report(rrNumber) {
  const models = [...new Set(Object.values(ents).map((e) => e.software_model))];
  const rows = await query('samp_license_metric_result', `reconciliation_result.number=${rrNumber}^software_modelIN${models.join(',')}`,
    ['software_model.display_name', 'license_metric.name', 'rights_owned', 'rights_consumed', 'allocated_in_use', 'allocated_not_in_use', 'not_allocated_in_use', 'unlicensed_subscriptions', 'unlicensed_installs', 'licenses_available', 'true_up_cost', 'over_licensed_amount', 'potential_savings', 'total_spend'], 50);
  console.log(`positions in ${rrNumber}: ${rows.length} metric rows`);
  for (const r of rows) console.log(`  ${r['software_model.display_name']} | ${r['license_metric.name']} | owned ${r.rights_owned} | consumed ${r.rights_consumed} | alloc in use ${r.allocated_in_use} / not in use ${r.allocated_not_in_use} | not alloc in use ${r.not_allocated_in_use} | unlic subs ${r.unlicensed_subscriptions} | available ${r.licenses_available} | true-up ${r.true_up_cost} | over ${r.over_licensed_amount} | savings ${r.potential_savings} | spend ${r.total_spend}`);
  const pr = await query('samp_product_result', `reconciliation_result.number=${rrNumber}^productIN${[...new Set((await query('cmdb_software_product_model', `sys_idIN${models.join(',')}`, ['product'], 10)).map((m) => m.product))].join(',')}`, ['product.prod_name', 'status', 'licensed', 'actionable'], 20);
  for (const p of pr) console.log(`  product ${p['product.prod_name']} | status ${p.status} | licensed ${p.licensed} | actionable ${p.actionable}`);
  const cands = await query('samp_sw_reclamation_candidate', `sys_created_on>=javascript:gs.daysAgoStart(1)^software_modelIN${models.join(',')}`, ['number', 'justification', 'state'], 20).catch(() => []);
  console.log(`  reclamation candidates on these models (last day): ${cands.length}`);
  return rows;
}

let verify = 'DRY RUN (nothing built)';
if (step === 'recon') {
  const [job] = await query('sysauto_script', 'name=SAM - Software License Reconciliation', ['sys_id'], 1);
  const before = new Date(Date.now() - 30000).toISOString().replace('T', ' ').slice(0, 19);
  if (DRY_RUN) { console.log(`WOULD   Execute Now on reconciliation job ${job.sys_id}, then report`); }
  else {
    const r = spawnSync('node', ['scripts/ui/sam-execute-job-ui.mjs', job.sys_id, 'SAM - Software License Reconciliation'], { encoding: 'utf8', env: { ...process.env, DRY_RUN: '0' } });
    process.stdout.write(r.stdout); if (r.status !== 0) { counts.failed++; console.log(`FAIL    ${r.stderr.split('\n')[0]}`); }
    let rr;
    for (let i = 0; i < 90 && !rr; i++) {
      await new Promise((ok) => setTimeout(ok, 20000));
      [rr] = await query('samp_reconciliation_result', `sys_created_on>=${before}^statusINcompleted,partially completed`, ['number', 'status'], 1);
    }
    if (!rr) { counts.failed++; verify = 'FAIL (no completed reconciliation within 30 min)'; }
    else { console.log(`run ${rr.number} ${rr.status}`); const rows = await report(rr.number); verify = rows.length ? `PASS (${rr.number}, ${rows.length} rows)` : `NO ROWS for the demo models in ${rr.number} (reported, that is a probe answer)`; }
  }
} else if (step === 'report') {
  const [rr] = await query('samp_reconciliation_result', 'statusINcompleted,partially completed^ORDERBYDESCsys_created_on', ['number'], 1);
  await report(rr.number); verify = `read ${rr.number}`;
} else {
  const users = await pickUsers(ents.copilot.software_model, PATTERNS.reduce((a, p) => a + p.n, 0));
  let i = 0;
  for (const p of PATTERNS) for (let j = 0; j < p.n; j++) {
    const u = users[i++]; if (!u) { counts.failed++; console.log('FAIL    not enough users'); continue; }
    for (const k of p.keys) {
      const [has] = await query('alm_entitlement_user', `licensed_by=${ents[k].sys_id}^assigned_to=${u.sys_id}`, ['sys_id'], 1);
      if (has) { counts.skipped++; console.log(`SKIP    ${u.name} already on ${k}`); continue; }
      if (DRY_RUN) { counts.created++; console.log(`WOULD   allocate ${k} to ${u.name} (${p.why}; picked: ${u.why})`); continue; }
      const r = spawnSync('node', ['scripts/ui/sam-allocate-user-license-ui.mjs', ents[k].sys_id, u.sys_id, '1'], { encoding: 'utf8', env: process.env, timeout: 120000 });
      const [now] = await query('alm_entitlement_user', `licensed_by=${ents[k].sys_id}^assigned_to=${u.sys_id}`, ['sys_id'], 1);
      if (now) { counts.created++; console.log(`ALLOC   ${k} -> ${u.name} (${p.why})`); }
      else { counts.failed++; console.log(`FAIL    ${k} -> ${u.name}: ${(r.stderr || r.stdout || '').split('\n').find((l) => l.trim())}`); }
    }
  }
  if (!DRY_RUN) {
    let ok = true;
    for (const k of KEYS) {
      const rows = await query('alm_entitlement_user', `licensed_by=${ents[k].sys_id}`, ['quantity'], 100);
      const [l] = await query('alm_license', `sys_id=${ents[k].sys_id}`, ['rights', 'allocations_available'], 1);
      const want = PATTERNS.reduce((a, p) => a + (p.keys.includes(k) ? p.n : 0), 0);
      console.log(`${k}: ${rows.length} allocations (expected ${want}) | rights ${l.rights} | allocations available ${l.allocations_available}`);
      if (rows.length !== want) ok = false;
    }
    verify = ok ? 'PASS' : 'FAIL (see above)';
  }
}
printSummary(verify);
