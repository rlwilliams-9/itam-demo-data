// 65-sam-okta-software-model: step 2 of script 64. Creates the Okta company (core_company, manufacturer) and the Okta software model for the
// existing subscription product samp_sw_product "Okta" (7f0b034e...), linked to its content discovery map DMAP0207011.
// Why: no Okta model exists (entitlement model picker returns nothing); the model form needs manufacturer (core_company) + product.
// Flow: company = reference data a user would create (REST insert, tagged in notes); model = record form via scripts/ui/sam-create-software-model-ui.mjs
// (the form's rules fill the rest); the script then tags the model's description (the form route leaves it empty).
//   source <env>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>; PW_CDP=http://localhost:9222
//   node scripts/65-sam-okta-software-model.mjs  default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/65-sam-okta-software-model.mjs
// Idempotent: company by name, model by product. Verify: model exists, product/manufacturer correct, appears with subscription condition data.
import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.29.2';
const TAG = sourceTag(BUILD_VERSION);
const PRODUCT = '7f0b034edbe87f4015d2110b0b961916';
const DMAP = 'e89059bd97e2799046bbf4c11153afae';

await confirmInstance();
let [co] = await query('core_company', 'name=Okta', ['sys_id', 'manufacturer'], 1);
let [model] = await query('cmdb_software_product_model', `product=${PRODUCT}`, ['sys_id', 'display_name', 'description'], 1);
console.log(co ? `SKIP    company Okta exists (${co.sys_id})` : `${DRY_RUN ? 'WOULD' : 'DO'}     create core_company Okta (manufacturer true), notes ${TAG}`);
console.log(model ? `SKIP    model exists (${model.display_name})` : `${DRY_RUN ? 'WOULD' : 'DO'}     create software model via form: manufacturer Okta, product Okta, discovery map DMAP0207011; tag ${TAG}`);

if (!DRY_RUN) {
  try {
    if (!co) { const r = await insert('core_company', { name: 'Okta', manufacturer: 'true', notes: TAG }); co = { sys_id: r.sys_id }; counts.created++; } else counts.skipped++;
    if (!model) {
      const r = spawnSync('node', ['scripts/ui/sam-create-software-model-ui.mjs', co.sys_id, PRODUCT, DMAP], { encoding: 'utf8', env: process.env });
      process.stdout.write(r.stdout);
      const id = r.stdout.match(/created: ([0-9a-f]{32})/)?.[1];
      if (r.status !== 0 || !id) throw new Error(`model form failed: ${(r.stderr || '').split('\n').find((l) => l.trim()) ?? r.status}`);
      await update('cmdb_software_product_model', id, { description: TAG });
      model = { sys_id: id }; counts.created++;
    } else if (!model.description) {
      await update('cmdb_software_product_model', model.sys_id, { description: TAG }); counts.updated++; console.log(`TAG     model ${model.sys_id}`);
    } else counts.skipped++;
  } catch (e) { counts.failed++; console.log(`FAIL    ${e.message}`); }
} else { counts.created += (co ? 0 : 1) + (model ? 0 : 1); }

let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN) {
  const [m] = await query('cmdb_software_product_model', `product=${PRODUCT}`, ['sys_id', 'display_name', 'manufacturer.name', 'discovery_map', 'description'], 1);
  console.log(m ? `model: ${m.display_name} | manufacturer ${m['manufacturer.name']} | discovery map ${m.discovery_map || '(none)'} | ${m.description}` : 'model: none');
  verify = m && m['manufacturer.name'] === 'Okta' ? 'PASS' : 'FAIL (see above)';
}
printSummary(verify);
