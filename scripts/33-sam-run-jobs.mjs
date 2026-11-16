// 33-sam-run-jobs: read-only verification of the license position the platform produced after scripts 30-32 and the
// on-demand job run in 33-sam-run-jobs.server.js. Expected numbers are derived from the plan (installs in
// scripts/lib/software-set.mjs, rights in 32-sam-licenses.mjs), not copied from the instance: owned - installs = available.
// It also checks consistency with the real flow: the result belongs to a completed reconciliation, every demo install is
// reconciled, and the unlicensed installs equal the shortfall.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/33-sam-run-jobs.mjs
//
// Expected result: manifests/software-asset-management.md

import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { PRODUCTS, INSTALL_MARKER } from './lib/software-set.mjs';

// model name (script 31) -> install display name -> rights (script 32); keep in step with 32-sam-licenses.mjs
const RIGHTS = { 'Microsoft Office': 12, 'Microsoft Visio': 6, 'Microsoft Project': 5, 'Adobe Systems Acrobat': 30, 'Adobe Systems Photoshop': 25 };
// installs added by later scripts on top of the plan in software-set.mjs: script 51 added a fifth Project install (ITDDP0090 - Dell Pro 14)
const EXTRA_INSTALLS = { 'Microsoft Project': 1 };
const BY_KEY = { office: 'Microsoft Office', visio: 'Microsoft Visio', project: 'Microsoft Project', acrobat: 'Adobe Systems Acrobat', photoshop: 'Adobe Systems Photoshop' };

async function verify() {
  let ok = true;
  const [rr] = await query('samp_reconciliation_result', 'status=completed^ORDERBYDESCsys_created_on', ['number', 'status', 'last_reconciled'], 1);
  if (!rr) { console.log('FAIL    no completed reconciliation result'); return 'FAIL (see above)'; }
  console.log(`Latest completed reconciliation: ${rr.number} (${rr.last_reconciled})`);
  for (const p of PRODUCTS) {
    const model = BY_KEY[p.key];
    const owned = RIGHTS[model];
    const [lmr] = await query('samp_license_metric_result', `reconciliation_result.number=${rr.number}^software_model.name=${model}`, ['rights_owned', 'rights_consumed', 'unlicensed_installs', 'licenses_available', 'true_up_cost', 'over_licensed_amount'], 2);
    const want = { owned, consumed: p.count + (EXTRA_INSTALLS[model] ?? 0), unlicensed: Math.max(0, p.count + (EXTRA_INSTALLS[model] ?? 0) - owned), available: owned - p.count - (EXTRA_INSTALLS[model] ?? 0) };
    const good = lmr && Number(lmr.rights_owned) === want.owned && Number(lmr.rights_consumed) === want.consumed &&
      Number(lmr.unlicensed_installs) === want.unlicensed && Number(lmr.licenses_available) === want.available;
    if (!good) ok = false;
    counts[good ? 'skipped' : 'failed']++;
    console.log(`${good ? 'OK  ' : 'FAIL'}    ${model}: owned ${lmr?.rights_owned}/${want.owned}, consumed ${lmr?.rights_consumed}/${want.consumed}, unlicensed ${lmr?.unlicensed_installs}/${want.unlicensed}, available ${lmr?.licenses_available}/${want.available}, true-up ${lmr?.true_up_cost}, over-licensed ${lmr?.over_licensed_amount}`);
  }
  const installs = await query('cmdb_sam_sw_install', `instance_key=${INSTALL_MARKER}^software_model.nameIN${Object.keys(RIGHTS).join(',')}`, ['is_reconciled', 'unlicensed_install'], 500);
  const notRec = installs.filter((i) => i.is_reconciled !== 'true').length;
  const unlic = installs.filter((i) => i.unlicensed_install === 'true').length;
  const wantUnlic = PRODUCTS.reduce((s, p) => s + Math.max(0, p.count + (EXTRA_INSTALLS[BY_KEY[p.key]] ?? 0) - RIGHTS[BY_KEY[p.key]]), 0);
  if (notRec || unlic !== wantUnlic) ok = false;
  console.log(`${notRec || unlic !== wantUnlic ? 'FAIL' : 'OK  '}    installs: ${installs.length} (${notRec} not reconciled), unlicensed flagged ${unlic}/${wantUnlic}`);
  return ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
printSummary(await verify());
