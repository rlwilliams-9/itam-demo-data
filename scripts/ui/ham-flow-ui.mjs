// ham-flow-ui: generic Playwright driver for walking HAM flows through the real classic forms. It attaches to the signed-in
// browser started by `transfer-order-ui.mjs serve` (sign-in and MFA stay with the person; no credentials are used here).
//   node scripts/ui/ham-flow-ui.mjs inspect <table> <number>                      list the form's buttons and field values
//   node scripts/ui/ham-flow-ui.mjs act <table> <number> <button text|#id> [field=value ...]
//                                                       set the fields through g_form, then click the button as a user does;
//                                                       fails when the form then shows an error message (ACT_ALLOW_ERRORS=1 skips)
//   node scripts/ui/ham-flow-ui.mjs shot <table> <number> <name>                 screenshot the form into captures/
// Nothing here writes a stage or any computed field: fields set are only the ones the form asks the user to fill.
// Retry: a form can reload itself while it is opened or filled (an onChange script, a late redirect), and Playwright then
// throws "Frame was detached" or "Execution context was destroyed" (rlwap2 2026-11-20, RMA ship task). Up to that point
// nothing is saved, so the driver opens the form again and refills it, up to FLOW_UI_ATTEMPTS times (default 3). It never
// retries once the committing action has started (the button click, the list action, the file upload): that action may have
// been saved, so a reload there fails with a clear message and the engine's done_if decides on resume whether it took.
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright).

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const CAPTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../captures');
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

async function openForm(page, table, number) {
  // <number> is a record number, or `sys_id:<id>` / `q:<encoded query>` for tables without one (approvals).
  const key = number.startsWith('sys_id:') ? `sys_id=${number.slice(7)}` : number.startsWith('q:') ? number.slice(2) : `number=${number}`;
  const target = `${table}.do?sysparm_query=${key}`;
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(target)}`, { waitUntil: 'domcontentloaded' });
  // Poll for the inner form frame and its g_form instead of a fixed wait: the first load of the classic shell in a fresh
  // browser took longer than 6 s on rlwap2 (2026-11-18) and the frame was not there yet.
  const deadline = Date.now() + 45000;
  await page.waitForTimeout(3000);
  // The frame must show the record asked for, not the previous form of the same table that is still loaded while the new
  // one comes in (two disposal tasks in a row once filled and updated the wrong, closed task: rlwap2 2026-11-19).
  const want = number.startsWith('sys_id:') ? { sys_id: number.slice(7) } : number.startsWith('q:') ? null : { number };
  while (Date.now() < deadline) {
    const frame = page.frames().find((f) => f.url().startsWith(`${BASE}/${table}.do`));
    const ok = frame && (await frame.evaluate((w) => {
      if (typeof g_form === 'undefined' || document.readyState !== 'complete') return false;
      if (!w) return true;
      return w.sys_id ? g_form.getUniqueValue() === w.sys_id : g_form.getValue('number') === w.number;
    }, want).catch(() => false));
    if (ok) {
      await page.waitForTimeout(1500); // let onLoad client scripts settle
      return frame;
    }
    await page.waitForTimeout(1000);
  }
  throw new Error(`form frame for ${table} ${number} not found within 45 s`);
}

/** Errors Playwright throws when the page or frame navigated away under it. */
export const isDetached = (e) => /Frame was detached|frame got detached|Execution context was destroyed|Cannot find context with specified id|Target page, context or browser has been closed/i.test(String(e?.message ?? e));

/** Runs attempt(commit) up to `attempts` times. The attempt calls commit() right before its committing action; a detached
 *  frame before that is retried, after it is not (the action may have been saved). */
export async function withDetachRetry(attempt, { attempts = 3, wait = async () => {}, log = () => {} } = {}) {
  for (let n = 1; ; n++) {
    let committed = false;
    try {
      return await attempt(() => { committed = true; });
    } catch (e) {
      if (!isDetached(e)) throw e;
      if (committed) throw new Error(`the page reloaded during the action itself, so whether it was saved is unknown (${String(e.message ?? e).split('\n')[0]}). The run re-checks the step's done_if before trying it again.`);
      if (n >= attempts) throw new Error(`the form kept reloading while it was opened or filled (${attempts} attempts): ${String(e.message ?? e).split('\n')[0]}`);
      log(`the form reloaded before the action (${String(e.message ?? e).split('\n')[0]}); opening it again (attempt ${n + 1} of ${attempts})`);
      await wait();
    }
  }
}

