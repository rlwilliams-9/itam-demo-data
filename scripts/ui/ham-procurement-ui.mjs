// ham-procurement-ui: drives the Procurement screens a user uses to source a catalog request and receive the purchase order.
// Attaches to the browser started by `transfer-order-ui.mjs serve` (sign-in and MFA stay with the person; no credentials here).
//   node scripts/ui/ham-procurement-ui.mjs source <SCTASK number>        Source Request page: Purchase, first vendor offered, Submit
//   node scripts/ui/ham-procurement-ui.mjs transfer <SCTASK number>      Source Request page: Transfer, first source offered, Submit
//   node scripts/ui/ham-procurement-ui.mjs order <PO number>              Order button on the purchase order form
//   node scripts/ui/ham-procurement-ui.mjs receive <PO number> <tag prefix> <serial prefix> <first seq|next> <count>
//                                                                         Receive page: asset tags and serials, Done, Submit
// Nothing here writes a stage or a flag: `sourced`, `received`, the purchase order lines and the assets are created by the platform.
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright).

import { createRequire } from 'node:module';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

async function open(page, target) {
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(target)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
}
const frameOf = (page, prefix) => page.frames().find((f) => f.url().startsWith(`${BASE}/${prefix}`));

const [cmd, ...a] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages()[0];
try {
  if (cmd === 'source') {
    await open(page, `sc_task.do?sysparm_query=number=${a[0]}`);
    await frameOf(page, 'sc_task.do').getByRole('button', { name: 'Source Request' }).first().click();
    await page.waitForTimeout(9000);
    const f = page.frames().find((x) => x.url().includes('source_request.do?'));
    await f.getByRole('button', { name: 'Purchase' }).first().click();
    await page.waitForTimeout(3000);
    // The vendor picker is a select2 control: open it and take the highlighted vendor with Enter.
    await f.getByText('Select vendor').first().click();
    await page.waitForTimeout(1500);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2500);
    await f.locator('#submit_button').click();
    await page.waitForTimeout(12000);
    console.log(`sourced ${a[0]} by vendor purchase`);
  } else if (cmd === 'transfer') {
    // Source Request page, Transfer card: the source dropdown lists only the inbound distribution channel of the destination
    // stockroom (sn_itam_common_m2m_stockroom_channel). The destination and the quantity are filled in by the page.
    await open(page, `sc_task.do?sysparm_query=number=${a[0]}`);
    await frameOf(page, 'sc_task.do').getByRole('button', { name: 'Source Request' }).first().click();
    await page.waitForTimeout(9000);
    const f = page.frames().find((x) => x.url().includes('source_request.do?'));
    await f.getByRole('button', { name: 'Transfer' }).first().click();
    await page.waitForTimeout(5000);
    await f.getByText('Select source stockroom').first().click();
    await page.waitForTimeout(3000);
    console.log('sources offered:', (await f.innerText('body')).split('\n').filter((l) => /in stock/i.test(l)).join(' | '));
    await page.keyboard.press('Enter'); // takes the highest-ranked source offered
    await page.waitForTimeout(3000);
    await f.locator('#submit_button').click();
    await page.waitForTimeout(12000);
    console.log(`sourced ${a[0]} by transfer`);
  } else if (cmd === 'order') {
    await open(page, `proc_po.do?sysparm_query=number=${a[0]}`);
    await frameOf(page, 'proc_po.do').locator('#order').first().click();
    await page.waitForTimeout(6000);
    console.log(`ordered ${a[0]}`);
  } else if (cmd === 'receive') {
    const [po, tagPrefix, serialPrefix, firstArg, count] = a;
    // first seq "next": take the number after the highest asset tag with this prefix on the instance (read-only REST in the
    // signed-in page), so repeated builds keep the ITD-HW- sequence without a hand-picked number.
    let first = firstArg;
    if (firstArg === 'next') {
      first = String(await page.evaluate(async (prefix) => {
        const ck = window.g_ck || [...document.querySelectorAll('iframe')].map((i) => { try { return i.contentWindow.g_ck; } catch { return null; } }).find(Boolean);
        const r = await fetch(`/api/now/table/alm_asset?sysparm_query=${encodeURIComponent(`asset_tagSTARTSWITH${prefix}^ORDERBYDESCasset_tag`)}&sysparm_fields=asset_tag&sysparm_limit=1`, { headers: { Accept: 'application/json', 'X-UserToken': ck } });
        const top = (await r.json()).result?.[0]?.asset_tag ?? '';
        return Number(top.slice(prefix.length) || 0) + 1;
      }, tagPrefix));
      console.log(`next free tag: ${tagPrefix}${first.padStart(6, '0')}`);
    }
    await open(page, `proc_po.do?sysparm_query=number=${po}`);
    await frameOf(page, 'proc_po.do').locator('#receive').first().click();
    await page.waitForTimeout(9000);
    const f = page.frames().find((x) => x.url().includes('receive') || x.url().includes('$'));
    const rf = (await Promise.all(page.frames().map(async (x) => ((await x.getByText('Receiving Stockroom').count().catch(() => 0)) ? x : null)))).find(Boolean) ?? f;
    // The receiving-quantity icon opens "Capture asset tags": one row at a time, a row locks when it is filled.
    await rf.locator('input[id^="receiving_qty_"]').first().locator('xpath=following::*[self::button or self::a][1]').click();
    await page.waitForTimeout(3000);
    await rf.getByText('Insert a new row.').click();
    await page.waitForTimeout(1200);
    for (let i = 0; i < Number(count); i += 1) {
      const n = String(Number(first) + i).padStart(6, '0');
      await rf.locator('input[id$="_quan_input"]').last().fill(`${tagPrefix}${n}`);
      await rf.locator('input[id$="_serial_number_input"]').last().fill(`${serialPrefix}${n.slice(2)}`);
      await rf.locator('input[id$="_serial_number_input"]').last().press('Tab');
      await page.waitForTimeout(1200);
      if (i < Number(count) - 1) { await rf.getByText('Insert a new row.').click(); await page.waitForTimeout(1200); }
    }
    await rf.getByRole('button', { name: 'Done' }).click();
    await page.waitForTimeout(2500);
    await rf.getByRole('button', { name: 'Submit', exact: true }).first().click();
    await page.waitForTimeout(15000);
    const tags = Array.from({ length: Number(count) }, (_, i) => `${tagPrefix}${String(Number(first) + i).padStart(6, '0')}`);
    console.log(`received ${po}`);
    console.log(`tags: ${tags.join(',')}`);
  } else throw new Error('Usage: source <SCTASK> | order <PO> | receive <PO> <tag prefix> <serial prefix> <first seq> <count>');
} finally { await browser.close(); }
