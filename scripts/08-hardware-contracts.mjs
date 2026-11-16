// 08-hardware-contracts: creates warranty, maintenance and lease contracts (ast_contract) over the demo hardware
// assets from script 02, each with a contract rate card (fm_contract_rate_card) that distributes its cost per asset.
// Run order: after 02 (assets exist). Creates contracts, contract-asset coverage rows (clm_m2m_contract_asset),
// rate cards and rate-card asset rows (clm_m2m_rate_card_asset). Writes nothing else; it does not generate expense lines.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/08-hardware-contracts.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Expense lines are not created here: scripts/10-contract-expense-lines.server.js does that. The platform's own daily job
// "Process FM Costs" (08:00 UTC) calls FMCostProcessor, which makes one expense line per covered asset per period for
// per_asset and on_value rate cards (asset set on the line, contract as the source) and moves next_process forward one
// interval, one period per day. Only contracts in state active or expired are processed. next_process starts at the rate
// card start date, so history builds up one period per day unless script 10 catches it up.
// Tag fields: reference/instance-notes/source_tag_convention.md. Build and counts: the manifest.
//
// Order matters: each contract is inserted as draft, covered, given its rate card, and only then activated.
//
// Activation follows the real approval path (verified in the UI on 2026-10-26): State is computed by the condition checks
// (clm_condition_checker, run by the rule "Manage Contract Lifecycle"). state and substate are dictionary read-only, so the
// Table API accepts a write to them (HTTP 200) and discards it; only server-side code can change them. The supported path
// is: set approver (not read-only; default Beth Anglin, resolved by name), "Submit For Review" (UI action: substate
// under_review, which starts the approval flow and creates a sysapproval_approver row), the approver approves, and the
// condition checks set the contract active when today is inside starts..ends. This script sets the approver, and once a
// contract is under_review it approves the record as the API user (admin approving was accepted in the UI). Submit For
// Review itself runs server side: scripts/08-activate-contracts.server.js (verified 2026-10-27; sets substate=under_review, approves the record). The platform sets
// substate=awaiting_review on insert.
//
// What activation does to assets (read 2026-10-26): the Warranty rule "Warranty expiration update on Asset" only rewrites
// warranty_expiration on enterprise (EAM) class assets, so these hardware assets keep their own date. The Lease rules
// stamp lease_contract and the lease dates on covered alm_asset rows. Verify reports these as observations.
//
// The rate card asset rows are inserted here because no business rule creates them. base_cost is written; amount is
// read-only and is calculated by the rule "Calculate Totals with Tax" (with sales tax off it equals base_cost).
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';
import { buildAssetSet } from './lib/hardware-set.mjs';

const BUILD_VERSION = 'ham-2026.10.26.3';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const APPROVER_NAME = 'Beth Anglin'; // default approver for demo records, chosen by the user 2026-10-26
const CONTRACT_PREFIX = 'ITD-CTR-';
const RATECARD_PREFIX = 'ITD-RC-';
const ASSETS = buildAssetSet();

