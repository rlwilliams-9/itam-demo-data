// sam-allocate-user-license-ui: allocates rights of a user-metric software license (alm_license: Per User, Named User, User CAL ...) to a
// user the way a SAM admin does, by submitting the "User Allocations" form (alm_entitlement_user, the New button of the license's User
// Allocations tab). The form takes Assigned to (NOT allocated_to), Entitlement (prefilled from the license) and Quantity (default 1).
// Nothing computed is written: the rules update Allocations available on the license. Device metrics use sam-allocate-license-ui.mjs.
// Pick the user with scripts/lib/allocation-targets.mjs (pickUsers), never ask the user to name one.
//
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/sam-allocate-user-license-ui.mjs <license sys_id> <sys_user sys_id> [quantity]
// Re-running adds another allocation (the "Prevent duplicate allocations" rule may reject it); callers check the list first.

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const [license, user, qty = '1'] = process.argv.slice(2);
if (!license || !user) throw new Error('usage: <license sys_id> <sys_user sys_id> [quantity]');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const target = encodeURIComponent(`alm_entitlement_user.do?sys_id=-1&sysparm_query=licensed_by=${license}`);

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${target}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/alm_entitlement_user.do`));
if (!f) throw new Error('allocation form frame not found (signed in?)');
await f.evaluate(([u, q]) => { g_form.setValue('assigned_to', u); g_form.setValue('quantity', q); }, [user, qty]);
await page.waitForTimeout(1500);
console.log('assigned_to:', await f.evaluate(() => g_form.getDisplayValue('assigned_to')), '| quantity:', await f.evaluate(() => g_form.getValue('quantity')));
await f.locator('#sysverb_insert').first().click();
await page.waitForTimeout(5000);
console.log('submitted; now at', page.url().slice(0, 120));
await browser.close();
