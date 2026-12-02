// change-asset-action-ui: sets "Asset action" on every row of a change's Affected CIs list the way a user does, by double-clicking the cell in
// the related list and choosing the value (a change with hardware CIs cannot move to Review until each row has one). Nothing computed is written.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/change-asset-action-ui.mjs <CHG number> <choice value: update_repair | no_action | swap | retire | deploy>
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [number, value] = process.argv.slice(2);
if (!number || !value) throw new Error('usage: <CHG number> <choice value>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent(`change_request.do?sysparm_query=number=${number}`)}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(12000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/change_request.do`));
const list = f.locator('table.list_table').filter({ hasText: 'Asset action' }).first();
const col = await list.evaluate((t) => [...t.querySelectorAll('thead th')].findIndex((th) => /Asset action/.test(th.innerText)));
const n = await list.locator('tbody tr.list_row').count();
for (let i = 0; i < n; i++) {
  const cell = list.locator('tbody tr.list_row').nth(i).locator('td').nth(col);
  if ((await cell.innerText()).trim()) continue;                       // already set
  await cell.scrollIntoViewIfNeeded();
  await cell.dblclick();
  await f.locator('select[id="LIST_EDIT_task_ci.asset_action"]').selectOption(value);
  await f.locator('select[id="LIST_EDIT_task_ci.asset_action"]').press('Enter');   // commit like the green check
  await page.waitForTimeout(2500);
  console.log(`row ${i + 1}/${n} set`);
}
await browser.close();
