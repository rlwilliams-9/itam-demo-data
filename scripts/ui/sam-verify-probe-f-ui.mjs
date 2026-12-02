// sam-verify-probe-f-ui: READ-ONLY browser check of the Probe F records (reference/flows/SAM_Oracle_stage_ladder.md). Opens the client access
// row, the Standard NUP metric result and the Standard NUP license in the signed-in headed browser, prints the key field values as the form
// shows them, and saves one screenshot per record into captures/ (gitignored). It never saves a form and never clicks a button that writes.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-verify-probe-f-ui.mjs

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const captures = resolve(process.cwd(), 'captures');
mkdirSync(captures, { recursive: true });

const checks = [
  { table: 'samp_sw_client_access', sys_id: 'ebc4064d3be01750608ef0ae53e45afe', file: 'probe-f-client-access.png', fields: ['name', 'type', 'count', 'source', 'license_metric_result'] },
  { table: 'samp_license_metric_result', sys_id: 'eb154acd3be01750608ef0ae53e45acf', file: 'probe-f-standard-nup-result.png', fields: ['rights_owned', 'rights_used', 'licenses_available', 'over_licensed_amount', 'allocated_in_use', 'not_allocated'] },
  { table: 'alm_license', sys_id: 'daf63b8f3b185310608ef0ae53e45a28', file: 'probe-f-standard-nup-license.png', fields: ['install_status', 'purchased_rights', 'metric'] },
];

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
let failed = 0;
for (const c of checks) {
  const target = encodeURIComponent(`${c.table}.do?sys_id=${c.sys_id}`);
  await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const f = page.frames().find((fr) => fr.url().startsWith(`${base}/${c.table}.do`));
  if (!f) { console.log(`FAIL ${c.table} ${c.sys_id}: form frame not found (signed in?)`); failed++; continue; }
  const values = await f.evaluate((fl) => Object.fromEntries(fl.map((n) => [n, g_form.getDisplayValue(n)])), c.fields);
  console.log(`${c.table} ${c.sys_id}`, JSON.stringify(values));
  await page.screenshot({ path: resolve(captures, c.file), fullPage: false });
  console.log(`  screenshot: captures/${c.file}`);
}
console.log(failed ? `RESULT: ${failed} check(s) could not open` : 'RESULT: all forms opened and read');
await browser.close();
