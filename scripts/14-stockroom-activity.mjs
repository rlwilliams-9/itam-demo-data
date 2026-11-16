// 14-stockroom-activity: read-only verification of the stockroom activity: the audits written by 14-stockroom-activity.server.js,
// the transfer orders seeded by 16-seed-transfer-orders.server.js and moved through the UI (scripts/ui/), and the shipments the
// platform created from them. Nothing here is written over REST, so this script only checks.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/14-stockroom-activity.mjs
//
// The key check is consistency with the real flow: a line is only at a stage because its tasks were closed. So every task at or
// before the line's stage must be closed (state 3 or 7), the order stage must follow its lines, each shipment must be linked to the
// order's assets, and every dated row must sit within a week of today (dates are relative to the build). A stage that was written
// directly fails this. Expected result: manifests/hardware-asset-management.md

import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';

const ROOM = 'Southern California Warehouse';
const AUDIT_TYPES = ['ITD demo cycle count', 'ITD demo annual audit'];
// key -> order stage, line stage, line count, shipment route. Keys from script 16; tracking numbers are set by the Ship task.
const ORDERS = {
  'OUT-DELLPRO14': { stage: 'fully_shipped', line: 'in_transit', lines: 3, ship: { stage: 'in_transit', from: ROOM, received: false } },
  'RESTOCK-CW9172I': { stage: 'fully_shipped', line: 'in_transit', lines: 3, ship: { stage: 'in_transit', to: ROOM, received: false } },
  'RESTOCK-MACMINI': { stage: 'received', line: 'received', lines: 4, ship: { stage: 'delivered', to: ROOM, received: true } },
};
const STAGE_ORDER = ['requested', 'shipment_preparation', 'in_transit', 'received', 'delivered'];

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };
const near = (s) => s && Math.abs(new Date(`${s.replace(' ', 'T')}Z`).getTime() - Date.now()) <= 7 * 86400000;

