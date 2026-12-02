// 145-sam-software-check-personas: the requesters that show each answer of the software request check (script 144) on the
// Microsoft Visio catalog item. Everything a SAM admin would do is done through the UI drivers (real flow); this script only decides
// what is missing, calls the drivers, then tags what they created.
//
//   tier     requester          what they hold (how it got there)
//   same     Avery Parbol       Microsoft Visio allocated to laptop ITD-LT-000028 and an open Visio request (Now Assist run, 2026-11-30;
//                               not created here, only checked)
//   version  Angelique Schermerhorn  Microsoft Visio 2016 Standard (new model, edition Standard, version 2016), Per Device perpetual
//                               entitlement, allocated to her laptop ITD-LT-000016
//   similar  Angelo Ferentz     Lucidchart (new model; content library category Diagramming, like Visio), User Subscription,
//                               allocated to him
//   none     Aileen Mottern     nothing in Diagramming, no Visio: the request goes through
// The version, similar and none requesters must hold NO Diagramming product at all (installs included): many demo users have
// Microsoft Visio Professional 2021 installed (script 30), which makes them "same". Picked 2026-12-02 by reading installs and
// allocations of every user with an ITD computer. Trap hit on the first run: Abel Tuter and Adela Cervantsz (allocation-targets
// pickUsers, which prefers users WITH a Visio install) came out "same". The device allocation was moved to Angelique's laptop
// (allocation form, Allocated to edited and saved). A user allocation's Assigned to does not save a change, so Adela keeps her
// Lucidchart allocation and the Lucidchart entitlement was raised to 2 rights for Angelo (license form, Purchased rights).
//
// Creates through the UI (scripts/ui/): 2 software models, 2 entitlements, 1 device allocation, 1 user allocation. Tags: model
// description, entitlement comments (source_tag_convention.md). Allocations have no free-text field: found through the tagged entitlement.
// Needs the signed-in browser on PW_CDP (default http://localhost:9222) and PLAYWRIGHT_MODULE_DIR. Dates are relative to the run.
//
//   node scripts/145-sam-software-check-personas.mjs                 dry run (default)
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/145-sam-software-check-personas.mjs
import { execFileSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, printSummary, sourceTag } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.12.02.2'; // the run that moved the allocations kept the same stamp (same build, corrected targets)
const TAG = sourceTag(BUILD_VERSION);
const TAGQ = 'STARTSWITHsource:itam-demo-data';
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const VISIO_PRODUCT = '8030dc060b3022002d6c650d37673afd';
const LUCID_PRODUCT = '5c4d54770b1722000725c84463673adb';
const PERSONAS = {
  same: 'Avery Parbol', version: 'Angelique Schermerhorn', similar: 'Angelo Ferentz', none: 'Aileen Mottern',
};
const MODELS = [
  { key: 'visio2016', product: VISIO_PRODUCT, extra: ['edition_operator=is', 'edition=Standard', 'version_operator=is', 'version=2016'], q: 'edition=Standard^version=2016' },
  { key: 'lucid', product: LUCID_PRODUCT, extra: [], q: '' },
];
const LICENSES = {
  visio2016: { metric: 'Per Device', rights: 1, cost: 300, args: [] },
  lucid: { metric: 'User Subscription', rights: 1, cost: 120, args: ['--type', 'Subscription', '--start', day(-30), '--end', day(335)] },
};

function ui(script, args) {
  const out = execFileSync('node', [`scripts/ui/${script}`, ...args], { env: { ...process.env, PW_CDP: CDP }, encoding: 'utf8', timeout: 300000 });
  process.stdout.write(out.split('\n').map((l) => (l ? `        ${l}` : l)).join('\n'));
  return out;
}
const user = async (name) => (await query('sys_user', `name=${name}^active=true`, ['sys_id'], 2))[0]?.sys_id;

