// sam-run-sso-job-ui: runs an SSO integration job the way an admin does, with the Execute Now button on the job record
// (sam_sso_sysauto_script form), then polls the platform's own job log (sam_sso_job_log, read-only over REST) for the outcome.
// Used for "SAM - SSO Okta update connected applications": it reconnects each connected SSO application, which re-runs the stale check and
// creates SaaS reclamation candidates (SAMSSOIntegration.connectAppManageSubscriptions -> manageReclamations). gs.executeNow does not work on
// these job classes (see SAM_SaaS_Data_Model.md), so the UI button is the real route. Nothing is written by this script except the click.
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET. Sign-in stays with the user.
// Usage: node scripts/ui/sam-run-sso-job-ui.mjs [job name, default "SAM - SSO Okta update connected applications"] [timeout seconds, default 300]
//        DRY_RUN is on by default: without DRY_RUN=0 it only lists the job and the latest log rows.

import { createRequire } from 'node:module';
import { DRY_RUN, query, confirmInstance } from '../lib/servicenow.mjs';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const jobName = process.argv[2] ?? 'SAM - SSO Okta update connected applications';
const timeout = Number(process.argv[3] ?? 300) * 1000;
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

await confirmInstance();
const [job] = await query('sam_sso_sysauto_script', `name=${jobName}`, ['sys_id', 'name', 'active'], 2);
if (!job) throw new Error(`job not found: ${jobName}`);
const logs = () => query('sam_sso_job_log', `schedule_job=${job.sys_id}^ORDERBYDESCsys_created_on`, ['sys_id', 'status', 'sys_created_on', 'message'], 5);
const known = new Set((await logs()).map((r) => r.sys_id));
console.log(`${DRY_RUN ? 'DRY RUN: would click' : 'clicking'} Execute Now on "${job.name}" (${job.sys_id}, active=${job.active}); ${known.size} earlier log rows`);
if (DRY_RUN) process.exit(0);

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/sam_sso_sysauto_script.do?sys_id=${job.sys_id}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
const btn = page.getByRole('button', { name: 'Execute Now' }).first();
await btn.waitFor({ timeout: 20000 });
await btn.click();
console.log('Execute Now clicked');
await page.waitForTimeout(3000);
await browser.close();

const start = Date.now();
for (;;) {
  const fresh = (await logs()).find((r) => !known.has(r.sys_id));
  if (fresh && fresh.status !== 'in progress') { console.log(`job log ${fresh.sys_id}: ${fresh.status} ${fresh.message ?? ''}`); break; }
  if (Date.now() - start > timeout) { console.log(`no finished log row within ${timeout / 1000}s (latest: ${fresh ? fresh.status : 'none'})`); break; }
  await new Promise((r) => setTimeout(r, 10000));
}
