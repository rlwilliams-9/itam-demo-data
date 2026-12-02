// sam-inspect-install-form-ui: READ-ONLY. Opens a NEW Software Installation form (cmdb_sam_sw_install) in the signed-in
// debug browser and lists the form's visible fields (name, label, mandatory, readonly). Saves nothing.
// Used to plan the manual install for Probe E2 (ORCLWSV1). Environment: PW_CDP, PLAYWRIGHT_MODULE_DIR, SN_INSTANCE_URL.
import { createRequire } from 'node:module';
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages()[0];
await page.goto(`${base}/now/nav/ui/classic/params/target/${encodeURIComponent('cmdb_sam_sw_install.do?sys_id=-1')}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(10000);
const f = page.frames().find((fr) => fr.url().startsWith(`${base}/cmdb_sam_sw_install.do`));
if (!f) throw new Error(`install form frame not found (at ${page.url()})`);
const fields = await f.evaluate(() => {
  const names = Object.keys(g_form.elements || {});
  return names.filter((n) => !n.startsWith('sys') && !n.startsWith('sysparm') && !n.startsWith('section') && !n.startsWith('personalizer') && !n.startsWith('overflow') && !n.startsWith('create_favorite') && !n.startsWith('isForm') && !n.startsWith('onLoad'))
    .map((n) => ({ name: n, label: g_form.getLabelOf(n), mandatory: g_form.isMandatory(n), readonly: g_form.isReadOnly(n), visible: g_form.isVisible(n) }));
});
console.log(JSON.stringify(fields.filter((x) => x.visible), null, 0));
await browser.close();
