// 130-sam-m365-models: probe P1 of reference/use-cases/SAM_microsoft_copilot_e7.md. Creates the software models for the Microsoft 365 Copilot / E7
// story on the software model record form, as a SAM admin does, each linked to its content discovery map (entitlement definition):
//   Microsoft 365 Enterprise E5 (DMAP0067559), Microsoft 365 Copilot (DMAP0203669), Agent 365 (DMAP0300192), Entra Suite (DMAP0295854),
//   then Microsoft 365 Enterprise E7 (DMAP0300739) last, so its suite children already exist when the form's rules run.
// Flow: record form via scripts/ui/sam-create-software-model-ui.mjs (manufacturer + product + discovery map; the form's business rules,
// for example "Create pre-built suite components", fill the rest); the script then tags the model's description (the form leaves it empty).
// Nothing computed is written. The probe question: do cmdb_m2m_suite_model rows for E7 appear from the content suite definition?
//   eval "$(<env loader>)"; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>; PW_CDP=http://localhost:9222
//   node scripts/130-sam-m365-models.mjs                                  default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/130-sam-m365-models.mjs
// Idempotent: a model is looked up by its discovery map (natural key) and skipped when it exists.
// Verify: one model per discovery map, publisher Microsoft, the E7 model's suite components listed (reported, not failed: that is the probe).
import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-m365-2026.11.30.1';
const TAG = sourceTag(BUILD_VERSION);
const MICROSOFT = 'Microsoft'; // core_company name (manufacturer)
// Content IDs (samp_sw_entitlement_definition.name); sys_ids are read at run time.
const MODELS = [
  { key: 'e5', dmap: 'DMAP0067559', label: 'Microsoft 365 Enterprise E5' },
  { key: 'copilot', dmap: 'DMAP0203669', label: 'Microsoft 365 Copilot' },
  { key: 'agent365', dmap: 'DMAP0300192', label: 'Agent 365' },
  { key: 'entra_suite', dmap: 'DMAP0295854', label: 'Entra Suite' },
  { key: 'e7', dmap: 'DMAP0300739', label: 'Microsoft 365 Enterprise E7' },
];

await confirmInstance();
const [co] = await query('core_company', `name=${MICROSOFT}^manufacturer=true`, ['sys_id'], 1);
if (!co) throw new Error('No manufacturer core_company named Microsoft');

for (const m of MODELS) {
  const [d] = await query('samp_sw_entitlement_definition', `name=${m.dmap}`, ['sys_id', 'sw_product', 'software_title'], 1);
  if (!d) { counts.failed++; console.log(`FAIL    ${m.label}: no discovery map ${m.dmap}`); continue; }
  m.dmapId = d.sys_id; m.product = d.sw_product;
  const [existing] = await query('cmdb_software_product_model', `discovery_map=${d.sys_id}`, ['sys_id', 'display_name', 'description'], 1);
  if (existing) {
    m.id = existing.sys_id;
    if (!existing.description && !DRY_RUN) { await update('cmdb_software_product_model', existing.sys_id, { description: TAG }); counts.updated++; console.log(`TAG     ${existing.display_name}`); }
    else { counts.skipped++; console.log(`SKIP    ${m.label}: model exists (${existing.display_name})`); }
    continue;
  }
  if (DRY_RUN) { counts.created++; console.log(`WOULD   create model on the form: manufacturer Microsoft, product ${d.sw_product}, discovery map ${m.dmap} (${d.software_title}); tag ${TAG}`); continue; }
  try {
    const r = spawnSync('node', ['scripts/ui/sam-create-software-model-ui.mjs', co.sys_id, d.sw_product, d.sys_id], { encoding: 'utf8', env: process.env });
    process.stdout.write(r.stdout);
    // The insert can outlast the driver's wait (E5 cascades into 124 platform-made models), so the natural key is the source of truth.
    const [saved] = await query('cmdb_software_product_model', `discovery_map=${d.sys_id}`, ['sys_id'], 1);
    const id = saved?.sys_id;
    if (!id) throw new Error(`model form failed: ${(r.stderr || '').split('\n').find((l) => l.trim()) ?? r.status}`);
    await update('cmdb_software_product_model', id, { description: TAG });
    m.id = id; counts.created++; console.log(`CREATED ${m.label} ${id}`);
  } catch (e) { counts.failed++; console.log(`FAIL    ${m.label}: ${e.message}`); }
}

let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN) {
  let ok = true;
  for (const m of MODELS) {
    const [row] = m.dmapId ? await query('cmdb_software_product_model', `discovery_map=${m.dmapId}`, ['sys_id', 'display_name', 'manufacturer.name', 'edition', 'product_type', 'description'], 1) : [];
    if (!row) { ok = false; console.log(`model ${m.label}: MISSING`); continue; }
    m.id = row.sys_id;
    console.log(`model ${m.label}: "${row.display_name}" | ${row['manufacturer.name']} | edition ${row.edition || '(none)'} | type ${row.product_type} | ${row.description}`);
    if (row['manufacturer.name'] !== MICROSOFT) ok = false;
  }
  const e7 = MODELS.find((m) => m.key === 'e7');
  if (e7.id) {
    const kids = await query('cmdb_m2m_suite_model', `suite_parent=${e7.id}`, ['suite_child.display_name', 'mandatory', 'sys_created_by'], 50);
    console.log(`E7 suite components (cmdb_m2m_suite_model): ${kids.length}`);
    for (const k of kids) console.log(`  - ${k['suite_child.display_name']} | mandatory ${k.mandatory} | by ${k.sys_created_by}`);
    const parents = await query('cmdb_m2m_suite_model', `suite_childIN${MODELS.filter((m) => m.id && m.key !== 'e7').map((m) => m.id).join(',')}`, ['suite_parent.display_name', 'suite_child.display_name'], 50);
    console.log(`Suite parents of the child models: ${parents.length}`);
    for (const p of parents) console.log(`  - ${p['suite_child.display_name']} <- ${p['suite_parent.display_name']}`);
  }
  verify = ok ? 'PASS (models); suite rows reported above' : 'FAIL (see above)';
}
printSummary(verify);
