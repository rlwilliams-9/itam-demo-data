// 84-sam-oracle-reclamation-inputs (server side): PROBE A9. Writes only the INPUTS a reclamation candidate on an Oracle Database install needs;
// the candidate, its savings and its install m2m row are produced by the platform (job "SAM - Identifying New Reclamation Candidates").
//   1. Rule "ITD - Reclaim Oracle Database installs unused for 90 days" (Installed Software, last_used_date, 90 days, notify, 14 days, group Software)
//      plus the product mapping samp_m2m_rule_product -> samp_sw_product "Database" (what the Reclamation Rules form's Software Products list does).
//   2. The Enterprise install "Database Server Enterprise" on host ITD-ORA-LNX01: owner (`assigned_to`) and a stale `last_used` (STALE_DAYS ago,
//      relative to the run). Server side because cmdb_sam_sw_install denies all writes by ACL; discovery and metering feeds run as system, same as
//      script 30. Not written: candidate, state, savings, license_metric_result.
//   3. One samp_sw_usage row for host + product through global.SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI (same call as script 38).
// Why an owner: the usage class and the candidate validation need a user (notify_user without user -> Attention Required). OWNER_NAME stands in for the DBA.
// Idempotent: rule by name, mapping by rule + product, usage by the class's primary key; the install is only written when a value differs.
// Output: syslog, messageSTARTSWITHSAMORAPP84. Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.
// Build tag: sam-oracle-probe-2026.11.06.4 (probe A9)

var DRY_RUN = true;
var BUILD = 'sam-oracle-probe-2026.11.06.4';
var RULE_NAME = 'ITD - Reclaim Oracle Database installs unused for 90 days';
var GROUP_NAME = 'Software';
var OWNER_NAME = 'David Loo';
var HOST_NAME = 'ITD-ORA-LNX01';
var INSTALL_NAME = 'Database Server Enterprise';
var STALE_DAYS = 150;
function log(m) { gs.info('SAMORAPP84 ' + m); }

function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d; }

(function run() {
  var c = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var grp = new GlideRecord('sys_user_group'); grp.addQuery('name', GROUP_NAME); grp.setLimit(1); grp.query();
  var owner = new GlideRecord('sys_user'); owner.addQuery('name', OWNER_NAME); owner.setLimit(1); owner.query();
  var host = new GlideRecord('cmdb_ci'); host.addQuery('name', HOST_NAME); host.setLimit(1); host.query();
  if (!grp.next() || !owner.next() || !host.next()) { log('FAIL group/owner/host missing'); return; }
  var inst = new GlideRecord('cmdb_sam_sw_install');
  inst.addQuery('installed_on', host.getUniqueValue()); inst.addQuery('display_name', INSTALL_NAME); inst.setLimit(1); inst.query();
  if (!inst.next()) { log('FAIL install ' + INSTALL_NAME + ' on ' + HOST_NAME + ' not found'); return; }
  var prodId = inst.getValue('norm_product');
  var prod = new GlideRecord('samp_sw_product'); prod.get(prodId);
  // usage.norm_publisher references samp_sw_publisher (the product's publisher), NOT the install's core_company value; the BR
  // "Check product and publisher match" rejects the core_company id (first live run failed with status failure for that reason).
  var pubId = prod.getValue('publisher');
  log('start DRY_RUN=' + DRY_RUN + ' build=' + BUILD + ' install=' + inst.getUniqueValue() + ' product=' + prod.getValue('prod_name') + ' owner=' + owner.getValue('name'));

  // 1. rule + product
  var rule = new GlideRecord('samp_sw_reclamation_rule'); rule.addQuery('name', RULE_NAME); rule.setLimit(1); rule.query();
  var ruleId = null;
  if (rule.next()) { ruleId = rule.getUniqueValue(); c.skipped++; log('SKIP rule exists'); }
  else {
    log((DRY_RUN ? 'would create' : 'create') + ' rule ' + RULE_NAME);
    if (DRY_RUN) c.created++;
    else {
      rule.initialize(); rule.setValue('name', RULE_NAME); rule.setValue('applies_to', 'Installed Software'); rule.setValue('reclamation_type', 'last_used_date');
      rule.setValue('last_activity_threshold', '90'); rule.setValue('create_reclamation_candidate', true); rule.setValue('notify_user', true);
      rule.setValue('days_before_reclamation', 14); rule.setValue('assignment_group', grp.getUniqueValue());
      ruleId = rule.insert(); if (ruleId) c.created++; else { c.failed++; log('FAIL rule insert'); }
    }
  }
  var link = new GlideRecord('samp_m2m_rule_product');
  if (ruleId) { link.addQuery('reclamation_rule', ruleId); link.addQuery('software_product', prodId); link.setLimit(1); link.query(); }
  if (ruleId && link.next()) { c.skipped++; log('SKIP product mapping exists'); }
  else {
    log((DRY_RUN ? 'would link' : 'link') + ' rule + product ' + prod.getValue('prod_name'));
    if (DRY_RUN) c.created++;
    else { link.initialize(); link.setValue('reclamation_rule', ruleId); link.setValue('software_product', prodId); if (link.insert()) c.created++; else { c.failed++; log('FAIL link insert'); } }
  }

  // 2. install owner + stale last_used (date field; relative to the run)
  var want = daysAgo(STALE_DAYS).getLocalDate().toString();
  var haveOwner = inst.getValue('assigned_to') === owner.getUniqueValue();
  var haveDate = inst.getValue('last_used') && inst.getValue('last_used').substring(0, 10) <= want;
  if (haveOwner && haveDate) { c.skipped++; log('SKIP install already has owner and last_used ' + inst.getValue('last_used')); }
  else {
    log((DRY_RUN ? 'would set' : 'set') + ' install assigned_to=' + owner.getValue('name') + ' last_used=' + want + ' (was ' + inst.getValue('assigned_to') + '/' + inst.getValue('last_used') + ')');
    if (DRY_RUN) c.updated++;
    else { if (!haveOwner) inst.setValue('assigned_to', owner.getUniqueValue()); if (!haveDate) inst.setValue('last_used', want); if (inst.update()) c.updated++; else { c.failed++; log('FAIL install update'); } }
  }

  // 3. usage row
  var item = { configuration_item: host.getUniqueValue(), norm_product: prodId, norm_publisher: pubId, reclamation_type: 'last_used_date',
    last_used_time: want + ' 12:00:00', user: owner.getUniqueValue(), discovery_source: 'ServiceNow' };
  log((DRY_RUN ? 'would send' : 'send') + ' usage payload ' + JSON.stringify(item));
  if (DRY_RUN) c.created++;
  else {
    var reply = new global.SAMPSoftwareUsageDataSourceIntegration().createOrUpdateCI({ items: [item] });
    var st = reply.items[0].status; log('usage status ' + st + (reply.items[0].error ? ' ' + reply.items[0].error : ''));
    if (st === 'failure') c.failed++; else if (st === 'INSERT') c.created++; else c.updated++;
  }

  // verify (read-only)
  var u = new GlideRecord('samp_sw_usage'); u.addQuery('configuration_item', host.getUniqueValue()); u.addQuery('norm_product', prodId); u.query();
  var ok = rule.getUniqueValue() || ruleId;
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + JSON.stringify(c) + ' usageRows=' + u.getRowCount() + ' ruleId=' + ruleId);
})();
