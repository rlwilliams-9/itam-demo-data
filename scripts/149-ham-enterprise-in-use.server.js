// 149-ham-enterprise-in-use (server side): gives every active US-located user current hardware from the repo's newer
// models (script 01), entered the way an asset manager records an issued device on the asset form: model, serial,
// cost, purchase date, warranty, In use, assigned to the user, at the user's location and department. The platform then
// creates the CI ("Create CI on insert"); this script renames and tags that CI as script 03 does (ITD-<type>-<seq6>).
// Pattern: script 128 (only the state a user picks on the form at entry is set, only on insert; later states are left to
// the platform's flows). Existing assets are never updated, and the old base-data assets users already hold are left
// alone (they are the refresh and reclamation candidates).
//
// Who gets what (deterministic, users ordered by department then user_name):
//   slot 1, everyone: a laptop from the department's LAPTOPS list, cycling.
//   slot 2, departments in SECOND: a desktop (Mac mini if the laptop is Apple, else OptiPlex Micro 7020).
//   Purchase date: 30 + (n*53 mod 1200) days ago, n = running asset index, so about 1 in 7 is past the 36-month useful
//   life (refresh candidates) while most are current. Warranty: purchase + 3 years.
// Natural key: comments marker purpose:ent-inuse <user_name>#<slot>; (one asset per user and slot).
//
// Runs as: background script through the MCP SN-Execute-Background-Script tool (system context). ES5 only.
// Output: syslog, message STARTSWITH ENTUSE. Keep `var DRY_RUN` and `var LIMIT` as top-level lines: callers replace them.
// LIMIT caps how many assets a run creates (0 = no cap), for a probe run before the full one.

var DRY_RUN = true;
var LIMIT = 0;
var BUILD_VERSION = 'ham-2026.12.07.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var USER_QUERY = 'active=true^location.country=USA';
var LAPTOPS = {
  'Development': ['MBP14-M4', 'MBP16-M4', 'MBP14-M4', 'PW514260'],
  'IT': ['LAT-7450', 'T14-G5', 'PW514260'],
  'Sales': ['MBA13-M4', 'PC14250', 'EB-840-G11', 'MBA15-M4'],
  'Customer Support': ['PC14250', 'PC16250', 'LAT-7450'],
  'Product Management': ['MBA15-M4', 'MBP14-M4'],
  'Finance': ['EB-840-G11'],
  'HR': ['MBA13-M4', 'PC14250'],
  '': ['PC14250']
};
var SECOND = { 'Development': 1, 'IT': 1, 'Product Management': 1, 'Finance': 1 };
var CODE = { 'OPT-7020-MFF': 'DT', 'MACMINI-M4': 'DT' }; // everything else in LAPTOPS is LT

