// 159-standard-stockrooms (server side): the three San Diego region stockrooms of the standard demo set, their settings and who supplies
// whom (reference/use-cases/ITAM_standard_demo_set.md). Run it after scripts 157 (addresses) and 158 (Don Goodliffe).
//
// What it does:
//   - Southern California Warehouse (hub): at 615 North Bush Street, managed by Don Goodliffe.
//   - San Diego South Warehouse (branch): at 815 E Street, where the people are. A stockroom supplies people at its own address, so this is
//     the one that serves them. Its manager is kept; Don Goodliffe is used only where it has none.
//   - San Diego South Central - Pickup/Dropoff: at 650 Dennery Road. Its manager is kept as it is.
//   - Auto-consume, Auto-transfer and Auto-purchase on for the two warehouses: the switches the AI agents need to source a request.
//   - Distribution channels (inbound), so a request can be sourced by transfer: the hub supplies the branch (rank 1); the branch (rank 1)
//     and the hub (rank 2) supply the pickup point. The same rows as script 26, limited to these three stockrooms.
// Other stockrooms are not touched. A stockroom that is missing is added. A value that differs is changed, and the log keeps the old one.
// Changing a stockroom's address also moves the assets stocked in it: the platform's rule "Update asset location on location change".
// All of it is what a user types on the stockroom form; no flow, state or stage is involved.
//
// Natural keys: stockroom name; base stockroom + channel stockroom + inbound. Idempotent. No deletes. ES5 only.
// Tag: neither table keeps one (source_tag_convention.md); rows are found by name. A stockroom this script adds has the tag in Description.
// Background script, global scope (Demo Builder, or the MCP SN-Execute-Background-Script tool). Output: syslog, messageSTARTSWITHSTDROOM.
// DRY_RUN defaults to true: it only reads and logs. It changes base stockrooms, so a live run needs the user's confirmation.
// UNVERIFIED: written 2026-12-30; tested against an in-memory stand-in only, not run on an instance.

var DRY_RUN = true;
var BUILD_VERSION = 'std-2026.12.30.1';
var MANAGER = 'don.goodliffe';
// manager: 'set' = always MANAGER, 'if empty' = only where there is none, '' = leave it
var ROOMS = [
  { name: 'Southern California Warehouse', type: 'Central Warehouse', place: '615 North Bush Street, Santa Ana,CA', manager: 'set', auto: true },
  { name: 'San Diego South Warehouse', type: 'Warehouse', place: '815 E Street, San Diego,CA', manager: 'if empty', auto: true },
  { name: 'San Diego South Central - Pickup/Dropoff', type: 'PUDO', place: '650 Dennery Road #102, San Diego,CA', manager: '', auto: false }
];
var AUTO = [['auto_consume', 'Auto-consume'], ['auto_transfer', 'Auto-transfer'], ['auto_purchase', 'Auto-purchase']];
// [receives, supplies, rank]
var CHANNELS = [
  ['San Diego South Warehouse', 'Southern California Warehouse', 1],
  ['San Diego South Central - Pickup/Dropoff', 'San Diego South Warehouse', 1],
  ['San Diego South Central - Pickup/Dropoff', 'Southern California Warehouse', 2]
];

