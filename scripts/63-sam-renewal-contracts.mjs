// 63-sam-renewal-contracts: creates three Adobe software contracts (Software License, Maintenance, Subscription) that
// cover Adobe alm_license rows, so the SAM Renewals calendar has contracts to show.
// Run order: after 32/57 (the Adobe licenses exist). Creates ast_contract rows and clm_m2m_contract_asset coverage rows.
// Writes nothing else: no rate cards (the contracts' total_cost stays 0), no renewal requests.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/63-sam-renewal-contracts.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Why these shapes (read from sn_sam_workspace.RenewalsCalendarUtils on rlwap4, 2026-10-29): the calendar lists a contract
// only if it has a coverage row on an alm_license asset, its model is Subscription, Software License or Maintenance,
// ends is set and falls inside the look-ahead window, and (state active or expired with empty substate) or
// (substate renewal_rejected/awaiting_review with process=renewal). reference/tables/SAM_Contracts_Obligations.md.
//
// Activation is the real approval path, same as script 08: the contract is inserted as draft, covered, and only then
// activated. state and substate are dictionary read-only, so REST cannot activate; scripts/63-sam-renewal-contracts.server.js
// sets the approver's substate to under_review (Submit For Review) and approves the sysapproval_approver row. This script
// sets the approver (not read-only) and verifies.
//
// Dates are offsets from the run date and are set at creation only; a re-run never moves them. starts is in the past so
// the contract can go active (the active check needs today inside starts..ends).
//
// The Subscription contract ends inside the window, but the Acrobat subscription license it covers ends 2027-09-29.
// The two dates disagree on purpose so the contract shows on the calendar; verify prints it as an observation.

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.29.1';
const TAG = sourceTag(BUILD_VERSION);
const APPROVER_NAME = 'Beth Anglin'; // default approver for demo records, chosen by the user 2026-10-26
const VENDOR_NAME = 'Adobe Systems';
const PREFIX = 'ITD-CTR-SAM-';

// startOffset / endOffset are days from the run date. The licenses are looked up by display name and product type and
// must match exactly one row each (the stock SW0000xx Adobe licenses carry an asset tag and are never touched).
const CONTRACTS = [
  { key: 'SWL-001', model: 'Software License', short: 'Adobe Photoshop software license agreement',
    license: { display_name: 'Adobe Systems Photoshop', product_type: 'full' }, startOffset: -290, endOffset: 75,
    purpose: 'software license contract, renews in about 75 days' },
  { key: 'MNT-001', model: 'Maintenance', short: 'Adobe Acrobat maintenance and support',
    license: { display_name: 'Adobe Systems Acrobat', product_type: 'full' }, startOffset: -320, endOffset: 45,
    purpose: 'maintenance contract, renews in about 45 days' },
  { key: 'SUB-001', model: 'Subscription', short: 'Adobe Acrobat subscription',
    license: { display_name: 'Adobe Systems Acrobat', product_type: 'subscription' }, startOffset: -305, endOffset: 60,
    purpose: 'subscription contract, renews in about 60 days' },
].map((c) => ({ ...c, number: `${PREFIX}${c.key}` }));

const addDays = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const tagText = (c) => `${TAG};purpose:${c.purpose}`;

async function lookups() {
  const problems = [];
  const vendor = await query('core_company', `name=${VENDOR_NAME}`, ['sys_id'], 2);
  if (vendor.length !== 1) problems.push(`vendor ${VENDOR_NAME}: ${vendor.length} found (want 1)`);
  const models = await query('cmdb_contract_product_model', `nameIN${CONTRACTS.map((c) => c.model).join(',')}`, ['sys_id', 'name']);
  const modelId = new Map(models.map((r) => [r.name, r.sys_id]));
  const admin = await query('sys_user', 'user_name=admin', ['sys_id'], 1);
  const beth = await query('sys_user', `name=${APPROVER_NAME}^active=true`, ['sys_id'], 2);
  if (!admin.length) problems.push('user admin not found');
  if (beth.length !== 1) problems.push(`approver ${APPROVER_NAME}: ${beth.length} active users found (want 1)`);
  const licenseId = new Map();
  for (const c of CONTRACTS) {
    if (!modelId.has(c.model)) problems.push(`contract model not found: ${c.model}`);
    const rows = await query('alm_license', `display_name=${c.license.display_name}^product_type=${c.license.product_type}^asset_tagISEMPTY`,
      ['sys_id', 'display_name', 'end_date'], 3);
    if (rows.length !== 1) problems.push(`license ${c.license.display_name} / ${c.license.product_type}: ${rows.length} found (want 1)`);
    else licenseId.set(c.key, rows[0]);
  }
  if (problems.length) throw new Error(`Reference data missing:\n  ${problems.join('\n  ')}`);
  return { vendorId: vendor[0].sys_id, modelId, licenseId, adminId: admin[0].sys_id, approverId: beth[0].sys_id };
}

const CONTRACT_FIELDS = ['sys_id', 'vendor_contract', 'short_description', 'description', 'vendor', 'contract_model', 'starts', 'ends',
  'state', 'substate', 'contract_administrator', 'approver', 'active'];

async function readState() {
  const contracts = await query('ast_contract', `vendor_contractSTARTSWITH${PREFIX}`, CONTRACT_FIELDS);
  const cover = await query('clm_m2m_contract_asset', `contract.vendor_contractSTARTSWITH${PREFIX}`, ['sys_id', 'contract', 'asset', 'added', 'removed']);
  return {
    contracts: new Map(contracts.map((r) => [r.vendor_contract, r])),
    cover: new Set(cover.filter((r) => !r.removed).map((r) => `${r.contract}|${r.asset}`)),
  };
}

