// 72-sam-server-discovery-attributes: simulates what a ServiceNow Discovery run would have written on the demo server CIs.
// There is no real Discovery in this demo (no reachable environment, decision 2026-11-02), so this script stands in for it:
// it fills the CPU, RAM and discovery-source fields Discovery owns, on the CIs already built by scripts 03 and 41, and only on CIs tagged source:itam-demo-data.
//   Fields written: cpu_count, cpu_core_count, cpu_core_thread, cpu_name, cpu_manufacturer, cpu_speed, ram, discovery_source (= ServiceNow).
//   Not written: environment and assigned_to (a person sets those, not Discovery), the hardware model's socket_count (entered by hand),
//   sys_updated_on and other platform-computed fields, the install records, the CI class (no reclass here), the `comments` source tag.
// Values: reference/tables/CMDB_Server_Reference_Profiles.md (profiles A, D, V1, V3).
// Fill-only: a field that already has a value is left alone, with one exception: discovery_source on the four R760 CIs reads
// SNAssetManagement (set by the HAM asset-to-CI path) and is changed to ServiceNow; the default run prints each such change.
// Run order: after 03 and 41. Idempotent: a re-run finds nothing to fill.
//
// Real flow: Discovery would write these through the IRE; there is no Discovery and no UI action for it here, so the REST update below is the stand-in
// (same boundary as scripts 41 and 70). The CI class and relations are untouched.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/72-sam-server-discovery-attributes.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write

import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.11.02.2';
const SOURCE_PREFIX = 'source:itam-demo-data';
const DISCOVERY_SOURCE = 'ServiceNow';

// Profiles (reference doc sections 2 and 3). cpu_count = sockets, cpu_core_count = cores per socket, cpu_core_thread = threads per core, ram in MB, cpu_speed in MHz.
const R760 = { cpu_count: '2', cpu_core_count: '24', cpu_core_thread: '2', cpu_name: 'Intel(R) Xeon(R) Gold 6442Y', cpu_manufacturer: 'Intel', cpu_speed: '2600', ram: '524288' };
const HOST = { cpu_name: 'Intel(R) Xeon(R) Silver 4410Y', cpu_manufacturer: 'Intel', cpu_speed: '2000' };
const ESX = { cpu_core_thread: '2', cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: '2500' };

const TARGETS = [
  { table: 'cmdb_ci_server', names: ['ITD-SV-000031', 'ITD-SV-000032', 'ITD-SV-000033', 'ITD-SV-000034'], values: R760, replaceSource: ['SNAssetManagement'] },
  { table: 'cmdb_ci_win_server', names: ['ITD-WSD-HOST01', 'ITD-WSD-VM01', 'ITD-WSD-VM02', 'ITD-WSD-VM03', 'ITD-WSD-VM04'], values: HOST, replaceSource: [] },
  { table: 'cmdb_ci_esx_server', names: ['ITD-WSV-ESX01', 'ITD-WSV-ESX02', 'ITD-WSV-ESX03'], values: ESX, replaceSource: [] },
  // cmdb_ci_vmware_instance has no CPU fields; only the source is set.
  { table: 'cmdb_ci_vmware_instance', names: ['ITD-WSV-VM01', 'ITD-WSV-VM02', 'ITD-WSV-VM03', 'ITD-WSV-VM04', 'ITD-WSV-VM05', 'ITD-WSV-VM06'], values: {}, replaceSource: [] },
];

const READ = ['sys_id', 'name', 'comments', 'discovery_source', 'cpu_count', 'cpu_core_count', 'cpu_core_thread', 'cpu_name', 'cpu_manufacturer', 'cpu_speed', 'ram'];
const cpuFields = (t) => (t.table === 'cmdb_ci_vmware_instance' ? ['sys_id', 'name', 'comments', 'discovery_source'] : READ);

async function build() {
  for (const t of TARGETS) {
    for (const name of t.names) {
      const [ci] = await query(t.table, `name=${name}`, cpuFields(t));
      if (!ci) { counts.skipped++; console.log(`SKIP    ${name}: not found in ${t.table} (run 03 / 41 first)`); continue; }
      if (!ci.comments.startsWith(SOURCE_PREFIX)) { counts.skipped++; console.log(`SKIP    ${name}: no source tag (not demo data, left alone)`); continue; }

      const patch = {};
      for (const [f, v] of Object.entries(t.values)) if (!ci[f]) patch[f] = v;
      if (!ci.discovery_source || t.replaceSource.includes(ci.discovery_source)) patch.discovery_source = DISCOVERY_SOURCE;

      if (!Object.keys(patch).length) { counts.skipped++; console.log(`SKIP    ${name}: nothing to fill`); continue; }
      const desc = Object.entries(patch).map(([f, v]) => `${f}${ci[f] ? ` ${ci[f]} ->` : ' ='} ${v}`).join(', ');
      console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${name} [${t.table}]: ${desc}`);
      if (DRY_RUN) { counts.updated++; continue; }
      try { await update(t.table, ci.sys_id, patch); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${name}: ${e.message}`); }
    }
  }
}

// Read-only. Every target CI that exists and is tagged must have every field in its profile filled (existing values are kept, so the value itself is not compared) and discovery_source = ServiceNow.
// Without DRY_RUN=0 nothing is written, so verify is expected to report the gaps the run would fill.
// Informational: model socket_count against the CI's cpu_count (the model field is manual, so a gap is reported, not fixed here).
async function verify() {
  let bad = 0; let checked = 0;
  for (const t of TARGETS) {
    for (const name of t.names) {
      const [ci] = await query(t.table, `name=${name}`, cpuFields(t));
      if (!ci || !ci.comments.startsWith(SOURCE_PREFIX)) continue;
      checked++;
      const missing = [...Object.keys(t.values).filter((f) => !ci[f]), ...(ci.discovery_source === DISCOVERY_SOURCE ? [] : ['discovery_source'])];
      if (missing.length) { bad++; console.log(`VERIFY  ${name}: empty or wrong ${missing.join(', ')}`); }
    }
  }
  const [model] = await query('cmdb_hardware_product_model', 'model_number=PE-R760', ['socket_count']);
  console.log(`INFO    R760 model socket_count = ${model?.socket_count || 'empty'} (the CIs report cpu_count ${R760.cpu_count}; the model field is entered by hand, not by Discovery)`);
  return bad ? `FAIL (${bad} of ${checked} CIs differ)` : `PASS (${checked} CIs match)`;
}

console.log(`72-sam-server-discovery-attributes ${BUILD_VERSION}`);
await confirmInstance();
await build();
console.log('\n-- verify (read-only) --');
printSummary(await verify());
