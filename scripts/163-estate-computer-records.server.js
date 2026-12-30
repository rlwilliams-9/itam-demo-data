// 163-estate-computer-records (server side): names and tags the configuration items the platform made for the assets of script 162
// (reference/use-cases/HAM_stocked_estate.md). The platform names them "<serial number> - <model>", which is what a person would tidy up on
// the CI form: this script sets the name to ITD-LT-<digits> or ITD-DT-<digits> (the digits of the asset tag, as scripts 03 and 149 do) and
// writes the source tag in Comments. Script 124 with SCOPE 'demo' needs that tag to find them.
// It is a script of its own because 162 only ever inserts: that is the condition under which it may enter an asset's first state.
//
// Which ones: the CI of every asset whose comments hold MARKER (purpose:estate- unless a caller says otherwise). One that carries the source tag
// is left alone, whatever its name. A story that receives new computers runs it with its own build tag as MARKER, so that those get a name too.
// Fields written: name, comments. No other field, no inserts, no deletes. Idempotent.
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only. Output: syslog, message STARTSWITH ESTCI.
// Run on rlwbz1 (Brazil patch 2) 2026-12-30 as ham-2026.12.30.2. UNVERIFIED: the MARKER setting, added since (in-memory stand-in only).

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.12.30.3';
var MARKER = 'purpose:estate-';

(function () {
  var SOURCE = 'source:itam-demo-data';
  var counts = { updated: 0, skipped: 0, failed: 0 }, names = [], broken = [], waiting = [];
  function log(m) { gs.info('ESTCI ' + m); }
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN);

  var a = new GlideRecord('alm_hardware');
  a.addQuery('comments', 'CONTAINS', MARKER); a.orderBy('asset_tag'); a.query();
  while (a.next()) {
    if (a.getValue('install_status') === '7') continue; // retired since
    var tag = a.getValue('asset_tag'), ci = new GlideRecord('cmdb_ci');
    if (!a.getValue('ci') || !ci.get(a.getValue('ci'))) { broken.push(tag); continue; }
    if ((ci.getValue('comments') || '').indexOf(SOURCE) === 0) { counts.skipped++; continue; }
    var digits = /(\d+)$/.exec(tag);
    var name = 'ITD-' + (/^ITDDT/.test(a.getValue('serial_number') || '') ? 'DT' : 'LT') + '-' + (digits ? digits[1] : tag);
    if (DRY_RUN) { counts.updated++; names.push(name); continue; }
    ci.setValue('name', name);
    ci.setValue('comments', SOURCE + ';build:' + BUILD_VERSION);
    if (ci.update()) { counts.updated++; names.push(name); } else waiting.push(tag);
  }
  if (names.length) log((DRY_RUN ? 'WOULD CHANGE ' : 'CHANGED ') + names.length + ' computer records: named ' + names[0] + (names.length > 1 ? ' to ' + names[names.length - 1] : '') + ' and tagged');
  if (broken.length) { counts.failed += broken.length; log('FAIL ' + broken.length + ' assets have no configuration item: ' + broken.slice(0, 5).join(', ')); }
  if (waiting.length) { counts.failed += waiting.length; log('FAIL ' + waiting.length + ' configuration items could not be changed: ' + waiting.slice(0, 5).join(', ')); }

  // Check (read-only): every one of those assets still in use or in stock has a tagged configuration item.
  var left = 0, v = new GlideRecord('alm_hardware');
  v.addQuery('comments', 'CONTAINS', MARKER); v.query();
  while (v.next()) {
    if (v.getValue('install_status') === '7') continue;
    var c = new GlideRecord('cmdb_ci');
    if (!v.getValue('ci') || !c.get(v.getValue('ci')) || (c.getValue('comments') || '').indexOf(SOURCE) !== 0) left++;
  }
  log('verify: ' + (DRY_RUN ? 'dry run, ' + left + ' to do' : left ? 'FAIL, ' + left + ' without a tagged configuration item' : 'PASS'));
  log('summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
