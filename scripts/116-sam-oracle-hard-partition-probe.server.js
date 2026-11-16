// 116-sam-oracle-hard-partition-probe (server side): RUNG E, hard partitioning, first probe. Question: does the Oracle partitioning method
//   recorded for a database server change Enterprise Per Processor consumption? The GLAS overview row carries field partitioning_method
//   (cmdb_ci_ora_lms_overview, empty on all six stand-in rows). Probe target: ORCLPRB6 on ITD-ORA-LNX06 (1 socket x 4 cores, Enterprise,
//   Per Processor install 996c4ec9...), which holds no allocation of its own and is a probe record only.
//   STAND-IN, NOT THE REAL FLOW: the value comes from the Oracle GLAS collector, which is not on this instance (see script 110). The value
//   "Hard" is a probe value; the platform's accepted spelling is UNVERIFIED. Only partitioning_method is written, on the existing stand-in row.
//   Read after the run: the Enterprise Per Processor position (model 499d6f0b...) and rights_consumed, with two reconciliation passes
//   run by scripts/ui/sam-execute-job-ui.mjs (the operator's step, not run here).
//   Positions b22912c5 and f63c009f are read only and not written by this script.
// Background script via SN-Execute-Background-Script. Output: syslog messageSTARTSWITHSAMORAPROBE116.
// Idempotent: the overview row is found by name; if partitioning_method already equals the value it is skipped. DRY_RUN defaults to true.

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.5';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';probe:E-HARD-PART';
var INSTANCE = 'ORCLPRB6';
var VALUE = 'Hard';

function log(m) { gs.info('SAMORAPROBE116 ' + m); }

(function run() {
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' instance=' + INSTANCE + ' partitioning_method=' + VALUE);
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  var ov = new GlideRecord('cmdb_ci_ora_lms_overview');
  ov.addQuery('name', INSTANCE); ov.setLimit(1); ov.query();
  if (!ov.next()) { counts.failed++; log('FAIL overview row for ' + INSTANCE + ' not found'); log('SUMMARY ' + JSON.stringify(counts)); return; }
  var cur = ov.getValue('partitioning_method') || '';
  if (cur === VALUE) { counts.skipped++; log('SKIP already ' + VALUE); }
  else {
    log((DRY_RUN ? 'would set' : 'set') + ' partitioning_method on ' + ov.getUniqueValue() + ' from "' + cur + '" to "' + VALUE + '"');
    if (DRY_RUN) counts.updated++;
    else {
      ov.setValue('partitioning_method', VALUE);
      ov.update();
      counts.updated++;
    }
  }
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'SUMMARY ' + JSON.stringify(counts));
})();

(function verify() {
  var ov = new GlideRecord('cmdb_ci_ora_lms_overview');
  ov.addQuery('name', INSTANCE); ov.setLimit(1); ov.query();
  var ok = ov.next() && ov.getValue('partitioning_method') === VALUE;
  log('VERIFY ' + INSTANCE + ' partitioning_method="' + (ov.getValue('partitioning_method') || '') + '" expected "' + VALUE + '" -> ' +
      (ok ? 'PASS' : (DRY_RUN ? 'PENDING (dry run, nothing written)' : 'MISMATCH')));
})();
