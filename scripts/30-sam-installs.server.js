// 30-sam-installs (server side): writes the software installs a discovery feed would write (cmdb_sam_sw_install) on existing CIs.
// Run order: first SAM script. Needs the HAM CIs from scripts 02-03 and the base-data Mac computers.
// Why server side: ACLs on cmdb_sam_sw_install deny every field write and the create to all users, including admin and sam_admin
// (`cmdb_sam_sw_install.*` write = nobody, create = nobody, read 2026-10-27). A REST insert as admin succeeded but ignored every
// field (5 blank rows, see "Adopt" below). Installs are written by discovery, import and integrations, which run as system, so
// a background script (system context, same as those feeds) stands in for the feed. 30-sam-installs.mjs verifies over REST.
//
// Real flow: only raw discovered values are written (publisher, display name, version, dates, host). The platform's own rules
// then build the primary key, create and normalize the discovery model and stamp norm_product/norm_publisher (business rules
// "Build Primary Key" and "Create a Software Normalization", read 2026-10-27; workflow is NOT disabled, so they fire). Nothing
// computed is written: not discovery_model, norm_*, software_model, flags, results.
//
// Run as a background script through the MCP SN-Execute-Background-Script tool. Output goes to syslog:
// messageSTARTSWITHSAMINST. DRY_RUN defaults to true (reads and logs the plan only); set it to false to write, only on rlwap4
// and only when the user has said so. SAM_PHASE 'probe' writes one install per product; 'full' writes the whole set.
// Re-running is safe: an install is found by host + display name + version + marker and skipped.
//
// Runs as: written for and verified through the MCP SN-Execute-Background-Script tool (a sys_trigger job, system context).
// Run on the Scripts - Background page as an admin user: UNVERIFIED (not tried). Expected to work, because GlideRecord does
// not apply ACLs and the business rules fire the same way; differences to expect are sys_created_by = that user instead of
// system, and the SAMINST lines may also print on the page. Keep `var DRY_RUN` and `var PHASE` as top-level `var` lines:
// callers replace them in the submitted text.
//
// Hosts for the Adobe products ('base-mac'). Rule "tags": the 60 base-data Macs named in BASE_MAC_TAGS (rlwap4 base data;
// the manifest and license positions depend on this set). Used whenever at least one tag is found, so rlwap4 is unchanged.
// Rule "fallback": used only when none of the tags is found (an instance without that base data). In-use, assigned
// cmdb_ci_computer rows that are not demo CIs, Apple first (CI or model manufacturer starts with "Apple"), then any other,
// each ordered by name then sys_id, up to BASE_MAC_TAGS.length hosts. To keep re-runs on the same hosts if the base data
// later changes, each product's existing tagged installs come first in fallback mode. The log line
// "SAMINST hosts: rule=tags|fallback ..." says which rule chose the hosts.
//
// Keep PRODUCTS and the host rule in step with scripts/lib/software-set.mjs (the verify reads that file). Expected result: manifests/software-asset-management.md

var DRY_RUN = true;
var PHASE = 'probe';
var BUILD_VERSION = 'sam-2026.10.27.1';
var MARKER = 'source:itam-demo-data';
var BASE_MAC_TAGS = ['P1000240', 'P1000396', 'P1000403', 'P1000410', 'P1000417', 'P1000477', 'P1000484', 'P1000491', 'P1000498', 'P1000505',
  'P1000512', 'P1000519', 'P1000526', 'P1000533', 'P1000540', 'P1000547', 'P1000554', 'P1000561', 'P1000568', 'P1000575',
  'P1000582', 'P1000589', 'P1000596', 'P1000603', 'P1000610', 'P1000617', 'P1000624', 'P1000631', 'P1000638', 'P1000645',
  'P1000652', 'P1000659', 'P1000666', 'P1000673', 'P1000680', 'P1000687', 'P1000694', 'P1000701', 'P1000708', 'P1000715',
  'P1000722', 'P1000729', 'P1000736', 'P1000743', 'P1000750', 'P1000757', 'P1000764', 'P1000771', 'P1000778', 'P1000785',
  'P1000792', 'P1000799', 'P1000806', 'P1000813', 'P1000820', 'P1000827', 'P1000834', 'P1000841', 'P1000848', 'P1000855'];
