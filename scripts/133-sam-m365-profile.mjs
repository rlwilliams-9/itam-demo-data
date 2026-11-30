// 133-sam-m365-profile: probe P4a of reference/use-cases/SAM_microsoft_copilot_e7.md (MOCK FEED, no Microsoft tenant; decision 2026-11-30).
// Creates the Microsoft 365 integration profile on the workspace form, as a SAM admin does (scripts/ui/sam-create-m365-profile-ui.mjs);
// the form's business rules create the OAuth app and REST message. PLACEHOLDER connection values only (no tenant exists, nothing real is
// typed): client id all zeros, tenant itam-demo-mock.onmicrosoft.com, secret "mock-feed-not-a-credential". Reclaim subscriptions stays off.
// The profile is the source tag of the mocked feed: every subscription and purchased-details row script 134 makes points at it.
// Validate connection cannot succeed without a tenant; script 134 records the mocked "validated" state, not this script.
//   eval "$(<env loader>)"; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>; PW_CDP=http://localhost:9222
//   node scripts/133-sam-m365-profile.mjs                       default: plan only
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/133-sam-m365-profile.mjs
// Idempotent: natural key = display name. Verify: one profile, type microsoft_office_365, REST message and OAuth app set by the platform.
import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-m365-2026.11.30.2';
export const PROFILE_NAME = 'ITAM Demo - Microsoft 365 (mock feed)';
const PLACEHOLDERS = ['00000000-0000-0000-0000-000000000000', 'itam-demo-mock.onmicrosoft.com', 'mock-feed-not-a-credential'];

await confirmInstance();
console.log(`build ${BUILD_VERSION}`);
let [p] = await query('samp_sw_subscription_profile', `display_name=${PROFILE_NAME}`, ['sys_id'], 1);
if (p) { counts.skipped++; console.log(`SKIP    profile exists ${p.sys_id}`); }
else if (DRY_RUN) { counts.created++; console.log(`WOULD   create Microsoft 365 profile "${PROFILE_NAME}" on the form (placeholder connection values, reclaim off)`); }
else {
  const r = spawnSync('node', ['scripts/ui/sam-create-m365-profile-ui.mjs', PROFILE_NAME, ...PLACEHOLDERS], { encoding: 'utf8', env: process.env, timeout: 180000 });
  process.stdout.write(r.stdout || '');
  [p] = await query('samp_sw_subscription_profile', `display_name=${PROFILE_NAME}`, ['sys_id'], 1);
  if (p) { counts.created++; console.log(`CREATED profile ${p.sys_id}`); }
  else { counts.failed++; console.log(`FAIL    ${(r.stderr || '').split('\n').find((l) => l.trim())}`); }
}

let verify = 'DRY RUN (nothing built)';
if (!DRY_RUN) {
  const [x] = await query('samp_sw_subscription_profile', `display_name=${PROFILE_NAME}`, ['sys_id', 'profile_type', 'status', 'rest_message.name', 'oauth_app', 'download_subscription', 'download_activity', 'reclaim_subscription', 'custom_properties'], 1);
  if (x) console.log(`profile: type ${x.profile_type} | status ${x.status} | REST message ${x['rest_message.name'] || '(none)'} | oauth app ${x.oauth_app ? 'set' : '(none)'} | download subs ${x.download_subscription} activity ${x.download_activity} | reclaim ${x.reclaim_subscription} | custom ${x.custom_properties}`);
  verify = x && x.profile_type === 'microsoft_office_365' && x['rest_message.name'] && x.reclaim_subscription !== 'true' ? 'PASS' : 'FAIL (see above)';
}
printSummary(verify);
