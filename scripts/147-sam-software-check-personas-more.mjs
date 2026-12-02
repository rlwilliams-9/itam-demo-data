// 147-sam-software-check-personas-more: earlier-version and similar-software requesters for the three items of script 146 that had
// none (Adobe Acrobat, Microsoft Project, Adobe Photoshop), so each item can show all four answers of the software request check
// (script 144). Same method as script 145: everything a SAM admin does is done through the UI drivers; this script decides what is
// missing, calls the drivers, then tags what they created.
//
//   item               tier     requester           holds (built here)
//   Adobe Acrobat      version  Antony Thierauf     Adobe Acrobat 2017 Standard (new model), Per Device perpetual, on ITD-LT-000022
//   Adobe Acrobat      similar  Armando Kolm        Microsoft Word (existing model; Document Creation), Per Device perpetual, on ITD-LT-000023
//   Microsoft Project  version  Armando Papik       Microsoft Project 2016 Standard (new model), Per Device perpetual, on ITD-LT-000024
//   Microsoft Project  similar  Athena Fontanilla   Smartsheet (existing model; Project Management), 1 of the 25 rights of the existing
//                                                   User Subscription entitlement (build sam-2026.10.29.3), to her
//   Adobe Photoshop    version  Audra Cantu         Adobe Photoshop CS6 (new model), Per Device perpetual, on ITD-LT-000027
//   Adobe Photoshop    similar  Barbara Hindley     Adobe Lightroom (new model; Photo Editing), User Subscription, to her
// The six requesters held nothing in Document Creation, Project Management, Photo Editing or Diagramming (installs, allocations,
// open requests) when picked on 2026-12-02. Same-answer and none-answer requesters already exist for these items (Alissa Mountjoy:
// same on Acrobat; e.g. Allan Schwantd: same on Project; Beth Anglin: none on all). Photoshop has no "same" holder (not built).
//
// Creates through the UI: 4 software models (3 earlier-version, Lightroom), 5 entitlements (1 right each), 4 device and 2 user
// allocations. Existing platform models (Microsoft Word, Smartsheet) are used, not tagged. Tags: created model `description`,
// entitlement `comments`. Needs the signed-in browser (PW_CDP, default http://localhost:9222) and PLAYWRIGHT_MODULE_DIR.
// Subscription dates are relative to the run.
//
//   node scripts/147-sam-software-check-personas-more.mjs                 dry run (default)
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/147-sam-software-check-personas-more.mjs
import { execFileSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, printSummary, sourceTag } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.12.02.5';
const TAG = sourceTag(BUILD_VERSION);
const TAGQ = 'STARTSWITHsource:itam-demo-data';
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const SUB = ['--type', 'Subscription', '--start', day(-30), '--end', day(335)];

const PRODUCTS = {
  acrobat: '92105c060b3022002d6c650d37673ab9', project: 'b920dc060b3022002d6c650d37673a2c', photoshop: '2920dc060b3022002d6c650d37673a16',
  word: 'b83010460b3022002d6c650d37673a2f', smartsheet: 'bfe06ab3db97a74015d2110b0b9619f1', lightroom: 'ad20dc060b3022002d6c650d37673a16',
};
export const PERSONAS = [
  { item: 'Adobe Acrobat', tier: 'version', user: 'Antony Thierauf', alloc: 'device',
    model: { product: PRODUCTS.acrobat, extra: ['edition_operator=is', 'edition=Standard', 'version_operator=is', 'version=2017'], q: 'edition=Standard^version=2017' },
    lic: { metric: 'Per Device', cost: 300, args: [] } },
  { item: 'Adobe Acrobat', tier: 'similar', user: 'Armando Kolm', alloc: 'device',
    model: { existing: 'Microsoft Word', product: PRODUCTS.word }, lic: { metric: 'Per Device', cost: 160, args: [] } },
  { item: 'Microsoft Project', tier: 'version', user: 'Armando Papik', alloc: 'device',
    model: { product: PRODUCTS.project, extra: ['edition_operator=is', 'edition=Standard', 'version_operator=is', 'version=2016'], q: 'edition=Standard^version=2016' },
    lic: { metric: 'Per Device', cost: 590, args: [] } },
  { item: 'Microsoft Project', tier: 'similar', user: 'Athena Fontanilla', alloc: 'user',
    model: { existing: 'Smartsheet Smartsheet', product: PRODUCTS.smartsheet }, lic: { metric: 'User Subscription', cost: 108, args: SUB } },
  { item: 'Adobe Photoshop', tier: 'version', user: 'Audra Cantu', alloc: 'device',
    model: { product: PRODUCTS.photoshop, extra: ['version_operator=is', 'version=CS6'], q: 'version=CS6' },
    lic: { metric: 'Per Device', cost: 699, args: [] } },
  { item: 'Adobe Photoshop', tier: 'similar', user: 'Barbara Hindley', alloc: 'user',
    model: { product: PRODUCTS.lightroom, extra: [], q: '' }, lic: { metric: 'User Subscription', cost: 120, args: SUB } },
];

