// 126-lease-contract (server side): creates one fresh Lease contract over chosen demo assets, as a draft, ready for the
// lease expiration walk. One contract per build: the contract number is a setting, so every build can start the lease
// expiration process on a contract that has not been through it (the platform hides "Begin lease expiration process" on
// a contract that already had lease planning; see reference/flows/HAM_stage_ladders.md, Lease).
//
// What it writes, as a contract manager would on the forms:
//   1. ast_contract (Lease model) as a draft: contract number, short description, vendor, starts..ends (offsets in days from
//      the run, so the lease is current today), lease term, contract administrator, approver, payment schedule, and the
//      source tag in description. state and substate are left to the platform (draft / awaiting_review on insert).
//   2. clm_m2m_contract_asset: one coverage row per asset (added = starts), only while the contract is a draft.
// What it does not do: it does not activate the contract. Activation is the user's path in the UI: Submit For Review on
// the contract, then the approver approves (scripts/ui/ham-flow-ui.mjs: `act ast_contract <CNTR> "Submit For Review"`, then
// `act sysapproval_approver sys_id:<approval> "#approve"`); the condition checks then set it active. It writes no rate
// card (lease expiry does not need one; scripts 08 and 10 cover rate cards and expense lines).
//
// Settings (top-level vars, so a caller can set them):
//   CONTRACT_NUMBER     vendor_contract, the natural key. Prefix ITD-CTR- (source_tag_convention.md). Max 40 characters.
//   TAGS                asset tags to cover (a list, or one comma-separated string). Each must exist, not be retired and have no lease contract (or this one).
//   PROVISION_KEY       instead of TAGS: cover the assets script 128 created under this key (comments contain
//                       purpose:provision <key>#), sorted by asset tag. Empty: use TAGS.
//   STARTS_OFFSET_DAYS  start date, days from today (negative = past). ENDS_OFFSET_DAYS: end date, must be after today.
//                       Defaults: a short-term lease that started 100 days ago and ends in 30, so it fits demo assets bought
//                       in the last few months (an asset bought after its lease started would look wrong) and is due to expire.
//   LEASE_TERM_MONTHS, VENDOR_NAME, APPROVER_NAME (default approver for demo records), CONTRACT_ADMIN (user_name).
//   DRY_RUN             true lists what it would create and writes nothing.
// Idempotent: the contract is found by CONTRACT_NUMBER; a contract with that number but without the source tag is not ours,
// is reported and left alone. Coverage rows are found by contract + asset.
// Runs as: an admin on System Definition > Scripts - Background (global scope), or system through the MCP
// SN-Execute-Background-Script tool. ES5 only (no reserved words such as `short` as names).
// Output: syslog, message STARTSWITH LSESEED: one line per action, a verify line, and a summary line.
var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.11.17.2';
var CONTRACT_NUMBER = 'ITD-CTR-LSE-003';
var TAGS = ['ITD-HW-000049', 'ITD-HW-000050', 'ITD-HW-000051'];
var PROVISION_KEY = '';
var STARTS_OFFSET_DAYS = -100;
var ENDS_OFFSET_DAYS = 30;
var LEASE_TERM_MONTHS = 4;
var VENDOR_NAME = 'Apple';
var APPROVER_NAME = 'Beth Anglin';
var CONTRACT_ADMIN = 'admin';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;