var FALLBACK_TIERS = [
  { why: 'apple', query: 'install_status=1^assigned_toISNOTEMPTY^sys_class_name=cmdb_ci_computer^manufacturer.nameSTARTSWITHApple^ORmodel_id.manufacturer.nameSTARTSWITHApple' },
  { why: 'other', query: 'install_status=1^assigned_toISNOTEMPTY^sys_class_name=cmdb_ci_computer' }
];
var PRODUCTS = [
  { key: 'office',  hostGroup: 'itd-computers', count: 16, publisher: 'Microsoft Corporation', display_name: 'Microsoft Office Professional Plus 2021', version: '16.0.14332.20255', staleFrom: 99, staleDays: 0 },
  { key: 'visio',   hostGroup: 'itd-computers', count: 6,  publisher: 'Microsoft Corporation', display_name: 'Microsoft Visio Professional 2021',        version: '16.0.14332.20255', staleFrom: 4,  staleDays: 150 },
  { key: 'project', hostGroup: 'itd-computers', count: 4,  publisher: 'Microsoft Corporation', display_name: 'Microsoft Project Professional 2021',      version: '16.0.14332.20255', staleFrom: 3,  staleDays: 130 },
  { key: 'acrobat', hostGroup: 'base-mac',      count: 40, publisher: 'Adobe Inc.',            display_name: 'Adobe Acrobat Pro DC',                     version: '24.002.20736',     staleFrom: 28, staleDays: 120 },
  { key: 'photoshop', hostGroup: 'base-mac',    count: 20, publisher: 'Adobe Inc.',            display_name: 'Adobe Photoshop 2025',                     version: '26.0.0',           staleFrom: 14, staleDays: 100 }
];

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMINST ' + m); }

function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getDate().getValue(); }

function hosts() {
  var itd = [], base = [];
  var g = new GlideRecord('cmdb_ci_computer');
  g.addEncodedQuery('commentsSTARTSWITHsource:itam-demo-data^install_status=1^assigned_toISNOTEMPTY^sys_class_name=cmdb_ci_computer');
  g.orderBy('name'); g.query();
  while (g.next()) itd.push({ id: g.getUniqueValue(), name: g.getValue('name') });
  var found = 0;
  BASE_MAC_TAGS.forEach(function (t) {
    var c = new GlideRecord('cmdb_ci_computer');
    c.addEncodedQuery('asset.asset_tag=' + t); c.setLimit(1); c.query();
    var ok = c.next();
    if (ok) found++;
    base.push(ok ? { id: c.getUniqueValue(), name: c.getValue('name') + ' (' + t + ')' } : null);
  });
  var rule = 'tags', tiers = '';
  if (!found) { rule = 'fallback'; var fb = fallbackHosts(); base = fb.hosts; tiers = fb.tiers; }
  return { 'itd-computers': itd, 'base-mac': base, rule: rule, tagsFound: found, tiers: tiers };
}

// Fallback rule (see header): only when no BASE_MAC_TAGS entry exists on the instance.
function fallbackHosts() {
  var out = [], seen = {}, per = [];
  FALLBACK_TIERS.forEach(function (t) {
    var before = out.length;
    var g = new GlideRecord('cmdb_ci_computer');
    g.addEncodedQuery(t.query); g.orderBy('name'); g.orderBy('sys_id'); g.query();
    while (out.length < BASE_MAC_TAGS.length && g.next()) {
      var id = g.getUniqueValue();
      if (seen[id] || String(g.getValue('comments') || '').indexOf(MARKER) === 0) continue;
      seen[id] = 1;
      var tag = g.asset.asset_tag.toString();
      out.push({ id: id, name: g.getValue('name') + (tag ? ' (' + tag + ')' : '') });
    }
    per.push(t.why + ' ' + (out.length - before));
  });
  return { hosts: out, tiers: per.join(', ') };
}

