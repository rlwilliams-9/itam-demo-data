// sam-create-entitlement-ui: creates a software entitlement (alm_license) the way a SAM admin does in the Software Asset Workspace:
// Software asset overview > Create entitlement > "Fill out the details in a standard form" > Next > fill > Save (state Build) > Publish (state In use).
// Why UI: this is the real flow. The form starts the record in Build, computes Total cost (rights x unit cost), picks the metric group from the
// model's publisher, and Publish sets In use and the install date. A REST insert at status In use
// skips the Build/Publish step and the form's cost calculation (the Expense Line is created either way). Verified 2026-10-28 on rlwap4: Perpetual and Subscription (with dates). Maintenance shows the same Start/End date fields; Microsoft-only types
// (SA, step-up, add-on, from SA) were seen in the list but not submitted.
//
// Environment: PW_CDP (default http://localhost:9223), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright), SN_INSTANCE_URL.
// Sign-in stays with the user: attach to a headed browser the user has signed in (reference/instance-notes/rlwap4_browser_validation.md).
// Usage: node scripts/ui/sam-create-entitlement-ui.mjs "<software model display name>" "<license metric name>" <purchased rights> <unit cost> [--type "<License type label>"] [--start YYYY-MM-DD] [--end YYYY-MM-DD] [--pack <rights per pack>]
// The model picker searches the model's DISPLAY name (e.g. "RedHat Inc JBoss Enterprise Application Platform 7.1", not "JBoss").
// License type (default Perpetual): the list depends on the model's publisher (Microsoft: Perpetual, Perpetual + Software Assurance, Software
// Assurance, Step-up, Subscription Step-up, Add-on, From SA, Subscription; others: Perpetual, Subscription, Upgrade, Perpetual + Maintenance,
// Maintenance). Choosing a new model clears the type, so the model is picked first. Subscription adds Subscription period (default Annually)
// and Start/End date; Maintenance adds Start/End date (all required on the form).
// Microsoft Per Core / Per Core (with CAL) are bought in packs: the form then has Rights per license pack and Number of packs instead of Purchased
// rights (computed). Pass --pack <rights per pack> (Windows Server core packs are 16); number of packs = rights / pack, and rights must divide evenly.
// --pack 0 (or no --pack) means no packs: Purchased rights is typed directly (Per Device, Per User). Callers that pass the flag for every
// metric send 0 for the ones without packs. SQL Server cores are sold in packs of 2.
// Re-running creates another entitlement: check the model for an existing license first (callers do the natural-key check).
// The form has no comments field: the caller tags the new record afterwards (printed sys_id) through a script, per source_tag_convention.md.

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const [typeName, startDate, endDate, pack, period] = [opt('type'), opt('start'), opt('end'), opt('pack'), opt('period')];
// --period "<Subscription period label>" (e.g. Annually): needed for From SA, where the form leaves Subscription period empty and mandatory.
const [modelName, metricName, rights, unitCost] = args;
if (!modelName || !metricName || !rights || !unitCost) throw new Error('usage: "<software model>" "<license metric>" <rights> <unit cost> [--type ..] [--start ..] [--end ..]');

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9223');
const page = browser.contexts()[0].pages().find((p) => p.url().includes('/now/softwareasset')) ?? browser.contexts()[0].pages()[0];
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

