// 57-sam-licenses-ui: rebuilds the demo software licenses THROUGH THE REAL FLOW. Scripts 32/43/45 inserted them over REST at status In use; a SAM
// admin creates them in the Software Asset Workspace (Create entitlement > form > Save in Build > Publish). This script deletes each legacy
// REST-built license (user asked for the rebuild on 2026-10-28; deletes confirmed by that request) and drives the workspace form for each one
// with scripts/ui/sam-create-entitlement-ui.mjs, then tags the record (the form has no comments field) and re-allocates what the old license held.
//
// Microsoft products are bought WITH Software Assurance (reference/tables/SAM_Software_Assurance.md). Two patterns, both real:
//   combined: one Perpetual + Software Assurance record (Office). maintenance is true but maintenance_expiration_date stays blank, so it never
//   reaches the renewals calendar;
//   base + linked SA (`sa:` below): a Perpetual base plus a separate Software Assurance entitlement related to it. Linking sets the base's
//   maintenance flag AND maintenance_expiration_date (SAMPLicenseTypeUtils.setMaintenance), which feeds renewals and health checks. Used for
//   Visio, Project, Windows Server Standard and Datacenter. Adobe has no SA type (Microsoft-only), so it stays Perpetual.
// Rights, metrics and unit costs are those of the REST build, so the compliance story and manifest counts do not change.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>
//   a headed Chrome the user signed in to on PW_CDP (default http://localhost:9223), see reference/instance-notes/rlwap4_browser_validation.md
//   node scripts/57-sam-licenses-ui.mjs            default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> ONLY=<name part> node scripts/57-sam-licenses-ui.mjs
// After a live run, re-run reconciliation (scripts 33 and 44) so positions reflect the new licenses.
// Dates are offsets from the run date (never moved by a re-run: a license already at this BUILD_VERSION is skipped).

import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, remove, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.28.4';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const ONLY = process.env.ONLY?.toLowerCase();
const day = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

// name = picker display name of the software model. type = form License type label (omit = Perpetual).
const LICENSES = [
  { name: 'Microsoft Office', metric: 'Per Device', rights: 12, cost: 439, type: 'Perpetual + Software Assurance', start: day(-400), end: day(695) },
  { name: 'Microsoft Visio', metric: 'Per Device', rights: 6, cost: 589, sa: { start: day(-400), end: day(695) } },
  { name: 'Microsoft Project', metric: 'Per Device', rights: 5, cost: 619, sa: { start: day(-400), end: day(695) } },
  { name: 'Adobe Systems Acrobat', metric: 'Per Device', rights: 30, cost: 239 },
  { name: 'Adobe Systems Photoshop', metric: 'Per Device', rights: 25, cost: 263 },
  { name: 'Microsoft Windows Server Standard', metric: 'Per Device', rights: 3, cost: 972, sa: { start: day(-200), end: day(895) } },
  // 'Per Core' (Microsoft metric group): the form offers only Per Core / Per Core (with CAL) for a Microsoft model; the REST build used 'Per Core
  // (Physical Core)', a metric with no group that the workspace form cannot select (reference/tables/SAM_Software_Assurance.md)
  { name: 'Microsoft Windows Server Datacenter', metric: 'Per Core', rights: 64, pack: 16, cost: 385, sa: { start: day(-1035), end: day(60) },
    allocations: [{ ci: 'ITD-WSV-ESX01', qty: 32 }, { ci: 'ITD-WSV-ESX02', qty: 32 }] },
];

const FIELDS = ['sys_id', 'display_name', 'comments', 'product_type', 'install_status', 'purchased_rights', 'rights', 'unit_cost', 'cost', 'maintenance', 'maintenance_expiration_date', 'allocations_available', 'license_metric', 'software_model'];
const findAll = (name) => query('alm_license', `display_name=${name}^commentsSTARTSWITH${SOURCE_PREFIX}^commentsNOT LIKEprobe:`, FIELDS, 10);
const builtNow = (r) => r.comments.includes(`build:${BUILD_VERSION}`);
const isSA = (r) => r.product_type === 'software_assurance';
const ui = (script, args) => {
  const r = spawnSync('node', [script, ...args.map(String)], { encoding: 'utf8', env: process.env });
  process.stdout.write((r.stdout ?? '').split('\n').filter(Boolean).map((l) => `        ${l}`).join('\n') + '\n');
  if (r.status !== 0) throw new Error(`${script} failed: ${(r.stderr ?? '').split('\n').find((l) => /Error/.test(l)) ?? r.status}`);
  return r.stdout;
};

async function removeLegacy(l) {
  const id = l.sys_id;
  for (const [t, f] of [['alm_entitlement_asset', 'licensed_by'], ['alm_entitlement_user', 'licensed_by'], ['samp_upgraded_entitlement', 'licensed_by'], ['samp_upgraded_entitlement', 'upgrade_from'], ['samp_m2m_related_entitlement', 'software_entitlement'], ['samp_m2m_related_entitlement', 'related_entitlement']]) {
    for (const r of await query(t, `${f}=${id}`, ['sys_id'], 100)) { try { await remove(t, r.sys_id); } catch { /* mirrored row already gone */ } }
  }
  await remove('alm_license', id);
}

const createdId = (out) => out.match(/published \(In use\): ([0-9a-f]{32})/)?.[1] ?? (() => { throw new Error('driver did not report a published id'); })();

