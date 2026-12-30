// 158-standard-people (server side): the people of the standard demo set, their departments and the department groups
// (reference/use-cases/ITAM_standard_demo_set.md). Run it after script 157 (addresses).
//
// What it does, in this order:
//   1. Departments: the seven in DEPARTMENTS. Where a name appears more than once it uses the one that already has a head, otherwise the
//      one with the most people. A missing one is added. Departments outside the seven are left alone.
//   2. Cast: the 17 people in CAST (base sample users) get the listed title, department, manager and location. A missing person is added.
//      An inactive one is made active and unlocked, a blank email is filled. Department heads have no manager.
//   3. Department heads: cmn_department.dept_head.
//   4. Access: only the two people in ACCESS get the listed roles. A role the instance does not have is reported.
//   5. Everyone else (PEOPLE query, so no service or admin accounts): a BLANK location becomes the San Diego address, a BLANK department
//      goes to the department furthest below its headcount, and a BLANK manager becomes the head. Filled values are never changed.
//      The person running it is included for the location only, admin account or not: a request is sourced from the stockroom serving the
//      requester's location, and the builder places requests as that person. Another location is reported, not changed.
//   6. Extra people: each department is topped up to its headcount with made-up people. Only people at a US address count, because the
//      software and hardware sets (149, 151) pick users that way. They have no password, so nobody can sign in as them.
//   7. Groups: "<Department> Department" (sys_user_group), managed by the head, holding everyone in the department. No roles. A group of
//      that name that carries roles is reported and gets no members, because joining it would give people access. People who left the
//      department are reported, not removed (this script never deletes).
//   8. Approver: Beth Anglin joins "Catalog Request Approvers > $1000" where that group exists, and is named on the demo approval rule of
//      script 156. Other members are reported.
// A record that differs is changed to match, and the log keeps every old value. All of it is what an administrator types on the forms.
//
// Natural keys: user_name; department name; group name; user + role; user + group. Idempotent. No deletes. ES5 only.
// Tags (source_tag_convention.md): people this script adds carry an employee number starting ITD-P- (sys_user has no free-text field for
// the tag); departments and groups it adds carry the tag in Description. Changed base records get no tag; the log lines are the record.
// Background script, global scope (Demo Builder, or the MCP SN-Execute-Background-Script tool). Output: syslog, messageSTARTSWITHSTDPEOP.
// DRY_RUN defaults to true: it only reads and logs. It is a bulk update on base users, so a live run needs the user's confirmation.
// UNVERIFIED: written 2026-12-30; tested against an in-memory stand-in only, not run on an instance.

