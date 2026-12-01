// 140-sam-now-assist-usage-refresh (server side): a fresh software usage pull for the products the Now Assist (Otto) for SAM
// "Evaluate software removal candidate" agentic workflow is demonstrated on. Run it shortly before a demo.
//
// Why: the agent's tool sn_now_assist_sam.SAMAutoReclaimAgentUtil.getReclaimEntityAnalysisData refuses a product unless
// samp_reclaim_entity_analysis.last_usage_pulled_on is within the last 30 days ("I'm unable to continue - no usage data was found
// for <product>"). That field is the newest samp_sw_usage.last_used_time for the product (job "SAM - Collect Reclamation Entity
// Data", class SamReclamationEntityDataUtil). Demo usage was fed once (script 38), so it ages out after 30 days.
//
// What it does (the real feed's path): for each demo install (instance_key source:itam-demo-data) of the listed products that has
// NO open removal candidate (state 10-14), the device is still in use, so a new scan reports it used USAGE_AGE_DAYS ago:
//   1. cmdb_sam_sw_install.last_used = today - USAGE_AGE_DAYS (discovery input, the same field script 30 seeds), and
//   2. global.SAMPSoftwareUsageDataSourceIntegration().createOrUpdateCI({items}) with the same last_used_time (the platform's usage
//      data-source integration, as script 38; it upserts by host@user@product, so a re-run updates, never duplicates).
// Installs with an open candidate are left stale, so the candidate stays valid. Then it runs the platform's own job class
// SamReclamationEntityDataUtil().process() (body of the daily job "SAM - Collect Reclamation Entity Data") so the analysis row picks
// the new date up now instead of at 22:30.
// Deliberate exception to "dates never moved by a re-run": this script IS the refresh; each run moves the in-use devices'
// last-used date to USAGE_AGE_DAYS before the run. Not written: candidates, states, analysis rows (platform computes them).
// Run: MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMNAUSE. DRY_RUN defaults to true.
// Verify: read-only part at the end (always runs) prints each product's analysis row and whether it passes the agent's checks.
var DRY_RUN = true;
var BUILD = 'sam-na-2026.11.30.1';
var MARKER = 'source:itam-demo-data';
var PRODUCTS = { Visio: '8030dc060b3022002d6c650d37673afd', Acrobat: '92105c060b3022002d6c650d37673ab9' };
var USAGE_AGE_DAYS = 3;
function log(m) { gs.info('SAMNAUSE ' + m); }
(function () {
  var sum = { updated: 0, skipped: 0, failed: 0 };
  var d = new GlideDateTime(); d.addDaysUTC(-USAGE_AGE_DAYS);
  var day = d.getDate().getValue();
  var items = [];
  for (var name in PRODUCTS) {
    var inst = new GlideRecord('cmdb_sam_sw_install');
    inst.addQuery('instance_key', MARKER); inst.addQuery('norm_product', PRODUCTS[name]); inst.query();
    while (inst.next()) {
      var open = new GlideRecord('samp_m2m_candidate_install');
      open.addQuery('software_install', inst.sys_id); open.addQuery('reclamation_candidate.state', 'IN', '10,11,12,13,14'); open.setLimit(1); open.query();
      if (open.hasNext() || !inst.getValue('assigned_to')) { sum.skipped++; continue; }
      var prod = new GlideRecord('samp_sw_product'); prod.get(inst.getValue('norm_product'));
      items.push({ install: inst.getUniqueValue(), configuration_item: inst.getValue('installed_on'), norm_product: inst.getValue('norm_product'),
        norm_publisher: prod.getValue('publisher'), reclamation_type: 'last_used_date', last_used_time: day + ' 12:00:00',
        user: inst.getValue('assigned_to'), discovery_source: 'ServiceNow' });
    }
  }
  log('start build=' + BUILD + ' DRY_RUN=' + DRY_RUN + ' day=' + day + ' in-use installs=' + items.length + ' skipped(open candidate/no user)=' + sum.skipped);
  if (!DRY_RUN && items.length) {
    items.forEach(function (it) {
      var g = new GlideRecord('cmdb_sam_sw_install');
      if (g.get(it.install) && g.getValue('last_used') !== day) { g.setValue('last_used', day); g.update(); }
    });
    var payload = items.map(function (it) { var p = {}; for (var k in it) if (k !== 'install') p[k] = it[k]; return p; });
    var reply = new global.SAMPSoftwareUsageDataSourceIntegration().createOrUpdateCI({ items: payload });
    reply.items.forEach(function (r) { if (r.status === 'failure') { sum.failed++; log('FAIL ' + r.error); } else sum.updated++; });
    new sn_now_assist_sam.SamReclamationEntityDataUtil().process();
  }
  // verify (read only)
  var ok = true;
  for (var n in PRODUCTS) {
    var a = new GlideRecord('samp_reclaim_entity_analysis'); a.addQuery('product', PRODUCTS[n]); a.setLimit(1); a.query();
    if (!a.next()) { log('VERIFY ' + n + ': no analysis row (needs a Ready low_usage candidate)'); ok = false; continue; }
    var recent = a.getValue('last_usage_pulled_on') > gs.daysAgoStart(30);
    var total = +a.getValue('total_install_devices'), rc = +a.getValue('install_devices_with_rec_candidates');
    var pct = total ? Math.round(rc * 1000 / total) / 10 : 0;
    if (!recent) ok = false;
    log('VERIFY ' + n + ': last_usage_pulled_on=' + a.getValue('last_usage_pulled_on') + (recent ? ' (recent, passes 30d)' : ' (STALE, agent refuses)') +
      ' candidates/installs=' + rc + '/' + total + ' = ' + pct + '%' + (pct <= 20 ? ' (within 20%)' : ' (over 20%)'));
  }
  log('summary created=0 updated=' + sum.updated + ' skipped=' + sum.skipped + ' failed=' + sum.failed + ' verify=' + (ok ? 'PASS' : (DRY_RUN ? 'STALE (dry run)' : 'FAIL')));
})();
