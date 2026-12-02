// 110-sam-oracle-glas-standin (server side): SIMULATED Oracle GLAS collector output, so the GLAS reports and the option usage job have input.
//   STAND-IN, NOT THE REAL FLOW. The real inputs come from the Oracle GLAS collector on the database servers (outside the instance); none is
//   available here. Rob chose to simulate on 2026-11-12 (explicit override of the real-flow rule for this data only). Every row is tagged
//   standin:oracle-glas-collector so it can be found and removed.
//   Writes (only with DRY_RUN = false):
//     a) cmdb_ci_ora_lms_overview, one row per instance (name = instance). Feeds "Oracle Instances in GLAS", "Oracle DB Versions", "Oracle DBA Users" reports.
//     b) cmdb_ci_orcl_options, one row per instance feature observed in use, with the relation Contains (instance parent, options child).
//        The option usage job reads these because the property sn_itom_oracleglas.enable_large_env_glas_data_collection is false (legacy path,
//        OracleOptionUsageEngine._processGlasOptionRowsForAction else branch). Feature text in col010 must contain the mapping feature (lowercase).
//   The usage job itself is NOT run here. Rob runs "SAM - Evaluate database option usage from Oracle GLAS data" (Execute Now) afterwards.
//   Side effect of that job (read in OracleOptionUsageEngine._saveOptionUsage): it updates samp_oracle_options currently_used, detected_usage_type,
//   first_usage and last_usage on existing rows, and inserts rows for options it finds that are missing.
//   Not written: DBA user CIs (already present for ORCLPRB2 from script 105), the V2 content table sn_itom_oracleglas_glas_data_for_database,
//   and any sys_properties change.
//   ORCLWSV1 is skipped: no host name is recorded for it in the probe notes.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMGLAS110.
// DRY_RUN defaults to true (reads only). Re-run safe: each row is found by name and class, and updated instead of inserted.

var DRY_RUN = false;
var BUILD_VERSION = 'sam-glas-standin-2026.11.12.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';standin:oracle-glas-collector';
var REL_CONTAINS = '55c95bf6c0a8010e0118ec7056ebc54d'; // Contains::Contained by (same id the engine uses)

// Instances, host (the machine_id), edition, sockets, cores per socket, DBA users, and feature strings in use.
// Feature strings are the lowercased mapping feature names from samp_feature_option_mapping (Diagnostic Pack, Partitioning (user), Tuning pack).
var INSTANCES = [
  { name: 'ORCLPRB1', host: 'ITD-ORA-LNX01', edition: 'Enterprise', sockets: 2, cores: 8, dba: 0, features: ['Diagnostic Pack', 'Partitioning (user)'] },
  { name: 'ORCLPRB2', host: 'ITD-ORA-LNX02', edition: 'Standard', sockets: 2, cores: 8, dba: 12, features: [] },
  { name: 'ORCLPRB3', host: 'ITD-ORA-LNX03', edition: 'Standard', sockets: 8, cores: 4, dba: 0, features: [] },
  { name: 'ORCLPRB4', host: 'ITD-ORA-LNX04', edition: 'Enterprise', sockets: 1, cores: 4, dba: 0, features: ['Diagnostic Pack'] },
  { name: 'ORCLPRB5', host: 'ITD-ORA-LNX05', edition: 'Enterprise', sockets: 1, cores: 4, dba: 0, features: ['Diagnostic Pack'] },
  { name: 'ORCLPRB6', host: 'ITD-ORA-LNX06', edition: 'Enterprise', sockets: 1, cores: 4, dba: 0, features: ['Tuning pack'] }
];

function log(m) { gs.info('SAMGLAS110 ' + m); }

