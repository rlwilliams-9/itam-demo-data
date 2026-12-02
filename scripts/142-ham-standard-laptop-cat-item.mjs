// 142-ham-standard-laptop-cat-item: a "Standard Laptop" hardware catalog item (pc_hardware_cat_item) whose Model field points at the
// laptop model the ITAM team currently treats as standard. The employee always orders "Standard Laptop"; the team changes the model
// once a year with script 143 (the same edit an admin makes in the item's Model field). See reference/use-cases/HAM_standard_laptop.md.
//
// Why a new record: the stock "Standard Laptop" on rlwap4 is a plain sc_cat_item (no Model field, flow "Service Catalog item request"),
// so HAM cannot source it. The HAM Sourcing page offers stock, transfer and purchase for the catalog item's exact model, which needs the
// pc_hardware_cat_item class. A catalog admin would create the item in Service Catalog > Maintain Items; this script creates the same
// record by REST, copying catalog and category from the stock item, and binds the out-of-box HAM flow "Standard Hardware Asset Request"
// (sn_hamp). It then deactivates the stock "Standard Laptop" (user decision 2026-12-02: replace it) so employees see one item.
// Where the stock item does not exist (a new Brazil patch 2 instance), the item is placed in the catalog and category of the HAM item
// "Hardware Inventory Stock Order" and nothing is deactivated.
// Creates: 1 pc_hardware_cat_item (tag in `meta`). Updates: stock "Standard Laptop" active=false (original state recorded in the manifest).
// Nothing else is written: requests, approvals, tasks, sourcing and assets come from the real flow.
//
//   node scripts/142-ham-standard-laptop-cat-item.mjs                 dry run (default)
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/142-ham-standard-laptop-cat-item.mjs
import { DRY_RUN, counts, query, insert, update, confirmInstance, printSummary, sourceTag } from './lib/servicenow.mjs';

const BUILD_VERSION = 'ham-2026.12.02.1';
const TAG = sourceTag(BUILD_VERSION);
const NAME = 'Standard Laptop';
const STOCK_ITEM_ID = '04b7e94b4f7b4200086eeed18110c7fd'; // stock plain sc_cat_item "Standard Laptop" (replaced); absent on some instances
const FALLBACK_ITEM = 'Hardware Inventory Stock Order'; // HAM item whose catalog and category are copied when the stock item is absent
const HAM_FLOW = 'Standard Hardware Asset Request'; // sn_hamp, published
const START_MODEL = 'PC14250'; // Dell Pro 14 (demo model, script 01; vendor catalog item from script 23)

export const itemText = (m) => ({
  short_description: `Company standard laptop. Current standard: ${m.display_name}`,
  description: `<p>The company's standard laptop for most roles. IT Asset Management reviews the standard model every year, so the device you receive is always the current standard.</p><p><strong>Current standard model:</strong> ${m.display_name}</p>`,
});

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  const [model] = await query('cmdb_hardware_product_model', `model_number=${START_MODEL}^descriptionSTARTSWITHsource:itam-demo-data`, ['sys_id', 'display_name', 'cost', 'manufacturer'], 2);
  if (!model) throw new Error(`demo model ${START_MODEL} not found`);
  const [flow] = await query('sys_hub_flow', `name=${HAM_FLOW}^sys_scope.scope=sn_hamp^status=published`, ['sys_id'], 2);
  if (!flow) throw new Error(`flow "${HAM_FLOW}" (sn_hamp, published) not found`);
  const [stock] = await query('sc_cat_item', `sys_id=${STOCK_ITEM_ID}`, ['name', 'active', 'sc_catalogs', 'category', 'sys_class_name'], 1);
  if (stock && (stock.name !== NAME || stock.sys_class_name !== 'sc_cat_item')) throw new Error('the record with the stock "Standard Laptop" id is not a plain sc_cat_item of that name');
  let placement = stock; // catalog and category the new item is placed in
  if (!stock) {
    [placement] = await query('sc_cat_item', `name=${FALLBACK_ITEM}^active=true`, ['sc_catalogs', 'category'], 1);
    if (!placement) throw new Error(`neither the stock "${NAME}" nor "${FALLBACK_ITEM}" exists; nothing to take the catalog and category from`);
    console.log(`NOTE    no stock "${NAME}" on this instance; catalog and category copied from "${FALLBACK_ITEM}"`);
  }

  const existing = await query('pc_hardware_cat_item', `name=${NAME}^metaSTARTSWITHsource:itam-demo-data`, ['sys_id'], 2);
  if (existing.length) {
    console.log(`SKIP    ${NAME} exists (${existing[0].sys_id}); the model is changed by script 143, not here`);
    counts.skipped++;
  } else if (DRY_RUN) {
    console.log(`WOULD   create pc_hardware_cat_item "${NAME}" model=${model.display_name} price=${model.cost} flow=${HAM_FLOW}`);
    counts.created++;
  } else {
    const row = await insert('pc_hardware_cat_item', {
      name: NAME, ...itemText(model), model: model.sys_id, vendor: model.manufacturer, price: model.cost,
      sc_catalogs: placement.sc_catalogs, category: placement.category, flow_designer_flow: flow.sys_id, active: 'true', meta: TAG,
    });
    console.log(`CREATED ${NAME} (${row.sys_id})`);
    counts.created++;
  }

  if (!stock) {
    console.log('SKIP    no stock "Standard Laptop" to deactivate');
    counts.skipped++;
  } else if (stock.active === 'false') {
    console.log('SKIP    stock "Standard Laptop" already inactive');
    counts.skipped++;
  } else if (DRY_RUN) {
    console.log('WOULD   deactivate stock "Standard Laptop" (sc_cat_item)');
    counts.updated++;
  } else {
    await update('sc_cat_item', STOCK_ITEM_ID, { active: 'false' });
    console.log('UPDATED stock "Standard Laptop" active=false');
    counts.updated++;
  }
  return verify(flow.sys_id);
}

async function verify(flowId) {
  const rows = await query('pc_hardware_cat_item', `name=${NAME}^metaSTARTSWITHsource:itam-demo-data`, ['sys_id', 'model', 'active', 'flow_designer_flow', 'price'], 5);
  const [stock] = await query('sc_cat_item', `sys_id=${STOCK_ITEM_ID}`, ['active'], 1);
  const visible = await query('sc_cat_item', `name=${NAME}^active=true`, ['sys_id'], 5);
  if (DRY_RUN && rows.length === 0) return 'NOT CREATED (dry run)';
  const checks = [
    ['one tagged item', rows.length === 1],
    ['item active', rows[0]?.active === 'true'],
    ['item has a model', !!rows[0]?.model],
    ['bound to HAM flow', rows[0]?.flow_designer_flow === flowId],
    ['stock item inactive or absent', !stock || stock.active === 'false'],
    ['one active "Standard Laptop"', visible.length === 1],
  ];
  checks.forEach(([k, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'}    ${k}`));
  return checks.every(([, ok]) => ok) ? 'PASS' : 'FAIL';
}

if (process.argv[1]?.endsWith('142-ham-standard-laptop-cat-item.mjs')) {
  main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
}