async function build() {
  for (const spec of LICENSES) {
    if (ONLY && !spec.name.toLowerCase().includes(ONLY)) continue;
    const label = `${spec.name} x ${spec.rights} (${spec.metric}, ${spec.type ?? 'Perpetual'}${spec.sa ? ' + linked Software Assurance' : ''})`;
    let rows = await findAll(spec.name);
    const legacy = rows.filter((r) => !builtNow(r));
    let base = rows.find((r) => builtNow(r) && !isSA(r));
    let saRow = rows.find((r) => builtNow(r) && isSA(r));
    const saUnit = spec.sa ? Math.round(spec.cost * 0.25) : 0;
    const links = base && saRow ? await query('samp_m2m_related_entitlement', `software_entitlement=${saRow.sys_id}^related_entitlement=${base.sys_id}`, ['sys_id'], 1) : [];
    const allocated = base && spec.allocations ? await query('alm_entitlement_asset', `licensed_by=${base.sys_id}`, ['sys_id'], 10) : [];
    const todo = [...legacy.map((r) => `delete legacy ${r.product_type} (${r.comments.match(/build:\S+/)?.[0]})`), !base && 'create base', spec.sa && !saRow && `create SA ${saUnit}/right ${spec.sa.start}..${spec.sa.end}`, spec.sa && !links.length && 'link SA to base', spec.allocations && allocated.length < spec.allocations.length && `allocate ${spec.allocations.map((a) => `${a.qty} to ${a.ci}`).join(', ')}`].filter(Boolean);
    if (!todo.length) { counts.skipped++; console.log(`SKIP    ${label}: already built through the UI (${BUILD_VERSION})`); continue; }
    console.log(`${DRY_RUN ? 'WOULD' : 'DO'}     ${label}: ${todo.join('; ')}`);
    if (DRY_RUN) { counts.created++; continue; }
    try {
      for (const l of [...legacy.filter(isSA), ...legacy.filter((r) => !isSA(r))]) await removeLegacy(l);
      if (!base) {
        const id = createdId(ui('scripts/ui/sam-create-entitlement-ui.mjs', [spec.name, spec.metric, spec.rights, spec.cost, ...(spec.type ? ['--type', spec.type, '--start', spec.start, '--end', spec.end] : []), ...(spec.pack ? ['--pack', spec.pack] : [])]));
        await update('alm_license', id, { comments: TAG });
        base = { sys_id: id };
      }
      if (spec.sa && !saRow) {
        const id = createdId(ui('scripts/ui/sam-create-entitlement-ui.mjs', [spec.name, spec.metric, spec.rights, saUnit, '--type', 'Software Assurance', '--start', spec.sa.start, '--end', spec.sa.end, ...(spec.pack ? ['--pack', spec.pack] : [])]));
        await update('alm_license', id, { comments: `${TAG};role:software-assurance` });
        saRow = { sys_id: id };
      }
      if (spec.sa && !links.length) ui('scripts/ui/sam-link-related-entitlement-ui.mjs', [saRow.sys_id, base.sys_id, spec.rights, spec.name]);
      for (const a of (spec.allocations ?? []).slice(allocated.length)) {
        const [ci] = await query('cmdb_ci', `name=${a.ci}`, ['sys_id'], 1);
        if (!ci) throw new Error(`CI ${a.ci} not found`);
        ui('scripts/ui/sam-allocate-license-ui.mjs', [base.sys_id, ci.sys_id, a.qty]);
      }
      counts.created++;
    } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
  }
}

// Read-only. Per product: exactly one base built at this version, In use, intended type/rights/cost; with a linked SA: the SA exists, the link
// exists, the base shows Active maintenance; allocations present where specified.
async function verify() {
  let ok = true;
  for (const spec of LICENSES) {
    if (ONLY && !spec.name.toLowerCase().includes(ONLY)) continue;
    const rows = await findAll(spec.name);
    const bases = rows.filter((r) => !isSA(r)); const sas = rows.filter(isSA);
    const r = bases[0];
    const wantType = !spec.type ? 'full' : 'perpetual_software_assurance';
    let good = bases.length === 1 && builtNow(r) && r.install_status === '1' && Number(r.purchased_rights) === spec.rights && Number(r.unit_cost) === spec.cost && r.product_type === wantType && (!spec.type || r.maintenance === 'true');
    let extra = '';
    if (spec.sa) {
      const links = r && sas[0] ? await query('samp_m2m_related_entitlement', `software_entitlement=${sas[0].sys_id}^related_entitlement=${r.sys_id}`, ['rights'], 1) : [];
      const saGood = sas.length === 1 && builtNow(sas[0]) && sas[0].install_status === '1' && links.length === 1 && Number(links[0].rights) === spec.rights && r?.maintenance === 'true';
      extra = ` | SA ${sas.length ? `unit ${sas[0].unit_cost}` : 'missing'}, link ${links.length ? `covers ${links[0].rights}` : 'missing'} ${saGood ? 'OK' : 'MISMATCH'}`;
      good = good && saGood;
    } else if (sas.length) { good = false; extra = ' | unexpected SA'; }
    if (spec.allocations) {
      const al = r ? await query('alm_entitlement_asset', `licensed_by=${r.sys_id}`, ['quantity'], 10) : [];
      const sum = al.reduce((t, x) => t + Number(x.quantity), 0);
      extra += ` | allocations ${al.length} (${sum} rights)`;
      good = good && al.length === spec.allocations.length && sum === spec.allocations.reduce((t, x) => t + x.qty, 0);
    }
    console.log(`VERIFY  ${spec.name}: ${r ? `${r.product_type} rights ${r.purchased_rights} unit ${r.unit_cost} maint ${r.maintenance} avail ${r.allocations_available}` : 'missing'}${extra} ${good ? 'OK' : DRY_RUN ? '(dry run)' : 'MISMATCH'}`);
    if (!good && !DRY_RUN) ok = false;
  }
  return ok ? 'PASS' : 'FAIL';
}

await confirmInstance();
await build();
printSummary(await verify());
