// 121-sam-oracle-cloud-byol-parents (server side): RUNG E, cloud BYOL. Completes the cloud parent chain that script 120 could not get through the IRE.
//   STAND-IN, DOCUMENTED DEVIATION: the Azure datacenter ITD-AZ-EASTUS and its "Hosted on" link to the subscription ITD-AZ-SUB-PROD are written
//   with GlideRecord. The IRE rejected them (the datacenter's rule "cmdb_ci_logical_datacenter >> Hosted on >> cmdb_ci_cloud_service_account"
//   stayed MISSING_DEPENDENCY; the relation was ABANDONED in every direction tried, see reference/flows/SAM_Oracle_stage_ladder.md, E-BYOL).
//   Same precedent as the WebLogic CI in Rung G (scripts 112 to 114). Real cloud parents come from the cloud integration, which is not on rlwap4.
//   The subscription ITD-AZ-SUB-PROD already exists (created by the IRE in script 120 step A; object_id is a fictional probe GUID).
//   Writes only: one cmdb_ci_azure_datacenter row and one cmdb_rel_ci row. Everything else (host, instance, their relations) is script 120's IRE payload.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORACLOUD121.
// Idempotent: each row is found by name/class and parent-child pair; existing rows are skipped. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.6';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E-BYOL-CLOUD;standin:cloud-parent-chain';
var DC = { name: 'ITD-AZ-EASTUS', cls: 'cmdb_ci_azure_datacenter', cloud_vendor: 'Azure' };
var SUB = { name: 'ITD-AZ-SUB-PROD', cls: 'cmdb_ci_azure_subscription' };

function log(m) { gs.info('SAMORACLOUD121 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION);
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var sub = find(SUB.cls, SUB.name);
  if (!sub) { counts.failed++; log('FAIL subscription ' + SUB.name + ' not found (script 120 step A must run first)'); log('SUMMARY ' + JSON.stringify(counts)); return; }
  var dc = find(DC.cls, DC.name);
  var relType = new GlideRecord('cmdb_rel_type'); relType.addQuery('name', 'Hosted on::Hosts'); relType.setLimit(1); relType.query();
  if (!relType.next()) { counts.failed++; log('FAIL relation type Hosted on::Hosts not found'); return; }
  var typeId = relType.getUniqueValue();
  if (dc) { counts.skipped++; log('SKIP datacenter exists ' + dc.getUniqueValue()); }
  else {
    log((DRY_RUN ? 'would insert' : 'insert') + ' cmdb_ci_azure_datacenter ' + DC.name + ' (cloud_vendor Azure, tag ' + BUILD_VERSION + ')');
    if (!DRY_RUN) {
      var n = new GlideRecord(DC.cls); n.initialize(); n.setValue('name', DC.name); n.setValue('cloud_vendor', DC.cloud_vendor); n.setValue('comments', TAG);
      var nid = n.insert(); if (!nid) { counts.failed++; log('FAIL datacenter insert'); return; }
      dc = n; log('inserted datacenter ' + nid);
    }
    counts.created++;
  }
  var relExists = false;
  if (dc) {
    var r = new GlideRecord('cmdb_rel_ci'); r.addQuery('parent', dc.getUniqueValue()); r.addQuery('child', sub.getUniqueValue()); r.addQuery('type', typeId); r.setLimit(1); r.query();
    relExists = r.next();
  }
  if (relExists) { counts.skipped++; log('SKIP relation datacenter Hosted on subscription exists'); }
  else {
    log((DRY_RUN ? 'would insert' : 'insert') + ' cmdb_rel_ci datacenter Hosted on subscription');
    if (!DRY_RUN && dc) {
      var rr = new GlideRecord('cmdb_rel_ci'); rr.initialize(); rr.setValue('parent', dc.getUniqueValue()); rr.setValue('child', sub.getUniqueValue()); rr.setValue('type', typeId);
      var rid = rr.insert(); if (!rid) { counts.failed++; log('FAIL relation insert'); return; } log('inserted relation ' + rid);
    }
    counts.created++;
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

(function verify() {
  var dc = find(DC.cls, DC.name), sub = find(SUB.cls, SUB.name);
  var ok = false;
  if (dc && sub) { var r = new GlideRecord('cmdb_rel_ci'); r.addQuery('parent', dc.getUniqueValue()); r.addQuery('child', sub.getUniqueValue()); r.query(); ok = r.getRowCount() === 1; }
  log('VERIFY datacenter=' + (dc ? '1' : '0') + ' datacenter_hosted_on_subscription=' + ok + ' -> ' + (ok ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
