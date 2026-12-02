// ham-sourcing-ui: sources a catalog request on the Sourcing page in Hardware Asset Workspace, the way a Procurement user does.
//   node scripts/ui/ham-sourcing-ui.mjs <Source Request Items task number, or sys_id:<id>> consume|transfer|purchase
// Steps (walked on rlwap2, Australia patch 5b, 2026-11-19; HAM_stage_ladders.md, "Standard Hardware Asset Request"):
//   1. open the catalog task, click Source Request (#source_req);
//   2. a dialog says "You are being redirected to another section of the platform to source this request": click OK;
//   3. the page /now/hardwareassetworkspace/source_request/<id> opens. Click the card button: Consume (Local stock),
//      Transfer (Transferable stock) or purchase (Vendor purchase, lower-case label). The page fills one row by itself
//      (Consume: source stockroom, quantity, reserved for; Transfer: source, quantity, destination; purchase: vendor and price
//      from the model's vendor catalog item, quantity, destination). "Consolidate PO line with open POs" is left as it is
//      (unticked by default);
//   4. Submit, then read the request item and fail unless it is sourced.
// Classic Source Request page: on some instances (rlwap4 and a Brazil patch 2 instance seen) Source Request opens the classic
// `$source_request.do` page instead of the workspace page. The driver then hands over to ham-procurement-ui.mjs (transfer, or
// source for purchase), which drives that page; Consume has no driver there and stops with a message. With DRY_RUN on it stops
// after reporting which page opened.
// DRY_RUN defaults to on: steps 1 to 3 run and the filled row is printed, then it stops before Submit. Set DRY_RUN=0 to Submit.
// Nothing here writes a stage or a computed field: the platform makes the transfer order line, purchase order or reservation,
// closes the task and sets the item sourced. Only the target instance may be used (ITAM_TARGET_HOST must match SN_INSTANCE_URL).
// Environment: SN_INSTANCE_URL, ITAM_TARGET_HOST, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR.

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const DRY_RUN = process.env.DRY_RUN !== '0';
const TARGET = process.env.ITAM_TARGET_HOST ?? '';
const CAPTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../captures');
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const CARDS = { consume: 'Consume', transfer: 'Transfer', purchase: 'purchase' };

const [task, how] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
if (!TARGET || new URL(BASE).host !== TARGET) throw new Error(`Refusing to run against ${BASE}; ITAM_TARGET_HOST is ${TARGET || 'not set'}`);
if (!task || !CARDS[how]) throw new Error('Usage: ham-sourcing-ui.mjs <SCTASK number> consume|transfer|purchase');

async function rest(page, table, query, fields) {
  return page.evaluate(async ([t, q, f]) => {
    const ck = window.g_ck || [...document.querySelectorAll('iframe')].map((i) => { try { return i.contentWindow.g_ck; } catch { return null; } }).find(Boolean);
    const r = await fetch(`/api/now/table/${t}?sysparm_query=${encodeURIComponent(q)}&sysparm_fields=${f}&sysparm_limit=5`, { headers: { Accept: 'application/json', 'X-UserToken': ck } });
    return (await r.json()).result ?? [];
  }, [table, query, fields]);
}

