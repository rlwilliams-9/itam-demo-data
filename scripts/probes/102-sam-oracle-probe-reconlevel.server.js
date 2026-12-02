// 102-sam-oracle-probe-reconlevel (server side): PROBE E2b. Sets com.snc.samp.oracle.reconlevel to LEVEL (cluster | host | vcenter)
// and logs the value. Used between reconciliations of the manual install on ITD-WSV-VM01 (script 101). Original value recorded in ORIGINAL
// and must be restored to `cluster` when the probe ends. Output: syslog, messageSTARTSWITHSAMORAPROBE102. Background script via MCP
// SN-Execute-Background-Script. DRY_RUN defaults to true (reads only). Set LEVEL and DRY_RUN before each call.
// Config property write: a system property, not a platform-computed field. Approved under the Oracle probe standing approval and the user's
// 2026-11-10 "universal yes" for understanding Oracle licensing on rlwap4.

var DRY_RUN = true;
var LEVEL = 'host';
var ORIGINAL = 'cluster';
var PROP = 'com.snc.samp.oracle.reconlevel';
var BUILD_VERSION = 'sam-oracle-probe-2026.11.10.2';

function log(m) { gs.info('SAMORAPROBE102 ' + m); }

(function run() {
  var p = new GlideRecord('sys_properties');
  if (!p.get('name', PROP)) { log('FAIL property ' + PROP + ' not found'); return; }
  var current = p.getValue('value');
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' current=' + current + ' target=' + LEVEL + ' original=' + ORIGINAL);
  if (current === LEVEL) { log('SKIP already ' + LEVEL); return; }
  if (DRY_RUN) { log('would set ' + PROP + ' from ' + current + ' to ' + LEVEL); return; }
  p.setValue('value', LEVEL);
  p.update();
  log('set ' + PROP + ' to ' + LEVEL);
})();
