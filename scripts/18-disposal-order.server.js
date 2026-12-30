// 18-disposal-order: creates one hardware disposal order the way a user does (order header, then the planned assets) and
// leaves it in Draft. Nothing is written to stage: the platform's trigger on sn_hamp_hardware_disposal starts the
// Hardware Asset Disposal flow, which creates the verify task. Moving the order on is done by closing its tasks in the
// UI (scripts/ui/ham-flow-ui.mjs). Run as a background script on rlwap4 (MCP SN-Execute-Background-Script).
// Idempotent: skips if an order with the same additional_info marker exists.
var BUILD = 'ham-2026.10.27.9';
var MARKER = 'source:itam-demo-data;build:' + BUILD + ';walk:disposal-1';
var TAGS = ['ITD-HW-000075', 'ITD-HW-000076', 'ITD-HW-000077'];
var STOCKROOM = '22aa2b3f3763100044e0bfc8bcbe5de4';
var LOCATION = 'f90e06af0a0a0b9100a6defd15c548e9';
var ASSIGNED_TO = 'beth.anglin'; // user_name of the person the order is assigned to (the Demo Builder sets it)

(function () {
  var user = new GlideRecord('sys_user'); user.addQuery('user_name', ASSIGNED_TO); user.query();
  if (!user.next()) { gs.info('HAMWALK disposal: user ' + ASSIGNED_TO + ' not found'); return; }
  var ex = new GlideRecord('sn_hamp_hardware_disposal'); ex.addQuery('additional_info', MARKER); ex.query();
  if (ex.next()) { gs.info('HAMWALK disposal: exists ' + ex.number + ' stage=' + ex.stage); return; }
  var o = new GlideRecord('sn_hamp_hardware_disposal');
  o.initialize();
  o.stockroom = STOCKROOM; o.location = LOCATION; o.assigned_to = user.sys_id; o.additional_info = MARKER;
  var id = o.insert();
  var made = [];
  TAGS.forEach(function (t) {
    var a = new GlideRecord('alm_hardware'); a.addQuery('asset_tag', t); a.query();
    if (!a.next()) { made.push(t + ':missing'); return; }
    var m = new GlideRecord('sn_hamp_m2m_hw_asset_disposal');
    m.initialize(); m.hardware_disposal = id; m.hardware = a.sys_id;
    made.push(t + ':' + (m.insert() ? 'ok' : 'fail'));
  });
  var r = new GlideRecord('sn_hamp_hardware_disposal'); r.get(id);
  gs.info('HAMWALK disposal: created ' + r.number + ' stage=' + r.stage + ' lines ' + made.join(','));
})();
