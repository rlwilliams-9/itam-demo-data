// 161-standard-software-models: one software model per licensed product of the standard demo set's everyday software
// (reference/use-cases/ITAM_standard_demo_set.md), created THROUGH THE RECORD FORM as a SAM admin does
// (scripts/ui/sam-create-software-model-ui.mjs: manufacturer, product, save), then tagged in `description`. Version and edition stay at
// "is anything", so the model takes every install normalized to that product.
//
// Like 153, but it finds products and companies by name, so it needs no sys_ids from another instance.
// Only the models: licences, installs and usage come with the software stories (scripts 151, 152, 154).
// Left out by design: Microsoft 365 Apps (the Copilot story makes its own Microsoft models) and Tableau (the story is that the content
// library does not recognise it).
//
// Per product:
//   - Not in this instance's content library: reported, nothing made.
//   - Any software model already on the product (tagged or not): skipped. This is the natural key.
//   - The company comes from the publisher, then by name. When there is none it is added as a manufacturer, tagged in `notes`: the form
//     cannot be saved without one.
// Needs the Software Asset Management content library (samp_sw_product) and sam_admin or admin, and the signed-in browser on PW_CDP.
//
//   node scripts/161-standard-software-models.mjs                                             plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> [ONLY=<key>] node scripts/161-standard-software-models.mjs
// Tag field and natural key: reference/instance-notes/source_tag_convention.md
// UNVERIFIED: written 2026-12-30; the product names were read on rlwhtm (older library) and rlwap4, and the script ran on rlwbz1 (Brazil patch 2) 2026-12-30 (eight models). UNVERIFIED on an older library.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'std-2026.12.30.1';
const TAG = sourceTag(BUILD_VERSION);
const ONLY = process.env.ONLY?.toLowerCase();
const DRIVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'ui/sam-create-software-model-ui.mjs');

// publisher: how its name starts in the content library (Slack moved to salesforce.com in newer libraries). products: names to try, the preferred one first (names differ between library versions).
const PRODUCTS = [
  { key: 'acrobat', label: 'Adobe Acrobat', publisher: ['Adobe'], products: ['Acrobat'] },
  { key: 'creativecloud', label: 'Adobe Creative Cloud', publisher: ['Adobe'], products: ['Creative Cloud'] },
  { key: 'zoom', label: 'Zoom Workplace', publisher: ['Zoom'], products: ['Zoom Workplace', 'zoom.us'] },
  { key: 'slack', label: 'Slack', publisher: ['Slack', 'salesforce'], products: ['Slack'] },
  { key: 'box', label: 'Box', publisher: ['Box'], products: ['Box'] },
  { key: 'alteryx', label: 'Alteryx Designer', publisher: ['Alteryx'], products: ['Alteryx Designer', 'Designer'] },
];

const report = (m) => console.log(`REPORT  ${m}`);
const fail = (m) => { counts.failed++; console.log(`FAIL    ${m}`); };
const models = (product) => query('cmdb_software_product_model', `product=${product}`, ['sys_id', 'display_name'], 20);

async function findProduct(p) {
  const rows = await query('samp_sw_product', `${p.publisher.map((n) => `publisher.nameSTARTSWITH${n}`).join('^OR')}^prod_nameIN${p.products.join(',')}`,
    ['sys_id', 'prod_name', 'publisher.name', 'publisher.manufacturer'], 20);
  // The same product can be listed under two publisher records ("Box" and "Box, Inc." on rlwbz1): take the one linked to a company.
  return p.products.map((name) => rows.find((r) => r.prod_name === name && r['publisher.manufacturer']) ?? rows.find((r) => r.prod_name === name)).find(Boolean);
}

async function company(name, linked) {
  if (linked) return linked;
  const rows = await query('core_company', `name=${name}`, ['sys_id', 'manufacturer'], 5);
  const found = rows.find((r) => r.manufacturer === 'true') ?? rows[0];
  if (found) return found.sys_id;
  console.log(`${DRY_RUN ? 'WOULD ADD' : 'ADDED  '} company ${name} (manufacturer), so the software model can name its maker`);
  if (!DRY_RUN) {
    const made = await insert('core_company', { name, manufacturer: true, notes: TAG });
    counts.created++;
    return made.sys_id;
  }
  counts.created++;
  return undefined;
}

try {
  await confirmInstance();
  const wanted = PRODUCTS.filter((p) => !ONLY || p.key === ONLY);
  const known = [];
  for (const p of wanted) {
    try {
      const product = await findProduct(p);
      if (!product) { report(`${p.label}: this instance's content library does not have the product, so no model was made`); continue; }
      known.push({ ...p, id: product.sys_id });
      const have = await models(product.sys_id);
      if (have.length) { counts.skipped++; console.log(`SKIP    ${p.label}: a software model exists (${have.map((h) => h.display_name).slice(0, 3).join(', ')}${have.length > 3 ? ` and ${have.length - 3} more` : ''})`); continue; }
      const maker = await company(product['publisher.name'], product['publisher.manufacturer']);
      if (DRY_RUN) { counts.created++; console.log(`WOULD ADD software model ${product['publisher.name']} ${product.prod_name}`); continue; }
      const r = spawnSync(process.execPath, [DRIVER, maker, product.sys_id], { encoding: 'utf8', env: process.env });
      const id = /created: ([0-9a-f]{32})/.exec(r.stdout ?? '')?.[1];
      if (r.status !== 0 || !id) { fail(`${p.label}: ${(r.stderr ?? '').split('\n').find((l) => /Error/.test(l)) ?? 'the form did not report a new record'}`); continue; }
      counts.created++;
      console.log(`ADDED   software model ${product['publisher.name']} ${product.prod_name}`);
      await update('cmdb_software_product_model', id, { description: `${TAG};purpose:everyday ${p.key};` });
    } catch (e) { fail(`${p.label}: ${e.message}`); }
  }

  // Verify (read-only): every product the library knows has a model.
  const missing = [];
  for (const p of known) if (!(await models(p.id)).length) missing.push(p.label);
  const result = DRY_RUN ? (missing.length ? `NOT YET BUILT (dry run; ${missing.length} missing)` : 'PASS (already built; nothing to do)') : missing.length ? 'FAIL' : 'PASS';
  if (missing.length) console.log(`  no software model: ${missing.join(', ')}`);
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
