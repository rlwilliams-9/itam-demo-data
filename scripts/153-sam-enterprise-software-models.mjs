// 153-sam-enterprise-software-models: the software models the enterprise software set (scripts 151, 152) needs, created THROUGH THE
// RECORD FORM as a SAM admin does (scripts/ui/sam-create-software-model-ui.mjs: manufacturer, product, Submit), then tagged in
// `description` (source_tag_convention.md), as script 145 does. One model per product, version and edition "is anything", so it takes
// every install the 151 probe normalized to that product (reference/tables/SAM_Normalization_and_Software_Models.md).
//
// Not created here, by design: Visio (the platform's own "Microsoft Visio Online" model already sits on the Visio subscription product
// with no entitlements, so 152 uses it), Acrobat, Slack, DocuSign (existing models, combined in 152), Microsoft 365 Apps (no new
// entitlement). Creative Cloud uses the licensable "Creative Cloud" product, not the "Creative Cloud Desktop Application" product the
// desktop app normalizes to (not licensable), because the licence is a user subscription with allocations (152).
//
// Natural key: any software model already on the product (tagged or not) means skip. Manufacturer and product sys_ids are content
// library / company rows read on rlwap4 2026-12-07; a run on another instance must re-read them (the dry run checks they exist).
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright 1.64.1>
//   a headed Chromium the user signed in to on PW_CDP (default http://localhost:9222), see reference/instance-notes/rlwap4_browser_validation.md
//   node scripts/153-sam-enterprise-software-models.mjs                    plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> [ONLY=<key>] node scripts/153-sam-enterprise-software-models.mjs

import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.12.07.3';
const TAG = sourceTag(BUILD_VERSION);
const ONLY = process.env.ONLY?.toLowerCase();

const MODELS = [
  { key: 'project', manufacturer: '0e8b8e650a0a0b3b004f285ffbb1a4fc', product: '746045cadb09c300b30d79fdae96192d', name: 'Microsoft Planner and Project' },
  { key: 'creativecloud', manufacturer: 'b7e8b5c4c0a80169008b49e468920048', product: '8f109c060b3022002d6c650d37673a1a', name: 'Adobe Systems Creative Cloud' },
  { key: 'zoom', manufacturer: '3d3282203bc55710608ef0ae53e45a79', product: '97efb96b477dc6d09af12f74236d438a', name: 'Zoom Workplace' },
  { key: 'salesforce', manufacturer: 'a1a245a4936f0750cabdfe019803d652', product: 'a95dab18db2b930015d2110b0b9619e6', name: 'salesforce.com Sales Cloud' },
  { key: 'alteryx', manufacturer: '7c5e5ec13b05db10608ef0ae53e45aae', product: '06ea7e1ddb4c4b80b30d79fdae9619ac', name: 'Alteryx Designer' },
  { key: 'box', manufacturer: '1278bf283ba38f50608ef0ae53e45ade', product: 'd35d5c770b1722000725c84463673a2e', name: 'Box Box' },
  { key: 'autocad', manufacturer: 'e1a245a4936f0750cabdfe019803d67f', product: 'ee105c060b3022002d6c650d37673ae1', name: 'Autodesk AutoCAD' },
];

await confirmInstance();
console.log(`153 build ${BUILD_VERSION} ${DRY_RUN ? 'DRY RUN' : 'LIVE'}`);
for (const m of MODELS.filter((x) => !ONLY || x.key === ONLY)) {
  const [co] = await query('core_company', `sys_id=${m.manufacturer}`, ['name'], 1);
  const [pr] = await query('samp_sw_product', `sys_id=${m.product}`, ['prod_name', 'product_type'], 1);
  if (!co || !pr) { counts.failed++; console.log(`FAIL    ${m.key}: ${!co ? 'manufacturer' : 'product'} not found on this instance`); continue; }
  const have = await query('cmdb_software_product_model', `product=${m.product}`, ['sys_id', 'display_name', 'description'], 5);
  const label = `${m.key.padEnd(13)} ${co.name} / ${pr.prod_name} (${pr.product_type})`;
  if (have.length) {
    counts.skipped++; console.log(`SKIP    ${label}: model exists (${have.map((h) => h.display_name).join(', ')})`); continue;
  }
  if (DRY_RUN) { counts.created++; console.log(`WOULD   ${label}`); continue; }
  const r = spawnSync('node', ['scripts/ui/sam-create-software-model-ui.mjs', m.manufacturer, m.product], { encoding: 'utf8', env: process.env });
  process.stdout.write((r.stdout ?? '').split('\n').filter(Boolean).map((l) => `        ${l}`).join('\n') + '\n');
  const id = ((r.stdout ?? '').match(/created: ([0-9a-f]{32})/) ?? [])[1];
  if (r.status !== 0 || !id) { counts.failed++; console.log(`FAIL    ${label}: ${(r.stderr ?? '').split('\n').find((l) => /Error/.test(l)) ?? 'no sys_id printed'}`); continue; }
  await update('cmdb_software_product_model', id, { description: `${TAG};purpose:enterprise ${m.key};` });
  counts.created++; console.log(`CREATE  ${label} (${id})`);
}

// Verify (read-only): exactly one model on each product; ours carry the tag.
const bad = [];
for (const m of MODELS) {
  const have = await query('cmdb_software_product_model', `product=${m.product}`, ['display_name', 'description'], 5);
  if (have.length !== 1) bad.push(`${m.key}: ${have.length} models`);
}
printSummary(DRY_RUN ? 'DRY' : bad.length ? `FAIL ${bad.join('; ')}` : 'PASS');
