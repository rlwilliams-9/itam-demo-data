// 32-sam-licenses: the software licenses (alm_license, class Software Entitlement) a software asset manager would enter for the
// five demo products: software model, license metric, rights purchased, cost. Run order: after 31 (needs the software models).
// Real flow: only what the license form takes is written. The platform's rules then derive the rest (display name SW00xxxx,
// yearly cost, allocations available, metric attributes, cost record). Allocation of rights to devices and the license position
// are NOT written: reconciliation (script 33) produces them.
//
// Rights are chosen so reconciliation shows a mix: a shortfall (Office, Acrobat), a balanced product (Visio), spare rights
// (Project, Photoshop). Installs per product: scripts/lib/software-set.mjs.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/archive/32-sam-licenses.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag field and natural key: reference/instance-notes/source_tag_convention.md (alm_asset.comments; software model + tag)
// Expected result: manifests/software-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from '../lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.27.3';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const METRIC_GROUP_COMMON = '6e2a21987f222200fa0d328c4efa915c';
const MODEL_CATEGORY_SOFTWARE_LICENSE = '35bf2d4137101000deeabfc8bcbe5dbd';

// model = software model name created by script 31; metric = samp_sw_license_metric name (looked up, not hard-coded ids).
const LICENSES = [
  { model: 'Microsoft Office',        vendor: 'Microsoft',     metric: 'Per Device', rights: 12, unit_cost: 439, purchasedDaysAgo: 400 },
  { model: 'Microsoft Visio',         vendor: 'Microsoft',     metric: 'Per Device', rights: 6,  unit_cost: 589, purchasedDaysAgo: 400 },
  { model: 'Microsoft Project',       vendor: 'Microsoft',     metric: 'Per Device', rights: 5,  unit_cost: 619, purchasedDaysAgo: 400 },
  { model: 'Adobe Systems Acrobat',   vendor: 'Adobe Systems', metric: 'Per Device', rights: 30, unit_cost: 239, purchasedDaysAgo: 300 },
  { model: 'Adobe Systems Photoshop', vendor: 'Adobe Systems', metric: 'Per Device', rights: 25, unit_cost: 263, purchasedDaysAgo: 300 },
];

const daysAgo = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() - n); return `${t.toISOString().slice(0, 10)} 09:00:00`; };
const READ = ['sys_id', 'display_name', 'software_model', 'license_metric', 'purchased_rights', 'rights', 'unit_cost', 'cost', 'vendor', 'comments', 'install_status', 'allocations_available'];

async function lookups(l) {
  const [model] = await query('cmdb_software_product_model', `name=${l.model}^descriptionSTARTSWITH${SOURCE_PREFIX}`, ['sys_id', 'name'], 2);
  const [metric] = await query('samp_sw_license_metric', `name=${l.metric}`, ['sys_id', 'name'], 2);
  const [vendor] = await query('core_company', `name=${l.vendor}`, ['sys_id', 'name'], 2);
  return { model, metric, vendor };
}

async function build() {
  for (const l of LICENSES) {
    const label = `${l.model} x ${l.rights} (${l.metric})`;
    const { model, metric, vendor } = await lookups(l);
    if (!model || !metric || !vendor) {
      // Before 31 has been run for real, this cannot see the models; that is expected, not a failure.
      if (DRY_RUN) { counts.skipped++; console.log(`SKIP    ${label}: ${!model ? 'software model not built yet (run 31)' : 'lookup missing'}`); }
      else { counts.failed++; console.log(`FAIL    ${label}: lookup missing (model ${!!model}, metric ${!!metric}, vendor ${!!vendor})`); }
      continue;
    }
    const [found] = await query('alm_license', `software_model=${model.sys_id}`, READ, 5);
    if (found && !(found.comments ?? '').startsWith(SOURCE_PREFIX)) {
      counts.skipped++; console.log(`SKIP    ${label}: a license for this model exists without the source tag (not demo data, left alone)`); continue;
    }
    if (found) { counts.skipped++; console.log(`SKIP    ${label}: already present (${found.display_name})`); continue; }
    console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label}, ${l.rights * l.unit_cost} total`);
    if (DRY_RUN) { counts.created++; continue; }
    try {
      await insert('alm_license', {
        software_model: model.sys_id, license_metric: metric.sys_id, vendor: vendor.sys_id, metric_group: METRIC_GROUP_COMMON,
        model_category: MODEL_CATEGORY_SOFTWARE_LICENSE, install_status: '1', data_source: 'manual', agreement_type: 'generic', product_type: 'full',
        purchased_rights: l.rights, rights: l.rights, unit_cost: l.unit_cost, cost: l.rights * l.unit_cost,
        install_date: daysAgo(l.purchasedDaysAgo), comments: TAG,
      });
      counts.created++;
    } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
  }
}

// Read-only. Reads every license back: written fields intact (a field silently dropped by an ACL shows up here), and the
// platform-derived fields present.
async function verify() {
  let ok = true;
  for (const l of LICENSES) {
    const { model, metric } = await lookups(l);
    const [row] = model ? await query('alm_license', `software_model=${model.sys_id}^commentsSTARTSWITH${SOURCE_PREFIX}`, READ, 2) : [];
    const good = row && row.license_metric === metric?.sys_id && Number(row.purchased_rights) === l.rights && Number(row.unit_cost) === l.unit_cost;
    if (!good && !DRY_RUN) ok = false;
    console.log(`${DRY_RUN ? 'DRY ' : good ? 'OK  ' : 'FAIL'}    ${l.model}: ${row ? `${row.display_name}, rights ${row.purchased_rights}, unit ${row.unit_cost}, metric ${row.license_metric ? 'set' : 'EMPTY'}, allocations available ${row.allocations_available}` : 'not found'}`);
  }
  return DRY_RUN ? 'DRY RUN (nothing to compare yet)' : ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
await build();
printSummary(await verify());