(function () {
  // TAGS may also be one comma-separated string ('A,B'): a caller that can only set literal values passes it that way.
  if (typeof TAGS === 'string') TAGS = TAGS.split(',').map(function (s) { return s.trim(); }).filter(function (s) { return s; });
  if (PROVISION_KEY) {
    // The build's own assets, made by script 128 just before this script.
    TAGS = [];
    var pv = new GlideRecord('alm_hardware'); pv.addQuery('comments', 'CONTAINS', 'purpose:provision ' + PROVISION_KEY + '#'); pv.orderBy('asset_tag'); pv.query();
    while (pv.next()) TAGS.push(pv.getValue('asset_tag'));
    if (!TAGS.length && DRY_RUN) {
      gs.info('LSESEED dry run: no assets provisioned under ' + PROVISION_KEY + ' yet (script 128 creates them in the live run); nothing to check');
      gs.info('LSESEED summary: would update 0 / skipped 0 / reported 0 / failed 0 | verify: NOT RUN');
      return;
    }
  }
  // Number settings may arrive quoted ('-100') for the same reason.
  STARTS_OFFSET_DAYS = Number(STARTS_OFFSET_DAYS); ENDS_OFFSET_DAYS = Number(ENDS_OFFSET_DAYS); LEASE_TERM_MONTHS = Number(LEASE_TERM_MONTHS);
  var counts = { created: 0, updated: 0, skipped: 0, reported: 0, failed: 0 };
  function log(m) { gs.info('LSESEED ' + m); }
  function day(offset) { var g = new GlideDateTime(); g.addDaysLocalTime(offset); return g.getLocalDate().getValue(); }
  function one(table, field, value, extra) {
    var r = new GlideRecord(table); r.addQuery(field, value); if (extra) r.addEncodedQuery(extra); r.query();
    return r.getRowCount() === 1 && r.next() ? r : null;
  }
  function summary(verify) {
    log('summary: ' + (DRY_RUN ? 'would update ' + (counts.created + counts.updated) : 'created ' + counts.created + ' / updated ' + counts.updated) +
      ' / skipped ' + counts.skipped + ' / reported ' + counts.reported + ' / failed ' + counts.failed + ' | verify: ' + verify);
  }

  var starts = day(STARTS_OFFSET_DAYS);
  var ends = day(ENDS_OFFSET_DAYS);
  log('start dry_run=' + DRY_RUN + ' build=' + BUILD_VERSION + ' contract=' + CONTRACT_NUMBER + ' ' + starts + '..' + ends + ' assets=' + TAGS.join(','));

  // Settings and reference data
  var problems = [];
  if (!/^ITD-CTR-/.test(CONTRACT_NUMBER) || CONTRACT_NUMBER.length > 40) problems.push('CONTRACT_NUMBER must start ITD-CTR- and be at most 40 characters');
  if (isNaN(STARTS_OFFSET_DAYS) || isNaN(ENDS_OFFSET_DAYS) || isNaN(LEASE_TERM_MONTHS)) problems.push('STARTS_OFFSET_DAYS, ENDS_OFFSET_DAYS and LEASE_TERM_MONTHS must be numbers');
  if (ENDS_OFFSET_DAYS < 1 || STARTS_OFFSET_DAYS >= ENDS_OFFSET_DAYS) problems.push('the lease must end after today and start before it ends');
  if (!TAGS.length) problems.push('TAGS is empty');
  var model = one('cmdb_contract_product_model', 'name', 'Lease');
  var vendor = one('core_company', 'name', VENDOR_NAME);
  var approver = one('sys_user', 'name', APPROVER_NAME, 'active=true');
  var admin = one('sys_user', 'user_name', CONTRACT_ADMIN, 'active=true');
  if (!model) problems.push('contract model Lease not found (or not unique)');
  if (!vendor) problems.push('vendor ' + VENDOR_NAME + ' not found (or not unique)');
  if (!approver) problems.push('approver ' + APPROVER_NAME + ': want exactly one active user');
  if (!admin) problems.push('contract administrator ' + CONTRACT_ADMIN + ' not found');
  if (problems.length) { counts.failed += problems.length; for (var p = 0; p < problems.length; p++) log('FAIL ' + problems[p]); summary('NOT RUN'); return; }

  // 1. Contract
  var ct = one('ast_contract', 'vendor_contract', CONTRACT_NUMBER);
  var contractId = null;
  var contractState = 'draft';
  if (ct) {
    if ((ct.getValue('description') || '').indexOf('source:itam-demo-data') !== 0) {
      counts.reported++; log('REPORT ' + CONTRACT_NUMBER + ' exists without the source tag; not ours, left alone'); summary('NOT RUN'); return;
    }
    contractId = ct.getUniqueValue();
    contractState = ct.getValue('state');
    counts.skipped++;
    log('SKIP ' + CONTRACT_NUMBER + ' exists (' + ct.getValue('number') + ', ' + contractState + '/' + ct.getValue('substate') + ')');
  } else if (DRY_RUN) {
    counts.created++;
    log('WOULD CREATE ' + CONTRACT_NUMBER + ': Lease, ' + VENDOR_NAME + ', ' + starts + '..' + ends + ', ' + LEASE_TERM_MONTHS + ' months, admin ' + CONTRACT_ADMIN + ', approver ' + APPROVER_NAME + ', draft');
  } else {
    var nc = new GlideRecord('ast_contract');
    nc.initialize();
    nc.setValue('vendor_contract', CONTRACT_NUMBER);
    nc.setValue('short_description', VENDOR_NAME + ' device lease, ' + LEASE_TERM_MONTHS + ' months, ' + TAGS.length + ' assets (demo ' + CONTRACT_NUMBER + ')');
    nc.setValue('description', TAG + ';purpose:lease expiration walk');
    nc.setValue('vendor', vendor.getUniqueValue());
    nc.setValue('contract_model', model.getUniqueValue());
    nc.setValue('starts', starts);
    nc.setValue('ends', ends);
    nc.setValue('lease_term_months', LEASE_TERM_MONTHS);
    nc.setValue('contract_administrator', admin.getUniqueValue());
    nc.setValue('approver', approver.getUniqueValue());
    nc.setValue('payment_schedule', 'Monthly');
    contractId = nc.insert();
    if (contractId) { counts.created++; nc.get(contractId); log('CREATE ' + CONTRACT_NUMBER + ' = ' + nc.getValue('number') + ' (' + nc.getValue('state') + '/' + nc.getValue('substate') + ')'); }
    else { counts.failed++; log('FAIL ' + CONTRACT_NUMBER + ': insert returned no sys_id'); summary('FAIL'); return; }
  }

  // 2. Coverage, only while the contract is a draft (covering assets on an active lease is a contract change, not a seed)
  for (var i = 0; i < TAGS.length; i++) {
    var t = TAGS[i];
    var a = one('alm_hardware', 'asset_tag', t);
    if (!a) { counts.failed++; log('FAIL ' + t + ': asset not found'); continue; }
    if (a.getValue('install_status') === '7') { counts.reported++; log('REPORT ' + t + ': retired, not covered'); continue; }
    var lc = a.getValue('lease_contract');
    var bought = a.getValue('purchase_date');
    if (bought && bought > ends) { counts.reported++; log('REPORT ' + t + ': bought ' + bought + ', after the lease ends; not covered'); continue; }
    if (lc && lc !== contractId) { counts.reported++; log('REPORT ' + t + ': already on lease contract ' + a.lease_contract.getDisplayValue() + ', not covered'); continue; }
    if (contractId) {
      var cv = new GlideRecord('clm_m2m_contract_asset'); cv.addQuery('contract', contractId); cv.addQuery('asset', a.getUniqueValue()); cv.query();
      if (cv.hasNext()) { counts.skipped++; log('SKIP ' + t + ': covered'); continue; }
    }
    if (contractState !== 'draft') { counts.reported++; log('REPORT ' + t + ': not covered and the contract is ' + contractState + '; coverage is added only to a draft'); continue; }
    if (DRY_RUN) { counts.created++; log('WOULD CREATE coverage ' + t + ' on ' + CONTRACT_NUMBER + ' (added ' + starts + ')'); continue; }
    var row = new GlideRecord('clm_m2m_contract_asset');
    row.initialize();
    row.setValue('contract', contractId);
    row.setValue('asset', a.getUniqueValue());
    row.setValue('added', starts);
    if (row.insert()) { counts.created++; log('CREATE coverage ' + t); } else { counts.failed++; log('FAIL coverage ' + t + ': insert returned no sys_id'); }
  }

  // Verify (read-only)
  var verify;
  if (!contractId) verify = 'NOT YET BUILT (dry run)';
  else {
    var vc = new GlideRecord('ast_contract'); vc.get(contractId);
    var n = new GlideAggregate('clm_m2m_contract_asset'); n.addQuery('contract', contractId); n.addAggregate('COUNT'); n.query();
    var covered = n.next() ? parseInt(n.getAggregate('COUNT'), 10) : 0;
    var bad = [];
    if (vc.getValue('contract_model') !== model.getUniqueValue()) bad.push('model is not Lease');
    if (vc.getValue('contract_administrator') !== admin.getUniqueValue()) bad.push('contract administrator differs');
    if (vc.getValue('approver') !== approver.getUniqueValue()) bad.push('approver differs');
    if (covered < 1) bad.push('no covered assets');
    log('verify: ' + vc.getValue('number') + ' ' + vc.getValue('state') + '/' + vc.getValue('substate') + ', ' + covered + ' covered' + (bad.length ? ', problems: ' + bad.join('; ') : ''));
    verify = bad.length ? 'FAIL' : 'PASS';
  }
  summary(verify);
})();