const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages().find((p) => p.url().startsWith(BASE)) ?? browser.contexts()[0].pages()[0];
try {
  // The task is given by number or as sys_id:<id> (record numbers can repeat on an instance; recipes pass sys_id).
  const want = task.startsWith('sys_id:') ? { sys_id: task.slice(7) } : { number: task };
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(`sc_task.do?sysparm_query=${want.sys_id ? `sys_id=${want.sys_id}` : `number=${task}`}`)}`, { waitUntil: 'domcontentloaded' });
  // Frames are found by URL: the workspace shell also carries a CCaaS simulator iframe on some instances.
  let form;
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(1000);
    form = page.frames().find((f) => f.url().startsWith(`${BASE}/sc_task.do`));
    if (form && (await form.evaluate((w) => typeof g_form !== 'undefined' && document.readyState === 'complete'
      && (w.sys_id ? g_form.getUniqueValue() === w.sys_id : g_form.getValue('number') === w.number), want).catch(() => false))) break;
    form = undefined;
  }
  if (!form) throw new Error(`task ${task} did not open`);
  await page.waitForTimeout(2000);
  const [ritmId] = await form.evaluate(() => [g_form.getValue('request_item')]);
  const requestId = await form.evaluate(() => g_form.getValue('request'));
  await form.locator('#source_req').first().click();
  await page.waitForTimeout(2500);
  const ok = form.getByRole('button', { name: 'OK', exact: true });
  if (await ok.count()) await ok.first().click();
  for (let i = 0; i < 40 && !page.url().includes('/source_request/'); i += 1) await page.waitForTimeout(1000);
  if (!page.url().includes('/source_request/')) {
    const classic = page.url().includes('source_request.do') || page.url().includes('%24source_request.do') || page.frames().some((f) => f.url().includes('source_request.do?'));
    if (!classic) throw new Error('the Sourcing page did not open');
    console.log('the classic Source Request page opened (not the workspace Sourcing page)');
    if (how === 'consume') throw new Error('Consume on the classic Source Request page has no driver; use the workspace Sourcing page (an instance that opens it) or source by transfer or purchase');
    if (DRY_RUN) { console.log('DRY_RUN: stopped before handing over to ham-procurement-ui.mjs'); await browser.close(); process.exit(0); }
    // The procurement driver opens the task itself and does Transfer or Purchase, then Submit.
    const { execFileSync } = await import('node:child_process');
    const procurement = fileURLToPath(new URL('./ham-procurement-ui.mjs', import.meta.url));
    await browser.close();
    execFileSync(process.execPath, [procurement, how === 'purchase' ? 'source' : 'transfer', task], { stdio: 'inherit', env: process.env });
    process.exit(0);
  }
  const card = page.getByRole('button', { name: CARDS[how], exact: true }).first();
  await card.waitFor({ timeout: 30000 });
  await page.waitForTimeout(3000);
  await card.scrollIntoViewIfNeeded();
  if (await card.isDisabled()) {
    // The page disables Consume with no available unit in the requester's stockroom and Transfer with none in an inbound
    // channel stockroom (seen on rlwap2 2026-11-19). Add stock first (scripts/127-stock-top-up.server.js) and run again.
    await page.screenshot({ path: path.join(CAPTURES, `sourcing-${task}-${how}-disabled.png`) });
    throw new Error(`no stock for ${how}: the ${CARDS[how]} button on the Sourcing page is disabled (Local stock or Transferable stock is 0). Top up the stockroom (script 127) and run again`);
  }
  await card.click();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: path.join(CAPTURES, `sourcing-${task}-${how}.png`) });
  const fields = await page.evaluate(() => {
    // The row is inside the workspace's shadow roots: walk them and read every input's label and value.
    const out = [];
    const walk = (root) => { for (const el of root.querySelectorAll('*')) { if (el.shadowRoot) walk(el.shadowRoot); if (el.tagName === 'INPUT' && el.value) out.push(`${el.getAttribute('aria-label') || el.name || el.id || 'input'}=${el.value}`); } };
    walk(document);
    return out;
  });
  console.log(`row (${how}): ${fields.join(' | ') || '(could not read the inputs; see the capture)'}`);
  if (DRY_RUN) { console.log('DRY_RUN: stopped before Submit'); }
  else {
    await page.getByRole('button', { name: 'Submit', exact: true }).first().click();
    let sourced = false;
    for (let i = 0; i < 30 && !sourced; i += 1) {
      await page.waitForTimeout(2000);
      const q = ritmId ? `sys_id=${ritmId}^sourced=true` : `request=${requestId}^sourced=true`;
      sourced = (await rest(page, 'sc_req_item', q, 'sys_id')).length > 0;
    }
    if (!sourced) throw new Error(`Submitted ${how} for ${task}, but the requested item is not sourced after 60 s; read the page and the task`);
    console.log(`sourced: ${task} by ${how}`);
  }
  // Close the workspace's "Source request" tab this run opened, so repeated runs do not pile tabs up.
  const tabClose = page.getByRole('button', { name: 'Close Tab Source request' }).last();
  if (await tabClose.count().catch(() => 0)) await tabClose.click().catch(() => {});
} finally { await browser.close(); }
