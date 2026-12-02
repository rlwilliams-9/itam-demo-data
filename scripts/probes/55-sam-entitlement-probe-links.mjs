// 55-sam-entitlement-probe-links: second entitlement probe. Verifies what script 54 left UNVERIFIED, using the probe licenses P1/P3/P3m:
//   V1 Related Entitlements: row in samp_m2m_related_entitlement (base P3, related maintenance P3m): does the base flip to maintenance=true?
//   V2 Step-up (Microsoft): step_up license linked to a base license through samp_upgraded_entitlement (licensed_by / upgrade_from)
//   V3 Upgrade (non-Microsoft): upgrade license linked to P3 the same way
//   V4 Group allocation: alm_entitlement_group on P1 for an existing group (scripts/lib/allocation-targets.mjs picks it): do per-member user allocations appear?
// Real flow: only form fields are written; rights, allocations_available, maintenance flag and member allocations are left to the rules/async job.
// Allocation targets are chosen from existing users/CIs, never asked for.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/probes/55-sam-entitlement-probe-links.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag: source_tag_convention.md (alm_asset.comments ends probe:<id>); relation rows carry no tag field, found through the tagged licenses.

import { DRY_RUN, counts, query, insert, confirmInstance, sourceTag, printSummary } from '../lib/servicenow.mjs';
import { pickGroup } from '../lib/allocation-targets.mjs';

const BUILD_VERSION = 'sam-probe-2026.10.28.2';
const TAG = sourceTag(BUILD_VERSION);
const COMMON = '6e2a21987f222200fa0d328c4efa915c';
const CATEGORY = '35bf2d4137101000deeabfc8bcbe5dbd';
const daysFromNow = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const lic = async (key) => (await query('alm_license', `commentsENDSWITHprobe:${key}^commentsSTARTSWITHsource:itam-demo-data`, ['sys_id', 'software_model', 'maintenance', 'maintenance_expiration_date', 'rights', 'purchased_rights', 'allocations_available', 'install_status', 'product_type'], 2))[0];
const modelId = async (name) => (await query('cmdb_software_product_model', `name=${name}`, ['sys_id'], 1))[0]?.sys_id;
const metricId = async (name) => (await query('samp_sw_license_metric', `name=${name}^metric_groupLIKE${COMMON}`, ['sys_id'], 1))[0]?.sys_id;

async function ensureLicense(key, modelName, metricName, fields) {
  const have = await lic(key);
  if (have) { counts.skipped++; console.log(`SKIP    ${key}: present`); return have; }
  const [m, mt] = [await modelId(modelName), await metricId(metricName)];
  console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${key} ${modelName} ${JSON.stringify(fields)}`);
  if (DRY_RUN) { counts.created++; return null; }
  try {
    const r = await insert('alm_license', { software_model: m, license_metric: mt, metric_group: COMMON, model_category: CATEGORY, data_source: 'manual', agreement_type: 'generic', install_status: '1', ...fields, cost: fields.purchased_rights * fields.unit_cost, comments: `${TAG};probe:${key}` });
    counts.created++; return { sys_id: r.sys_id };
  } catch (e) { counts.failed++; console.log(`FAIL    ${key}: ${e.message}`); return null; }
}

async function link(table, fields, probe, label) {
  const have = await query(table, Object.entries(probe).map(([k, v]) => `${k}=${v}`).join('^'), ['sys_id'], 1);
  if (have.length) { counts.skipped++; console.log(`SKIP    ${label}: present`); return; }
  console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label} ${table} ${JSON.stringify(fields)}`);
  if (DRY_RUN) { counts.created++; return; }
  try { await insert(table, fields); counts.created++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
}

