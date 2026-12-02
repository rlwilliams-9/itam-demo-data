// sam-update-allocation-ui: changes the Quantity of an existing device allocation (alm_entitlement_asset) the way a SAM admin does, by
// opening the allocation form and pressing Update. Used to leave a Datacenter host part-allocated so the platform reconciliation
// reports a real shortfall (reference/tables/SAM_Windows_Server_Licensing.md). Nothing computed is written: only Quantity.
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL.
// Sign-in stays with the user: attach to a headed browser the user has signed in.
// Usage: node scripts/ui/sam-update-allocation-ui.mjs <alm_entitlement_asset sys_id> <new quantity>

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [sysId, qty] = process.argv.slice(2);
if (!sysId || !qty) throw new Error('usage: <alm_entitlement_asset sys_id> <new quantity>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const target = encodeURIComponent(`alm_entitlement_asset.do?sys_id=${sysId}`);

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_entitlement_asset.do`));
if (!f) throw new Error('allocation form frame not found (signed in?)');
console.log('before:', await f.evaluate(() => `${g_form.getDisplayValue('allocated_to')} qty ${g_form.getValue('quantity')}`));
await f.evaluate((q) => g_form.setValue('quantity', q), qty);
await page.waitForTimeout(1500);
await f.locator('#sysverb_update').first().click();
await page.waitForTimeout(5000);
console.log('submitted; now at', page.url().slice(0, 120));
await browser.close();