async function model(m) {
  const pub = await query('samp_sw_product', `sys_id=${m.product}`, ['publisher.manufacturer', 'prod_name'], 1);
  const key = `product=${m.product}${m.q ? `^${m.q}` : ''}^description${TAGQ}`;
  let [row] = await query('cmdb_software_product_model', key, ['sys_id', 'display_name'], 2);
  if (row) { console.log(`SKIP    model ${row.display_name}`); counts.skipped++; return row; }
  if (DRY_RUN) { console.log(`WOULD   create model ${pub[0].prod_name} ${m.extra.join(' ')} (UI)`); counts.created++; return null; }
  const out = ui('sam-create-software-model-ui.mjs', [pub[0]['publisher.manufacturer'], m.product, '', ...m.extra].filter((a) => a !== ''));
  const id = out.match(/created: ([0-9a-f]{32})/)?.[1];
  if (!id) throw new Error(`model ${m.key}: driver did not create a record`);
  await update('cmdb_software_product_model', id, { description: TAG });
  [row] = await query('cmdb_software_product_model', `sys_id=${id}`, ['sys_id', 'display_name'], 1);
  console.log(`CREATED model ${row.display_name}`); counts.created++;
  return row;
}

async function license(m, mdl) {
  if (!mdl) { counts.created++; console.log(`WOULD   create entitlement for ${m.key} (UI)`); return null; }
  let [row] = await query('alm_license', `software_model=${mdl.sys_id}^comments${TAGQ}`, ['sys_id', 'display_name'], 2);
  if (row) { console.log(`SKIP    entitlement ${row.display_name}`); counts.skipped++; return row; }
  if (DRY_RUN) { console.log(`WOULD   create entitlement ${mdl.display_name} (UI)`); counts.created++; return null; }
  const l = LICENSES[m.key];
  const out = ui('sam-create-entitlement-ui.mjs', [mdl.display_name, l.metric, String(l.rights), String(l.cost), ...l.args]);
  const id = out.match(/([0-9a-f]{32})/g)?.pop();
  [row] = await query('alm_license', `software_model=${mdl.sys_id}^commentsISEMPTY`, ['sys_id', 'display_name', 'install_status'], 2);
  if (!row) throw new Error(`entitlement for ${mdl.display_name} not found after the driver (printed ${id})`);
  await update('alm_license', row.sys_id, { comments: `${TAG};purpose:software request check persona` });
  console.log(`CREATED entitlement ${row.display_name}`); counts.created++;
  return row;
}