var DRY_RUN = true;
var BUILD_VERSION = 'std-2026.12.30.1';
var PEOPLE = 'active=true^web_service_access_onlyISEMPTY^ORweb_service_access_only=false^internal_integration_userISEMPTY^ORinternal_integration_user=false^user_nameNOT LIKEsvc^user_nameNOT LIKEadmin^user_nameNOT LIKEagent-^user_nameNOT LIKE@^emailISNOTEMPTY'; // no email: a job or service account (rlwbz1 has six that no other term catches)
var HOME = '815 E Street, San Diego,CA';
var HUB = '615 North Bush Street, Santa Ana,CA';
var DEPARTMENTS = [
  { name: 'Sales', head: 'natasha.ingram', people: 45 },
  { name: 'Customer Support', head: 'mabel.weeden', people: 39 },
  { name: 'Development', head: 'fred.luddy', people: 34 },
  { name: 'IT', head: 'beth.anglin', people: 18 },
  { name: 'Finance', head: 'daniel.zill', people: 6 },
  { name: 'HR', head: 'roger.seid', people: 4 },
  { name: 'Product Management', head: 'beverley.bunche', people: 4 }
];
// [first name, last name, title, department, place]. The user name is first.last. Heads come first, so the others can name them as manager.
var CAST = [
  ['Natasha', 'Ingram', 'Regional Sales Manager', 'Sales', HOME],
  ['Beth', 'Anglin', 'IT Director', 'IT', HOME],
  ['Fred', 'Luddy', 'Development Director', 'Development', HOME],
  ['Daniel', 'Zill', 'Finance Director', 'Finance', HOME],
  ['Roger', 'Seid', 'HR Director', 'HR', HOME],
  ['Mabel', 'Weeden', 'Customer Support Manager', 'Customer Support', HOME],
  ['Beverley', 'Bunche', 'Product Management Director', 'Product Management', HOME],
  ['Abel', 'Tuter', 'Account Executive', 'Sales', HOME],
  ['Bud', 'Richman', 'Sales Engineer', 'Sales', HOME],
  ['Eric', 'Schroeder', 'Account Executive', 'Sales', HOME],
  ['Allie', 'Pumphrey', 'UX Designer', 'Development', HOME],
  ['Adela', 'Cervantsz', 'Financial Analyst', 'Finance', HOME],
  ['Carol', 'Coughlin', 'Procurement Specialist', 'Finance', HOME],
  ['David', 'Loo', 'IT Asset Manager', 'IT', HOME],
  ['Amelia', 'Caputo', 'Software Asset Manager', 'IT', HOME],
  ['Don', 'Goodliffe', 'Stockroom Manager', 'IT', HUB],
  ['Athena', 'Fontanilla', 'Database Administrator', 'IT', HOME]
];
var ACCESS = [['david.loo', 'asset'], ['david.loo', 'itil'], ['amelia.caputo', 'sam_admin'], ['amelia.caputo', 'itil']];
var APPROVER = 'beth.anglin';
// Titles for the extra people, taken in turn.
var TITLES = {
  'Sales': ['Account Executive', 'Sales Development Representative', 'Senior Account Executive', 'Sales Engineer', 'Sales Operations Analyst', 'Customer Success Manager'],
  'Customer Support': ['Support Specialist', 'Senior Support Specialist', 'Support Specialist', 'Technical Support Engineer', 'Support Team Lead'],
  'Development': ['Software Engineer', 'Senior Software Engineer', 'QA Engineer', 'Software Engineer', 'DevOps Engineer', 'UX Designer'],
  'IT': ['Service Desk Analyst', 'Systems Administrator', 'Network Engineer', 'Security Analyst'],
  'Finance': ['Accountant', 'Senior Financial Analyst', 'Financial Analyst'],
  'HR': ['HR Generalist', 'Recruiter', 'HR Business Partner'],
  'Product Management': ['Product Manager', 'Senior Product Manager', 'Product Designer']
};
// Made-up people: every first name is combined with different last names, in a fixed order.
var FIRST = ['Marisol', 'Tobias', 'Priya', 'Callum', 'Yuki', 'Desmond', 'Ingrid', 'Omar', 'Felicity', 'Rafael', 'Noor', 'Gideon', 'Leilani', 'Stefan', 'Amara',
  'Curtis', 'Mei', 'Hollis', 'Paloma', 'Dmitri', 'Saoirse', 'Kwame', 'Bettina', 'Jorge', 'Anika', 'Wendell', 'Thuy', 'Marcus', 'Elena', 'Idris', 'Colette',
  'Ravi', 'Bridget', 'Hassan', 'Odessa', 'Lars', 'Ximena', 'Percy', 'Sunita', 'Gareth'];
var LAST = ['Okonkwo', 'Lindqvist', 'Ferreira', 'Hargrove', 'Tanaka', 'Whitlock', 'Mbeki', 'Castellano', 'Nakamura', 'Pemberton', 'Alvarado', 'Szymanski',
  'Rao', 'Thibodeaux', 'Kowalczyk', 'Haddad', 'Brannigan', 'Villanueva', 'Osei', 'Halvorsen', 'Chowdhury', 'Esposito', 'Fairbanks', 'Nguyen', 'Delacroix',
  'Mwangi', 'Stavros', 'Ibarra', 'Holloway', 'Petrov', 'Ashworth', 'Quintero', 'Bhatt', 'Lockhart', 'Moreau', 'Zielinski', 'Abernathy'];

