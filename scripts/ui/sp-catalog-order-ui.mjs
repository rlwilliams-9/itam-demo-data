// sp-catalog-order-ui: opens a catalog item on the Service Portal (/sp) as the signed-in (or impersonated) user, the way an employee
// does, and optionally orders it (Order Now). Employees without roles are sent to the portal, so the classic catalog view
// (ham-stock-order-ui.mjs) cannot order for them. When the item carries the "Software entitlement check" variable set (script 144)
// it also reads what the check shows: used to walk its four answers (reference/flows/SAM_software_request_check.md) and to order
// the Standard Laptop as an employee (reference/use-cases/HAM_standard_laptop.md). Impersonate first with ham-impersonate-ui.mjs.
// Nothing is written except by the Order Now click itself (the platform creates the REQ and RITM). Screenshot: captures/<label>.png
// (and -after.png when ordering).
//
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR. Sign-in stays with the user.
// Usage: node scripts/ui/sp-catalog-order-ui.mjs <cat item sys_id> <label> [--order] [--justify "<text>"]
// Prints: "check: <tier> | <message>", "alerts: ...", and with --order either "ordered: <REQ number> <REQ sys_id>" or "blocked: <alerts>".

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const BASE = ((process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })())).replace(/\/+$/, '');
const CAPTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../captures');
const args = process.argv.slice(2);
const order = args.includes('--order');
const ji = args.indexOf('--justify');
const justify = ji >= 0 ? args[ji + 1] : '';
const [item, label] = args.filter((a, i) => !a.startsWith('--') && !(ji >= 0 && i === ji + 1));
if (!item || !label) throw new Error('usage: <cat item sys_id> <label> [--order] [--justify "<text>"]');

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
const val = (id) => page.evaluate((i) => document.getElementById(i)?.value ?? '', id);
const alerts = () => page.evaluate(() => [...document.querySelectorAll('.alert, [role=alert], .sp-notification, .notification')]
  .map((e) => e.innerText.trim()).filter((t) => t && !t.startsWith('You have no tours')).join(' || '));
try {
  await page.goto(`${BASE}/sp?id=sc_cat_item&sys_id=${item}`, { waitUntil: 'domcontentloaded' });
  // The one-time "Say hello to ServiceNow Otto" modal hides the page (Order Now is not visible behind it): dismiss it first.
  for (let i = 0; i < 15; i++) {
    const g = page.getByRole('button', { name: 'Got it' });
    if (await g.count() && await g.first().isVisible()) { await g.first().click().catch(() => {}); await page.waitForTimeout(800); break; }
    if (await page.getByRole('button', { name: 'Order Now' }).first().isVisible().catch(() => false)) break;
    await page.waitForTimeout(1000);
  }
  await page.getByRole('button', { name: 'Order Now' }).first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(2000);
  const hasCheck = await page.locator('#sp_formfield_sw_check_result').count() > 0;
  for (let i = 0; hasCheck && i < 30 && ['', 'pending'].includes(await val('sp_formfield_sw_check_result')); i++) await page.waitForTimeout(1000);
  const tier = await val('sp_formfield_sw_check_result');
  console.log(`user: ${await page.evaluate(async () => { const r = await fetch('/api/now/ui/user/current_user', { headers: { Accept: 'application/json', 'X-UserToken': window.g_ck || '' } }); return (await r.json()).result.user_display_name; }).catch(() => '?')}`);
  console.log(`item: ${await page.locator('h1, h2').first().innerText().catch(() => '')} | ${await page.evaluate(() => (document.body.innerText.match(/Price:\s*\S+/) ?? [''])[0])}`);
  if (hasCheck) {
    console.log(`requested for: ${await page.locator('#sp_formfield_sw_requested_for').evaluate((e) => e.closest('.form-group')?.innerText?.replace(/\s+/g, ' ').trim() ?? '')}`);
    console.log(`check: ${tier} | ${await val('sp_formfield_sw_check_detail')}`);
    console.log(`justification shown: ${await page.locator('#sp_formfield_sw_justification').isVisible()}`);
  }
  console.log(`alerts: ${await alerts()}`);
  await page.screenshot({ path: path.join(CAPTURES, `${label}.png`), scale: 'css' });
  if (order) {
    if (justify && await page.locator('#sp_formfield_sw_justification').isVisible()) {
      await page.locator('#sp_formfield_sw_justification').fill(justify);
      await page.keyboard.press('Tab');
    }
    await page.getByRole('button', { name: 'Order Now' }).first().click();
    // Some items (the hardware ones on rlwap4, 2026-12-02) open an "Order Confirmation" dialog (Request for, delivery, special
    // instructions) that needs Checkout; others submit at once. Request for is left at its default (the signed-in user).
    for (let i = 0; i < 8; i++) {
      const co = page.getByRole('button', { name: 'Checkout' });
      if (await co.count() && await co.first().isVisible().catch(() => false)) { await co.first().click(); break; }
      if (/[?&]id=(sc_request|order_status|ticket)/.test(page.url())) break;
      await page.waitForTimeout(1000);
    }
    for (let i = 0; i < 20 && !/[?&]id=(sc_request|order_status|ticket)/.test(page.url()); i++) await page.waitForTimeout(1000);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(CAPTURES, `${label}-after.png`), scale: 'css' });
    const id = page.url().match(/sys_id=([0-9a-f]{32})/)?.[1];
    if (id && /id=(sc_request|order_status|ticket)/.test(page.url())) {
      const num = await page.evaluate(() => (document.body.innerText.match(/REQ\d{7}/) ?? [''])[0]);
      console.log(`ordered: ${num} ${id}`);
    } else console.log(`blocked: ${await alerts()}`);
  }
} finally { await browser.close(); }
