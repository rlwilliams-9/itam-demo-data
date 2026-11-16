// 64-sam-okta-subscription-profile: plan and verify for ONE Okta integration profile. CORRECTED 2026-10-29: the user wants the Okta SSO
// integration profile (samp_sso_integration_profile, profile_type okta), built by scripts/ui/sam-create-okta-sso-profile-ui.mjs (done, see
// SAM_SaaS_Data_Model.md); step 1 below is that profile, not samp_sw_subscription_profile/okta_subscription plus the Okta software model, a User Subscription entitlement and Okta-sourced subscription rows.
// The user wants a single Okta profile now; more Okta software products attach to it later (one profile, many software models).
//
// Real flow only. Steps and how each is done:
//   1 profile      form (workspace License operations > User subscription > Direct integration profiles > New, or classic new form):
//                  display_name is the only mandatory field; no credentials, left in draft. BRs build OAuth app / REST message / jobs: record them.
//   2 model        Okta samp_sw_product (7f0b034e...) is subscription_software=true, entitlement definition DMAP0207011, but NO software model exists.
//                  Route found 2026-10-29 (form observed, not saved): License operations > Licensing > Software models > New. Mandatory fields:
//                  manufacturer (core_company) and product (samp_sw_product); also discovery_map, subscription_condition. The entitlement
//                  form's model picker returns nothing for "Okta". UNRESOLVED: no core_company "Okta" exists (samp_sw_publisher "Okta" does),
//                  so the manufacturer must be created or matched first; confirm before writing.
//   3 entitlement  scripts/ui/sam-create-entitlement-ui.mjs "<Okta model display name>" "User Subscription" <rights> <cost> --type Subscription ...
//   4 subscriptions Okta-sourced rows via the platform class SAMSaasSubscriptionUtils from a background script (REST/plain insert marks rows
//                  'manual'); stated in that script's header. Needs step 1-2. UNRESOLVED: exact util call, observe from readable callers.
//   5 platform     reconciliation (scripts/ui/sam-run-reconciliation-ui.mjs) and PA jobs (scripts/60-sam-pa-jobs.server.js); never written here.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>
//   node scripts/64-sam-okta-subscription-profile.mjs        dry run: reads only, prints the plan and the current state
// Live mode is intentionally not implemented until steps 2 and 4 are observed (see UNRESOLVED). DRY_RUN stays on.

import { DRY_RUN, counts, query, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.29.2';
const TAG = sourceTag(BUILD_VERSION);
const PROFILE_NAME = 'Okta - ITAM Demo';
const OKTA_PRODUCT = '7f0b034edbe87f4015d2110b0b961916';

await confirmInstance();
if (!DRY_RUN) throw new Error('Live mode not implemented yet: steps 2 and 4 are UNRESOLVED (see header). Run with DRY_RUN unset.');

const profiles = await query('samp_sw_subscription_profile', 'profile_type=okta_subscription', ['sys_id', 'display_name', 'status'], 10);
const models = await query('cmdb_software_product_model', `product=${OKTA_PRODUCT}`, ['sys_id', 'display_name'], 10);
const subs = await query('samp_sw_subscription', 'subscription_integration.profile_type=okta_subscription', ['sys_id'], 1000);
const lics = models.length ? await query('alm_license', `software_model=${models[0].sys_id}^license_metric.name=User Subscription`, ['sys_id'], 5) : [];

console.log(`Version stamp ${BUILD_VERSION}, tag ${TAG}`);
const step = (n, text, exists) => { console.log(`${exists ? 'SKIP   ' : 'WOULD  '} ${n} ${text}`); exists ? counts.skipped++ : counts.created++; };
step(1, `create ONE profile "${PROFILE_NAME}" (okta_subscription, draft)`, profiles.length > 0);
step(2, 'create Okta software model (route UNRESOLVED)', models.length > 0);
step(3, 'create User Subscription entitlement for the Okta model via UI driver', lics.length > 0);
step(4, `create Okta-sourced subscription rows against the profile (now ${subs.length}; util call UNRESOLVED)`, false);
console.log('WOULD   5 run reconciliation + PA jobs (platform output)');
if (profiles.length > 1) { counts.failed++; console.log(`FAIL    ${profiles.length} Okta profiles exist; only one is wanted`); }

printSummary(`DRY RUN (nothing built); profiles=${profiles.length} models=${models.length} entitlements=${lics.length} subscriptions=${subs.length}`);