(function () {
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
  var MARK = 'ITD-P-';
  var MAX_NEW = 200; // more than this in one run means something is wrong with the count
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('STDPEOP ' + m); }
  function fail(m) { counts.failed++; log('FAIL ' + m); }
  function report(m) { counts.reported++; log('REPORT ' + m); }
  function verb(add) { return add ? (DRY_RUN ? 'WOULD ADD ' : 'ADDED ') : (DRY_RUN ? 'WOULD CHANGE ' : 'CHANGED '); }
  function on(v) { return v == '1' || v == 'true'; }
  function text(v) { return v ? '"' + v + '"' : 'blank'; }
  // One log line per about 700 characters of names, so a long list never loses its end.
  function list(head, names) {
    var line = '';
    for (var n = 0; n < names.length; n++) {
      if (line && line.length + names[n].length > 700) { log(head + line); line = ''; }
      line += (line ? ', ' : '') + names[n];
    }
    if (line) log(head + line);
  }
  // Display names for the log, read once each.
  var labels = {};
  function label(table, id, field) {
    if (!id) return '';
    if (labels[id] === undefined) {
      var g = new GlideRecord(table);
      labels[id] = g.get(id) ? (g.getValue(field) || id) : 'a record that no longer exists';
    }
    return labels[id];
  }
  // A reference to a record that was removed shows as blank on the form, so it counts as blank here.
  var there_ = {};
  function alive(table, id) {
    if (!id) return '';
    if (there_[id] === undefined) there_[id] = new GlideRecord(table).get(id);
    return there_[id] ? id : '';
  }
  function byName(table, name) {
    var g = new GlideRecord(table);
    g.addQuery('name', name);
    g.orderBy('sys_created_on');
    g.setLimit(1);
    g.query();
    return g.next() ? g.getUniqueValue() : null;
  }
  function user(userName) {
    var g = new GlideRecord('sys_user');
    g.addQuery('user_name', userName);
    g.setLimit(1);
    g.query();
    return g.next() ? g : null;
  }
  // Adds a record. In a dry run it returns a stand-in id, so the later parts can still be planned.
  function insert(table, values, what) {
    if (DRY_RUN) { counts.created++; return 'new:' + what; }
    var g = new GlideRecord(table);
    g.initialize();
    for (var f in values) g.setValue(f, values[f]);
    var id = g.insert();
    if (!id) { fail(what + ': ' + g.getLastErrorMessage()); return null; }
    counts.created++;
    return '' + id;
  }
  function update(table, id, values, what) {
    if (DRY_RUN) { counts.updated++; return true; }
    var g = new GlideRecord(table);
    if (!g.get(id)) { fail(what + ': not found on update'); return false; }
    for (var f in values) g.setValue(f, values[f]);
    if (!g.update()) { fail(what + ': ' + g.getLastErrorMessage()); return false; }
    counts.updated++;
    return true;
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' user=' + gs.getUserName());
  function summary() {
    log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated +
      ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  }
  var place = {}, i, j, d;
  place[HOME] = byName('cmn_location', HOME) || (DRY_RUN ? 'new:' + HOME : null);
  place[HUB] = byName('cmn_location', HUB) || (DRY_RUN ? 'new:' + HUB : null);
  if (!place[HOME] || !place[HUB]) { fail('the addresses are missing (run script 157 first), so no person was changed'); summary(); return; }
  labels[place[HOME]] = HOME;
  labels[place[HUB]] = HUB;

  // ---- everyone who counts as a person ----
  var people = [], byUser = {}, inDept = {};
  function keep(g) {
    var p = { id: g.getUniqueValue(), user: g.getValue('user_name'), dept: alive('cmn_department', g.getValue('department')), loc: alive('cmn_location', g.getValue('location')),
      mgr: alive('sys_user', g.getValue('manager')), mark: (g.getValue('employee_number') || '').indexOf(MARK) === 0 };
    people.push(p);
    byUser[p.user] = p;
    return p;
  }
  var u = new GlideRecord('sys_user');
  u.addEncodedQuery(PEOPLE);
  u.orderBy('user_name');
  u.query();
  while (u.next()) {
    var kind = u.getValue('identity_type');
    if (!u.getValue('user_name') || !u.getValue('first_name') || !u.getValue('last_name') || kind == 'ai_agent' || kind == 'machine') continue;
    if (/^guest|guest$|integration|\.maint$/.test(u.getValue('user_name'))) continue;
    var seen = keep(u);
    if (seen.dept) inDept[seen.dept] = (inDept[seen.dept] || 0) + 1;
  }

  // ---- 1. departments ----
  var deptOf = {}, deptName = {}; // name -> record used; any record id -> name (a second "Finance" record is still Finance)
  for (i = 0; i < DEPARTMENTS.length; i++) {
    d = DEPARTMENTS[i];
    var best = null, copies = 0, c = new GlideRecord('cmn_department');
    c.addQuery('name', d.name);
    c.orderBy('sys_created_on');
    c.query();
    while (c.next()) {
      copies++;
      var id = c.getUniqueValue(), hit = { id: id, head: alive('sys_user', c.getValue('dept_head')), people: inDept[id] || 0 };
      deptName[id] = d.name;
      labels[id] = d.name;
      if (!best || (hit.head && !best.head) || (!!hit.head === !!best.head && hit.people > best.people)) best = hit;
    }
    if (!best) {
      var made = insert('cmn_department', { name: d.name, description: TAG }, 'department ' + d.name);
      if (!made) { summary(); return; }
      log(verb(true) + 'department ' + d.name);
      best = { id: made, head: '' };
      deptName[made] = d.name;
      labels[made] = d.name;
    } else if (copies > 1) log('NOTE department ' + d.name + ' exists ' + copies + ' times; using the one with ' + (best.head ? 'a head' : best.people + ' people'));
    d.id = best.id;
    d.oldHead = best.head;
    deptOf[d.name] = d;
  }

  // ---- 2. cast ----
  var cast = {};
  for (i = 0; i < CAST.length; i++) {
    var row = CAST[i], userName = (row[0] + '.' + row[1]).toLowerCase(), who = row[0] + ' ' + row[1];
    d = deptOf[row[3]];
    var isHead = d.head === userName, boss = isHead ? null : cast[d.head];
    if (!isHead && !boss) { fail(who + ': the head of ' + row[3] + ' could not be set up'); continue; }
    var bossId = boss ? boss.id : '';
    var g = user(userName);
    if (!g) {
      var number = MARK + 'C' + (i < 9 ? '0' : '') + (i + 1);
      var newId = insert('sys_user', { user_name: userName, first_name: row[0], last_name: row[1], email: userName + '@example.com', title: row[2],
        department: d.id, location: place[row[4]], manager: bossId, active: true, employee_number: number }, who);
      if (!newId) continue;
      log(verb(true) + who + ' (' + row[2] + ', ' + row[3] + ')');
      cast[userName] = byUser[userName] = { id: newId, user: userName, dept: d.id, loc: place[row[4]], mgr: bossId };
      people.push(cast[userName]);
      labels[newId] = who;
      continue;
    }
    labels[g.getUniqueValue()] = who;
    var set = {}, was = [], old;
    if (!on(g.getValue('active'))) { set.active = true; set.locked_out = false; was.push('Active "off" -> "on"'); }
    if ((g.getValue('title') || '') !== row[2]) { set.title = row[2]; was.push('title ' + text(g.getValue('title')) + ' -> "' + row[2] + '"'); }
    old = g.getValue('department') || '';
    if (old !== d.id) { set.department = d.id; was.push('department ' + text(label('cmn_department', old, 'name')) + (deptName[old] === d.name ? ' (a second record of that name)' : '') + ' -> "' + d.name + '"'); }
    old = g.getValue('location') || '';
    if (old !== place[row[4]]) { set.location = place[row[4]]; was.push('location ' + text(label('cmn_location', old, 'name')) + ' -> "' + row[4] + '"'); }
    old = g.getValue('manager') || '';
    if (old !== bossId) { set.manager = bossId; was.push('manager ' + text(label('sys_user', old, 'name')) + ' -> ' + (boss ? '"' + label('sys_user', bossId, 'name') + '"' : 'none')); }
    if (!g.getValue('email')) { set.email = userName + '@example.com'; was.push('email blank -> "' + set.email + '"'); }
    if (!was.length) counts.skipped++;
    else if (update('sys_user', g.getUniqueValue(), set, who)) log(verb(false) + who + ': ' + was.join('; '));
    var me = byUser[userName];
    if (!me) { me = { id: g.getUniqueValue(), user: userName }; people.push(me); byUser[userName] = me; }
    me.dept = d.id; me.loc = place[row[4]]; me.mgr = bossId;
    cast[userName] = me;
  }

  // ---- 3. department heads ----
  for (i = 0; i < DEPARTMENTS.length; i++) {
    d = DEPARTMENTS[i];
    if (!cast[d.head]) continue;
    d.headId = cast[d.head].id;
    if (d.oldHead === d.headId) { counts.skipped++; continue; }
    if (update('cmn_department', d.id, { dept_head: d.headId }, 'department ' + d.name))
      log(verb(false) + 'department ' + d.name + ': head ' + text(label('sys_user', d.oldHead, 'name')) + ' -> "' + label('sys_user', d.headId, 'name') + '"');
  }

  // ---- 4. access ----
  for (i = 0; i < ACCESS.length; i++) {
    var holder = cast[ACCESS[i][0]], roleName = ACCESS[i][1], roleId = byName('sys_user_role', roleName);
    if (!holder) continue;
    var holderName = label('sys_user', holder.id, 'name');
    if (!roleId) { report(holderName + ': this instance has no role ' + roleName + ', so it was not given'); continue; }
    var has = new GlideRecord('sys_user_has_role');
    has.addQuery('user', holder.id);
    has.addQuery('role', roleId);
    has.setLimit(1);
    has.query();
    if (has.hasNext()) { counts.skipped++; continue; }
    if (insert('sys_user_has_role', { user: holder.id, role: roleId }, 'role ' + roleName + ' for ' + holderName)) log(verb(true) + 'role ' + roleName + ' for ' + holderName);
  }

  // ---- 5. blanks on everyone else ----
  var country = {};
  function counted(p) { // at a US address, or added by this script (so a changed address never makes it add people again and again)
    if (p.mark || p.loc === place[HOME] || p.loc === place[HUB]) return true;
    if (!p.loc) return false;
    if (country[p.loc] === undefined) { var l = new GlideRecord('cmn_location'); country[p.loc] = l.get(p.loc) ? l.getValue('country') || '' : ''; }
    return country[p.loc] === 'USA';
  }
  function tally(p) { var n = deptName[p.dept]; if (n && counted(p)) deptOf[n].have = (deptOf[n].have || 0) + 1; }
  function neediest() {
    var pick = DEPARTMENTS[0], low = Infinity;
    for (var n = 0; n < DEPARTMENTS.length; n++) { var full = (DEPARTMENTS[n].have || 0) / DEPARTMENTS[n].people; if (full < low) { low = full; pick = DEPARTMENTS[n]; } }
    return pick;
  }
  for (i = 0; i < people.length; i++) if (people[i].dept) tally(people[i]);
  var filled = {}, order = [];
  for (i = 0; i < people.length; i++) {
    var p = people[i];
    if (cast[p.user]) continue;
    var fill = {}, how = [];
    if (!p.loc) { p.loc = fill.location = place[HOME]; how.push('location blank -> "' + HOME + '"'); if (p.dept) tally(p); }
    if (!p.dept) { d = neediest(); p.dept = fill.department = d.id; how.push('department blank -> "' + d.name + '"'); tally(p); }
    d = deptOf[deptName[p.dept]];
    if (!p.mgr && d && d.headId) { p.mgr = fill.manager = d.headId; how.push('manager blank -> "' + label('sys_user', d.headId, 'name') + '"'); }
    if (!how.length) { counts.skipped++; continue; }
    if (!update('sys_user', p.id, fill, p.user)) continue;
    var key = how.join('; ');
    if (!filled[key]) { filled[key] = []; order.push(key); }
    filled[key].push(p.user);
  }
  for (i = 0; i < order.length; i++) list(verb(false) + filled[order[i]].length + (filled[order[i]].length === 1 ? ' person, ' : ' people, ') + order[i] + ': ', filled[order[i]]);

  var runner = new GlideRecord('sys_user');
  if (runner.get(gs.getUserID()) && !byUser[runner.getValue('user_name')]) {
    var runnerName = runner.getValue('user_name'), runnerPlace = alive('cmn_location', runner.getValue('location'));
    if (!runnerPlace) {
      if (update('sys_user', runner.getUniqueValue(), { location: place[HOME] }, runnerName)) log(verb(false) + runnerName + ' (you): location blank -> "' + HOME + '"');
    } else if (runnerPlace !== place[HOME]) report('you are signed in as ' + runnerName + ', located at ' + text(label('cmn_location', runnerPlace, 'name')) +
      ', so requests you place are not supplied by San Diego South Warehouse. Set the location to ' + HOME + ' by hand to match the stories');
    else counts.skipped++;
  }

  // ---- 6. extra people ----
  var next = 0, added = 0;
  function candidate() { // a made-up name nobody on the instance has
    for (;;) {
      var n = next++;
      if (n >= FIRST.length * LAST.length) return null;
      var first = FIRST[n % FIRST.length], last = LAST[(n + 7 * Math.floor(n / FIRST.length)) % LAST.length], name = (first + '.' + last).toLowerCase();
      if (!byUser[name] && !user(name)) return { n: n + 1, first: first, last: last, user: name };
    }
  }
  for (i = 0; i < DEPARTMENTS.length; i++) {
    d = DEPARTMENTS[i];
    var names = [], short_ = d.people - (d.have || 0);
    for (j = 0; j < short_; j++) {
      var x = added < MAX_NEW ? candidate() : null;
      if (!x) { fail('extra people for ' + d.name + ': stopped after ' + added + ' in this run'); break; }
      var pad = ('000' + x.n).slice(-4), titles = TITLES[d.name];
      var nid = insert('sys_user', { user_name: x.user, first_name: x.first, last_name: x.last, email: x.user + '@example.com', title: titles[j % titles.length],
        department: d.id, location: place[HOME], manager: d.headId || '', active: true, employee_number: MARK + pad }, 'extra person ' + x.user);
      if (!nid) continue;
      added++;
      var extra = { id: nid, user: x.user, dept: d.id, loc: place[HOME], mgr: d.headId, mark: true };
      people.push(extra);
      byUser[x.user] = extra;
      tally(extra);
      names.push(x.user);
    }
    if (names.length) list(verb(true) + names.length + ' extra people to ' + d.name + ': ', names);
  }

  // ---- 7. department groups ----
  for (i = 0; i < DEPARTMENTS.length; i++) {
    d = DEPARTMENTS[i];
    if (!d.headId) continue;
    var groupName = d.name + ' Department', grp = new GlideRecord('sys_user_group');
    grp.addQuery('name', groupName);
    grp.setLimit(1);
    grp.query();
    if (grp.next()) {
      d.group = grp.getUniqueValue();
      var gset = {}, gwas = [], oldMgr = grp.getValue('manager') || '';
      if (oldMgr !== d.headId) { gset.manager = d.headId; gwas.push('manager ' + text(label('sys_user', oldMgr, 'name')) + ' -> "' + label('sys_user', d.headId, 'name') + '"'); }
      if (!on(grp.getValue('active'))) { gset.active = true; gwas.push('Active "off" -> "on"'); }
      if (!gwas.length) counts.skipped++;
      else if (update('sys_user_group', d.group, gset, 'group ' + groupName)) log(verb(false) + 'group ' + groupName + ': ' + gwas.join('; '));
      var gr = new GlideRecord('sys_group_has_role');
      gr.addQuery('group', d.group);
      gr.setLimit(1);
      gr.query();
      if (gr.hasNext()) { report('group ' + groupName + ' already exists and gives its members access (it has roles), so nobody was added to it'); d.group = null; continue; }
    } else {
      d.group = insert('sys_user_group', { name: groupName, manager: d.headId, active: true, description: TAG + ';purpose:everyone in ' + d.name }, 'group ' + groupName);
      if (!d.group) continue;
      log(verb(true) + 'group ' + groupName + ', managed by ' + label('sys_user', d.headId, 'name'));
    }
    var member = {}, gone = [], m = new GlideRecord('sys_user_grmember');
    m.addQuery('group', d.group);
    m.query();
    while (m.next()) member[m.getValue('user')] = true;
    var joined = [];
    for (j = 0; j < people.length; j++) {
      if (deptName[people[j].dept] !== d.name) continue;
      if (member[people[j].id]) { counts.skipped++; delete member[people[j].id]; continue; }
      if (insert('sys_user_grmember', { group: d.group, user: people[j].id }, people[j].user + ' in ' + groupName)) joined.push(people[j].user);
    }
    if (joined.length) list(verb(true) + joined.length + ' members to ' + groupName + ': ', joined);
    for (var left in member) gone.push(label('sys_user', left, 'name') || 'an empty member record');
    if (gone.length) { counts.reported++; list('REPORT ' + groupName + ' still holds ' + gone.length + ' who are not in ' + d.name + ' (remove them by hand): ', gone); }
  }

  // ---- 8. approver ----
  var approver = cast[APPROVER], approvers = approver && byName('sys_user_group', 'Catalog Request Approvers > $1000');
  if (approver && !approvers) report('catalog requests have no approver group yet: "Check and fix" (script 156) adds it, with ' + label('sys_user', approver.id, 'name') + ' in it');
  if (approvers) {
    var there = false, others = [], a = new GlideRecord('sys_user_grmember');
    a.addQuery('group', approvers);
    a.addQuery('user.active', true);
    a.query();
    while (a.next()) { if (a.getValue('user') === approver.id) there = true; else others.push(label('sys_user', a.getValue('user'), 'name')); }
    if (there) counts.skipped++;
    else if (insert('sys_user_grmember', { group: approvers, user: approver.id }, 'approver')) log(verb(true) + label('sys_user', approver.id, 'name') + ' to the approvers of requests over $1,000');
    if (others.length) report('requests over $1,000 also ask ' + others.slice(0, 5).join(', ') + (others.length > 5 ? ' and ' + (others.length - 5) + ' more' : '') +
      '. Remove them from the group "Catalog Request Approvers > $1000" by hand if only ' + label('sys_user', approver.id, 'name') + ' should approve');
    var rule = new GlideRecord('sysrule_approvals');
    rule.addQuery('name', 'Catalog Request Approval > $1000');
    rule.addQuery('description', 'STARTSWITH', 'source:itam-demo-data');
    rule.setLimit(1);
    rule.query();
    if (rule.next() && rule.getValue('user') !== approver.id) {
      var oldUser = label('sys_user', rule.getValue('user'), 'name');
      if (update('sysrule_approvals', rule.getUniqueValue(), { user: approver.id }, 'approval rule'))
        log(verb(false) + 'approval rule for requests over $1,000: approver ' + text(oldUser) + ' -> "' + label('sys_user', approver.id, 'name') + '"');
    }
  }

  // Verify (read-only): read the cast, the heads, the headcounts and the group sizes back from the instance.
  if (!DRY_RUN) {
    var bad = [];
    for (i = 0; i < CAST.length; i++) {
      var v = user((CAST[i][0] + '.' + CAST[i][1]).toLowerCase());
      if (!v || !on(v.getValue('active')) || v.getValue('title') !== CAST[i][2] || v.getValue('department') !== deptOf[CAST[i][3]].id || v.getValue('location') !== place[CAST[i][4]]) bad.push(CAST[i][0] + ' ' + CAST[i][1]);
    }
    for (i = 0; i < DEPARTMENTS.length; i++) {
      d = DEPARTMENTS[i];
      var dg = new GlideRecord('cmn_department');
      if (!dg.get(d.id) || dg.getValue('dept_head') !== d.headId) bad.push('head of ' + d.name);
      if ((d.have || 0) < d.people) bad.push(d.name + ' has ' + (d.have || 0) + ' of ' + d.people + ' people');
      if (!d.group) continue;
      var inside = {}, want = 0, got = 0, vm = new GlideRecord('sys_user_grmember');
      vm.addQuery('group', d.group);
      vm.query();
      while (vm.next()) inside[vm.getValue('user')] = true;
      for (j = 0; j < people.length; j++) if (deptName[people[j].dept] === d.name) { want++; if (inside[people[j].id]) got++; }
      if (got < want) bad.push(d.name + ' Department holds ' + got + ' of ' + want);
    }
    log('verify: ' + (bad.length ? 'FAIL, not as planned: ' + bad.join('; ') : 'PASS'));
  }
  summary();
})();
