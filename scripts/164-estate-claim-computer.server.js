// 164-estate-claim-computer (server side): picks one free computer of the stocked estate (scripts 162 and 163) for one story, so that a loaner,
// repair, refresh or disposal happens to a computer the company already has (reference/use-cases/HAM_working_estate.md). Script 128 does
// the other thing: it enters a new asset for a story.
//
// The pick is recorded by adding the marker script 128 uses, purpose:provision <CLAIM_KEY>#1;, to the end of the asset's comments. That marker
// is how a build finds "its" computer, and how the next pick knows that this one is taken: each computer is in one story only. A second
// run with the same key finds the marker and picks nothing.
//
// Fields written: comments, on one asset. No state, person or stockroom is touched: the story's flow moves the asset, through the UI.
// When nothing suitable is free it says so (REPORT) and changes nothing. The build then enters a new asset with script 128.
//
// Settings (top-level vars, so a caller can set them):
//   CLAIM_KEY       '<run id>.<item key>'
//   NEED            what the story starts from:
//                     loaner          In stock / Available, asset function Loaner
//                     broken          In stock / Defective or Pending repair, on no RMA
//                     for_disposal    In stock / Pending disposal, on no disposal order
//                     past_life       In use with a person, past the end of its useful life, on no refresh order
//   MODEL_NUMBERS   model numbers, comma separated. An earlier one is preferred over a later one. '' is any model.
//   STOCKROOM_NAME  only from this stockroom; '' is any. Not used with past_life.
//   PREFER_PERSON   past_life only: user name of the person whose laptop is taken when it qualifies; '' is nobody in particular.
//   DRY_RUN         true says which one it would pick and writes nothing.
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only.
// Output: syslog, message STARTSWITH ESTUSE: one line for the pick (CLAIM / SKIP / WOULD CLAIM / REPORT / FAIL), a verify line and a summary line.
// UNVERIFIED: written 2026-12-30; tested against an in-memory stand-in only, not run on an instance.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.12.30.3';
var CLAIM_KEY = 'manual';
var NEED = 'loaner';
var MODEL_NUMBERS = 'LAT-7450';
var STOCKROOM_NAME = '';
var PREFER_PERSON = '';

