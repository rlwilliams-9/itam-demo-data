// ham-refresh-order-ui: places a Hardware Asset Refresh Order from the service catalog the way a user does: open the item,
// leave Type of refresh at "Single model", pick the Replacement model, load the Assets list collector (Run filter), select the
// aged assets in Available, click the add arrow, read the form back, click Order Now.
// Attaches to a browser that is already signed in (started by `transfer-order-ui.mjs serve`, or any Chromium with a debug
// port); sign-in and MFA stay with the person and no UI credentials are used. It works in its own new tab and closes it.
//   node scripts/ui/ham-refresh-order-ui.mjs inspect <cat item sys_id>        read-only: list the variables and the list collector
//   node scripts/ui/ham-refresh-order-ui.mjs order <cat item sys_id> <replacement model sys_id> <asset> [<asset> ...]
//        <asset> is an alm_hardware sys_id or asset tag (matched against the list collector options, whose text starts with
//        the asset tag). An asset already on an open refresh order is not offered by the platform; the driver then stops.
// DRY_RUN defaults to on: the variables are set and read back, then it stops before Order Now. DRY_RUN=0 clicks Order Now and
// prints one stable line for callers to parse:   ordered: <RITM number> <RITM sys_id>
// Nothing here writes a stage or a computed field: the request, item, approval, price and the aged assets'
// `refresh_request_line` are set by the platform. Only the target instance may be used (ITAM_TARGET_HOST, required).
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright),
// ITAM_TARGET_HOST, DRY_RUN. Variables of the item and how a later script finds the order: reference/flows/HAM_stage_ladders.md.

import { createRequire } from 'node:module';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const DRY_RUN = process.env.DRY_RUN !== '0';
const TARGET = (process.env.ITAM_TARGET_HOST || (() => { throw new Error('Set ITAM_TARGET_HOST'); })());
const LIST = 'assets'; // list collector variable (type 21, list table alm_hardware) in the "Single model" variable set
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

const [cmd, itemId, modelId, ...assets] = process.argv.slice(2);
const SYS_ID = /^[0-9a-f]{32}$/;
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
if (new URL(BASE).host !== TARGET) throw new Error(`Refusing to run against ${BASE}; target is ${TARGET}`);
if (!['inspect', 'order'].includes(cmd) || !SYS_ID.test(itemId ?? '')) {
  throw new Error('Usage: inspect <cat item sys_id> | order <cat item sys_id> <replacement model sys_id> <asset sys_id|tag> ...');
}
if (cmd === 'order' && (!SYS_ID.test(modelId ?? '') || !assets.length)) throw new Error('order needs a model sys_id and at least one asset');

const itemFrame = (page) => page.frames().find((f) => f.url().startsWith(`${BASE}/com.glideapp.servicecatalog_cat_item_view.do`));

// Reads the list collector: its two selects (slushbucket `<name>_left` / `<name>_right`) and their options.
const readBucket = (frame) => frame.evaluate((name) => {
  const opts = (s) => (s ? [...s.options].map((o) => ({ value: o.value, text: o.text.trim() })).filter((o) => o.value && o.value !== '--') : null);
  const left = document.getElementById(`${name}_select_0`) || document.getElementById(`${name}_left`);
  const right = document.getElementById(`${name}_select_1`) || document.getElementById(`${name}_right`);
  return { leftId: left?.id ?? null, rightId: right?.id ?? null, available: opts(left), selected: opts(right) };
}, LIST);

