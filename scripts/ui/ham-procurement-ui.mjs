// ham-procurement-ui: drives the Procurement screens a user uses to source a catalog request and receive the purchase order.
// Attaches to the browser started by `transfer-order-ui.mjs serve` (sign-in and MFA stay with the person; no credentials here).
//   (each <...number> may also be sys_id:<id>, which recipes use because record numbers can repeat)
//   node scripts/ui/ham-procurement-ui.mjs source <SCTASK number>        Source Request page: Purchase, first vendor offered, Submit
//   node scripts/ui/ham-procurement-ui.mjs consume <SCTASK number>       Source Request page: Consume (local stock), Submit; DRY_RUN=1
//                                                                         stops before Submit
//   node scripts/ui/ham-procurement-ui.mjs transfer <SCTASK number> [destination stockroom name]
//                                                                         Source Request page: Transfer, first source offered, Submit
//   node scripts/ui/ham-procurement-ui.mjs order <PO number>              Order button on the purchase order form
//   node scripts/ui/ham-procurement-ui.mjs receive <PO number> <tag prefix> <serial prefix> <first seq|next> <count>
//                                                                         Receive page: asset tags and serials, Done, Submit
// Nothing here writes a stage or a flag: `sourced`, `received`, the purchase order lines and the assets are created by the platform.
// Environment: SN_INSTANCE_URL, PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR (node_modules holding playwright).

import { createRequire } from 'node:module';

const BASE = (process.env.SN_INSTANCE_URL ?? '').replace(/\/+$/, '');
const CDP = process.env.PW_CDP ?? 'http://localhost:9222';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');

// A record is given by number or as sys_id:<id>. Record numbers can repeat on an instance (old base data, a number counter
// behind it: HAM_stage_ladders.md, "task numbers repeat"); a sys_id cannot, so recipes pass sys_id.
const recordQuery = (ref) => (ref.startsWith('sys_id:') ? `sys_id=${ref.slice(7)}` : `number=${ref}`);

/** Opens <table>.do for the record and returns its form frame once it shows that exact record (not the previous form of the
 *  same table still loaded while the new one comes in). */
async function open(page, table, ref) {
  await page.goto(`${BASE}/now/nav/ui/classic/params/target/${encodeURIComponent(`${table}.do?sysparm_query=${recordQuery(ref)}`)}`, { waitUntil: 'domcontentloaded' });
  const want = ref.startsWith('sys_id:') ? { sys_id: ref.slice(7) } : { number: ref };
  const deadline = Date.now() + 45000;
  await page.waitForTimeout(3000);
  while (Date.now() < deadline) {
    const f = page.frames().find((x) => x.url().startsWith(`${BASE}/${table}.do`));
    const ok = f && (await f.evaluate((w) => typeof g_form !== 'undefined' && document.readyState === 'complete'
      && (w.sys_id ? g_form.getUniqueValue() === w.sys_id : g_form.getValue('number') === w.number), want).catch(() => false));
    if (ok) { await page.waitForTimeout(1500); return f; }
    await page.waitForTimeout(1000);
  }
  throw new Error(`${table} ${ref} did not open within 45 s`);
}

/** Waits for the Source Request page frame: it can take well over the old fixed 9 s to load (seen 2026-11-20 on rlwap2). */
async function sourcePage(page) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    const f = page.frames().find((x) => x.url().includes('source_request.do?'));
    if (f && (await f.evaluate(() => document.readyState === 'complete').catch(() => false))) { await page.waitForTimeout(2000); return f; }
    await page.waitForTimeout(1000);
  }
  throw new Error('the Source Request page did not open within 60 s');
}