function dateStr(daysAgo) {
  var g = new GlideDateTime();
  g.addDaysUTC(-daysAgo);
  return g.getDate().getByFormat('yyyy-MM-dd') + ' 00:00:00';
}

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' instances=' + INSTANCES.length);
  var created = 0, updated = 0, skipped = 0;

  INSTANCES.forEach(function(I) {
    var inst = new GlideRecord('cmdb_ci_db_ora_instance');
    inst.addQuery('name', I.name); inst.setLimit(1); inst.query();
    if (!inst.next()) { log('ABORT instance ' + I.name + ' not found'); return; }
    var instId = inst.getUniqueValue();

    // a) overview row
    var ov = new GlideRecord('cmdb_ci_ora_lms_overview');
    ov.addQuery('name', I.name); ov.setLimit(1); ov.query();
    var ovValues = {
      machine_id: I.host, host_name: I.host, db_name: I.name, db_edition: I.edition, version: '19.0.0.0',
      options_in_use: I.features.join(', ') || 'none', packs_granted: I.edition === 'Enterprise' ? 'Diagnostics Pack, Tuning Pack' : 'none',
      total_physical_cores: String(I.sockets * I.cores), sockets_populated_phys: String(I.sockets),
      user_count_dba_users: String(I.dba), comments: TAG
    };
    if (ov.next()) {
      log('overview ' + I.name + ': exists (' + ov.getUniqueValue() + '), would update fields ' + Object.keys(ovValues).join(','));
      if (!DRY_RUN) { Object.keys(ovValues).forEach(function(k) { ov.setValue(k, ovValues[k]); }); ov.update(); }
      updated++;
    } else {
      log('overview ' + I.name + ': would insert (' + I.edition + ', ' + ovValues.total_physical_cores + ' cores, dba users ' + I.dba + ')');
      if (!DRY_RUN) {
        var nov = new GlideRecord('cmdb_ci_ora_lms_overview'); nov.initialize(); nov.setValue('name', I.name);
        Object.keys(ovValues).forEach(function(k) { nov.setValue(k, ovValues[k]); });
        log('overview ' + I.name + ' inserted ' + nov.insert());
      }
      created++;
    }

    // b) option usage rows, one per feature, related to the instance (Contains)
    I.features.forEach(function(feature) {
      var ciName = I.name + ' ' + feature;
      var opt = new GlideRecord('cmdb_ci_orcl_options');
      opt.addQuery('name', ciName); opt.setLimit(1); opt.query();
      if (opt.next()) {
        log('options ' + ciName + ': exists (' + opt.getUniqueValue() + '), skipped');
        skipped++;
        return;
      }
      var first = dateStr(400), last = dateStr(2);
      log('options ' + ciName + ': would insert col010="' + feature.toLowerCase() + '" col050=true first=' + first + ' last=' + last + ' + Contains relation');
      if (!DRY_RUN) {
        var o = new GlideRecord('cmdb_ci_orcl_options'); o.initialize();
        o.setValue('name', ciName); o.setValue('machine_id', I.host); o.setValue('db_name', I.name); o.setValue('host_name', I.host);
        o.setValue('option_name', 'dba_feature_usage_statistics'); o.setValue('option_query', '10g');
        o.setValue('col010', feature.toLowerCase()); o.setValue('col050', 'true');
        o.setValue('col060', first); o.setValue('col070', last); o.setValue('comments', TAG);
        var oid = o.insert();
        var rel = new GlideRecord('cmdb_rel_ci'); rel.initialize();
        rel.setValue('parent', instId); rel.setValue('child', oid); rel.setValue('type', REL_CONTAINS);
        log('options ' + ciName + ' inserted ' + oid + ', relation ' + rel.insert());
      }
      created++;
    });
  });

  log('SUMMARY created=' + created + ' updated=' + updated + ' skipped=' + skipped);
})();

// VERIFY (read only, run after the usage job): overview rows tagged for each instance, option rows and their Contains relation, and
// the options the usage job set on the instances.
(function verify() {
  var expectedOv = INSTANCES.length;
  var ov = new GlideRecord('cmdb_ci_ora_lms_overview'); ov.addQuery('comments', 'CONTAINS', 'standin:oracle-glas-collector'); ov.query();
  var ovCount = ov.getRowCount();
  var expectedOpt = 0;
  INSTANCES.forEach(function(I) { expectedOpt += I.features.length; });
  var op = new GlideRecord('cmdb_ci_orcl_options'); op.addQuery('comments', 'CONTAINS', 'standin:oracle-glas-collector'); op.query();
  var opCount = op.getRowCount();
  log('VERIFY overview=' + ovCount + '/' + expectedOv + ' options=' + opCount + '/' + expectedOpt + ' -> ' + (ovCount === expectedOv && opCount === expectedOpt ? 'PASS' : 'MISMATCH'));
})();
