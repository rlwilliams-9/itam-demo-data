// 10-contract-expense-lines (server side): turns the contract rate cards from scripts 08 and 09 into expense lines on the
// covered assets, by running the platform's own cost processor (FMCostProcessor) on each rate card until it has caught up.
// The instance does run it: the scheduled job "Process FM Costs" (a sys_trigger, daily 08:00 UTC) calls
// processDateRange("", "", gs.endOfYesterday()), which makes ONE period per rate card per day. Left alone, the lease history
// would take about a month to build. This script catches the rate cards up in one go, with the same processor, and the daily
// job then carries on (it finds nothing due until the next interval). Background script, global scope, executed
// through the MCP SN-Execute-Background-Script tool (sys_trigger method). Output goes to syslog; read it with:
// messageSTARTSWITHEXPLINES and an absolute sys_created_on filter. 10-contract-expense-lines.mjs verifies over REST.
//
// What the processor does (read 2026-10-26): per call, for a rate card whose next_process is due, it creates one expense line
// per covered asset (amount split per_asset or on_value, asset set on the line, the contract as the source, dated next_process),
// then moves next_process forward one interval. It takes contracts in state active or expired, and stops when next_process
// reaches end_date or is in the future. So each rate card needs one call per period. The platform then rolls each line up into
// the asset's TCO (rule "Expense roll up for Asset TCO", a delayed job per line).
//
// DRY_RUN defaults to true: it only reads and logs the plan. Set it to false to write (only on the target instance, rlwap4,
// and only when the user has said so). Re-running is safe: a caught-up rate card has next_process past today or past end_date,
// so the processor creates nothing more. Do NOT re-run after clearing next_process or last_processed by hand.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.27.2';
var NAMES = ['ITD-RC-WAR-001', 'ITD-RC-MNT-001', 'ITD-RC-MNT-002', 'ITD-RC-LSE-001', 'ITD-RC-WAR-002', 'ITD-RC-MNT-003', 'ITD-RC-LSE-002'];
var MAX_RUNS = 60;

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('EXPLINES ' + m); }

function find(name) {
  var gr = new GlideRecord('fm_contract_rate_card');
  gr.addQuery('name', name);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr : null;
}

function count(table, field, id) {
  var ga = new GlideAggregate(table);
  ga.addQuery(field, id);
  ga.addAggregate('COUNT');
  ga.query();
  return ga.next() ? parseInt(ga.getAggregate('COUNT'), 10) : 0;
}

// Dates the processor will cover: from startStr, one interval at a time, while the date is before end_date and not after today.
function periods(startStr, interval, endStr) {
  var utils = new FMUtils();
  var d = new GlideDateTime(startStr + ' 12:00:00');
  var today = new GlideDateTime().getDate().getValue();
  var out = [];
  while (out.length < MAX_RUNS) {
    var ds = d.getDate().getValue();
    if (ds >= endStr || ds > today) break;
    out.push(ds);
    d = utils.getNextProcessDate(interval, d);
  }
  return out;
}

try {
  log('start dry_run=' + DRY_RUN + ' instance=' + gs.getProperty('instance_name') + ' build=' + BUILD_VERSION + ' today=' + new GlideDateTime().getDate().getValue());
  var problems = [];
  var totalExpected = 0;

  for (var i = 0; i < NAMES.length; i++) {
    var rc = find(NAMES[i]);
    if (!rc) { counts.failed++; log('FAIL ' + NAMES[i] + ': rate card not found'); continue; }
    var rcId = rc.getUniqueValue();
    var ct = new GlideRecord('ast_contract');
    ct.get(rc.getValue('contract'));
    if (['active', 'expired'].indexOf(ct.getValue('state')) < 0) { counts.failed++; log('FAIL ' + NAMES[i] + ': contract is ' + ct.getValue('state') + ' (processor takes active or expired)'); continue; }

    var interval = rc.getValue('interval'), end = rc.getValue('end_date');
    var assets = count('clm_m2m_rate_card_asset', 'rate_card', rcId);
    var due = periods(rc.getValue('next_process'), interval, end);
    var all = periods(rc.getValue('start_date'), interval, end);
    var before = count('fm_expense_line', 'rate_card', rcId);
    var expectedTotal = all.length * assets;
    totalExpected += expectedTotal;
    log((DRY_RUN ? 'PLAN ' : 'RUN  ') + NAMES[i] + ' (' + ct.getValue('state') + ', ' + interval + ', ' + assets + ' assets): next_process ' + rc.getValue('next_process') +
        ', ' + due.length + ' period(s) due [' + due.join(', ') + '], lines now ' + before + ', expected in total ' + expectedTotal);
    if (DRY_RUN) { counts.skipped++; continue; }

    var runs = 0;
    while (runs < MAX_RUNS) {
      var prev = rc.getValue('next_process');
      new FMCostProcessor().processDateRange('fm_contract_rate_card', rc, gs.endOfToday());
      runs++;
      rc = find(NAMES[i]);
      if (rc.getValue('next_process') === prev) break;
    }
    var after = count('fm_expense_line', 'rate_card', rcId);
    if (after !== expectedTotal) { counts.failed++; problems.push(NAMES[i] + ' has ' + after + ' lines, expected ' + expectedTotal); }
    else counts.created += after - before;
    log('DONE ' + NAMES[i] + ': ' + runs + ' call(s), lines ' + before + ' -> ' + after + ', next_process ' + rc.getValue('next_process') + ', lifetime_cost ' + ct.getValue('lifetime_cost'));
  }

  for (var p = 0; p < problems.length; p++) log('verify problem: ' + problems[p]);
  log('summary: created ' + counts.created + ' expense lines (expected total ' + totalExpected + ') / failed ' + counts.failed +
      ' | verify: ' + (!problems.length && !counts.failed ? (DRY_RUN ? 'PLAN ONLY (dry run)' : 'PASS') : 'FAIL'));
} catch (err) {
  log('ERROR ' + err);
}
