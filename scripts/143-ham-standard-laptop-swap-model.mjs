// 143-ham-standard-laptop-swap-model: the ITAM team's yearly change of the standard laptop. Points the "Standard Laptop" catalog item
// (script 142) at another hardware model and brings its price, vendor and "Current standard" text along. This is the edit an admin
// makes on the catalog item form (Model, Price, Short description); done by REST like script 141. The employee-facing item name never changes.
// See reference/use-cases/HAM_standard_laptop.md for what happens to requests already in flight (the trap).
//
//   MODEL=<model number> node scripts/143-ham-standard-laptop-swap-model.mjs                 dry run (default)
//   MODEL=MBA13-M4 DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/143-ham-standard-laptop-swap-model.mjs
// The model must be a demo hardware model (tagged), status In Production. Without a vendor catalog item (script 23) the Sourcing page
// cannot purchase it, only consume or transfer; the script warns.
import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { itemText } from './142-ham-standard-laptop-cat-item.mjs';

const BUILD_VERSION = 'ham-2026.12.02.2';
const NAME = 'Standard Laptop';
const MODEL = process.env.MODEL || process.argv[2];

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  if (!MODEL) throw new Error('set MODEL=<model number>, for example MODEL=MBA13-M4');
  const [model] = await query('cmdb_hardware_product_model', `model_number=${MODEL}^descriptionSTARTSWITHsource:itam-demo-data`, ['sys_id', 'display_name', 'cost', 'manufacturer', 'status'], 2);
  if (!model) throw new Error(`demo model ${MODEL} not found`);
  if (model.status !== 'In Production') throw new Error(`model ${MODEL} status is ${model.status}, not In Production`);
  const vcat = await query('pc_vendor_cat_item', `model=${model.sys_id}^active=true`, ['sys_id'], 1);
  if (!vcat.length) console.log(`WARN    ${MODEL} has no vendor catalog item: Purchase will be disabled on the Sourcing page`);
  const [item] = await query('pc_hardware_cat_item', `name=${NAME}^metaSTARTSWITHsource:itam-demo-data`, ['sys_id', 'model'], 2);
  if (!item) throw new Error(`tagged "${NAME}" item not found; run script 142 first`);

  if (item.model === model.sys_id) {
    console.log(`SKIP    ${NAME} already points at ${model.display_name}`);
    counts.skipped++;
  } else if (DRY_RUN) {
    console.log(`WOULD   set ${NAME} model=${model.display_name} price=${model.cost}`);
    counts.updated++;
  } else {
    await update('pc_hardware_cat_item', item.sys_id, { model: model.sys_id, vendor: model.manufacturer, price: model.cost, ...itemText(model) });
    console.log(`UPDATED ${NAME} model=${model.display_name} price=${model.cost}`);
    counts.updated++;
  }
  return verify(model);
}

async function verify(model) {
  const [item] = await query('pc_hardware_cat_item', `name=${NAME}^metaSTARTSWITHsource:itam-demo-data`, ['model', 'price', 'short_description', 'active'], 2);
  if (DRY_RUN && item.model !== model.sys_id) return 'NOT CHANGED (dry run)';
  const checks = [
    ['model', item.model === model.sys_id],
    ['price = model cost', Number(item.price) === Number(model.cost)],
    ['text names the model', item.short_description.includes(model.display_name)],
    ['active', item.active === 'true'],
  ];
  checks.forEach(([k, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'}    ${k}`));
  return checks.every(([, ok]) => ok) ? 'PASS' : 'FAIL';
}

main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
