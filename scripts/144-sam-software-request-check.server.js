// 144-sam-software-request-check.server.js: background-script half of 144. Binds the onChange catalog client script
// "ITAM sw check - requested for" to the variable sw_requested_for (catalog_script_client.cat_variable = "IO:<variable sys_id>").
// Why server side: a REST write of cat_variable is dropped without an error (verified 2026-12-02 on rlwap4); a GlideRecord write keeps it.
// This is the same value the client script form stores when an admin picks the variable. Idempotent. Run after 144-...mjs, then re-run
// the .mjs to verify. Output: syslog lines starting "SWCHK".
var BUILD = 'sam-2026.12.02.3';
var DRY_RUN = false;
(function () {
  var set = new GlideRecord('item_option_new_set');
  set.addQuery('internal_name', 'software_entitlement_check');
  set.addQuery('description', 'STARTSWITH', 'source:itam-demo-data');
  set.query();
  if (!set.next()) { gs.info('SWCHK ' + BUILD + ' variable set not found; run the .mjs first'); return; }
  var v = new GlideRecord('item_option_new');
  v.addQuery('variable_set', set.getUniqueValue());
  v.addQuery('name', 'sw_requested_for');
  v.query();
  if (!v.next()) { gs.info('SWCHK ' + BUILD + ' variable sw_requested_for not found'); return; }
  var want = 'IO:' + v.getUniqueValue();
  var c = new GlideRecord('catalog_script_client');
  c.addQuery('variable_set', set.getUniqueValue());
  c.addQuery('type', 'onChange');
  c.addQuery('name', 'ITAM sw check - requested for');
  c.query();
  if (!c.next()) { gs.info('SWCHK ' + BUILD + ' onChange client script not found'); return; }
  if (c.getValue('cat_variable') == want) { gs.info('SWCHK ' + BUILD + ' skip: already bound'); return; }
  if (DRY_RUN) { gs.info('SWCHK ' + BUILD + ' would bind ' + want); return; }
  c.setValue('cat_variable', want);
  c.update();
  gs.info('SWCHK ' + BUILD + ' updated: bound ' + want);
})();
