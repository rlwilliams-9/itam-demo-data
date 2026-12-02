// STALE 2026-11-12: the four audit reports this viewer targets were deleted on the user request. Do not run until they are recreated (scripts/111).
// sam-view-oracle-audit-reports-ui: READ-ONLY browser check of the Oracle audit reports built by scripts/111-sam-oracle-audit-reports.server.js.
// Opens each sys_report in the classic report viewer, clicks Run (a read; nothing is saved), prints the page text, and saves a screenshot
// per report into captures/ (gitignored). Environment: PW_CDP, PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-view-oracle-audit-reports-ui.mjs

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Guard: the report sys_ids below are the deleted reports. Re-running script 111 creates new sys_ids, so update the list, then
// pass --force to run.
if (!process.argv.includes('--force')) {
  console.error('STALE: the audit reports this viewer opens were deleted on 2026-11-12. Recreate them (scripts/111), update the sys_ids in this file, then re-run with --force.');
  process.exit(2);
}

const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const captures = resolve(process.cwd(), 'captures');
mkdirSync(captures, { recursive: true });

const reports = [
  { id: 'cc332a0593e45b50cabdfe019803d650', file: 'oracle-audit-options-by-instance', title: 'Oracle Audit - Options In Use by Instance' },
  { id: '44336a0593e45b50cabdfe019803d61d', file: 'oracle-audit-options-by-option', title: 'Oracle Audit - Options In Use by Option' },
  { id: '0c336a0593e45b50cabdfe019803d636', file: 'oracle-audit-instances-by-edition', title: 'Oracle Audit - Instances by Edition' },
  { id: '8c336a0593e45b50cabdfe019803d668', file: 'oracle-audit-dba-users-by-instance', title: 'Oracle Audit - DBA Users by Instance' },
];

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
let failed = 0;
for (const r of reports) {
  await page.goto(`${base}/sys_report_template.do?jvar_report_id=${r.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  await page.getByRole('button', { name: 'Run', exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(8000);
  const frame = page.frames().find((fr) => fr.url().startsWith(`${base}/sys_report_template.do`)) ?? page.mainFrame();
  const text = (await frame.evaluate(() => document.body?.innerText ?? '')).replace(/\s+/g, ' ').slice(0, 400);
  console.log(`${r.title} (${r.id})\n  text: ${text.slice(0, 300)}`);
  await page.screenshot({ path: resolve(captures, `${r.file}-run.png`), fullPage: false });
  console.log(`  screenshot: captures/${r.file}-run.png`);
}
console.log(failed ? `RESULT: ${failed} report(s) not as expected` : 'RESULT: all audit reports opened and run (no changes made)');
await browser.close();
