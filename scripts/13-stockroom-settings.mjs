// 13-stockroom-settings: sets, on every stockroom, a manager (only where empty), Pick task required ("Warehouse tasks required"),
// Auto-consume, Auto-transfer and Auto-purchase. These are EDITS to the 9 stock stockrooms, not new rows, done at the user's
// request (2026-10-27); the stockrooms carry no source tag. Before-state, for undoing: all 9 had the four flags false;
// manager was empty on all but San Francisco Warehouse and Santa Monica Warehouse (Aileen Mottern, kept).
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/13-stockroom-settings.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Auto-transfer and Auto-purchase let the platform act on stock rules below threshold: after a live run, check for new
// transfer orders and purchase records (reference/tables/HAM_Stockroom_and_Transfer.md). Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'ham-2026.10.27.5';
const DEFAULT_MANAGER = 'beth.anglin'; // user_name; resolved at run time, must be active and have an email
const FLAGS = { pick_task_required: 'true', auto_consume: 'true', auto_transfer: 'true', auto_purchase: 'true' };
const READ = ['sys_id', 'name', 'manager', 'manager.email', ...Object.keys(FLAGS)];

async function build() {
  const [mgr] = await query('sys_user', `user_name=${DEFAULT_MANAGER}^active=true^emailISNOTEMPTY`, ['sys_id', 'name']);
  if (!mgr) throw new Error(`Manager ${DEFAULT_MANAGER} not found, inactive or without an email`);
  for (const r of await query('alm_stockroom', 'ORDERBYname', READ)) {
    const want = { ...FLAGS };
    // Keep an existing manager if it has an email (vendor rules need one); otherwise set the default.
    if (!r.manager || !r['manager.email']) want.manager = mgr.sys_id;
    const diff = Object.keys(want).filter((k) => (r[k] ?? '') !== want[k]);
    if (!diff.length) { counts.skipped++; console.log(`SKIP    ${r.name}: already current`); continue; }
    console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${r.name}: ${diff.join(', ')}${want.manager ? ` (manager -> ${mgr.name})` : ''}`);
    if (!DRY_RUN) {
      try { await update('alm_stockroom', r.sys_id, want); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${r.name}: ${e.message}`); }
    } else counts.updated++;
  }
}

// Read-only. Every stockroom has a manager with an email and the four flags true.
async function verify() {
  const rows = await query('alm_stockroom', 'ORDERBYname', READ);
  const problems = rows.filter((r) => !r.manager || !r['manager.email'] || Object.keys(FLAGS).some((k) => r[k] !== 'true')).map((r) => r.name);
  console.log(`\nVerify: ${rows.length} stockrooms, ${rows.length - problems.length} with a manager and all four flags true`);
  if (problems.length) console.log(`  not as expected: ${problems.join('; ')}`);
  if (!problems.length) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${problems.length} not as expected)` : 'FAIL';
}

try {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  await build();
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
