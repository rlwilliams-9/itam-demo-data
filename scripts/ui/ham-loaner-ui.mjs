// ham-loaner-ui: places and reclaims HAM loaner orders through the real classic UI, the way a requester and an asset manager do.
// Attaches to a browser that is already signed in (started by `transfer-order-ui.mjs serve`, or any Chromium with a debug
// port); sign-in and MFA stay with the person and no UI credentials are used. It works in its own new tab and closes it.
//
//   node scripts/ui/ham-loaner-ui.mjs inspect <producer sys_id>
//        read-only: the Loaner Asset Request variables and buttons
//   node scripts/ui/ham-loaner-ui.mjs submit <producer sys_id> <location sys_id> <model sys_id> <start yyyy-MM-dd> <return yyyy-MM-dd> <justification ...>
//        sets the producer's variables with g_form in the item frame (dates converted to the signed-in user's date format),
//        reads them back, then clicks Submit (#submit_button). Prints one stable line for callers:  ordered: <LAO number> <sys_id>
//        and, when the platform put the order on the waitlist (no loaner asset free for that model, location and dates):
//        waitlisted: <LAO number>
//   node scripts/ui/ham-loaner-ui.mjs reclaim-inspect <LAO number>
//        read-only: opens the order, clicks Reclaim and lists the dialog's fields, then closes the dialog without OK
//   node scripts/ui/ham-loaner-ui.mjs reclaim <LAO number | sys_id:id> <stockroom name> <returned on yyyy-MM-dd> [functional|not_functional]
//        on a deployed order: clicks Reclaim, sets Asset returned = Yes, the functional state, the stockroom (typed slowly, the
//        suggestion clicked) and Returned on, then OK. Prints:  reclaimed: <LAO number>
//
// Portal mode: when the classic item view redirects to a portal page (Brazil patch 2), `submit` fills and submits the same form
// on the Service Portal and prints the same `ordered:` line (verified on rlwbz1, 2026-12-29). `inspect` stays classic only.
//
// DRY_RUN defaults to on: submit and reclaim fill the form or dialog and read it back, then stop before Submit or OK.
// DRY_RUN=0 clicks. Nothing here writes a stage, state or computed field: the order, its state and waitlist flag (set by the
// producer script), the tasks, the asset reservation and every asset move are made by the platform.
// Only the target instance may be used (ITAM_TARGET_HOST, required).
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright),
// ITAM_TARGET_HOST, DRY_RUN. Ladder, variables and traps: reference/flows/HAM_stage_ladders.md (Loaner).

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const DRY_RUN = process.env.DRY_RUN !== '0';
const TARGET = (process.env.ITAM_TARGET_HOST || (() => { throw new Error('Set ITAM_TARGET_HOST'); })());
const CAPTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../captures');
const ORDER_TABLE = 'sn_hamp_loaner_asset_order';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

const SYS_ID = /^[0-9a-f]{32}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const [cmd, ...args] = process.argv.slice(2);
const usage = 'Usage: inspect <producer> | submit <producer> <location> <model> <start yyyy-MM-dd> <return yyyy-MM-dd> <justification> | reclaim-inspect <LAO|sys_id:id> | reclaim <LAO|sys_id:id> <stockroom name> <returned on yyyy-MM-dd> [functional|not_functional]';
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
if (new URL(BASE).host !== TARGET) throw new Error(`Refusing to run against ${BASE}; target is ${TARGET}`);
if (cmd === 'inspect' && !SYS_ID.test(args[0] ?? '')) throw new Error(usage);
if (cmd === 'submit' && (!SYS_ID.test(args[0] ?? '') || !SYS_ID.test(args[1] ?? '') || !SYS_ID.test(args[2] ?? '') || !DAY.test(args[3] ?? '') || !DAY.test(args[4] ?? '') || !args[5])) throw new Error(usage);
// An order is given by its LAO number or as sys_id:<32 hex> (recipes pass sys_id; record numbers can repeat on an instance).
const ORDER_REF = /^(LAO\d+|sys_id:[0-9a-f]{32})$/;
if (cmd === 'reclaim-inspect' && !ORDER_REF.test(args[0] ?? '')) throw new Error(usage);
if (cmd === 'reclaim' && (!ORDER_REF.test(args[0] ?? '') || !args[1] || !DAY.test(args[2] ?? '') || (args[3] && !['functional', 'not_functional'].includes(args[3])))) throw new Error(usage);
if (!['inspect', 'submit', 'reclaim-inspect', 'reclaim'].includes(cmd)) throw new Error(usage);