async function verify() {
  const [room] = await query('alm_stockroom', `name=${ROOM}`, ['sys_id', 'location.name']);
  const roomLoc = room?.['location.name'];
  const lines = await query('alm_transfer_order_line', 'tracking_numberSTARTSWITHITD-TRK-',
    ['sys_id', 'number', 'tracking_number', 'stage', 'transfer_order', 'transfer_order.number', 'transfer_order.stage', 'transfer_order.requested_date', 'asset.asset_tag', 'asset.stockroom.name', 'transfer_order.to_stockroom.name'], 500);

  for (const [key, want] of Object.entries(ORDERS)) {
    const mine = lines.filter((l) => l.tracking_number === `ITD-TRK-${key}`);
    check(mine.length === want.lines, `${key}: ${mine.length} lines, expected ${want.lines}`);
    if (!mine.length) continue;
    const orderNo = mine[0]['transfer_order.number'];
    check(new Set(mine.map((l) => l.transfer_order)).size === 1, `${key}: lines are on more than one order`);
    check(mine.every((l) => l['transfer_order.stage'] === want.stage), `${key}: order ${orderNo} stage ${mine[0]['transfer_order.stage']}, expected ${want.stage}`);
    check(mine.every((l) => l.stage === want.line), `${key}: line stages ${[...new Set(mine.map((l) => l.stage))].join('/')}, expected ${want.line}`);
    check(near(mine[0]['transfer_order.requested_date']), `${key}: requested date ${mine[0]['transfer_order.requested_date']} is not within a week of today`);

    // Real-flow consistency: tasks at or before the line stage are closed; none was left open behind the stage.
    const tasks = await query('alm_transfer_order_line_task', `transfer_order_line.transfer_order=${mine[0].transfer_order}`, ['number', 'short_description', 'stage', 'state', 'transfer_order_line'], 200);
    const reached = STAGE_ORDER.indexOf(want.line);
    const open = tasks.filter((t) => STAGE_ORDER.indexOf(t.stage) <= reached && !['3', '7'].includes(t.state));
    check(!open.length, `${key}: ${open.length} task(s) at or before ${want.line} still open (stage ahead of its tasks): ${open.map((t) => t.number).join(', ')}`);
    check(tasks.length >= want.lines * 3, `${key}: only ${tasks.length} tasks, the flow makes at least 3 per line`);

    // The shipment the platform made from the Ship task.
    const [sh] = await query('sn_itam_common_shipment', `tracking_number=ITD-TRK-${key}`, ['sys_id', 'shipment_number', 'stage', 'shipped_from', 'shipped_to', 'ship_date', 'receive_date', 'shipment_quantity', 'sys_created_on'], 5);
    if (!sh) { check(false, `${key}: no shipment for tracking number ITD-TRK-${key}`); continue; }
    const m2m = await query('sn_itam_common_m2m_shipment_asset', `shipment=${sh.sys_id}`, ['asset'], 200);
    check(m2m.length === want.lines, `${key}: shipment ${sh.shipment_number} links ${m2m.length} assets, expected ${want.lines} (a directly inserted shipment has none)`);
    check(sh.stage === want.ship.stage, `${key}: shipment ${sh.shipment_number} stage ${sh.stage}, expected ${want.ship.stage}`);
    check(!!sh.ship_date, `${key}: shipment ${sh.shipment_number} has no ship date`);
    check(want.ship.received ? !!sh.receive_date : !sh.receive_date, `${key}: shipment ${sh.shipment_number} receive date ${sh.receive_date || '(empty)'} does not match stage`);
    if (want.ship.from) check(sh.shipped_from === roomLoc, `${key}: shipped from ${sh.shipped_from}, expected ${roomLoc}`);
    if (want.ship.to) check(sh.shipped_to === roomLoc, `${key}: shipped to ${sh.shipped_to}, expected ${roomLoc}`);
    check(near(sh.sys_created_on), `${key}: shipment created ${sh.sys_created_on} is not within a week of today`);
    if (want.stage === 'received') check(mine.every((l) => l['asset.stockroom.name'] === l['transfer_order.to_stockroom.name']), `${key}: received assets are not in the receiving stockroom`);
    console.log(`  ${orderNo} ${key}: ${want.stage}, ${mine.length} lines (${mine.map((l) => l['asset.asset_tag']).join(', ')}), ${sh.shipment_number} ${sh.stage}`);
  }
  const strays = lines.filter((l) => !Object.keys(ORDERS).some((k) => l.tracking_number === `ITD-TRK-${k}`));
  check(!strays.length, `order lines with an unknown key: ${strays.map((l) => l.tracking_number).join(', ')}`);

  const ships = await query('sn_itam_common_shipment', 'tracking_numberSTARTSWITHITD-TRK-', ['tracking_number'], 100);
  check(ships.length === Object.keys(ORDERS).length, `${ships.length} shipments with the ITD-TRK- prefix, expected ${Object.keys(ORDERS).length}`);

  // No empty transfer order: a header from the builds with no line at all.
  const headers = await query('alm_transfer_order', 'sys_created_on>=javascript:gs.daysAgo(30)^sys_created_by!=system', ['sys_id', 'number'], 200);
  const withLines = new Set(lines.map((l) => l.transfer_order));
  const empty = [];
  for (const h of headers) {
    if (withLines.has(h.sys_id)) continue;
    if (!(await query('alm_transfer_order_line', `transfer_order=${h.sys_id}`, ['sys_id'], 1)).length) empty.push(h.number);
  }
  check(!empty.length, `empty transfer orders: ${empty.join(', ')}`);

  const audits = await query('sn_hamp_asset_audit', 'typeSTARTSWITHITD demo', ['audit_number', 'type', 'status', 'scheduled_date', 'stockroom.name'], 20);
  for (const t of AUDIT_TYPES) {
    const a = audits.find((x) => x.type === t);
    if (!a) { check(false, `audit '${t}' missing`); continue; }
    check(a['stockroom.name'] === ROOM, `audit ${a.audit_number}: stockroom ${a['stockroom.name']}`);
    check(a.status !== 'complete', `audit ${a.audit_number}: already complete`);
    check(near(a.scheduled_date), `audit ${a.audit_number}: scheduled ${a.scheduled_date} is not within a week of today`);
    console.log(`  ${a.audit_number} ${t}: scheduled ${a.scheduled_date}, status ${a.status || '(blank)'}`);
  }
  check(audits.length === AUDIT_TYPES.length, `${audits.length} audits, expected ${AUDIT_TYPES.length}`);

  console.log(`\nVerify: ${Object.keys(ORDERS).length} orders, ${lines.length} lines, ${ships.length} shipments, ${audits.length} audits`);
  problems.forEach((p) => console.log(`  ${p}`));
  return problems.length ? 'FAIL' : 'PASS';
}

try {
  await confirmInstance();
  const result = await verify();
  counts.failed = problems.length;
  printSummary(result);
  process.exitCode = result === 'PASS' ? 0 : 1;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
