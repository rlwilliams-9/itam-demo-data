// 156-catalog-request-approval (server side): gives catalog requests a way to be approved on an instance that has none. Without it
// a hardware request stays at Not Yet Requested for ever and no flow starts
// (reference/instance-notes/rlwbz1_brazil_patch2_first_build.md, section 5).
//
// INSTANCE-WIDE: the approval rules and the system property apply to every catalog request on the instance, not only to demo
// requests. To revert: delete the property glide.approval_engine.sc_request and the two rules (found by the source tag in Description).
//
// It does nothing on an instance that approves through the platform workflow "Service Catalog Request" (Australia, Brazil patch 1).
// Otherwise it adds only what is missing, as an administrator does on the forms:
//   1. Group "Catalog Request Approvers > $1000", with one active member when it has none.
//   2. Rule "Catalog Request Approval > $1000": a request over $1000 asks that group.
//   3. Rule "Catalog Request Default Approval": a request of $1000 or less is approved at once.
//   4. System property glide.approval_engine.sc_request = approval_engine, only when the property does not exist. An existing value
//      is reported and never changed.
// The rules' text is configuration the platform runs later on its own; this script changes no request and no approval.
//
// Natural keys: group name; rule name + table; property name. Idempotent. Inserts only: no updates, no deletes. ES5 only.
// Background script, global scope (Demo Builder, or the MCP SN-Execute-Background-Script tool). Output: syslog, messageSTARTSWITHCATAPPR.
// DRY_RUN defaults to true: it only reads and logs. A live run changes how the whole instance approves requests, so it needs the
// user's confirmation. A request placed before the property exists is never re-evaluated: place a new one.
// UNVERIFIED: written 2026-12-29 from the hand setup on a Brazil patch 2 instance; this script itself has not run on an instance.
// The default rule's comment text follows the recorded wording; the original rule's script was not copied character by character.
//
// real-flow: rule-text sysrule_approvals.script

var DRY_RUN = true;
var BUILD_VERSION = 'base-2026.12.29.1';
var APPROVERS = ['eric.schroeder', 'fred.luddy']; // first active one becomes the member; else the user running the script

