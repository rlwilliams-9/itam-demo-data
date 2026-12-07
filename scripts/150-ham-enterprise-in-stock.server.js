// 150-ham-enterprise-in-stock (server side): stocks the California stockrooms with the repo's newer models, entered the way
// an asset manager receives stock on the asset form: model, serial, cost, purchase date, warranty, In stock, stockroom,
// and the substate picked on the form at entry. Most are Available; some are entered Defective, Pending repair or Pending
// disposal (the user's choice, 2026-12-07: set as form-entered initial values). Substates the platform's flows produce
// (Reserved, Pre-allocated, Pending transfer) are never set here. The platform creates the CI; this script renames and
// tags it as script 03 does. Pattern: script 128. Existing assets are never updated.
//
// Purchase dates: Available 15-195 days ago; Defective / Pending repair 200-620 days ago; Pending disposal 1150-1310 days
// ago (past the 36-month useful life). Warranty: purchase + 3 years (5 for network gear).
// Natural key: comments marker purpose:ent-stock <line key>#<n>; where line key = <room key>.<model number>.<substate>.
//
// real-flow: initial-values install_status,substatus,stockroom on insert. Verified on the live run (2026-12-07): the
// platform kept every entered substate (available, defective, pending_repair, pending_disposal). The verify step still
// reports any asset whose substate the platform changed.
//
// Runs as: background script through the MCP SN-Execute-Background-Script tool (system context). ES5 only.
// Output: syslog, message STARTSWITH ENTSTOCK. Keep `var DRY_RUN` and `var LIMIT` as top-level lines (LIMIT 0 = no cap).

var DRY_RUN = true;
var LIMIT = 0;
var BUILD_VERSION = 'ham-2026.12.07.2';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var ROOMS = {
  SOCAL: 'Southern California Warehouse', SDS: 'San Diego South Warehouse', SF: 'San Francisco Warehouse', SM: 'Santa Monica Warehouse',
  SDN: 'San Diego North - Pickup/Dropoff', SDNC: 'San Diego North Central - Pickup/Dropoff', SDSP: 'San Diego South - Pickup/Dropoff',
  SDSC: 'San Diego South Central - Pickup/Dropoff', SDB: 'San Diego Border - Pickup/Dropoff'
};
// [room key, model number, count, substate]
var LINES = [
  ['SOCAL', 'PC14250', 8, 'available'], ['SOCAL', 'PC14250', 2, 'defective'],
  ['SOCAL', 'MBA13-M4', 9, 'available'], ['SOCAL', 'MBA13-M4', 1, 'pending_repair'],
  ['SOCAL', 'LAT-7450', 3, 'available'], ['SOCAL', 'LAT-7450', 3, 'pending_disposal'],
  ['SOCAL', 'MBP14-M4', 3, 'available'], ['SOCAL', 'MBP14-M4', 1, 'pending_repair'],
  ['SOCAL', 'OPT-7020-MFF', 4, 'available'],
  ['SOCAL', 'C9300X-48HX', 2, 'available'],
  ['SOCAL', 'CW9172I', 3, 'available'], ['SOCAL', 'CW9172I', 1, 'defective'],
  ['SDS', 'PC14250', 5, 'available'], ['SDS', 'PC14250', 1, 'pending_repair'],
  ['SDS', 'MBA13-M4', 4, 'available'],
  ['SDS', 'T14-G5', 2, 'available'], ['SDS', 'T14-G5', 2, 'pending_disposal'],
  ['SDS', 'EB-840-G11', 2, 'available'], ['SDS', 'EB-840-G11', 1, 'defective'],
  ['SDS', 'MACMINI-M4', 3, 'available'],
  ['SF', 'MBP14-M4', 4, 'available'], ['SF', 'MBP14-M4', 1, 'defective'],
  ['SF', 'MBP16-M4', 2, 'available'], ['SF', 'MBP16-M4', 1, 'pending_repair'],
  ['SF', 'MBA15-M4', 3, 'available'],
  ['SF', 'PW514260', 1, 'available'], ['SF', 'PW514260', 1, 'defective'],
  ['SF', 'C9350-48HX', 2, 'available'],
  ['SM', 'MBA13-M4', 4, 'available'], ['SM', 'MBA13-M4', 1, 'defective'],
  ['SM', 'PC16250', 3, 'available'], ['SM', 'PC16250', 1, 'pending_repair'],
  ['SM', 'PC14250', 3, 'available'], ['SM', 'PC14250', 1, 'defective'],
  ['SM', 'CW9172I', 1, 'available'], ['SM', 'CW9172I', 1, 'pending_repair'],
  ['SDN', 'PC14250', 1, 'available'], ['SDN', 'MBA13-M4', 1, 'available'],
  ['SDNC', 'PC14250', 1, 'available'], ['SDNC', 'MBA13-M4', 1, 'available'],
  ['SDSP', 'PC14250', 1, 'available'], ['SDSP', 'MBA13-M4', 1, 'available'],
  ['SDSC', 'PC14250', 1, 'available'], ['SDSC', 'MBA13-M4', 1, 'available'],
  ['SDB', 'PC14250', 1, 'available'], ['SDB', 'MBA13-M4', 1, 'pending_repair']
];
var NETWORK = { 'C9300X-48HX': 1, 'C9350-48HX': 1, 'CW9172I': 1 };
var DESKTOP = { 'OPT-7020-MFF': 1, 'MACMINI-M4': 1 };

