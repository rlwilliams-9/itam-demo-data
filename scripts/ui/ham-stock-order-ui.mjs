// ham-stock-order-ui: orders a catalog item the way a user does (open the item, fill its variables, click Order Now).
// Attaches to the browser started by `transfer-order-ui.mjs serve` (sign-in and MFA stay with the person; no credentials here).
//   node scripts/ui/ham-stock-order-ui.mjs order <cat item sys_id> <variable>=<value> ...
// After Order Now it prints `request: <sc_request sys_id>`, read from the checkout page URL.
// Portal fallback: on a release where the classic item view is redirected to a Service Portal page (Brazil patch 2 seen, the page
// answers 302 to /catalog?id=sc_cat_item), the classic frame does not exist. The driver then orders the same item on the Service
// Portal (/sp?id=sc_cat_item&sys_id=<item>) as an employee does, clicks Checkout if an Order Confirmation dialog opens, and prints
// the same `request:` line. Variables are set through the form's g_form, which the portal keeps in an Angular scope on the page
// (the same `setValue(name, value)` call as the classic form, so a reference variable takes its sys_id); a plain input or choice
// list falls back to the field itself. The value is read back and the driver stops if it differs.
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

// Orders on the Service Portal. Used only when the classic item frame is not there.
async function orderOnPortal() {
  console.log('classic item view is not available (redirected to a portal page): ordering on the Service Portal');
  await page.goto(`${BASE}/sp?id=sc_cat_item&sys_id=${itemId}`, { waitUntil: 'domcontentloaded' });
  // The one-time "Say hello to ServiceNow Otto" modal hides the page: dismiss it before looking for Order Now.
  for (let i = 0; i < 15; i += 1) {
    const got = page.getByRole('button', { name: 'Got it' });
    if (await got.count() && await got.first().isVisible().catch(() => false)) { await got.first().click().catch(() => {}); await page.waitForTimeout(800); break; }
    if (await page.getByRole('button', { name: 'Order Now' }).first().isVisible().catch(() => false)) break;
    await page.waitForTimeout(1000);
  }
  await page.getByRole('button', { name: 'Order Now' }).first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(2000);
  for (const p of pairs) {
    const i = p.indexOf('=');
    const [name, value] = [p.slice(0, i), p.slice(i + 1)];
    // The portal form keeps its g_form in an Angular scope; find it and set the value as the classic form does.
    const viaGForm = await page.evaluate(([n, v]) => {
      const seen = new Set();
      const isForm = (o) => o && typeof o === 'object' && typeof o.setValue === 'function' && typeof o.getValue === 'function';
      for (const el of document.querySelectorAll('.ng-scope, .ng-isolate-scope')) {
        for (const sc of [angular.element(el).scope(), angular.element(el).isolateScope()]) {
          if (!sc || seen.has(sc.$id)) continue;
          seen.add(sc.$id);
          for (const k of Object.keys(sc)) {
            if (k[0] === '$') continue;
            const form = isForm(sc[k]) ? sc[k] : (sc[k] && isForm(sc[k].g_form) ? sc[k].g_form : null);
            if (form) { form.setValue(n, v); return { ok: true, back: String(form.getValue(n) ?? '') }; }
          }
        }
      }
      return { ok: false, back: '' };
    }, [name, value]).catch(() => ({ ok: false, back: '' }));
    let back = viaGForm.back;
    if (!viaGForm.ok) {
      const field = page.locator(`#sp_formfield_${name}`).first();
      const tag = await field.evaluate((e) => e.tagName.toLowerCase()).catch(() => '');
      if (tag === 'select') await field.selectOption(value).catch(() => field.selectOption({ label: value }));
      else if (tag === 'input' || tag === 'textarea') await field.fill(value);
      else throw new Error(`portal mode cannot set ${name}: no g_form on the page and it is not a plain input or choice list`);
      back = await field.inputValue().catch(() => '');
    }
    await page.keyboard.press('Tab');
    await page.waitForTimeout(1500);
    console.log(`set ${name}=${value} read back ${back}`);
    if (back !== value) throw new Error(`portal mode: ${name} reads back ${back}, not ${value}`);
  }
  console.log(`item: ${await page.locator('h1, h2').first().innerText().catch(() => '')} | ${await page.evaluate(() => (document.body.innerText.match(/Price:\s*\S+/) ?? [''])[0])}`);
  if (DRY_RUN) { console.log('DRY_RUN: stopped before Order Now'); return; }
  await page.getByRole('button', { name: 'Order Now' }).first().click();
  // Some items open an "Order Confirmation" dialog (Request for, delivery, special instructions) that needs Checkout; others submit at
  // once. Request for stays at its default, the signed-in user (verified on a Brazil patch 2 instance and on rlwap4, 2026-12-02).
  for (let i = 0; i < 8; i += 1) {
    const co = page.getByRole('button', { name: 'Checkout' });
    if (await co.count() && await co.first().isVisible().catch(() => false)) { await co.first().click(); break; }
    if (/[?&]id=(sc_request|order_status|ticket)/.test(page.url())) break;
    await page.waitForTimeout(1000);
  }
  for (let i = 0; i < 20 && !/[?&]id=(sc_request|order_status|ticket)/.test(page.url()); i += 1) await page.waitForTimeout(1000);
  await page.waitForTimeout(2000);
  const requestId = /[?&]id=(sc_request|order_status|ticket)/.test(page.url()) ? (/sys_id=([0-9a-f]{32})/.exec(page.url())?.[1] ?? '') : '';
  if (!requestId) throw new Error('Order Now clicked, but the portal page with the new request did not open');
  console.log(`request: ${requestId}`);
}

try {
  const target = `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=${itemId}`;
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(target)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  const frame = page.frames().find((f) => f.url().startsWith(`${BASE}/com.glideapp.servicecatalog_cat_item_view.do`));
  if (!frame) {
    // A redirected item view lands on a portal catalog page (id=sc_cat_item in the URL of the page or one of its frames).
    const redirected = [page.url(), ...page.frames().map((f) => f.url())].some((u) => /[?&%]id(=|%3D)sc_cat_item/.test(u));
    if (!redirected) throw new Error(`catalog item frame not found (page is ${page.url()})`);
    await orderOnPortal();
  } else {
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
  }
} finally { await browser.close(); }
