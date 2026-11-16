// 12-stockroom-models-rules: confirms the stocked demo models are linked to Southern California Warehouse (alm_m2m_stockroom_model,
// created by the platform when script 02 puts assets in the stockroom, or by this script if not) and verifies the stock rules
// (alm_stock_rule) written by 12-stock-rules.server.js, so Inventory insights has demo models and a restock story.
// Run order: after 02 and 03 (the stock assets). The daily job "Populate model and stockroom data" then fills
// sn_asset_model_and_stockroom; this script never writes that table.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/12-stockroom-models-rules.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Neither table has a free-text field for the source tag, so rows are found through the tagged model plus
// this stockroom (reference/instance-notes/source_tag_convention.md). Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { STOCKROOM } from './lib/hardware-set.mjs';

const RESTOCK_FROM = 'San Diego South Warehouse'; // rules restock from this stockroom; vendor rules need a stockroom manager with an email

const BUILD_VERSION = 'ham-2026.10.27.4';
const SOURCE_PREFIX = 'source:itam-demo-data';

// Supply in the stockroom comes from script 02 (PC14250 8, MBA13-M4 6, MACMINI-M4 6, LAT-7450 6, CW9172I 4).
// MACMINI-M4 and CW9172I are set above their supply on purpose: they show as below threshold.
const RULES = [
  { manufacturer: 'Dell Inc.', model_number: 'PC14250',    threshold: 5, order_size: 10 },
  { manufacturer: 'Apple',     model_number: 'MBA13-M4',   threshold: 3, order_size: 6 },
  { manufacturer: 'Apple',     model_number: 'MACMINI-M4', threshold: 8, order_size: 10 },
  { manufacturer: 'Dell Inc.', model_number: 'LAT-7450',   threshold: 4, order_size: 8 },
  { manufacturer: 'Cisco',     model_number: 'CW9172I',    threshold: 5, order_size: 8 },
];

async function context() {
  const [room] = await query('alm_stockroom', `name=${STOCKROOM}`, ['sys_id', 'name']);
  if (!room) throw new Error(`Stockroom '${STOCKROOM}' not found`);
  const models = new Map((await query('cmdb_hardware_product_model', `descriptionSTARTSWITH${SOURCE_PREFIX}`,
    ['sys_id', 'model_number', 'manufacturer.name'])).map((m) => [`${m['manufacturer.name']}|${m.model_number}`, m]));
  return { room, models };
}

async function build({ room, models }) {
  for (const r of RULES) {
    const label = `${STOCKROOM} / ${r.model_number}`;
    const model = models.get(`${r.manufacturer}|${r.model_number}`);
    if (!model) { counts.failed++; console.log(`FAIL    ${label}: tagged model not found (run 01)`); continue; }
    const key = `stockroom=${room.sys_id}^model=${model.sys_id}`;

    const [link] = await query('alm_m2m_stockroom_model', key, ['sys_id']);
    if (link) { counts.skipped++; console.log(`SKIP    model link ${label}: already current`); }
    else {
      console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  model link ${label}`);
      if (!DRY_RUN) { try { await insert('alm_m2m_stockroom_model', { stockroom: room.sys_id, model: model.sys_id }); counts.created++; } catch (e) { counts.failed++; console.log(`FAIL    model link ${label}: ${e.message}`); } }
      else counts.created++;
    }

    // Stock rules cannot be written over REST (HTTP 403 on POST, found on the first live run 2026-10-27), so
    // 12-stock-rules.server.js writes them. This script only reports whether they are there.
    const [rule] = await query('alm_stock_rule', key, ['sys_id', 'threshold', 'order_size', 'restocking_option', 'active']);
    if (!rule) { counts.skipped++; console.log(`PENDING stock rule ${label}: run 12-stock-rules.server.js`); }
    else counts.skipped++;
  }
}

// Read-only. Compares the links and rules for the demo models in this stockroom to RULES, and the stocked supply to the threshold.
async function verify({ room, models }) {
  const ids = RULES.map((r) => models.get(`${r.manufacturer}|${r.model_number}`)?.sys_id).filter(Boolean);
  const links = ids.length ? await query('alm_m2m_stockroom_model', `stockroom=${room.sys_id}^modelIN${ids.join(',')}`, ['model'], 100) : [];
  const rules = ids.length ? await query('alm_stock_rule', `stockroom=${room.sys_id}^modelIN${ids.join(',')}`, ['model', 'threshold', 'order_size', 'restocking_option', 'parent_stockroom', 'active'], 100) : [];
  const parent = (await query('alm_stockroom', `name=${RESTOCK_FROM}`, ['sys_id']))[0];
  const stock = ids.length ? await query('alm_hardware', `stockroom=${room.sys_id}^install_status=6^substatus=available^modelIN${ids.join(',')}`, ['model'], 1000) : [];
  const problems = [];
  for (const r of RULES) {
    const id = models.get(`${r.manufacturer}|${r.model_number}`)?.sys_id;
    const rule = rules.find((x) => x.model === id);
    const supply = stock.filter((x) => x.model === id).length;
    if (!links.some((x) => x.model === id)) problems.push(`${r.model_number}: model link missing`);
    if (!rule) problems.push(`${r.model_number}: stock rule missing`);
    else if (rule.threshold !== String(r.threshold) || rule.order_size !== String(r.order_size) || rule.restocking_option !== 'stockroom' || rule.parent_stockroom !== parent?.sys_id || rule.active !== 'true') problems.push(`${r.model_number}: stock rule values differ`);
    console.log(`  ${r.model_number}: supply ${supply}, threshold ${r.threshold}${supply < r.threshold ? ' (below threshold)' : ''}`);
  }
  console.log(`\nVerify: ${links.length} links and ${rules.length} rules for the demo models, manifest expects ${RULES.length} of each`);
  problems.forEach((p) => console.log(`  ${p}`));
  if (!problems.length) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${problems.length} not as expected)` : 'FAIL';
}

try {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  const ctx = await context();
  await build(ctx);
  const result = await verify(ctx);
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