const [cmd, ...a] = process.argv.slice(2);
if (!BASE) throw new Error('Set SN_INSTANCE_URL');
const browser = await chromium.connectOverCDP(CDP);
const page = browser.contexts()[0].pages()[0];
try {
  if (cmd === 'source') {
    const form = await open(page, 'sc_task', a[0]);
    await form.getByRole('button', { name: 'Source Request' }).first().click();
    const f = await sourcePage(page);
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
  } else if (cmd === 'consume') {
    // Source Request page, Local Stock card: the page adds one Local Order row and fills it by itself (a stockroom serving the
    // requester's location, quantity 1, reserved for the requester). Submit reserves a unit and makes a Confirm assigned asset task.
    const form = await open(page, 'sc_task', a[0]);
    const request = await form.evaluate(() => g_form.getValue('request') || g_form.getValue('parent'));
    await form.getByRole('button', { name: 'Source Request' }).first().click();
    const f = await sourcePage(page);
    const card = f.getByRole('button', { name: 'Consume' }).first();
    await card.waitFor({ timeout: 30000 });
    if (await card.isDisabled()) throw new Error('no stock for consume: the Consume button on the Source Request page is disabled (Local Stock is 0). Top up the stockroom (script 127) and run again');
    await card.click();
    await f.getByText(/^\s*Local Order \(1\)\s*$/).first().waitFor({ timeout: 20000 });
    const row = (await f.innerText('body')).split(/Local Order \(1\)/)[1]?.split('\n').map((l) => l.trim()).filter(Boolean).slice(4).join(' | ') ?? '';
    console.log(`row (consume): ${row}`);
    if (/Select source stockroom/.test(row)) throw new Error('the Source Request page did not choose a stockroom for Consume');
    if (process.env.DRY_RUN === '1') console.log('DRY_RUN: stopped before Submit');
    else {
      await f.locator('#submit_button').click();
      // Read with the page's own session until the platform says the item is sourced.
      let sourced = false;
      for (let i = 0; i < 30 && !sourced; i += 1) {
        await page.waitForTimeout(2000);
        sourced = await page.evaluate(async (req) => {
          const ck = window.g_ck || [...document.querySelectorAll('iframe')].map((x) => { try { return x.contentWindow.g_ck; } catch { return null; } }).find(Boolean);
          const r = await fetch(`/api/now/table/sc_req_item?sysparm_query=${encodeURIComponent(`request=${req}^sourced=true`)}&sysparm_fields=sys_id&sysparm_limit=1`, { headers: { Accept: 'application/json', 'X-UserToken': ck } });
          return ((await r.json()).result ?? []).length > 0;
        }, request).catch(() => false); // the page may be between two documents right after Submit
      }
      if (!sourced) throw new Error(`Submitted consume for ${a[0]}, but the requested item is not sourced after 60 s; read the page and the task`);
      console.log(`sourced ${a[0]} from local stock`);
    }
  } else if (cmd === 'transfer') {
    // Source Request page, Transfer card: the source dropdown lists only the inbound distribution channel of the destination
    // stockroom (sn_itam_common_m2m_stockroom_channel). The destination and the quantity are filled in by the page.
    const form = await open(page, 'sc_task', a[0]);
    await form.getByRole('button', { name: 'Source Request' }).first().click();
    const f = await sourcePage(page);
    await f.getByRole('button', { name: 'Transfer' }).first().click();
    await page.waitForTimeout(5000);
    await f.getByText('Select source stockroom').first().click();
    await page.waitForTimeout(3000);
    console.log('sources offered:', (await f.innerText('body')).split('\n').filter((l) => /in stock/i.test(l)).join(' | '));
    await page.keyboard.press('Enter'); // takes the highest-ranked source offered
    await page.waitForTimeout(3000);
    // An employee's request (no stockroom variable, e.g. Standard Laptop) leaves the destination empty and Submit then fails with
    // "Unable to complete operation" (rlwap4, 2026-12-02). Pass the destination as a 3rd argument (stockroom name typed into the
    // select2 picker); usually the stockroom whose service locations include the requester's location.
    const dest = a[1];
    if (dest && (await f.getByText('Select destination stockroom').count())) {
      await f.getByText('Select destination stockroom').first().click();
      await page.waitForTimeout(1500);
      await page.keyboard.type(dest, { delay: 60 });
      await page.waitForTimeout(2500);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(2500);
    }
    await f.locator('#submit_button').click();
    await page.waitForTimeout(12000);
    const err = (await f.innerText('body').catch(() => '')).includes('Unable to complete operation');
    if (err) throw new Error('Source Request shows "Unable to complete operation" (destination stockroom missing? pass it as the 3rd argument)');
    console.log(`sourced ${a[0]} by transfer${dest ? ` to ${dest}` : ''}`);
  } else if (cmd === 'order') {
    const form = await open(page, 'proc_po', a[0]);
    await form.locator('#order').first().click();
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
    const form = await open(page, 'proc_po', po);
    await form.locator('#receive').first().click();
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
  } else throw new Error('Usage: source <SCTASK> | consume <SCTASK> | transfer <SCTASK> [destination] | order <PO> | receive <PO> <tag prefix> <serial prefix> <first seq> <count>');
} finally { await browser.close(); }
