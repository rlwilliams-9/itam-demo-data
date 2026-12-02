// 24-delete-ritm0010009: deletes the hardware request item RITM0010009 and the records that exist only for it (its catalog task,
// approvals and the request REQ0010009). Run 2026-10-27 with the user's confirmation: the item was ordered as the admin, so its
// requested-for could not be set to the intended user afterwards, and it is reordered as that user. Run as a background script.
(function () {
  var out = [];
  var ri = new GlideRecord('sc_req_item'); ri.addQuery('number', 'RITM0010009'); ri.query();
  if (!ri.next()) { gs.info('HAMWALK del: RITM0010009 not found'); return; }
  var reqId = ri.getValue('request'), riId = ri.getUniqueValue();
  function wipe(table, q) { var g = new GlideRecord(table); g.addEncodedQuery(q); g.query(); var n = 0; while (g.next()) { g.deleteRecord(); n++; } out.push(table + ':' + n); }
  wipe('sc_task', 'request=' + reqId + '^ORparent=' + reqId + '^ORrequest_item=' + riId);
  wipe('sysapproval_approver', 'sysapproval=' + reqId + '^ORsysapproval=' + riId);
  wipe('sc_req_item', 'sys_id=' + riId);
  wipe('sc_request', 'sys_id=' + reqId + '^number=REQ0010009');
  gs.info('HAMWALK del: ' + out.join(','));
})();
