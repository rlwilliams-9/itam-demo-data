// ham-impersonate-ui: starts or ends impersonation through the admin menu of the signed-in browser (Unified Navigation user menu,
// "Impersonate user" / "End impersonation"). Attaches to the browser started by `transfer-order-ui.mjs serve`; no credentials.
//   node scripts/ui/ham-impersonate-ui.mjs start "Dwain Cuttitta"     impersonate that user (typed into the picker)
//   node scripts/ui/ham-impersonate-ui.mjs end                        end impersonation and return to the admin session
//                                                                     (works for portal-only users too; see the comment in the code)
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
const ADMIN_ID = process.env.PW_ADMIN_USER_ID ?? '6816f79cc0a8016401c5a33be04be441'; // the signed-in admin to return to (OOB admin sys_id)
const whoAmI = () => page.evaluate(async () => {
  const r = await fetch('/api/now/ui/user/current_user', { headers: { Accept: 'application/json', 'X-UserToken': window.g_ck || '' } });
  return (await r.json()).result.user_name;
}).catch(() => '');
try {
  if (cmd === 'end') {
    // A user with no roles (an employee) is sent to the Service Portal, whose user menu has no "End impersonation" (Profile, Logout
    // only), and the workspace avatar never renders. Return the way the impersonation dialog does: impersonate the original admin
    // through the UI's own endpoint (POST /api/now/ui/impersonate/<sys_id>), from a portal page so the session token is present.
    // Verified 2026-12-02 on rlwap4 (Angelo Ferentz -> admin, HTTP 201).
    await page.goto(`${BASE}/sp`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    await page.waitForTimeout(5000);
    const res = await page.evaluate(async (id) => {
      const r = await fetch(`/api/now/ui/impersonate/${id}`, { method: 'POST', body: '{}',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-UserToken': window.g_ck || '' } });
      return r.status;
    }, ADMIN_ID);
    await page.goto(`${BASE}/now/nav/ui/home`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    await page.waitForTimeout(5000);
    console.log(`ended impersonation (HTTP ${res}); now ${await whoAmI()}`);
  } else {
  await page.goto(`${BASE}/now/nav/ui/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  // The user menu is the avatar button, accessible name "<user name>: Available". Found by role (2026-12-02): the earlier fixed
  // coordinate (1974 x 1.28) only worked for one window width and missed in a 2056px viewport.
  await page.getByRole('button', { name: /: (Available|Away|Busy|Offline|Appear offline)$|avatar|user menu/i }).first().click({ timeout: 90000 }); // the shell can take a minute to render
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
  } else throw new Error('Usage: start <name> | end');
  }
  await page.screenshot({ path: path.join(CAPTURES, 'cur.png') });
} finally { await browser.close(); }
