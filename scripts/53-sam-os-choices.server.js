// 53-sam-os-choices (server side): adds current, realistic operating systems to the Operating System dropdown on cmdb_ci_computer
// (sys_choice, element os; child classes inherit) and brings the OS on the demo CIs set by script 50 up to date.
// Research 2026-10-28 (web): macOS 27 Golden Gate shipped 2026-09-14 (Apple silicon only; Tahoe 26.7 and Sequoia 15.8 still receive updates);
// Windows 11 25H2 (build 26200) is the general release, 24H2 is build 26100, 26H1 is for new silicon only; Windows Server 2025 is current
// (build 26100); ESX 8.0 U3 is still shipped, 9.x exists (naming unverified, so ESX hosts are left at ESX 8.0.3); Ubuntu 26.04 LTS was released 2026-04-23.
// Choices added (only the families the demo devices use): macOS Golden Gate 27, macOS Tahoe 26, macOS Sequoia 15, macOS Sonoma 14,
// Windows 11 Pro, Windows 10 Enterprise (support ended 2025-10-14, realistic for a lagging fleet), Windows Server 2025 / 2022 / 2019.
// "Windows 11 Enterprise" exists on rlwap4 but not on a new Brazil instance (rlwbz1, rlwhtm, 2026-12-30), so it is added too. Existing choices are untouched.
// Values on demo CIs (asset tag ITD-HW-*, only where script 50 wrote them): Apple -> about 70% Golden Gate 27.0, rest Tahoe 26.7 (a fleet lags);
// Windows laptops -> about 70% 25H2 (10.0.26200), rest 24H2 (10.0.26100); PowerEdge servers -> Windows Server 2025 (10.0.26100).
// The split is deterministic (last digits of the asset tag), so a re-run changes nothing. Legacy base-data Apple CIs and the Windows Server scenario hosts are not touched.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMOSCH. DRY_RUN defaults to true.
var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.12.30.1';
var CHOICES = ['macOS Golden Gate 27', 'macOS Tahoe 26', 'macOS Sequoia 15', 'macOS Sonoma 14', 'Windows 11 Pro', 'Windows 10 Enterprise', 'Windows Server 2025', 'Windows Server 2022', 'Windows Server 2019', 'Windows 11 Enterprise'];
var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMOSCH ' + m); }

function addChoices() {
  var seq = 1000;
  CHOICES.forEach(function (label) {
    seq += 10;
    var c = new GlideRecord('sys_choice');
    c.addQuery('name', 'cmdb_ci_computer'); c.addQuery('element', 'os'); c.addQuery('value', label); c.setLimit(1); c.query();
    if (c.next()) { counts.skipped++; log('choice exists: ' + label); return; }
    log((DRY_RUN ? 'WOULD ADD ' : 'ADD ') + 'choice ' + label);
    if (DRY_RUN) { counts.created++; return; }
    var n = new GlideRecord('sys_choice'); n.initialize();
    n.setValue('name', 'cmdb_ci_computer'); n.setValue('element', 'os'); n.setValue('value', label); n.setValue('label', label);
    n.setValue('sequence', seq); n.setValue('language', 'en'); n.setValue('inactive', false);
    if (n.insert()) counts.created++; else { counts.failed++; log('FAIL ' + label); }
  });
}

function tagNo(gr) { return parseInt(String(gr.getValue('asset_tag')).replace(/\D/g, ''), 10) || 0; }

function refreshOs() {
  var d = new GlideRecord('cmdb_ci_computer');
  d.addEncodedQuery('asset_tagSTARTSWITHITD-HW'); d.query();
  while (d.next()) {
    var cur = d.getValue('os') || '', make = d.manufacturer.getDisplayValue(), cls = d.getValue('sys_class_name'), n = tagNo(d), lag = (n % 10) >= 7;
    var os = null, ver = null;
    if (cls === 'cmdb_ci_win_server' || cls === 'cmdb_ci_esx_server') continue;
    if (d.getValue('name').indexOf('ITD-SV-') === 0) { if (cur === 'Windows Server 2022' || cur === '') { os = 'Windows Server 2025'; ver = '10.0.26100'; } }
    else if (make === 'Apple') { if (cur === 'macOS Tahoe 26' || cur === '') { os = lag ? 'macOS Tahoe 26' : 'macOS Golden Gate 27'; ver = lag ? '26.7' : '27.0'; } }
    else if (cur === 'Windows 11 Enterprise' || cur === '') { os = 'Windows 11 Enterprise'; ver = lag ? '10.0.26100' : '10.0.26200'; }
    if (!os || (cur === os && d.getValue('os_version') === ver)) { counts.skipped++; continue; }
    log((DRY_RUN ? 'WOULD SET ' : 'SET ') + d.getValue('asset_tag') + ' ' + d.model_id.getDisplayValue() + ': ' + (cur || '-') + ' ' + (d.getValue('os_version') || '') + ' -> ' + os + ' ' + ver);
    if (!DRY_RUN) { d.setValue('os', os); d.setValue('os_version', ver); d.update(); }
    counts.updated++;
  }
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);
  addChoices(); refreshOs();
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
