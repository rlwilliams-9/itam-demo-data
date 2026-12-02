// sam-contract-rate-card-ui: adds a rate card to a SAM renewal contract the way a contract owner does, from the contract form's
// "Contract Rate Cards" tab > New. Used so the Renewals calendar bars carry a cost: the platform rule sets the card's amount from
// base_cost and the contract's total_cost from the cards. Nothing computed is written: only name, interval, dates, base cost,
// distribution and the source tag. No asset rows (distribution is to the contract), no expense lines (the platform job makes those).
//
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL.
// DRY_RUN defaults to 1: opens the contract and the New rate card form, prints the form fields and what would be entered, submits
// nothing. DRY_RUN=0 submits. Sign-in stays with the user: attach to a headed browser the user has signed in.
// Usage: node scripts/ui/sam-contract-rate-card-ui.mjs <contract number, e.g. ITD-CTR-SAM-SWL-001>

import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

const BUILD_VERSION = 'sam-2026.10.29.6';
const TAG = `source:itam-demo-data;build:${BUILD_VERSION}`;
const DRY_RUN = process.env.DRY_RUN !== '0';

// Rough demo figures, not market prices: rights x unit price of the license each contract covers (Photoshop 25 x 239) or an
// assumed per-user yearly price (Acrobat subscription 20 x 180). Dates equal the contract's own term (read from the form).
const CARDS = {
  'ITD-CTR-SAM-SWL-001': { name: 'ITD-RC-SAM-SWL-001', short: 'Yearly Photoshop license fee (25 x 239)', base: '5975' },
  'ITD-CTR-SAM-SUB-001': { name: 'ITD-RC-SAM-SUB-001', short: 'Yearly Acrobat subscription fee (20 x 180)', base: '3600' },
};

const number = process.argv[2];
const card = CARDS[number];
if (!card) throw new Error(`usage: <contract number>, one of ${Object.keys(CARDS).join(', ')}`);
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());

const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
const classic = (target) => `${base}/now/nav/ui/classic/params/target/${encodeURIComponent(target)}`;
const frameOf = async (name, ready = () => typeof g_form !== 'undefined') => {
  for (let i = 0; i < 20; i++) {
    const f = page.frames().find((fr) => fr.url().startsWith(`${base}/${name}`));
    if (f && (await f.evaluate(ready).catch(() => false))) return f;
    await page.waitForTimeout(1000);
  }
  throw new Error(`${name} frame not ready (signed in?)`);
};

// find the contract by number (read), open its form
await page.goto(classic(`ast_contract_list.do?sysparm_query=vendor_contract=${number}`), { waitUntil: 'domcontentloaded' });
const list = await frameOf('ast_contract_list.do', () => !!document.querySelector('tr.list_row'));
const sysId = await list.evaluate(() => document.querySelector('tr.list_row')?.getAttribute('sys_id'));
if (!sysId) throw new Error(`contract ${number} not found`);
await page.goto(classic(`ast_contract.do?sys_id=${sysId}`), { waitUntil: 'domcontentloaded' });
const form = await frameOf('ast_contract.do');
const c = await form.evaluate(() => ({ vendorContract: g_form.getValue('vendor_contract'), starts: g_form.getValue('starts'), ends: g_form.getValue('ends'), state: g_form.getValue('state'), total: g_form.getValue('total_cost') }));
if (c.vendorContract !== number) throw new Error(`opened ${c.vendorContract}, wanted ${number}`);
console.log(`contract ${number}: state ${c.state}, ${c.starts} to ${c.ends}, total_cost ${c.total}`);
const existing = await form.evaluate(() => [...document.querySelectorAll('[id$="fm_contract_rate_card"] tr.list_row')].length);
if (existing) { console.log('SKIP: the contract already has a rate card row on screen'); await browser.close(); process.exit(0); }

await form.getByText('Contract Rate Cards', { exact: true }).first().click();
await page.waitForTimeout(2500);
await form.locator('button#sysverb_new:visible, button.list_action_button:has-text("New"):visible').first().click();
await page.waitForTimeout(6000);
const rc = await frameOf('fm_contract_rate_card.do');
console.log('rate card form fields:', await rc.evaluate(() => g_form.getEditableFields().join(', ')));
const want = { name: card.name, short_description: card.short, interval: 'yearly', start_date: c.starts, end_date: c.ends, base_cost: card.base, distribute_cost: 'to_contract', description: `${TAG};purpose:cost for the renewals calendar` };
console.log('would enter:', JSON.stringify(want));
if (DRY_RUN) { console.log('DRY_RUN=1: nothing submitted'); await browser.close(); process.exit(0); }

await rc.evaluate((w) => { for (const [k, v] of Object.entries(w)) g_form.setValue(k, v); }, want);
await page.waitForTimeout(1500);
await rc.locator('#sysverb_insert').first().click();
await page.waitForTimeout(6000);
await page.goto(classic(`ast_contract.do?sys_id=${sysId}`), { waitUntil: 'domcontentloaded' });
const after = await frameOf('ast_contract.do');
console.log('after:', await after.evaluate(() => `total_cost ${g_form.getValue('total_cost')}, payment_amount ${g_form.getValue('payment_amount')}, ratecard ${g_form.getValue('ratecard')}`));
await browser.close();
