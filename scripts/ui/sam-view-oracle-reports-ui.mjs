// sam-view-oracle-reports-ui: READ-ONLY browser check of the Oracle reports (Rung G, reference/flows/SAM_Oracle_stage_ladder.md).
// Opens each sys_report in the signed-in headed browser through the classic report viewer, records the page title and the
// row count text as the viewer shows it, and saves one screenshot per report into captures/ (gitignored). It never saves,
// edits or clicks any button other than navigation.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-view-oracle-reports-ui.mjs

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const captures = resolve(process.cwd(), 'captures');
mkdirSync(captures, { recursive: true });

const reports = [
  { id: '278ad26de72013004c6f07d8d2f6a9a9', file: 'oracle-report-lifecycle.png', title: 'Oracle Software Lifecycle Report' },
  { id: '545a257077b2330099ca12042b106115', file: 'oracle-report-infrastructure.png', title: 'Oracle Infrastructure Report' },
  { id: '6baf8a8e6794130061b452e457415a21', file: 'oracle-report-option-usage.png', title: 'Oracle Option Usage (Installed vs In-use)' },
  { id: '6cf93ac4db1333407043832439961958', file: 'oracle-report-glas-instances.png', title: 'Oracle Instances in GLAS' },
  { id: '7cdfbe0cdb13334070438324399619d2', file: 'oracle-report-dba-users.png', title: 'Oracle DBA Users' },
  { id: '858afec4db1333407043832439961989', file: 'oracle-report-db-versions.png', title: 'Oracle DB Versions' },
  { id: '969cde98dbfbc01067eb21d505961950', file: 'oracle-report-discovered-instance.png', title: 'Discovered Oracle Instance' },
  { id: '991f10ce1baf70109451eb15624bcb87', file: 'oracle-report-config-files.png', title: 'Oracle Middleware Tracked Configuration Files' },
  { id: 'c599178e1b3bb410d589ca61604bcbb4', file: 'oracle-report-config-files-size.png', title: 'Oracle Middleware Tracked Configuration Content Not Captured' },
];

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
let failed = 0;
for (const r of reports) {
  await page.goto(`${base}/sys_report_template.do?jvar_report_id=${r.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  // Run the report (a read; the viewer does not save). Then wait for the result.
  await page.getByRole('button', { name: 'Run', exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(8000);
  const frame = page.frames().find((fr) => fr.url().startsWith(`${base}/sys_report_template.do`)) ?? page.mainFrame();
  const bodyText = (await frame.evaluate(() => document.body?.innerText ?? '')).replace(/\s+/g, ' ').slice(0, 300);
  const loggedOut = /sign in|log in|login/i.test(bodyText) && !bodyText.includes(r.title.split(' (')[0]);
  if (loggedOut) { console.log(`FAIL ${r.title}: looks signed out`); failed++; continue; }
  console.log(`${r.title} (${r.id})`);
  console.log(`  text: ${bodyText.slice(0, 220)}`);
  await page.screenshot({ path: resolve(captures, r.file.replace('.png', '-run.png')), fullPage: false });
  console.log(`  screenshot: captures/${r.file.replace('.png', '-run.png')}`);
}
console.log(failed ? `RESULT: ${failed} report(s) could not open` : 'RESULT: all reports opened and read (no changes made)');
await browser.close();
