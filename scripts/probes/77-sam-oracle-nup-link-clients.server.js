// 77-sam-oracle-nup-link-clients (server side): PROBE C step 1. Corrects the probe client access rows from script 76 the way an admin would on the
// Client Access form: Type User CAL (authorized_user is IBM only per the docs) and the "Devices with Installations" tab listing the host the
// database is installed on (samp_sw_client_access_installed_device: client_access + device). Only input fields are written; reconciliation
// computes unlicensed_client_access, result links and counts. Step 2 (not in this script): Users tab rows (samp_sw_client_access_breakdown_user).
// Idempotent: type only updated when different; installed-device row only when missing for (client_access, device).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORANUP77.
// DRY_RUN defaults to true. Set false only on rlwap4 and only when the user has said so.

var DRY_RUN = true;
var NEW_TYPE = 'user_cal';
var HOST_NAME = 'ITD-ORA-LNX01';
var NAME_PREFIX = 'ORA-NUP-USER-';
var EXPECTED = 30;

function log(m) { gs.info('SAMORANUP77 ' + m); }

(function run() {
  var host = new GlideRecord('cmdb_ci_server');
  host.addQuery('name', HOST_NAME); host.setLimit(1); host.query();
  if (!host.next()) { log('FAIL host not found ' + HOST_NAME); return; }
  var typeUpd = 0, linkNew = 0, skipped = 0, seen = 0;
  var ca = new GlideRecord('samp_sw_client_access');
  ca.addQuery('name', 'STARTSWITH', NAME_PREFIX);
  ca.query();
  while (ca.next()) {
    seen++;
    var changed = false;
    if (ca.getValue('type') !== NEW_TYPE) {
      typeUpd++; changed = true;
      if (!DRY_RUN) { ca.setValue('type', NEW_TYPE); ca.update(); }
    }
    var ex = new GlideRecord('samp_sw_client_access_installed_device');
    ex.addQuery('client_access', ca.getUniqueValue()); ex.addQuery('device', host.getUniqueValue()); ex.setLimit(1); ex.query();
    if (ex.next()) { if (!changed) skipped++; continue; }
    linkNew++;
    if (!DRY_RUN) {
      var l = new GlideRecord('samp_sw_client_access_installed_device');
      l.initialize();
      l.setValue('client_access', ca.getUniqueValue());
      l.setValue('device', host.getUniqueValue());
      if (!l.insert()) log('FAIL link ' + ca.getValue('name'));
    }
  }
  var v = new GlideAggregate('samp_sw_client_access_installed_device');
  v.addQuery('client_access.name', 'STARTSWITH', NAME_PREFIX);
  v.addAggregate('COUNT'); v.query();
  var linked = v.next() ? v.getAggregate('COUNT') : '0';
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'rows=' + seen + ' typeUpdated=' + typeUpd + ' linksCreated=' + linkNew + ' skipped=' + skipped + ' verify: links on instance=' + linked + ' expected=' + EXPECTED + (DRY_RUN ? ' (before write)' : ''));
})();
