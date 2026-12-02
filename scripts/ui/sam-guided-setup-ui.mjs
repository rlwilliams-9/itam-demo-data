// sam-guided-setup-ui: marks SAM guided-setup tasks (Adoption Services playbooks, sn_sam_playbook) complete the way a SAM admin does, by opening a
// section of the setup and pressing "Mark as complete" on the task. Setup completion state is user-driven and has no scripted equivalent
// (reference/flows/SAM_guided_setups.md): only mark a task complete when the work it asks for is really in place on the instance.
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-guided-setup-ui.mjs <setup id> <section index, 0 based> list
//        node scripts/ui/sam-guided-setup-ui.mjs <setup id> <section index> complete "<task title starts with>" ["<title>" ...]
// Windows Server setup id: c38e90430f50f910ebd9579ac4767ee4 (sections: 0 Prerequisites, 1 Software Asset Management Configurations, 2 Verify).

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [setupId, section, cmd, ...titles] = process.argv.slice(2);
if (!setupId || section === undefined || !['list', 'complete'].includes(cmd)) throw new Error('usage: <setup id> <section index> list|complete [titles...]');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/adoptionservices/setup/${setupId}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(15000);
// each section has one button that reads Start, Resume or Continue (it changes once the section has been opened)
await page.getByRole('button', { name: /^(Start|Resume|Continue)$/ }).nth(Number(section)).click();
await page.waitForTimeout(10000);
const main = page.locator('main').first();
const tasks = await main.getByRole('option').allInnerTexts();
if (cmd === 'list') { tasks.forEach((t, i) => console.log(`${i + 1}. ${t.trim()}`)); }
for (const title of cmd === 'complete' ? titles : []) {
  const full = tasks.map((t) => t.trim()).find((t) => t.startsWith(title));
  if (!full) { console.log(`NO TASK starting "${title}"`); continue; }
  await main.getByRole('option', { name: full, exact: true }).click();
  await page.waitForTimeout(3000);
  const btn = main.getByRole('button', { name: `${full} Mark as complete` });
  if (!(await btn.count())) { console.log(`no Mark as complete on "${full}" (already complete or skipped)`); continue; }
  await btn.click();
  await page.waitForTimeout(4000);
  console.log(`completed: ${full}`);
}
await browser.close();
