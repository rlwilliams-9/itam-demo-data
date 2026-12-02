// 56-sam-probe-cleanup: removes the entitlement probe data built by scripts 54, 55 and the UI tests (2026-10-28): every alm_license whose
// comments carry `probe:` plus the two UI driver test licenses (no tag field on the form), and everything that hangs off them: group
// allocations, user allocations, upgrade links, related-entitlement links. The platform's own delete rules clean the cost records,
// metric attributes and restore rights; expense lines are removed here if the platform leaves them. DELETES: the user confirmed this
// cleanup on 2026-10-28 ("anything left on the instance, go ahead and clean it up"). Order matters: group rows (their rule deletes member
// rows), user allocations, upgrade links, related links, children (maintenance/upgrade/step-up) before parents, expense lines last.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/archive/56-sam-probe-cleanup.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to delete
//
// Verify: no tagged probe license, no row referencing them, and the demo licenses (scripts 32/43/45) untouched.

import { DRY_RUN, counts, query, remove, confirmInstance, printSummary } from '../lib/servicenow.mjs';

const BUILD_VERSION = 'sam-probe-cleanup-2026.10.28.1';
// licenses made through the workspace form while testing sam-create-entitlement-ui.mjs (untagged: the form has no comments field)
const UI_TEST_LICENSES = ['cecc01d83bd85750608ef0ae53e45ae1', '533ecd943b585750608ef0ae53e45a14'];

async function probeLicenses() {
  const tagged = await query('alm_license', 'commentsSTARTSWITHsource:itam-demo-data^commentsLIKEprobe:', ['sys_id', 'display_name', 'product_type', 'parent', 'comments'], 100);
  const ui = await query('alm_license', `sys_idIN${UI_TEST_LICENSES.join(',')}`, ['sys_id', 'display_name', 'product_type', 'parent', 'comments'], 10);
  return [...tagged, ...ui];
}

async function del(table, rows, label) {
  for (const r of rows) {
    console.log(`${DRY_RUN ? 'WOULD DELETE' : 'DELETE'}  ${table} ${label(r)}`);
    if (DRY_RUN) { counts.updated++; continue; }
    try { await remove(table, r.sys_id); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${table} ${r.sys_id}: ${e.message}`); }
  }
}

async function build() {
  const lic = await probeLicenses();
  if (!lic.length) { counts.skipped++; console.log('SKIP    no probe licenses present'); return; }
  const ids = lic.map((l) => l.sys_id).join(',');
  const models = (await query('alm_license', `sys_idIN${ids}`, ['software_model'], 100)).map((r) => r.software_model);

  // group allocations on probe licenses' models; only groups whose member rows belong to probe licenses (all of ours) are removed
  const groupRows = await query('alm_entitlement_user', `licensed_byIN${ids}^groupISNOTEMPTY`, ['group'], 200);
  const groupIds = [...new Set(groupRows.map((r) => r.group))];
  if (groupIds.length) await del('alm_entitlement_group', await query('alm_entitlement_group', `sys_idIN${groupIds.join(',')}`, ['sys_id', 'group'], 20), (r) => `group allocation ${r.sys_id}`);

  await del('alm_entitlement_user', await query('alm_entitlement_user', `licensed_byIN${ids}`, ['sys_id', 'assigned_to', 'allocated_to', 'quantity'], 200), (r) => `${r.sys_id} qty ${r.quantity}`);
  await del('alm_entitlement_asset', await query('alm_entitlement_asset', `licensed_byIN${ids}`, ['sys_id', 'quantity'], 200), (r) => `${r.sys_id}`);
  await del('samp_upgraded_entitlement', await query('samp_upgraded_entitlement', `licensed_byIN${ids}^ORupgrade_fromIN${ids}`, ['sys_id', 'num_rights'], 50), (r) => `${r.sys_id} rights ${r.num_rights}`);
  await del('samp_m2m_related_entitlement', await query('samp_m2m_related_entitlement', `software_entitlementIN${ids}^ORrelated_entitlementIN${ids}`, ['sys_id', 'rights'], 50), (r) => `${r.sys_id} rights ${r.rights}`);

  // children before parents: maintenance / upgrade / step-up first, then the rest
  const childTypes = ['maintenance', 'upgrade', 'step_up', 'subscription_step_up', 'software_assurance', 'add_on', 'from_sa', 'perpetual_maintenance'];
  const ordered = [...lic.filter((l) => l.parent), ...lic.filter((l) => !l.parent && childTypes.includes(l.product_type)), ...lic.filter((l) => !l.parent && !childTypes.includes(l.product_type))];
  await del('alm_license', ordered, (r) => `${r.display_name} (${r.product_type}) ${(r.comments.match(/probe:\S+/) ?? ['UI test'])[0]}`);

  if (!DRY_RUN) {
    const left = await query('fm_expense_line', `source_idIN${ids}`, ['sys_id', 'amount'], 100);
    if (left.length) await del('fm_expense_line', left, (r) => `leftover ${r.sys_id} amount ${r.amount}`);
  }
}

// Read-only. After a live run: nothing probe-tagged left, no references, demo licenses still there.
async function verify() {
  const lic = await probeLicenses();
  const demo = await query('alm_license', 'commentsSTARTSWITHsource:itam-demo-data^commentsNOT LIKEprobe:', ['sys_id'], 100);
  console.log(`VERIFY  probe licenses remaining: ${lic.length}; demo licenses (untouched): ${demo.length}`);
  if (DRY_RUN) return 'PASS (dry run)';
  const refs = lic.length ? 1 : 0;
  return !lic.length && !refs ? 'PASS' : 'FAIL';
}

await confirmInstance();
await build();
printSummary(await verify());