// Dates are left out of the update fields: they are set once at creation.
function contractFields(c, ref, withDates) {
  const f = {
    vendor_contract: c.number, short_description: c.short, description: tagText(c), vendor: ref.vendorId,
    contract_model: ref.modelId.get(c.model), contract_administrator: ref.adminId, state: 'draft',
  };
  if (withDates) { f.starts = addDays(c.startOffset); f.ends = addDays(c.endOffset); }
  return f;
}

async function write(label, table, fields) {
  console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label}`);
  if (DRY_RUN) { counts.created++; return null; }
  try { const r = await insert(table, fields); counts.created++; return r; }
  catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); return undefined; }
}

async function build() {
  const ref = await lookups();
  const st = await readState();
  for (const c of CONTRACTS) {
    let contract = st.contracts.get(c.number);
    let contractId = contract?.sys_id;
    const lic = ref.licenseId.get(c.key);

    // 1. Contract as draft
    if (!contract) {
      const r = await write(`${c.number} (${c.model}, ${VENDOR_NAME}, ${addDays(c.startOffset)} to ${addDays(c.endOffset)}) as draft`,
        'ast_contract', contractFields(c, ref, true));
      if (r === undefined) continue;
      contractId = r?.sys_id ?? null;
    } else {
      const want = contractFields(c, ref, false);
      const drift = ['short_description', 'description', 'vendor', 'contract_model', 'contract_administrator'].filter((k) => (contract[k] ?? '') !== (want[k] ?? ''));
      if (!drift.length) { counts.skipped++; console.log(`SKIP    ${c.number}: contract current (${contract.state}/${contract.substate || '-'}, ${contract.starts} to ${contract.ends})`); }
      else {
        console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${c.number}: ${drift.join(', ')}`);
        if (!DRY_RUN) {
          try { await update('ast_contract', contractId, Object.fromEntries(drift.map((k) => [k, want[k]]))); counts.updated++; }
          catch (e) { counts.failed++; console.log(`FAIL    ${c.number}: ${e.message}`); continue; }
        } else counts.updated++;
      }
    }

    // 2. Coverage on the license, before activation
    if (contractId && st.cover.has(`${contractId}|${lic.sys_id}`)) counts.skipped++;
    else if (DRY_RUN || contractId) {
      await write(`  cover ${c.license.display_name} (${c.license.product_type}) on ${c.number}`, 'clm_m2m_contract_asset',
        { contract: contractId, asset: lic.sys_id, added: contract?.starts || addDays(c.startOffset) });
    }

    // 3. Approver. Submit For Review and the approval itself are server side (see header).
    if (contract?.state !== 'active') {
      console.log(`${DRY_RUN ? 'WOULD SET' : 'SET'}    ${c.number}: approver ${APPROVER_NAME}; then run the .server.js to submit for review and approve`);
      if (!DRY_RUN && contractId && contract?.approver !== ref.approverId) {
        try { await update('ast_contract', contractId, { approver: ref.approverId }); counts.updated++; }
        catch (e) { counts.failed++; console.log(`FAIL    ${c.number} approver: ${e.message}`); }
      } else if (DRY_RUN) counts.updated++;
    }
  }
}

// Read-only. Compares the tagged rows to CONTRACTS. Observations are printed, not failed.
async function verify() {
  const ref = await lookups();
  const st = await readState();
  const problems = [];
  const obs = [];
  for (const c of CONTRACTS) {
    const k = st.contracts.get(c.number);
    if (!k) { problems.push(`missing contract ${c.number}`); continue; }
    if (k.contract_model !== ref.modelId.get(c.model)) problems.push(`${c.number} wrong contract model`);
    if (k.vendor !== ref.vendorId) problems.push(`${c.number} wrong vendor`);
    if (k.state !== 'active') problems.push(`${c.number} state ${k.state}/${k.substate || '-'} (want active; run the .server.js)`);
    else if (k.substate === 'renewed') obs.push(`${c.number}: substate renewed, expected after the renewal walk (2026-10-29); the calendar no longer lists it`);
    else if (k.substate) obs.push(`${c.number}: active but substate is ${k.substate} (the calendar needs it empty)`);
    if (k.approver !== ref.approverId) problems.push(`${c.number} approver is not ${APPROVER_NAME}`);
    if (!k.ends) problems.push(`${c.number} has no end date`);
    if (!st.cover.has(`${k.sys_id}|${ref.licenseId.get(c.key).sys_id}`)) problems.push(`${c.number} not covering ${c.license.display_name} (${c.license.product_type})`);
    const lic = ref.licenseId.get(c.key);
    if (lic.end_date && lic.end_date !== k.ends) obs.push(`${c.number}: contract ends ${k.ends}, license end_date is ${lic.end_date}`);
  }
  if (st.contracts.size !== CONTRACTS.length) problems.push(`contracts ${st.contracts.size} (want ${CONTRACTS.length})`);
  if (st.cover.size !== CONTRACTS.length) problems.push(`coverage rows ${st.cover.size} (want ${CONTRACTS.length})`);
  console.log(`\nVerify: ${st.contracts.size} contracts, ${st.cover.size} coverage rows; manifest expects ${CONTRACTS.length}, ${CONTRACTS.length}`);
  problems.forEach((p) => console.log(`  ${p}`));
  console.log('Observations (not pass/fail):');
  if (!obs.length) console.log('  none');
  obs.forEach((o) => console.log(`  ${o}`));
  if (!problems.length) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${problems.length} differences)` : 'FAIL';
}

try {
  await confirmInstance();
  await build();
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