async function allocate(kind, lic, personName) {
  const uid = await user(personName);
  if (!uid) throw new Error(`user ${personName} not found`);
  if (!lic) { console.log(`WOULD   ${kind} allocation for ${personName} (UI)`); counts.created++; return; }
  // Each entitlement has 1 right: an allocation held by someone else is moved (form edit), never added beside.
  if (kind === 'device') {
    const all = await query('alm_entitlement_asset', `licensed_by=${lic.sys_id}`, ['sys_id', 'allocated_to.assigned_to', 'allocated_to.name'], 5);
    if (all.some((a) => a['allocated_to.assigned_to'] === uid)) { console.log(`SKIP    device allocation for ${personName}`); counts.skipped++; return; }
    const [ci] = await query('cmdb_ci_computer', `assigned_to=${uid}^nameSTARTSWITHITD`, ['sys_id', 'name'], 1);
    if (!ci) throw new Error(`${personName} has no ITD computer`);
    if (DRY_RUN) { console.log(`WOULD   ${all.length ? `move allocation from ${all[0]['allocated_to.name']} to` : 'allocate to'} ${ci.name} (${personName})`); counts[all.length ? 'updated' : 'created']++; return; }
    if (all.length) ui('sam-set-field-ui.mjs', ['alm_entitlement_asset', all[0].sys_id, 'allocated_to', ci.sys_id]);
    else ui('sam-allocate-license-ui.mjs', [lic.sys_id, ci.sys_id, '1']);
    console.log(`${all.length ? 'UPDATED moved' : 'CREATED'} device allocation to ${ci.name} (${personName})`); counts[all.length ? 'updated' : 'created']++;
  } else {
    // A user allocation's Assigned to does not change once saved (the form shows the new user but Save keeps the old one, 2026-12-02),
    // so the earlier allocation (Adela Cervantsz) stays and the entitlement gets one more right for the requester (license form edit).
    const all = await query('alm_entitlement_user', `licensed_by=${lic.sys_id}`, ['sys_id', 'assigned_to'], 5);
    if (all.some((a) => a.assigned_to === uid)) { console.log(`SKIP    user allocation for ${personName}`); counts.skipped++; return; }
    const [l] = await query('alm_license', `sys_id=${lic.sys_id}`, ['purchased_rights'], 1);
    const need = all.length + 1;
    if (DRY_RUN) { console.log(`WOULD   ${Number(l.purchased_rights) < need ? `raise rights to ${need} and ` : ''}allocate ${lic.display_name} to ${personName}`); counts.created++; return; }
    if (Number(l.purchased_rights) < need) { ui('sam-update-license-rights-ui.mjs', [lic.sys_id, String(need)]); counts.updated++; }
    ui('sam-allocate-user-license-ui.mjs', [lic.sys_id, uid, '1']);
    console.log(`CREATED user allocation to ${personName}`); counts.created++;
  }
}

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION} | browser ${CDP}`);
  const mv = await model(MODELS[0]);
  const ml = await model(MODELS[1]);
  const lv = await license(MODELS[0], mv);
  const ll = await license(MODELS[1], ml);
  await allocate('device', lv, PERSONAS.version);
  await allocate('user', ll, PERSONAS.similar);
  return verify();
}

async function verify() {
  const ids = Object.fromEntries(await Promise.all(Object.entries(PERSONAS).map(async ([k, n]) => [k, await user(n)])));
  const visio = 'd044314c93549750cabdfe019803d66a';
  const dev = (u, m) => query('alm_entitlement_asset', `allocated_to.assigned_to=${u}^licensed_by.software_model${m}`, ['sys_id'], 5);
  const usr = (u, m) => query('alm_entitlement_user', `assigned_to=${u}^licensed_by.software_model${m}`, ['sys_id'], 5);
  const diag = new Set((await query('samp_sw_product', 'main_category=faf8afe54f072b00a9ee82818110c7b4', ['sys_id'], 1000)).map((r) => r.sys_id));
  const installs = async (u) => (await query('cmdb_sam_sw_install', `active=true^installed_on.assigned_to=${u}^ORassigned_to=${u}`, ['norm_product'], 500)).filter((i) => diag.has(i.norm_product)).length;
  const checks = [
    ['same: Avery holds Microsoft Visio', (await dev(ids.same, `=${visio}`)).length + (await usr(ids.same, `=${visio}`)).length > 0],
    ['version: Angelique holds Visio Standard 2016 on a device', (await dev(ids.version, '.edition=Standard^licensed_by.software_model.version=2016')).length === 1],
    ['similar: Angelo holds Lucidchart', (await usr(ids.similar, `.product=${LUCID_PRODUCT}`)).length === 1],
    ['none: Aileen holds no Visio', (await dev(ids.none, `.product=${VISIO_PRODUCT}`)).length + (await usr(ids.none, `.product=${VISIO_PRODUCT}`)).length === 0],
    ['version, similar, none: no Diagramming installs', (await installs(ids.version)) + (await installs(ids.similar)) + (await installs(ids.none)) === 0],
    ['no entitlement over-allocated', (await query('alm_entitlement_asset', `licensed_by.software_model.edition=Standard^licensed_by.software_model.version=2016^licensed_by.comments${TAGQ}`, ['sys_id'], 5)).length === 1
      && (await query('alm_entitlement_user', `licensed_by.software_model.product=${LUCID_PRODUCT}^licensed_by.comments${TAGQ}`, ['sys_id'], 5)).length
        <= Number((await query('alm_license', `software_model.product=${LUCID_PRODUCT}^comments${TAGQ}`, ['purchased_rights'], 1))[0]?.purchased_rights ?? 0)],
  ];
  if (DRY_RUN && !checks[1][1]) return 'NOT BUILT (dry run)';
  checks.forEach(([k, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'}    ${k}`));
  return checks.every(([, ok]) => ok) ? 'PASS (tiers are checked in the browser walk and by 144 server test)' : 'FAIL';
}

main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