(function () {
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  function log(m) { gs.info('ENTUSE ' + m); }
  log('start build=' + BUILD_VERSION + ' dry_run=' + DRY_RUN + ' limit=' + LIMIT);

  var models = {}, problems = [];
  function model(num) {
    if (models.hasOwnProperty(num)) return models[num];
    var best = null, top = -1, m = new GlideRecord('cmdb_model');
    m.addQuery('model_number', num); m.orderBy('sys_created_on'); m.query();
    while (m.next()) {
      var ga = new GlideAggregate('alm_hardware'); ga.addQuery('model', m.getUniqueValue()); ga.addAggregate('COUNT'); ga.query();
      var n = ga.next() ? parseInt(ga.getAggregate('COUNT'), 10) : 0;
      if (n > top) { top = n; best = { id: m.getUniqueValue(), name: m.getDisplayValue(), cost: m.getValue('cost'),
        cat: (m.getValue('cmdb_model_category') || '').split(',')[0] }; }
    }
    if (!best) problems.push('model number ' + num + ' not found');
    return (models[num] = best);
  }
  for (var d in LAPTOPS) LAPTOPS[d].forEach(model);
  model('OPT-7020-MFF'); model('MACMINI-M4');
  if (problems.length) { problems.forEach(function (p) { log('FAIL ' + p); }); log('summary: NOT RUN | verify: NOT RUN'); return; }

  // Plan
  var plan = [], perDept = {}, u = new GlideRecord('sys_user');
  u.addEncodedQuery(USER_QUERY); u.orderBy('department.name'); u.orderBy('user_name'); u.query();
  while (u.next()) {
    var dept = u.department.getDisplayValue() || '';
    var key = LAPTOPS.hasOwnProperty(dept) ? dept : '';
    var k = perDept[key] = (perDept[key] || 0) + 1;
    var lt = LAPTOPS[key][(k - 1) % LAPTOPS[key].length];
    var user = { id: u.getUniqueValue(), name: u.getValue('user_name'), loc: u.getValue('location'), dept: u.getValue('department') };
    plan.push({ user: user, slot: 1, model: lt });
    if (SECOND[key]) plan.push({ user: user, slot: 2, model: lt.indexOf('M4') > 0 ? 'MACMINI-M4' : 'OPT-7020-MFF' });
  }
  log('plan: ' + plan.length + ' assets for ' + (plan.length - plan.filter(function (p) { return p.slot === 2; }).length) + ' users');

  var nextSeq = null;
  function seq() {
    if (nextSeq === null || !DRY_RUN) {
      var top = new GlideRecord('alm_asset'); top.addQuery('asset_tag', 'STARTSWITH', 'ITD-HW-'); top.orderByDesc('asset_tag'); top.setLimit(1); top.query();
      nextSeq = top.next() ? parseInt(top.getValue('asset_tag').substring(7), 10) + 1 : 1;
    }
    return nextSeq++;
  }
  function pad(n) { return ('000000' + n).slice(-6); }
  function marker(p) { return 'purpose:ent-inuse ' + p.user.name + '#' + p.slot + ';'; }

  var made = 0;
  for (var i = 0; i < plan.length; i++) {
    var p = plan[i], mdl = models[p.model], code = CODE[p.model] || 'LT';
    var have = new GlideRecord('alm_hardware'); have.addQuery('comments', 'CONTAINS', marker(p)); have.setLimit(1); have.query();
    if (have.next()) { counts.skipped++; log('SKIP ' + have.getValue('asset_tag') + ' ' + p.user.name + '#' + p.slot + ' exists'); continue; }
    if (LIMIT && made >= LIMIT) { counts.skipped++; continue; }
    made++;
    var s = seq(), tag = 'ITD-HW-' + pad(s), ci = 'ITD-' + code + '-' + pad(s);
    var bought = new GlideDateTime(); bought.addDaysLocalTime(-(30 + (i * 53) % 1200));
    var warranty = new GlideDateTime(bought); warranty.addYearsLocalTime(3);
    var label = tag + ' ' + mdl.name + ' -> ' + p.user.name + ' (slot ' + p.slot + ', bought ' + bought.getLocalDate() + ')';
    if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + label + ', CI ' + ci); continue; }
    var a = new GlideRecord('alm_hardware'); a.initialize();
    a.setValue('asset_tag', tag); a.setValue('model', mdl.id); a.setValue('model_category', mdl.cat); a.setValue('quantity', 1);
    a.setValue('serial_number', 'ITD' + code + pad(s)); if (mdl.cost) a.setValue('cost', mdl.cost);
    a.setValue('purchase_date', bought.getLocalDate().getValue()); a.setValue('warranty_expiration', warranty.getLocalDate().getValue());
    a.setValue('install_status', 1); a.setValue('assigned_to', p.user.id); a.setValue('location', p.user.loc); a.setValue('department', p.user.dept);
    a.setValue('comments', TAG + ';' + marker(p));
    var id = a.insert();
    if (!id) { counts.failed++; log('FAIL insert ' + label); continue; }
    counts.created++;
    var back = new GlideRecord('alm_hardware'); back.get(id);
    var c = new GlideRecord('cmdb_ci');
    if (back.getValue('ci') && c.get(back.getValue('ci'))) {
      c.setValue('name', ci); c.setValue('serial_number', 'ITD' + code + pad(s)); c.setValue('comments', TAG); c.update();
      log('CREATE ' + label + ', CI ' + ci);
    } else log('CREATE ' + label + ', CI NOT YET CREATED by the platform (re-run verify)');
  }

  // Verify (read-only): one asset per planned marker (live), In use, assigned, CI linked, named and tagged.
  var bad = [], found = 0;
  for (var j = 0; j < plan.length; j++) {
    var v = new GlideRecord('alm_hardware'); v.addQuery('comments', 'CONTAINS', marker(plan[j])); v.query();
    var n = v.getRowCount(); found += n;
    if (n > 1) bad.push(marker(plan[j]) + ' x' + n);
    if (n === 1 && v.next()) {
      if (v.getValue('install_status') !== '1' || !v.getValue('assigned_to')) bad.push(v.getValue('asset_tag') + ' not In use + assigned (platform moved it?)');
      if (!v.getValue('ci') || String(v.ci.comments).indexOf('source:itam-demo-data') !== 0) bad.push(v.getValue('asset_tag') + ' CI missing or untagged');
    }
  }
  var verify = DRY_RUN ? 'DRY (existing ' + found + ' of ' + plan.length + ')'
    : (found === plan.length && !bad.length ? 'PASS' : 'FAIL ' + found + '/' + plan.length + (bad.length ? ' ' + bad.slice(0, 10).join('; ') : ''));
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / updated 0 / skipped ' + counts.skipped +
    ' / failed ' + counts.failed + ' | verify: ' + verify);
})();
