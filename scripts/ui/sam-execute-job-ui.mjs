// sam-execute-job-ui: clicks "Execute Now" on a scheduled job (sysauto_script) form, the way an admin runs a job by hand.
// Used for "SAM - Software License Reconciliation" and "SAM - Evaluate database option usage from Oracle GLAS data" in the Oracle rung E probes
// (build sam-oracle-probe-2026.11.12.5). Nothing is written except the click. The result is read afterwards with REST reads (MCP), not here.
// Needs no SN_* credentials: it only drives the signed-in browser. Sign-in stays with the user.
// The page is checked to be on the target instance before the click (safety check, same host as SN_INSTANCE_URL).
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (folder holding the playwright package),
//              SN_INSTANCE_URL (default https://rlwap4.service-now.com). DRY_RUN is on by default (DRY_RUN=1): it only prints the target.
// Usage: DRY_RUN=0 PLAYWRIGHT_MODULE_DIR=... node scripts/ui/sam-execute-job-ui.mjs <sysauto_script sys_id> [expected job name]

import { createRequire } from 'node:module';

const DRY_RUN = process.env.DRY_RUN !== '0';
const base = (process.env.SN_INSTANCE_URL ?? 'https://rlwap4.service-now.com').replace(/\/+$/, '');
const [sysId, expectedName] = process.argv.slice(2);
if (!/^[0-9a-f]{32}$/.test(sysId ?? '')) throw new Error('usage: node scripts/ui/sam-execute-job-ui.mjs <sys_id of sysauto_script> [expected name]');

const target = `${base}/sysauto_script.do?sys_id=${sysId}`;
console.log(`${DRY_RUN ? 'DRY RUN: would click' : 'clicking'} Execute Now on sysauto_script ${sysId}${expectedName ? ` ("${expectedName}")` : ''} at ${base}`);
if (DRY_RUN) process.exit(0);

const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const context = browser.contexts()[0];
const page = context.pages().find((p) => p.url().includes(new URL(base).host)) ?? context.pages()[0];
await page.goto(target, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);

if (!page.url().startsWith(base)) throw new Error(`not on the target instance: ${page.url()}`);
if (/login|mfa|signin/i.test(page.url())) throw new Error('session is signed out; the user signs in first. Nothing clicked.');

const nameField = await page.locator('input#sysauto_script\\.name, input[id="sysauto_script.name"]').first().inputValue().catch(() => '');
if (expectedName && nameField && nameField !== expectedName) throw new Error(`job name mismatch: form shows "${nameField}"`);

// 1Password (com-1password-notification) can cover the button and intercept the click; remove it from the page, the user's extension is not affected.
await page.evaluate(() => document.querySelectorAll('com-1password-notification').forEach((e) => e.remove()));
const btn = page.locator('#execute_now, button:has-text("Execute Now"), input[value="Execute Now"]').first();
await btn.waitFor({ timeout: 20000 });
await btn.click();
console.log(`Execute Now clicked on "${nameField || sysId}"`);
await page.waitForTimeout(3000);
await browser.close();
