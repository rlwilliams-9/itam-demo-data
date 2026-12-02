// 100-sam-oracle-probe-vmware (server side): PROBE E2 (VMware soft partitioning). Oracle Enterprise instance ORCLWSV1 on VM ITD-WSV-VM01
//   (cluster ITD-WSV-CLUSTER01, ESX hosts ITD-WSV-ESX01..03), to see how com.snc.samp.oracle.reconlevel changes the consumption of
//   the Enterprise Per Processor license when the instance runs on a VM rather than a physical host.
//   STEP 'INSTANCE': instance ORCLWSV1 as parent of the VM (Runs on), IRE data source ServiceNow (raw discovery inputs only).
//   STEP 'LEVEL'   : set com.snc.samp.oracle.reconlevel to LEVEL (cluster | host | vcenter). Config property write; the original value is
//                    recorded in ORIGINAL and must be restored at the end of the probe.
//   STEP 'READ'    : log reconlevel, the instance, the Enterprise metric result (rights_consumed) and the Enterprise position.
// Connections, Dedupe and Reconciliation are run as separate calls by the operator. Output: syslog, messageSTARTSWITHSAMORAPROBE100.
// DRY_RUN defaults to true (reads only). Set STEP and DRY_RUN before each call.

var DRY_RUN = true;
var STEP = 'READ';
var LEVEL = 'cluster';
var ORIGINAL = 'cluster';
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E2-VM';
var DATA_SOURCE = 'ServiceNow';
var VM = { name: 'ITD-WSV-VM01', cls: 'cmdb_ci_vmware_instance' };
var INST = { name: 'ORCLWSV1', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLWSV1', edition: 'Enterprise', version: '19.0.0.0', tcp_port: 1521, cdb_yn: 'NO' };
var METRIC_RESULT_ENTERPRISE = 'f63c009f93989310cabdfe019803d68c';   // Enterprise Per Processor metric result (license b0cde3c7...)

function log(m) { gs.info('SAMORAPROBE100 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' step=' + STEP);
  if (STEP === 'INSTANCE') {
    var payload = {
      items: [
        { className: VM.cls, values: { name: VM.name, comments: TAG } },
        { className: INST.cls, values: { name: INST.name, sid: INST.sid, edition: INST.edition, version: INST.version, tcp_port: INST.tcp_port, cdb_yn: INST.cdb_yn, comments: TAG } }
      ],
      relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]
    };
    log('INSTANCE payload ' + JSON.stringify(payload));
    if (DRY_RUN) return;
    log('INSTANCE IRE result ' + sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload)).substring(0, 600));
  } else if (STEP === 'LEVEL') {
    var cur = gs.getProperty('com.snc.samp.oracle.reconlevel');
    log('LEVEL current=' + cur + ' set=' + LEVEL + ' original=' + ORIGINAL);
    if (DRY_RUN) return;
    gs.setProperty('com.snc.samp.oracle.reconlevel', LEVEL);
    log('LEVEL now=' + gs.getProperty('com.snc.samp.oracle.reconlevel'));
  } else {
    log('READ reconlevel=' + gs.getProperty('com.snc.samp.oracle.reconlevel'));
    var i = new GlideRecord('cmdb_ci_db_ora_instance'); i.addQuery('name', INST.name); i.setLimit(1); i.query();
    log('READ instance ' + (i.next() ? i.getValue('name') + ' cdb_yn=' + i.getValue('cdb_yn') : 'not found'));
    var m = new GlideRecord('samp_license_metric_result'); if (m.get(METRIC_RESULT_ENTERPRISE)) log('READ enterprise metric owned=' + m.getValue('rights_owned') + ' consumed=' + m.getValue('rights_consumed') + ' not_allocated=' + m.getValue('not_allocated') + ' unlicensed_installs=' + m.getValue('unlicensed_installs') + ' updated=' + m.getValue('sys_updated_on'));
    var r = new GlideRecord('samp_reconciliation_result'); r.orderByDesc('sys_created_on'); r.setLimit(1); r.query();
    if (r.next()) log('READ latest recon ' + r.getValue('number') + ' updated=' + r.getValue('sys_updated_on'));
  }
})();