async function build() {
  const [p1, p3, p3m] = [await lic('P1'), await lic('P3'), await lic('P3m')];
  if (!p1 || !p3 || !p3m) { counts.skipped++; console.log('SKIP    all: run script 54 first (P1, P3, P3m needed)'); return; }

  // V1: related rights may not exceed the base's ACTIVE rights (the V3 upgrade lowers them), nor the maintenance purchased rights
  const [p3r, p3mr] = [(await query('alm_license', `sys_id=${p3.sys_id}`, ['rights'], 1))[0], (await query('alm_license', `sys_id=${p3m.sys_id}`, ['purchased_rights'], 1))[0]];
  const v1rights = Math.min(Number(p3r.rights), Number(p3mr.purchased_rights));
  await link('samp_m2m_related_entitlement', { software_entitlement: p3m.sys_id, related_entitlement: p3.sys_id, rights: v1rights }, { software_entitlement: p3m.sys_id, related_entitlement: p3.sys_id }, 'V1 related entitlement (maintenance P3m covers base P3)');

  // V2: base on a Microsoft model with no other license, step-up on the Enterprise model
  const base = await ensureLicense('V2baseSA', 'Microsoft Windows Server Datacenter Azure', 'Per Device', { product_type: 'perpetual_software_assurance', license_duration: '1', purchased_rights: 6, unit_cost: 500, start_date: daysFromNow(-120), end_date: daysFromNow(245) });
  const step = await ensureLicense('V2step', 'Microsoft Windows Server Enterprise', 'Per Device', { product_type: 'step_up', license_duration: '1', purchased_rights: 4, unit_cost: 150, start_date: daysFromNow(-60), end_date: daysFromNow(305) });
  if (base && step) await link('samp_upgraded_entitlement', { licensed_by: step.sys_id, upgrade_from: base.sys_id, num_rights: 4 }, { licensed_by: step.sys_id, upgrade_from: base.sys_id }, 'V2 step-up link');

  // V3: non-Microsoft upgrade on the JDK model, upgrading from P3
  const upg = await ensureLicense('V3upg', 'Java Development Kit (JDK)', 'Per Device', { product_type: 'upgrade', license_duration: '1', purchased_rights: 3, unit_cost: 90, start_date: daysFromNow(-30), end_date: daysFromNow(335) });
  if (upg) await link('samp_upgraded_entitlement', { licensed_by: upg.sys_id, upgrade_from: p3.sys_id, num_rights: 3 }, { licensed_by: upg.sys_id, upgrade_from: p3.sys_id }, 'V3 upgrade link');

  // V4: group allocation on P1, group picked from existing data
  const g = await pickGroup();
  if (!g) { counts.skipped++; console.log('SKIP    V4: no active group with 2+ members'); return; }
  const [p1row] = await query('alm_license', `sys_id=${p1.sys_id}`, ['software_model', 'license_metric'], 1);
  console.log(`        V4 group chosen: ${g.name} (${g.members} members; ${g.why})`);
  await link('alm_entitlement_group', { group: g.sys_id, license_metric: p1row.license_metric, software_model: p1row.software_model, allocations: 1 },
    { group: g.sys_id, software_model: p1row.software_model }, `V4 group allocation ${g.name} x1`);
}

// Read-only: prints what the platform produced for each probe.
async function verify() {
  let ok = true;
  const show = (k, v) => console.log(`VERIFY  ${k}: ${JSON.stringify(v)}`);
  for (const k of ['P1', 'P3', 'P3m', 'V2baseSA', 'V2step', 'V3upg']) {
    const r = await lic(k);
    if (!r && !DRY_RUN && !['P1', 'P3', 'P3m'].includes(k)) ok = false;
    show(k, r ? { type: r.product_type, rights: r.rights, avail: r.allocations_available, maintenance: r.maintenance, maint_exp: r.maintenance_expiration_date, status: r.install_status } : 'missing');
  }
  const [p1, p3] = [await lic('P1'), await lic('P3')];
  if (p3) show('P3 related rows', await query('samp_m2m_related_entitlement', `related_entitlement=${p3.sys_id}`, ['software_entitlement', 'rights'], 5));
  if (p3) show('upgrades into P3', await query('samp_upgraded_entitlement', `upgrade_from=${p3.sys_id}`, ['licensed_by', 'num_rights'], 5));
  if (p1) {
    show('group rows', await query('alm_entitlement_group', `software_model=${(await query('alm_license', `sys_id=${p1.sys_id}`, ['software_model'], 1))[0].software_model}`, ['group', 'allocations', 'group_members', 'status', 'active'], 5));
    show('P1 user allocations', await query('alm_entitlement_user', `licensed_by=${p1.sys_id}`, ['allocated_to', 'assigned_to', 'quantity', 'group'], 20));
  }
  return ok ? 'PASS' : 'FAIL';
}

await confirmInstance();
await build();
printSummary(await verify());
