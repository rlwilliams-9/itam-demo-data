// glas-view-download-ui: READ-ONLY browser look at the Oracle GLAS data download page (sn_itom_oracleglas_glas_data_download_ui.do).
// Opens the page in the signed-in headed browser, prints the visible text, and saves a screenshot to captures/ (gitignored).
// It clicks nothing and submits nothing. Environment: PW_CDP, PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/glas-view-download-ui.mjs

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
const frames = page.frames().filter((f) => f.url().startsWith(base));
for (const f of frames) {
  const text = (await f.evaluate(() => document.body?.innerText ?? '')).replace(/\s+/g, ' ').trim();
  if (text) console.log(`[${f.url().replace(base, '')}]\n${text.slice(0, 3000)}\n`);
}
await page.screenshot({ path: resolve(captures, 'glas-data-download-ui.png'), fullPage: false });
console.log('screenshot: captures/glas-data-download-ui.png');
await browser.close();