// Rough demo figures, not market prices. perAsset is the fee per asset per interval; the rate card amount is perAsset x
// assets covered. Covered assets are chosen by seq (see lib/hardware-set.mjs); retired assets (seq 5, 15, 25, 35) are left out.
//   WAR-001: Latitude 7450 (1-8) and OptiPlex 7020 (9-12): the 3-year OEM warranty ended Feb-Oct 2026, this extends it.
//   MNT-001: Catalyst 9300 switches (36, 37).   MNT-002: PowerEdge R760 servers (31-34), split by asset cost.
//   LSE-001: MacBook Pro 14 (13-18), lease starts after the last purchase date (2024-03-04), 36 months.
const CONTRACTS = [
  { key: 'WAR-001', model: 'Warranty', vendor: 'Dell Inc.', short: 'Dell ProSupport extended warranty: Latitude 7450 and OptiPlex 7020',
    starts: '2026-08-01', ends: '2027-07-31', seqs: [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12],
    rate: { interval: 'monthly', perAsset: 18, distribute: 'per_asset', short: 'Monthly extended warranty fee' },
    purpose: 'extended warranty after OEM expiry' },
  { key: 'MNT-001', model: 'Maintenance', vendor: 'Cisco', short: 'Cisco SMARTnet maintenance: Catalyst 9300 switches',
    starts: '2026-01-01', ends: '2026-12-31', seqs: [36, 37],
    rate: { interval: 'quarterly', perAsset: 173, distribute: 'per_asset', short: 'Quarterly SMARTnet fee' },
    purpose: 'network hardware maintenance, quarterly' },
  { key: 'MNT-002', model: 'Maintenance', vendor: 'Dell Inc.', short: 'Dell ProSupport Plus maintenance: PowerEdge R760 servers',
    starts: '2026-01-01', ends: '2026-12-31', seqs: [31, 32, 33, 34],
    rate: { interval: 'monthly', perAsset: 95, distribute: 'on_value', distribution_value: 'cost', short: 'Monthly server maintenance fee, split by asset cost' },
    purpose: 'server maintenance, split on asset value' },
  { key: 'LSE-001', model: 'Lease', vendor: 'Apple', short: 'Apple MacBook Pro 14 lease, 36 months',
    starts: '2024-03-15', ends: '2027-03-14', seqs: [13, 14, 16, 17, 18], lease_term_months: 36,
    rate: { interval: 'monthly', perAsset: 70, distribute: 'per_asset', short: 'Monthly lease payment' },
    purpose: 'device lease, expires 2027-03-14' },
].map((c) => ({
  ...c,
  number: `${CONTRACT_PREFIX}${c.key}`,
  rcName: `${RATECARD_PREFIX}${c.key}`,
  rateAmount: c.rate.perAsset * c.seqs.length,
  tags: assetTags(c.seqs),
}));

function assetTags(seqs) {
  return seqs.map((s) => {
    const a = ASSETS.find((x) => x.seq === s);
    if (!a) throw new Error(`seq ${s} is not in the asset set`);
    if (a.install_status === '7') throw new Error(`seq ${s} (${a.asset_tag}) is retired; do not cover it`);
    return a.asset_tag;
  });
}

const tagText = (c, what) => `${TAG};purpose:${c.purpose}${what ? `;${what}` : ''}`;
const num = (v) => Number(v ?? 0);

async function lookups() {
  const names = [...new Set(CONTRACTS.map((c) => c.vendor))];
  const companies = await query('core_company', `nameIN${names.join(',')}`, ['sys_id', 'name']);
  const models = await query('cmdb_contract_product_model', `nameIN${[...new Set(CONTRACTS.map((c) => c.model))].join(',')}`, ['sys_id', 'name']);
  const admin = await query('sys_user', 'user_name=admin', ['sys_id'], 1);
  const beth = await query('sys_user', `name=${APPROVER_NAME}^active=true`, ['sys_id'], 2);
  const tags = CONTRACTS.flatMap((c) => c.tags);
  const assets = await query('alm_hardware', `asset_tagIN${tags.join(',')}`, ['sys_id', 'asset_tag', 'lease_contract', 'lease_expiration_date', 'warranty_expiration']);
  const vendorId = new Map(companies.map((r) => [r.name, r.sys_id]));
  const modelId = new Map(models.map((r) => [r.name, r.sys_id]));
  const assetId = new Map(assets.map((r) => [r.asset_tag, r]));
  const problems = [];
  for (const c of CONTRACTS) {
    if (!vendorId.has(c.vendor)) problems.push(`vendor not found: ${c.vendor}`);
    if (!modelId.has(c.model)) problems.push(`contract model not found: ${c.model}`);
    for (const t of c.tags) if (!assetId.has(t)) problems.push(`asset not found: ${t} (run 02 first)`);
  }
  if (!admin.length) problems.push('user admin not found');
  if (beth.length !== 1) problems.push(`approver ${APPROVER_NAME}: ${beth.length} active users found (want 1)`);
  if (problems.length) throw new Error(`Reference data missing:\n  ${[...new Set(problems)].join('\n  ')}`);
  return { vendorId, modelId, assetId, adminId: admin[0].sys_id, approverId: beth[0].sys_id };
}

const CONTRACT_FIELDS = ['sys_id', 'vendor_contract', 'short_description', 'description', 'vendor', 'contract_model', 'starts', 'ends',
  'state', 'substate', 'lease_term_months', 'contract_administrator', 'ratecard', 'payment_amount', 'approver'];
const RC_FIELDS = ['sys_id', 'name', 'contract', 'short_description', 'description', 'interval', 'recurring', 'start_date', 'end_date',
  'distribute_cost', 'distribution_value', 'base_cost', 'amount', 'active'];

