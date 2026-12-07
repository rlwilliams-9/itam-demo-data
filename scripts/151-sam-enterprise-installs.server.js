// 151-sam-enterprise-installs (server side): writes the software installs a discovery or SCCM/Jamf feed would report on the
// new In-use devices from script 149 (cmdb_sam_sw_install), picked by department so each product has a believable user base.
// STAND-IN (same exception as script 30): no discovery runs on this demo instance, and ACLs deny every create/write on
// cmdb_sam_sw_install except to system-context feeds, so a background script stands in for the feed. Only raw discovered
// values are written (publisher, display name, version, dates, host); the platform's rules build the primary key, create
// and normalize the discovery model and set norm_*. Nothing computed is written. Tag: instance_key = source:itam-demo-data.
//
// Host rule: a product goes on the user's slot-1 device (laptop) from script 149 (marker purpose:ent-inuse <user>#1;);
// products with slots [1,2] also go on the slot-2 desktop, so a Per User metric counts the user once across two devices.
// Consumer rule (deterministic): for each [department, count] in a product's USERS, take the department's US users ordered
// by user_name, starting at offset (product index * 7) mod department size, wrapping; count -1 = everyone in it.
// last_used: the last STALE of a product's installs are 95-160 days ago (reclamation candidates), the rest 1-28 days.
// Expected consumption and rights: script 152 and manifests/software-asset-management.md.
//
// PHASE 'probe' writes one install per product (to check normalization lands each on a content-library product before the
// full run); 'full' writes all. Where each display name normalizes (probe 2026-12-07): reference/tables/SAM_Normalization_and_Software_Models.md.
// Tableau and SAP GUI do not normalize on this content library: they stay as unrecognised titles on purpose.
// Runs as: background script through the MCP SN-Execute-Background-Script tool (system context). ES5 only.
// Output: syslog, message STARTSWITH ENTINST. Keep `var DRY_RUN` and `var PHASE` as top-level lines: callers replace them.

var DRY_RUN = true;
var PHASE = 'probe';
var BUILD_VERSION = 'sam-2026.12.07.1';
var MARKER = 'source:itam-demo-data';
var USER_QUERY = 'active=true^location.country=USA';
var ALL = [['*', -1]];
var PRODUCTS = [
  { key: 'm365apps', publisher: 'Microsoft Corporation', display_name: 'Microsoft 365 Apps for enterprise - en-us', version: '16.0.18227.20162', users: ALL, slots: [1, 2], stale: 0 },
  { key: 'teams', publisher: 'Microsoft Corporation', display_name: 'Microsoft Teams', version: '24335.206.3315.1885', users: ALL, slots: [1, 2], stale: 0 },
  { key: 'visio', publisher: 'Microsoft Corporation', display_name: 'Microsoft Visio - en-us', version: '16.0.18227.20162', users: [['IT', -1], ['Development', 18], ['Product Management', -1]], slots: [1], stale: 8 },
  { key: 'project', publisher: 'Microsoft Corporation', display_name: 'Microsoft Project - en-us', version: '16.0.18227.20162', users: [['Product Management', -1], ['IT', 5], ['Development', 5]], slots: [1], stale: 4 },
  { key: 'acrobat', publisher: 'Adobe Inc.', display_name: 'Adobe Acrobat (64-bit)', version: '25.001.20432', users: [['Sales', -1], ['Finance', -1], ['HR', -1], ['Customer Support', 15]], slots: [1], stale: 6 },
  { key: 'creativecloud', publisher: 'Adobe Inc.', display_name: 'Adobe Creative Cloud', version: '6.4.0.361', users: [['Product Management', -1], ['Development', 8]], slots: [1], stale: 5 },
  { key: 'zoom', publisher: 'Zoom Video Communications, Inc.', display_name: 'Zoom Workplace (64-bit)', version: '6.3.1.53175', users: ALL, slots: [1], stale: 20 },
  { key: 'slack', publisher: 'Slack Technologies Inc.', display_name: 'Slack', version: '4.41.105', users: [['Development', -1], ['IT', -1], ['Product Management', -1]], slots: [1], stale: 0 },
  // Tableau Desktop is not in the content library (probe 2026-12-07: not normalized). Kept as one unrecognised install (the probe's);
  // the analytics licence story moved to Alteryx Designer (last entry, so the other products' consumer offsets do not change).
  { key: 'tableau', publisher: 'Tableau Software', display_name: 'Tableau 2024.3 (20243.24.1112.0334)', version: '2024.3.1', users: [['Finance', 1]], slots: [1], stale: 0 },
  { key: 'box', publisher: 'Box, Inc.', display_name: 'Box', version: '2.42.213', users: [['Sales', -1], ['Development', -1], ['IT', -1], ['Product Management', -1], ['Finance', -1], ['HR', -1]], slots: [1], stale: 10 },
  { key: 'autocad', publisher: 'Autodesk, Inc.', display_name: 'Autodesk AutoCAD 2025', version: '25.0.58.0', users: [['IT', 3], ['Development', 3]], slots: [1], stale: 2 },
  { key: 'sapgui', publisher: 'SAP', display_name: 'SAP GUI for Windows 8.00 (Patch 9)', version: '8.00.9', users: [['Finance', -1], ['Sales', 8]], slots: [1], stale: 0 },
  { key: 'alteryx', publisher: 'Alteryx, Inc.', display_name: 'Alteryx Designer', version: '2024.2.1.42', users: [['Finance', -1], ['Product Management', -1], ['Sales', 9]], slots: [1], stale: 0 }
];

