// transfer-order-ui: drives the platform UI with Playwright to move seeded transfer orders through the real flow, and to capture the
// stockroom workspace. Nothing here writes a stage or a shipment: it clicks the same buttons a user does (Close Task on the line
// tasks) and the platform's flows do the rest (stage changes, shipment creation, asset moves).
//
// Needs a browser that is already signed in, started with a debug port, so that sign-in and MFA stay with the person:
//   node scripts/ui/transfer-order-ui.mjs serve            opens Chromium on the instance, leaves it open (sign in there)
// Then, from another shell (the instance URL comes from SN_INSTANCE_URL, no credentials are used or stored):
//   node scripts/ui/transfer-order-ui.mjs close TOLTASK0001031 TOLTASK0001032 ...   click Close Task on each task, in order
//                                                (a task may also be given as sys_id:<id>, which recipes use)
//   node scripts/ui/transfer-order-ui.mjs ship  TOLTASK0001068 ITD-TRK-OUT-DELLPRO14 fill tracking number + today's ship date on a
//                                                Ship task, then Close Task (the platform creates or extends the shipment)
//   node scripts/ui/transfer-order-ui.mjs capture <stockroom sys_id> <name>           screenshot the Task timeline and Inventory
//                                                insights tabs of the stockroom in the Hardware Asset Workspace -> captures/
// Order of work per line, verified 2026-10-27: Ready for fulfillment, Prepare for shipment, Ship (tracking number, ship date),
// Receive. Closing a task moves the line to that task's stage; closing Ship creates the shipment; closing Receive moves the asset
// into the receiving stockroom and delivers the shipment. Task numbers: query alm_transfer_order_line_task for the order.
//
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (a node_modules folder holding
// playwright, e.g. one found under ~/.npm/_npx), PW_PROFILE (profile folder for `serve`, default ./.pw-profile, gitignore it).

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const CAPTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../captures');
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const TASK_FORM = 'alm_transfer_order_line_task.do';

async function attach() {
  const browser = await chromium.connectOverCDP(CDP);
  return { browser, page: browser.contexts()[0].pages()[0] };
}

// A task is given by number or as sys_id:<id>. Record numbers can repeat on an instance (old base data, a number counter
// behind it: HAM_stage_ladders.md, "task numbers repeat"); a sys_id cannot, so recipes pass sys_id.
const recordQuery = (ref) => (ref.startsWith('sys_id:') ? `sys_id=${ref.slice(7)}` : `number=${ref}`);

// Opens the task form inside the Unified Navigation shell and returns the inner form frame once it shows that exact task (not
// the previous task form still loaded while the new one comes in).
async function openForm(page, ref) {
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(`${TASK_FORM}?sysparm_query=${recordQuery(ref)}`)}`, { waitUntil: 'domcontentloaded' });
  const want = ref.startsWith('sys_id:') ? { sys_id: ref.slice(7) } : { number: ref };
  const deadline = Date.now() + 45000;
  await page.waitForTimeout(3000);
  while (Date.now() < deadline) {
    const f = page.frames().find((x) => x.url().startsWith(`${BASE}/${TASK_FORM}`));
    const ok = f && (await f.evaluate((w) => typeof g_form !== 'undefined' && document.readyState === 'complete'
      && (w.sys_id ? g_form.getUniqueValue() === w.sys_id : g_form.getValue('number') === w.number), want).catch(() => false));
    if (ok) { await page.waitForTimeout(1500); return f; }
    await page.waitForTimeout(1000);
  }
  throw new Error(`transfer order line task ${ref} did not open within 45 s`);
}

async function closeTask(page, number, { tracking } = {}) {
  const frame = await openForm(page, number);
  if (tracking) {
    // g_form is the form's own API, the same one typing into the field uses.
    await frame.evaluate(([t, d]) => { g_form.setValue('tracking_number', t); g_form.setValue('ship_date', d); }, [tracking, new Date().toISOString().slice(0, 10)]);
    await page.waitForTimeout(1500);
  }
  await frame.locator('#close_TOL_task').first().click();
  await page.waitForTimeout(5000);
  console.log(`closed ${number}${tracking ? ` (tracking ${tracking})` : ''}`);
}

const [cmd, ...args] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
if (cmd === 'serve') {
  const ctx = await chromium.launchPersistentContext(process.env.PW_PROFILE ?? './.pw-profile', { headless: false, viewport: null, args: ['--remote-debugging-port=9222'] });
  await (ctx.pages()[0] ?? await ctx.newPage()).goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  console.log('Browser open. Sign in (and complete MFA) in the window, then leave it open.');
  await new Promise((resolve) => ctx.on('close', resolve));
} else {
  const { browser, page } = await attach();
  try {
    if (cmd === 'close') for (const n of args) await closeTask(page, n);
    else if (cmd === 'ship') await closeTask(page, args[0], { tracking: args[1] });
    else if (cmd === 'capture') {
      const [id, name] = args;
      await page.goto(`${BASE}/now/hardwareassetworkspace/record/alm_stockroom/${id}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(14000);
      for (const [tab, suffix] of [['Task timeline', 'timeline'], ['Inventory insights', 'insights']]) {
        await page.getByRole('tab', { name: tab }).first().click().catch(() => page.getByText(tab, { exact: true }).first().click());
        await page.waitForTimeout(9000);
        await page.screenshot({ path: path.join(CAPTURES, `${name}-${suffix}.png`) });
        console.log(`captured ${name}-${suffix}.png`);
      }
    } else throw new Error('Usage: serve | close <task...> | ship <task> <tracking> | capture <stockroom sys_id> <name>');
  } finally { await browser.close(); }
}
