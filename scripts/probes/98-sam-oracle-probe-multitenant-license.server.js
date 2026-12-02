// 98-sam-oracle-probe-multitenant-license (server side): PROBE E1e, model-first test. Tags the Multitenant Per Processor license the user-flow script
//   scripts/ui/sam-create-entitlement-ui.mjs created ("Oracle Database Multitenant", Per Processor, 10 rights, unit cost 17500), then (step RUN) runs
//   Connections, Dedupe, Reconciliation through SncTriggerSynchronizer.executeNow (no UI button for a one-off run by sys_id) and (step READ) logs
//   the option rows and the license position. Only the tag in comments is written; everything else is platform computed.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE98.
// DRY_RUN defaults to true (reads only). STEP: 'TAG', 'RUN' or 'READ'.

var DRY_RUN = true;
var STEP = 'READ';
var BUILD_VERSION = 'sam-oracle-probe-2026.11.06.11';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E1-MT';
var LICENSE_ID = '3a1908933b5c5310608ef0ae53e45aef';
var JOBS = { connections: 'c39f2d4c7fc700107aea7500fee86bd3', dedupe: 'f68b3cf2e04c9210f877c01f8df69ada', recon: '597f8d6043c012100e73b3d52bb8f249' };
var WHICH = 'connections'; // for RUN: one job per call (dedupe never in the same second as reconciliation)

function log(m) { gs.info('SAMORAPROBE98 ' + m); }

(function run() {
  var l = new GlideRecord('alm_license');
  if (!l.get(LICENSE_ID)) { log('stop: license not found'); return; }
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' step=' + STEP + ' license=' + l.getValue('display_name') + ' rights=' + l.getValue('purchased_rights') + ' status=' + l.getDisplayValue('install_status'));
  if (STEP === 'TAG') {
    if ((l.getValue('comments') || '').indexOf(TAG) > -1) { log('skip: already tagged'); return; }
    if (DRY_RUN) { log('would set comments ' + TAG); return; }
    l.setValue('comments', TAG); l.update(); log('tagged');
  } else if (STEP === 'RUN') {
    if (DRY_RUN) { log('would run job ' + WHICH); return; }
    var j = new GlideRecord('sysauto_script'); j.get(JOBS[WHICH]); SncTriggerSynchronizer.executeNow(j); log('ran ' + WHICH);
  } else {
    var o = new GlideRecord('samp_oracle_options'); o.addQuery('option', 'Multitenant'); o.query();
    while (o.next()) log('opt ' + o.getDisplayValue('database_instance') + ' unlicensed=' + o.getValue('unlicensed_option') + ' model=' + o.getDisplayValue('software_model') + ' reconciled=' + o.getValue('is_reconciled'));
    var r = new GlideRecord('samp_reconciliation_result'); r.orderByDesc('sys_created_on'); r.setLimit(1); r.query();
    if (r.next()) log('latest recon ' + r.getValue('number') + ' created=' + r.getValue('sys_created_on') + ' updated=' + r.getValue('sys_updated_on'));
    var p = new GlideRecord('samp_sw_product_result'); p.addQuery('product.name', 'Database'); p.query();
    while (p.next()) log('product result unlicensed_options=' + p.getValue('unlicensed_options'));
    log('license rights=' + l.getValue('purchased_rights') + ' available=' + l.getValue('allocations_available') + ' consumed=' + l.getValue('allocated_rights'));
  }
})();
