// 05-library-links: links demo hardware models to existing HAM content library models by setting the
// normalized_* fields directly (the match-hash map cannot be written; see HAM_Hardware_Model_Normalization.md).
// Run order: after 01 and 04 (04 adds the library rows some links point at). Writes only to demo models carrying the source tag; adds no library rows.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/05-library-links.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Prototype: one link only. Extend LINKS after the result holds across a re-run of normalization.

import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const LOCAL_TABLE = 'cmdb_hardware_product_model';
const TAG_FILTER = 'descriptionSTARTSWITHsource:itam-demo-data';

// local model (manufacturer name + model_number) -> exact name of an existing sn_hamp_hw_product_model row
const LINKS = [
  { manufacturer: 'Cisco', model_number: 'C9350-48P', library_model: 'C9350 Series Smart Switches C9350-48P' },
  // Library SKU rows are real configurations or regional order numbers; one representative row is linked per model.
  { manufacturer: 'Dell Inc.', model_number: 'PC14250', library_model: 'Pro 14 PC14250 T5X8P' },
  { manufacturer: 'Dell Inc.', model_number: 'PC16250', library_model: 'Pro 16 PC16250 MW6J9' },
  { manufacturer: 'Apple', model_number: 'MBA13-M4', library_model: 'MacBook Air 13" (M4) MW0X3LL/A' },
  { manufacturer: 'Apple', model_number: 'MBA15-M4', library_model: 'MacBook Air 15" (M4) MW1H3LL/A' },
  { manufacturer: 'Apple', model_number: 'MACMINI-M4', library_model: 'Mac Mini(M4) MCYW4LL/A' },
  { manufacturer: 'Apple', model_number: 'MBP16-M4', library_model: 'MacBook Pro 16" (M4) Z1FQ-2002328097' },
  // library rows added by 04-library-rows.mjs
  { manufacturer: 'Dell Inc.', model_number: 'PW514260', library_model: 'Pro Precision 5 14S PW514260 PW514260' },
  { manufacturer: 'Cisco', model_number: 'C9610R', library_model: 'Catalyst 9610 Series Switches C9610R' },
];

const one = async (table, q, fields) => (await query(table, q, fields))[0];

async function build() {
  for (const l of LINKS) {
    const label = `${l.manufacturer} ${l.model_number} -> "${l.library_model}"`;

    const lib = await one('sn_hamp_hw_product_model', `name=${l.library_model}`, ['sys_id', 'hw_product']);
    if (!lib) { counts.failed++; console.log(`FAIL    ${label}: library model not found`); continue; }
    const prod = await one('sn_hamp_hw_product', `sys_id=${lib.hw_product}`, ['sys_id', 'device_type', 'hw_manufacturer']);
    const mfr = prod && await one('sn_hamp_hw_manufacturer', `sys_id=${prod.hw_manufacturer}`, ['company']);
    if (!prod || !mfr || !mfr.company) { counts.failed++; console.log(`FAIL    ${label}: library product, device type or company not resolvable`); continue; }

    const local = await one(LOCAL_TABLE, `${TAG_FILTER}^model_number=${l.model_number}^manufacturer.name=${l.manufacturer}`,
      ['sys_id', 'normalized_model', 'normalized_status', 'normalized_status_summary']);
    if (!local) { counts.failed++; console.log(`FAIL    ${label}: no source-tagged local model (run 01 first)`); continue; }

    const fields = {
      normalized_model: lib.sys_id,
      normalized_product: prod.sys_id,
      normalized_company: mfr.company,
      normalized_device_type: prod.device_type,
    }; // the platform sets status 'manually normalized' (summary 'normalized') itself when normalized_model is written directly

    if (local.normalized_model === lib.sys_id && local.normalized_status_summary === 'normalized') {
      counts.skipped++; console.log(`SKIP    ${label}: already linked`); continue;
    }
    console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${label} (was: ${local.normalized_status || 'blank'})`);
    if (!DRY_RUN) {
      try { await update(LOCAL_TABLE, local.sys_id, fields); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
    } else counts.updated++;
  }
}

// Read-only. Reads each local model back: the status summary must be 'normalized' and point at the library model,
// i.e. the platform's normalization engine did not overwrite the direct write.
async function verify() {
  let bad = 0;
  for (const l of LINKS) {
    const lib = await one('sn_hamp_hw_product_model', `name=${l.library_model}`, ['sys_id']);
    const local = await one(LOCAL_TABLE, `${TAG_FILTER}^model_number=${l.model_number}^manufacturer.name=${l.manufacturer}`,
      ['normalized_model', 'normalized_status', 'normalized_status_summary']);
    const ok = lib && local && local.normalized_model === lib.sys_id && local.normalized_status_summary === 'normalized';
    if (!ok) bad++;
    console.log(`  ${l.model_number}: status=${local?.normalized_status || 'n/a'} summary=${local?.normalized_status_summary || 'n/a'} linked=${ok ? 'yes' : 'no'}`);
  }
  if (!bad) return DRY_RUN ? 'PASS (already linked; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET LINKED (dry run; ${bad} to do)` : 'FAIL';
}

try {
  await confirmInstance();
  await build();
  console.log('\nVerify:');
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
