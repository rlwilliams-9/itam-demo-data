// 146-sam-software-cat-items: four more software catalog items on demo SAM models, so the existing software check (script 144) can give
// all four answers on them (same / version / similar / none). The stock software items either have no model or a stock model with no
// SAM product (Access, Acrobat, Adobe Acrobat Pro, QuickTime Pro), on which only "same model" could ever match; they are left alone
// (user decision 2026-12-02: new demo items, stock items untouched). Same pattern as script 141 (Microsoft Visio): a catalog admin
// would add the item in the catalog; this script creates the same pc_software_cat_item by REST, copying the stock "Acrobat" item's
// catalog, category and fulfilment flow ("Software Procurement Flow"). Price = the model's per-right cost from its entitlement,
// rounded, so every order is $1,000 or less (approved by the platform at once).
// Creates: 4 pc_software_cat_item, tag in `meta`. Natural key: name + tag. Run script 144 afterwards to attach the check.
// See reference/flows/SAM_software_request_check.md.
//
//   node scripts/146-sam-software-cat-items.mjs                 dry run (default)
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/146-sam-software-cat-items.mjs
import { DRY_RUN, counts, query, insert, confirmInstance, printSummary, sourceTag } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.12.02.4';
const TAG = sourceTag(BUILD_VERSION);
const TEMPLATE_ITEM = 'Acrobat'; // stock pc_software_cat_item: catalog, category, flow
export const ITEMS = [
  { name: 'Adobe Acrobat', model: 'Adobe Systems Acrobat', price: '239', short: 'Adobe Acrobat PDF editor licence',
    text: 'Create, edit, sign and convert PDF documents. Fulfilled from available entitlements.' },
  { name: 'Microsoft Project', model: 'Microsoft Project', price: '155', short: 'Microsoft Project desktop licence',
    text: 'Project scheduling and planning. Fulfilled from available entitlements.' },
  { name: 'Adobe Photoshop', model: 'Adobe Systems Photoshop', price: '263', short: 'Adobe Photoshop licence',
    text: 'Photo and image editing. Fulfilled from available entitlements.' },
  { name: 'Lucidchart', model: 'Lucid Software Lucidchart', price: '120', short: 'Lucidchart diagramming subscription',
    text: 'Online diagramming. Fulfilled from available subscriptions, or purchased when none are free.' },
];

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  const [tpl] = await query('pc_software_cat_item', `name=${TEMPLATE_ITEM}^active=true`, ['sc_catalogs', 'category', 'flow_designer_flow'], 1);
  if (!tpl) throw new Error(`template item "${TEMPLATE_ITEM}" not found`);
  for (const it of ITEMS) {
    const models = await query('cmdb_software_product_model', `display_name=${it.model}^descriptionSTARTSWITHsource:itam-demo-data`, ['sys_id', 'manufacturer', 'product'], 2);
    if (models.length !== 1) throw new Error(`expected 1 tagged model "${it.model}", found ${models.length}`);
    if (!models[0].product) throw new Error(`model "${it.model}" has no SAM product; the check needs one`);
    const existing = await query('pc_software_cat_item', `name=${it.name}^metaSTARTSWITHsource:itam-demo-data`, ['sys_id'], 2);
    if (existing.length) { console.log(`SKIP    ${it.name}`); counts.skipped++; continue; }
    if (DRY_RUN) { console.log(`WOULD   create ${it.name} model=${it.model} $${it.price}`); counts.created++; continue; }
    const row = await insert('pc_software_cat_item', {
      name: it.name, short_description: it.short, description: it.text, model: models[0].sys_id, vendor: models[0].manufacturer,
      price: it.price, sc_catalogs: tpl.sc_catalogs, category: tpl.category, flow_designer_flow: tpl.flow_designer_flow, active: 'true', meta: TAG,
    });
    console.log(`CREATED ${it.name} (${row.sys_id})`); counts.created++;
  }
  return verify();
}

async function verify() {
  const rows = await query('pc_software_cat_item', `nameIN${ITEMS.map((i) => i.name).join(',')}^metaSTARTSWITHsource:itam-demo-data`, ['name', 'model.display_name', 'model.product', 'active', 'flow_designer_flow'], 10);
  if (DRY_RUN && !rows.length) return 'NOT CREATED (dry run)';
  const checks = ITEMS.map((it) => {
    const r = rows.filter((x) => x.name === it.name);
    return [`${it.name}: one active item on ${it.model} with a product and a flow`, r.length === 1 && r[0].active === 'true' && r[0]['model.display_name'] === it.model && !!r[0]['model.product'] && !!r[0].flow_designer_flow];
  });
  checks.forEach(([k, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'}    ${k}`));
  return checks.every(([, ok]) => ok) ? 'PASS' : 'FAIL';
}

if (process.argv[1]?.endsWith('146-sam-software-cat-items.mjs')) {
  main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
}