function ui(script, args) {
  const out = execFileSync('node', [`scripts/ui/${script}`, ...args], { env: { ...process.env, PW_CDP: CDP }, encoding: 'utf8', timeout: 300000 });
  process.stdout.write(out.split('\n').map((l) => (l ? `        ${l}` : l)).join('\n'));
  return out;
}

async function model(m) {
  if (m.existing) {
    const rows = await query('cmdb_software_product_model', `display_name=${m.existing}^product=${m.product}`, ['sys_id', 'display_name'], 3);
    if (rows.length !== 1) throw new Error(`expected 1 existing model "${m.existing}", found ${rows.length}`);
    console.log(`SKIP    model ${rows[0].display_name} (existing platform model, used as is)`); counts.skipped++;
    return rows[0];
  }
  const key = `product=${m.product}${m.q ? `^${m.q}` : ''}^description${TAGQ}`;
  let [row] = await query('cmdb_software_product_model', key, ['sys_id', 'display_name'], 2);
  if (row) { console.log(`SKIP    model ${row.display_name}`); counts.skipped++; return row; }
  const [p] = await query('samp_sw_product', `sys_id=${m.product}`, ['publisher.manufacturer', 'prod_name'], 1);
  if (DRY_RUN) { console.log(`WOULD   create model ${p.prod_name} ${m.extra.join(' ')} (UI)`); counts.created++; return null; }
  const out = ui('sam-create-software-model-ui.mjs', [p['publisher.manufacturer'], m.product, ...m.extra]);
  const id = out.match(/created: ([0-9a-f]{32})/)?.[1];
  if (!id) throw new Error(`model ${p.prod_name}: driver did not create a record`);
  await update('cmdb_software_product_model', id, { description: TAG });
  [row] = await query('cmdb_software_product_model', `sys_id=${id}`, ['sys_id', 'display_name'], 1);
  console.log(`CREATED model ${row.display_name}`); counts.created++;
  return row;
}

async function license(p, mdl) {
  if (!mdl) { console.log(`WOULD   create entitlement for ${p.user} (UI)`); counts.created++; return null; }
  let [row] = await query('alm_license', `software_model=${mdl.sys_id}^comments${TAGQ}`, ['sys_id', 'display_name'], 2);
  if (row) { console.log(`SKIP    entitlement ${row.display_name}`); counts.skipped++; return row; }
  if (DRY_RUN) { console.log(`WOULD   create entitlement ${mdl.display_name} ${p.lic.metric} 1 x $${p.lic.cost} (UI)`); counts.created++; return null; }
  const before = new Set((await query('alm_license', `software_model=${mdl.sys_id}`, ['sys_id'], 100)).map((r) => r.sys_id));
  ui('sam-create-entitlement-ui.mjs', [mdl.display_name, p.lic.metric, '1', String(p.lic.cost), ...p.lic.args]);
  [row] = (await query('alm_license', `software_model=${mdl.sys_id}`, ['sys_id', 'display_name'], 100)).filter((r) => !before.has(r.sys_id));
  if (!row) throw new Error(`entitlement for ${mdl.display_name} not found after the driver`);
  await update('alm_license', row.sys_id, { comments: `${TAG};purpose:software request check persona (${p.item} ${p.tier})` });
  console.log(`CREATED entitlement ${row.display_name}`); counts.created++;
  return row;
}

