// sam-allocate-license-ui: allocates rights of a software license (alm_license) to a device the way a SAM admin does, by submitting
// the "Device Allocations" form (alm_entitlement_asset, the New button of the license's Device Allocations list). Used for the Windows
// Server scenarios (script 43): Per Core metrics expect rights to be allocated to the PHYSICAL server (host), see
// reference/tables/SAM_Windows_Server_Licensing.md. Why UI: the inline grid on the license form did not take typing from Playwright; the
// standalone form works. Nothing computed is written: only Allocated to, Entitlement (prefilled from the license) and Quantity.
//
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright), SN_INSTANCE_URL.
// Sign-in stays with the user: attach to a headed browser the user has signed in (see reference/instance-notes/rlwap4_browser_validation.md).
// Usage: node scripts/ui/sam-allocate-license-ui.mjs <license sys_id> <cmdb_ci sys_id> <quantity>
// Re-running adds another allocation; check the license's Device Allocations first (this script does not de-duplicate).

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [license, device, qty] = process.argv.slice(2);
if (!license || !device || !qty) throw new Error('usage: <license sys_id> <cmdb_ci sys_id> <quantity>');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const target = encodeURIComponent(`alm_entitlement_asset.do?sys_id=-1&sysparm_query=licensed_by=${license}`);

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
// match the inner form frame by prefix (the shell frame URL also contains the table name)
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_entitlement_asset.do`));
if (!f) throw new Error('allocation form frame not found (signed in?)');
await f.evaluate(([d, q]) => { g_form.setValue('allocated_to', d); g_form.setValue('quantity', q); }, [device, qty]);
await page.waitForTimeout(1500);
console.log('allocated_to:', await f.evaluate(() => g_form.getDisplayValue('allocated_to')), '| quantity:', await f.evaluate(() => g_form.getValue('quantity')));
await f.locator('#sysverb_insert').first().click();
await page.waitForTimeout(5000);
console.log('submitted; now at', page.url().slice(0, 120));
await browser.close();
