// ham-stock-order-ui: orders a catalog item the way a user does (open the item, fill its variables, click Order Now).
// Attaches to the browser started by `transfer-order-ui.mjs serve` (sign-in and MFA stay with the person; no credentials here).
//   node scripts/ui/ham-stock-order-ui.mjs order <cat item sys_id> <variable>=<value> ...
// After Order Now it prints `request: <sc_request sys_id>`, read from the checkout page URL.
// DRY_RUN defaults to on: the form is opened and the variables are set and read back, then it stops before Order Now.
// Set DRY_RUN=0 (and say so to the user first) to click Order Now. Nothing here writes a stage or a computed field: the request,
// item, approval and flow are created by the platform. Only the target instance may be used (ITAM_TARGET_HOST, required).
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright).

import { createRequire } from 'node:module';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const DRY_RUN = process.env.DRY_RUN !== '0';
const TARGET = (process.env.ITAM_TARGET_HOST || (() => { throw new Error('Set ITAM_TARGET_HOST'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

const [cmd, itemId, ...pairs] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
if (new URL(BASE).host !== TARGET) throw new Error(`Refusing to run against ${BASE}; target is ${TARGET}`);
if (cmd !== 'order' || !itemId) throw new Error('Usage: order <cat item sys_id> <variable>=<value> ...');

const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages()[0];
try {
  const target = `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=${itemId}`;
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(target)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  const frame = page.frames().find((f) => f.url().startsWith(`${BASE}/com.glideapp.servicecatalog_cat_item_view.do`));
  if (!frame) throw new Error('catalog item frame not found');
  for (const p of pairs) {
    const i = p.indexOf('=');
    const [name, value] = [p.slice(0, i), p.slice(i + 1)];
    await frame.evaluate(([n, v]) => g_form.setValue(n, v), [name, value]);
    await page.waitForTimeout(1500);
    const back = await frame.evaluate((n) => g_form.getValue(n), name);
    console.log(`set ${name}=${value} read back ${back}`);
  }
  if (DRY_RUN) { console.log('DRY_RUN: stopped before Order Now'); }
  else {
    await frame.getByRole('button', { name: 'Order Now' }).first().click();
    // The catalog lands on the checkout page, whose URL carries the new request's sys_id (sysparm_sys_id). Print it so a
    // caller can find its own request and item without guessing by time (verified on rlwap2 2026-11-19).
    let requestId = '';
    for (let i = 0; i < 20 && !requestId; i += 1) {
      await page.waitForTimeout(1000);
      const url = decodeURIComponent(page.frames().map((f) => f.url()).find((u) => u.includes('checkout_view')) ?? page.url());
      requestId = /sysparm_sys_id=([0-9a-f]{32})/.exec(url)?.[1] ?? '';
    }
    await page.waitForTimeout(3000);
    if (!requestId) throw new Error('Order Now clicked, but the checkout page with the new request did not open');
    console.log(`request: ${requestId}`);
  }
} finally { await browser.close(); }
