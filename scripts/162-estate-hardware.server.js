// 162-estate-hardware (server side): the "stocked estate" (reference/use-cases/HAM_stocked_estate.md). Gives the people of the standard demo
// set their computers and fills the two warehouses, entered the way an asset manager records a device on the asset form: model, serial
// number, cost, vendor, purchase date, warranty, installed date, and the state picked on the form. The platform then creates the
// configuration item (business rule "Create CI on insert"); script 163 names and tags those, script 124 gives them an operating system.
// Run it after the standard demo set (scripts 155, 157-161, 01, 06, 07): it uses those people, stockrooms and models and stops without them.
// Scripts 149 and 150 are the earlier version of this for rlwap4 (people by country, nine California stockrooms).
//
// Who gets what (deterministic: departments in DEPARTMENTS order, people by user name):
//   slot 1  everyone in the seven departments: a laptop, cycling through the department's list. The people in CAST get the model their story
//           needs. About one laptop in ten is a Latitude 7430 past its 36 months.
//   slot 2  departments with second: true: a desktop (Mac mini beside an Apple laptop, else OptiPlex Micro 7020).
//   Computers a person already has In use count: one means no new laptop, two means no desktop either.
// Stock: STOCK, in the hub and the branch. No Mac mini in the hub: the transfer story moves its own.
// Dates: never bought before the model was released (MODELS). "Installed" is ten days after the purchase for anything that has been in use.
//   That field decides first used and end of useful life ("Populate End of Useful Life"); left blank, the platform fills in today for a
//   device In use, and a four-year-old laptop then has three years to go (read on rlwbz1, 2026-12-30).
//
// Settings (top-level vars, so a caller can set them):
//   PART             'laptops', 'desktops', 'stock' or 'all'. Separate runs keep each one to a minute or two.
//   PEOPLE_LIMIT     0 = everyone; otherwise this many people, the cast first, then evenly over the departments.
//   SECOND_COMPUTER  false leaves out the desktops.
//   STOCK_LEVEL      'none', 'small' (half), 'standard' or 'large' (double).
//   HUB, BRANCH      stockroom names.
// Natural key: a marker in comments, purpose:estate-use <user_name>#<slot>; or purpose:estate-stock <line>#<n>;. A re-run adds only what is
// missing; existing assets are never changed, so what a story did to a device stays. Tag: ITD-HW-<next free>, serial ITDLT/ITDDT<same digits>.
// Only the state a user picks on the form is set, and only on insert.
// real-flow: initial-values install_status,substatus,assigned_to,stockroom on insert
//
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only. Output: syslog, message STARTSWITH ESTALL, ESTLAP, ESTDESK or
// ESTSTOCK (by PART, so that the log of one part is never read as the next one's): one line per group (not per asset), the plan "in short",
// a verify line and a summary line.
// Run on rlwbz1 (Brazil patch 2) 2026-12-30 with the default settings: 266 assets. UNVERIFIED: other sizes (in-memory stand-in only).