await page.goto(`${base}/now/softwareasset/home`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
// the workspace allows a limited number of open record tabs ("Max Tab Reached" dialog blocks the form): from the home tab, close the others
await page.getByRole('button', { name: 'Dismiss' }).click({ timeout: 1500 }).catch(() => {});
const vw = await page.evaluate(() => innerWidth);
await page.mouse.click(vw - 15, 73); await page.waitForTimeout(800);
await page.getByRole('menuitem', { name: 'Close Other Tabs' }).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Create entitlement' }).click();
await page.getByText('Fill out the details in a standard form').click();
await page.getByRole('button', { name: 'Next' }).click();
await page.waitForTimeout(8000);

// reference pickers: type, wait for the result list, then move to the option whose name is exactly the text (options are not
// click-visible to Playwright, so ArrowDown n times and Enter). Typing is a "contains" search: "Per Core" also lists
// "Per Core (with CAL)" first, and taking the first match bought the wrong metric (rlwap2, 2026-11-23). With exact, the field
// must show exactly the text afterwards or the driver stops before Save. A typed value that was never chosen from the list
// leaves the field in error ("Please select a value from the list").
const norm = (v) => String(v ?? '').split('\n')[0].trim().toLowerCase();
const pick = async (label, text, { exact = false } = {}) => {
  const box = page.getByRole('combobox', { name: new RegExp(label, 'i') }).first();
  await box.click(); await box.fill(text);
  await page.waitForSelector('[role=option]', { state: 'attached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const names = await page.getByRole('option').allInnerTexts().catch(() => []);
  const at = names.findIndex((n) => norm(n) === norm(text));
  if (exact && at < 0) throw new Error(`${label}: no option named exactly "${text}" (offered: ${names.map((n) => n.split('\n')[0].trim()).join(' | ') || 'none'})`);
  for (let i = 0; i <= Math.max(at, 0); i += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); await page.waitForTimeout(1000);
  await page.keyboard.press('Tab'); await page.waitForTimeout(1000);
  if (await page.getByText('Please select a value from the list').count()) throw new Error(`${label}: "${text}" was not chosen from the list (try the full name the picker shows)`);
  const got = await box.inputValue();
  if (exact && norm(got) !== norm(text)) throw new Error(`${label}: the form shows "${got}", not "${text}"; nothing was saved`);
  console.log(`${label}: ${got}`);
};
// The workspace remembers collapsed form sections per user: if "Product Details" was collapsed once, the Software model field
// stays hidden on every later visit (rlwap2, 2026-11-24). Expand it when the field is not visible; never collapse anything.
if (!(await page.getByRole('combobox', { name: /Software model/i }).first().isVisible().catch(() => false))) {
  await page.getByText('Product Details', { exact: true }).first().click();
  await page.getByRole('combobox', { name: /Software model/i }).first().waitFor({ state: 'visible', timeout: 15000 });
  console.log('expanded the collapsed Product Details section');
}
await pick('Software model', modelName);
if (typeName) {
  // custom dropdown inside shadow DOM: only Playwright locators reach the options, and they are not click-visible, so dispatch the click
  await page.getByRole('combobox', { name: /License type/i }).first().click();
  const opt = page.getByRole('option', { name: typeName, exact: true }).first();
  await opt.waitFor({ state: 'attached', timeout: 10000 }).catch(() => { throw new Error(`License type "${typeName}" is not offered for this model`); });
  await opt.dispatchEvent('click');
  await page.waitForTimeout(2000);
}
await pick('License metric', metricName, { exact: true });
// Subscription period: defaults to Annually for Subscription, but From SA shows it empty and mandatory (verified 2026-11-30, Microsoft 365 E5).
if (period) {
  await page.getByRole('combobox', { name: /Subscription period/i }).first().click();
  const po = page.getByRole('option', { name: period, exact: true }).first();
  await po.waitFor({ state: 'attached', timeout: 10000 }).catch(() => { throw new Error(`Subscription period "${period}" is not offered`); });
  await po.dispatchEvent('click');
  await page.waitForTimeout(1500);
}
// dates are now-date-time components: fill() leaves them unregistered ("Start date is required"); real keystrokes plus Enter commit them
for (const [name, v] of [['start_date', startDate], ['end_date', endDate]]) {
  if (!v) continue;
  const inp = page.locator(`now-date-time[name="${name}-date"] input`).first();
  await inp.click(); await page.keyboard.press('Meta+A'); await page.keyboard.press('Backspace');
  await page.keyboard.type(v, { delay: 60 }); await page.keyboard.press('Enter'); await page.keyboard.press('Tab'); await page.waitForTimeout(1200);
}
if (pack && Number(pack) > 0) {
  if (Number(rights) % Number(pack)) throw new Error(`rights ${rights} is not a multiple of the pack size ${pack}`);
  await page.locator('input[name=rights_per_license_pack]').fill(String(pack)); await page.keyboard.press('Tab');
  await page.locator('input[name=number_of_packs]').fill(String(Number(rights) / Number(pack))); await page.keyboard.press('Tab'); await page.waitForTimeout(1000);
  const got = await page.locator('input[name=purchased_rights]').inputValue().catch(() => '');
  console.log(`packs: ${rights / pack} x ${pack}; purchased rights shown: ${got || '(computed on save)'}`);
} else {
  await page.locator('input[name=purchased_rights]').fill(String(rights));
}
await page.locator('input[name*=unit_cost]').first().fill(String(unitCost));
await page.keyboard.press('Tab'); await page.waitForTimeout(1500);

await page.getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForTimeout(9000);
const id = page.url().match(/alm_license\/([0-9a-f]{32})/)?.[1];
if (!id) throw new Error(`save did not reach the record (at ${page.url()})`);
console.log(`saved in Build: ${id}`);
await page.getByRole('button', { name: 'Publish', exact: true }).click();
await page.waitForTimeout(6000);
console.log(`published (In use): ${id}`);
await browser.close();
