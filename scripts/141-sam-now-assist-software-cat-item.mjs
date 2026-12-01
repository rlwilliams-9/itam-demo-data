// 141-sam-now-assist-software-cat-item: one software catalog item a requester can order, pointing at the demo Visio software model,
// so the Now Assist (Otto) for SAM "Help manage software requests" agentic workflow has a request it can fulfil from spare rights.
// See reference/flows/SAM_Now_Assist.md section 2.1.
//
// Why: the agent's License allocation tool only accepts a RITM whose cat_item.model is a cmdb_software_product_model with unused rights
// (alm_license, In use, user or workstation entitlement type). The stock software items (Acrobat, Access, QuickTime Pro) point at
// stock models with no rights on this instance. An admin would add such an item in the catalog; this script creates the same record
// (pc_software_cat_item) by REST, copying the stock "Acrobat" item's catalog, category and fulfilment flow ("Software Procurement Flow").
// Creates: 1 pc_software_cat_item. Source tag in `meta` (search keywords, not shown on the item page). Natural key: name + tag.
// Nothing else is written: the request, RITM, approvals, tasks and allocations come from the real flow and the agent.
//
//   node scripts/141-sam-now-assist-software-cat-item.mjs                 dry run (default)
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/141-sam-now-assist-software-cat-item.mjs
import { DRY_RUN, counts, query, insert, confirmInstance, printSummary, sourceTag } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-na-2026.11.30.1';
const TAG = sourceTag(BUILD_VERSION);
const NAME = 'Microsoft Visio';
const TEMPLATE_ITEM = 'Acrobat'; // stock pc_software_cat_item to copy catalog, category and flow from
const MODEL_NAME = 'Microsoft Visio'; // demo software model (script 31), tagged in description
const PRICE = '250'; // under the request approval threshold the docs give ($1,000)

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  const models = await query('cmdb_software_product_model', `name=${MODEL_NAME}^descriptionSTARTSWITHsource:itam-demo-data`, ['sys_id', 'manufacturer'], 2);
  if (models.length !== 1) throw new Error(`expected 1 tagged model "${MODEL_NAME}", found ${models.length}`);
  const [tpl] = await query('pc_software_cat_item', `name=${TEMPLATE_ITEM}^active=true`, ['sc_catalogs', 'category', 'flow_designer_flow'], 1);
  if (!tpl) throw new Error(`template item "${TEMPLATE_ITEM}" not found`);
  const existing = await query('pc_software_cat_item', `name=${NAME}^metaSTARTSWITHsource:itam-demo-data`, ['sys_id', 'model'], 2);
  if (existing.length) {
    console.log(`SKIP    ${NAME} exists (${existing[0].sys_id})`);
    counts.skipped++;
  } else if (DRY_RUN) {
    console.log(`WOULD   create pc_software_cat_item "${NAME}" model=${models[0].sys_id} price=${PRICE} flow=${tpl.flow_designer_flow}`);
    counts.created++;
  } else {
    const row = await insert('pc_software_cat_item', {
      name: NAME, short_description: 'Microsoft Visio desktop licence', description: 'Diagramming software. Fulfilled from available entitlements.',
      model: models[0].sys_id, vendor: models[0].manufacturer, price: PRICE, sc_catalogs: tpl.sc_catalogs, category: tpl.category,
      flow_designer_flow: tpl.flow_designer_flow, active: 'true', meta: TAG,
    });
    console.log(`CREATED ${NAME} (${row.sys_id})`);
    counts.created++;
  }
  return verify(models[0].sys_id);
}

async function verify(modelId) {
  const rows = await query('pc_software_cat_item', `name=${NAME}^metaSTARTSWITHsource:itam-demo-data`, ['sys_id', 'model', 'active', 'flow_designer_flow'], 5);
  if (DRY_RUN && rows.length === 0) return 'NOT CREATED (dry run)';
  const ok = rows.length === 1 && rows[0].model === modelId && rows[0].active === 'true' && rows[0].flow_designer_flow;
  console.log(`${ok ? 'OK  ' : 'FAIL'}    ${rows.length} tagged "${NAME}" item(s); model matches demo Visio: ${rows[0]?.model === modelId}`);
  return ok ? 'PASS' : 'FAIL';
}

main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
