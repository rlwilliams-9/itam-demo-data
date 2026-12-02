// 50-sam-os-and-rehost (server side): aligns computer OS with hardware make and moves Windows-only installs off Apple hosts.
// Why: the 2026-10-28 inventory (reference/instance-notes/rlwap4_os_inventory.md) found 13 Apple devices showing Windows, 74 demo CIs with
// no OS, and Office/Visio (Windows software) installed on two Apple MacBooks because script 30 chose hosts without checking make.
// Phases, run in this order (set PHASE per run; each is idempotent):
//   'cleanup'  1. delete the inactive "Windows 11 Enterprise" install that the SCCM probe (script 48) created on the MacBook ITD-HW-000016.
//   'rehost'   2. move the 3 Microsoft installs on Apple hosts to Windows laptops (ITD-HW-000088/089). The install is re-created with the same
//                 raw values (dates, last used, source, marker) and the platform rules fire again; the old install, its 3 samp_sw_usage rows
//                 and the reclamation candidate RCC0000008 (Visio on the MacBook) are deleted; usage is re-fed through the platform's own
//                 global.SAMPSoftwareUsageDataSourceIntegration (as script 38); the candidate is re-created by the platform's job.
//   'os'       3. legacy Apple CIs showing Windows -> "Mac OS 10 (OS/X)" (the only Mac value in the base data); 4. demo CIs (asset tag ITD-HW-*)
//                 with no OS get a current one by make: Apple -> macOS Tahoe 26, Dell/HP/Lenovo -> Windows 11 Enterprise (10.0.26100),
//                 PowerEdge servers -> Windows Server 2022, ESX hosts -> ESX 8.0.3. The Windows Server scenario hosts keep what they have.
// Real flow note: OS is normally written by discovery (a feed running as system); this background script stands in for it, as scripts 30/41 do.
// Deletes happen only with DRY_RUN false and the user's confirmation (given 2026-10-28 for these records).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMFIX2 (the 2026-10-28 live run). DRY_RUN defaults to true.
var DRY_RUN = true;
var PHASE = 'all'; // cleanup, rehost, os, or all (runs the three in order)
var BUILD_VERSION = 'sam-2026.10.28.2';
var MARKER = 'source:itam-demo-data';
var MAC_OS = 'macOS Tahoe 26', MAC_VER = '26.0';
var WIN_OS = 'Windows 11 Enterprise', WIN_VER = '10.0.26100';
var SCCM_OS_INSTALL = '5c8c7090fe5857505468cb8a296a0ad9';
// old install sys_id -> asset tag of the Windows laptop that takes it
var MOVES = { 'cf2c254c3bdc9350608ef0ae53e45a1e': 'ITD-HW-000088', '0f2c254c3bdc9350608ef0ae53e45a2f': 'ITD-HW-000088', '032c254c3bdc9350608ef0ae53e45a20': 'ITD-HW-000089' };
var CANDIDATE = 'RCC0000008';
var counts = { created: 0, updated: 0, deleted: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMFIX2 ' + m); }
function ciByTag(tag) { var c = new GlideRecord('cmdb_ci_computer'); c.addQuery('asset_tag', tag); c.setLimit(1); c.query(); return c.next() ? c : null; }

function cleanup() {
  var g = new GlideRecord('cmdb_sam_sw_install');
  if (!g.get(SCCM_OS_INSTALL) || g.getValue('discovery_source') !== 'SG-SCCM') { counts.skipped++; log('cleanup: SCCM OS install not found'); return; }
  log((DRY_RUN ? 'WOULD DELETE ' : 'DELETE ') + 'install ' + g.getValue('display_name') + ' (SG-SCCM, inactive) on ' + g.installed_on.getDisplayValue());
  if (!DRY_RUN) { g.deleteRecord(); } counts.deleted++;
}

function rehost() {
  var usageItems = [];
  for (var oldId in MOVES) {
    var old = new GlideRecord('cmdb_sam_sw_install');
    var tag = MOVES[oldId];
    var host = ciByTag(tag);
    if (!old.get(oldId)) {
      // already moved: the new install must exist on the target
      counts.skipped++; log('SKIP move ' + oldId + ': old install gone'); continue;
    }
    if (!host) { counts.failed++; log('FAIL ' + tag + ': host not found'); continue; }
    var label = old.getValue('display_name') + ' ' + old.installed_on.getDisplayValue() + ' -> ' + host.getValue('name');
    var dup = new GlideRecord('cmdb_sam_sw_install');
    dup.addQuery('installed_on', host.getUniqueValue()); dup.addQuery('display_name', old.getValue('display_name')); dup.addQuery('version', old.getValue('version')); dup.setLimit(1); dup.query();
    var existing = dup.next() ? dup.getUniqueValue() : '';
    log((DRY_RUN ? 'WOULD MOVE ' : 'MOVE ') + label + (existing ? ' (target already has it)' : ''));
    if (DRY_RUN) { counts.created++; counts.deleted++; continue; }
    try {
      var newId = existing;
      if (!newId) {
        var n = new GlideRecord('cmdb_sam_sw_install'); n.initialize();
        ['display_name', 'publisher', 'version', 'install_date', 'last_scanned', 'last_used', 'discovery_source', 'instance_key'].forEach(function (f) { n.setValue(f, old.getValue(f)); });
        n.setValue('installed_on', host.getUniqueValue()); n.setValue('active', true);
        newId = n.insert(); counts.created++;
      }
      var norm = new GlideRecord('cmdb_sam_sw_install'); norm.get(newId);
      usageItems.push({ install: norm, host: host, last_used: old.getValue('last_used') });
      // dependents of the old install
      var oldCi = old.getValue('installed_on'), oldProduct = old.getValue('norm_product');
      var us = new GlideRecord('samp_sw_usage'); us.addQuery('configuration_item', oldCi); us.addQuery('norm_product', oldProduct); us.query();
      while (us.next()) { us.deleteRecord(); counts.deleted++; }
      var lk = new GlideRecord('samp_m2m_candidate_install'); lk.addQuery('software_install', oldId); lk.query();
      while (lk.next()) { var cand = lk.reclamation_candidate.getRefRecord(); lk.deleteRecord(); counts.deleted++;
        if (cand && cand.getValue('number') === CANDIDATE) { log('delete candidate ' + CANDIDATE + ' (state ' + cand.getValue('state') + ')'); cand.deleteRecord(); counts.deleted++; } }
      old.deleteRecord(); counts.deleted++;
    } catch (e) { counts.failed++; log('FAIL ' + label + ': ' + e); }
  }
  if (DRY_RUN || !usageItems.length) return;
  var items = [];
  usageItems.forEach(function (u) {
    var prod = new GlideRecord('samp_sw_product');
    if (!u.install.getValue('norm_product') || !prod.get(u.install.getValue('norm_product'))) { log('usage skipped (not normalized yet): ' + u.install.getValue('display_name')); return; }
    items.push({ configuration_item: u.host.getUniqueValue(), norm_product: u.install.getValue('norm_product'), norm_publisher: prod.getValue('publisher'),
      reclamation_type: 'last_used_date', last_used_time: u.last_used + ' 12:00:00', user: u.host.getValue('assigned_to'), discovery_source: 'ServiceNow' });
  });
  if (items.length) { var reply = new global.SAMPSoftwareUsageDataSourceIntegration().createOrUpdateCI({ items: items });
    var c = {}; reply.items.forEach(function (r) { c[r.status] = (c[r.status] || 0) + 1; }); log('usage feed ' + JSON.stringify(c)); }
}

function setOs(gr, os, ver, why) {
  if (gr.getValue('os') === os && gr.getValue('os_version') === ver) { counts.skipped++; return; }
  if (!DRY_RUN) { gr.setValue('os', os); if (ver) gr.setValue('os_version', ver); gr.update(); }
  counts.updated++; log((DRY_RUN ? 'WOULD SET ' : 'SET ') + gr.getValue('name') + ' (' + gr.getValue('asset_tag') + ') ' + (gr.getValue('os') || '-') + ' -> ' + os + ' [' + why + ']');
}

function osFix() {
  // legacy Apple CIs with a Windows OS (base data)
  var a = new GlideRecord('cmdb_ci_computer');
  a.addEncodedQuery('manufacturer.name=Apple^osLIKEWindows^asset_tagNOT LIKEITD-HW'); a.query();
  while (a.next()) setOs(a, 'Mac OS 10 (OS/X)', '', 'legacy Apple showing Windows');
  // demo CIs
  var d = new GlideRecord('cmdb_ci_computer');
  d.addEncodedQuery('asset_tagSTARTSWITHITD-HW^ORname=ITD-LT-000016'); d.query();
  while (d.next()) {
    var make = d.manufacturer.getDisplayValue(), cls = d.getValue('sys_class_name'), cur = d.getValue('os') || '';
    if (/ITD-HW-0000(3[1-4])/.test(d.getValue('asset_tag')) || d.getValue('name').indexOf('ITD-SV-') === 0) { if (!cur) setOs(d, 'Windows Server 2022', '10.0.20348', 'PowerEdge server'); else counts.skipped++; continue; }
    if (cls === 'cmdb_ci_win_server' || cls === 'cmdb_ci_esx_server') { counts.skipped++; continue; }
    if (make === 'Apple') { if (!cur || /Windows/.test(cur)) setOs(d, MAC_OS, MAC_VER, 'Apple device'); else counts.skipped++; }
    else if (!cur) setOs(d, WIN_OS, WIN_VER, make);
    else counts.skipped++;
  }
  var e = new GlideRecord('cmdb_ci_esx_server'); e.addEncodedQuery('nameSTARTSWITHITD-WSV-ESX^osISEMPTY'); e.query();
  while (e.next()) setOs(e, 'ESX', '8.0.3', 'ESX host');
}

(function () {
  log('start ' + BUILD_VERSION + ' PHASE=' + PHASE + ' DRY_RUN=' + DRY_RUN);
  if (PHASE === 'all' || PHASE === 'cleanup') cleanup();
  if (PHASE === 'all' || PHASE === 'rehost') rehost();
  if (PHASE === 'all' || PHASE === 'os') osFix();
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / deleted ' + counts.deleted + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
