// glas-run-download-ui: WRITES a job row (sn_itom_oracleglas_job_log) and may send an email. Run only with the user's approval (given 2026-11-12, step 4 of Rung G).
// Clicks "Download" for Step 1 (GLAS Data Collection: Oracle Database, Oracle Middleware, Oracle Java) on
// sn_itom_oracleglas_glas_data_download_ui.do, as a user would. Records what the page does (download, email prompt, job log),
// saves a screenshot to captures/ (gitignored), and does NOT type an email address: if the page asks for one, it stops and reports.
// Environment: PW_CDP, PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/glas-run-download-ui.mjs

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const captures = resolve(process.cwd(), 'captures');
mkdirSync(captures, { recursive: true });

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
await page.goto(`${base}/sn_itom_oracleglas_glas_data_download_ui.do`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);

const emailBoxes = await page.locator('input[type=email]').count();
const emailPrompt = emailBoxes > 0;
console.log(`email input on page before click: ${emailPrompt ? 'yes (will not fill, stopping)' : 'no'}`);

const downloadPromise = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
const navPromise = page.waitForURL(/exportLinuxServerToCsv|glas_data_download|job|sn_itom_oracleglas/, { timeout: 30000 }).catch(() => null);
// Step 1 icon is disabled until a checkbox is ticked. Tick Oracle Database and Oracle Middleware (Oracle Java left unticked, so ni.oraclejava = false).
// The checkbox span intercepts plain clicks, so force-click the span and read back the input state.
const boxes = page.locator('span.input-group-checkbox');
await boxes.nth(0).click({ force: true }).catch((e) => console.log('tick DB failed: ' + e.message));
await boxes.nth(1).click({ force: true }).catch((e) => console.log('tick MW failed: ' + e.message));
await page.waitForTimeout(1500);
console.log('checkbox states (DB, MW, Java): ' + (await page.locator('input[type=checkbox]').evaluateAll((els) => els.map((e) => e.checked)).catch(() => 'unreadable')).toString());
// The Step 1 icon has no button role; click it by its position on the card (screen position from the capture).
const step1 = { click: () => page.mouse.click(301, 146) };
if (emailPrompt) {
  console.log('RESULT: stopped before click, the page asks for an email address. Nothing was submitted.');
} else {
  await step1.click().catch((e) => console.log(`click failed: ${e.message}`));
  const dl = await downloadPromise;
  await navPromise;
  await page.waitForTimeout(8000);
  if (dl) {
    const path = resolve(captures, `glas-step1-${dl.suggestedFilename()}`);
    await dl.saveAs(path);
    console.log(`download received: captures/glas-step1-${dl.suggestedFilename()}`);
  } else {
    console.log('no file download event within 30 s');
  }
  const emailAfter = await page.locator('input[type=email]').count();
  console.log(`email prompt after click: ${emailAfter > 0 ? 'yes (not filled)' : 'no'}`);
  console.log(`page url after click: ${page.url().replace(base, '')}`);
}
await page.screenshot({ path: resolve(captures, 'glas-run-download-step1.png'), fullPage: false });
console.log('screenshot: captures/glas-run-download-step1.png');
await browser.close();