// Fallback only: a product's hosts that already carry its tagged install come first (by name), then the rule's picks,
// so a re-run after the base data changes does not move installs to new hosts.
function stickyHosts(p, picked) {
  var have = [], seen = {};
  var x = new GlideRecord('cmdb_sam_sw_install');
  x.addQuery('display_name', p.display_name); x.addQuery('version', p.version); x.addQuery('instance_key', MARKER);
  x.addNotNullQuery('installed_on'); x.query();
  while (x.next()) {
    var id = x.getValue('installed_on');
    if (!seen[id]) { seen[id] = 1; have.push({ id: id, name: x.installed_on.getDisplayValue() }); }
  }
  have.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : (a.id < b.id ? -1 : 1); });
  return have.concat(picked.filter(function (h) { return !seen[h.id]; }));
}

// Blank rows left by a REST insert whose field values were dropped by ACLs (2026-10-27). Filled in, never deleted.
function blankRows() {
  var out = [];
  var g = new GlideRecord('cmdb_sam_sw_install');
  g.addEncodedQuery('display_nameISEMPTY^installed_onISEMPTY^instance_keyISEMPTY^sys_created_by=admin^sys_created_on>=2026-10-27');
  g.orderBy('sys_created_on'); g.query();
  while (g.next()) out.push(g.getUniqueValue());
  return out;
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' PHASE=' + PHASE);
  var hs = hosts();
  var pool = blankRows();
  log('hosts: rule=' + hs.rule + ' (' + hs.tagsFound + '/' + BASE_MAC_TAGS.length + ' base Mac tags found' + (hs.tiers ? '; fallback picks: ' + hs.tiers : '') + '); ' +
    hs['itd-computers'].length + ' tagged computers, ' + hs['base-mac'].length + ' base-mac hosts; blank rows to adopt: ' + pool.length);
  PRODUCTS.forEach(function (p) {
    var n = PHASE === 'probe' ? 1 : p.count;
    var list = hs.rule === 'fallback' && p.hostGroup === 'base-mac' ? stickyHosts(p, hs['base-mac']) : hs[p.hostGroup];
    for (var i = 0; i < n; i++) {
      var host = list[i];
      var label = p.display_name + ' on ' + (host ? host.name : 'host#' + i);
      if (!host) { counts.skipped++; log('SKIP ' + label + ': no host'); continue; }
      var ex = new GlideRecord('cmdb_sam_sw_install');
      ex.addQuery('installed_on', host.id); ex.addQuery('display_name', p.display_name); ex.addQuery('version', p.version); ex.addQuery('instance_key', MARKER);
      ex.setLimit(1); ex.query();
      if (ex.next()) {
        // `active` is read-only with default false; a feed sets it true to say the install is present on the device.
        // The probe run (2026-10-27) wrote it without, so bring those rows in line.
        if (ex.getValue('active') !== '1') {
          log((DRY_RUN ? 'WOULD SET ' : 'SET ') + 'active on ' + label);
          if (!DRY_RUN) { ex.setValue('active', true); ex.update(); }
          counts.updated++;
        } else { counts.skipped++; log('SKIP ' + label + ': already present'); }
        continue;
      }
      var stale = i >= p.staleFrom;
      var vals = {
        installed_on: host.id, display_name: p.display_name, publisher: p.publisher, version: p.version,
        install_date: daysAgo(60 + ((i * 17) % 300)) + ' 09:00:00', last_scanned: daysAgo(1 + (i % 3)),
        last_used: daysAgo(stale ? p.staleDays + ((i * 7) % 40) : 1 + ((i * 3) % 28)),
        discovery_source: 'ServiceNow', instance_key: MARKER, active: true
      };
      var adopt = i === 0 && pool.length ? pool.shift() : null;
      log((DRY_RUN ? 'WOULD ' : '') + (adopt ? 'ADOPT ' : 'CREATE ') + label + ' (last used ' + vals.last_used + ')');
      if (DRY_RUN) { counts[adopt ? 'updated' : 'created']++; continue; }
      try {
        var gr = new GlideRecord('cmdb_sam_sw_install');
        if (adopt) gr.get(adopt); else gr.initialize();
        for (var k in vals) gr.setValue(k, vals[k]);
        if (adopt) { gr.update(); counts.updated++; } else { gr.insert(); counts.created++; }
      } catch (e) { counts.failed++; log('FAIL ' + label + ': ' + e); }
    }
  });
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
