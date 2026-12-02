// sam-run-reconciliation-ui: runs software license reconciliation the way a SAM admin does, with the "Run reconciliation" button on the
// Software asset overview of the Software Asset Workspace, then waits for the new samp_reconciliation_result to complete (read-only polling
// over REST, needs SN_* credentials in the environment). Use after licenses or installs change so positions, true-up and compliance reflect
// them. Verified 2026-10-28 on rlwap4.
//
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET. Sign-in stays with the user.
// Usage: node scripts/ui/sam-run-reconciliation-ui.mjs [timeout seconds, default 600]

import { createRequire } from 'node:module';
import { query } from '../lib/servicenow.mjs';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const timeout = Number(process.argv[2] ?? 600) * 1000;
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

const known = new Set((await query('samp_reconciliation_result', 'ORDERBYDESCsys_created_on', ['sys_id'], 20)).map((r) => r.sys_id));

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host + '/now')) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/softwareasset/home`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
await page.getByRole('button', { name: 'Run reconciliation' }).click();
await page.waitForTimeout(3000);
// the button opens a "Run Reconciliation" dialog (Publishers: All publishers by default, Group, Sub-group); its confirm button has the same
// name as the page button (second in DOM order). Publishers/group are left at their defaults (all publishers).
await page.getByRole('button', { name: 'Run reconciliation' }).nth(1).dispatchEvent('click');   // plain click is intercepted by the app shell overlay
console.log('reconciliation requested for all publishers');
await page.waitForTimeout(3000);
await browser.close();

const start = Date.now();
for (;;) {
  const rows = await query('samp_reconciliation_result', 'ORDERBYDESCsys_created_on', ['sys_id', 'number', 'status', 'last_reconciled'], 5);
  const fresh = rows.find((r) => !known.has(r.sys_id));
  if (fresh && fresh.status === 'completed') { console.log(`reconciliation ${fresh.number} completed (${fresh.last_reconciled})`); break; }
  if (Date.now() - start > timeout) throw new Error(`no completed reconciliation within ${timeout / 1000}s (latest: ${rows[0]?.number} ${rows[0]?.status})`);
  await new Promise((r) => setTimeout(r, 15000));
}
