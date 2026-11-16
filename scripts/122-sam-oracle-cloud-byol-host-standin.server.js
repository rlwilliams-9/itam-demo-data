// 122-sam-oracle-cloud-byol-host-standin (server side): RUNG E, cloud BYOL. Creates the Azure cloud host ITD-AZ-ORA01, the Oracle Enterprise
//   instance ORCLAZ1 on it, and the two relations (instance Runs on host; host Hosted on datacenter ITD-AZ-EASTUS) with GlideRecord.
//   DOCUMENTED DEVIATION FROM THE REAL FLOW: the IRE would not accept the cloud hierarchy on rlwap4 (script 120: MISSING_DEPENDENCY for the
//   datacenter's "cmdb_ci_logical_datacenter >> Hosted on >> cmdb_ci_cloud_service_account" rule, and the host and instance abandoned with it,
//   in every ordering tried). Script 121 created the datacenter and its subscription link by GlideRecord. Same precedent as the WebLogic CI
//   (Rung G, scripts 112 to 114). Real cloud host records come from the cloud integration, which is not on rlwap4.
//   NOT a deviation for what follows: the install, its dedupe, its model, the reconciliation and cloud_license_type are left to the platform's
//   own jobs (Connections, Deduplicate, Reconciliation), run by the operator through scripts/ui/sam-execute-job-ui.mjs.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORACLOUD122.
// Idempotent: each CI is found by name and each relation by parent/child/type; existing rows are skipped. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.6';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E-BYOL-CLOUD;standin:cloud-host-chain';
var HOST = { name: 'ITD-AZ-ORA01', cls: 'cmdb_ci_cloud_host', values: { serial_number: 'AZORAPROBE01', cloud_vendor: 'Azure', host_type: 'Dsv3-Type1',
  cpu_count: 1, cpu_core_count: 8, cpu_core_thread: 2, cpu_name: 'Intel(R) Xeon(R) Platinum 8272CL', cpu_manufacturer: 'Intel', cpu_speed: 2600,
  ram: 32768, os: 'Red Hat Enterprise Linux', virtual: true } };
var INST = { name: 'ORCLAZ1', cls: 'cmdb_ci_db_ora_instance', values: { sid: 'ORCLAZ1', edition: 'Enterprise', version: '19.0.0.0', tcp_port: 1521, cdb_yn: 'NO' } };
var DC = { name: 'ITD-AZ-EASTUS', cls: 'cmdb_ci_azure_datacenter' };
var REL_RUNS_ON = 'Runs on::Runs';
var REL_HOSTED_ON = 'Hosted on::Hosts';

function log(m) { gs.info('SAMORACLOUD122 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }
function relType(name) { var t = new GlideRecord('cmdb_rel_type'); t.addQuery('name', name); t.setLimit(1); t.query(); return t.next() ? t.getUniqueValue() : null; }
function relExists(p, c, t) { var r = new GlideRecord('cmdb_rel_ci'); r.addQuery('parent', p); r.addQuery('child', c); r.addQuery('type', t); r.setLimit(1); r.query(); return r.next(); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var dc = find(DC.cls, DC.name);
  if (!dc) { counts.failed++; log('FAIL datacenter ' + DC.name + ' not found (script 121 first)'); log('SUMMARY ' + JSON.stringify(counts)); return; }
  var h = find(HOST.cls, HOST.name), i = find(INST.cls, INST.name);
  var tRuns = relType(REL_RUNS_ON), tHosted = relType(REL_HOSTED_ON);
  if (!tRuns || !tHosted) { counts.failed++; log('FAIL relation types not found'); return; }

  if (h) { counts.skipped++; log('SKIP host exists ' + h.getUniqueValue()); }
  else {
    log((DRY_RUN ? 'would insert' : 'insert') + ' ' + HOST.cls + ' ' + HOST.name + ' ' + JSON.stringify(HOST.values));
    if (!DRY_RUN) {
      var nh = new GlideRecord(HOST.cls); nh.initialize(); nh.setValue('name', HOST.name); nh.setValue('comments', TAG);
      Object.keys(HOST.values).forEach(function(k) { nh.setValue(k, HOST.values[k]); });
      var hid = nh.insert(); if (!hid) { counts.failed++; log('FAIL host insert'); return; }
      h = nh; log('inserted host ' + hid);
    }
    counts.created++;
  }
  if (i) { counts.skipped++; log('SKIP instance exists ' + i.getUniqueValue()); }
  else {
    log((DRY_RUN ? 'would insert' : 'insert') + ' ' + INST.cls + ' ' + INST.name + ' ' + JSON.stringify(INST.values));
    if (!DRY_RUN) {
      var ni = new GlideRecord(INST.cls); ni.initialize(); ni.setValue('name', INST.name); ni.setValue('comments', TAG);
      Object.keys(INST.values).forEach(function(k) { ni.setValue(k, INST.values[k]); });
      var iid = ni.insert(); if (!iid) { counts.failed++; log('FAIL instance insert'); return; }
      i = ni; log('inserted instance ' + iid);
    }
    counts.created++;
  }
  if (!DRY_RUN && h && i && !relExists(i.getUniqueValue(), h.getUniqueValue(), tRuns)) {
    var r1 = new GlideRecord('cmdb_rel_ci'); r1.initialize(); r1.setValue('parent', i.getUniqueValue()); r1.setValue('child', h.getUniqueValue()); r1.setValue('type', tRuns);
    log('inserted relation instance Runs on host ' + r1.insert()); counts.created++;
  } else { log('relation instance Runs on host: ' + (DRY_RUN ? 'would insert if absent' : 'present')); }
  if (!DRY_RUN && h && !relExists(h.getUniqueValue(), dc.getUniqueValue(), tHosted)) {
    var r2 = new GlideRecord('cmdb_rel_ci'); r2.initialize(); r2.setValue('parent', h.getUniqueValue()); r2.setValue('child', dc.getUniqueValue()); r2.setValue('type', tHosted);
    log('inserted relation host Hosted on datacenter ' + r2.insert()); counts.created++;
  } else { log('relation host Hosted on datacenter: ' + (DRY_RUN ? 'would insert if absent' : 'present')); }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

(function verify() {
  var h = find(HOST.cls, HOST.name), i = find(INST.cls, INST.name), d = find(DC.cls, DC.name);
  function rel(p, c, t) { if (!p || !c) return false; var r = new GlideRecord('cmdb_rel_ci'); r.addQuery('parent', p.getUniqueValue()); r.addQuery('child', c.getUniqueValue()); r.addQuery('type', t); r.query(); return r.getRowCount() === 1; }
  var tRuns = relType(REL_RUNS_ON), tHosted = relType(REL_HOSTED_ON);
  var runs = rel(i, h, tRuns), hosted = rel(h, d, tHosted);
  var ok = !!h && !!i && runs && hosted;
  log('VERIFY host=' + !!h + ' instance=' + !!i + ' runs_on=' + runs + ' hosted_on_datacenter=' + hosted + ' -> ' + (ok ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
