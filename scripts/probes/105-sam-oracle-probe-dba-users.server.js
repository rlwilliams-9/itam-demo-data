// 105-sam-oracle-probe-dba-users (server side): PROBE F seeding. Gives the Standard Oracle instance ORCLPRB2 its database user inventory,
//   the input the platform's "SAM - Sync Auto-generated Client Access With Database Users" job reads (class SamCalSyncDbUsers: it walks
//   instance -> Contains -> cmdb_ci_orcl_dba_users). Only the raw discovery inputs go through the IRE: the DBA user CIs and their
//   "Contains::Contained by" relation from the instance (instance is parent, DBA user is child, the same direction as Runs on in script 80).
//   Client access rows, breakdown rows, counts and reconciliation are NOT written here; the platform jobs create them.
// Users are non-system schema owners (SamCalSyncDbUsers excludes SYS, SYSTEM, etc. and would mark those not licensable).
// Probe records are tagged source:itam-demo-data;build:<BUILD_VERSION> in comments. Cleanup is a separate script.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE105.
// DRY_RUN defaults to true (reads only). Re-run safe: DBA user CIs found by name on the same instance.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.2';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var INSTANCE_NAME = 'ORCLPRB2';
var DB_NAME = 'ORCLPRB2';
// host the instance runs on: the IRE needs it in the same payload (MISSING_DEPENDENCY otherwise, trap 1 in the ladder); same values as script 80
var HOST = { name: 'ITD-ORA-LNX02', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE02', cpu_count: 2, cpu_core_count: 8, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 131072, os: 'Red Hat Enterprise Linux', virtual: false };
// the ORCL Users identification rule matches db_name + machine_id + username, so machine_id is required on each DBA user
// 12 application schema owners: above the Standard NUP minimum (5), so the count shows in the NUP result
var USERS = ['APP_ORDERS', 'APP_BILLING', 'APP_INVENTORY', 'APP_HR_PORTAL', 'APP_CRM_SYNC', 'APP_REPORTING',
  'APP_ETL_NIGHTLY', 'APP_WEB_SHOP', 'APP_PAYROLL', 'APP_SUPPORT_DESK', 'APP_ARCHIVE', 'APP_INTEGRATION'];

function log(m) { gs.info('SAMORAPROBE105 ' + m); }

(function run() {
  var inst = new GlideRecord('cmdb_ci_db_ora_instance');
  inst.addQuery('name', INSTANCE_NAME); inst.setLimit(1); inst.query();
  if (!inst.next()) { log('ABORT instance ' + INSTANCE_NAME + ' not found'); return; }
  var instId = inst.getUniqueValue();
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' instance ' + INSTANCE_NAME + ' sys_id=' + instId + ' software_install=' + inst.getValue('software_install'));

  // existing DBA user CIs already related to this instance (re-run safe)
  var have = {};
  var rel = new GlideRecord('cmdb_rel_ci');
  rel.addQuery('parent', instId); rel.addQuery('type', '55c95bf6c0a8010e0118ec7056ebc54d'); rel.query();
  while (rel.next()) {
    var child = new GlideRecord('cmdb_ci_orcl_dba_users');
    if (child.get(rel.getValue('child'))) have[child.getValue('name')] = true;
  }
  var todo = USERS.filter(function(u) { return !have[u + '@' + DB_NAME]; });
  log('already related=' + (USERS.length - todo.length) + ' to create=' + todo.length);
  if (todo.length === 0) { log('skip: all DBA users present'); return; }

  // items: 0 instance, 1 host, 2.. DBA users. Relations: instance Runs on host (instance parent), instance Contains DBA user (instance parent)
  var items = [
    { className: 'cmdb_ci_db_ora_instance', values: { name: INSTANCE_NAME, sid: DB_NAME, comments: TAG } },
    { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count,
      cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name, cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed,
      ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG } }
  ];
  var relations = [{ parent: 0, child: 1, type: 'Runs on::Runs' }];
  todo.forEach(function(u, idx) {
    items.push({ className: 'cmdb_ci_orcl_dba_users', values: { name: u + '@' + DB_NAME, username: u, db_name: DB_NAME, machine_id: HOST.name,
      account_status: 'OPEN', db_role: 'NORMAL', discovery_source: DATA_SOURCE, comments: TAG } });
    relations.push({ parent: 0, child: idx + 2, type: 'Contains::Contained by' });
  });
  var payload = { items: items, relations: relations };
  log('payload items=' + items.length + ' relations=' + relations.length);
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE + ': ' + JSON.stringify(payload).slice(0, 400)); return; }
  log('IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)));
  var after = new GlideRecord('cmdb_rel_ci');
  after.addQuery('parent', instId); after.addQuery('type', '55c95bf6c0a8010e0118ec7056ebc54d'); after.query();
  log('after: contained DBA user relations=' + after.getRowCount());
})();

// VERIFY (read only, run after the platform jobs): the DBA users seeded here must be what the sync job used. Expected after the device
// allocation and "SAM - Sync Auto-generated Client Access With Database Users": one client access row for ORCLPRB2 (source service_now,
// count = number of DBA users), one breakdown row per DBA user, and the Standard NUP result counting that row.
(function verify() {
  var expected = USERS.length;
  var users = new GlideRecord('cmdb_ci_orcl_dba_users');
  users.addQuery('comments', 'CONTAINS', TAG); users.query();
  var userCount = users.getRowCount();
  var ca = new GlideRecord('samp_sw_client_access');
  ca.addQuery('application.name', INSTANCE_NAME); ca.addQuery('source', 'service_now'); ca.query();
  var caId = ca.next() ? ca.getUniqueValue() : '';
  var caCount = caId ? parseInt(ca.getValue('count'), 10) : 0;
  var bu = new GlideRecord('samp_sw_client_access_breakdown_user');
  bu.addQuery('client_access', caId || 'none'); bu.addQuery('source', 'service_now'); bu.query();
  var buCount = bu.getRowCount();
  var ok = userCount === expected && caCount === expected && buCount === expected;
  log('VERIFY dba_users=' + userCount + '/' + expected + ' client_access_count=' + caCount + ' breakdown_rows=' + buCount + ' -> ' + (ok ? 'PASS' : 'MISMATCH'));
})();
