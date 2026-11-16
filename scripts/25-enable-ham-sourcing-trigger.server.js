// 25-enable-ham-sourcing-trigger: switches on the HAM agentic sourcing trigger "Source hardware requested item"
// (sn_aia_trigger_configuration 61db05b453042210ddf1ddeeff7b1214, off by default). Run 2026-10-27 at the user's request so assigning a
// requested item to a user starts the "Help manage hardware asset requests" workflow. Only this trigger; EAM and SAM triggers untouched.
// Idempotent. Run as a background script on rlwap4.
(function () {
  var t = new GlideRecord('sn_aia_trigger_configuration');
  if (!t.get('61db05b453042210ddf1ddeeff7b1214')) { gs.info('HAMWALK trig: not found'); return; }
  var before = t.getValue('active');
  if (t.getValue('active') != 'true' && t.getValue('active') != '1') { t.setValue('active', true); t.update(); }
  var a = new GlideRecord('sn_aia_trigger_configuration'); a.get('61db05b453042210ddf1ddeeff7b1214');
  gs.info('HAMWALK trig: ' + a.getValue('name') + ' active before=' + before + ' after=' + a.getValue('active') + ' err=' + t.getLastErrorMessage());
})();
