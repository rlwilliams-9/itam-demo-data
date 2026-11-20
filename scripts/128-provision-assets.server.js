// 128-provision-assets (server side): creates the hardware assets a demo build needs, fresh for that build, the way an asset
// manager records an asset by hand on the asset form: model, serial number, cost, purchase date, and the state chosen on the
// form when the asset is entered (In stock / Available in a stockroom, or In use assigned to a user). The platform then
// creates the CI for each asset, as for any new hardware asset. Generalises script 127 (stock top-up), which a build uses only
// when a stockroom is empty; this one always creates the build's own assets, so a build never depends on which demo assets
// happen to be free, retired or already on another order.
//
// Only the state a user picks on the asset form when entering an asset is set, and only on insert. Every later state (reserved,
// pending transfer, pending repair, in maintenance, retired, disposed, lease return) is left to the platform's flows, which
// the recipes then walk through the UI. Existing assets are never updated.
//
// Settings (top-level vars, so a caller can set them):
//   PROVISION_KEY       natural key of this provisioning, for example '<run id>.<item key>'. Each asset gets the marker
//                       purpose:provision <PROVISION_KEY>#<n>; in comments; a re-run with the same key finds the assets it made
//                       and creates nothing new (n = 1..COUNT).
//   COUNT               how many assets to create under the key (1 to 10).
//   MODEL_NUMBER        cmdb_model model_number. When several models share it, the one with the most hardware assets is used
//                       (then the oldest), so a stray duplicate model is not picked.
//   STATE               'in_stock' (In stock / Available, in STOCKROOM_NAME, located at the stockroom) or 'in_use' (In use,
//                       assigned to ASSIGNED_TO, located at the user's location, in the user's department).
//   STOCKROOM_NAME      in_stock only: alm_stockroom name (exactly one must match).
//   ASSIGNED_TO         in_use only: sys_user user_name (active, exactly one).
//   ASSET_FUNCTION      '' or 'loaner' (in_stock only): the asset form's Asset function, which the loaner flow offers from.
//   PURCHASED_DAYS_AGO  purchase date, days before today (0 to 3650). Use an old date for a refresh or disposal candidate, and
//                       a date before the lease start for a leased asset.
//   SERIAL_PREFIX       serial number prefix (2-10 capital letters or digits); the serial is this plus the tag's six digits.
//   DRY_RUN             true lists what it would create and writes nothing.
// Asset tag: the next free ITD-HW- number on the instance (source_tag_convention.md). Cost: the model's cost. Tag:
// comments = source:itam-demo-data;build:<BUILD_VERSION>;purpose:provision <PROVISION_KEY>#<n>;.
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only.
// Output: syslog, message STARTSWITH PROVISION: one line per asset (CREATE / SKIP / WOULD CREATE / FAIL), a verify line,
// and a summary line.
// real-flow: initial-values install_status,substatus,assigned_to,stockroom on insert
var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.11.20.1';
var PROVISION_KEY = 'manual';
var COUNT = 1;
var MODEL_NUMBER = 'LAT-7450';
var STATE = 'in_stock';
var STOCKROOM_NAME = 'San Diego South Warehouse';
var ASSIGNED_TO = '';
var ASSET_FUNCTION = '';
var PURCHASED_DAYS_AGO = 30;
var SERIAL_PREFIX = 'ITDPV';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;

