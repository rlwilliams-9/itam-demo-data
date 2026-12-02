// sam-link-related-entitlement-ui: links a Software Assurance (or Maintenance) entitlement to its base Perpetual entitlement the way a SAM
// admin does: open the SA entitlement in the Software Asset Workspace > Related Entitlements tab > New > pick the base license, enter the
// rights the SA covers > Save (samp_m2m_related_entitlement; software_entitlement = the SA, related_entitlement = the base). The platform's
// rules then set the base's Active maintenance flag and lock its model/type/metric/purchased rights fields. An SA that is not linked is
// NOT reconciled. Verified 2026-10-28 on rlwap4 (Visio).
//
// The Related Entitlement picker offers only eligible base licenses; this script selects the option by the base's sys_id (the option id
// ends with it), so two licenses with the same display name ("Microsoft Visio" base and SA) cannot be confused.
//
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-link-related-entitlement-ui.mjs <SA license sys_id> <base license sys_id> <rights covered> <search text: the license display name> <picker search text = the license display name>

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [sa, base, rights, search] = process.argv.slice(2);
if (!sa || !base || !rights || !search) throw new Error('usage: <SA license sys_id> <base license sys_id> <rights covered> <search text>');
const host = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(host).host + '/now')) ?? browser.contexts()[0].pages()[0];

// limited number of open workspace tabs: from the home tab, close the others (same step as sam-create-entitlement-ui.mjs)
await page.goto(`${host}/now/softwareasset/home`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
await page.getByRole('button', { name: 'Dismiss' }).click({ timeout: 1500 }).catch(() => {});
const vw = await page.evaluate(() => innerWidth);
await page.mouse.click(vw - 15, 73); await page.waitForTimeout(800);
await page.getByRole('menuitem', { name: 'Close Other Tabs' }).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1500);

await page.goto(`${host}/now/softwareasset/record/alm_license/${sa}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
await page.getByRole('tab', { name: /Related Entitlements/ }).click(); await page.waitForTimeout(3500);
await page.getByRole('button', { name: 'New', exact: true }).click(); await page.waitForTimeout(5000);

const box = page.getByRole('combobox', { name: /Related Entitlement/i }).first();
await box.click(); await box.fill(search);
const opt = page.locator(`[role=option][id$="${base}"]`).first();
await opt.waitFor({ state: 'attached', timeout: 15000 }).catch(() => { throw new Error(`base ${base} is not offered as a related entitlement (type, metric or product mismatch, or Build state)`); });
await opt.dispatchEvent('click'); await page.waitForTimeout(1500);
console.log('related entitlement:', await box.inputValue());
await page.getByRole('textbox', { name: 'Active rights' }).fill(String(rights)); await page.keyboard.press('Tab'); await page.waitForTimeout(1000);
await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(8000);
const id = page.url().match(/samp_m2m_related_entitlement\/([0-9a-f]{32})/)?.[1];
if (!id) throw new Error(`save did not reach the related entitlement record (at ${page.url()})`);
console.log(`linked: ${id}`);
await browser.close();
