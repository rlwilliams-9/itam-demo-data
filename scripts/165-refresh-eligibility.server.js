// 165-refresh-eligibility (server side): lets the platform itself mark old laptops of one model "Eligible for refresh", which is the only way
// they can be chosen on the Hardware Asset Refresh Order form of Brazil patch 2 (reference/use-cases/HAM_working_estate.md).
//
// The flag eligible_for_refresh is worked out by the platform, never written here. The weekly job "SAM - Calculate Asset Refresh Eligibility"
// calls SAMRefreshEligibityCalculator, which sets it on every hardware asset whose record was created longer ago than the model's useful life
// in months. It looks at the day the record was made, not at the purchase date, so a laptop entered today as bought in 2022 never
// qualifies. What this script does, as was done by hand on rlwbz1 on 2026-12-02 and 2026-12-03 with the job's Execute Now button:
//   1. sets the model's useful_life to 0,
//   2. runs the platform's calculator once,
//   3. puts useful_life back, whatever happened in between.
//
// What else changes: the calculator goes over every model, so it also marks other assets that are due by the platform's own rule, exactly as the
// next weekly run would. All assets of THIS model are marked, so the script first reads which of them are not past the end of their
// useful life by their own dates, and says so (REPORT). The platform never clears the flag.
//
// Settings: MODEL_NUMBER; USEFUL_LIFE_MONTHS, the value to put back when the model has none or 0 (an earlier run that was cut off); DRY_RUN.
// Fields written: cmdb_hardware_product_model.useful_life, twice, ending at the value it had. Idempotent: with nothing left to mark it does nothing.
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only.
// Output: syslog, message STARTSWITH REFELIG: MARKED / WOULD MARK / SKIP / REPORT / FAIL, a verify line and a summary line.
// UNVERIFIED: written 2026-12-30; tested against an in-memory stand-in only. The same three steps were done by hand on rlwbz1 (see above).

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.12.30.3';
var MODEL_NUMBER = 'LAT-7430';
var USEFUL_LIFE_MONTHS = 36;

(function () {
  var counts = { updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('REFELIG ' + m); }
  function fail(m) { counts.failed++; log('FAIL ' + m); }
  function summary(verify) {
    log('verify: ' + verify);
    log('summary: ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed);
  }
  // Dates as the platform stores them (UTC), as in script 162.
  function today() { var d = new Date(); function two(n) { return (n < 10 ? '0' : '') + n; } return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()); }
  // Assets of the model the platform has not marked yet: how many, and which are not old by their own dates.
  function unmarked(id) {
    var out = { n: 0, young: [] }, g = new GlideRecord('alm_hardware');
    g.addQuery('model', id); g.addQuery('eligible_for_refresh', false); g.orderBy('asset_tag'); g.query();
    while (g.next()) {
      if (g.getValue('install_status') === '7') continue; // retired: nobody orders a replacement for it
      out.n++;
      var end = (g.getValue('cmn_end_of_useful_life') || '').slice(0, 10);
      if (g.getValue('install_status') === '1' && end && end >= today()) out.young.push(g.getValue('asset_tag'));
    }
    return out;
  }

  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' model=' + MODEL_NUMBER);
  var ids = [], m = new GlideRecord('cmdb_hardware_product_model'); m.addQuery('model_number', MODEL_NUMBER); m.query();
  while (m.next()) ids.push(m.getUniqueValue());
  if (!ids.length) { fail('there is no hardware model ' + MODEL_NUMBER); summary('NOT RUN'); return; }

  var todo = [], total = 0, young = [];
  for (var i = 0; i < ids.length; i++) { var u = unmarked(ids[i]); if (u.n) { todo.push(ids[i]); total += u.n; young = young.concat(u.young); } }
  if (!total) { counts.skipped++; log('SKIP every ' + MODEL_NUMBER + ' in the inventory is marked already'); summary('PASS'); return; }
  if (young.length) { counts.reported++; log('REPORT ' + young.length + ' of them are not past their useful life by their own dates, and are marked as well: ' + young.slice(0, 5).join(', ')); }
  if (DRY_RUN) { counts.updated += total; log('WOULD MARK ' + total + ' ' + MODEL_NUMBER + ' as eligible for refresh, with the platform\'s own calculator'); summary('dry run'); return; }

  var was = {};
  try {
    for (var s = 0; s < todo.length; s++) {
      var set = new GlideRecord('cmdb_hardware_product_model'); set.get(todo[s]);
      was[todo[s]] = Number(set.getValue('useful_life')) > 0 ? set.getValue('useful_life') : String(USEFUL_LIFE_MONTHS);
      set.setValue('useful_life', 0); set.update();
    }
    new SAMRefreshEligibityCalculator().process(); // spelled this way on the platform
  } catch (e) {
    fail('the platform\'s calculator did not run: ' + e);
  } finally {
    for (var id in was) { var back = new GlideRecord('cmdb_hardware_product_model'); back.get(id); back.setValue('useful_life', was[id]); back.update(); }
  }

  // Check: the useful life is back, and no asset of the model is left unmarked.
  var kept = true, left = 0;
  for (var id2 in was) { var c = new GlideRecord('cmdb_hardware_product_model'); c.get(id2); if (c.getValue('useful_life') !== was[id2]) kept = false; left += unmarked(id2).n; }
  if (!kept) fail('the useful life of ' + MODEL_NUMBER + ' was not put back: set it to ' + USEFUL_LIFE_MONTHS + ' months on the model form');
  if (left) fail(left + ' ' + MODEL_NUMBER + ' are still not marked');
  counts.updated += total - left;
  log('MARKED ' + (total - left) + ' ' + MODEL_NUMBER + ' as eligible for refresh; useful life ' + (kept ? 'back at ' + was[todo[0]] + ' months' : 'NOT put back'));
  summary(kept && !left ? 'PASS' : 'FAIL');
})();
