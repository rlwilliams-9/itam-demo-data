// 08-activate-contracts (server side): takes the draft contracts from script 08 through the real approval path.
// REST cannot do this: state and substate are read-only in the dictionary, so a PATCH is discarded (HTTP 200, nothing
// changes). This runs the same steps as the "Submit For Review" UI action and the approver, as a background script (global scope,
// executed through the MCP SN-Execute-Background-Script tool, sys_trigger method). Output goes to syslog; read it with:
// messageSTARTSWITHACTCTR and the last hour. Script 08 (.mjs) sets the approver, creates the rows and verifies over REST.
//
// Steps per contract, as verified by hand on CNTR0010001 on 2026-10-26: approver is Beth Anglin; set substate=under_review
// (the rule "Create Approval Record" then starts the approval flow and a sysapproval_approver row appears as requested);
// approve that row; the condition checks then set the contract active when today is inside starts..ends.
//
// DRY_RUN defaults to true. Set it to false to write (only on the target instance, rlwap4, and only when the user has said so).
// Idempotent: a contract that is already active is skipped.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.26.3';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var APPROVER_NAME = 'Beth Anglin';
var NUMBERS = ['ITD-CTR-WAR-001', 'ITD-CTR-MNT-001', 'ITD-CTR-MNT-002', 'ITD-CTR-LSE-001'];

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('ACTCTR ' + m); }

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
    if (after.getValue('state') === 'active') { counts.updated++; log('OK ' + NUMBERS[i] + ' is active'); }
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
