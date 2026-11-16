// okta-add-app-ui: adds a catalog app to the Okta sandbox through the admin console: Applications > Browse App Catalog > <app> > Add Integration
// > General Settings (label; any other required text field gets the dummy value "itam-demo", nobody signs in) > Next > Sign-On Options > Done.
// App key = the Okta catalog name, the same key as samp_sw_subscription_product_definition.external_id for the okta integration
// (slack, asana, docusign, smartsheet). Idempotent: an app already in Applications > Applications is skipped.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR. Usage: node scripts/ui/okta-add-app-ui.mjs <app key> ...
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const keys = process.argv.slice(2);
if (!keys.length) throw new Error('usage: <app key> ...');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
if (!page) throw new Error('no Okta admin tab');
const admin = new URL(page.url()).origin;
for (const key of keys) {
  await page.goto(`${admin}/admin/apps/active`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4500);
  const have = await page.locator(`a[href*="/admin/app/${key}/instance/"]`).count();
  if (have) { console.log(`SKIP    ${key} already added`); continue; }
  await page.goto(`${admin}/admin/apps/add-app#integration/SSO_USE_CASE/${key}`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(5000);
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(5000);
  await page.getByText('Add Integration', { exact: true }).first().click({ timeout: 10000 });
  await page.waitForSelector('input[name=label]', { timeout: 15000 });
  // try with the defaults first (some extra fields are optional and have a URL pattern); only if Okta reports a missing required field, fill
  // the empty text fields with the dummy value "itam-demo"
  await page.getByText('Next', { exact: true }).first().click(); await page.waitForTimeout(3500);
  if (!(await page.getByText('Done', { exact: true }).first().isVisible().catch(() => false))) {
    const extra = await page.locator('form input[type=text]:visible').evaluateAll((els) => els.filter((e) => e.name && e.name !== 'label' && e.name !== 'secretDoneButton' && !e.value).map((e) => e.name));
    for (const n of extra) await page.locator(`input[name="${n}"]`).fill('itam-demo');
    console.log(`${key}: required fields filled: ${extra.join(', ') || 'none'}`);
    await page.getByText('Next', { exact: true }).first().click(); await page.waitForTimeout(3500);
  }
  await page.getByText('Done', { exact: true }).first().click({ timeout: 10000 }); await page.waitForTimeout(5000);
  console.log(`ADDED   ${key} -> ${page.url().replace(admin, '')}`);
}
await browser.close();