(function () {
  // Dates as the platform stores them (UTC), as in script 162.
  function today() { var d = new Date(); function two(n) { return (n < 10 ? '0' : '') + n; } return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()); }
  var NEEDS = {
    loaner: 'install_status=6^substatus=available^asset_function=loaner',
    broken: 'install_status=6^substatusINdefective,pending_repair',
    for_disposal: 'install_status=6^substatus=pending_disposal',
    past_life: 'install_status=1^assigned_toISNOTEMPTY^cmn_end_of_useful_lifeISNOTEMPTY^cmn_end_of_useful_life<' + today() + ' 00:00:00'
  };
  var MARK = 'purpose:provision ' + CLAIM_KEY + '#1;';
  var counts = { updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('ESTUSE ' + m); }
  function summary(verify) {
    log('verify: ' + verify);
    log('summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  }
  function fail(m) { counts.failed++; log('FAIL ' + m); }
  function describe(a) {
    var where = NEED === 'past_life' ? 'with ' + (userName(a.getValue('assigned_to')) || 'a person') : 'in ' + (STOCKROOM_NAME || 'its stockroom');
    return a.getValue('asset_tag') + ' (' + modelNumber(a.getValue('model')) + ', ' + where + ')';
  }
  function userName(id) { var u = new GlideRecord('sys_user'); return id && u.get(id) ? u.getValue('user_name') : ''; }
  var numbers = {};
  function modelNumber(id) {
    if (!(id in numbers)) { var m = new GlideRecord('cmdb_hardware_product_model'); numbers[id] = id && m.get(id) ? m.getValue('model_number') || '' : ''; }
    return numbers[id];
  }
  // Already part of other work that its own state does not show.
  function busy(id) {
    var rows = { broken: ['sn_hamp_rma_request_line', 'asset'], for_disposal: ['sn_hamp_m2m_hw_asset_disposal', 'hardware'], past_life: ['sn_hamp_hw_refresh_line', 'asset'] }[NEED];
    if (!rows) return false;
    var g = new GlideRecord(rows[0]);
    if (g.isValid()) { g.addQuery(rows[1], id); g.setLimit(1); g.query(); if (g.next()) return true; }
    if (NEED !== 'past_life') return false;
    // A refresh order that has not been received yet has no refresh line: the asset is in the answer to its question "assets".
    var o = new GlideRecord('sc_item_option');
    o.addQuery('item_option_new.name', 'assets'); o.addQuery('value', 'CONTAINS', id); o.setLimit(1); o.query();
    return o.next();
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' key=' + CLAIM_KEY + ' need=' + NEED + ' models=' + (MODEL_NUMBERS || 'any') + (STOCKROOM_NAME ? ' stockroom=' + STOCKROOM_NAME : '') + (PREFER_PERSON ? ' prefer=' + PREFER_PERSON : ''));
  if (!/^[A-Za-z0-9.\-]{2,80}$/.test(CLAIM_KEY)) fail('CLAIM_KEY must be 2-80 letters, digits, dots or dashes');
  if (!NEEDS[NEED]) fail('NEED must be loaner, broken, for_disposal or past_life');
  if (counts.failed) { summary('NOT RUN'); return; }

  var mine = new GlideRecord('alm_hardware'); mine.addQuery('comments', 'CONTAINS', MARK); mine.query();
  if (mine.next()) { counts.skipped++; log('SKIP ' + mine.getValue('asset_tag') + ' is already picked for ' + CLAIM_KEY); summary('PASS'); return; }

  var wanted = MODEL_NUMBERS ? MODEL_NUMBERS.replace(/\s*,\s*/g, ',').split(',') : [], roomId = '';
  if (STOCKROOM_NAME && NEED !== 'past_life') {
    var r = new GlideRecord('alm_stockroom'); r.addQuery('name', STOCKROOM_NAME); r.query();
    if (r.next()) roomId = r.getUniqueValue(); else { fail('there is no stockroom ' + STOCKROOM_NAME); summary('NOT RUN'); return; }
  }

  // Every free one, best first: the preferred person's, then by model in the order asked for, then by asset tag.
  var free = [], a = new GlideRecord('alm_hardware');
  a.addEncodedQuery('commentsLIKEpurpose:estate-^commentsNOT LIKEpurpose:provision^' + NEEDS[NEED]);
  if (roomId) a.addQuery('stockroom', roomId);
  a.orderBy('asset_tag'); a.query();
  while (a.next()) {
    if (a.getValue('reserved_for') || a.getValue('request_line') || a.getValue('parent') || a.getValue('disposal_order_number') || a.getValue('refresh_request_line')) continue;
    var at = wanted.length ? wanted.indexOf(modelNumber(a.getValue('model'))) : 0;
    if (at < 0) continue;
    var theirs = NEED === 'past_life' && PREFER_PERSON && userName(a.getValue('assigned_to')) === PREFER_PERSON;
    free.push({ id: a.getUniqueValue(), tag: a.getValue('asset_tag'), rank: theirs ? -1 : at });
  }
  free.sort(function (x, y) { return x.rank - y.rank || (x.tag < y.tag ? -1 : x.tag > y.tag ? 1 : 0); });

  var pick = null;
  for (var i = 0; i < free.length && !pick; i++) if (!busy(free[i].id)) pick = free[i];
  if (!pick) {
    counts.reported++;
    log('REPORT no computer of the stocked estate is free for this (' + NEED + ', ' + (MODEL_NUMBERS || 'any model') + (STOCKROOM_NAME ? ', ' + STOCKROOM_NAME : '') + ')');
    summary('PASS, nothing picked'); return;
  }
  var g = new GlideRecord('alm_hardware'); g.get(pick.id);
  if (DRY_RUN) { counts.updated++; log('WOULD CLAIM ' + describe(g) + ', one of ' + free.length + ' free'); summary('dry run'); return; }
  var was = g.getValue('comments') || '', before = g.getValue('install_status') + '/' + g.getValue('substatus');
  g.setValue('comments', was + (/;$/.test(was) ? '' : ';') + MARK);
  if (!g.update()) { fail(pick.tag + ' could not be updated'); summary('FAIL'); return; }
  counts.updated++;
  log('CLAIM ' + describe(g) + ' for ' + CLAIM_KEY + ', ' + (free.length - 1) + ' left');

  // Check: exactly one asset has the marker, it is still marked as an estate computer, and nothing else about it changed.
  var v = new GlideRecord('alm_hardware'), n = 0, right = false;
  v.addQuery('comments', 'CONTAINS', MARK); v.query();
  while (v.next()) { n++; right = v.getUniqueValue() === pick.id && (v.getValue('comments') || '').indexOf('purpose:estate-') >= 0 && v.getValue('install_status') + '/' + v.getValue('substatus') === before; }
  summary(n === 1 && right ? 'PASS' : 'FAIL');
})();
