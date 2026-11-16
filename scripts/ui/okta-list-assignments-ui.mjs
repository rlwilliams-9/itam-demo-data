// okta-list-assignments-ui: read-only. Prints who is assigned to each Okta app (People and Groups filters of the app's Assignments tab).
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR. Usage: node scripts/ui/okta-list-assignments-ui.mjs <app key> ...
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const keys = process.argv.slice(2);
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
if (!page) throw new Error('no Okta admin tab');
const admin = new URL(page.url()).origin;
for (const key of keys) {
  await page.goto(`${admin}/admin/apps/active`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4000);
  const href = await page.locator(`a[href*="/admin/app/${key}/instance/"]`).first().getAttribute('href');
  for (const filter of ['People', 'Groups']) {
    await page.goto(`${new URL(href, admin).href.split('#')[0]}#tab-assignments`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(5000);
    await page.locator('xpath=//*[normalize-space(text())="' + filter + '"]').first().click().catch(() => {}); await page.waitForTimeout(2500);
    const text = await page.evaluate(() => (document.querySelector('#tab-assignments, [id*=assignments]') ?? document.body).innerText);
    const rows = text.split('\n').map((l) => l.trim()).filter((l) => l && /@|^[A-Z][a-z]+( [A-Z][a-z]+)*$/.test(l) && !/^(Assign|Convert assignments|People|Groups|Filters|Type|Search\.\.\.|Individual|Group)$/.test(l));
    console.log(`${key} / ${filter}: ${rows.join(' ; ') || '(none)'}`);
  }
}
await browser.close();
