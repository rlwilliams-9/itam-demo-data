// 136-sam-m365-consolidate-allocations: allocates the E5, Copilot and Agent 365 licences to the users of the mocked Microsoft 365 tenant
// who hold all three (the "cheaper on E7" users of reference/use-cases/SAM_microsoft_copilot_e7.md), on each licence's User Allocations
// form (scripts/ui/sam-allocate-user-license-ui.mjs), as a SAM manager assigns licences to named users.
// Why: without allocations, reconciliation's suite inference reads a user's Copilot + Agent 365 subscriptions as an inferred E7 suite;
// they then consume E7 rights and the Office 365 candidate job raises Overlapping (reclaim E5) instead of Consolidate to E7
// (recipe run 20261130194131-e16f69ea, RR0001137). Allocated subscriptions are not suite-inferred (probe P3/P6 users), so with these
// allocations the platform keeps them on E5 + Copilot + Agent 365 and proposes E7.
// Users: active subscriptions on the profile "ITAM Demo - Microsoft 365 (mock feed)" with SKU AGENT_365 (only that pattern holds Agent 365);
// licences: this repo's demo entitlements by role tag (role:m365-e5, role:m365-copilot, role:m365-agent365; scripts 131 / the recipe).
//   eval "$(<env loader>)"; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>; PW_CDP=http://localhost:9222
//   node scripts/136-sam-m365-consolidate-allocations.mjs                 default: plan only
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/136-sam-m365-consolidate-allocations.mjs
// Run by the Demo Builder recipe sam-m365-copilot-e7 (repo_script step, after the feed, before reconciliation).
// Idempotent: an allocation is skipped when the user already holds one on that licence. Verify: every such user holds all three.
import { execFile } from 'node:child_process';
import { DRY_RUN, counts, query as rawQuery, confirmInstance, printSummary } from './lib/servicenow.mjs';

// The driver runs asynchronously: a spawnSync blocked the event loop for about a minute per allocation, the Demo Builder's session
// bridge closed the idle keep-alive connection meanwhile, and the next read failed with ECONNRESET (run 20261130204642-421ef6e3).
const runDriver = (args) => new Promise((resolve) => {
  execFile(process.execPath, args, { encoding: 'utf8', env: process.env, timeout: 180000 }, (err, stdout, stderr) => resolve({ status: err ? (err.code ?? 1) : 0, stdout, stderr }));
});
// Reads retry once on a dropped connection.
async function query(...a) {
  try { return await rawQuery(...a); } catch (e) {
    if (!/fetch failed|ECONNRESET|socket/i.test(String(e?.message) + String(e?.cause?.code))) throw e;
    await new Promise((r) => setTimeout(r, 2000));
    return rawQuery(...a);
  }
}

const BUILD_VERSION = 'sam-m365-2026.12.01.1';
const PROFILE_NAME = 'ITAM Demo - Microsoft 365 (mock feed)';
const ROLES = ['e5', 'copilot', 'agent365'];

await confirmInstance();
console.log(`build ${BUILD_VERSION}`);
const [profile] = await query('samp_sw_subscription_profile', `display_name=${PROFILE_NAME}^profile_type=microsoft_office_365`, ['sys_id'], 1);
if (!profile) throw new Error(`no profile "${PROFILE_NAME}" (script 133)`);
const lic = {};
for (const r of ROLES) {
  const [l] = await query('alm_license', `commentsENDSWITHrole:m365-${r}`, ['sys_id', 'software_model'], 1);
  if (!l) throw new Error(`no demo licence with role:m365-${r} (script 131 or the recipe)`);
  lic[r] = l.sys_id;
}
const subs = await query('samp_sw_subscription', `subscription_profile=${profile.sys_id}^active=true^subscription_identifier=AGENT_365^userISNOTEMPTY^ORDERBYuser_principal_name`, ['user', 'user_principal_name'], 2000);
const users = [...new Map(subs.map((s) => [s.user, s])).values()];
console.log(`users holding E5 + Copilot + Agent 365 in the mocked tenant: ${users.length}`);

for (const u of users) {
  for (const r of ROLES) {
    const [has] = await query('alm_entitlement_user', `licensed_by=${lic[r]}^assigned_to=${u.user}`, ['sys_id'], 1);
    if (has) { counts.skipped++; console.log(`SKIP    ${u.user_principal_name} already on ${r}`); continue; }
    if (DRY_RUN) { counts.created++; console.log(`WOULD   allocate ${r} to ${u.user_principal_name}`); continue; }
    const res = await runDriver(['scripts/ui/sam-allocate-user-license-ui.mjs', lic[r], u.user, '1']);
    // The save can land minutes after the driver returns on a busy instance (run 20261201004154-bf57a0b5: Jessie Barkle's Copilot
    // allocation appeared 70 s after the step had already failed it), so read it back for up to 4 minutes before calling it failed.
    let now;
    for (let t = 0; t < 24 && !now; t++) {
      [now] = await query('alm_entitlement_user', `licensed_by=${lic[r]}^assigned_to=${u.user}`, ['sys_id'], 1);
      if (!now) await new Promise((ok) => setTimeout(ok, 10000));
    }
    if (now) { counts.created++; console.log(`ALLOC   ${r} -> ${u.user_principal_name}`); }
    else { counts.failed++; console.log(`FAIL    ${r} -> ${u.user_principal_name}: ${(res.stderr || res.stdout || '').split('\n').find((l) => l.trim()) ?? res.status}`); }
  }
}

let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN) {
  let missing = 0;
  for (const u of users) for (const r of ROLES) {
    const [has] = await query('alm_entitlement_user', `licensed_by=${lic[r]}^assigned_to=${u.user}`, ['sys_id'], 1);
    if (!has) { missing++; console.log(`missing ${r} for ${u.user_principal_name}`); }
  }
  verify = users.length && !missing ? `PASS (${users.length} users x 3 licences allocated)` : `FAIL (${users.length} users, ${missing} allocations missing)`;
}
printSummary(verify);