var DRY_RUN = true;
var PART = 'all';
var PEOPLE_LIMIT = 0;
var SECOND_COMPUTER = true;
var STOCK_LEVEL = 'standard';
var HUB = 'Southern California Warehouse';
var BRANCH = 'San Diego South Warehouse';
var BUILD_VERSION = 'ham-2026.12.30.2';
// Same people as script 158: no service, admin or job accounts.
var PEOPLE = 'active=true^web_service_access_onlyISEMPTY^ORweb_service_access_only=false^internal_integration_userISEMPTY^ORinternal_integration_user=false^user_nameNOT LIKEsvc^user_nameNOT LIKEadmin^user_nameNOT LIKEagent-^user_nameNOT LIKE@^emailISNOTEMPTY';
var DEPARTMENTS = [
  { name: 'Sales', second: false, laptops: ['PC14250', 'LAT-7450', 'PC14250', 'EB-840-G11', 'PC14250', 'LAT-7430', 'MBA13-M4', 'PC14250'] },
  { name: 'Customer Support', second: false, laptops: ['PC14250', 'PC16250', 'LAT-7450', 'PC14250', 'T14-G5', 'LAT-7430', 'PC14250', 'PC16250'] },
  { name: 'Development', second: true, laptops: ['MBP14-M4', 'PW514260', 'MBP16-M4', 'MBP14-M4', 'T14-G5'] },
  { name: 'IT', second: true, laptops: ['LAT-7450', 'PC14250', 'PW514260', 'T14-G5', 'LAT-7430'] },
  { name: 'Finance', second: true, laptops: ['EB-840-G11', 'PC14250', 'LAT-7430'] },
  { name: 'HR', second: false, laptops: ['MBA13-M4', 'PC14250'] },
  { name: 'Product Management', second: true, laptops: ['MBA15-M4', 'MBP14-M4'] }
];
// The people the stories name: laptop model, and days since it was bought (0 = as for everyone else).
var CAST = {
  'abel.tuter': ['LAT-7430', 1500], // replaced in the refresh story
  'eric.schroeder': ['LAT-7450', 600], // leaves; laptop reclaimed
  'adela.cervantsz': ['MBP14-M4', 0], // leased laptop
  'allie.pumphrey': ['MBP14-M4', 0],
  'bud.richman': ['PC14250', 0], 'david.loo': ['PC14250', 0], 'don.goodliffe': ['PC14250', 0], 'carol.coughlin': ['PC14250', 0],
  'amelia.caputo': ['LAT-7450', 0], 'athena.fontanilla': ['PW514260', 0], 'beth.anglin': ['PC14250', 0]
};
// Model number: release date (script 07) and kind.
var MODELS = {
  'PC14250': ['2025-05-20', 'LT'], 'PC16250': ['2025-05-20', 'LT'], 'PW514260': ['2026-02-01', 'LT'], 'LAT-7450': ['2024-02-01', 'LT'], 'LAT-7430': ['2022-04-01', 'LT'],
  'MBA13-M4': ['2025-03-12', 'LT'], 'MBA15-M4': ['2025-03-12', 'LT'], 'MBP14-M4': ['2024-11-08', 'LT'], 'MBP16-M4': ['2024-11-08', 'LT'],
  'T14-G5': ['2024-04-22', 'LT'], 'EB-840-G11': ['2024-04-01', 'LT'],
  'OPT-7020-MFF': ['2024-07-01', 'DT'], 'OPT-7090-MFF': ['2021-05-11', 'DT'], 'MACMINI-M4': ['2024-11-08', 'DT']
};
// [stockroom, model number, how many, substate, asset function]
var STOCK = [
  ['hub', 'PC14250', 10, 'available'], ['hub', 'MBA13-M4', 6, 'available'], ['hub', 'PC16250', 3, 'available'], ['hub', 'MBP14-M4', 3, 'available'],
  ['hub', 'PW514260', 2, 'available'], ['hub', 'OPT-7020-MFF', 4, 'available'], ['hub', 'LAT-7450', 4, 'available', 'loaner'],
  ['branch', 'PC14250', 4, 'available'], ['branch', 'EB-840-G11', 2, 'available'], ['branch', 'T14-G5', 2, 'available'], ['branch', 'OPT-7020-MFF', 2, 'available'],
  ['branch', 'PC14250', 1, 'defective'], ['branch', 'LAT-7450', 2, 'defective'],
  ['branch', 'LAT-7450', 1, 'pending_repair'], ['branch', 'MBP14-M4', 1, 'pending_repair'], ['branch', 'PC16250', 1, 'pending_repair'],
  ['branch', 'OPT-7090-MFF', 4, 'pending_disposal'], ['branch', 'LAT-7430', 3, 'pending_disposal']
];
// Days since the purchase, from and to. Before the model's release it is cut short.
var AGES = { current: [30, 1060], old: [1130, 1500], available: [10, 120], loaner: [300, 500], defective: [200, 620], pending_repair: [200, 620], pending_disposal: [1130, 1800] };
var SUBSTATES = { available: 'available', defective: 'defective', pending_repair: 'waiting for repair', pending_disposal: 'waiting for disposal' };

