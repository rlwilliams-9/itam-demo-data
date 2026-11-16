// 28-reclamation-dropoff-pickup: creates two asset reclamation requests the way a user does on the form, one per method the first
// walk did not cover (drop_off and pick_up; script 21 walked ship). One assigned asset each. Nothing computed is written: the insert
// starts the reclamation flows, which create the reclaim line and its first task. Moving on is done by closing tasks in the UI
// (scripts/ui/ham-flow-ui.mjs). Run as a background script on rlwap4; output goes to syslog (messageSTARTSWITHRECLAIM28).
// requested_by is a choice (asset_manager, manager, user), not a user (see script 21). Idempotent: a request that already covers
// the asset is skipped.
//
// DRY_RUN defaults to true: it only reads and logs the plan. Set it to false to write.
var DRY_RUN = false; // user approved the HAM gaps walk on 2026-10-27; set back to true to re-plan
var BUILD_VERSION = 'ham-2026.10.27.12';
var PLAN = [
  { tag: 'ITD-HW-000013', method: 'drop_off' },
  { tag: 'ITD-HW-000014', method: 'pick_up' }
];
var counts = { created: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('RECLAIM28 ' + m); }
(function () {
  log('start build=' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' host=' + gs.getProperty('instance_name'));
  PLAN.forEach(function (p) {
    var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', p.tag); a.query();
    if (!a.next() || !a.getValue('assigned_to')) { counts.failed++; log('FAIL asset missing or not assigned: ' + p.tag); return; }
    var ex = new GlideRecord('asset_reclamation_request'); ex.addQuery('assets', 'CONTAINS', a.getUniqueValue()); ex.query();
    if (ex.next()) { counts.skipped++; log('skip (exists ' + ex.number + ') ' + p.tag + ' ' + p.method); return; }
    if (DRY_RUN) { counts.created++; log('would create ' + p.method + ' request for ' + p.tag + ' assigned to ' + a.assigned_to.getDisplayValue()); return; }
    var r = new GlideRecord('asset_reclamation_request');
    r.initialize();
    r.requested_by = 'asset_manager'; r.requested_for = a.getValue('assigned_to'); r.assets = a.getUniqueValue();
    r.reclaim_method = p.method; r.reclaim_date = new GlideDateTime().getDate().getValue();
    var id = r.insert();
    if (!id) { counts.failed++; log('FAIL insert ' + p.tag + ' ' + r.getLastErrorMessage()); return; }
    var g = new GlideRecord('asset_reclamation_request'); g.get(id);
    counts.created++;
    log('created ' + g.number + ' method=' + g.getValue('reclaim_method') + ' state=' + g.getValue('state') + ' asset=' + p.tag);
  });
  log('summary: created=' + counts.created + ' skipped=' + counts.skipped + ' failed=' + counts.failed + (DRY_RUN ? ' (dry run, nothing written)' : ''));
})();
