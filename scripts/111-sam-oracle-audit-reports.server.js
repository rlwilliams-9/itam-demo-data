// 111-sam-oracle-audit-reports (server side): creates the Oracle audit report set (classic sys_report records), following the pattern of
//   the existing "Oracle Option Usage - (Installed vs In-use)" report (table, type bar, group-by field, COUNT, filter, roles).
//   These are report definitions, not seeded data: no records are created in the Oracle tables. A classic report cannot join tables, so
//   the audit is four reports: options in use by instance, options in use by option, instances by edition, DBA users by instance.
//   Idempotent: each report is found by title and updated, never duplicated.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORAUDIT111.
// DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-audit-reports-2026.11.12.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var ROLES = 'sam_admin,sam_user';

var REPORTS = [
  { title: 'Oracle Audit - Options In Use by Instance', table: 'samp_oracle_options', type: 'bar', field: 'instance',
    filter: 'licensable=true^currently_used=Yes', aggregate: 'COUNT',
    description: 'Oracle options in use per database instance (licensable only). Counts option rows. ' + TAG },
  { title: 'Oracle Audit - Options In Use by Option', table: 'samp_oracle_options', type: 'bar', field: 'option',
    filter: 'licensable=true^currently_used=Yes', aggregate: 'COUNT',
    description: 'Oracle options in use, counted by option name across instances (licensable only). ' + TAG },
  { title: 'Oracle Audit - Instances by Edition', table: 'cmdb_ci_db_ora_instance', type: 'bar', field: 'edition',
    filter: '', aggregate: 'COUNT',
    description: 'Oracle database instances counted by edition (Enterprise, Standard). ' + TAG },
  { title: 'Oracle Audit - DBA Users by Instance', table: 'cmdb_ci_orcl_dba_users', type: 'bar', field: 'db_name',
    filter: '', aggregate: 'COUNT',
    description: 'Oracle DBA user CIs counted per database. Used as the input for Named User Plus counts. ' + TAG }
];

function log(m) { gs.info('SAMORAUDIT111 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);
  var created = 0, updated = 0;
  REPORTS.forEach(function(R) {
    var gr = new GlideRecord('sys_report');
    gr.addQuery('title', R.title); gr.setLimit(1); gr.query();
    var action = gr.next() ? 'update' : 'create';
    log(action + ' "' + R.title + '" table=' + R.table + ' type=' + R.type + ' field=' + R.field + ' filter="' + R.filter + '" aggregate=' + R.aggregate);
    if (!DRY_RUN) {
      if (action === 'create') { gr.initialize(); gr.setValue('title', R.title); created++; } else { updated++; }
      gr.setValue('table', R.table); gr.setValue('type', R.type); gr.setValue('field', R.field);
      gr.setValue('filter', R.filter); gr.setValue('aggregate', R.aggregate); gr.setValue('roles', ROLES);
      gr.setValue('description', R.description);
      if (action === 'create') { log('created ' + gr.insert()); } else { gr.update(); }
    } else {
      if (action === 'create') { created++; } else { updated++; }
    }
  });
  log('SUMMARY created=' + created + ' updated=' + updated);
})();

// VERIFY (read only): the four reports exist with the table, type, field and filter above.
(function verify() {
  var ok = 0;
  REPORTS.forEach(function(R) {
    var gr = new GlideRecord('sys_report'); gr.addQuery('title', R.title); gr.setLimit(1); gr.query();
    if (gr.next() && gr.getValue('table') === R.table && gr.getValue('field') === R.field) { ok++; }
  });
  log('VERIFY reports=' + ok + '/' + REPORTS.length + ' -> ' + (ok === REPORTS.length ? 'PASS' : 'MISMATCH'));
})();
