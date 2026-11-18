// ham-flow-ui: generic Playwright driver for walking HAM flows through the real classic forms. It attaches to the signed-in
// browser started by `transfer-order-ui.mjs serve` (sign-in and MFA stay with the person; no credentials are used here).
//   node scripts/ui/ham-flow-ui.mjs inspect <table> <number>                      list the form's buttons and field values
//   node scripts/ui/ham-flow-ui.mjs act <table> <number> <button text|#id> [field=value ...]
//                                                       set the fields through g_form, then click the button as a user does
//   node scripts/ui/ham-flow-ui.mjs shot <table> <number> <name>                 screenshot the form into captures/
// Nothing here writes a stage or any computed field: fields set are only the ones the form asks the user to fill.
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
  while (Date.now() < deadline) {
    const frame = page.frames().find((f) => f.url().startsWith(`${BASE}/${table}.do`));
    if (frame && (await frame.evaluate(() => typeof g_form !== 'undefined' && document.readyState === 'complete').catch(() => false))) {
      await page.waitForTimeout(1500); // let onLoad client scripts settle
      return frame;
    }
    await page.waitForTimeout(1000);
  }
  throw new Error(`form frame for ${table} ${number} not found within 45 s`);
}

const [cmd, table, number, ...rest] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages().find((p) => p.url().startsWith(BASE)) ?? browser.contexts()[0].pages()[0];
try {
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
    await loc.click();
    await page.waitForTimeout(6000);
    await page.screenshot({ path: path.join(CAPTURES, 'last-act.png') });
    console.log(`clicked ${button} on ${number}`);
  } else if (cmd === 'rowaction') {
    // Tick every row of the first related list on the form, then pick the list's "Actions on selected rows..." entry.
    // With ROW_MATCH=<text> only the first row containing that text is ticked (for example one asset tag); otherwise all rows.
    const [label] = rest;
    if (process.env.ROW_MATCH) await frame.locator('tr.list_row', { hasText: process.env.ROW_MATCH }).first().locator('input[type=checkbox]').first().check({ force: true });
    else await frame.locator('input.list_allcheckbox').first().check({ force: true });
    await frame.locator('select[id$="_labelAction"]').first().selectOption({ label });
    await page.waitForTimeout(8000);
    console.log(`ran list action "${label}" on ${process.env.ROW_MATCH ? `the row matching ${process.env.ROW_MATCH}` : 'all rows'} of ${number}`);
  } else if (cmd === 'attach') {
    // Same as the paper-clip on the form header: the file chooser is fed the local file.
    await frame.locator('#header_add_attachment').first().click();
    await page.waitForTimeout(1500);
    await frame.locator('input[type=file]').first().setInputFiles(rest[0]);
    await page.waitForTimeout(6000);
    console.log(`attached ${path.basename(rest[0])} to ${number}`);
  } else if (cmd === 'shot') {
    await page.screenshot({ path: path.join(CAPTURES, `${rest[0]}.png`) });
    console.log(`captured ${rest[0]}.png`);
  } else throw new Error('Usage: inspect | act | shot');
} finally { await browser.close(); }