(function () {
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  function log(m) { gs.info('ENTSTOCK ' + m); }
  log('start build=' + BUILD_VERSION + ' dry_run=' + DRY_RUN + ' limit=' + LIMIT);

  var problems = [], rooms = {}, models = {};
  for (var rk in ROOMS) {
    var r = new GlideRecord('alm_stockroom'); r.addQuery('name', ROOMS[rk]); r.query();
    if (r.getRowCount() === 1 && r.next()) rooms[rk] = { id: r.getUniqueValue(), loc: r.getValue('location') };
    else problems.push('stockroom ' + ROOMS[rk] + ': want exactly one');
  }
  var subs = {};
  LINES.forEach(function (l) { subs[l[3]] = 1; });
  for (var sv in subs) {
    var ch = new GlideRecord('sys_choice'); ch.addQuery('name', 'alm_asset'); ch.addQuery('element', 'substatus'); ch.addQuery('value', sv); ch.setLimit(1); ch.query();
    if (!ch.hasNext()) problems.push('substatus choice ' + sv + ' not found on alm_asset');
  }
  LINES.forEach(function (l) {
    if (models.hasOwnProperty(l[1])) return;
    var best = null, top = -1, m = new GlideRecord('cmdb_model');
    m.addQuery('model_number', l[1]); m.orderBy('sys_created_on'); m.query();
    while (m.next()) {
      var ga = new GlideAggregate('alm_hardware'); ga.addQuery('model', m.getUniqueValue()); ga.addAggregate('COUNT'); ga.query();
      var n = ga.next() ? parseInt(ga.getAggregate('COUNT'), 10) : 0;
      if (n > top) { top = n; best = { id: m.getUniqueValue(), name: m.getDisplayValue(), cost: m.getValue('cost'), cat: (m.getValue('cmdb_model_category') || '').split(',')[0] }; }
    }
    if (!best) problems.push('model number ' + l[1] + ' not found');
    models[l[1]] = best;
  });
  if (problems.length) { problems.forEach(function (p) { log('FAIL ' + p); }); log('summary: NOT RUN | verify: NOT RUN'); return; }

  var nextSeq = null;
  function seq() {
    if (nextSeq === null || !DRY_RUN) {
      var top = new GlideRecord('alm_asset'); top.addQuery('asset_tag', 'STARTSWITH', 'ITD-HW-'); top.orderByDesc('asset_tag'); top.setLimit(1); top.query();
      nextSeq = top.next() ? parseInt(top.getValue('asset_tag').substring(7), 10) + 1 : 1;
    }
    return nextSeq++;
  }
  function pad(n) { return ('000000' + n).slice(-6); }
  function marker(l, n) { return 'purpose:ent-stock ' + l[0] + '.' + l[1] + '.' + l[3] + '#' + n + ';'; }
  function age(sub, i) {
    if (sub === 'pending_disposal') return 1150 + (i * 37) % 160;
    if (sub === 'available') return 15 + (i * 29) % 180;
    return 200 + (i * 41) % 420;
  }

  var made = 0, idx = 0, planned = 0, bySub = {};
  LINES.forEach(function (l) {
    var mdl = models[l[1]], room = rooms[l[0]];
    var code = NETWORK[l[1]] ? 'NW' : DESKTOP[l[1]] ? 'DT' : 'LT';
    for (var n = 1; n <= l[2]; n++) {
      idx++; planned++; bySub[l[3]] = (bySub[l[3]] || 0) + 1;
      var have = new GlideRecord('alm_hardware'); have.addQuery('comments', 'CONTAINS', marker(l, n)); have.setLimit(1); have.query();
      if (have.next()) { counts.skipped++; log('SKIP ' + have.getValue('asset_tag') + ' ' + marker(l, n) + ' exists'); continue; }
      if (LIMIT && made >= LIMIT) { counts.skipped++; continue; }
      made++;
      var s = seq(), tag = 'ITD-HW-' + pad(s), ci = 'ITD-' + code + '-' + pad(s);
      var bought = new GlideDateTime(); bought.addDaysLocalTime(-age(l[3], idx));
      var warranty = new GlideDateTime(bought); warranty.addYearsLocalTime(NETWORK[l[1]] ? 5 : 3);
      var label = tag + ' ' + mdl.name + ' In stock/' + l[3] + ' in ' + ROOMS[l[0]] + ' (bought ' + bought.getLocalDate() + ')';
      if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + label + ', CI ' + ci); continue; }
      var a = new GlideRecord('alm_hardware'); a.initialize();
      a.setValue('asset_tag', tag); a.setValue('model', mdl.id); a.setValue('model_category', mdl.cat); a.setValue('quantity', 1);
      a.setValue('serial_number', 'ITD' + code + pad(s)); if (mdl.cost) a.setValue('cost', mdl.cost);
      a.setValue('purchase_date', bought.getLocalDate().getValue()); a.setValue('warranty_expiration', warranty.getLocalDate().getValue());
      a.setValue('install_status', 6); a.setValue('substatus', l[3]); a.setValue('stockroom', room.id); a.setValue('location', room.loc);
      a.setValue('comments', TAG + ';' + marker(l, n));
      var id = a.insert();
      if (!id) { counts.failed++; log('FAIL insert ' + label); continue; }
      counts.created++;
      var back = new GlideRecord('alm_hardware'); back.get(id);
      var c = new GlideRecord('cmdb_ci');
      if (back.getValue('ci') && c.get(back.getValue('ci'))) {
        c.setValue('name', ci); c.setValue('serial_number', 'ITD' + code + pad(s)); c.setValue('comments', TAG); c.update();
        log('CREATE ' + label + ', CI ' + ci + (back.getValue('substatus') !== l[3] ? ' SUBSTATE NOW ' + back.getValue('substatus') : ''));
      } else log('CREATE ' + label + ', CI NOT YET CREATED by the platform (re-run verify)');
    }
  });
  var mix = []; for (var k in bySub) mix.push(k + ' ' + bySub[k]);
  log('plan: ' + planned + ' assets (' + mix.join(', ') + ')');

  // Verify (read-only): one asset per marker; In stock in its room with the entered substate; CI linked and tagged.
  var bad = [], found = 0;
  LINES.forEach(function (l) {
    for (var n = 1; n <= l[2]; n++) {
      var v = new GlideRecord('alm_hardware'); v.addQuery('comments', 'CONTAINS', marker(l, n)); v.query();
      var cnt = v.getRowCount(); found += cnt;
      if (cnt > 1) bad.push(marker(l, n) + ' x' + cnt);
      if (cnt === 1 && v.next()) {
        if (v.getValue('install_status') !== '6' || v.getValue('substatus') !== l[3]) bad.push(v.getValue('asset_tag') + ' is ' + v.getDisplayValue('install_status') + '/' + v.getValue('substatus') + ', entered ' + l[3]);
        if (!v.getValue('ci') || String(v.ci.comments).indexOf('source:itam-demo-data') !== 0) bad.push(v.getValue('asset_tag') + ' CI missing or untagged');
      }
    }
  });
  var verify = DRY_RUN ? 'DRY (existing ' + found + ' of ' + planned + ')'
    : (found === planned && !bad.length ? 'PASS' : 'FAIL ' + found + '/' + planned + (bad.length ? ' ' + bad.slice(0, 10).join('; ') : ''));
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / updated 0 / skipped ' + counts.skipped +
    ' / failed ' + counts.failed + ' | verify: ' + verify);
})();
