// sam-view-workbench-oracle-ui: READ-ONLY browser check of the SAM Workspace License usage Reports tab (selected-tab-index 3), Oracle cards.
// Opens the Reports catalogue, clicks each card whose title mentions Oracle (opening a report's list view is navigation, nothing is saved or run),
// and saves a screenshot per card to captures/ (gitignored). The workspace renders in shadow DOM, so the card titles are found by text, not by selector.
// Environment: PW_CDP, PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-view-workbench-oracle-ui.mjs

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const captures = resolve(process.cwd(), 'captures');
mkdirSync(captures, { recursive: true });

const CARDS = [
  'Oracle infrastructure report',
  'Usage indicators for Oracle Database',
  'Oracle Database deployments per agreement',
];

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
const catalogue = `${base}/now/softwareasset/licenseworkbench/params/selected-tab-index/3`;

let i = 0;
for (const title of CARDS) {
  i++;
  await page.goto(catalogue, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(12000);
  const card = page.getByText(title, { exact: false }).first();
  const visible = await card.isVisible().catch(() => false);
  if (!visible) { console.log(`NOT FOUND on catalogue: ${title}`); continue; }
  await card.click().catch((e) => console.log(`click failed for ${title}: ${e.message}`));
  await page.waitForTimeout(10000);
  const file = `sam-workbench-oracle-card-${i}.png`;
  await page.screenshot({ path: resolve(captures, file), fullPage: false });
  console.log(`${title}: opened, screenshot captures/${file}`);
}
await browser.close();