(function () {
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('STDROOM ' + m); }
  function fail(m) { counts.failed++; log('FAIL ' + m); }
  function verb(add) { return add ? (DRY_RUN ? 'WOULD ADD ' : 'ADDED ') : (DRY_RUN ? 'WOULD CHANGE ' : 'CHANGED '); }
  function on(v) { return v == '1' || v == 'true'; }
  function find(table, field, value) {
    var g = new GlideRecord(table);
    g.addQuery(field, value);
    g.orderBy('sys_created_on');
    g.setLimit(1);
    g.query();
    return g.next() ? g : null;
  }
  function nameOf(table, id) {
    if (!id) return 'blank';
    var g = new GlideRecord(table);
    return g.get(id) ? '"' + g.getValue('name') + '"' : 'a record that no longer exists';
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' user=' + gs.getUserName());
  var boss = find('sys_user', 'user_name', MANAGER), bossId = boss ? boss.getUniqueValue() : null, bossName = boss ? boss.getValue('name') : MANAGER;
  if (!boss) { counts.reported++; log('REPORT ' + MANAGER + ' is not on this instance (run script 158 first), so no stockroom manager was set'); }

  var ids = {}, i, j;
  for (i = 0; i < ROOMS.length; i++) {
    var r = ROOMS[i], place = find('cmn_location', 'name', r.place), g = find('alm_stockroom', 'name', r.name);
    if (!place) { fail('stockroom ' + r.name + ': address ' + r.place + ' is not on this instance (run script 157 first)'); if (g) ids[r.name] = g.getUniqueValue(); continue; }
    if (!g) {
      var type = find('alm_stockroom_type', 'name', r.type);
      if (DRY_RUN) { counts.created++; ids[r.name] = 'new:' + r.name; log('WOULD ADD stockroom ' + r.name); continue; }
      g = new GlideRecord('alm_stockroom');
      g.initialize();
      g.setValue('name', r.name);
      g.setValue('location', place.getUniqueValue());
      g.setValue('description', TAG);
      if (type) g.setValue('type', type.getUniqueValue());
      if (r.manager && bossId) g.setValue('manager', bossId);
      if (r.auto) for (j = 0; j < AUTO.length; j++) g.setValue(AUTO[j][0], true);
      var id = g.insert();
      if (!id) { fail('stockroom ' + r.name + ': ' + g.getLastErrorMessage()); continue; }
      ids[r.name] = '' + id;
      counts.created++;
      log('ADDED stockroom ' + r.name + ' at ' + r.place);
      continue;
    }
    ids[r.name] = g.getUniqueValue();
    var set = {}, was = [], oldPlace = g.getValue('location') || '', oldBoss = g.getValue('manager') || '';
    if (oldPlace !== place.getUniqueValue()) { set.location = place.getUniqueValue(); was.push('address ' + nameOf('cmn_location', oldPlace) + ' -> "' + r.place + '"'); }
    if (bossId && oldBoss !== bossId && (r.manager === 'set' || (r.manager === 'if empty' && !oldBoss))) {
      set.manager = bossId;
      was.push('manager ' + nameOf('sys_user', oldBoss) + ' -> "' + bossName + '"');
    }
    if (r.auto) for (j = 0; j < AUTO.length; j++) if (!on(g.getValue(AUTO[j][0]))) { set[AUTO[j][0]] = true; was.push(AUTO[j][1] + ' "off" -> "on"'); }
    if (!was.length) { counts.skipped++; continue; }
    if (!DRY_RUN) {
      for (var f in set) g.setValue(f, set[f]);
      if (!g.update()) { fail('stockroom ' + r.name + ': ' + g.getLastErrorMessage()); continue; }
    }
    counts.updated++;
    log(verb(false) + 'stockroom ' + r.name + ': ' + was.join('; '));
  }

  var TABLE = 'sn_itam_common_m2m_stockroom_channel';
  function channel(c) {
    var g = new GlideRecord(TABLE);
    g.addQuery('base_stockroom', ids[c[0]]);
    g.addQuery('channel_stockroom', ids[c[1]]);
    g.addQuery('function', 'inbound');
    g.setLimit(1);
    g.query();
    return g.next() ? g : null;
  }
  var channels = new GlideRecord(TABLE).isValid();
  if (!channels) { counts.reported++; log('REPORT this instance has no stockroom channels table, so nothing was set up for sourcing by transfer'); }
  for (i = 0; channels && i < CHANNELS.length; i++) {
    var c = CHANNELS[i], label = 'supply route ' + c[1] + ' to ' + c[0];
    if (!ids[c[0]] || !ids[c[1]]) { fail(label + ': a stockroom is missing'); continue; }
    var row = channel(c);
    if (row && String(row.getValue('rank')) === String(c[2]) && on(row.getValue('active'))) { counts.skipped++; continue; }
    if (row) {
      var from = 'rank "' + row.getValue('rank') + '", ' + (on(row.getValue('active')) ? 'active' : 'not active');
      row.setValue('rank', c[2]);
      row.setValue('active', true);
      if (!DRY_RUN && !row.update()) { fail(label + ': ' + row.getLastErrorMessage()); continue; }
      counts.updated++;
      log(verb(false) + label + ': ' + from + ' -> rank "' + c[2] + '", active');
      continue;
    }
    if (!DRY_RUN) {
      row = new GlideRecord(TABLE);
      row.initialize();
      row.setValue('base_stockroom', ids[c[0]]);
      row.setValue('channel_stockroom', ids[c[1]]);
      row.setValue('function', 'inbound');
      row.setValue('rank', c[2]);
      row.setValue('active', true);
      if (!row.insert()) { fail(label + ': ' + row.getLastErrorMessage()); continue; }
    }
    counts.created++;
    log(verb(true) + label + ' (rank ' + c[2] + ')');
  }

  // Verify (read-only): every stockroom is at its address with its switches on, and every supply route is active.
  if (!DRY_RUN) {
    var bad = [];
    for (i = 0; i < ROOMS.length; i++) {
      var v = find('alm_stockroom', 'name', ROOMS[i].name), want = find('cmn_location', 'name', ROOMS[i].place), ok = v && want && v.getValue('location') === want.getUniqueValue();
      if (ok && ROOMS[i].auto) for (j = 0; j < AUTO.length; j++) if (!on(v.getValue(AUTO[j][0]))) ok = false;
      if (ok && ROOMS[i].manager && bossId && !v.getValue('manager')) ok = false;
      if (!ok) bad.push(ROOMS[i].name);
    }
    for (i = 0; channels && i < CHANNELS.length; i++) { var s = ids[CHANNELS[i][0]] && ids[CHANNELS[i][1]] && channel(CHANNELS[i]); if (!s || !on(s.getValue('active'))) bad.push('route to ' + CHANNELS[i][0]); }
    log('verify: ' + (bad.length ? 'FAIL, not as planned: ' + bad.join('; ') : 'PASS'));
  }
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated +
    ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
})();
