// 09-expired-contracts: creates three contracts whose dates are in the past (one warranty, one maintenance, one lease),
// each with a contract rate card, over the demo hardware assets from script 02. Same objects as script 08.
// Run order: after 02 (assets) and 08 is not required, but 08 holds the shared notes. Creates ast_contract rows with
// state=expired, clm_m2m_contract_asset coverage, fm_contract_rate_card rows and clm_m2m_rate_card_asset rows.
// It does not generate expense lines.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/09-expired-contracts.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// RESULT of the REST attempt ("route A", live run 2026-10-27): the POST with state=expired comes back expired, but starts,
// ends and contract_model are dropped (their write ACLs require state=draft), and the POST to fm_contract_rate_card then
// returns HTTP 403. REST cannot build a past-dated contract. The writes therefore run server side:
// scripts/09-expired-contracts.server.js (GlideRecord in a background script is not subject to those ACLs). This .mjs
// still plans and verifies over REST, and it still creates the coverage rows and the draft shell if run alone; run the
// server-side script after it. A past-dated contract cannot be active (the active check needs today inside starts..ends)
// and a draft never expires, so state is set to expired server side after the fields are filled.
//
// An expired contract is still processed by FMCostProcessor (it takes active and expired), so each rate card can later
// produce dated expense history. Rate card intervals are chosen so catching up takes few runs (yearly, quarterly).
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';
import { buildAssetSet } from './lib/hardware-set.mjs';

const BUILD_VERSION = 'ham-2026.10.27.1';
const TAG = sourceTag(BUILD_VERSION);
const APPROVER_NAME = 'Beth Anglin'; // default approver for demo records, chosen by the user 2026-10-26
const ASSETS = buildAssetSet();