(function () {
  COUNT = Number(COUNT); PURCHASED_DAYS_AGO = Number(PURCHASED_DAYS_AGO); // numbers may arrive quoted
  var counts = { created: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('PROVISION ' + m); }
  function summary(verify) {
    log('summary: ' + (DRY_RUN ? 'would update 0 / would create ' + counts.created : 'created ' + counts.created) + ' / skipped ' + counts.skipped +
      ' / reported ' + counts.reported + ' / failed ' + counts.failed + ' | verify: ' + verify);
  }
  function marker(n) { return 'purpose:provision ' + PROVISION_KEY + '#' + n + ';'; } // the ; keeps #1 from matching #10
  log('start dry_run=' + DRY_RUN + ' build=' + BUILD_VERSION + ' key=' + PROVISION_KEY + ' count=' + COUNT + ' model=' + MODEL_NUMBER +
    ' state=' + STATE + (STATE === 'in_stock' ? ' stockroom=' + STOCKROOM_NAME : ' assigned_to=' + ASSIGNED_TO) + (ASSET_FUNCTION ? ' function=' + ASSET_FUNCTION : ''));

  // Settings and reference data
  var problems = [];
  if (!/^[A-Za-z0-9.\-]{2,80}$/.test(PROVISION_KEY)) problems.push('PROVISION_KEY must be 2-80 letters, digits, dots or dashes');
  if (!(COUNT >= 1 && COUNT <= 10 && Math.floor(COUNT) === COUNT)) problems.push('COUNT must be a whole number from 1 to 10');
  if (STATE !== 'in_stock' && STATE !== 'in_use') problems.push("STATE must be 'in_stock' or 'in_use'");
  if (ASSET_FUNCTION !== '' && ASSET_FUNCTION !== 'loaner') problems.push("ASSET_FUNCTION must be '' or 'loaner'");
  if (ASSET_FUNCTION === 'loaner' && STATE !== 'in_stock') problems.push('a loaner is entered In stock');
  if (!(PURCHASED_DAYS_AGO >= 0 && PURCHASED_DAYS_AGO <= 3650)) problems.push('PURCHASED_DAYS_AGO must be 0 to 3650');
  if (!/^[A-Z0-9]{2,10}$/.test(SERIAL_PREFIX)) problems.push('SERIAL_PREFIX must be 2-10 capital letters or digits');

  var model = null, best = -1;
  var m = new GlideRecord('cmdb_model'); m.addQuery('model_number', MODEL_NUMBER); m.orderBy('sys_created_on'); m.query();
  while (m.next()) {
    var ga = new GlideAggregate('alm_hardware'); ga.addQuery('model', m.getUniqueValue()); ga.addAggregate('COUNT'); ga.query();
    var n = ga.next() ? parseInt(ga.getAggregate('COUNT'), 10) : 0;
    if (n > best) { best = n; model = new GlideRecord('cmdb_model'); model.get(m.getUniqueValue()); }
  }
  if (!model) problems.push('model number ' + MODEL_NUMBER + ' not found');

  var room = null, user = null;
  if (STATE === 'in_stock') {
    var r = new GlideRecord('alm_stockroom'); r.addQuery('name', STOCKROOM_NAME); r.query();
    if (r.getRowCount() === 1 && r.next()) room = r; else problems.push('stockroom ' + STOCKROOM_NAME + ': want exactly one');
  } else {
    var u = new GlideRecord('sys_user'); u.addQuery('user_name', ASSIGNED_TO); u.addQuery('active', true); u.query();
    if (u.getRowCount() === 1 && u.next()) user = u; else problems.push('user ' + ASSIGNED_TO + ': want exactly one active user');
  }
  if (problems.length) { counts.failed += problems.length; for (var p = 0; p < problems.length; p++) log('FAIL ' + problems[p]); summary('NOT RUN'); return; }

  var bought = new GlideDateTime(); bought.addDaysLocalTime(-PURCHASED_DAYS_AGO);
  var category = model.getValue('cmdb_model_category') ? model.getValue('cmdb_model_category').split(',')[0] : '';
  var nextTag = null; // dry run: count up from the next free tag without inserting

  for (var i = 1; i <= COUNT; i++) {
    var mine = new GlideRecord('alm_hardware'); mine.addQuery('comments', 'CONTAINS', marker(i)); mine.query();
    if (mine.next()) { counts.skipped++; log('SKIP ' + mine.getValue('asset_tag') + ' already made for ' + PROVISION_KEY + '#' + i); continue; }
    var seq;
    if (nextTag === null || !DRY_RUN) {
      var top = new GlideRecord('alm_asset');
      top.addQuery('asset_tag', 'STARTSWITH', 'ITD-HW-'); top.orderByDesc('asset_tag'); top.setLimit(1); top.query();
      seq = top.next() ? parseInt(top.getValue('asset_tag').substring(7), 10) + 1 : 1;
    } else seq = nextTag;
    nextTag = seq + 1;
    var digits = ('000000' + seq).slice(-6);
    var tag = 'ITD-HW-' + digits;
    var where = STATE === 'in_stock' ? 'In stock / Available in ' + STOCKROOM_NAME : 'In use, assigned to ' + ASSIGNED_TO;
    if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + tag + ' ' + model.getDisplayValue() + ', ' + where + (ASSET_FUNCTION ? ', ' + ASSET_FUNCTION : '') + ', serial ' + SERIAL_PREFIX + digits); continue; }
    var a = new GlideRecord('alm_hardware');
    a.initialize();
    a.setValue('asset_tag', tag);
    a.setValue('model', model.getUniqueValue());
    a.setValue('model_category', category);
    a.setValue('quantity', 1);
    a.setValue('serial_number', SERIAL_PREFIX + digits);
    if (model.getValue('cost')) a.setValue('cost', model.getValue('cost'));
    a.setValue('purchase_date', bought.getLocalDate().getValue());
    if (STATE === 'in_stock') {
      a.setValue('install_status', 6);
      a.setValue('substatus', 'available');
      a.setValue('stockroom', room.getUniqueValue());
      a.setValue('location', room.getValue('location'));
      if (ASSET_FUNCTION) a.setValue('asset_function', ASSET_FUNCTION);
    } else {
      a.setValue('install_status', 1);
      a.setValue('assigned_to', user.getUniqueValue());
      a.setValue('location', user.getValue('location'));
      a.setValue('department', user.getValue('department'));
    }
    a.setValue('comments', TAG + ';' + marker(i));
    if (a.insert()) { counts.created++; log('CREATE ' + tag + ' ' + model.getDisplayValue() + ', ' + where + ' (' + PROVISION_KEY + '#' + i + ')'); }
    else { counts.failed++; log('FAIL insert of ' + tag); }
  }

  // Verify: exactly one asset per marker, in the state it was entered with or a later one the platform set.
  var ok = true, found = 0;
  for (var k = 1; k <= COUNT; k++) {
    var v = new GlideRecord('alm_hardware'); v.addQuery('comments', 'CONTAINS', marker(k)); v.query();
    var c = v.getRowCount(); found += c;
    if (c > 1 || (!DRY_RUN && c !== 1)) ok = false;
  }
  log('verify: assets under ' + PROVISION_KEY + '=' + found + ' of ' + COUNT);
  summary(ok ? 'PASS' : 'FAIL');
})();
