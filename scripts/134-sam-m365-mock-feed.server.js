// 134-sam-m365-mock-feed (server side): probe P4b of reference/use-cases/SAM_microsoft_copilot_e7.md. MOCK FEED: there is no Microsoft
// tenant (decision 2026-11-30), so this script stands in for Microsoft Graph and nothing else. It runs the platform's own Microsoft 365
// import and usage code (sn_sam_saas_int.SampO365Admin) with a stand-in REST client that returns Graph-shaped JSON (users with
// assignedPlans, per-user licenseDetails, subscribedSkus) and attaches report CSVs to the profile the way SampO365RestClient does. Every
// table row (samp_sw_subscription, samp_discovered_user, samp_purchased_subscription_details, samp_sw_usage, reclamation rules) is
// written by the platform's code, not here. The only direct write is the mocked connection state on the profile (custom_properties
// validate_connection = success, download_activity = 1), which a real tenant's Validate connection would set; it is marked mock_feed.
// Copilot activity uses the platform's manual-report path: a CSV attachment named like the Microsoft 365 admin centre export
// (CopilotActivityUserDetail<M>_<D>_<YYYY> <h>_<mm>_<ss> AM.csv), read by captureManualReportUsageActivity.
// Profile: script 133 ("ITAM Demo - Microsoft 365 (mock feed)"); the profile is the source tag of every mocked row.
// Steps (same order as importSubscriptionForProfile and collectO365Usage): mark profile validated (mock) -> deactivate -> createSysChoice
// -> insertSubscriptions -> maybecreateReclamationRules -> deleteInactiveSubscription -> processPurchasedSubsDetails -> user resolution
// flow -> countAllSubscriptionsInstalls -> captureUserActivity -> captureManualReportUsageActivity -> updateLastActivity -> delete report
// attachments. Reconciliation and the candidate job are run afterwards from the UI (script 132 recon, sam-execute-job-ui.mjs).
// Run with the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITH M365MOCK. DRY_RUN = true logs the plan only.
// Idempotent: the platform upserts subscriptions by profile + external user id + SKU and usage by UPN + product; dates are offsets from
// the run, so a re-run refreshes activity relative to the new run date (that is what a weekly feed does).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-m365-2026.11.30.2';
var PROFILE_NAME = 'ITAM Demo - Microsoft 365 (mock feed)';
// SKU part numbers as in samp_sw_subscription_product_definition.external_id; skuId GUIDs: real Microsoft ids where known, else mock-stable.
var SKUS = {
  SPE_E5: { skuId: '06ebc4ee-1bb5-47dd-8120-11324bc54e06', plan: '6db1f1db-2b46-403f-be40-e39395f08dbb', purchased: 600 },
  Microsoft_365_Copilot: { skuId: '639dec6b-bb19-468b-871c-c5c441c4b0cb', plan: 'a62f8878-de10-42f3-b68f-6149a25ceb97', purchased: 400 },
  MICROSOFT_365_E7: { skuId: '7e700000-0000-4000-8000-0000000000e7', plan: '7e700000-0000-4000-8000-0000000001e7', purchased: 50 },
  AGENT_365: { skuId: 'a3650000-0000-4000-8000-000000000365', plan: 'a3650000-0000-4000-8000-000000001365', purchased: 80 },
};
// users: email (= UPN, resolves to sys_user), SKUs, days since Copilot use (null = never), days since Exchange/Teams use, days since assigned
var USERS = [
  { upn: 'abel.tuter@example.com', skus: ['MICROSOFT_365_E7', 'Microsoft_365_Copilot'], copilot: 3, m365: 1, assigned: 200 },
  { upn: 'adela.cervantsz@example.com', skus: ['MICROSOFT_365_E7', 'Microsoft_365_Copilot'], copilot: 6, m365: 1, assigned: 200 },
  { upn: 'aileen.mottern@example.com', skus: ['MICROSOFT_365_E7', 'Microsoft_365_Copilot'], copilot: 2, m365: 2, assigned: 180 },
  { upn: 'alejandra.prenatt@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot', 'AGENT_365'], copilot: 1, m365: 1, assigned: 150 },
  { upn: 'alene.rabeck@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot', 'AGENT_365'], copilot: 4, m365: 1, assigned: 150 },
  { upn: 'alfonso.griglen@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot', 'AGENT_365'], copilot: 9, m365: 3, assigned: 140 },
  { upn: 'alissa.mountjoy@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot'], copilot: 2, m365: 1, assigned: 120 },
  { upn: 'allan.schwantd@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot'], copilot: 5, m365: 2, assigned: 120 },
  { upn: 'allie.pumphrey@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot'], copilot: 64, m365: 1, assigned: 110 },
  { upn: 'alva.pennigton@example.com', skus: ['SPE_E5', 'Microsoft_365_Copilot'], copilot: null, m365: 2, assigned: 95 },
];
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('M365MOCK ' + m); }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d; }
function isoDate(n) { return daysAgo(n).getDate().getValue(); } // yyyy-MM-dd
function isoDT(n) { return daysAgo(n).getValue().replace(' ', 'T') + 'Z'; }
function userId(i) { var h = ('00000000' + (i + 1)).slice(-8); return h + '-0000-4000-8000-00000000' + ('0000' + (i + 1)).slice(-4); }

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  var profile = new GlideRecord('samp_sw_subscription_profile');
  profile.addQuery('display_name', PROFILE_NAME); profile.addQuery('profile_type', 'microsoft_office_365'); profile.setLimit(1); profile.query();
  if (!profile.next()) { counts.failed++; log('FAIL no profile "' + PROFILE_NAME + '" (run script 133)'); return summary(); }
  if (profile.getValue('reclaim_subscription') === '1' || profile.getValue('reclaim_subscription') === 'true') { counts.failed++; log('FAIL reclaim is on; refusing'); return summary(); }
  log('profile ' + profile.getUniqueValue() + ' users ' + USERS.length);
  if (DRY_RUN) {
    USERS.forEach(function (u) { log('WOULD feed ' + u.upn + ': ' + u.skus.join(' + ') + ', Copilot last use ' + (u.copilot === null ? 'never' : u.copilot + ' days ago')); });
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
      return USERS.map(function (u, i) {
        return { id: userId(i), userPrincipalName: u.upn, accountEnabled: true,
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
  log('subscriptions total ' + total + ' (expected ' + USERS.reduce(function (a, u) { return a + u.skus.length; }, 0) + '), without software model ' + noModel.getRowCount() + ', without user ' + noUser.getRowCount());
  var cop = new GlideRecord('samp_sw_subscription'); cop.addQuery('subscription_profile', profile.sys_id); cop.addQuery('subscription_identifier', 'Microsoft_365_Copilot'); cop.query();
  while (cop.next()) log('copilot ' + cop.getValue('user_principal_name') + ' last_activity ' + cop.getValue('last_activity'));
  var pd = new GlideRecord('samp_purchased_subscription_details'); pd.addQuery('subscription_profile', profile.sys_id); pd.query();
  while (pd.next()) log('purchased ' + pd.getValue('subscription_identifier') + ': ' + pd.getValue('purchased_rights') + ' / assigned ' + pd.getValue('assigned_rights'));
  var rr = new GlideRecord('samp_m2m_rule_product'); rr.addQuery('product', 'IN', '01431cdec3c03150cf91a8777a0131c4,fd3b1788db00ef4024cd68461b961913'); rr.query();
  log('reclamation rule links for Copilot / Microsoft 365: ' + rr.getRowCount());
  counts.created = total;
  summary();
})();

function summary() {
  log('Summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
}
