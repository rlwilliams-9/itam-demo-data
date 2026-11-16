// 38-sam-software-usage (server side): feeds reclamation usage (samp_sw_usage) the way the platform's own data-source integration does:
// global.SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI({items:[...]}) (read 2026-10-28). Payload per install: configuration_item (host),
// norm_product, norm_publisher (samp_sw_publisher), reclamation_type 'last_used_date', last_used_time, user, discovery_source. The class
// validates the payload and builds the primary key (md5 of host@user@product); it inserts or updates, so a re-run is safe.
// Why: reclamation reads samp_sw_usage. The cmdb_sam_sw_usage rows from script 35 were a different feed and never reached it
// (SAMPUdateUsageUtils is the VMware license-key util, not usage). Last used comes from the install (script 30).
// Not written: candidates, flags. Candidates come from the reclamation job (script 33 style run) or the form route (script 36).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMUSE2. DRY_RUN defaults to true.
// Expected result: manifests/software-asset-management.md
var DRY_RUN = true;
var MARKER = 'source:itam-demo-data';
function log(m) { gs.info('SAMUSE2 ' + m); }
(function () {
  var items = [], skipped = 0;
  var inst = new GlideRecord('cmdb_sam_sw_install'); inst.addQuery('instance_key', MARKER); inst.addNotNullQuery('norm_product'); inst.query();
  while (inst.next()) {
    var prod = new GlideRecord('samp_sw_product'); prod.get(inst.getValue('norm_product'));
    var user = inst.getValue('assigned_to');
    if (!user || !prod.getValue('publisher')) { skipped++; continue; }
    items.push({ configuration_item: inst.getValue('installed_on'), norm_product: inst.getValue('norm_product'), norm_publisher: prod.getValue('publisher'),
      reclamation_type: 'last_used_date', last_used_time: inst.getValue('last_used') + ' 12:00:00', user: user, discovery_source: 'ServiceNow' });
  }
  log('start DRY_RUN=' + DRY_RUN + ' payload items=' + items.length + ' skipped(no user/publisher)=' + skipped + ' sample=' + JSON.stringify(items[0]));
  if (DRY_RUN) return;
  var reply = new global.SAMPSoftwareUsageDataSourceIntegration().createOrUpdateCI({ items: items });
  var c = {}; reply.items.forEach(function (r) { c[r.status] = (c[r.status] || 0) + 1; if (r.status === 'failure') log('FAIL ' + r.error); });
  log('result ' + JSON.stringify(c));
  var g = new GlideAggregate('samp_sw_usage'); g.addAggregate('COUNT'); g.query(); g.next(); log('samp_sw_usage rows=' + g.getAggregate('COUNT'));
})();