async function readState() {
  // Scoped to this script's own keys, not the shared ITD-CTR- prefix, so script 09's contracts are not counted here.
  const numbers = CONTRACTS.map((c) => c.number).join(',');
  const names = CONTRACTS.map((c) => c.rcName).join(',');
  const contracts = await query('ast_contract', `vendor_contractIN${numbers}`, CONTRACT_FIELDS);
  const cards = await query('fm_contract_rate_card', `nameIN${names}`, RC_FIELDS);
  const cover = await query('clm_m2m_contract_asset', `contract.vendor_contractIN${numbers}`, ['sys_id', 'contract', 'asset']);
  const rcAssets = await query('clm_m2m_rate_card_asset', `rate_card.nameIN${names}`, ['sys_id', 'rate_card', 'asset', 'added', 'removed']);
  return {
    contracts: new Map(contracts.map((r) => [r.vendor_contract, r])),
    cards: new Map(cards.map((r) => [r.name, r])),
    cover: new Set(cover.map((r) => `${r.contract}|${r.asset}`)),
    rcAssets: new Set(rcAssets.map((r) => `${r.rate_card}|${r.asset}`)),
  };
}

function contractFields(c, ref, state) {
  const f = {
    vendor_contract: c.number, short_description: c.short, description: tagText(c), vendor: ref.vendorId.get(c.vendor),
    contract_model: ref.modelId.get(c.model), starts: c.starts, ends: c.ends, contract_administrator: ref.adminId,
    payment_schedule: c.rate.interval === 'quarterly' ? 'Quarterly' : 'Monthly',
  };
  if (c.lease_term_months) f.lease_term_months = String(c.lease_term_months);
  if (state === 'draft') f.state = 'draft';
  return f;
}

function rateCardFields(c, contractId) {
  const f = {
    name: c.rcName, contract: contractId, short_description: c.rate.short, description: tagText(c),
    interval: c.rate.interval, recurring: 'true', start_date: c.starts, end_date: c.ends, next_process: c.starts,
    distribute_cost: c.rate.distribute, base_cost: String(c.rateAmount), active: 'true',
  };
  if (c.rate.distribution_value) f.distribution_value = c.rate.distribution_value;
  return f;
}

// Fields compared for drift on an existing contract. state is handled separately (it is changed last).
const CONTRACT_SAME = ['short_description', 'description', 'vendor', 'contract_model', 'starts', 'ends', 'contract_administrator'];

