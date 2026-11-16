// 68-sam-okta-subscription-activity: sets samp_sso_subscription.last_activity on the Okta-sourced subscription rows.
//
// DEVIATION FROM "REAL FLOW ONLY" (user's explicit decision, 2026-10-29): the platform fills last_activity from Okta System Log events
// (user.authentication.sso, see SAMSSOIntegration.updateLastLoginTimes). The Okta sandbox users never sign in, and driving real sign-ins is not
// worth the effort for demo data, so the user chose to write the dates by script. Only last_activity is written (it is a feed-supplied input,
// a plain date field). Everything derived is left to the platform: inactive_days (calculated from last_activity), stale_license, reconciliation
// results, reclamation candidates. If a real Okta pull later finds events for a user, the platform will overwrite that user's date.
//
// Dates are offsets in days from the run, set once and never moved by a re-run (only empty last_activity is filled). A missing entry
// means "never signed in": last_activity stays empty (that row then reads as unused).
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>
//   node scripts/68-sam-okta-subscription-activity.mjs  default: prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/68-sam-okta-subscription-activity.mjs
import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.29.4';
const day = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
// app display name -> user principal name -> days since last sign-in (absent = never)
const AGO = {
  Slack: { 'abel.tuter': 1, 'allie.pumphrey': 3, 'alejandra.prenatt': 6, 'alissa.mountjoy': 12, 'adela.cervantsz': 25, 'aileen.mottern': 48 },
  Asana: { 'abel.tuter': 2, 'allie.pumphrey': 9, 'alejandra.prenatt': 41 },
  DocuSign: { 'allan.schwantd': 5, 'adela.cervantsz': 70 },
  Smartsheet: { 'alissa.mountjoy': 7, 'alfonso.griglen': 75 },
};

await confirmInstance();
const rows = await query('samp_sso_subscription', 'sourced_from_integration=yes^sso_application.sso_profile.profile_type=okta', ['sys_id', 'user_principal_name', 'sso_application.display_name', 'last_activity'], 200);
console.log(`Version ${BUILD_VERSION}; ${rows.length} Okta-sourced subscription rows`);
const touched = [];
for (const r of rows) {
  const app = r['sso_application.display_name']; const who = r.user_principal_name.split('@')[0];
  const ago = AGO[app]?.[who];
  const label = `${app.padEnd(10)} ${who.padEnd(18)}`;
  if (r.last_activity) { counts.skipped++; console.log(`SKIP    ${label} already ${r.last_activity}`); continue; }
  if (ago === undefined) { counts.skipped++; console.log(`SKIP    ${label} never signed in (left empty)`); continue; }
  console.log(`${DRY_RUN ? 'WOULD' : 'DO'}     ${label} last_activity ${day(ago)} (${ago} days ago)`);
  if (DRY_RUN) { counts.created++; continue; }
  try { await update('samp_sso_subscription', r.sys_id, { last_activity: day(ago) }); counts.updated++; touched.push({ r, ago }); }
  catch (e) { counts.failed++; console.log(`FAIL    ${label} ${e.message}`); }
}

// verify (read-only): the date stuck and the platform computed inactive_days from it
let verify = 'DRY RUN (nothing written)';
if (!DRY_RUN) {
  let ok = true;
  for (const { r, ago } of touched) {
    const [v] = await query('samp_sso_subscription', `sys_id=${r.sys_id}`, ['last_activity', 'inactive_days'], 1);
    const good = v.last_activity === day(ago) && Number(v.inactive_days) === ago;
    if (!good) { ok = false; console.log(`MISMATCH ${r.user_principal_name} ${r['sso_application.display_name']}: last_activity ${v.last_activity}, inactive_days ${v.inactive_days}, expected ${day(ago)} / ${ago}`); }
  }
  verify = ok ? `PASS (${touched.length} rows, inactive_days computed by the platform)` : 'FAIL (see above)';
}
printSummary(verify);
