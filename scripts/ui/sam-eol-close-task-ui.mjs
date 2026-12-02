// sam-eol-close-task-ui: closes End of Life tasks the way a SAM user does, with the "Close Task" button on the task record in the Software
// Asset Workspace (UI action "Close Task" calls SampEOLUtil.closeTaskFromAction with CLOSED_COMPLETE; needs role sam_user). The platform then
// closes the parent by rule and the Software End of Life Flow creates the next tree. Replaces the server-side shortcut of script 40.
//
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET (read-only polling).
// Usage: node scripts/ui/sam-eol-close-task-ui.mjs <request number> <task_name> [<task_name> ...] [--action "Upgrade"]
// --action sets the required Action choice on decide_strategy (Remove EOL software | Upgrade | Purchase support | Move to Azure | Accept risk) and saves before closing.
// Sign-in stays with the user.

import { createRequire } from 'node:module';
import { query } from '../lib/servicenow.mjs';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const args = process.argv.slice(2);
const ai = args.indexOf('--action');
const action = ai >= 0 ? args.splice(ai, 2)[1] : null;
const [number, ...names] = args;
if (!number || !names.length) throw new Error('usage: sam-eol-close-task-ui.mjs <request number> <task_name> ...');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
for (const name of names) {
  const [t] = await query('samp_sw_eol_task', `sw_eol_request.number=${number}^task_name=${name}`, ['sys_id', 'number', 'state'], 1);
  if (!t) throw new Error(`no task ${name} on ${number}`);
  if (t.state !== '1' && t.state !== '2') { console.log(`${t.number} ${name}: state ${t.state}, skipped`); continue; }
  await page.goto(`${base}/now/softwareasset/record/samp_sw_eol_task/${t.sys_id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(12000);
  if (action && name === 'decide_strategy') {
    await page.getByRole('combobox', { name: /Action/ }).click();   // Now dropdown, not a native select
    await page.getByRole('option', { name: action, exact: true }).dispatchEvent('click');   // plain click is intercepted by the popover overlay
    await page.getByRole('button', { name: 'Save' }).first().click();
    await page.waitForTimeout(4000);
  }
  await page.getByRole('button', { name: 'Close Task' }).first().click();
  await page.waitForTimeout(3000);
  const confirm = page.getByRole('button', { name: /^(Close Task|Confirm|OK|Yes)$/ });
  if (await confirm.count() > 1) await confirm.last().click();
  for (let i = 0; i < 12; i++) {
    const [r] = await query('samp_sw_eol_task', `sys_id=${t.sys_id}`, ['state', 'active'], 1);
    if (r.active !== 'true') { console.log(`${t.number} ${name}: closed (state ${r.state})`); break; }
    if (i === 11) console.log(`${t.number} ${name}: still active after click`);
    await page.waitForTimeout(2500);
  }
}
await browser.close();