async function write(label, table, fields, kind) {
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

    // 1. Contract (draft until covered, so the activation rules see the covered assets)
    if (!contract) {
      const r = await write(`${c.number} (${c.model}, ${c.vendor}, ${c.starts} to ${c.ends}) as draft`, 'ast_contract', contractFields(c, ref, 'draft'), 'contract');
      if (r === undefined) continue;
      contractId = r?.sys_id ?? null;
    } else {
      const want = contractFields(c, ref, 'active');
      const drift = CONTRACT_SAME.filter((k) => (contract[k] ?? '') !== (want[k] ?? ''));
      if (c.lease_term_months && Number(contract.lease_term_months) !== c.lease_term_months) drift.push('lease_term_months');
      if (!drift.length) { counts.skipped++; console.log(`SKIP    ${c.number}: contract current (state ${contract.state})`); }
      else {
        console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${c.number}: ${drift.join(', ')}`);
        if (!DRY_RUN) {
          try { await update('ast_contract', contractId, Object.fromEntries(drift.map((k) => [k, want[k]]))); counts.updated++; }
          catch (e) { counts.failed++; console.log(`FAIL    ${c.number}: ${e.message}`); continue; }
        } else counts.updated++;
      }
    }

    // 2. Coverage: one clm_m2m_contract_asset row per asset. Natural key contract + asset (the platform also rejects duplicates).
    for (const tag of c.tags) {
      const assetSys = ref.assetId.get(tag).sys_id;
      if (contractId && st.cover.has(`${contractId}|${assetSys}`)) { counts.skipped++; continue; }
      await write(`  cover ${tag} on ${c.number}`, 'clm_m2m_contract_asset', { contract: contractId, asset: assetSys, added: c.starts }, 'cover');
    }

    // 3. Rate card
    let card = st.cards.get(c.rcName);
    let cardId = card?.sys_id;
    if (!card) {
      const r = await write(`${c.rcName}: ${c.rate.interval}, ${c.rate.distribute}, amount ${c.rateAmount} (${c.rate.perAsset} x ${c.seqs.length})`,
        'fm_contract_rate_card', rateCardFields(c, contractId), 'card');
      if (r === undefined) continue; // the insert failed: do not build children under a missing rate card
      cardId = r?.sys_id ?? null;
    } else {
      const want = rateCardFields(c, contractId);
      const drift = ['short_description', 'description', 'interval', 'start_date', 'end_date', 'distribute_cost', 'distribution_value']
        .filter((k) => (card[k] ?? '') !== (want[k] ?? ''));
      if (num(card.base_cost) !== c.rateAmount) drift.push('base_cost');
      if (num(card.amount) !== c.rateAmount) drift.push('amount');
      if (!drift.length) { counts.skipped++; console.log(`SKIP    ${c.rcName}: rate card current`); }
      else {
        console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${c.rcName}: ${drift.join(', ')}`);
        if (!DRY_RUN) {
          try { await update('fm_contract_rate_card', cardId, Object.fromEntries(drift.map((k) => [k, want[k]]))); counts.updated++; }
          catch (e) { counts.failed++; console.log(`FAIL    ${c.rcName}: ${e.message}`); }
        } else counts.updated++;
      }
    }

    // 4. Rate card assets. The platform may add these itself when the rate card is saved; re-read before inserting.
    const rcNow = DRY_RUN || !cardId ? st.rcAssets : (await readState()).rcAssets;
    for (const tag of c.tags) {
      const assetSys = ref.assetId.get(tag).sys_id;
      if (cardId && rcNow.has(`${cardId}|${assetSys}`)) { counts.skipped++; continue; }
      if (!DRY_RUN && !cardId) continue; // never write a link with an empty parent
      await write(`  rate card asset ${tag} on ${c.rcName}`, 'clm_m2m_rate_card_asset', { rate_card: cardId, asset: assetSys, added: c.starts }, 'rcasset');
    }

    // 5. Activate last, through the approval path (see header)
    if (!contract || contract.state !== 'active') {
      console.log(`${DRY_RUN ? 'WOULD ACTIVATE' : 'ACTIVATE'}  ${c.number}: approver ${APPROVER_NAME}, submit for review, approve`);
      if (!DRY_RUN && contractId) {
        try { await activate(c, contract, contractId, ref); counts.updated++; }
        catch (e) { counts.failed++; console.log(`FAIL    ${c.number} activate: ${e.message}`); }
      } else if (DRY_RUN) counts.updated++;
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The real path, as the UI does it: approver set, "Submit For Review" (substate under_review, which starts the approval
// flow), the approver approves, and the condition checks then set the contract active. Direct writes of state or of
// substate=approved are accepted and silently discarded. Approving as the API user is allowed (verified in the UI as admin).
async function activate(c, contract, contractId, ref) {
  if (contract?.approver !== ref.approverId) await update('ast_contract', contractId, { approver: ref.approverId });
  // state and substate are read-only in the dictionary, so the Table API discards writes to them (confirmed 2026-10-26:
  // PATCH returns 200 and nothing changes). Submit For Review has to come from a server-side route (the UI action).
  if (contract?.substate !== 'under_review') {
    throw new Error(`approver set to ${APPROVER_NAME}; waiting for Submit For Review (substate is ${contract?.substate ?? 'awaiting_review'}). `
      + 'state and substate are read-only over REST: run scripts/08-activate-contracts.server.js (Submit For Review and approve), then re-run this script to verify.');
  }
  let approval;
  for (let i = 0; i < 5 && !approval; i++) {
    approval = (await query('sysapproval_approver', `document_id=${contractId}^state=requested`, ['sys_id']))[0];
    if (!approval) await sleep(2000);
  }
  if (!approval) throw new Error('no approval record appeared after submit for review');
  await update('sysapproval_approver', approval.sys_id, { state: 'approved', comments: `${TAG};approved by the build script as the API user` });
  const [now] = await query('ast_contract', `sys_id=${contractId}`, ['state', 'substate']);
  if (now?.state !== 'active') throw new Error(`state is ${now?.state}/${now?.substate} after approval (want active)`);
  console.log(`        ${c.number} is active`);
}

// Read-only. Compares the tagged rows on the instance to CONTRACTS. Observations are printed, not failed.
async function verify() {
  const ref = await lookups();
  const st = await readState();
  const problems = [];
  const obs = [];

  for (const c of CONTRACTS) {
    const k = st.contracts.get(c.number);
    if (!k) { problems.push(`missing contract ${c.number}`); continue; }
    const want = contractFields(c, ref, 'active');
    for (const f of CONTRACT_SAME) if ((k[f] ?? '') !== (want[f] ?? '')) problems.push(`${c.number} ${f}: ${k[f]}`);
    if (k.state !== 'active') problems.push(`${c.number} state ${k.state} (want active)`);
    if (k.approver !== ref.approverId) problems.push(`${c.number} approver is not ${APPROVER_NAME}`);
    for (const tag of c.tags) if (!st.cover.has(`${k.sys_id}|${ref.assetId.get(tag).sys_id}`)) problems.push(`${c.number} not covering ${tag}`);

    const card = st.cards.get(c.rcName);
    if (!card) { problems.push(`missing rate card ${c.rcName}`); continue; }
    if (card.contract !== k.sys_id) problems.push(`${c.rcName} on wrong contract`);
    for (const f of ['interval', 'start_date', 'end_date', 'distribute_cost']) {
      const w = f === 'distribute_cost' ? c.rate.distribute : f === 'interval' ? c.rate.interval : f === 'start_date' ? c.starts : c.ends;
      if (card[f] !== w) problems.push(`${c.rcName} ${f}: ${card[f]} (want ${w})`);
    }
    if (num(card.amount) !== c.rateAmount) problems.push(`${c.rcName} amount ${card.amount} (want ${c.rateAmount})`);
    for (const tag of c.tags) if (!st.rcAssets.has(`${card.sys_id}|${ref.assetId.get(tag).sys_id}`)) problems.push(`${c.rcName} missing asset ${tag}`);

    obs.push(`${c.number}: ratecard=${k.ratecard} payment_amount=${k.payment_amount} (rate card amount ${c.rateAmount})`);
  }

  const wantCover = CONTRACTS.reduce((n, c) => n + c.tags.length, 0);
  if (st.cover.size !== wantCover) problems.push(`coverage rows ${st.cover.size} (want ${wantCover})`);
  if (st.rcAssets.size !== wantCover) problems.push(`rate card asset rows ${st.rcAssets.size} (want ${wantCover})`);
  if (st.contracts.size !== CONTRACTS.length) problems.push(`contracts ${st.contracts.size} (want ${CONTRACTS.length})`);
  if (st.cards.size !== CONTRACTS.length) problems.push(`rate cards ${st.cards.size} (want ${CONTRACTS.length})`);

  // What the platform did to the covered assets (observations).
  for (const c of CONTRACTS.filter((x) => x.model === 'Lease')) {
    const k = st.contracts.get(c.number);
    for (const tag of c.tags) {
      const a = ref.assetId.get(tag);
      if (k && a.lease_contract !== k.sys_id) obs.push(`${tag}: lease_contract not stamped (${a.lease_contract || 'empty'})`);
    }
    obs.push(`${c.number}: asset lease_expiration_date on ${c.tags[0]} = ${ref.assetId.get(c.tags[0]).lease_expiration_date || 'empty'} (contract ends ${c.ends})`);
  }
  for (const c of CONTRACTS.filter((x) => x.model === 'Warranty')) {
    // Verified 2026-10-26: the platform rule only rewrites warranty_expiration on enterprise (EAM) class assets, so
    // hardware assets keep their own date. A hardware asset is expected to still show its OEM warranty end.
    const moved = c.tags.filter((t) => ref.assetId.get(t).warranty_expiration === c.ends).length;
    obs.push(`${c.number}: ${moved} of ${c.tags.length} covered assets have warranty_expiration = contract end ${c.ends} (expected 0: hardware assets are not updated)`);
  }

  console.log(`\nVerify: ${st.contracts.size} contracts, ${st.cards.size} rate cards, ${st.cover.size} coverage rows, ${st.rcAssets.size} rate card asset rows; manifest expects ${CONTRACTS.length}, ${CONTRACTS.length}, ${wantCover}, ${wantCover}`);
  problems.forEach((p) => console.log(`  ${p}`));
  console.log('Observations (not pass/fail):');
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