(function () {
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
  var GROUP = 'Catalog Request Approvers > $1000';
  var PROPERTY = 'glide.approval_engine.sc_request';
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('CATAPPR ' + m); }
  function summary() {
    log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped +
      ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  }

  function workflow() {
    var w = new GlideRecord('wf_workflow');
    if (!w.isValid()) return false;
    w.addQuery('name', 'Service Catalog Request');
    w.setLimit(1);
    w.query();
    return w.hasNext();
  }
  function groupId() {
    var g = new GlideRecord('sys_user_group');
    g.addQuery('name', GROUP);
    g.addActiveQuery();
    g.setLimit(1);
    g.query();
    return g.next() ? g.getUniqueValue() : null;
  }
  function hasMember(id) {
    var m = new GlideRecord('sys_user_grmember');
    m.addQuery('group', id);
    m.addQuery('user.active', true);
    m.setLimit(1);
    m.query();
    return m.hasNext();
  }
  function approver() {
    for (var i = 0; i < APPROVERS.length; i++) {
      var u = new GlideRecord('sys_user');
      u.addQuery('user_name', APPROVERS[i]);
      u.addActiveQuery();
      u.setLimit(1);
      u.query();
      if (u.next()) return { id: u.getUniqueValue(), name: APPROVERS[i] };
    }
    return { id: gs.getUserID(), name: gs.getUserName() };
  }
  function hasRule(name) {
    var r = new GlideRecord('sysrule_approvals');
    r.addQuery('table', 'sc_request');
    r.addQuery('name', name);
    r.addActiveQuery();
    r.setLimit(1);
    r.query();
    return r.hasNext();
  }
  function property() {
    var p = new GlideRecord('sys_properties');
    p.addQuery('name', PROPERTY);
    p.setLimit(1);
    p.query();
    return p.next() ? { value: p.getValue('value') || '' } : null;
  }
  function made(id, gr, label) {
    if (id) { counts.created++; log('CREATED ' + label); } else { counts.failed++; log('FAIL ' + label + ': ' + gr.getLastErrorMessage()); }
    return id;
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' user=' + gs.getUserName());
  if (workflow()) {
    counts.skipped++;
    log('SKIP this instance approves catalog requests through the workflow "Service Catalog Request"; nothing to add');
    log('verify: approval route present PASS');
    summary();
    return;
  }

  // 1. Group and member
  var who = approver();
  var gid = groupId();
  if (gid) { counts.skipped++; log('SKIP group "' + GROUP + '" exists'); }
  else if (DRY_RUN) { counts.created++; log('WOULD CREATE group "' + GROUP + '"'); }
  else {
    var g = new GlideRecord('sys_user_group');
    g.initialize();
    g.setValue('name', GROUP);
    g.setValue('description', TAG + ';purpose:approves catalog requests over $1000');
    gid = made(g.insert(), g, 'group "' + GROUP + '"');
  }
  if (gid && hasMember(gid)) { counts.skipped++; log('SKIP the group has an active member'); }
  else if (DRY_RUN) { counts.created++; log('WOULD CREATE group member ' + who.name); }
  else if (gid) {
    var m = new GlideRecord('sys_user_grmember');
    m.initialize();
    m.setValue('group', gid);
    m.setValue('user', who.id);
    made(m.insert(), m, 'group member ' + who.name);
  }

  // 2 and 3. The two approval rules
  var RULES = [
    { name: 'Catalog Request Approval > $1000', order: 100, condition: 'price>1000^approval=not requested^EQ', set: 'requested', ask: true,
      text: 'current.approval = "requested";' },
    { name: 'Catalog Request Default Approval', order: 999, condition: 'price<=1000^approval!=approved^EQ', set: 'approved', ask: false,
      text: 'current.comments = "Request automatically approved for total price <= $1000";' }
  ];
  for (var i = 0; i < RULES.length; i++) {
    var rule = RULES[i], label = 'rule "' + rule.name + '"';
    if (hasRule(rule.name)) { counts.skipped++; log('SKIP ' + label + ' exists'); continue; }
    if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + label + ' (' + rule.condition + ')'); continue; }
    if (rule.ask && !gid) { counts.failed++; log('FAIL ' + label + ': its approver group could not be created'); continue; }
    var r = new GlideRecord('sysrule_approvals');
    r.initialize();
    r.setValue('name', rule.name);
    r.setValue('table', 'sc_request');
    r.setValue('order', rule.order);
    r.setValue('active', true);
    r.setValue('run_rule_before', true);
    r.setValue('condition', rule.condition);
    r.setValue('set_state', rule.set);
    r.setValue('script', rule.text);
    r.setValue('description', TAG + ';purpose:catalog request approval');
    if (rule.ask) { r.setValue('group', gid); r.setValue('user', who.id); }
    made(r.insert(), r, label);
  }

  // 4. The property that lets approval rules run on catalog requests (last, so no request meets a half-built setup)
  var prop = property();
  if (prop && prop.value === 'approval_engine') { counts.skipped++; log('SKIP property ' + PROPERTY + ' is already approval_engine'); }
  else if (prop) { counts.reported++; log('REPORT property ' + PROPERTY + ' exists with value "' + prop.value + '"; left as it is'); }
  else if (DRY_RUN) { counts.created++; log('WOULD CREATE property ' + PROPERTY + ' = approval_engine (applies to every catalog request on the instance)'); }
  else {
    var p = new GlideRecord('sys_properties');
    p.initialize();
    p.setValue('name', PROPERTY);
    p.setValue('type', 'string');
    p.setValue('value', 'approval_engine');
    p.setValue('description', TAG + ';purpose:approval rules run on catalog requests');
    made(p.insert(), p, 'property ' + PROPERTY + ' = approval_engine');
  }

  // Verify (read-only)
  var missing = [], id = groupId();
  if (!id) missing.push('group'); else if (!hasMember(id)) missing.push('group member');
  for (var j = 0; j < RULES.length; j++) if (!hasRule(RULES[j].name)) missing.push('rule "' + RULES[j].name + '"');
  if (!property()) missing.push('property');
  log('verify: ' + (missing.length ? 'missing ' + missing.join(', ') : 'approval route present') + (DRY_RUN ? ' (dry run, expected unchanged)' : missing.length ? ' FAIL' : ' PASS'));
  summary();
})();
