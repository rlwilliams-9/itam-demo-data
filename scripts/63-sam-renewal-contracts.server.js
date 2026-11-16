// 63-sam-renewal-contracts (server side): takes the three Adobe draft contracts from script 63 (.mjs) through the real
// approval path. REST cannot do this: state and substate are read-only in the dictionary. This runs the same steps as the
// "Submit For Review" UI action and the approver, as a background script (global scope, run through the MCP
// SN-Execute-Background-Script tool). Output goes to syslog; read it with messageSTARTSWITHRNWCTR and an absolute
// sys_created_on>= time. Same method as scripts/08-activate-contracts.server.js (verified 2026-10-27).
//
// Per contract: approver is Beth Anglin; set substate=under_review (the rule "Create Approval Record" starts the approval
// flow and a sysapproval_approver row appears as requested); approve that row; the condition checks then set the contract
// active when today is inside starts..ends.
//
// DRY_RUN defaults to true. Set it to false only on the target instance, rlwap4, and only when the user has said so.
// Idempotent: a contract already active is skipped. Only draft contracts are touched. ES3 style (no const, arrows, templates).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.10.29.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var APPROVER_NAME = 'Beth Anglin';
var NUMBERS = ['ITD-CTR-SAM-SWL-001', 'ITD-CTR-SAM-MNT-001', 'ITD-CTR-SAM-SUB-001'];

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('RNWCTR ' + m); }

function waitForApproval(contractId) {
  for (var i = 0; i < 6; i++) {
    var ap = new GlideRecord('sysapproval_approver');
    ap.addQuery('document_id', contractId);
    ap.addQuery('state', 'requested');
    ap.setLimit(1);
    ap.query();
    if (ap.next()) return ap;
    gs.sleep(2000);
  }
  return null;
}

try {
  log('start dry_run=' + DRY_RUN + ' instance=' + gs.getProperty('instance_name') + ' build=' + BUILD_VERSION);
  var beth = new GlideRecord('sys_user');
  beth.addQuery('name', APPROVER_NAME);
  beth.addQuery('active', 'true');
  beth.query();
  if (beth.getRowCount() !== 1 || !beth.next()) throw 'expected exactly one active user named ' + APPROVER_NAME;

  for (var i = 0; i < NUMBERS.length; i++) {
    var ct = new GlideRecord('ast_contract');
    ct.addQuery('vendor_contract', NUMBERS[i]);
    ct.setLimit(1);
    ct.query();
    if (!ct.next()) { counts.failed++; log('FAIL ' + NUMBERS[i] + ': contract not found'); continue; }
    var id = ct.getUniqueValue();
    if (ct.getValue('state') === 'active') { counts.skipped++; log('SKIP ' + NUMBERS[i] + ': already active'); continue; }
    if (ct.getValue('state') !== 'draft') { counts.failed++; log('FAIL ' + NUMBERS[i] + ': state is ' + ct.getValue('state') + ', expected draft'); continue; }

    var cov = new GlideRecord('clm_m2m_contract_asset');
    cov.addQuery('contract', id);
    cov.query();
    if (cov.getRowCount() < 1) { counts.failed++; log('FAIL ' + NUMBERS[i] + ': no coverage row; run script 63 (.mjs) first'); continue; }

    log((DRY_RUN ? 'WOULD ACTIVATE ' : 'ACTIVATE ') + NUMBERS[i] + ': approver ' + APPROVER_NAME + ', submit for review, approve (now ' + ct.getValue('state') + '/' + ct.getValue('substate') + ')');
    if (DRY_RUN) { counts.updated++; continue; }

    if (ct.getValue('approver') !== beth.getUniqueValue()) ct.setValue('approver', beth.getUniqueValue());
    if (ct.getValue('substate') !== 'under_review') ct.setValue('substate', 'under_review');
    ct.update();

    var ap = waitForApproval(id);
    if (!ap) { counts.failed++; log('FAIL ' + NUMBERS[i] + ': no approval record appeared after submit for review'); continue; }
    ap.setValue('state', 'approved');
    ap.setValue('comments', TAG + ';approved by the build script');
    ap.update();

    var after = new GlideRecord('ast_contract');
    after.get(id);
    if (after.getValue('state') === 'active') { counts.updated++; log('OK ' + NUMBERS[i] + ' is active (substate ' + (after.getValue('substate') || 'empty') + ')'); }
    else { counts.failed++; log('FAIL ' + NUMBERS[i] + ': state is ' + after.getValue('state') + '/' + after.getValue('substate') + ' after approval'); }
  }

  // verify (read-only)
  var bad = [];
  for (var v = 0; v < NUMBERS.length; v++) {
    var vc = new GlideRecord('ast_contract');
    vc.addQuery('vendor_contract', NUMBERS[v]);
    vc.setLimit(1);
    vc.query();
    if (!vc.next()) { bad.push(NUMBERS[v] + ' missing'); continue; }
    if (vc.getValue('state') !== 'active') bad.push(NUMBERS[v] + ' state ' + vc.getValue('state') + '/' + vc.getValue('substate'));
  }
  for (var b = 0; b < bad.length; b++) log('verify problem: ' + bad[b]);
  log('summary: updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed +
      ' | verify: ' + (!bad.length ? 'PASS' : (DRY_RUN ? 'NOT YET BUILT (dry run, ' + bad.length + ' differences)' : 'FAIL')));
} catch (err) {
  log('ERROR ' + err);
}
