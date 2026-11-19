// 127-stock-top-up: adds one hardware asset of a model to a stockroom, In stock / Available, the way an asset manager adds
// stock by hand on the asset form (as script 02 does for the demo set). Use it when a catalog order's sourcing path has no
// stock: the Sourcing page in Hardware Asset Workspace disables Consume when the requester's stockroom has no available unit
// of the model, and Transfer when no inbound distribution-channel stockroom has one (HAM_stage_ladders.md, "Standard Hardware
// Asset Request"). The platform then creates the CI for the asset, as for any new hardware asset.
//
// Settings (top-level vars, so a caller can set them):
//   MODEL_SYS_ID     cmdb_model sys_id of the unit to add (the catalog item's model).
//   STOCKROOM_NAME   alm_stockroom name to put it in (exactly one must match).
//   TOP_UP_KEY       natural key of this top-up, for example '<run id>.<order key>'. Written into comments; a re-run with the same
//                    key finds the asset it made and creates nothing.
//   ONLY_IF_EMPTY    true: create nothing when the stockroom already has an available unit of the model (reported as skipped).
//   SERIAL_PREFIX    serial number prefix; the serial is this plus the new tag's six digits.
//   DRY_RUN          true lists what it would create and writes nothing.
// Asset tag: the next free ITD-HW- number on the instance (source_tag_convention.md). Cost: the model's cost. Location: the
// stockroom's location. Tag: comments = source:itam-demo-data;build:<BUILD_VERSION>;purpose:stock top-up <TOP_UP_KEY>.
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only.
// Output: syslog, message STARTSWITH STOCKTOPUP: one line per action, a verify line, and a summary line.
// The new asset's state is chosen on insert, as on the asset form (a new asset defaults to In use); the script updates nothing.
// real-flow: initial-values install_status,substatus on insert
var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.11.19.1';
var MODEL_SYS_ID = '';
var STOCKROOM_NAME = 'Southern California Warehouse';
var TOP_UP_KEY = 'manual';
var ONLY_IF_EMPTY = true;
var SERIAL_PREFIX = 'ITDTU';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;

(function () {
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('STOCKTOPUP ' + m); }
  function summary(verify) {
    log('summary: ' + (DRY_RUN ? 'would create ' + counts.created : 'created ' + counts.created) + ' / skipped ' + counts.skipped +
      ' / reported ' + counts.reported + ' / failed ' + counts.failed + ' | verify: ' + verify);
  }
  var marker = 'purpose:stock top-up ' + TOP_UP_KEY;
  log('start dry_run=' + DRY_RUN + ' build=' + BUILD_VERSION + ' key=' + TOP_UP_KEY + ' model=' + MODEL_SYS_ID + ' stockroom=' + STOCKROOM_NAME);

  var model = new GlideRecord('cmdb_model');
  var room = new GlideRecord('alm_stockroom');
  var problems = [];
  if (!MODEL_SYS_ID || !model.get(MODEL_SYS_ID)) problems.push('model ' + MODEL_SYS_ID + ' not found');
  room.addQuery('name', STOCKROOM_NAME); room.query();
  if (room.getRowCount() !== 1 || !room.next()) problems.push('stockroom ' + STOCKROOM_NAME + ': want exactly one');
  if (!/^[A-Z0-9]{2,10}$/.test(SERIAL_PREFIX)) problems.push('SERIAL_PREFIX must be 2-10 capital letters or digits');
  if (problems.length) { counts.failed++; log('FAIL ' + problems.join('; ')); summary('FAIL'); return; }

  // Idempotent: the asset this key made before.
  var mine = new GlideRecord('alm_hardware');
  mine.addQuery('comments', 'CONTAINS', marker); mine.query();
  if (mine.next()) {
    counts.skipped++;
    log('SKIP ' + mine.getValue('asset_tag') + ' already made for ' + TOP_UP_KEY);
  } else {
    var have = new GlideRecord('alm_hardware');
    have.addQuery('model', MODEL_SYS_ID); have.addQuery('stockroom', room.getUniqueValue());
    have.addQuery('install_status', 6); have.addQuery('substatus', 'available'); have.query();
    if (ONLY_IF_EMPTY && have.getRowCount() > 0) {
      counts.skipped++;
      log('SKIP ' + STOCKROOM_NAME + ' already has ' + have.getRowCount() + ' available unit(s) of ' + model.getDisplayValue());
    } else {
      // Next free ITD-HW- tag.
      var top = new GlideRecord('alm_asset');
      top.addQuery('asset_tag', 'STARTSWITH', 'ITD-HW-'); top.orderByDesc('asset_tag'); top.setLimit(1); top.query();
      var next = top.next() ? parseInt(top.getValue('asset_tag').substring(7), 10) + 1 : 1;
      var digits = ('000000' + next).slice(-6);
      var tag = 'ITD-HW-' + digits;
      if (DRY_RUN) {
        counts.created++;
        log('WOULD CREATE ' + tag + ' ' + model.getDisplayValue() + ' in ' + STOCKROOM_NAME + ', In stock / Available, serial ' + SERIAL_PREFIX + digits);
      } else {
        var a = new GlideRecord('alm_hardware');
        a.initialize();
        a.setValue('asset_tag', tag);
        a.setValue('model', MODEL_SYS_ID);
        a.setValue('model_category', model.getValue('cmdb_model_category') ? model.getValue('cmdb_model_category').split(',')[0] : '');
        a.setValue('quantity', 1);
        a.setValue('serial_number', SERIAL_PREFIX + digits);
        a.setValue('install_status', 6);
        a.setValue('substatus', 'available');
        a.setValue('stockroom', room.getUniqueValue());
        a.setValue('location', room.getValue('location'));
        if (model.getValue('cost')) a.setValue('cost', model.getValue('cost'));
        a.setValue('purchase_date', new GlideDate().getValue());
        a.setValue('comments', TAG + ';' + marker);
        if (a.insert()) { counts.created++; log('CREATE ' + tag + ' ' + model.getDisplayValue() + ' in ' + STOCKROOM_NAME); }
        else { counts.failed++; log('FAIL insert of ' + tag); }
      }
    }
  }

  // Verify: the stockroom has an available unit of the model, and at most one asset carries this key.
  var v = new GlideRecord('alm_hardware');
  v.addQuery('model', MODEL_SYS_ID); v.addQuery('stockroom', room.getUniqueValue());
  v.addQuery('install_status', 6); v.addQuery('substatus', 'available'); v.query();
  var keyed = new GlideRecord('alm_hardware'); keyed.addQuery('comments', 'CONTAINS', marker); keyed.query();
  var ok = (DRY_RUN || v.getRowCount() > 0) && keyed.getRowCount() <= 1;
  log('verify: available in ' + STOCKROOM_NAME + '=' + v.getRowCount() + ', assets with this key=' + keyed.getRowCount());
  summary(ok ? 'PASS' : 'FAIL');
})();
