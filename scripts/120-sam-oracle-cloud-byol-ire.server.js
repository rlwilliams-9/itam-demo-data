// 120-sam-oracle-cloud-byol-ire (server side): RUNG E, cloud BYOL, build step. An Oracle Enterprise instance on an Azure cloud host
//   (ITD-AZ-ORA01, class cmdb_ci_cloud_host, host type Dsv3-Type1, cloud vendor Azure), created through the IRE with RAW discovery inputs
//   only (data source ServiceNow, relation Runs on::Runs with the instance as parent, host as child). Everything else is left to the platform:
//   SAM - Software Asset Connections (install), SAM - Deduplicate Install Table, the model stamp, Reconciliation, and whatever sets the
//   install's cloud_license_type (not written here; reading it is the test).
//   Why this shape: cmdb_ci_cloud_host carries the hardware fields the IRE needs (cpu_count, cpu_core_count, cpu_core_thread, host_type,
//   cloud_vendor). The hosting rule for an instance is cmdb_ci_hardware (see the V4 finding), so a cloud host is the candidate host.
//   Sizing: Dsv3-Type1 in samp_cloud_host_configuration = 40 physical cores, 32 available cores, 64 available vCPU (2:1). This probe host
//   uses 1 CPU x 8 cores x 2 threads = 16 vCPU, a small VM slice of that host type.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORACLOUD120.
// Idempotent: host and instance are looked up by name; if both exist the script skips. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.6';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E-BYOL-CLOUD';
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-AZ-ORA01', cls: 'cmdb_ci_cloud_host', serial: 'AZORAPROBE01', cloud_vendor: 'Azure', host_type: 'Dsv3-Type1',
  cpu_count: 1, cpu_core_count: 8, cpu_core_thread: 2, cpu_name: 'Intel(R) Xeon(R) Platinum 8272CL', cpu_manufacturer: 'Intel',
  cpu_speed: 2600, ram: 32768, os: 'Red Hat Enterprise Linux', virtual: true };
var INST = { name: 'ORCLAZ1', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLAZ1', edition: 'Enterprise', version: '19.0.0.0', tcp_port: 1521, cdb_yn: 'NO' };
// The IRE rule for a cloud host is "cmdb_ci_cloud_host >> Hosted on >> cmdb_ci_logical_datacenter" (first attempt, rejected MISSING_DEPENDENCY,
// nothing written). The Azure datacenter CI is therefore part of the payload (none existed on rlwap4 before this build).
var DC = { name: 'ITD-AZ-EASTUS', cls: 'cmdb_ci_azure_datacenter', cloud_vendor: 'Azure' };
// Second rejection (MISSING_DEPENDENCY): "cmdb_ci_logical_datacenter >> Hosted on >> cmdb_ci_cloud_service_account". The datacenter sits in an
// Azure subscription (cloud service account). Chain: instance Runs on host, host Hosted on datacenter, datacenter Hosted on subscription.
// Third rejection (MISSING_MATCHING_ATTRIBUTES): the subscription identify rule "Azure Subscription Rule" matches on object_id. The value is a
// fictional probe GUID (not a real Azure subscription), tagged with the build.
var SUB = { name: 'ITD-AZ-SUB-PROD', cls: 'cmdb_ci_azure_subscription', cloud_vendor: 'Azure', object_id: '5a0e7c31-4d2b-4f8e-9a61-0c3d7e2b9f14' };

function log(m) { gs.info('SAMORACLOUD120 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }

(function run() {
  var h = find(HOST.cls, HOST.name), i = find(INST.cls, INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' host exists=' + !!h + ' instance exists=' + !!i);
  if (h && i) { log('SKIP host and instance exist'); return; }
  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, cloud_vendor: HOST.cloud_vendor, host_type: HOST.host_type,
        cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count, cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name,
        cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed, ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid, edition: INST.edition, version: INST.version, tcp_port: INST.tcp_port,
        cdb_yn: INST.cdb_yn, comments: TAG } },
      { className: DC.cls, values: { name: DC.name, cloud_vendor: DC.cloud_vendor, comments: TAG } },
      { className: SUB.cls, values: { name: SUB.name, cloud_vendor: SUB.cloud_vendor, comments: TAG } }
    ],
    relations: [
      { parent: 1, child: 0, type: 'Runs on::Runs' },        // instance parent, host child (ladder trap 1)
      { parent: 0, child: 2, type: 'Hosted on::Hosts' },     // host (dependent) Hosted on datacenter
      { parent: 2, child: 3, type: 'Hosted on::Hosts' }      // datacenter (dependent) Hosted on subscription
    ]
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE + ': host 1 create, instance 1 create, relation 1 create'); return; }
  var res = sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload));
  log('IRE hasError=' + (res.indexOf('"hasError":false') > -1 ? 'false' : 'TRUE') + ' ' + res.slice(0, 500));
})();

(function verify() {
  var h = find(HOST.cls, HOST.name), i = find(INST.cls, INST.name);
  var linked = false;
  if (h && i) {
    var r = new GlideRecord('cmdb_rel_ci'); r.addQuery('parent', i.getUniqueValue()); r.addQuery('child', h.getUniqueValue()); r.query();
    linked = r.getRowCount() === 1;
  }
  log('VERIFY host=' + (h ? '1' : '0') + ' instance=' + (i ? '1' : '0') + ' runs_on_linked=' + linked + ' -> ' +
      (h && i && linked ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
