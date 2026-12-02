// 73-sam-sso-user-resolution-test: confirms how the weekly job "SAM - SSO User Resolution" (sn_sam_saas_int.SSOUserResolution) behaves.
// Facts read 2026-11-05: the job's condition script returns false unless an active samp_user_resolution_rule with category 'sso' exists
// (0 rows before this script); process() takes active directory_user rows of published SSO profiles with sys_user empty and a UPN, and sets
// sys_user from RemoteDirectorySyncUtils.getSysUser(upn). The one unresolved Okta directory user is rob.williams@servicenow.com (no sys_user).
// Steps: (1) create an active SSO resolution rule, (2) create sys_user Rob Williams, (3) click Execute Now on the job form (UI button; the job
// class is not callable by gs.executeNow), (4) read directory_job_log and directory_user.sys_user back. Nothing the platform computes is written:
// directory_user.sys_user is left for the job to set.
// Authorised by the user 2026-11-05 ("write however you need to"). Cleanup is separate (73 with CLEANUP=1 removes the rule and user, DRY_RUN applies).
//
//   source env (SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET, ITAM_TARGET_HOST, PLAYWRIGHT_MODULE_DIR); node scripts/probes/73-sam-sso-user-resolution-test.mjs
//   add DRY_RUN=0 to write

import { createRequire } from 'node:module';
import { DRY_RUN, counts, query, insert, update, remove, confirmInstance, printSummary } from '../lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.11.05.1';
const TAG = `itam-demo-data ${BUILD_VERSION}`;
const RULE_NAME = 'ITAM Demo - Okta UPN to email';
const UPN = 'rob.williams@servicenow.com';
const JOB_ID = 'd20e4e4d370f3e10c9064e1384924b6f';
const base = (process.env.SN_INSTANCE_URL || (() => { throw new Error('Set SN_INSTANCE_URL'); })());
const CLEANUP = process.env.CLEANUP === '1';
const NORULE = process.env.NORULE === '1'; // phase 2: rule inactive, link cleared, run again
const refId = (v) => (v && typeof v === 'object' ? v.value : v) || '';

await confirmInstance();

if (CLEANUP) {
  for (const [table, q] of [['samp_user_resolution_rule', `display_name=${RULE_NAME}`], ['sys_user', `user_name=${UPN}`]]) {
    for (const r of await query(table, q, ['sys_id'], 5)) {
      if (DRY_RUN) { console.log(`would delete ${table} ${r.sys_id}`); counts.skipped++; continue; }
      await remove(table, r.sys_id); counts.updated++; console.log(`deleted ${table} ${r.sys_id}`);
    }
  }
  printSummary('cleanup'); process.exit(0);
}

// 1. rule
let [rule] = await query('samp_user_resolution_rule', `display_name=${RULE_NAME}`, ['sys_id', 'active'], 2);
if (rule) { counts.skipped++; console.log(`skip rule ${rule.sys_id}`); }
else if (DRY_RUN) { counts.created++; console.log(`would create rule "${RULE_NAME}" (category sso, user_principal_name -> sys_user.email)`); }
else {
  rule = await insert('samp_user_resolution_rule', {
    display_name: RULE_NAME, category: 'sso', active: 'true', source_field: 'user_principal_name',
    lookup_table: 'sys_user', lookup_field: 'email', source: 'manual', work_notes: TAG,
  });
  counts.created++; console.log(`created rule ${rule.sys_id}`);
  const [chk] = await query('samp_user_resolution_rule', `sys_id=${rule.sys_id}`, ['active', 'category', 'source_table', 'lookup_field'], 1);
  console.log('rule as stored:', JSON.stringify(chk));
}

// 2. user
let [user] = await query('sys_user', `user_name=${UPN}^ORemail=${UPN}`, ['sys_id'], 2);
if (user) { counts.skipped++; console.log(`skip user ${user.sys_id}`); }
else if (DRY_RUN) { counts.created++; console.log(`would create sys_user Rob Williams (${UPN})`); }
else {
  user = await insert('sys_user', { user_name: UPN, first_name: 'Rob', last_name: 'Williams', email: UPN, title: TAG, active: 'true' });
  counts.created++; console.log(`created user ${user.sys_id}`);
}

if (DRY_RUN) { console.log('would click Execute Now on "SAM - SSO User Resolution", then read directory_job_log and directory_user'); printSummary('not run (dry run)'); process.exit(0); }

if (NORULE) {
  const [r2] = await query('samp_user_resolution_rule', `display_name=${RULE_NAME}`, ['sys_id'], 1);
  await update('samp_user_resolution_rule', r2.sys_id, { active: 'false' });
  const [d0] = await query('directory_user', `user_principal_name=${UPN}`, ['sys_id'], 1);
  await update('directory_user', d0.sys_id, { sys_user: '' });
  console.log('phase 2: rule set inactive, directory_user.sys_user cleared');
}
// 3. Execute Now
const logs = () => query('directory_job_log', `name=SAM - SSO User Resolution^ORDERBYDESCsys_created_on`, ['sys_id', 'status', 'sys_created_on', 'duration_ms'], 5);
const known = new Set((await logs()).map((r) => r.sys_id));
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR}/`)('playwright');
const browser = await chromium.connectOverCDP(process.env.PW_CDP ?? 'http://localhost:9222');
const page = browser.contexts()[0].pages().find((p) => p.url().includes(new URL(base).host)) ?? browser.contexts()[0].pages()[0];
await page.goto(`${base}/sysauto_script.do?sys_id=${JOB_ID}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
const btn = page.getByRole('button', { name: 'Execute Now' }).first();
await btn.waitFor({ timeout: 20000 });
await btn.click();
console.log('Execute Now clicked');
await page.waitForTimeout(3000);
await browser.close();

// 4. read back
let fresh;
for (let i = 0; i < 30 && !fresh; i++) {
  await new Promise((r) => setTimeout(r, 10000));
  fresh = (await logs()).find((r) => !known.has(r.sys_id) && r.status !== 'in progress');
}
console.log('new directory_job_log row:', fresh ? JSON.stringify(fresh) : 'NONE within 300s');
const [du] = await query('directory_user', `user_principal_name=${UPN}`, ['sys_user', 'sys_updated_on'], 2);
const linked = refId(du?.sys_user) === user.sys_id;
console.log(`directory_user ${UPN} sys_user = ${refId(du?.sys_user) || 'empty'} (expected ${user.sys_id})`);
printSummary(fresh && linked ? 'PASS' : 'FAIL (see above)');
