// 27-disable-ham-sourcing-trigger: switches the HAM agentic sourcing trigger "Source hardware requested item"
// (sn_aia_trigger_configuration 61db05b453042210ddf1ddeeff7b1214) back off, undoing script 25. Run 2026-10-27 at the user's request:
// the trigger fired on assignment but started no plan, and the panel and Agent Studio are used instead. Only this trigger.
// Idempotent. Run as a background script on rlwap4; output goes to syslog (messageSTARTSWITHTRIGOFF).
//
// DRY_RUN defaults to true: it only reads and logs. Set it to false to write.
var DRY_RUN = false; // user approved on 2026-10-27; set back to true to re-check only
var BUILD_VERSION = 'ham-2026.10.27.11';
(function () {
  var t = new GlideRecord('sn_aia_trigger_configuration');
  if (!t.get('61db05b453042210ddf1ddeeff7b1214')) { gs.info('TRIGOFF not found'); return; }
  var before = t.getValue('active');
  var isOn = before == 'true' || before == '1';
  if (isOn && !DRY_RUN) { t.setValue('active', false); t.update(); }
  var a = new GlideRecord('sn_aia_trigger_configuration'); a.get('61db05b453042210ddf1ddeeff7b1214');
  gs.info('TRIGOFF build=' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' ' + a.getValue('name') + ' active before=' + before + ' after=' + a.getValue('active') +
    (isOn ? (DRY_RUN ? ' (would switch off)' : ' (switched off)') : ' (already off, skipped)') + ' err=' + t.getLastErrorMessage());
})();
