// 112-sam-oracle-glas-middleware-standin (server side): SIMULATED Oracle GLAS middleware input, so the two middleware configuration-file reports have data.
//   STAND-IN, NOT THE REAL FLOW. The real inputs come from the Oracle GLAS Middleware download and collector (outside the instance). Rob chose
//   to simulate on 2026-11-12. Every record is tagged standin:oracle-glas-collector.
//   Writes (only with DRY_RUN = false):
//     1) Host ITD-WLS-01 (cmdb_ci_linux_server) and WebLogic application server CI "ITD-WLS-01 WebLogic" (cmdb_ci_app_server_weblogic),
//        created with GlideRecord, plus relation Runs on::Runs (WebLogic parent, host child). Not the IRE: the IRE attempt in this build failed
//        with MISSING_MATCHING_ATTRIBUTES on the WebLogic class (its identifier attributes could not be read, see the doc), so the CI is a direct
//        insert. This is a deviation from the discovery path and is recorded as such.
//     2) Two cmdb_ci_config_file_tracked rows related to that WebLogic CI and host. Rows already created with an empty related_ci by the
//        earlier run of this build are UPDATED, not deleted:
//        - config.xml (captured): stand-in XML, so "Oracle Middleware Tracked Configuration Files" lists it.
//        - domain.xml (not captured): content is the filter text, so "Oracle Middleware Tracked Configuration Content Not Captured" lists it.
//   Not written: the Oracle DB reports, sys_properties, or any Oracle option or license records.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMGLASMW112.
// DRY_RUN defaults to true (reads only). Re-run safe: CI, host and relation are found by name; config files by name and build tag.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-glas-mw-standin-2026.11.12.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';standin:oracle-glas-collector';
var HOST = { name: 'ITD-WLS-01', serial: 'ITDWLSPROBE01', cpu_count: 1, cpu_core_count: 4, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 32768, os: 'Red Hat Enterprise Linux', virtual: false };
var WLS = { name: 'ITD-WLS-01 WebLogic', cls: 'cmdb_ci_app_server_weblogic' };
var REL_RUNS_ON = '60bc4e22c0a8010e01f074cbe6bd73c3'; // Runs on::Runs (same id the engine uses)
var FILES = [
  { name: 'config.xml', file_size: 2048, content: '<?xml version="1.0"?><domain><name>itd-wls-01</name><server><name>AdminServer</name></server></domain>', captured: true },
  { name: 'domain.xml', file_size: 9437184, content: 'File size exceeds the maximum defined limit', captured: false }
];

function log(m) { gs.info('SAMGLASMW112 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);

  var host = new GlideRecord('cmdb_ci_linux_server'); host.addQuery('name', HOST.name); host.setLimit(1); host.query();
  var hostId = host.next() ? host.getUniqueValue() : null;
  var wls = new GlideRecord('cmdb_ci_app_server_weblogic'); wls.addQuery('name', WLS.name); wls.setLimit(1); wls.query();
  var wlsId = wls.next() ? wls.getUniqueValue() : null;
  log('host ' + HOST.name + ': ' + (hostId ? 'exists (' + hostId + ')' : 'would insert'));
  log('weblogic ' + WLS.name + ': ' + (wlsId ? 'exists (' + wlsId + ')' : 'would insert, with relation Runs on host'));

  if (!hostId && !DRY_RUN) {
    var nh = new GlideRecord('cmdb_ci_linux_server'); nh.initialize();
    nh.setValue('name', HOST.name); nh.setValue('serial_number', HOST.serial); nh.setValue('cpu_count', HOST.cpu_count);
    nh.setValue('cpu_core_count', HOST.cpu_core_count); nh.setValue('cpu_core_thread', HOST.cpu_core_thread); nh.setValue('cpu_name', HOST.cpu_name);
    nh.setValue('cpu_manufacturer', HOST.cpu_manufacturer); nh.setValue('cpu_speed', HOST.cpu_speed); nh.setValue('ram', HOST.ram);
    nh.setValue('os', HOST.os); nh.setValue('virtual', HOST.virtual); nh.setValue('comments', TAG);
    hostId = nh.insert();
    log('host inserted ' + hostId);
  }
  if (!wlsId && !DRY_RUN) {
    var nw = new GlideRecord(WLS.cls); nw.initialize();
    nw.setValue('name', WLS.name); nw.setValue('comments', TAG);
    wlsId = nw.insert();
    log('weblogic inserted ' + wlsId);
  }
  if (!DRY_RUN && wlsId && hostId) {
    var rel = new GlideRecord('cmdb_rel_ci'); rel.addQuery('parent', wlsId); rel.addQuery('child', hostId); rel.addQuery('type', REL_RUNS_ON); rel.setLimit(1); rel.query();
    if (!rel.next()) {
      var nr = new GlideRecord('cmdb_rel_ci'); nr.initialize();
      nr.setValue('parent', wlsId); nr.setValue('child', hostId); nr.setValue('type', REL_RUNS_ON);
      log('relation inserted ' + nr.insert());
    } else { log('relation exists'); }
  }

  FILES.forEach(function(F) {
    var cf = new GlideRecord('cmdb_ci_config_file_tracked');
    cf.addQuery('name', F.name); cf.addQuery('comments', 'CONTAINS', BUILD_VERSION); cf.setLimit(1); cf.query();
    if (cf.next()) {
      var needsLink = !cf.getValue('related_ci');
      log('config file ' + F.name + ': exists' + (needsLink ? ', related_ci empty, would update' : ', linked, skipped'));
      if (!DRY_RUN && needsLink && wlsId && hostId) {
        cf.setValue('related_ci', wlsId); cf.setValue('host', hostId); cf.update();
        log('config file ' + F.name + ' updated with related_ci and host');
      }
      return;
    }
    log('config file ' + F.name + ': would insert (size ' + F.file_size + ', captured ' + F.captured + ')');
    if (!DRY_RUN && wlsId && hostId) {
      var n = new GlideRecord('cmdb_ci_config_file_tracked'); n.initialize();
      n.setValue('name', F.name); n.setValue('file_size', F.file_size); n.setValue('content', F.content);
      n.setValue('related_ci', wlsId); n.setValue('host', hostId); n.setValue('comments', TAG);
      log('config file ' + F.name + ' inserted ' + n.insert());
    }
  });
  log('done');
})();

// VERIFY (read only): the host and WebLogic CI exist, the Runs on relation links them, and both config files point at the WebLogic CI and host.
(function verify() {
  var wls = new GlideRecord('cmdb_ci_app_server_weblogic'); wls.addQuery('name', WLS.name); wls.setLimit(1); wls.query();
  var wlsId = wls.next() ? wls.getUniqueValue() : null;
  var rel = new GlideRecord('cmdb_rel_ci'); rel.addQuery('parent', wlsId || 'none'); rel.addQuery('type', REL_RUNS_ON); rel.query();
  var relOk = rel.getRowCount() === 1;
  var linked = 0;
  var files = new GlideRecord('cmdb_ci_config_file_tracked'); files.addQuery('comments', 'CONTAINS', BUILD_VERSION); files.query();
  while (files.next()) { if (files.getValue('related_ci') === wlsId) { linked++; } }
  log('VERIFY weblogic=' + (wlsId ? 'present' : 'missing') + ' runs_on=' + (relOk ? 'linked' : 'not linked') + ' config_files_linked=' + linked + '/' + FILES.length
    + ' -> ' + (wlsId && relOk && linked === FILES.length ? 'PASS' : 'MISMATCH'));
})();
