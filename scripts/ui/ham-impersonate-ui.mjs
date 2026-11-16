// ham-impersonate-ui: starts or ends impersonation through the admin menu of the signed-in browser (Unified Navigation user menu,
// "Impersonate user" / "End impersonation"). Attaches to the browser started by `transfer-order-ui.mjs serve`; no credentials.
//   node scripts/ui/ham-impersonate-ui.mjs start "Dwain Cuttitta"     impersonate that user (typed into the picker)
//   node scripts/ui/ham-impersonate-ui.mjs end                        end impersonation and return to the admin session
// Authorised by the user on 2026-10-27 (any user, for builds that need to act as a persona). Report which user was used.
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR.

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const CAPTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../captures');
const [cmd, who] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages()[0];
try {
  await page.goto(`${BASE}/now/nav/ui/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  await page.mouse.click(1974 * 1.28, 20 * 1.28); // avatar at the top right of the 2000px-wide layout
  await page.waitForTimeout(1500);
  if (cmd === 'start') {
    await page.getByText('Impersonate user', { exact: true }).first().click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(CAPTURES, 'ham-imp-dialog.png') });
    const box = page.getByRole('combobox', { name: 'Select a user' });
    await page.waitForTimeout(9000); // the picker shows "Loading Users..." first
    await box.click();
    await box.pressSequentially(who, { delay: 100 });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(CAPTURES, 'ham-imp-dialog2.png') });
    await page.getByText(who, { exact: true }).last().click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Impersonate user' }).last().click();
    await page.waitForTimeout(10000);
    console.log(`impersonating ${who}`);
  } else if (cmd === 'end') {
    await page.getByText('End impersonation', { exact: true }).first().click();
    await page.waitForTimeout(8000);
    console.log('ended impersonation');
  } else throw new Error('Usage: start <name> | end');
  await page.screenshot({ path: path.join(CAPTURES, 'cur.png') });
} finally { await browser.close(); }