const [cmd, table, number, ...rest] = process.argv.slice(2);
if (!process.argv[1] || fileURLToPath(import.meta.url) !== path.resolve(process.argv[1])) {
  // Imported (tests): only the helpers above are wanted.
} else {
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages().find((p) => p.url().startsWith(BASE)) ?? browser.contexts()[0].pages()[0];
try {
  await withDetachRetry(async (commit) => {
  const frame = await openForm(page, table, number);
  if (cmd === 'inspect') {
    const info = await frame.evaluate(() => {
      const buttons = [...document.querySelectorAll('button.action_context, input.action_context, button[id], .form_action_button')]
        .filter((b) => b.offsetParent).map((b) => `${b.id || '(no id)'} | ${(b.innerText || b.value || '').trim()}`);
      const fields = {};
      for (const el of g_form.getEditableFields?.() ?? []) fields[el] = g_form.getValue(el.replace(`${g_form.getTableName()}.`, ''));
      const shown = {};
      for (const k of ['number', 'stage', 'state', 'task_name', 'substate']) { try { shown[k] = g_form.getDisplayValue?.(k) || g_form.getValue(k); } catch (e) {} }
      return { buttons: [...new Set(buttons)], editable: Object.keys(fields), shown };
    });
    console.log(JSON.stringify(info, null, 1));
  } else if (cmd === 'act') {
    const [button, ...sets] = rest;
    if (sets.length) {
      // One field at a time, in the order given, so the form's onChange scripts settle (some clear dependent fields).
      for (const s of sets) {
        const [k, v] = [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1)];
        await frame.evaluate(([k, v]) => g_form.setValue(k, v), [k, v]);
        await page.waitForTimeout(1500);
      }
    }
    const loc = button.startsWith('#') ? frame.locator(button).first() : frame.getByRole('button', { name: button }).or(frame.getByRole('link', { name: button, exact: true })).first();
    await loc.waitFor({ state: 'visible', timeout: 30000 });
    commit();
    await loc.click();
    await page.waitForTimeout(6000);
    await page.screenshot({ path: path.join(CAPTURES, 'last-act.png') });
    // A click the platform refuses still "succeeds" for the browser: a business rule puts the record back and shows an error
    // on the form (for example Close task on a disposal Documentation task with no attachment). Read the error messages on
    // every frame and fail, so a refused action is never counted as done. ACT_ALLOW_ERRORS=1 skips this for a step that
    // expects an error.
    const errors = (await Promise.all(page.frames().map((f) => f.evaluate(() =>
      [...document.querySelectorAll('.outputmsg_error, .notification-error')]
        .filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => [])))).flat();
    if (errors.length && process.env.ACT_ALLOW_ERRORS !== '1') throw new Error(`the platform refused ${button} on ${number}: ${[...new Set(errors)].join(' | ')}`);
    console.log(`clicked ${button} on ${number}`);
  } else if (cmd === 'rowaction') {
    // Tick every row of the first related list on the form, then pick the list's "Actions on selected rows..." entry.
    // With ROW_MATCH=<text> only the first row containing that text is ticked (for example one asset tag); otherwise all rows.
    const [label] = rest;
    // The list's checkbox inputs sit hidden under styled labels: checking the input can leave it unticked ("Clicking the
    // checkbox did not change its state", rlwap2 2026-11-19), while clicking its label ticks it, as a user's click does.
    // Click the label, read the boxes back, and fall back to checking the input.
    const row = process.env.ROW_MATCH ? frame.locator('tr.list_row', { hasText: process.env.ROW_MATCH }).first() : null;
    const box = row ? row.locator('input[type=checkbox]').first() : frame.locator('input.list_allcheckbox').first();
    await box.waitFor({ state: 'attached', timeout: 20000 });
    const id = await box.getAttribute('id');
    const lab = id ? frame.locator(`label[for="${id}"]`).first() : null;
    if (lab && (await lab.count())) await lab.click();
    await page.waitForTimeout(800);
    if (!(await box.isChecked())) await box.check({ force: true }).catch(() => {});
    const ticked = await frame.evaluate(() => [...document.querySelectorAll('tr.list_row input[type=checkbox]')].filter((c) => c.checked).length);
    if (!ticked) throw new Error(`no row of the list on ${number} could be ticked`);
    commit();
    await frame.locator('select[id$="_labelAction"]').first().selectOption({ label });
    await page.waitForTimeout(8000);
    console.log(`ran list action "${label}" on ${process.env.ROW_MATCH ? `the row matching ${process.env.ROW_MATCH}` : 'all rows'} of ${number}`);
  } else if (cmd === 'attach') {
    // Same as the paper-clip on the form header: the file chooser is fed the local file.
    await frame.locator('#header_add_attachment').first().click();
    await page.waitForTimeout(1500);
    commit();
    await frame.locator('input[type=file]').first().setInputFiles(rest[0]);
    await page.waitForTimeout(6000);
    console.log(`attached ${path.basename(rest[0])} to ${number}`);
  } else if (cmd === 'shot') {
    await page.screenshot({ path: path.join(CAPTURES, `${rest[0]}.png`) });
    console.log(`captured ${rest[0]}.png`);
  } else throw new Error('Usage: inspect | act | shot');
  }, { attempts: Number(process.env.FLOW_UI_ATTEMPTS ?? 3), wait: () => page.waitForTimeout(3000), log: (m) => console.log(m) });
} finally { await browser.close(); }
}
