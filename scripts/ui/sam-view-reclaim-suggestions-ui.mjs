// sam-view-reclaim-suggestions-ui: READ-ONLY browser check of the reclamation rule suggestion list (samp_reclaim_rule_suggestion).
// Opens the classic list view, screenshots it to captures/ (gitignored), and prints the row text so the Oracle Database rows can be read.
// Nothing is created, edited or run. Environment: PW_CDP, PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-view-reclaim-suggestions-ui.mjs

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const captures = resolve(process.cwd(), 'captures');
mkdirSync(captures, { recursive: true });

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
await page.goto(`${base}/samp_reclaim_rule_suggestion_list.do?sysparm_query=ORDERBYDESCsys_updated_on`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(12000);
const frame = page.frames().find((f) => f.url().includes('samp_reclaim_rule_suggestion')) ?? page.mainFrame();
const rows = await frame.locator('table.list_table tbody tr.list_row').allInnerTexts().catch(() => []);
console.log(`rows: ${rows.length}`);
rows.forEach((r, i) => console.log(`${i + 1}: ${r.replace(/\s+/g, ' ').trim()}`));
await page.screenshot({ path: resolve(captures, 'sam-reclaim-rule-suggestions-list.png'), fullPage: false });
console.log('screenshot captures/sam-reclaim-rule-suggestions-list.png');
await browser.close();
