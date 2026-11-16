// 54-sam-entitlement-probe: probes how entitlement types are built, so a future "create an entitlement" request can be answered
// from verified behaviour. Creates four tagged probe licenses (alm_license) on sample software models that have no entitlement yet,
// then one user allocation, and reads back what the platform computed. Findings go to reference/tables/SAM_Entitlement_Records.md.
//   P1 Perpetual + Software Assurance, Per User     (Microsoft model only: SA types are Microsoft-only; product_type perpetual_software_assurance, start/end dates)
//   P2 Subscription, Per Device                      (product_type subscription, license_duration 2, start/end dates)
//   P3 Perpetual base + Maintenance entitlement      (maintenance row linked through parent)
//   P4 Per User allocation to Beth Anglin on P1      (alm_entitlement_user: what the Per User metric expects)
// Real flow: only fields the license form takes are written; rights, allocations_available, maintenance flag, cost records are
// left to the platform rules. Reconciliation is NOT run here (script 33 owns that); the probe models are not part of the demo.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/54-sam-entitlement-probe.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag field and natural key: reference/instance-notes/source_tag_convention.md (alm_asset.comments; software model + tag)

import { DRY_RUN, counts, query, insert, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-probe-2026.10.28.1';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const METRIC_GROUP_COMMON = '6e2a21987f222200fa0d328c4efa915c';
const MODEL_CATEGORY_SOFTWARE_LICENSE = '35bf2d4137101000deeabfc8bcbe5dbd';

const daysFromNow = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

// key = probe id; model = existing sample software model with no license; metric = Common group metric looked up by name.
const PROBES = [
  { key: 'P1', model: 'Microsoft Windows Server Enterprise', metric: 'Per User', fields: { product_type: 'perpetual_software_assurance', license_duration: '1', purchased_rights: 10, unit_cost: 300, start_date: daysFromNow(-200), end_date: daysFromNow(165) } },
  { key: 'P2', model: 'JBoss', metric: 'Per Device', fields: { product_type: 'subscription', license_duration: '2', purchased_rights: 20, unit_cost: 120, start_date: daysFromNow(-90), end_date: daysFromNow(275) } },
  { key: 'P3', model: 'Java Development Kit (JDK)', metric: 'Per Device', fields: { product_type: 'full', license_duration: '1', purchased_rights: 8, unit_cost: 200 } },
  { key: 'P3m', model: 'Java Development Kit (JDK)', metric: 'Per Device', parent: 'P3', fields: { product_type: 'maintenance', license_duration: '3', purchased_rights: 8, unit_cost: 40, start_date: daysFromNow(-100), end_date: daysFromNow(265) } },
];
const READ = ['sys_id', 'display_name', 'product_type', 'license_duration', 'purchased_rights', 'rights', 'allocations_available', 'unit_cost', 'cost',
  'license_yearly_cost', 'install_status', 'maintenance', 'maintenance_expiration_date', 'parent', 'start_date', 'end_date', 'agreement_type', 'comments'];

const created = {};

async function lookups(p) {
  const [model] = await query('cmdb_software_product_model', `name=${p.model}`, ['sys_id', 'name'], 2);
  const [metric] = await query('samp_sw_license_metric', `name=${p.metric}^metric_groupLIKE${METRIC_GROUP_COMMON}`, ['sys_id'], 2);
  return { model, metric };
}

async function existing(model, key) {
  return (await query('alm_license', `software_model=${model.sys_id}^commentsENDSWITHprobe:${key}`, READ, 3))[0];
}

async function build() {
  for (const p of PROBES) {
    const { model, metric } = await lookups(p);
    if (!model || !metric) { counts.failed++; console.log(`FAIL    ${p.key}: lookup missing (model ${!!model}, metric ${!!metric})`); continue; }
    const found = await existing(model, p.key);
    if (found) { created[p.key] = found.sys_id; counts.skipped++; console.log(`SKIP    ${p.key} ${p.model}: already present (${found.display_name})`); continue; }
    // a model that already has a license without a probe tag is not ours to extend (P3m shares P3's model by design)
    const other = (await query('alm_license', `software_model=${model.sys_id}^NOTLIKEprobe:`, ['sys_id', 'comments'], 5)).filter((r) => !(r.comments ?? '').includes('probe:'));
    if (other.length) { counts.skipped++; console.log(`SKIP    ${p.key} ${p.model}: a non-probe license exists`); continue; }
    console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${p.key} ${p.model} ${JSON.stringify(p.fields)}${p.parent ? ` (parent ${p.parent})` : ''}`);
    if (DRY_RUN) { counts.created++; continue; }
    try {
      const body = {
        software_model: model.sys_id, license_metric: metric.sys_id, metric_group: METRIC_GROUP_COMMON, model_category: MODEL_CATEGORY_SOFTWARE_LICENSE,
        data_source: 'manual', agreement_type: 'generic', install_status: '1', ...p.fields, comments: `${TAG};probe:${p.key}`,
      };
      if (p.parent) body.parent = created[p.parent];
      const r = await insert('alm_license', body);
      created[p.key] = r.sys_id; counts.created++;
    } catch (e) { counts.failed++; console.log(`FAIL    ${p.key}: ${e.message}`); }
  }

  // P4: user allocation on P1 (the form is the New button of the license's User Allocations list; REST here fires the same rules)
  const [beth] = await query('sys_user', 'user_name=beth.anglin', ['sys_id'], 1);
  const p1 = created.P1 ?? (await query('alm_license', 'commentsENDSWITHprobe:P1', ['sys_id'], 1))[0]?.sys_id;
  if (!p1 || !beth) { counts.skipped++; console.log(`SKIP    P4 user allocation: ${!p1 ? 'P1 not present yet (dry run before first run)' : 'user missing'}`); return; }
  const have = await query('alm_entitlement_user', `licensed_by=${p1}^allocated_to=${beth.sys_id}`, ['sys_id'], 1);
  if (have.length) { counts.skipped++; console.log('SKIP    P4 user allocation: already present'); return; }
  console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  P4 alm_entitlement_user allocated_to Beth Anglin, quantity 1 on P1`);
  if (DRY_RUN) { counts.created++; return; }
  try { await insert('alm_entitlement_user', { licensed_by: p1, allocated_to: beth.sys_id, quantity: 1 }); counts.created++; }
  catch (e) { counts.failed++; console.log(`FAIL    P4: ${e.message}`); }
}

// Read-only. Prints what the platform computed for each probe so the findings can be recorded; passes when every probe exists.
async function verify() {
  let ok = true;
  for (const p of PROBES) {
    const [row] = await query('alm_license', `commentsENDSWITHprobe:${p.key}^commentsSTARTSWITH${SOURCE_PREFIX}`, READ, 2);
    if (!row) { if (!DRY_RUN) ok = false; console.log(`VERIFY  ${p.key}: missing${DRY_RUN ? ' (dry run)' : ''}`); continue; }
    console.log(`VERIFY  ${p.key}: ${JSON.stringify(row)}`);
  }
  const al = await query('alm_entitlement_user', 'licensed_by.commentsENDSWITHprobe:P1', ['display_name', 'quantity', 'is_allocated', 'status'], 5).catch((e) => e.message);
  console.log(`VERIFY  P4 allocations: ${JSON.stringify(al)}`);
  return ok ? 'PASS' : 'FAIL';
}

await confirmInstance();
await build();
printSummary(await verify());