async function allocate(p, lic) {
  const [u] = await query('sys_user', `name=${p.user}^active=true`, ['sys_id'], 2);
  if (!u) throw new Error(`user ${p.user} not found`);
  if (!lic) { console.log(`WOULD   ${p.alloc} allocation for ${p.user} (UI)`); counts.created++; return; }
  if (p.alloc === 'device') {
    if ((await query('alm_entitlement_asset', `licensed_by=${lic.sys_id}^allocated_to.assigned_to=${u.sys_id}`, ['sys_id'], 1)).length) { console.log(`SKIP    device allocation for ${p.user}`); counts.skipped++; return; }
    const [ci] = await query('cmdb_ci_computer', `assigned_to=${u.sys_id}^nameSTARTSWITHITD`, ['sys_id', 'name'], 1);
    if (!ci) throw new Error(`${p.user} has no ITD computer`);
    if (DRY_RUN) { console.log(`WOULD   allocate ${lic.display_name} to ${ci.name} (${p.user})`); counts.created++; return; }
    ui('sam-allocate-license-ui.mjs', [lic.sys_id, ci.sys_id, '1']);
    console.log(`CREATED device allocation ${lic.display_name} -> ${ci.name} (${p.user})`); counts.created++;
  } else {
    if ((await query('alm_entitlement_user', `licensed_by=${lic.sys_id}^assigned_to=${u.sys_id}`, ['sys_id'], 1)).length) { console.log(`SKIP    user allocation for ${p.user}`); counts.skipped++; return; }
    if (DRY_RUN) { console.log(`WOULD   allocate ${lic.display_name} to ${p.user}`); counts.created++; return; }
    ui('sam-allocate-user-license-ui.mjs', [lic.sys_id, u.sys_id, '1']);
    console.log(`CREATED user allocation ${lic.display_name} -> ${p.user}`); counts.created++;
  }
}

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION} | browser ${CDP}`);
  for (const p of PERSONAS) {
    console.log(`--- ${p.item} / ${p.tier} / ${p.user}`);
    const mdl = await model(p.model);
    const lic = await license(p, mdl);
    await allocate(p, lic);
  }
  return verify();
}

async function verify() {
  const checks = [];
  for (const p of PERSONAS) {
    const [u] = await query('sys_user', `name=${p.user}`, ['sys_id'], 1);
    const q = `licensed_by.comments${TAGQ}^licensed_by.software_model.product=${p.model.product}`;
    const held = p.alloc === 'device'
      ? await query('alm_entitlement_asset', `${q}^allocated_to.assigned_to=${u.sys_id}`, ['licensed_by.allocations_available'], 5)
      : await query('alm_entitlement_user', `${q}^assigned_to=${u.sys_id}`, ['licensed_by.allocations_available'], 5);
    checks.push([`${p.item} ${p.tier}: ${p.user} holds the ${p.alloc} allocation, entitlement not over-allocated`,
      held.length === 1 && Number(held[0]['licensed_by.allocations_available']) >= 0]);
  }
  if (DRY_RUN && !checks.some(([, ok]) => ok)) return 'NOT BUILT (dry run)';
  checks.forEach(([k, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'}    ${k}`));
  return checks.every(([, ok]) => ok) ? 'PASS (tiers checked by the server run and the portal walk)' : 'FAIL';
}

if (process.argv[1]?.endsWith('147-sam-software-check-personas-more.mjs')) {
  main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
}
