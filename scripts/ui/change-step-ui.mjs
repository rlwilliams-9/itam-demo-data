// change-step-ui: one user step on a change request form in the classic UI: optionally fill fields the way a person would
// (g_form.setValue, values are display-ready: choice values, or sys_ids for reference fields), then press one form button
// (Request Approval, Update, Schedule, Implement, Review, Close, ...) or choose a State and Update. The platform computes the rest.
// Used to walk CHG0030001, the change the End of Life Upgrade branch creates (reference/flows/SAM_stage_ladders.md).
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL. Sign-in stays with the user.
// Usage: node scripts/ui/change-step-ui.mjs <CHG number> [--set '{"risk":"3","justification":"..."}'] [--state <value>] [--click "Request Approval"]
//        node scripts/ui/change-step-ui.mjs <CHG number>      (no options: print state and available buttons only)

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const set = opt('--set'), state = opt('--state'), click = opt('--click');
const [number] = args;
if (!number) throw new Error('usage: change-step-ui.mjs <CHG number> [--set json] [--state v] [--click label]');
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent(`change_request.do?sysparm_query=number=${number}`)}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(12000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/change_request.do`));
if (!f) throw new Error('change form frame not found (signed in?)');
const show = () => f.evaluate(() => ({
  state: g_form.getDisplayValue('state'),
  buttons: [...new Set([...document.querySelectorAll('.form_action_button')].map((b) => b.innerText.trim()).filter(Boolean))],
}));
console.log('before:', JSON.stringify(await show()));
if (set) for (const [k, v] of Object.entries(JSON.parse(set))) await f.evaluate(([a, b]) => g_form.setValue(a, b), [k, v]);
if (state) await f.evaluate((v) => g_form.setValue('state', v), state);
if (click || state) {
  await page.waitForTimeout(1500);
  const label = click ?? 'Update';
  await f.locator('.form_action_button', { hasText: new RegExp(`^${label}$`) }).first().click();
  await page.waitForTimeout(8000);
  const g = page.frames().find((fr) => fr.url().startsWith(`${base}/change_request.do`));
  if (g) console.log('after:', JSON.stringify(await g.evaluate(() => ({ state: g_form.getDisplayValue('state'), messages: [...document.querySelectorAll('.outputmsg_text')].map((m) => m.innerText.trim()) }))));
  else console.log('after: left the form, now at', page.url().slice(0, 120));
}
await browser.close();
