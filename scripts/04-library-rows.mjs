// 04-library-rows: adds source-tagged rows to the HAM content library where it has no match for a demo model:
// one sn_hamp_hw_product and one sn_hamp_hw_product_model per entry. Script 05 then links the local model to them.
// Run order: after 01, before 05. The match-hash map (sn_hamp_hw_normalization_map) is not written.
// REST writes to these library tables return HTTP 403, so this script only PLANS and VERIFIES (reads).
// The writes run server-side: scripts/04-library-rows.server.js (keep the two ROWS lists in step).
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/04-library-rows.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Rows mirror the content service's own: live fields plus the stage_* copies, active flags set, content_version
// left blank so they cannot be mistaken for vendor content. The source tag is in description.
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'ham-2026.10.23.1';
const TAG = sourceTag(BUILD_VERSION);
const TAG_FILTER = 'descriptionSTARTSWITHsource:itam-demo-data';
const PRODUCT = 'sn_hamp_hw_product';
const MODEL = 'sn_hamp_hw_product_model';

// manufacturer and device type are copied from the sibling library product; no sys_ids are hard-coded.
const ROWS = [
  { sibling: 'Pro Precision 5 14S PW514265', product: 'Pro Precision 5 14S PW514260', model_number: 'PW514260' },
  { sibling: 'Catalyst 9300X Series',        product: 'Catalyst 9610 Series Switches', model_number: 'C9610R' },
];

const one = async (table, q, fields) => (await query(table, q, fields))[0];

// Plan only: never writes, whatever DRY_RUN says (see header).
async function create(table, label) {
  console.log(`WOULD CREATE  ${table}: ${label}`);
  counts.created++;
  return { sys_id: '(new)' };
}

async function build() {
  for (const r of ROWS) {
    const sib = await one(PRODUCT, `name=${r.sibling}`, ['sys_id', 'hw_manufacturer', 'device_type']);
    if (!sib) { counts.failed++; console.log(`FAIL    ${r.product}: sibling product "${r.sibling}" not found`); continue; }

    let prod = await one(PRODUCT, `name=${r.product}^hw_manufacturer=${sib.hw_manufacturer}`, ['sys_id', 'description']);
    if (prod) { counts.skipped++; console.log(`SKIP    ${PRODUCT}: ${r.product} (exists${prod.description.startsWith('source:itam-demo-data') ? '' : ', not demo data, used as is'})`); }
    else {
      prod = await create(PRODUCT, r.product, {
        name: r.product, stage_name: r.product,
        hw_manufacturer: sib.hw_manufacturer, stage_hw_manufacturer: sib.hw_manufacturer,
        device_type: sib.device_type, stage_device_type: sib.device_type,
        active: 'true', stage_active: 'true', description: TAG,
      });
      if (!prod) continue;
    }

    const modelName = `${r.product} ${r.model_number}`;
    const found = prod.sys_id !== '(new)' && await one(MODEL, `hw_product=${prod.sys_id}^model_number=${r.model_number}`, ['sys_id']);
    if (found) { counts.skipped++; console.log(`SKIP    ${MODEL}: ${modelName} (exists)`); continue; }
    await create(MODEL, modelName, {
      name: modelName, stage_name: modelName,
      model_number: r.model_number, stage_model_number: r.model_number,
      hw_product: prod.sys_id, stage_hw_product: prod.sys_id,
      active: 'true', stage_active: 'true', description: TAG,
    });
  }
}

// Read-only. Compares tagged library rows on the instance to ROWS.
async function verify() {
  const prods = await query(PRODUCT, TAG_FILTER, ['name']);
  const models = await query(MODEL, TAG_FILTER, ['name', 'model_number']);
  const missP = ROWS.filter((r) => !prods.some((p) => p.name === r.product)).map((r) => r.product);
  const missM = ROWS.filter((r) => !models.some((m) => m.model_number === r.model_number)).map((r) => r.model_number);
  const extraP = prods.filter((p) => !ROWS.some((r) => r.product === p.name)).map((p) => p.name);
  const extraM = models.filter((m) => !ROWS.some((r) => r.model_number === m.model_number)).map((m) => m.model_number);
  console.log(`\nVerify: ${prods.length} tagged products, ${models.length} tagged models; manifest expects ${ROWS.length} of each`);
  for (const [label, list] of [['missing products', missP], ['missing models', missM], ['products not in manifest', extraP], ['models not in manifest', extraM]]) {
    if (list.length) console.log(`  ${label}: ${list.join(', ')}`);
  }
  if (!missP.length && !missM.length && !extraP.length && !extraM.length) return 'PASS (library rows present)';
  return `NOT BUILT (${missP.length + missM.length} missing; run 04-library-rows.server.js)`;
}

try {
  await confirmInstance();
  await build();
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