(function () {
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
  var USEFUL_LIFE = 1096; // 36 months in days, as every model of the set has
  var SETUP = 'Load the standard demo set first.';
  var counts = { created: 0, skipped: 0, reported: 0, failed: 0 };
  PEOPLE_LIMIT = Number(PEOPLE_LIMIT); // settings may arrive quoted
  SECOND_COMPUTER = String(SECOND_COMPUTER) === 'true';
  var PREFIX = { laptops: 'ESTLAP', desktops: 'ESTDESK', stock: 'ESTSTOCK' }[PART] || 'ESTALL';
  function log(m) { gs.info(PREFIX + ' ' + m); }
  function fail(m) { counts.failed++; log('FAIL ' + m); }
  function report(m) { counts.reported++; log('REPORT ' + m); }
  function summary() {
    log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + (DRY_RUN ? ' / would update 0' : ' / updated 0') + ' / skipped ' + counts.skipped +
      ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  }
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function pad(n, len) { return ('000000' + n).slice(-len); }
  // Dates as the platform stores them, counted back from today.
  function day(ago) { var d = new Date(new Date().getTime() - ago * 86400000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1, 2) + '-' + pad(d.getUTCDate(), 2); }
  function yearsLater(date, n) { var p = date.split('-'); return (Number(p[0]) + n) + '-' + p[1] + '-' + (p[1] === '02' && p[2] === '29' ? '28' : p[2]); }
  function daysSince(date) { var p = date.split('-'); return Math.floor((new Date().getTime() - Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]))) / 86400000); }
  function age(model, range, n) {
    var to = Math.max(1, Math.min(range[1], daysSince(MODELS[model][0]) - 14)), from = Math.min(range[0], to);
    return from + (n * 53) % (to - from + 1);
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' PART=' + PART + ' PEOPLE_LIMIT=' + PEOPLE_LIMIT + ' SECOND_COMPUTER=' + SECOND_COMPUTER + ' STOCK_LEVEL=' + STOCK_LEVEL);
  var factor = { none: 0, small: 0.5, standard: 1, large: 2 }[STOCK_LEVEL];
  if (['all', 'laptops', 'desktops', 'stock'].indexOf(PART) < 0) fail('PART must be all, laptops, desktops or stock');
  if (factor === undefined) fail('STOCK_LEVEL must be none, small, standard or large');
  if (!(PEOPLE_LIMIT >= 0 && PEOPLE_LIMIT <= 5000)) fail('PEOPLE_LIMIT must be 0 to 5000');
  if (counts.failed) { summary(); return; }
  function wanted(part) { return PART === 'all' || PART === part; }

  // ---- what is planned -----------------------------------------------------------------------------------------------------------
  var plan = [], needs = {}, people = [], userName = {}, givenLess = [];
  function add(d) { needs[d.model] = true; plan.push(d); }
  var usePeople = wanted('laptops') || wanted('desktops');
  if (usePeople) {
    // More than one department can carry the same name; all of them count.
    var deptOf = {}, inDept = {};
    var dg = new GlideRecord('cmn_department'); dg.addQuery('name', 'IN', DEPARTMENTS.map(function (d) { return d.name; }).join(',')); dg.query();
    while (dg.next()) deptOf[dg.getUniqueValue()] = dg.getValue('name');
    DEPARTMENTS.forEach(function (d) { inDept[d.name] = []; });
    var u = new GlideRecord('sys_user'); u.addEncodedQuery(PEOPLE); u.orderBy('user_name'); u.query();
    while (u.next()) {
      var dn = deptOf[u.getValue('department')];
      if (!dn) continue;
      userName[u.getUniqueValue()] = u.getValue('user_name');
      inDept[dn].push({ id: u.getUniqueValue(), user: u.getValue('user_name'), name: u.getValue('name'), dept: u.getValue('department'), loc: u.getValue('location') });
    }
    var empty = DEPARTMENTS.filter(function (d) { return !inDept[d.name].length; }).map(function (d) { return d.name; });
    if (empty.length === DEPARTMENTS.length) fail('nobody works in the departments this set is for (' + empty.join(', ') + '). ' + SETUP);
    else if (empty.length) report('nobody works in ' + empty.join(', ') + ', so no computers are added there');
    DEPARTMENTS.forEach(function (d) {
      inDept[d.name].forEach(function (p, k) {
        var cast = CAST[p.user];
        p.n = people.length; p.group = d.name; p.rank = cast ? 0 : (k + 1) / inDept[d.name].length;
        p.laptop = cast ? cast[0] : d.laptops[k % d.laptops.length];
        p.bought = cast && cast[1] ? cast[1] : age(p.laptop, p.laptop === 'LAT-7430' ? AGES.old : AGES.current, p.n);
        p.desktop = d.second && SECOND_COMPUTER ? (/^MB/.test(p.laptop) ? 'MACMINI-M4' : 'OPT-7020-MFF') : '';
        people.push(p);
      });
    });
    if (PEOPLE_LIMIT) people = people.slice().sort(function (a, b) { return a.rank - b.rank || a.n - b.n; }).slice(0, PEOPLE_LIMIT).sort(function (a, b) { return a.n - b.n; });
    // Computers people already have in use, not counting the ones this script gave them.
    var held = {}, h = new GlideRecord('alm_hardware');
    h.addEncodedQuery('install_status=1^assigned_toISNOTEMPTY^model_category.name=Computer'); h.query();
    while (h.next()) {
      var who = h.getValue('assigned_to');
      if ((h.getValue('comments') || '').indexOf('purpose:estate-use ' + userName[who] + '#') < 0) held[who] = (held[who] || 0) + 1;
    }
    people.forEach(function (p) {
      var has = held[p.id] || 0;
      if (has) givenLess.push(p.name + ' (' + has + ')');
      if (has < 1 && wanted('laptops')) add({ part: 'laptops', key: 'estate-use ' + p.user + '#1', group: p.group, model: p.laptop, bought: p.bought, person: p });
      if (has < 2 && p.desktop && wanted('desktops')) add({ part: 'desktops', key: 'estate-use ' + p.user + '#2', group: p.group, model: p.desktop, bought: age(p.desktop, AGES.current, p.n + 7), person: p });
    });
  }
  var rooms = {};
  if (wanted('stock') && factor) {
    [['hub', HUB], ['branch', BRANCH]].forEach(function (r) {
      var g = new GlideRecord('alm_stockroom'); g.addQuery('name', r[1]); g.setLimit(1); g.query();
      if (g.next()) rooms[r[0]] = { id: g.getUniqueValue(), loc: g.getValue('location'), name: r[1] }; else fail('there is no stockroom ' + r[1] + '. ' + SETUP);
    });
    var known = {}, ch = new GlideRecord('sys_choice');
    ch.addQuery('name', 'IN', 'alm_asset,alm_hardware'); ch.addQuery('element', 'substatus'); ch.query();
    while (ch.next()) known[ch.getValue('value')] = true;
    for (var sv in SUBSTATES) if (!known[sv]) fail('this instance has no asset substate ' + sv);
    var line = 0;
    STOCK.forEach(function (s) {
      var many = Math.ceil(s[2] * factor), func = s[4] || '';
      for (var n = 1; n <= many; n++) add({ part: 'stock', key: 'estate-stock ' + s[0] + '.' + s[1] + '.' + (func || s[3]) + '#' + n, group: s[0], model: s[1], sub: s[3], func: func, bought: age(s[1], AGES[func || s[3]], line++) });
    });
  }

  // ---- models, and what is there already ------------------------------------------------------------------------------------------
  var models = {}, lost = [];
  for (var num in needs) {
    var m = new GlideRecord('cmdb_hardware_product_model'); m.addQuery('model_number', num); m.orderBy('sys_created_on'); m.query();
    // Where two models share the number, the demo set's own one is used.
    while (m.next()) {
      var ours = (m.getValue('description') || '').indexOf('source:itam-demo-data') === 0;
      if (!models[num] || (ours && !models[num].ours)) models[num] = { id: m.getUniqueValue(), name: m.getValue('name'), cost: m.getValue('cost'), maker: m.getValue('manufacturer'), cat: (m.getValue('cmdb_model_category') || '').split(',')[0], ours: ours };
    }
    if (!models[num]) lost.push(num); else if (!models[num].cat) fail('model ' + num + ' has no model category, so the platform would not make its configuration item');
  }
  if (lost.length) fail('these hardware models are missing: ' + lost.join(', ') + '. ' + SETUP);
  if (counts.failed) { summary(); return; }

  function existing() {
    var all = {}, g = new GlideRecord('alm_hardware');
    g.addQuery('comments', 'CONTAINS', 'purpose:estate-'); g.query();
    while (g.next()) {
      var k = /purpose:(estate-[^;]+);/.exec(g.getValue('comments') || '');
      if (!k) continue;
      if (all[k[1]]) { all[k[1]].times++; continue; }
      all[k[1]] = { times: 1, tag: g.getValue('asset_tag'), status: g.getValue('install_status'), sub: g.getValue('substatus') || '', ci: g.getValue('ci'), end: g.getValue('cmn_end_of_useful_life') || '' };
    }
    return all;
  }
  var before = existing();
  var todo = plan.filter(function (d) { return !before[d.key]; });
  counts.skipped = plan.length - todo.length;
  // The plan in words, for whoever approves it.
  var given = [], old = todo.filter(function (d) { return d.person && d.bought - 10 > USEFUL_LIFE; }).length;
  function toDo(part) { return todo.filter(function (d) { return d.part === part; }).length; }
  if (toDo('laptops')) given.push(plural(toDo('laptops'), 'laptop'));
  if (toDo('desktops')) given.push(plural(toDo('desktops'), 'desktop'));
  var said = [];
  if (given.length) said.push(given.join(' and ') + ' for ' + plural(people.length, 'person').replace('persons', 'people'));
  if (toDo('stock')) said.push(plural(toDo('stock'), 'computer') + ' in stock in the two warehouses');
  log('in short: ' + (said.length ? said.join(', and ') + '.' + (old ? ' ' + plural(old, 'laptop') + (old === 1 ? ' is' : ' are') + ' past the end of ' + (old === 1 ? 'its' : 'their') + ' useful life.' : '') : 'nothing to add.') +
    (counts.skipped ? ' ' + plural(counts.skipped, 'computer') + (counts.skipped === 1 ? ' is' : ' are') + ' there already.' : ''));
  if (givenLess.length) report(plural(givenLess.length, 'person').replace('persons', 'people') + ' already had a computer and got fewer new ones: ' + givenLess.slice(0, 15).join(', ') + (givenLess.length > 15 ? ' and others' : ''));

  // ---- add -------------------------------------------------------------------------------------------------------------------------
  function taken(tag) { var t = new GlideRecord('alm_asset'); t.addQuery('asset_tag', tag); t.setLimit(1); t.query(); return t.hasNext(); }
  function lastTag() {
    var top = new GlideRecord('alm_asset'); top.addQuery('asset_tag', 'STARTSWITH', 'ITD-HW-'); top.orderByDesc('asset_tag'); top.setLimit(1); top.query();
    return top.next() ? parseInt(top.getValue('asset_tag').substring(7), 10) || 0 : 0;
  }
  function insert(d, digits) {
    var mdl = models[d.model], kind = MODELS[d.model][1], bought = day(d.bought), used = d.person || d.func || d.sub !== 'available';
    var a = new GlideRecord('alm_hardware');
    a.initialize();
    a.setValue('asset_tag', 'ITD-HW-' + digits);
    a.setValue('serial_number', 'ITD' + kind + digits);
    a.setValue('model', mdl.id);
    a.setValue('model_category', mdl.cat);
    a.setValue('quantity', 1);
    if (mdl.cost) a.setValue('cost', mdl.cost);
    if (mdl.maker) a.setValue('vendor', mdl.maker);
    a.setValue('purchase_date', bought);
    a.setValue('warranty_expiration', yearsLater(bought, 3));
    if (used) a.setValue('install_date', day(Math.max(0, d.bought - 10)) + ' 17:00:00');
    if (d.person) {
      a.setValue('install_status', 1);
      a.setValue('assigned_to', d.person.id);
      a.setValue('assigned', day(Math.max(0, d.bought - 10)) + ' 17:00:00');
      a.setValue('location', d.person.loc);
      a.setValue('department', d.person.dept);
    } else {
      a.setValue('install_status', 6);
      a.setValue('substatus', d.sub);
      a.setValue('stockroom', rooms[d.group].id);
      a.setValue('location', rooms[d.group].loc);
      if (d.func) a.setValue('asset_function', d.func);
    }
    a.setValue('comments', TAG + ';purpose:' + d.key + ';');
    return a.insert() ? '' : (a.getLastErrorMessage() || 'the platform refused it');
  }
  var seq = lastTag(), done = [], refused = {}, inARow = 0;
  for (var i = 0; i < todo.length && inARow < 5; i++) {
    if (DRY_RUN) { done.push(todo[i]); continue; }
    seq++;
    if (taken('ITD-HW-' + pad(seq, 6))) seq = lastTag() + 1;
    var why;
    try { why = insert(todo[i], pad(seq, 6)); } catch (e) { why = String(e); }
    if (why) { inARow++; seq--; (refused[why] = refused[why] || []).push(todo[i].key); } else { inARow = 0; done.push(todo[i]); }
  }
  counts.created = done.length;
  for (var w in refused) { fail(plural(refused[w].length, 'device') + ' could not be added (' + refused[w].slice(0, 3).join(', ') + '): ' + w); counts.failed += refused[w].length - 1; }
  if (inARow >= 5) fail('stopped after five in a row could not be added; ' + (todo.length - done.length) + ' are missing');

  // One line per group, starting with the department or stockroom, so that the lines read well in alphabetical order (syslog keeps no
  // order within a second).
  var groups = {}, order = [];
  done.forEach(function (d) {
    var g = d.part + '|' + d.group + '|' + (d.sub || '') + '|' + (d.func || '');
    if (!groups[g]) { groups[g] = { d: d, n: 0, by: {} }; order.push(g); }
    groups[g].n++;
    groups[g].by[models[d.model].name] = (groups[g].by[models[d.model].name] || 0) + 1;
  });
  order.forEach(function (k) {
    var g = groups[k], list = [];
    for (var name in g.by) list.push(g.by[name] + ' ' + name);
    log((DRY_RUN ? 'WOULD ADD ' : 'ADDED ') + (g.d.part === 'stock' ? rooms[g.d.group].name + ', ' + (g.d.func ? 'to lend' : SUBSTATES[g.d.sub]) + ': ' + plural(g.n, 'computer')
      : g.d.group + ': ' + plural(g.n, g.d.part.slice(0, -1))) + ' (' + list.join(', ') + ')');
  });

  // ---- check (read-only) -----------------------------------------------------------------------------------------------------------
  if (DRY_RUN) { log('verify: dry run, ' + counts.skipped + ' of ' + plan.length + ' are there'); summary(); return; }
  var after = existing(), bad = [], moved = 0, young = 0, today = day(0);
  function note(list, text) { if (list.length) bad.push(plural(list.length, 'device') + ' ' + text + ' (' + list.slice(0, 5).join(', ') + ')'); }
  var gone = [], twice = [], noCi = [];
  plan.forEach(function (d) {
    var x = after[d.key];
    if (!x) { gone.push(d.key); return; }
    if (x.times > 1) twice.push(d.key);
    if (!x.ci && x.status !== '7') noCi.push(x.tag);
  });
  done.forEach(function (d) {
    var x = after[d.key];
    if (!x) return;
    if (x.status !== (d.person ? '1' : '6') || (d.sub && x.sub !== d.sub)) moved++;
    if (d.person && d.bought - 10 > USEFUL_LIFE && x.end.slice(0, 10) >= today) young++;
  });
  note(gone, 'missing'); note(twice, 'there more than once'); note(noCi, 'without a configuration item');
  if (moved) report(plural(moved, 'device') + ' not in the state entered: the platform changed it');
  if (young) report(plural(young, 'old laptop') + ' not shown past the end of useful life');
  if (bad.length) counts.failed++;
  log('verify: ' + (bad.length ? 'FAIL, ' + bad.join('; ') : 'PASS, ' + plan.length + ' of ' + plan.length + ' there, each with a configuration item'));
  summary();
})();
