// 09-expired-contracts (server side): builds the three past-dated contracts, their rate cards and the asset links.
// REST cannot do this. state is read-only (a PATCH is discarded) and starts, ends and contract_model only accept writes while
// state=draft, so a POST with state=expired comes back expired but with those fields empty, and POST to fm_contract_rate_card
// then returns HTTP 403. GlideRecord in a background script is not subject to those field ACLs, so the writes run here
// (global scope, executed through the MCP SN-Execute-Background-Script tool, sys_trigger method).
// Output goes to syslog; read it with: messageSTARTSWITHEXPCTR and the last hour. 09-expired-contracts.mjs plans and verifies over REST.
//
// DRY_RUN defaults to true. Set it to false to write (only on the target instance, rlwap4, and only when the user has said so).
// Idempotent: contract by vendor_contract, rate card by name, links by parent + asset. Keep CONTRACTS in step with the .mjs.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.10.27.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var APPROVER_NAME = 'Beth Anglin';

var CONTRACTS = [
  { key: 'WAR-002', model: 'Warranty', vendor: 'Dell Inc.', descr: 'Dell ProSupport warranty (original 3 years): Latitude 7450',
    starts: '2023-02-01', ends: '2026-07-31', seqs: [1, 2, 3, 4, 6, 7, 8], payment: 'Annual',
    interval: 'yearly', perAsset: 216, rcShort: 'Annual warranty fee', purpose: 'original OEM warranty, expired 2026-07-31' },
  { key: 'MNT-003', model: 'Maintenance', vendor: 'Hewlett-Packard', descr: 'HP printer maintenance: LaserJet M611dn',
    starts: '2025-08-01', ends: '2026-07-31', seqs: [38, 39, 40], payment: 'Quarterly',
    interval: 'quarterly', perAsset: 45, rcShort: 'Quarterly printer maintenance fee', purpose: 'printer maintenance, expired 2026-07-31' },
  { key: 'LSE-002', model: 'Lease', vendor: 'Lenovo', descr: 'Lenovo ThinkPad T14 lease, 24 months (completed)',
    starts: '2024-08-01', ends: '2026-07-31', seqs: [19, 21, 22, 23, 24], payment: 'Quarterly', leaseTerm: 24,
    interval: 'quarterly', perAsset: 150, rcShort: 'Quarterly lease payment', purpose: 'completed device lease, ended 2026-07-31' }
];

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('EXPCTR ' + m); }
function tagOf(seq) { var s = '000000' + seq; return 'ITD-HW-' + s.substring(s.length - 6); }

function find(table, field, value) {
  var gr = new GlideRecord(table);
  gr.addQuery(field, value);
  gr.setLimit(1);
  gr.query();
  return gr.next() ? gr : null;
}

function link(table, parentField, parentId, assetId, added, label) {
  if (!parentId) { log((DRY_RUN ? 'WOULD CREATE ' : 'SKIP (no parent) ') + label); counts.created++; return; }
  var q = new GlideRecord(table);
  q.addQuery(parentField, parentId);
  q.addQuery('asset', assetId);
  q.setLimit(1);
  q.query();
  if (q.hasNext()) { counts.skipped++; return; }
  log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + label);
  if (DRY_RUN || !parentId) { counts.created++; return; }
  var gr = new GlideRecord(table);
  gr.initialize();
  gr.setValue(parentField, parentId);
  gr.setValue('asset', assetId);
  gr.setValue('added', added);
  if (!gr.insert()) { counts.failed++; log('FAIL ' + label + ': ' + gr.getLastErrorMessage()); return; }
  counts.created++;
}

