// 02-hardware-assets: creates the demo hardware assets (alm_hardware) for the models from script 01.
// Run order: after 01, before 03. The platform's "Create CI on insert" rule creates a CI for each asset;
// script 03 adopts, renames and tags those CIs.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/02-hardware-assets.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag field and natural key: reference/instance-notes/source_tag_convention.md
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';
import { buildAssetSet, sourceFilter } from './lib/hardware-set.mjs';

const BUILD_VERSION = 'ham-2026.10.27.4';
const TABLE = 'alm_hardware';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const ASSETS = buildAssetSet();
const READ = ['sys_id', 'asset_tag', 'serial_number', 'model', 'model_category', 'install_status', 'substatus', 'assigned_to',
  'location', 'stockroom', 'department', 'cost', 'purchase_date', 'warranty_expiration', 'comments', 'active_to'];

// Compared as read back. Cost is numeric; everything else is a plain string.
// Dates that depend on the run date (a.relativeDates) are set at creation only and left alone afterwards.
const same = (found, f, a) => ['asset_tag', 'model', 'model_category', 'install_status', 'substatus', 'assigned_to', 'location', 'stockroom',
  'department', ...(a.relativeDates ? [] : ['purchase_date', 'warranty_expiration']), 'comments'].every((k) => (found[k] ?? '') === (f[k] ?? ''))
  && Number(found.cost) === Number(f.cost);

async function build() {
  // Lookups by name or key at run time; no sys_ids are hard-coded.
  const models = new Map((await query('cmdb_hardware_product_model', `descriptionSTARTSWITH${SOURCE_PREFIX}`,
    ['sys_id', 'model_number', 'manufacturer.name', 'cmdb_model_category']))
    .map((m) => [`${m['manufacturer.name']}|${m.model_number}`, m]));
  const stockrooms = await query('alm_stockroom', 'ORDERBYname', ['sys_id', 'name', 'location']);
  // A fixed, ordered pool of users with a location; seq picks from it so a re-run assigns the same people.
  const users = await query('sys_user', 'active=true^locationISNOTEMPTY^departmentISNOTEMPTY^ORDERBYuser_name', ['sys_id', 'location', 'department'], 60);
  if (!models.size || !stockrooms.length || !users.length) throw new Error('Reference data missing (models, stockrooms or users); run 01 first');

  for (const a of ASSETS) {
    const label = `${a.asset_tag} ${a.model_number} ${a.serial_number}`;
    const model = models.get(`${a.manufacturer}|${a.model_number}`);
    if (!model) { counts.failed++; console.log(`FAIL    ${label}: tagged model not found (run 01)`); continue; }

    const user = users[(a.seq - 1) % users.length];
    const fields = {
      asset_tag: a.asset_tag,
      model: model.sys_id,
      model_category: model.cmdb_model_category,
      quantity: '1',
      serial_number: a.serial_number,
      install_status: a.install_status,
      substatus: a.substatus,
      cost: String(a.cost),
      purchase_date: a.purchase_date,
      warranty_expiration: a.warranty_expiration,
      comments: TAG,
      assigned_to: '', stockroom: '', location: user.location, department: user.department,
    };
    if (a.install_status === '6') {
      // Seq 1-40 keep the original pick by position; later runs name their stockroom in lib/hardware-set.mjs.
      const room = a.stockroomName ? stockrooms.find((r) => r.name === a.stockroomName) : stockrooms[a.seq % stockrooms.length];
      if (!room) { counts.failed++; console.log(`FAIL    ${label}: stockroom '${a.stockroomName}' not found`); continue; }
      Object.assign(fields, { stockroom: room.sys_id, location: room.location, department: '' });
    } else if (a.install_status === '1' && a.isComputer) {
      fields.assigned_to = user.sys_id;
    } else if (a.install_status === '7') {
      fields.department = '';
    }

    const [found] = await query(TABLE, `serial_number=${a.serial_number}`, READ);
    if (!found) {
      console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label}`);
      if (!DRY_RUN) {
        try { await insert(TABLE, fields); counts.created++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.created++;
    } else if (!found.comments.startsWith(SOURCE_PREFIX)) {
      counts.skipped++;
      console.log(`SKIP    ${label}: exists without the source tag (not demo data, left alone)`);
    } else if (found.active_to === 'true' || found.substatus === 'pending_transfer') {
      // Reserved by a transfer order line (substatus pending_transfer, as the platform sets it): the platform owns its state, substatus and stockroom now. Resetting them would undo the transfer.
      counts.skipped++;
      console.log(`SKIP    ${label}: on an active transfer order (state left to the platform)`);
    } else if (!same(found, fields, a)) {
      console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${label}`);
      if (!DRY_RUN) {
        try { await update(TABLE, found.sys_id, fields); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.updated++;
    } else {
      counts.skipped++;
      console.log(`SKIP    ${label}: already current`);
    }
  }
}

// Read-only. Compares tagged rows on the instance to the manifest (ASSETS), including the asset tag read back.
async function verify() {
  const rows = await query(TABLE, sourceFilter, ['serial_number', 'asset_tag', 'install_status', 'substatus', 'comments', 'active_to'], 2000);
  const bySerial = new Map(rows.map((r) => [r.serial_number, r]));
  const missing = ASSETS.filter((a) => !bySerial.has(a.serial_number)).map((a) => a.serial_number);
  const extra = rows.filter((r) => !ASSETS.some((a) => a.serial_number === r.serial_number)).map((r) => r.serial_number);
  const wrongTag = ASSETS.filter((a) => bySerial.has(a.serial_number) && bySerial.get(a.serial_number).asset_tag !== a.asset_tag)
    .map((a) => `${a.serial_number}: wanted ${a.asset_tag}, got ${bySerial.get(a.serial_number).asset_tag || '(empty)'}`);
  const wrongState = ASSETS.filter((a) => bySerial.has(a.serial_number)
    && bySerial.get(a.serial_number).active_to !== 'true' && bySerial.get(a.serial_number).substatus !== 'pending_transfer' // state of assets on an open transfer is the platform's
    && (bySerial.get(a.serial_number).install_status !== a.install_status || bySerial.get(a.serial_number).substatus !== a.substatus)).map((a) => a.serial_number);
  const otherBuild = rows.filter((r) => !r.comments.includes(`build:${BUILD_VERSION}`)).length;
  console.log(`\nVerify: ${rows.length} tagged rows on ${TABLE}, manifest expects ${ASSETS.length}`);
  if (missing.length) console.log(`  missing: ${missing.join(', ')}`);
  if (extra.length) console.log(`  not in manifest: ${extra.join(', ')}`);
  if (wrongTag.length) console.log(`  asset tag not as written (platform changed it?): ${wrongTag.join('; ')}`);
  if (wrongState.length) console.log(`  state or substatus not as written: ${wrongState.join(', ')}`);
  if (otherBuild) console.log(`  ${otherBuild} row(s) carry a different build stamp`);
  if (!missing.length && !extra.length && !wrongTag.length && !wrongState.length && !otherBuild) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${missing.length} missing, ${extra.length} extra)` : 'FAIL';
}

try {
  await confirmInstance();
  await build();
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
