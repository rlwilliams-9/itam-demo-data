// 67-sam-okta-app-entitlements: builds one "User Subscription" entitlement (alm_license, license type Subscription) for each application loaded from
// the Okta sandbox (Slack, Asana, DocuSign, Smartsheet), THROUGH THE REAL FLOW, so reconciliation has rights to compare the Okta-sourced SSO
// subscriptions against. The software models were created by the platform when the Okta applications were downloaded (profile "Okta - ITAM Demo").
//
// Steps (UI driver, nothing computed is written): scripts/ui/sam-create-entitlement-ui.mjs (Create entitlement form, Save in Build, Publish), then the
// record is tagged (the form has no comments field). No user allocations here: SSO subscriptions are written by the platform when an app is connected.
// Rights are chosen against the Okta assignments (Slack 8 users, Asana 4, DocuSign 2-3, Smartsheet 2) to give a small, readable compliance story.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>
//   PW_CDP=http://localhost:9222   node scripts/67-sam-okta-app-entitlements.mjs      default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> PW_CDP=... node scripts/67-sam-okta-app-entitlements.mjs
// Idempotent: a license is found by model + metric + source tag; existing ones are skipped. Dates are relative to the run (-30 / +335 days).

import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.29.3';
const TAG = sourceTag(BUILD_VERSION);
const day = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const METRIC = 'User Subscription';
const SPECS = [
  { model: 'salesforce.com Slack',   rights: 10, cost: 105, note: '8 Okta users: 2 spare rights' },
  { model: 'Asana, Inc. Asana',      rights: 5,  cost: 132, note: '4 Okta users: 1 spare right' },
  { model: 'DocuSign DocuSign',      rights: 2,  cost: 300, note: '2 planned Okta users (3 while Alfonso keeps his extra assignment: 1 short)' },
  { model: 'Smartsheet Smartsheet',  rights: 5,  cost: 108, note: '2 Okta users: 3 unused rights (reclamation story)' },
].map((s) => ({ ...s, type: 'Subscription', start: day(-30), end: day(335) }));

const ui = (script, args) => {
  const r = spawnSync('node', [script, ...args.map(String)], { encoding: 'utf8', env: process.env });
  process.stdout.write(r.stdout);
  if (r.status !== 0) throw new Error(`${script} failed: ${(r.stderr || '').split('\n').find((l) => l.trim()) ?? r.status}`);
  return r.stdout;
};
const createdId = (out) => out.match(/published \(In use\): ([0-9a-f]{32})/)?.[1] ?? (() => { throw new Error('driver did not report a published id'); })();

await confirmInstance();
const built = [];
for (const s of SPECS) {
  const [model] = await query('cmdb_software_product_model', `display_name=${s.model}`, ['sys_id'], 1);
  if (!model) { counts.failed++; console.log(`FAIL    software model "${s.model}" not found (is the Okta app downloaded?)`); continue; }
  const [lic] = await query('alm_license', `software_model=${model.sys_id}^license_metric.name=${METRIC}^commentsLIKE${TAG}`, ['sys_id'], 1);
  const plan = `${s.model} | ${METRIC} | ${s.type} | ${s.rights} rights x $${s.cost} | ${s.start}..${s.end} | ${s.note}`;
  if (lic) { counts.skipped++; console.log(`SKIP    ${plan} (exists ${lic.sys_id})`); built.push({ s, id: lic.sys_id }); continue; }
  console.log(`${DRY_RUN ? 'WOULD' : 'DO'}     create ${plan}`);
  if (DRY_RUN) { counts.created++; continue; }
  try {
    const id = createdId(ui('scripts/ui/sam-create-entitlement-ui.mjs', [s.model, METRIC, s.rights, s.cost, '--type', s.type, '--start', s.start, '--end', s.end]));
    await update('alm_license', id, { comments: TAG });
    counts.created++; built.push({ s, id });
  } catch (e) { counts.failed++; console.log(`FAIL    ${s.model}: ${e.message}`); }
}

// verify (read-only): each license is published with the expected rights and metric
let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN) {
  let ok = built.length === SPECS.length;
  for (const { s, id } of built) {
    const [l] = await query('alm_license', `sys_id=${id}`, ['install_status', 'rights', 'license_metric.name', 'product_type'], 1);
    const good = l && l['license_metric.name'] === METRIC && Number(l.rights) === s.rights;
    console.log(`license ${s.model}: state ${l?.install_status}, metric ${l?.['license_metric.name']}, type ${l?.product_type}, rights ${l?.rights} ${good ? 'OK' : 'MISMATCH'}`);
    ok = ok && good;
  }
  verify = ok ? 'PASS' : 'FAIL (see above)';
}
printSummary(verify);