const notSignedIn = (page) => /login|multifactor|auth_code|external_logout/i.test(page.url());
const frameOf = (page, prefix) => page.frames().find((f) => f.url().startsWith(`${BASE}/${prefix}`));

async function openItem(page, producer) {
  await page.goto(`${BASE}/com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=${producer}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  if (notSignedIn(page)) throw new Error(`Not signed in (${new URL(page.url()).pathname}); sign in and complete MFA in the debug browser first`);
  const frame = frameOf(page, 'com.glideapp.servicecatalog_cat_item_view.do') ?? page.mainFrame();
  if (!(await frame.evaluate(() => typeof g_form !== 'undefined'))) {
    if (page.frames().some((f) => /[?&]id=sc_cat_item/.test(f.url()))) return null; // redirected to a portal page
    throw new Error(`catalog item form not found (page is ${page.url()})`);
  }
  return frame;
}

// Portal mode: sets one variable (or reads it, when value is undefined) through the portal form's own g_form, which sits in an
// Angular scope. Returns { ok, back }.
const portalVar = (page, name, value) => page.evaluate(([n, v]) => {
  const isForm = (o) => o && typeof o === 'object' && typeof o.setValue === 'function' && typeof o.getValue === 'function';
  for (const el of document.querySelectorAll('.ng-scope, .ng-isolate-scope')) {
    for (const sc of [angular.element(el).scope(), angular.element(el).isolateScope()]) {
      if (!sc) continue;
      for (const k of Object.keys(sc)) {
        if (k[0] === '$') continue;
        const form = isForm(sc[k]) ? sc[k] : (sc[k] && isForm(sc[k].g_form) ? sc[k].g_form : null);
        if (form) { if (v !== null) form.setValue(n, v); return { ok: true, back: String(form.getValue(n) ?? '') }; }
      }
    }
  }
  return { ok: false, back: '' };
}, [name, value ?? null]);

async function submitOnPortal(page, producer, location, model, start, ret, justification) {
  console.log('classic item view is not available (redirected to a portal page): submitting on the Service Portal');
  await page.goto(`${BASE}/sp?id=sc_cat_item&sys_id=${producer}`, { waitUntil: 'domcontentloaded' });
  const submit = page.getByRole('button', { name: 'Submit', exact: true }).first();
  const welcome = page.getByRole('button', { name: 'Got it' }).first();
  for (let i = 0; i < 60 && !(await submit.isVisible().catch(() => false)); i += 1) {
    if (await welcome.isVisible().catch(() => false)) await welcome.click().catch(() => {});
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(3000);
  if (await welcome.isVisible().catch(() => false)) await welcome.click().catch(() => {});
  const get = (path) => page.evaluate(async (u) => (await (await fetch(u, { headers: { 'X-UserToken': window.g_ck, Accept: 'application/json' } })).json()).result, path);
  const set = async (k, v) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const r = await portalVar(page, k, v);
      if (!r.ok) throw new Error('portal mode: no g_form found on the page');
      await page.waitForTimeout(1500);
      if ((await portalVar(page, k)).back === v) return;
    }
    throw new Error(`${k} did not hold on the portal form`);
  };
  await set('location', location); // first: the Model qualifier depends on it
  // g_form accepts a model outside the qualifier silently, so ask the field itself: search it and require a match.
  const name = (await get(`/api/now/table/cmdb_model/${model}?sysparm_fields=display_name`))?.display_name; // the field searches display names, from the start
  await page.locator('#s2id_sp_formfield_model').first().click();
  await page.keyboard.type(name, { delay: 40 });
  await page.waitForTimeout(3000);
  const hit = page.locator('.select2-result-selectable:visible').first();
  if (!(await hit.count())) throw new Error(`model ${name} is not offered: only models with a loaner asset at the location are listed (script 20 flags them)`);
  console.log(`Model offers: ${(await hit.innerText()).trim()}`);
  await hit.click();
  await page.waitForTimeout(1500);
  if ((await portalVar(page, 'model')).back !== model) throw new Error('the model picked is not the one asked for');
  const format = await page.evaluate(() => window.g_user_date_format || 'yyyy-MM-dd');
  const userDate = (d) => { const [y, m, dd] = d.split('-'); return format.replace('yyyy', y).replace('MM', m).replace('dd', dd); };
  await set('start_date', userDate(start));
  await set('return_date', userDate(ret));
  await set('justification', justification);
  await page.screenshot({ path: path.join(CAPTURES, 'loaner-portal-filled.png') });
  if (DRY_RUN) { console.log('DRY_RUN: stopped before Submit'); return; }
  const latest = async () => (await get(`/api/now/table/${ORDER_TABLE}?sysparm_query=sys_created_by=javascript:gs.getUserName()^ORDERBYDESCsys_created_on&sysparm_limit=1&sysparm_fields=sys_id,number,stage,state`))?.[0];
  const before = (await latest())?.sys_id;
  await submit.click();
  for (let i = 0; i < 30; i += 1) {
    await page.waitForTimeout(1500);
    const order = await latest().catch(() => null); // the page reloads after Submit
    if (order && order.sys_id !== before) {
      console.log(`order ${order.number}: stage ${order.stage}, state ${order.state}`);
      console.log(`ordered: ${order.number} ${order.sys_id}`);
      return;
    }
  }
  throw new Error('Submitted, but no new order opened by this user was found; read the newest sn_hamp_loaner_asset_order before submitting again.');
}

// The order is given by number or as sys_id:<id> (record numbers can repeat on an instance; recipes pass sys_id).
async function openOrder(page, number) {
  const bySysId = number.startsWith('sys_id:');
  const target = `${ORDER_TABLE}.do?sysparm_query=${bySysId ? `sys_id=${number.slice(7)}` : `number=${number}`}`;
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(target)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  if (notSignedIn(page)) throw new Error('Not signed in; sign in and complete MFA in the debug browser first');
  const frame = frameOf(page, `${ORDER_TABLE}.do`);
  if (!frame) throw new Error(`order form for ${number} not found`);
  const back = await frame.evaluate(() => [g_form.getValue('number'), g_form.getUniqueValue(), g_form.getValue('stage'), g_form.getValue('state')]);
  if (bySysId ? back[1] !== number.slice(7) : back[0] !== number) throw new Error(`opened ${back[0] || 'no record'} instead of ${number}`);
  return { frame, sysId: back[1], stage: back[2], state: back[3] };
}

// Lists the visible inputs of a dialog (or the whole frame) with their labels, for reclaim-inspect.
const listControls = (frame, rootSel) => frame.evaluate((rootSel) => {
  const root = (rootSel && document.querySelector(rootSel)) || document;
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const label = (el) => (el.id && document.querySelector(`label[for="${el.id}"]`)?.innerText.trim()) || el.getAttribute('aria-label') || el.title || '';
  return [...root.querySelectorAll('input, select, textarea, button')].filter(visible).map((el) => ({
    tag: el.tagName.toLowerCase(), type: el.type || '', id: el.id || '', name: el.name || '', label: label(el), value: el.value ?? '',
    options: el.tagName === 'SELECT' ? [...el.options].map((o) => `${o.value}=${o.text.trim()}`) : undefined,
    text: el.tagName === 'BUTTON' ? el.innerText.trim() : undefined,
  }));
}, rootSel);

// The Reclaim button (UI action early_return) opens the UI page early_return_loaner_asset in a GlideModal inside the order
// frame. Its controls (read from the UI page on rlwap4, 2026-11-17): select#assetreturned (N/Y), select#isassetfunctional
// ('', Y, N), the stockroom reference (hidden #stockroom, typed into #sys_display\.stockroom), the date #returned_on, OK
// (#ok_button) and Cancel. OK posts the page; its processing script rejects a returned date in the future and otherwise
// calls the platform's HampLoanerUtils.earlyReturnLoanerAsset. Hidden #actual_stockroom holds the asset's last stockroom.
const RECLAIM_IDS = ['assetreturned', 'isassetfunctional', 'stockroom', 'sys_display.stockroom', 'returned_on', 'actual_stockroom', 'ok_button'];
async function openReclaim(page, frame) {
  const btn = frame.getByRole('button', { name: 'Reclaim', exact: true }).first();
  if (!(await btn.count())) throw new Error('no Reclaim button on this order (it shows only while the order is deployed and has no reclaim task)');
  await btn.click();
  await frame.locator('select#assetreturned').waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(1500);
}
const readReclaim = (frame) => frame.evaluate((ids) => Object.fromEntries(ids.map((id) => {
  const el = document.getElementById(id);
  return [id, el ? (el.tagName === 'SELECT' ? `${el.value} [${[...el.options].map((o) => o.value || "''").join('|')}]` : el.value ?? el.innerText) : '(missing)'];
})), RECLAIM_IDS);

const browser = await chromium.connectOverCDP(CDP);
const page = await browser.contexts()[0].newPage();
try {
  if (cmd === 'inspect') {
    const frame = await openItem(page, args[0]);
    if (!frame) throw new Error('the classic item view redirects to a portal page here; inspect reads the classic form only');
    const info = await frame.evaluate(() => {
      const vars = {};
      for (const n of ['request_type', 'requested_for', 'location', 'model', 'start_date', 'return_date', 'justification', 'lead_time']) {
        try { vars[n] = g_form.getValue(n); } catch (e) { vars[n] = `(not on form: ${e.message})`; }
      }
      return { user: window.g_user?.userName, date_format: window.g_user_date_format, title: document.title, vars };
    });
    console.log(JSON.stringify({ ...info, buttons: (await listControls(frame)).filter((c) => c.tag === 'button' || c.type === 'button').map((c) => `${c.id} | ${c.text || c.value}`) }, null, 1));
  } else if (cmd === 'submit') {
    const [producer, location, model, start, ret, ...why] = args;
    const frame = await openItem(page, producer);
    if (!frame) await submitOnPortal(page, producer, location, model, start, ret, why.join(' '));
    else {
    const who = await frame.evaluate(() => window.g_user?.userName ?? 'unknown');
    console.log(`signed in as ${who}`);
    // Location first: the Model qualifier offers only models that have a loaner asset at that location.
    // On a first, slow load the form's onLoad scripts can still be running and clear a reference value just set (seen on
    // rlwap4 2026-11-17: location and model came back empty once, then held on the next run). So each value is set, polled
    // until it holds, and set again if it does not.
    const set = async (k, v) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        await frame.evaluate(([k, v]) => g_form.setValue(k, v), [k, v]);
        for (let i = 0; i < 6; i++) {
          await page.waitForTimeout(1000);
          if ((await frame.evaluate((k) => g_form.getValue(k), k)) === v) return;
        }
        console.log(`${k} did not hold (attempt ${attempt}); setting it again`);
      }
    };
    await frame.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 });
    // Dates are typed in the signed-in user's format, as a person would; formatDate and g_user_date_format are the form's own.
    const userDate = (d) => frame.evaluate((d) => { const [y, m, dd] = d.split('-').map(Number); return formatDate(new Date(y, m - 1, dd), g_user_date_format); }, d);
    await set('location', location);
    await set('model', model);
    await set('start_date', await userDate(start));
    await set('return_date', await userDate(ret));
    await set('justification', why.join(' '));
    await page.waitForTimeout(2000);
    const back = await frame.evaluate(() => Object.fromEntries(['location', 'model', 'start_date', 'return_date', 'justification'].map((n) => [n, g_form.getValue(n)])));
    console.log(`read back ${JSON.stringify(back)}`);
    if (back.location !== location) throw new Error('location was not accepted');
    if (back.model !== model) throw new Error('model was not accepted: the Model qualifier offers only models with a loaner asset at the location (script 20 flags them)');
    if (!back.start_date || !back.return_date || !back.justification) throw new Error('a date or the justification was not accepted');
    if (DRY_RUN) console.log('DRY_RUN: stopped before Submit');
    else {
      await frame.locator('#submit_button').first().click();
      // The producer redirects to catalog home and shows "Your Loaner Request <number> for <model> ..." or, when no loaner
      // asset is free, the waitlist message (which carries no number).
      await page.waitForTimeout(9000);
      const messages = (await Promise.all(page.frames().map((f) => f.evaluate(() =>
        [...document.querySelectorAll('.outputmsg_text, .notification, .alert, [role=alert]')].map((m) => m.innerText.trim()).join(' | ')).catch(() => ''))))
        .filter(Boolean).join(' | ');
      console.log(`message: ${messages || '(none read)'}`);
      await page.screenshot({ path: path.join(CAPTURES, 'loaner-submit.png') });
      const number = /\b(LAO\d+)\b/.exec(messages)?.[1];
      if (!number) {
        if (/waitlist/i.test(messages)) throw new Error('Submitted, and the platform waitlisted the order (no loaner asset free); its number was not in the message. Read the newest sn_hamp_loaner_asset_order opened by this user.');
        throw new Error('Submitted, but the confirmation message with the order number was not read; read the newest sn_hamp_loaner_asset_order opened by this user before submitting again.');
      }
      const order = await openOrder(page, number);
      console.log(`order ${number}: stage ${order.stage}, state ${order.state}`);
      if (/waitlist/i.test(messages)) console.log(`waitlisted: ${number}`);
      console.log(`ordered: ${number} ${order.sysId}`);
    }
    }
  } else {
    const [number, stockroom, returnedOn, functional = 'functional'] = args;
    const order = await openOrder(page, number);
    console.log(`order ${number}: stage ${order.stage}, state ${order.state}`);
    if (cmd === 'reclaim' && order.stage !== 'deployed') throw new Error(`order is at ${order.stage}; Reclaim is offered only while it is deployed`);
    const f = order.frame;
    await openReclaim(page, f);
    const cancel = async () => { await f.getByRole('button', { name: 'Cancel', exact: true }).first().click(); await page.waitForTimeout(1500); };
    if (cmd === 'reclaim-inspect') {
      console.log(JSON.stringify(await readReclaim(f), null, 1));
      await page.screenshot({ path: path.join(CAPTURES, 'loaner-reclaim-dialog.png') });
      await cancel();
      console.log('closed the dialog with Cancel');
    } else {
      await f.locator('select#assetreturned').selectOption('Y');
      await f.locator('select#isassetfunctional').selectOption(functional === 'functional' ? 'Y' : 'N');
      // Stockroom: typed slowly into the reference field and the matching suggestion clicked, as a person does (setting the
      // hidden value alone skips the field's own lookup).
      const display = f.locator('[id="sys_display.stockroom"]');
      await display.click();
      await display.fill('');
      await display.pressSequentially(stockroom, { delay: 150 });
      await page.waitForTimeout(2500);
      const suggestion = f.locator('.ac_results [role=option], .ac_results td, [id^="AC.stockroom"] [role=option], [id^="AC.stockroom"] td')
        .filter({ hasText: stockroom }).first();
      if (!(await suggestion.count())) { await cancel(); throw new Error(`no stockroom suggestion matches "${stockroom}"`); }
      await suggestion.click();
      await page.waitForTimeout(1500);
      const userDate = await f.evaluate((d) => { const [y, m, dd] = d.split('-').map(Number); return formatDate(new Date(y, m - 1, dd), g_user_date_format); }, returnedOn);
      await f.locator('#returned_on').fill(userDate);
      await page.waitForTimeout(800);
      const back = await readReclaim(f);
      console.log(`read back ${JSON.stringify(back)}`);
      if (!back.assetreturned.startsWith('Y ') || !back.stockroom || back.stockroom === '(missing)' || back.returned_on !== userDate) { await cancel(); throw new Error('the Reclaim dialog did not take every value'); }
      if (back.stockroom !== back.actual_stockroom) console.log('note: the stockroom differs from the asset\'s last stockroom (the dialog shows a warning, not an error)');
      await page.screenshot({ path: path.join(CAPTURES, 'loaner-reclaim-filled.png') });
      if (DRY_RUN) { await cancel(); console.log('DRY_RUN: filled the Reclaim dialog and cancelled before OK'); }
      else {
        await f.locator('#ok_button').first().click();
        await page.waitForTimeout(8000);
        // The UI page posts and redirects back to the order; a rejected date shows an error message there and nothing changes.
        const messages = (await Promise.all(page.frames().map((fr) => fr.evaluate(() =>
          [...document.querySelectorAll('.outputmsg_error, .outputmsg_text, .alert-danger, .notification-error')].map((m) => m.innerText.trim()).filter(Boolean).join(' | ')).catch(() => ''))))
          .filter(Boolean).join(' | ');
        if (messages) console.log(`message: ${messages}`);
        await page.screenshot({ path: path.join(CAPTURES, 'loaner-reclaim-after.png') });
        const after = await openOrder(page, number);
        console.log(`order ${number} after OK: stage ${after.stage}`);
        // Reclaim completes the order at once (the platform makes and closes the reclaim task); anything else is a refusal.
        if (after.stage !== 'completed') throw new Error(`Reclaim was not accepted: order ${number} is still ${after.stage}${messages ? ` (${messages})` : ''}. A returned date of today or later in the signed-in user's time zone is refused.`);
        console.log(`reclaimed: ${number}`);
      }
    }
  }
} finally { await page.close(); await browser.close(); }