// Rough demo figures, not market prices. perAsset is the fee per asset per interval; the rate card amount is perAsset x
// assets covered. Covered assets are chosen by seq (lib/hardware-set.mjs).
//   WAR-002: the original 3-year OEM warranty on the Latitude 7450 (1-4, 6-8; 5 is retired). Ends before WAR-001's extension starts.
//   MNT-003: one year of printer maintenance on the HP M611DN (38-40).
//   LSE-002: a completed 24-month lease on the ThinkPad T14 G5 (19, 21-24; 20 is the defective stock unit).
const CONTRACTS = [
  { key: 'WAR-002', model: 'Warranty', vendor: 'Dell Inc.', short: 'Dell ProSupport warranty (original 3 years): Latitude 7450',
    starts: '2023-02-01', ends: '2026-07-31', seqs: [1, 2, 3, 4, 6, 7, 8], payment: 'Annual',
    rate: { interval: 'yearly', perAsset: 216, short: 'Annual warranty fee' }, purpose: 'original OEM warranty, expired 2026-07-31' },
  { key: 'MNT-003', model: 'Maintenance', vendor: 'Hewlett-Packard', short: 'HP printer maintenance: LaserJet M611dn',
    starts: '2025-08-01', ends: '2026-07-31', seqs: [38, 39, 40], payment: 'Quarterly',
    rate: { interval: 'quarterly', perAsset: 45, short: 'Quarterly printer maintenance fee' }, purpose: 'printer maintenance, expired 2026-07-31' },
  { key: 'LSE-002', model: 'Lease', vendor: 'Lenovo', short: 'Lenovo ThinkPad T14 lease, 24 months (completed)',
    starts: '2024-08-01', ends: '2026-07-31', seqs: [19, 21, 22, 23, 24], payment: 'Quarterly', lease_term_months: 24,
    rate: { interval: 'quarterly', perAsset: 150, short: 'Quarterly lease payment' }, purpose: 'completed device lease, ended 2026-07-31' },
].map((c) => ({
  ...c,
  number: `ITD-CTR-${c.key}`,
  rcName: `ITD-RC-${c.key}`,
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

// The dates must make sense against the assets and against today, checked before anything is written.
(function checkDates() {
  const today = new Date().toISOString().slice(0, 10);
  for (const c of CONTRACTS) {
    const set = c.seqs.map((s) => ASSETS.find((a) => a.seq === s));
    const firstPurchase = set.map((a) => a.purchase_date).sort()[0];
    const lastPurchase = set.map((a) => a.purchase_date).sort().at(-1);
    const lastWarranty = set.map((a) => a.warranty_expiration).sort().at(-1);
    if (c.ends >= today) throw new Error(`${c.number} ends ${c.ends}, not in the past (today ${today})`);
    if (c.starts >= c.ends) throw new Error(`${c.number} starts after it ends`);
    if (c.model === 'Warranty' && (c.starts > firstPurchase || c.ends < lastWarranty)) {
      throw new Error(`${c.number} does not span the assets' purchase (${firstPurchase}) to warranty end (${lastWarranty})`);
    }
    if (c.model !== 'Warranty' && c.starts < lastPurchase) throw new Error(`${c.number} starts ${c.starts}, before the last purchase ${lastPurchase}`);
  }
})();

const tagText = (c) => `${TAG};purpose:${c.purpose}`;
const num = (v) => Number(v ?? 0);
const inList = (xs) => xs.join(',');

async function lookups() {
  const vendors = await query('core_company', `nameIN${inList([...new Set(CONTRACTS.map((c) => c.vendor))])}`, ['sys_id', 'name']);
  const models = await query('cmdb_contract_product_model', `nameIN${inList([...new Set(CONTRACTS.map((c) => c.model))])}`, ['sys_id', 'name']);
  const admin = await query('sys_user', 'user_name=admin', ['sys_id'], 1);
  const beth = await query('sys_user', `name=${APPROVER_NAME}^active=true`, ['sys_id'], 2);
  const assets = await query('alm_hardware', `asset_tagIN${inList(CONTRACTS.flatMap((c) => c.tags))}`, ['sys_id', 'asset_tag', 'lease_contract', 'lease_expiration_date']);
  const vendorId = new Map(vendors.map((r) => [r.name, r.sys_id]));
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
  'state', 'substate', 'lease_term_months', 'contract_administrator', 'approver', 'ratecard', 'payment_amount', 'lease_expiration_date'];
const RC_FIELDS = ['sys_id', 'name', 'contract', 'short_description', 'description', 'interval', 'recurring', 'start_date', 'end_date',
  'distribute_cost', 'base_cost', 'amount', 'active'];

async function readState() {
  const numbers = inList(CONTRACTS.map((c) => c.number));
  const names = inList(CONTRACTS.map((c) => c.rcName));
  const contracts = await query('ast_contract', `vendor_contractIN${numbers}`, CONTRACT_FIELDS);
  const cards = await query('fm_contract_rate_card', `nameIN${names}`, RC_FIELDS);
  const cover = await query('clm_m2m_contract_asset', `contract.vendor_contractIN${numbers}`, ['sys_id', 'contract', 'asset']);
  const rcAssets = await query('clm_m2m_rate_card_asset', `rate_card.nameIN${names}`, ['sys_id', 'rate_card', 'asset']);
  return {
    contracts: new Map(contracts.map((r) => [r.vendor_contract, r])),
    cards: new Map(cards.map((r) => [r.name, r])),
    cover: new Set(cover.map((r) => `${r.contract}|${r.asset}`)),
    rcAssets: new Set(rcAssets.map((r) => `${r.rate_card}|${r.asset}`)),
  };
}

function contractFields(c, ref) {
  const f = {
    vendor_contract: c.number, short_description: c.short, description: tagText(c), vendor: ref.vendorId.get(c.vendor),
    contract_model: ref.modelId.get(c.model), starts: c.starts, ends: c.ends, contract_administrator: ref.adminId,
    approver: ref.approverId, payment_schedule: c.payment, state: 'expired',
  };
  if (c.lease_term_months) f.lease_term_months = String(c.lease_term_months);
  return f;
}

function rateCardFields(c, contractId) {
  return {
    name: c.rcName, contract: contractId, short_description: c.rate.short, description: tagText(c),
    interval: c.rate.interval, recurring: 'true', start_date: c.starts, end_date: c.ends, next_process: c.starts,
    distribute_cost: 'per_asset', base_cost: String(c.rateAmount), active: 'true',
  };
}

// Fields compared for drift on an existing contract. state is never written after insert (read-only).
const CONTRACT_SAME = ['short_description', 'description', 'vendor', 'contract_model', 'starts', 'ends', 'contract_administrator', 'approver'];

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

    // 1. Contract, inserted as expired (route A)
    if (!contract) {
      const r = await write(`${c.number} (${c.model}, ${c.vendor}, ${c.starts} to ${c.ends}) as expired`, 'ast_contract', contractFields(c, ref));
      if (r === undefined) continue;
      contractId = r?.sys_id ?? null;
      if (!DRY_RUN && r.state !== 'expired') {
        counts.failed++;
        console.log(`STOP    ${c.number} came back as state=${r.state} substate=${r.substate}: the POST did not honor state=expired (route A fails).`);
        console.log('        One tagged contract was left in place; no coverage, rate cards or other contracts were built.');
        return 'route A failed';
      }
    } else if (contract.state !== 'expired') {
      counts.failed++;
      console.log(`FAIL    ${c.number} exists with state ${contract.state}, not expired: route A did not work for it, so its children are not built`);
      continue;
    } else {
      const want = contractFields(c, ref);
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

    // 2. Coverage. Natural key contract + asset.
    for (const tag of c.tags) {
      const assetSys = ref.assetId.get(tag).sys_id;
      if (contractId && st.cover.has(`${contractId}|${assetSys}`)) { counts.skipped++; continue; }
      await write(`  cover ${tag} on ${c.number}`, 'clm_m2m_contract_asset', { contract: contractId, asset: assetSys, added: c.starts });
    }

    // 3. Rate card
    const card = st.cards.get(c.rcName);
    let cardId = card?.sys_id;
    if (!card) {
      const r = await write(`${c.rcName}: ${c.rate.interval}, per_asset, amount ${c.rateAmount} (${c.rate.perAsset} x ${c.seqs.length})`,
        'fm_contract_rate_card', rateCardFields(c, contractId));
      if (r === undefined) continue; // the insert failed: do not build children under a missing rate card
      cardId = r?.sys_id ?? null;
    } else {
      const want = rateCardFields(c, contractId);
      const drift = ['short_description', 'description', 'interval', 'start_date', 'end_date', 'distribute_cost']
        .filter((k) => (card[k] ?? '') !== (want[k] ?? ''));
      if (num(card.base_cost) !== c.rateAmount) drift.push('base_cost');
      if (num(card.amount) !== c.rateAmount) drift.push('amount');
      const writable = drift.filter((k) => k !== 'amount');
      if (!drift.length) { counts.skipped++; console.log(`SKIP    ${c.rcName}: rate card current`); }
      else {
        console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${c.rcName}: ${drift.join(', ')}`);
        if (!DRY_RUN) {
          try { if (writable.length) await update('fm_contract_rate_card', cardId, Object.fromEntries(writable.map((k) => [k, want[k]]))); counts.updated++; }
          catch (e) { counts.failed++; console.log(`FAIL    ${c.rcName}: ${e.message}`); }
        } else counts.updated++;
      }
    }

    // 4. Rate card assets. No business rule creates these.
    for (const tag of c.tags) {
      const assetSys = ref.assetId.get(tag).sys_id;
      if (cardId && st.rcAssets.has(`${cardId}|${assetSys}`)) { counts.skipped++; continue; }
      if (!DRY_RUN && !cardId) continue; // never write a link with an empty parent
      await write(`  rate card asset ${tag} on ${c.rcName}`, 'clm_m2m_rate_card_asset', { rate_card: cardId, asset: assetSys, added: c.starts });
    }
  }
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
    const want = contractFields(c, ref);
    for (const f of CONTRACT_SAME) if ((k[f] ?? '') !== (want[f] ?? '')) problems.push(`${c.number} ${f}: ${k[f]}`);
    if (k.state !== 'expired') problems.push(`${c.number} state ${k.state} (want expired)`);
    for (const tag of c.tags) if (!st.cover.has(`${k.sys_id}|${ref.assetId.get(tag).sys_id}`)) problems.push(`${c.number} not covering ${tag}`);

    const card = st.cards.get(c.rcName);
    if (!card) { problems.push(`missing rate card ${c.rcName}`); continue; }
    if (card.contract !== k.sys_id) problems.push(`${c.rcName} on wrong contract`);
    const wantCard = { interval: c.rate.interval, start_date: c.starts, end_date: c.ends, distribute_cost: 'per_asset' };
    for (const f of Object.keys(wantCard)) if (card[f] !== wantCard[f]) problems.push(`${c.rcName} ${f}: ${card[f]} (want ${wantCard[f]})`);
    if (num(card.amount) !== c.rateAmount) problems.push(`${c.rcName} amount ${card.amount} (want ${c.rateAmount})`);
    for (const tag of c.tags) if (!st.rcAssets.has(`${card.sys_id}|${ref.assetId.get(tag).sys_id}`)) problems.push(`${c.rcName} missing asset ${tag}`);
    obs.push(`${c.number}: state=${k.state} substate=${k.substate || '(empty)'} ratecard=${k.ratecard} payment_amount=${k.payment_amount}`);
  }

  const wantCover = CONTRACTS.reduce((n, c) => n + c.tags.length, 0);
  if (st.cover.size !== wantCover) problems.push(`coverage rows ${st.cover.size} (want ${wantCover})`);
  if (st.rcAssets.size !== wantCover) problems.push(`rate card asset rows ${st.rcAssets.size} (want ${wantCover})`);
  if (st.contracts.size !== CONTRACTS.length) problems.push(`contracts ${st.contracts.size} (want ${CONTRACTS.length})`);
  if (st.cards.size !== CONTRACTS.length) problems.push(`rate cards ${st.cards.size} (want ${CONTRACTS.length})`);

  for (const c of CONTRACTS.filter((x) => x.model === 'Lease')) {
    const k = st.contracts.get(c.number);
    const stamped = c.tags.filter((t) => k && ref.assetId.get(t).lease_contract === k.sys_id).length;
    obs.push(`${c.number}: ${stamped} of ${c.tags.length} covered assets carry this lease as lease_contract (the platform stamps it on coverage; expiry may not clear it)`);
    obs.push(`${c.number}: asset lease_expiration_date on ${c.tags[0]} = ${ref.assetId.get(c.tags[0]).lease_expiration_date || 'empty'} (contract ends ${c.ends})`);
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
  const stopped = await build();
  const result = await verify();
  printSummary(stopped ? `${result} (${stopped})` : result);
  process.exitCode = counts.failed || stopped || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