(function () {
  var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
  function log(m) { gs.info('ENTINST ' + m); }
  function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getDate().getValue(); }
  log('start build=' + BUILD_VERSION + ' dry_run=' + DRY_RUN + ' phase=' + PHASE);

  // US users by department, ordered by user_name
  var depts = {}, everyone = [];
  var u = new GlideRecord('sys_user'); u.addEncodedQuery(USER_QUERY); u.orderBy('user_name'); u.query();
  while (u.next()) { var x = u.getValue('user_name'), d = u.department.getDisplayValue() || ''; (depts[d] = depts[d] || []).push(x); everyone.push(x); }

  function host(user, slot) {
    var a = new GlideRecord('alm_hardware');
    a.addQuery('comments', 'CONTAINS', 'purpose:ent-inuse ' + user + '#' + slot + ';'); a.setLimit(1); a.query();
    return a.next() && a.getValue('ci') ? { id: a.getValue('ci'), name: a.ci.getDisplayValue() } : null;
  }

  var pending = 0, expected = {};
  PRODUCTS.forEach(function (p, pi) {
    var picked = [];
    p.users.forEach(function (rule) {
      var pool = rule[0] === '*' ? everyone : (depts[rule[0]] || []);
      var n = rule[1] < 0 ? pool.length : Math.min(rule[1], pool.length);
      var start = pool.length ? (pi * 7) % pool.length : 0;
      for (var i = 0; i < n; i++) picked.push(pool[(start + i) % pool.length]);
    });
    expected[p.key] = picked.length;
    var todo = PHASE === 'probe' ? picked.slice(0, 1) : picked;
    todo.forEach(function (user, i) {
      var stale = i >= picked.length - p.stale;
      p.slots.forEach(function (slot) {
        var h = host(user, slot);
        var label = p.display_name + ' on ' + (h ? h.name : '<' + user + '#' + slot + ' from 149>');
        if (!h) {
          var planned = new GlideRecord('sys_user'); planned.addQuery('user_name', user); planned.query();
          // slot 2 exists only for departments script 149 gives a desktop; count it as pending only when 149 would make it
          if (slot === 2 && ['Development', 'IT', 'Product Management', 'Finance'].indexOf(planned.next() ? planned.department.getDisplayValue() : '') < 0) return;
          pending++; if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + label + ' (host pending)'); } else { counts.skipped++; log('SKIP ' + label + ': no host yet, run 149 first'); }
          return;
        }
        var ex = new GlideRecord('cmdb_sam_sw_install');
        ex.addQuery('installed_on', h.id); ex.addQuery('display_name', p.display_name); ex.addQuery('version', p.version); ex.addQuery('instance_key', MARKER);
        ex.setLimit(1); ex.query();
        if (ex.next()) { counts.skipped++; return; }
        var vals = {
          installed_on: h.id, display_name: p.display_name, publisher: p.publisher, version: p.version,
          install_date: daysAgo(20 + ((i * 17) % 400)) + ' 09:00:00', last_scanned: daysAgo(1 + (i % 3)),
          last_used: daysAgo(stale ? 95 + ((i * 7) % 65) : 1 + ((i * 3) % 28)),
          discovery_source: 'ServiceNow', instance_key: MARKER, active: true
        };
        if (DRY_RUN) { counts.created++; log('WOULD CREATE ' + label + (stale ? ' (stale)' : '')); return; }
        try { var g = new GlideRecord('cmdb_sam_sw_install'); g.initialize(); for (var k in vals) g.setValue(k, vals[k]); g.insert() ? counts.created++ : counts.failed++; }
        catch (e) { counts.failed++; log('FAIL ' + label + ': ' + e); }
      });
    });
  });
  var exp = []; for (var k in expected) exp.push(k + ' ' + expected[k]);
  log('consumers per product: ' + exp.join(', '));

  // Verify (read-only): tagged installs per product, and how many normalized (norm_product set by the platform).
  var res = [], ok = true;
  PRODUCTS.forEach(function (p) {
    var ga = new GlideAggregate('cmdb_sam_sw_install');
    ga.addQuery('display_name', p.display_name); ga.addQuery('instance_key', MARKER); ga.groupBy('norm_product'); ga.addAggregate('COUNT'); ga.query();
    var parts = [], total = 0;
    while (ga.next()) { var c = parseInt(ga.getAggregate('COUNT'), 10); total += c; parts.push((ga.norm_product.getDisplayValue() || 'NOT NORMALIZED') + ' ' + c); }
    res.push(p.key + '=' + total + (parts.length ? ' [' + parts.join(', ') + ']' : ''));
    if (!DRY_RUN && PHASE === 'full' && total < expected[p.key]) ok = false;
  });
  log('verify detail: ' + res.join('; '));
  log('summary: ' + (DRY_RUN ? 'would create ' : 'created ') + counts.created + ' / updated 0 / skipped ' + counts.skipped + ' / failed ' + counts.failed +
    ' (hosts pending 149: ' + pending + ') | verify: ' + (DRY_RUN ? 'DRY' : ok ? 'PASS' : 'FAIL (fewer installs than consumers)'));
})();
