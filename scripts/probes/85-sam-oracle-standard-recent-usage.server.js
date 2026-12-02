// 85-sam-oracle-standard-recent-usage (server side): PROBE A9d. Resolves the unintended candidate RCC0000037 by giving the Standard install
// RECENT usage, the inputs a user of the database would produce (an owner and a last_used inside the rule's 90-day window).
// Same method as script 84 (server side because cmdb_sam_sw_install denies all writes by ACL; usage row via
// global.SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI). Not written: candidate, state, savings, license_metric_result; the
// candidate is left to the platform job "SAM - Identifying New Reclamation Candidates" to keep, withdraw or ignore.
// Idempotent: usage by the class's primary key; install written only when a value differs. Date is relative to the run (RECENT_DAYS ago).
// Output: syslog, messageSTARTSWITHSAMORAPP85. Background script via MCP SN-Execute-Background-Script. DRY_RUN defaults to true.
// Build tag: sam-oracle-probe-2026.11.06.6 (probe A9d)

var DRY_RUN = true;
var BUILD = 'sam-oracle-probe-2026.11.06.6';
var OWNER_NAME = 'David Loo';
var HOST_NAME = 'ITD-ORA-LNX02';
var INSTALL_NAME = 'Database Server Standard';
var RECENT_DAYS = 10;
function log(m) { gs.info('SAMORAPP85 ' + m); }

function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d; }

(function run() {
  var c = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var owner = new GlideRecord('sys_user'); owner.addQuery('name', OWNER_NAME); owner.setLimit(1); owner.query();
  var host = new GlideRecord('cmdb_ci'); host.addQuery('name', HOST_NAME); host.setLimit(1); host.query();
  if (!owner.next() || !host.next()) { log('FAIL owner/host missing'); return; }
  var inst = new GlideRecord('cmdb_sam_sw_install');
  inst.addQuery('installed_on', host.getUniqueValue()); inst.addQuery('display_name', INSTALL_NAME); inst.setLimit(1); inst.query();
  if (!inst.next()) { log('FAIL install ' + INSTALL_NAME + ' on ' + HOST_NAME + ' not found'); return; }
  var prodId = inst.getValue('norm_product');
  var prod = new GlideRecord('samp_sw_product'); prod.get(prodId);
  var pubId = prod.getValue('publisher'); // samp_sw_publisher, not the install's core_company value (see script 84)
  log('start DRY_RUN=' + DRY_RUN + ' build=' + BUILD + ' install=' + inst.getUniqueValue() + ' product=' + prod.getValue('prod_name') + ' owner=' + owner.getValue('name'));

  var want = daysAgo(RECENT_DAYS).getLocalDate().toString();
  var haveOwner = inst.getValue('assigned_to') === owner.getUniqueValue();
  var haveDate = inst.getValue('last_used') && inst.getValue('last_used').substring(0, 10) >= want;
  if (haveOwner && haveDate) { c.skipped++; log('SKIP install already has owner and last_used ' + inst.getValue('last_used')); }
  else {
    log((DRY_RUN ? 'would set' : 'set') + ' install assigned_to=' + owner.getValue('name') + ' last_used=' + want + ' (was ' + inst.getValue('assigned_to') + '/' + inst.getValue('last_used') + ')');
    if (DRY_RUN) c.updated++;
    else { if (!haveOwner) inst.setValue('assigned_to', owner.getUniqueValue()); if (!haveDate) inst.setValue('last_used', want); if (inst.update()) c.updated++; else { c.failed++; log('FAIL install update'); } }
  }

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
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + JSON.stringify(c) + ' usageRows=' + u.getRowCount());
})();
