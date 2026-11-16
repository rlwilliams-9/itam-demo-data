// 11-cleanup-orphan-rate-card-assets (server side): deletes the 15 clm_m2m_rate_card_asset rows with an empty rate_card that
// the first REST run of script 09 left behind on 2026-10-27 (it inserted links after the rate card POST failed with HTTP 403).
// Background script, global scope, executed through the MCP SN-Execute-Background-Script tool (sys_trigger method). Output goes
// to syslog; read it with: messageSTARTSWITHORPHAN and an absolute sys_created_on filter.
//
// DELETE: needs the user's explicit confirmation (CLAUDE.md), given 2026-10-27. DRY_RUN defaults to true; set it to false to delete.
// Guards: it deletes only rows whose rate_card is empty, and refuses to delete anything unless there are exactly 15 such rows
// and every one is on a demo asset (asset_tag ITD-HW-...). The 37 real rows have a rate card and are never matched.

var DRY_RUN = true;
var EXPECTED = 15;

function log(m) { gs.info('ORPHAN ' + m); }

try {
  log('start dry_run=' + DRY_RUN + ' instance=' + gs.getProperty('instance_name'));
  var gr = new GlideRecord('clm_m2m_rate_card_asset');
  gr.addNullQuery('rate_card');
  gr.query();
  var rows = [], bad = 0;
  while (gr.next()) {
    var tag = gr.asset.asset_tag ? gr.asset.asset_tag.toString() : '';
    if (tag.indexOf('ITD-HW-') !== 0) bad++;
    rows.push({ id: gr.getUniqueValue(), tag: tag, added: gr.getValue('added') });
  }
  log('found ' + rows.length + ' rows with an empty rate_card (expected ' + EXPECTED + '), ' + bad + ' not on a demo asset');
  if (rows.length !== EXPECTED || bad !== 0) {
    log('ABORT: the set does not match what was confirmed; nothing deleted');
  } else {
    var deleted = 0;
    for (var i = 0; i < rows.length; i++) {
      log((DRY_RUN ? 'WOULD DELETE ' : 'DELETE ') + rows[i].tag + ' (added ' + rows[i].added + ')');
      if (DRY_RUN) continue;
      var d = new GlideRecord('clm_m2m_rate_card_asset');
      if (d.get(rows[i].id) && !d.getValue('rate_card')) { d.deleteRecord(); deleted++; }
    }
    var left = new GlideAggregate('clm_m2m_rate_card_asset');
    left.addNullQuery('rate_card');
    left.addAggregate('COUNT');
    left.query();
    var remaining = left.next() ? parseInt(left.getAggregate('COUNT'), 10) : 0;
    var real = new GlideAggregate('clm_m2m_rate_card_asset');
    real.addNotNullQuery('rate_card');
    real.addAggregate('COUNT');
    real.query();
    var kept = real.next() ? parseInt(real.getAggregate('COUNT'), 10) : 0;
    log('summary: ' + (DRY_RUN ? 'would delete ' + rows.length : 'deleted ' + deleted) + '; rows with empty rate_card now ' + remaining + '; rows with a rate card ' + kept +
        ' | verify: ' + (DRY_RUN ? 'PLAN ONLY (dry run)' : (remaining === 0 && kept === 37 ? 'PASS' : 'FAIL')));
  }
} catch (err) {
  log('ERROR ' + err);
}
