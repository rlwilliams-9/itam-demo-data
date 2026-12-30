// 06-model-costs: sets the cost and the TCO benchmark cost on the demo hardware models (cmdb_hardware_product_model).
// Run order: after 01 (models exist). Updates only; creates nothing. Writes only to models carrying the source tag,
// and only cost and cmn_asset_tco_benchmark_cost. description (the tag and 01's build stamp) is left as 01 wrote it.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/06-model-costs.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Costs are rough demo estimates, not market prices. Benchmark = cost x BENCHMARK_MULTIPLIER (lifetime TCO the
// asset is measured against). The asset-level status (not_reached / approaching / reached) uses the instance property
// sn_itam_common.asset_tco_benchmark_threshold_percentage (75 on rlwap4); this script does not change it.
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'ham-2026.12.30.1';
const TABLE = 'cmdb_hardware_product_model';
const TAG_FILTER = 'descriptionSTARTSWITHsource:itam-demo-data';
const BENCHMARK_MULTIPLIER = 1.8;

// manufacturer + model_number is the natural key (same as 01). The first eight costs match scripts/lib/hardware-set.mjs
// so a model and its assets agree; the rest are rough estimates.
const COSTS = [
  { manufacturer: 'Dell Inc.',       model_number: 'LAT-7450',        cost: 1650 },
  { manufacturer: 'Dell Inc.',       model_number: 'OPT-7020-MFF',    cost: 980 },
  { manufacturer: 'Apple',           model_number: 'MBP14-M4',        cost: 2199 },
  { manufacturer: 'Lenovo',          model_number: 'T14-G5',          cost: 1580 },
  { manufacturer: 'Hewlett-Packard', model_number: 'EB-840-G11',      cost: 1490 },
  { manufacturer: 'Dell Inc.',       model_number: 'PE-R760',         cost: 12400 },
  { manufacturer: 'Cisco',           model_number: 'C9300-48P',       cost: 6900 },
  { manufacturer: 'Hewlett-Packard', model_number: 'M611DN',          cost: 720 },
  { manufacturer: 'Dell Inc.',       model_number: 'PC14250',         cost: 1400 },
  { manufacturer: 'Dell Inc.',       model_number: 'PC16250',         cost: 1600 },
  { manufacturer: 'Dell Inc.',       model_number: 'PW514260',        cost: 2400 },
  { manufacturer: 'Apple',           model_number: 'MBA13-M4',        cost: 1200 },
  { manufacturer: 'Apple',           model_number: 'MBA15-M4',        cost: 1400 },
  { manufacturer: 'Apple',           model_number: 'MBP16-M4',        cost: 3000 },
  { manufacturer: 'Apple',           model_number: 'MACMINI-M4',      cost: 800 },
  { manufacturer: 'Cisco',           model_number: 'C9300X-48HX',     cost: 12000 },
  { manufacturer: 'Cisco',           model_number: 'C9300X-48TX',     cost: 9000 },
  { manufacturer: 'Cisco',           model_number: 'C9350-48HX',      cost: 10000 },
  { manufacturer: 'Cisco',           model_number: 'C9350-48P',       cost: 5000 },
  { manufacturer: 'Cisco',           model_number: 'C9610R',          cost: 30000 },
  { manufacturer: 'Cisco',           model_number: 'CW9172I',         cost: 1100 },
  { manufacturer: 'Cisco',           model_number: 'FPR4215-NGFW-K9', cost: 25000 },
  { manufacturer: 'Dell Inc.',       model_number: 'LAT-7430',        cost: 1969 }, // launch price, 2022
  { manufacturer: 'Dell Inc.',       model_number: 'OPT-7090-MFF',    cost: 750 },  // estimate
].map((c) => ({ ...c, benchmark: Math.round(c.cost * BENCHMARK_MULTIPLIER) }));

const key = (m, n) => `${m}|${n}`;
const FIELDS = ['sys_id', 'model_number', 'manufacturer.name', 'cost', 'cmn_asset_tco_benchmark_cost'];

async function build() {
  const rows = await query(TABLE, TAG_FILTER, FIELDS);
  const byKey = new Map(rows.map((r) => [key(r['manufacturer.name'], r.model_number), r]));

  for (const c of COSTS) {
    const label = `${c.manufacturer} ${c.model_number}: cost ${c.cost}, benchmark ${c.benchmark}`;
    const found = byKey.get(key(c.manufacturer, c.model_number));
    if (!found) {
      counts.failed++;
      console.log(`FAIL    ${label}: no tagged model found (run 01 first)`);
    } else if (Number(found.cost) === c.cost && Number(found.cmn_asset_tco_benchmark_cost) === c.benchmark) {
      counts.skipped++;
      console.log(`SKIP    ${label}: already current`);
    } else {
      console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${label} (now ${found.cost || 0} / ${found.cmn_asset_tco_benchmark_cost || 0})`);
      if (!DRY_RUN) {
        try { await update(TABLE, found.sys_id, { cost: c.cost, cmn_asset_tco_benchmark_cost: c.benchmark }); counts.updated++; }
        catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.updated++;
    }
  }
}

// Read-only. Compares the tagged rows on the instance to COSTS. Reports any benchmark that something else (for example
// the monthly "Update Average Assets TCO for Models" job) has changed.
async function verify() {
  const rows = await query(TABLE, TAG_FILTER, FIELDS);
  const have = new Map(rows.map((r) => [key(r['manufacturer.name'], r.model_number), r]));
  const problems = [];
  for (const c of COSTS) {
    const r = have.get(key(c.manufacturer, c.model_number));
    if (!r) problems.push(`missing: ${c.manufacturer} ${c.model_number}`);
    else if (Number(r.cost) !== c.cost) problems.push(`cost ${r.cost} (want ${c.cost}): ${c.model_number}`);
    else if (Number(r.cmn_asset_tco_benchmark_cost) !== c.benchmark) problems.push(`benchmark ${r.cmn_asset_tco_benchmark_cost} (want ${c.benchmark}): ${c.model_number}`);
  }
  const extra = [...have.keys()].filter((k) => !COSTS.some((c) => key(c.manufacturer, c.model_number) === k));
  console.log(`\nVerify: ${rows.length} tagged models, manifest expects ${COSTS.length} with costs`);
  problems.forEach((p) => console.log(`  ${p}`));
  if (extra.length) console.log(`  not in cost list: ${extra.join(', ')}`);
  if (!problems.length && !extra.length) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${problems.length} to fix, ${extra.length} extra)` : 'FAIL';
}

try {
  await confirmInstance();
  await build();
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
