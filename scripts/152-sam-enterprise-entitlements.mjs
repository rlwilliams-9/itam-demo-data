// 152-sam-enterprise-entitlements: the entitlements for the enterprise software set (script 151), created THROUGH THE REAL FLOW
// in the Software Asset Workspace (Create entitlement > form > Save in Build > Publish) with scripts/ui/sam-create-entitlement-ui.mjs,
// then tagged (the form has no comments field), as script 57 does.
//
// Rights are sized against the expected consumption from script 151 so the portfolio tells a story (user's direction, 2026-12-07):
// over-licensed (shelfware), under-licensed (true-up exposure), compliant, and one free client with no entitlement (SAP GUI).
// All are annual subscriptions, start 200 days ago, end 165 days ahead, so they also land on the renewals calendar.
//
// Order of a build: 148 titles, 149 and 150 hardware, 151 installs (probe, then full), the platform's normalization and
// software-model creation (scripts 31 / 33 pattern), then this script, then reconciliation (script 33).
// Dry run (default) is read-only: for each product it finds candidate software models by keyword, the metric, and any
// entitlement already on the model (the Okta SSO run already made Slack and DocuSign user subscriptions; rights added on
// the same model change those positions). Live run stops on any product whose model is missing or ambiguous: set `model`.
//
// SaaS without an install (Salesforce Sales Cloud, DocuSign): consumption must come from user allocations
// (sam-allocate-user-license-ui.mjs) or the Okta SSO profile. UNVERIFIED: whether either yields an under-licensed User
// Subscription result. This script creates their entitlements only; allocations are a separate, verified step.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright>
//   a headed Chrome the user signed in to on PW_CDP (default http://localhost:9223), see reference/instance-notes/rlwap4_browser_validation.md
//   node scripts/152-sam-enterprise-entitlements.mjs                          plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> ONLY=<key> node scripts/152-sam-enterprise-entitlements.mjs

import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.12.07.2';
const TAG = sourceTag(BUILD_VERSION);
const ONLY = process.env.ONLY?.toLowerCase();
const day = (n) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const START = day(-200), END = day(165);

// consumers = expected from 151 (or allocations for SaaS); rights - consumers = the position. find = keyword for the model picker.
// Mapping decided with the user after the 151 probe (2026-12-07):
//   Microsoft 365 Apps: no new entitlement; the installs count against the platform's existing model (2 x 200 rights) = over-licensed.
//   Acrobat, Slack, DocuSign: combined on the existing model (`model` pins it); rights here are what is ADDED so the combined
//   position lands as `story` says. Acrobat's existing rights: 30 Per Device (40 old Mac installs) + 20 User Subscription.
//   Creative Cloud: the desktop app is not licensable, so a User Subscription on the licensable "Creative Cloud" product, with allocations.
//   Tableau Desktop is not in the content library: Alteryx Designer carries the analytics story instead.
//   Zoom, Box, Slack: the form offers only User Subscription for these publishers (SAM_License_Metrics.md), so they are user
//   subscriptions consumed through allocations (script 154), not through installs (user's decision, 2026-12-07).
// needsAllocations: consumption comes from user allocations (sam-allocate-user-license-ui.mjs), a separate step after this one.
const LICENSES = [
  { key: 'visio', model: 'Microsoft Visio Online', find: 'Visio', metric: 'Per User', consumers: 40, rights: 30, cost: 180, story: 'under by 10: installed without requests' },
  { key: 'project', find: 'Planner and Project', metric: 'Per User', consumers: 14, rights: 25, cost: 360, story: 'over by 11: programme ended' },
  { key: 'acrobat', model: 'Adobe Systems Acrobat', find: 'Acrobat', metric: 'Per User', consumers: 70, rights: 50, cost: 240, story: 'combined ~100 rights vs ~110 consumers: under by ~10' },
  { key: 'creativecloud', find: 'Creative Cloud', metric: 'User Subscription', consumers: 12, rights: 25, cost: 1080, story: 'over by 13: costly shelfware', needsAllocations: true },
  { key: 'zoom', find: 'Zoom', metric: 'User Subscription', consumers: 142, rights: 200, cost: 150, story: 'over by 58: right-size at renewal', needsAllocations: true },
  { key: 'slack', model: 'salesforce.com Slack', find: 'Slack', metric: 'User Subscription', consumers: 56, rights: 40, cost: 180, story: 'combined 50 rights; 56 users install it, allocations stop at the rights: 6 users without a seat', needsAllocations: true },
  { key: 'salesforce', find: 'Sales Cloud', metric: 'User Subscription', consumers: 52, rights: 55, cost: 1980, story: 'compliant, 3 spare', needsAllocations: true },
  { key: 'alteryx', find: 'Alteryx', metric: 'Per User', consumers: 15, rights: 15, cost: 5195, story: 'exactly compliant: next hire = a $5k true-up' },
  { key: 'docusign', model: 'DocuSign DocuSign', find: 'DocuSign', metric: 'User Subscription', consumers: 55, rights: 38, cost: 480, story: 'combined 40 rights vs 55: under by 15, biggest exposure', needsAllocations: true },
  { key: 'box', find: 'Box', metric: 'User Subscription', consumers: 111, rights: 120, cost: 300, story: 'over by 9: modest shelfware', needsAllocations: true },
  { key: 'autocad', find: 'AutoCAD', metric: 'Per Device', consumers: 6, rights: 10, cost: 2030, story: 'over by 4: small engineering pocket' },
];

