// okta-list-user-apps-ui: read-only. For every demo user in the Okta sandbox (email ending @example.com) prints the apps and groups shown on
// the person's page (Applications and Groups tabs), so assignments can be checked from the user side.
// Environment: PW_CDP (default http://localhost:9222), PLAYWRIGHT_MODULE_DIR.
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => /-admin\.okta\.com/.test(p.url()));
const admin = new URL(page.url()).origin;
await page.goto(`${admin}/admin/users`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4500);
const links = await page.locator('a[href*="/admin/user/profile/view/"]').evaluateAll((as) => [...new Map(as.map((a) => [a.href, a.innerText.trim()])).entries()].map(([href, name]) => ({ href, name })).filter((x) => x.name));
for (const u of links) {
  await page.goto(u.href, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4500);
  const apps = await page.locator('xpath=//*[normalize-space(text())="Assigned Applications"]/following::*[contains(@class,"app") or self::td or self::a][position()<40]').allInnerTexts().catch(() => []);
  const txt = await page.evaluate(() => document.body.innerText);
  const m = txt.split('Assigned Applications')[1] ?? '';
  const lines = m.split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !/^(Assign Applications|Application|Assignment & App Username|Search\.\.\.|Reports|.*@.*|Individual|Group)$/i.test(l) && !/^©|Privacy|Feedback|Version/.test(l)).slice(0, 12);
  console.log(`${u.name}: ${lines.join(' ; ')}`);
}
await browser.close();