const browser = await chromium.connectOverCDP(CDP);
const page = await browser.contexts()[0].newPage();
try {
  await page.goto(`${BASE}/com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=${itemId}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  if (/login|multifactor|auth_code/i.test(page.url())) throw new Error(`Not signed in (${new URL(page.url()).pathname}); sign in and complete MFA in the debug browser first`);
  const frame = itemFrame(page);
  if (!frame) throw new Error(`catalog item frame not found (page is ${page.url()})`);
  const who = await frame.evaluate(() => window.g_user?.userName ?? window.NOW?.user_name ?? 'unknown');
  console.log(`signed in as ${who}; item ${await frame.evaluate(() => document.title)}`);

  if (cmd === 'inspect') {
    const info = await frame.evaluate(() => {
      const vars = {};
      for (const n of ['type_of_refresh', 'replacement_model', 'assets', 'location', 'sn_hamp_process']) {
        try { vars[n] = g_form.getValue(n); } catch (e) { vars[n] = `(not on form: ${e.message})`; }
      }
      const buttons = [...document.querySelectorAll('button, a[role=button], input[type=button]')].filter((b) => b.offsetParent)
        .map((b) => `${b.id || '(no id)'} | ${(b.innerText || b.value || b.title || '').trim().slice(0, 40)}`);
      return { vars, buttons: [...new Set(buttons)] };
    });
    console.log(JSON.stringify({ ...info, bucket: await readBucket(frame) }, null, 1));
  } else {
    // 1. Type of refresh stays at its default (single_model); the Assets list collector belongs to that set.
    const type = await frame.evaluate(() => g_form.getValue('type_of_refresh'));
    if (type !== 'single_model') {
      await frame.evaluate(() => g_form.setValue('type_of_refresh', 'single_model'));
      await page.waitForTimeout(1500);
    }
    // 2. Replacement model (reference to cmdb_hardware_product_model; the item's qualifier offers operational models only).
    await frame.evaluate((m) => g_form.setValue('replacement_model', m), modelId);
    await page.waitForTimeout(2000);
    const modelBack = await frame.evaluate(() => [g_form.getValue('replacement_model'), g_form.getDisplayValue('replacement_model')]);
    console.log(`set replacement_model=${modelId} read back ${modelBack[0]} (${modelBack[1]})`);
    if (modelBack[0] !== modelId) throw new Error('replacement model was not accepted (is it operational / In Production?)');

    // 3. Load the Available options the way a user does: Run filter. The options come from the variable's reference
    //    qualifier (HAMAssetRefreshUtils.refreshAssetsfilter: no open refresh order on the asset).
    let bucket = await readBucket(frame);
    if (!bucket.leftId) throw new Error('Assets list collector not found on the form');
    //    The collector opens with the condition "Eligible for refresh is true" (`eligible_for_refresh`, computed by the
    //    platform). If an asset is not offered under it, delete that condition (its Delete button) and Run filter again.
    const runFilter = async () => { await frame.locator(`#${LIST}_run`).click(); await page.waitForTimeout(5000); return readBucket(frame); };
    const offered = (b) => assets.every((a) => b.available.some((o) => o.value === a || o.text === a || o.text.startsWith(`${a} `)));
    bucket = await runFilter();
    console.log(`Assets list collector (default filter): ${bucket.available.length} available`);
    if (!offered(bucket)) {
      // A user narrows the collector's condition to the asset they want. The platform's weekly job sets Eligible for refresh
      // only from the record's creation date (SAMRefreshEligibityCalculator: sys_created_on older than the model's useful
      // life), so a newly entered asset is never offered under the default condition, and deleting the condition leaves
      // only the first 100 assets. Narrow it with the collector's own filter (the same <name>g_filter / <name>acRequest the
      // condition builder uses), to the sys_ids or tags asked for.
      const ids = assets.filter((a) => SYS_ID.test(a));
      const tags = assets.filter((a) => !SYS_ID.test(a));
      const query = [ids.length ? `sys_idIN${ids.join(',')}` : '', tags.length ? `asset_tagIN${tags.join(',')}` : ''].filter(Boolean).join('^OR');
      const narrowed = await frame.evaluate(([name, q]) => {
        const f = window[`${name}g_filter`]; const run = window[`${name}acRequest`];
        if (!f || typeof f.setQuery !== 'function' || typeof run !== 'function') return false;
        f.reset(); f.setQuery(q); run(null); return true;
      }, [LIST, query]);
      if (narrowed) {
        await page.waitForTimeout(5000);
        bucket = await readBucket(frame);
        console.log(`narrowed the condition to ${query}; ${bucket.available.length} available`);
      }
      if (!offered(bucket)) {
        // Fallback: delete the default condition with its visible Delete button (a hidden template row has one too).
        const del = frame.locator(`[id^="${LIST}"] button:visible, [id^="${LIST}"] a:visible`).filter({ hasText: /delete/i })
          .or(frame.locator(`[id^="${LIST}"] [title*="Delete" i]:visible, [id^="${LIST}"] [aria-label*="Delete" i]:visible`));
        const n = await del.count();
        if (!n) throw new Error('an asset is not offered and the condition has no visible Delete button to remove it');
        await del.first().click();
        await page.waitForTimeout(1500);
        bucket = await runFilter();
        console.log(`deleted the default condition; ${bucket.available.length} available`);
      }
    }

    // 4. Select each asset in Available (by sys_id, or by option text starting with the asset tag) and click the add arrow.
    for (const a of assets) {
      const opt = bucket.available.find((o) => o.value === a || o.text === a || o.text.startsWith(`${a} `));
      if (!opt) throw new Error(`${a} is not offered in Assets (already on an open refresh order, not in the list, or beyond the loaded options)`);
      await frame.locator(`select#${bucket.leftId}`).selectOption([opt.value]);
      await frame.locator('#add_to_collection_button').first().click();
      await page.waitForTimeout(1000);
      bucket = await readBucket(frame);
      console.log(`added ${opt.text}`);
    }
    const back = await frame.evaluate(() => g_form.getValue('assets'));
    const wanted = bucket.selected.map((o) => o.value);
    console.log(`assets read back ${back}`);
    if (wanted.length !== assets.length || !wanted.every((v) => back.split(',').includes(v))) throw new Error('Assets read-back does not match the selection');

    if (DRY_RUN) console.log('DRY_RUN: stopped before Order Now');
    else {
      await frame.locator('#order_now').first().click();
      // Order Now redirects to the checkout page, whose URL carries the new REQ sys_id (sysparm_sys_id). That page renders the
      // order only on this first load (opened again it reads "Order: Empty"), so the RITM is read from its own form instead.
      await page.waitForURL(/servicecatalog_checkout_view.*sysparm_sys_id=[0-9a-f]{32}/, { timeout: 60000 });
      const reqId = page.url().match(/sysparm_sys_id=([0-9a-f]{32})/)[1];
      await page.goto(`${BASE}/sc_req_item.do?sysparm_query=request=${reqId}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(6000);
      const ritmFrame = page.frames().find((f) => f.url().startsWith(`${BASE}/sc_req_item.do`));
      const ritm = await ritmFrame?.evaluate(() => [g_form.getValue('number'), g_form.getUniqueValue(), g_form.getValue('stage'), g_form.getDisplayValue('request')]);
      if (!ritm?.[0]) throw new Error(`Order Now done (request ${reqId}) but its RITM form did not open; read sc_req_item where request=${reqId}`);
      console.log(`request: ${ritm[3]} ${reqId}; stage ${ritm[2]}`);
      console.log(`ordered: ${ritm[0]} ${ritm[1]}`);
    }
  }
} finally { await page.close(); await browser.close(); }
