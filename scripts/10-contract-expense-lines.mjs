// 10-contract-expense-lines: read-only verification of the expense lines that the contract rate cards from scripts 08 and 09
// produce. The lines are written server side by scripts/10-contract-expense-lines.server.js (REST cannot run the cost
// processor), so this script only plans and verifies; it has no write path. It recomputes the expected periods on its own
// (not from the server script) and checks every line: one per covered asset per period, dated at the period, amounts adding
// up to the rate card, asset set on the line, and the platform roll-up into each asset's TCO.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/10-contract-expense-lines.mjs
//
// Expected result: manifests/hardware-asset-management.md. The TCO roll-up runs as one delayed job per line (10 seconds
// after the line is created), so run this a minute or two after the server script.

import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';

const NAMES = ['ITD-RC-WAR-001', 'ITD-RC-MNT-001', 'ITD-RC-MNT-002', 'ITD-RC-LSE-001', 'ITD-RC-WAR-002', 'ITD-RC-MNT-003', 'ITD-RC-LSE-002'];
const STEP_MONTHS = { monthly: 1, quarterly: 3, yearly: 12 };

const today = new Date().toISOString().slice(0, 10);
const addMonths = (iso, m) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10); };

// Periods the processor covers: one interval at a time from start, while the date is before the rate card end and not after today.
function expectedPeriods(start, interval, end) {
  const step = STEP_MONTHS[interval];
  if (!step) throw new Error(`unknown interval ${interval}`);
  const out = [];
  for (let i = 0; i < 120; i++) {
    const d = addMonths(start, i * step);
    if (d >= end || d > today) break;
    out.push(d);
  }
  return out;
}

const money = (n) => Math.round(Number(n) * 100) / 100;

async function verify() {
  const cards = await query('fm_contract_rate_card', `nameIN${NAMES.join(',')}`,
    ['sys_id', 'name', 'contract', 'contract.vendor_contract', 'contract.state', 'contract.contract_model.name', 'contract.lifetime_cost', 'interval', 'start_date', 'end_date', 'next_process', 'base_cost', 'distribute_cost']);
  const rcAssets = await query('clm_m2m_rate_card_asset', `rate_card.nameIN${NAMES.join(',')}`, ['rate_card', 'asset', 'asset.asset_tag']);
  const lines = await query('fm_expense_line', `rate_card.nameIN${NAMES.join(',')}`,
    ['sys_id', 'rate_card', 'asset', 'asset.asset_tag', 'amount', 'date', 'source_table', 'source_id', 'cmn_expense_category']);

  const problems = [];
  const obs = [];
  const covered = new Set();
  let wantTotal = 0;

  for (const name of NAMES) {
    const rc = cards.find((c) => c.name === name);
    if (!rc) { problems.push(`missing rate card ${name}`); continue; }
    const assets = rcAssets.filter((r) => r.rate_card === rc.sys_id);
    assets.forEach((a) => covered.add(a.asset));
    const mine = lines.filter((l) => l.rate_card === rc.sys_id);
    const periods = expectedPeriods(rc.start_date, rc.interval, rc.end_date);
    const want = periods.length * assets.length;
    wantTotal += want;
    if (mine.length !== want) problems.push(`${name}: ${mine.length} lines, expected ${want} (${periods.length} periods x ${assets.length} assets)`);

    // one line per asset per period, no strays, asset set, source is the contract
    const seen = new Map();
    for (const l of mine) {
      const key = `${l.asset}|${l.date}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
      if (!assets.some((a) => a.asset === l.asset)) problems.push(`${name}: line on ${l['asset.asset_tag'] || 'no asset'} which the rate card does not cover`);
      if (!periods.includes(l.date)) problems.push(`${name}: line dated ${l.date}, not a period date`);
      if (l.source_table !== 'ast_contract' || l.source_id !== rc.contract) problems.push(`${name}: line source is ${l.source_table}, not the contract`);
      if (!l.cmn_expense_category) problems.push(`${name}: a line has no expense category`);
    }
    for (const a of assets) for (const d of periods) {
      const n = seen.get(`${a.asset}|${d}`) ?? 0;
      if (n !== 1) problems.push(`${name}: ${a['asset.asset_tag']} on ${d} has ${n} lines (want 1)`);
    }
    // the lines of each period add up to the rate card amount
    for (const d of periods) {
      const sum = money(mine.filter((l) => l.date === d).reduce((s, l) => s + Number(l.amount), 0));
      if (sum !== money(rc.base_cost)) problems.push(`${name}: ${d} lines add to ${sum}, rate card is ${money(rc.base_cost)}`);
    }
    // the processor should have moved next_process past today or past the end
    const done = rc.next_process > today || rc.next_process >= rc.end_date;
    if (!done) problems.push(`${name}: next_process ${rc.next_process} is still due`);

    const lineSum = money(mine.reduce((s, l) => s + Number(l.amount), 0));
    const cats = [...new Set(mine.map((l) => l.cmn_expense_category))].join(',');
    obs.push(`${name} (${rc['contract.contract_model.name']}, contract ${rc['contract.state']}): ${mine.length} lines, total ${lineSum}, category ${cats}, contract lifetime_cost ${rc['contract.lifetime_cost']}, next_process ${rc.next_process}`);
  }

  // TCO roll-up on the covered assets: asset TCO should equal the sum of every expense line on the asset.
  const ids = [...covered];
  const assetRows = ids.length ? await query('alm_hardware', `sys_idIN${ids.join(',')}`, ['sys_id', 'asset_tag', 'cmn_asset_tco']) : [];
  const allLines = ids.length ? await query('fm_expense_line', `assetIN${ids.join(',')}`, ['asset', 'amount']) : [];
  let behind = 0;
  for (const a of assetRows) {
    const sum = money(allLines.filter((l) => l.asset === a.sys_id).reduce((s, l) => s + Number(l.amount), 0));
    const tco = money(a.cmn_asset_tco);
    if (tco < sum - 0.01) { behind++; problems.push(`${a.asset_tag}: TCO ${tco} is behind its expense lines ${sum} (roll-up still running?)`); }
    else if (tco > sum + 0.01) obs.push(`${a.asset_tag}: TCO ${tco} is above its expense lines ${sum}`);
  }
  const sample = assetRows.slice(0, 3).map((a) => `${a.asset_tag} TCO ${money(a.cmn_asset_tco)}`).join(', ');

  if (wantTotal !== lines.length) problems.push(`total lines ${lines.length} (want ${wantTotal})`);
  console.log(`\nVerify: ${cards.length} rate cards, ${lines.length} expense lines on ${covered.size} covered assets; expected ${NAMES.length}, ${wantTotal}`);
  problems.forEach((p) => console.log(`  ${p}`));
  console.log('Observations (not pass/fail):');
  obs.forEach((o) => console.log(`  ${o}`));
  console.log(`  TCO roll-up: ${assetRows.length - behind} of ${assetRows.length} covered assets are up to date (e.g. ${sample})`);
  return problems.length ? 'FAIL' : 'PASS';
}

try {
  await confirmInstance();
  console.log('Mode: read-only verification (expense lines are written by 10-contract-expense-lines.server.js)');
  const result = await verify();
  printSummary(result);
  process.exitCode = result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
