// 148-base-user-titles (server side): gives every active user a job title that fits their department, the way HR would
// enter it on the user record. Title is user-entered reference data (not computed by any flow), so writing it is the real
// flow. Scripts 151 and 152 pick software consumers by department and title, so this runs first.
//
// Scope: active people (PEOPLE query: not web-service-only, not an integration user, user_name without 'svc', 'admin',
// 'agent-' or '@', so service accounts and personal admin logins are left out) whose title is empty, plus any title that
// is a leftover build marker (starts with 'itam-demo-data'). A marker title on an account outside PEOPLE is cleared back
// to empty (it was written by a build, not HR). Existing real titles are never changed. Re-running is a no-op.
// Base data exception (reference/instance-notes/source_tag_convention.md, "Base data"): sys_user has no tag field, so the
// change is found and undone through the syslog lines (TITLES SET <user_name> '<old>' -> '<new>'); every old value was
// empty or the leftover marker. A live run is a bulk update on base data and needs the user's confirmation.
//
// Pick rule (deterministic): users of a department, ordered by user_name, take titles from that department's POOL in
// order, cycling. Pools repeat individual-contributor titles so the mix is realistic (few directors, many specialists).
//
// Runs as: background script through the MCP SN-Execute-Background-Script tool (system context). ES5 only.
// Output: syslog, message STARTSWITH TITLES. Keep `var DRY_RUN` as a top-level line: callers replace it.

var DRY_RUN = true;
var BUILD_VERSION = 'base-2026.12.07.1';
var PEOPLE = 'active=true^web_service_access_onlyISEMPTY^ORweb_service_access_only=false^internal_integration_userISEMPTY^ORinternal_integration_user=false^user_nameNOT LIKEsvc^user_nameNOT LIKEadmin^user_nameNOT LIKEagent-^user_nameNOT LIKE@';
var POOLS = {
  'Sales': ['Account Executive', 'Account Executive', 'Sales Development Representative', 'Senior Account Executive', 'Account Executive',
    'Sales Engineer', 'Sales Development Representative', 'Sales Operations Analyst', 'Regional Sales Manager', 'Customer Success Manager'],
  'Customer Support': ['Support Specialist', 'Support Specialist', 'Senior Support Specialist', 'Support Specialist', 'Technical Support Engineer',
    'Support Team Lead', 'Support Specialist', 'Knowledge Manager'],
  'Development': ['Software Engineer', 'Senior Software Engineer', 'Software Engineer', 'Staff Software Engineer', 'QA Engineer',
    'Software Engineer', 'DevOps Engineer', 'UX Designer', 'Senior Software Engineer', 'Engineering Manager'],
  'IT': ['Service Desk Analyst', 'Systems Administrator', 'Network Engineer', 'IT Asset Manager', 'Service Desk Analyst',
    'Software Asset Manager', 'Security Analyst', 'Systems Administrator', 'IT Manager'],
  'Finance': ['Financial Analyst', 'Accountant', 'Senior Financial Analyst', 'Procurement Specialist', 'Finance Manager'],
  'HR': ['HR Generalist', 'Recruiter', 'HR Business Partner', 'Payroll Specialist', 'HR Manager'],
  'Product Management': ['Product Manager', 'Senior Product Manager', 'Product Designer', 'Product Manager', 'Director of Product Management'],
  '': ['Operations Analyst', 'Project Coordinator', 'Business Analyst', 'Administrative Coordinator', 'Operations Manager']
};

(function () {
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  function log(m) { gs.info('TITLES ' + m); }
  log('start build=' + BUILD_VERSION + ' dry_run=' + DRY_RUN);

  var byDept = {}, kept = 0;
  // Marker titles outside the people scope: clear them (written by a build, not HR data).
  var stray = new GlideRecord('sys_user'); stray.addQuery('title', 'STARTSWITH', 'itam-demo-data'); stray.query();
  while (stray.next()) {
    var inScope = new GlideRecord('sys_user'); inScope.addEncodedQuery(PEOPLE + '^sys_id=' + stray.getUniqueValue()); inScope.setLimit(1); inScope.query();
    if (inScope.hasNext()) continue;
    log((DRY_RUN ? 'WOULD CLEAR ' : 'CLEAR ') + stray.getValue('user_name') + " '" + stray.getValue('title') + "' -> '' (not a person in scope)");
    counts.updated++;
    if (!DRY_RUN) { stray.setValue('title', ''); stray.update(); }
  }
  var u = new GlideRecord('sys_user');
  u.addEncodedQuery(PEOPLE); u.orderBy('user_name'); u.query();
  while (u.next()) {
    var t = u.getValue('title') || '';
    if (t && t.indexOf('itam-demo-data') !== 0) { kept++; continue; }
    var d = u.department.getDisplayValue() || '';
    var key = POOLS.hasOwnProperty(d) ? d : '';
    (byDept[key] = byDept[key] || []).push({ id: u.getUniqueValue(), name: u.getValue('user_name'), old: t, dept: d || '(none)' });
  }
  counts.skipped = kept;

  for (var key in byDept) {
    var list = byDept[key], pool = POOLS[key];
    for (var i = 0; i < list.length; i++) {
      var x = list[i], title = pool[i % pool.length];
      log((DRY_RUN ? 'WOULD SET ' : 'SET ') + x.name + " [" + x.dept + "] '" + x.old + "' -> '" + title + "'");
      if (DRY_RUN) { counts.updated++; continue; }
      var g = new GlideRecord('sys_user');
      if (g.get(x.id)) { g.setValue('title', title); g.update() ? counts.updated++ : counts.failed++; } else counts.failed++;
    }
  }

  // Verify (read-only): no active user without a title, none left with the build marker.
  var empty = new GlideAggregate('sys_user'); empty.addEncodedQuery(PEOPLE); empty.addNullQuery('title'); empty.addAggregate('COUNT'); empty.query();
  var nEmpty = empty.next() ? parseInt(empty.getAggregate('COUNT'), 10) : 0;
  var junk = new GlideAggregate('sys_user'); junk.addQuery('title', 'STARTSWITH', 'itam-demo-data'); junk.addAggregate('COUNT'); junk.query();
  var nJunk = junk.next() ? parseInt(junk.getAggregate('COUNT'), 10) : 0;
  var verify = DRY_RUN ? ('DRY (people without title now ' + nEmpty + ', marker titles ' + nJunk + ')')
    : ((nEmpty === 0 && nJunk === 0) ? 'PASS' : 'FAIL (without title ' + nEmpty + ', marker titles ' + nJunk + ')');
  log('summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped (real title kept) ' + counts.skipped +
    ' / failed ' + counts.failed + ' | verify: ' + verify);
})();
