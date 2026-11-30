// 134-sam-m365-mock-feed (server side): probe P4b of reference/use-cases/SAM_microsoft_copilot_e7.md. MOCK FEED: there is no Microsoft
// tenant (decision 2026-11-30), so this script stands in for Microsoft Graph and nothing else. It runs the platform's own Microsoft 365
// import and usage code (sn_sam_saas_int.SampO365Admin) with a stand-in REST client that returns Graph-shaped JSON (users with
// assignedPlans, per-user licenseDetails, subscribedSkus) and attaches report CSVs to the profile the way SampO365RestClient does. Every
// table row (samp_sw_subscription, samp_discovered_user, samp_purchased_subscription_details, samp_sw_usage, reclamation rules) is
// written by the platform's code, not here. The only direct write is the mocked connection state on the profile (custom_properties
// validate_connection = success, download_activity = 1), which a real tenant's Validate connection would set; it is marked mock_feed.
// Copilot activity uses the platform's manual-report path: a CSV attachment named like the Microsoft 365 admin centre export
// (CopilotActivityUserDetail<M>_<D>_<YYYY> <h>_<mm>_<ss> AM.csv), read by captureManualReportUsageActivity.
// Tenant shape: the settings below (users per licence pattern, idle Copilot users, purchased units); users come from sys_user in a
// fixed order. A run replaces the mocked tenant: users no longer in it lose their subscriptions (platform deactivate + delete).
// Profile: script 133 ("ITAM Demo - Microsoft 365 (mock feed)"); the profile is the source tag of every mocked row.
// Steps (same order as importSubscriptionForProfile and collectO365Usage): mark profile validated (mock) -> deactivate -> createSysChoice
// -> insertSubscriptions -> maybecreateReclamationRules -> deleteInactiveSubscription -> processPurchasedSubsDetails -> user resolution
// flow -> countAllSubscriptionsInstalls -> captureUserActivity -> captureManualReportUsageActivity -> updateLastActivity -> delete report
// attachments. Reconciliation and the candidate job are run afterwards from the UI (script 132 recon, sam-execute-job-ui.mjs).
// Run with the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITH M365MOCK. DRY_RUN = true logs the plan only.
// Idempotent: the platform upserts subscriptions by profile + external user id + SKU and usage by UPN + product; dates are offsets from
// the run, so a re-run refreshes activity relative to the new run date (that is what a weekly feed does).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-m365-2026.11.30.3';
var PROFILE_NAME = 'ITAM Demo - Microsoft 365 (mock feed)';
// Mocked tenant shape (settings; the builder sets them). Users per licence pattern, taken in order from active sys_user rows with an email
// (ordered by last name, first name, sys_id; UPN = email, so each resolves to its user). IDLE_COPILOT of the E5 + Copilot users last used
// Copilot 35-124 days ago (Low Usage); every other Copilot user used it in the last 14 days.
var E7_COPILOT = 10;        // E7 plus a standalone Copilot seat: paying twice (Overlapping)
var E7_ONLY = 20;           // E7 alone
var E5_COPILOT_AGENT = 25;  // E5 + Copilot + Agent 365: cheaper on E7 (Consolidate)
var E5_COPILOT = 395;       // E5 + the Copilot add-on
var E5_ONLY = 50;           // E5 alone
var IDLE_COPILOT = 110;     // of the E5 + Copilot users: Copilot idle for more than 30 days
// Purchased units per SKU as Microsoft reports them (subscribedSkus prepaidUnits.enabled); match the entitlements bought.
var PURCHASED_E5 = 800;
var PURCHASED_COPILOT = 400;
var PURCHASED_E7 = 50;
var PURCHASED_AGENT365 = 80;
// SKU part numbers as in samp_sw_subscription_product_definition.external_id; skuId GUIDs: real Microsoft ids where known, else mock-stable.
var SKUS = {
  SPE_E5: { skuId: '06ebc4ee-1bb5-47dd-8120-11324bc54e06', plan: '6db1f1db-2b46-403f-be40-e39395f08dbb', purchased: PURCHASED_E5 },
  Microsoft_365_Copilot: { skuId: '639dec6b-bb19-468b-871c-c5c441c4b0cb', plan: 'a62f8878-de10-42f3-b68f-6149a25ceb97', purchased: PURCHASED_COPILOT },
  MICROSOFT_365_E7: { skuId: '7e700000-0000-4000-8000-0000000000e7', plan: '7e700000-0000-4000-8000-0000000001e7', purchased: PURCHASED_E7 },
  AGENT_365: { skuId: 'a3650000-0000-4000-8000-000000000365', plan: 'a3650000-0000-4000-8000-000000001365', purchased: PURCHASED_AGENT365 },
};
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('M365MOCK ' + m); }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d; }
function isoDate(n) { return daysAgo(n).getDate().getValue(); } // yyyy-MM-dd
function isoDT(n) { return daysAgo(n).getValue().replace(' ', 'T') + 'Z'; }
// Graph user id: the sys_user sys_id shaped as a GUID, so a re-run with other sizes keeps each user's subscriptions
function guid(h) { return h.substr(0, 8) + '-' + h.substr(8, 4) + '-' + h.substr(12, 4) + '-' + h.substr(16, 4) + '-' + h.substr(20, 12); }
function buildUsers() {
  var patterns = [
    [E7_COPILOT, ['MICROSOFT_365_E7', 'Microsoft_365_Copilot'], 'e7_copilot'],
    [E7_ONLY, ['MICROSOFT_365_E7'], 'e7_only'],
    [E5_COPILOT_AGENT, ['SPE_E5', 'Microsoft_365_Copilot', 'AGENT_365'], 'e5_copilot_agent'],
    [E5_COPILOT, ['SPE_E5', 'Microsoft_365_Copilot'], 'e5_copilot'],
    [E5_ONLY, ['SPE_E5'], 'e5_only'],
  ];
  var need = 0; patterns.forEach(function (p) { need += p[0]; });
  var u = new GlideRecord('sys_user');
  u.addActiveQuery(); u.addQuery('email', 'CONTAINS', '@'); u.addQuery('user_name', 'NOT IN', 'admin,system,guest,maint'); u.addNotNullQuery('last_name'); u.addNotNullQuery('first_name');
  u.orderBy('last_name'); u.orderBy('first_name'); u.orderBy('sys_id'); u.setLimit(need * 2 + 50); u.query();
  var out = [], i = 0, pi = 0, left = patterns[0][0], idleLeft = IDLE_COPILOT;
  while (u.next()) {
    // people only: the email names the person (skips shared mailboxes such as help.desk@ whose names do not match)
    if (String(u.email).toLowerCase().indexOf(String(u.last_name).toLowerCase()) === -1) continue;
    while (left === 0 && pi < patterns.length - 1) { pi++; left = patterns[pi][0]; }
    if (left === 0) break;
    var p = patterns[pi], copilot = null;
    if (p[1].indexOf('Microsoft_365_Copilot') > -1) copilot = 1 + (i % 14);
    if (p[2] === 'e5_copilot' && idleLeft > 0 && (i % 3 === 0 || idleLeft >= left)) { copilot = 35 + ((i * 7) % 90); idleLeft--; }
    out.push({ id: guid(u.getUniqueValue()), upn: String(u.email).toLowerCase(), skus: p[1], pattern: p[2], copilot: copilot, m365: 1 + (i % 5), assigned: 60 + ((i * 13) % 300) });
    left--; i++;
  }
  if (out.length < need) log('FAIL only ' + out.length + ' users with an email; the tenant shape needs ' + need);
  return out;
}
var USERS = [];
(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var profile = new GlideRecord('samp_sw_subscription_profile');
  profile.addQuery('display_name', PROFILE_NAME); profile.addQuery('profile_type', 'microsoft_office_365'); profile.setLimit(1); profile.query();
  if (!profile.next()) { counts.failed++; log('FAIL no profile "' + PROFILE_NAME + '" (run script 133)'); return summary(); }
  if (profile.getValue('reclaim_subscription') === '1' || profile.getValue('reclaim_subscription') === 'true') { counts.failed++; log('FAIL reclaim is on; refusing'); return summary(); }
  USERS = buildUsers();
  var need = E7_COPILOT + E7_ONLY + E5_COPILOT_AGENT + E5_COPILOT + E5_ONLY;
  if (USERS.length < need) { counts.failed++; return summary(); }
  var byPattern = {}, idle = 0;
  USERS.forEach(function (u) { byPattern[u.pattern] = (byPattern[u.pattern] || 0) + 1; if (u.copilot !== null && u.copilot > 30) idle++; });
  log('profile ' + profile.getUniqueValue() + ' users ' + USERS.length + ' ' + JSON.stringify(byPattern) + ', Copilot idle over 30 days ' + idle);
  if (DRY_RUN) {
    log('WOULD feed first ' + USERS[0].upn + ' (' + USERS[0].pattern + '), last ' + USERS[USERS.length - 1].upn + ' (' + USERS[USERS.length - 1].pattern + ')');
    for (var sk in SKUS) log('WOULD report ' + sk + ': purchased ' + SKUS[sk].purchased + ', assigned ' + USERS.filter(function (x) { return x.skus.indexOf(sk) > -1; }).length);
    counts.created = USERS.length; return summary();
  }

  // 1. mocked connection state (what Validate connection would record with a real tenant)
  var cp = profile.custom_properties;
  cp.validate_connection = 'success'; cp.mock_feed = BUILD_VERSION;
  profile.setValue('download_activity', true);
  profile.update(); counts.updated++;
  profile.get(profile.getUniqueValue());

  // 2. stand-in for SampO365RestClient: same method names, Graph-shaped answers
  var attach = function (name, lines) {
    return new GlideSysAttachment().write(profile, name, 'text/csv', lines.join('\n'));
  };
  var stub = {
    nextLinkUsersPrincipalName: null,
    getUsersPrincipalNameByPages: function () {
      return USERS.map(function (u) {
        return { id: u.id, userPrincipalName: u.upn, accountEnabled: true,
          assignedPlans: u.skus.map(function (s) { return { assignedDateTime: isoDT(u.assigned), capabilityStatus: 'Enabled', service: 'mock', servicePlanId: SKUS[s].plan }; }) };
      });
    },
    getUsersLicenses: function (upns) {
      return upns.map(function (upn) {
        var u = USERS.filter(function (x) { return x.upn === upn; })[0];
        return u ? u.skus.map(function (s) { return { skuId: SKUS[s].skuId, skuPartNumber: s, servicePlans: [{ servicePlanId: SKUS[s].plan, servicePlanName: s, provisioningStatus: 'Success', appliesTo: 'User' }] }; }) : null;
      });
    },
    getPurchasedSubsDetails: function () {
      var out = [];
      for (var s in SKUS) {
        var used = USERS.filter(function (u) { return u.skus.indexOf(s) > -1; }).length;
        out.push({ skuPartNumber: s, consumedUnits: used, prepaidUnits: { enabled: SKUS[s].purchased, suspended: 0, warning: 0 } });
      }
      return out;
    },
    getUserActivity: function () {
      var rows = ['Report Refresh Date,User Principal Name,Display Name,Is Deleted,Deleted Date,Has Exchange License,Has OneDrive License,Has SharePoint License,Has Skype For Business License,Has Yammer License,Has Teams License,Exchange Last Activity Date,OneDrive Last Activity Date,SharePoint Last Activity Date,Skype For Business Last Activity Date,Yammer Last Activity Date,Teams Last Activity Date,Exchange License Assign Date,OneDrive License Assign Date,SharePoint License Assign Date,Skype For Business License Assign Date,Yammer License Assign Date,Teams License Assign Date,Assigned Products'];
      USERS.forEach(function (u) {
        var d = isoDate(u.m365), a = isoDate(u.assigned);
        rows.push([isoDate(1), u.upn, u.upn.split('@')[0], 'False', '', 'True', 'True', 'True', 'False', 'False', 'True', d, d, d, '', '', d, a, a, a, '', '', a, 'MICROSOFT 365 E5'].join(','));
      });
      return attach('user_activity.csv', rows);
    },
    getM365AppsUsageReport: function () { return null; },
    captureOneDriveAndMailBoxStorageReport: function () { return null; },
    getActivations: function () { return null; },
  };

  var admin = new sn_sam_saas_int.SampO365Admin();
  admin.restClient = stub;
  admin.exclusionIndentifiers = admin.saasCommonUtil.getCachedExclusionRulesByType('subscription_identifier', profile.profile_type, profile.sys_domain);
  admin.exclusionUsers = admin.saasCommonUtil.getCachedExclusionRulesByType('user_principal_name', profile.profile_type, profile.sys_domain);

  // 3. import (body of SampO365Admin.importSubscriptionForProfile with the stand-in client)
  try {
    admin.samSaasIntegrationUtils.deactivateSubscription(profile.sys_id);
    admin.samSaasIntegrationUtils.createSysChoice(profile.sys_id, String(profile.display_name).slice(0, 100));
    admin.insertSubscriptions(profile);
    admin.maybecreateReclamationRules();
    admin.deleteInactiveSubscription(profile.sys_id);
    admin.processPurchasedSubsDetails(profile);
    admin.saasCommonUtil.initiateUserResRuleFlow(profile);
    new sn_sam_saas_int.SampSubscriptionUtil().countAllSubscriptionsInstalls();
    log('import done');
  } catch (e) { counts.failed++; log('FAIL import: ' + e); admin.samSaasIntegrationUtils.markSubscriptionActive(profile.sys_id); return summary(); }

  // 4. Copilot activity: the admin-centre export attached to the profile (manual report path)
  var now = new GlideDateTime(); var dd = now.getDate().getByFormat('M_d_yyyy');
  var copilotName = 'CopilotActivityUserDetail' + dd.split('_')[0] + '_' + dd.split('_')[1] + '_' + dd.split('_')[2] + ' 9_00_00 AM.csv';
  var crow = ['Report Refresh Date,User Principal Name,Display Name,Last Activity Date,Microsoft Teams Copilot Last Activity Date,Word Copilot Last Activity Date,Excel Copilot Last Activity Date,PowerPoint Copilot Last Activity Date,Outlook Copilot Last Activity Date,Copilot Chat Last Activity Date'];
  USERS.forEach(function (u) {
    var d = u.copilot === null ? '' : isoDate(u.copilot);
    crow.push([isoDate(1), u.upn, u.upn.split('@')[0], d, d, d, '', '', '', d].join(','));
  });
  attach(copilotName, crow);
  log('attached ' + copilotName);

  // 5. usage (body of SampO365Admin.collectO365Usage with the stand-in client; Power BI and activations not mocked)
  try {
    profile.get(profile.getUniqueValue());
    admin.captureUserActivity(profile);
    admin.captureManualReportUsageActivity(profile);
    admin.updateLastActivity(profile);
    admin.deleteAttachmentsForProfile(profile);
    log('usage done');
  } catch (e2) { counts.failed++; log('FAIL usage: ' + e2); }

  // 6. verify (read-only)
  var subs = new GlideAggregate('samp_sw_subscription');
  subs.addQuery('subscription_profile', profile.sys_id); subs.addQuery('active', true);
  subs.addAggregate('COUNT'); subs.groupBy('subscription_identifier'); subs.query();
  var total = 0;
  while (subs.next()) { var c = parseInt(subs.getAggregate('COUNT'), 10); total += c; log('subscriptions ' + subs.getValue('subscription_identifier') + ': ' + c); }
  var noModel = new GlideRecord('samp_sw_subscription'); noModel.addQuery('subscription_profile', profile.sys_id); noModel.addNullQuery('software_model'); noModel.query();
  var noUser = new GlideRecord('samp_sw_subscription'); noUser.addQuery('subscription_profile', profile.sys_id); noUser.addNullQuery('user'); noUser.query();
  var expected = USERS.reduce(function (a, u) { return a + u.skus.length; }, 0);
  log('subscriptions total ' + total + ' (expected ' + expected + '), without software model ' + noModel.getRowCount() + ', without user ' + noUser.getRowCount());
  var cop = new GlideAggregate('samp_sw_subscription'); cop.addQuery('subscription_profile', profile.sys_id); cop.addQuery('subscription_identifier', 'Microsoft_365_Copilot');
  cop.addQuery('last_activity', '<', gs.daysAgoStart(30)); cop.addAggregate('COUNT'); cop.query();
  log('copilot subscriptions idle over 30 days: ' + (cop.next() ? cop.getAggregate('COUNT') : 0));
  log('verify: ' + (total === expected && noModel.getRowCount() === 0 && noUser.getRowCount() === 0 ? 'PASS' : 'FAIL'));
  var pd = new GlideRecord('samp_purchased_subscription_details'); pd.addQuery('subscription_profile', profile.sys_id); pd.query();
  while (pd.next()) log('purchased ' + pd.getValue('subscription_identifier') + ': ' + pd.getValue('purchased_rights') + ' / assigned ' + pd.getValue('assigned_rights'));
  counts.created = total;
  summary();
})();

function summary() {
  log('Summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
}