const ui = (script, args) => {
  const r = spawnSync('node', [script, ...args.map(String)], { encoding: 'utf8', env: process.env });
  process.stdout.write((r.stdout ?? '').split('\n').filter(Boolean).map((l) => `        ${l}`).join('\n') + '\n');
  if (r.status !== 0) throw new Error(`${script} failed: ${(r.stderr ?? '').split('\n').find((l) => /Error/.test(l)) ?? r.status}`);
  return r.stdout;
};

await confirmInstance();
console.log(`152 build ${BUILD_VERSION} ${DRY_RUN ? 'DRY RUN' : 'LIVE'}; subscription ${START} to ${END}`);
const metrics = new Set((await query('samp_sw_license_metric', 'nameINPer User,Per Device,User Subscription', ['name'], 10)).map((m) => m.name));
for (const m of ['Per User', 'Per Device', 'User Subscription']) if (!metrics.has(m)) console.log(`FAIL    metric "${m}" not found`);

for (const l of LICENSES.filter((x) => !ONLY || x.key === ONLY)) {
  const models = await query('cmdb_software_product_model', `display_nameLIKE${l.find}`, ['sys_id', 'display_name'], 20);
  // whole-word match only ("Box" must not pick "Microsoft Customer Lockbox"); `model` pins the exact display name once known
  const word = new RegExp(`\\b${l.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  const pick = l.model ? models.filter((m) => m.display_name === l.model) : models.filter((m) => word.test(m.display_name));
  const existing = pick.length === 1 ? await query('alm_license', `software_model=${pick[0].sys_id}`, ['display_name', 'rights', 'license_metric', 'comments'], 20) : [];
  const ours = existing.filter((e) => e.comments.includes(`build:${BUILD_VERSION}`));
  const line = `${l.key.padEnd(13)} ${String(l.rights).padStart(3)} rights x $${l.cost} ${l.metric}, consumers ~${l.consumers}: ${l.story}`;
  if (ours.length) { counts.skipped++; console.log(`SKIP    ${line} (already built)`); continue; }
  if (pick.length !== 1) {
    console.log(`${DRY_RUN ? 'CHECK ' : 'FAIL  '}  ${line}\n        model: ${pick.length} candidates for "${l.find}": ${pick.map((m) => m.display_name).slice(0, 8).join(' | ') || 'none yet (created after 151 normalizes)'}`);
    if (!DRY_RUN) counts.failed++;
    continue;
  }
  const other = existing.length ? `; on this model already: ${existing.map((e) => `${e.rights} rights`).join(', ')}` : '';
  if (DRY_RUN) { counts.created++; console.log(`WOULD   ${line}\n        model "${pick[0].display_name}"${other}`); continue; }
  try {
    const out = ui('scripts/ui/sam-create-entitlement-ui.mjs', [pick[0].display_name, l.metric, l.rights, l.cost, '--type', 'Subscription', '--start', START, '--end', END]);
    const id = (out.match(/[0-9a-f]{32}/) ?? [])[0];
    if (!id) throw new Error('no sys_id printed by the UI driver');
    await update('alm_license', id, { comments: `${TAG};purpose:enterprise ${l.key};` });
    counts.created++; console.log(`CREATE  ${line} (${id})`);
  } catch (e) { counts.failed++; console.log(`FAIL    ${l.key}: ${e.message}`); }
}

// Verify (read-only): one tagged entitlement per product at this build, rights as planned.
const built = await query('alm_license', `commentsLIKEbuild:${BUILD_VERSION}`, ['comments', 'rights'], 50);
const miss = LICENSES.filter((l) => !built.some((b) => b.comments.includes(`purpose:enterprise ${l.key};`) && Number(b.rights) === l.rights));
printSummary(DRY_RUN ? `DRY (${built.length} built so far)` : miss.length ? `FAIL missing/wrong: ${miss.map((m) => m.key).join(', ')}` : 'PASS');