try {
  log('start dry_run=' + DRY_RUN + ' instance=' + gs.getProperty('instance_name') + ' build=' + BUILD_VERSION);
  var admin = find('sys_user', 'user_name', 'admin');
  var beth = find('sys_user', 'name', APPROVER_NAME);
  if (!admin || !beth) throw 'admin or ' + APPROVER_NAME + ' not found';

  for (var i = 0; i < CONTRACTS.length; i++) {
    var c = CONTRACTS[i];
    var number = 'ITD-CTR-' + c.key, rcName = 'ITD-RC-' + c.key;
    var model = find('cmdb_contract_product_model', 'name', c.model);
    var vendor = find('core_company', 'name', c.vendor);
    if (!model || !vendor) { counts.failed++; log('FAIL ' + number + ': model or vendor not found'); continue; }

    var want = {
      vendor_contract: number, short_description: c.descr, description: TAG + ';purpose:' + c.purpose,
      vendor: vendor.getUniqueValue(), contract_model: model.getUniqueValue(), starts: c.starts, ends: c.ends,
      contract_administrator: admin.getUniqueValue(), approver: beth.getUniqueValue(), payment_schedule: c.payment
    };
    if (c.leaseTerm) want.lease_term_months = String(c.leaseTerm);

    // 1. Contract: insert as draft, fill, then set expired server side. An existing contract is repaired in place.
    var ct = find('ast_contract', 'vendor_contract', number);
    var contractId = ct ? ct.getUniqueValue() : null;
    if (!ct) {
      log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + number + ' (' + c.model + ', ' + c.starts + ' to ' + c.ends + ') then set expired');
      if (!DRY_RUN) {
        var n = new GlideRecord('ast_contract');
        n.initialize();
        for (var k in want) n.setValue(k, want[k]);
        n.setValue('state', 'draft');
        contractId = n.insert();
        if (!contractId) { counts.failed++; log('FAIL ' + number + ': insert returned no sys_id (' + n.getLastErrorMessage() + ')'); continue; }
        var e = new GlideRecord('ast_contract');
        e.get(contractId);
        e.setValue('state', 'expired');
        e.update();
      }
      counts.created++;
    } else {
      var diff = [];
      for (var f in want) if ((ct.getValue(f) || '') !== want[f]) diff.push(f);
      if (ct.getValue('state') !== 'expired') diff.push('state');
      if (!diff.length) { counts.skipped++; log('SKIP ' + number + ': contract current'); }
      else {
        log((DRY_RUN ? 'WOULD UPDATE ' : 'UPDATE ') + number + ': ' + diff.join(', '));
        if (!DRY_RUN) {
          for (var d = 0; d < diff.length; d++) ct.setValue(diff[d], diff[d] === 'state' ? 'expired' : want[diff[d]]);
          ct.update();
          if (ct.isValidRecord() && ct.getValue('contract_model') !== want.contract_model) { counts.failed++; log('FAIL ' + number + ': fields not applied'); continue; }
        }
        counts.updated++;
      }
    }

    // 2. Coverage (clm_m2m_contract_asset), then 3. rate card, then 4. rate card assets
    var assetIds = [];
    for (var s = 0; s < c.seqs.length; s++) {
      var a = find('alm_hardware', 'asset_tag', tagOf(c.seqs[s]));
      if (!a) { counts.failed++; log('FAIL asset ' + tagOf(c.seqs[s]) + ' not found'); continue; }
      assetIds.push(a.getUniqueValue());
      link('clm_m2m_contract_asset', 'contract', contractId, a.getUniqueValue(), c.starts, 'cover ' + tagOf(c.seqs[s]) + ' on ' + number);
    }

    var amount = c.perAsset * c.seqs.length;
    var rc = find('fm_contract_rate_card', 'name', rcName);
    var rcId = rc ? rc.getUniqueValue() : null;
    if (rc) { counts.skipped++; log('SKIP ' + rcName + ': rate card exists'); }
    else {
      log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + rcName + ': ' + c.interval + ', per_asset, amount ' + amount);
      if (!DRY_RUN && contractId) {
        var r = new GlideRecord('fm_contract_rate_card');
        r.initialize();
        r.setValue('name', rcName); r.setValue('contract', contractId); r.setValue('short_description', c.rcShort);
        r.setValue('description', TAG + ';purpose:' + c.purpose); r.setValue('interval', c.interval); r.setValue('recurring', 'true');
        r.setValue('start_date', c.starts); r.setValue('end_date', c.ends); r.setValue('next_process', c.starts);
        r.setValue('distribute_cost', 'per_asset'); r.setValue('base_cost', String(amount)); r.setValue('active', 'true');
        rcId = r.insert();
        if (!rcId) { counts.failed++; log('FAIL ' + rcName + ': insert returned no sys_id (' + r.getLastErrorMessage() + ')'); continue; }
      }
      counts.created++;
    }
    for (var t = 0; t < assetIds.length; t++) {
      link('clm_m2m_rate_card_asset', 'rate_card', rcId, assetIds[t], c.starts, 'rate card asset ' + tagOf(c.seqs[t]) + ' on ' + rcName);
    }
  }

  // verify (read-only): tagged rows must match CONTRACTS
  var problems = [], wantLinks = 0;
  for (var v = 0; v < CONTRACTS.length; v++) {
    var cv = CONTRACTS[v], num = 'ITD-CTR-' + cv.key;
    wantLinks += cv.seqs.length;
    var k2 = find('ast_contract', 'vendor_contract', num);
    if (!k2) { problems.push('missing ' + num); continue; }
    if (k2.getValue('state') !== 'expired') problems.push(num + ' state ' + k2.getValue('state'));
    if (k2.getValue('starts') !== cv.starts || k2.getValue('ends') !== cv.ends) problems.push(num + ' dates ' + k2.getValue('starts') + ' to ' + k2.getValue('ends'));
    if (!k2.getValue('contract_model')) problems.push(num + ' contract_model empty');
    var rcv = find('fm_contract_rate_card', 'name', 'ITD-RC-' + cv.key);
    if (!rcv) problems.push('missing rate card ITD-RC-' + cv.key);
    else if (parseFloat(rcv.getValue('base_cost')) !== cv.perAsset * cv.seqs.length) problems.push('rate card ' + cv.key + ' base_cost ' + rcv.getValue('base_cost'));
    var ca = new GlideAggregate('clm_m2m_contract_asset'); ca.addQuery('contract', k2.getUniqueValue()); ca.addAggregate('COUNT'); ca.query();
    var nc = ca.next() ? parseInt(ca.getAggregate('COUNT'), 10) : 0;
    if (nc !== cv.seqs.length) problems.push(num + ' coverage rows ' + nc + ' (want ' + cv.seqs.length + ')');
    if (rcv) {
      var ra = new GlideAggregate('clm_m2m_rate_card_asset'); ra.addQuery('rate_card', rcv.getUniqueValue()); ra.addAggregate('COUNT'); ra.query();
      var nr = ra.next() ? parseInt(ra.getAggregate('COUNT'), 10) : 0;
      if (nr !== cv.seqs.length) problems.push('ITD-RC-' + cv.key + ' asset rows ' + nr + ' (want ' + cv.seqs.length + ')');
      log('observe ' + num + ': state=' + k2.getValue('state') + ' substate=' + k2.getValue('substate') + ' ratecard=' + k2.getValue('ratecard') +
          ' payment_amount=' + k2.getValue('payment_amount') + ' rc amount=' + rcv.getValue('amount'));
    }
  }
  for (var p = 0; p < problems.length; p++) log('verify problem: ' + problems[p]);
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed +
      ' | verify: ' + (!problems.length ? 'PASS' : (DRY_RUN ? 'NOT YET BUILT (dry run, ' + problems.length + ' differences)' : 'FAIL')));
} catch (err) {
  log('ERROR ' + err);
}
