// 154-sam-enterprise-allocations: allocates the User Subscription entitlements of the enterprise set (script 152) to users, THROUGH THE
// REAL FLOW: one "User Allocations" form submit per user (scripts/ui/sam-allocate-user-license-ui.mjs), as a SAM admin does. User
// Subscription consumption comes only from allocations (or a subscription integration), never from installs, so this is what puts
// these products in position. Nothing computed is written; the platform updates Allocations available.
//
// Who (deterministic, ordered by user_name):
//   installed SaaS (zoom, box, slack, creativecloud): the users assigned to the devices that carry this product's tagged installs
//     (script 151), i.e. the people who actually use it;
//   browser-only SaaS (salesforce, docusign): active US users of the departments in DEPTS, in order.
// Capped at the entitlement's Allocations available: an allocation cannot exceed the rights, so where users > rights (Slack 56 for
// 40, DocuSign 55 for 38) the rest are logged as "no seat", which is the under-licensed demand the story shows.
// Idempotent: users already allocated on the entitlement are skipped.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; export PLAYWRIGHT_MODULE_DIR=<node_modules with playwright 1.64.1>
//   a headed Chromium the user signed in to on PW_CDP (default http://localhost:9222)
//   node scripts/154-sam-enterprise-allocations.mjs                      plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> [ONLY=<key>] [MAX=<n per key>] node scripts/154-sam-enterprise-allocations.mjs

import { spawnSync } from 'node:child_process';
import { DRY_RUN, counts, query as rawQuery, confirmInstance, printSummary } from './lib/servicenow.mjs';

// A long run (about 2 hours) met a dropped connection on a REST read (2026-12-07, "fetch failed: other side closed"); retry reads.
const query = async (...a) => { for (let i = 1; ; i++) { try { return await rawQuery(...a); } catch (e) { if (i >= 4) throw e; await new Promise((r) => setTimeout(r, 5000 * i)); } } };

const BUILD_VERSION = 'sam-2026.12.07.4'; // allocations carry no tag field; found through the tagged entitlement (source_tag_convention.md)
const ENT_BUILD = 'sam-2026.12.07.2';
const ONLY = process.env.ONLY?.toLowerCase();
const MAX = Number(process.env.MAX ?? 0);
const PLAN = [
  { key: 'creativecloud', install: 'Adobe Creative Cloud' },
  { key: 'salesforce', depts: [['Sales', -1], ['Customer Support', 4]] },
  { key: 'docusign', depts: [['Sales', -1], ['HR', -1], ['Finance', -1]] },
  { key: 'slack', install: 'Slack' },
  { key: 'box', install: 'Box' },
  { key: 'zoom', install: 'Zoom Workplace (64-bit)' },
];

await confirmInstance();
console.log(`154 build ${BUILD_VERSION} ${DRY_RUN ? 'DRY RUN' : 'LIVE'}`);
const us = await query('sys_user', 'active=true^location.country=USA^ORDERBYuser_name', ['sys_id', 'user_name', 'department.name'], 500);
const results = [];
for (const p of PLAN.filter((x) => !ONLY || x.key === ONLY)) {
  const [lic] = await query('alm_license', `commentsLIKEbuild:${ENT_BUILD};purpose:enterprise ${p.key};`, ['sys_id', 'display_name', 'rights', 'allocations_available'], 2);
  if (!lic) { counts.failed++; console.log(`FAIL    ${p.key}: entitlement from script 152 not found`); continue; }
  let users;
  if (p.install) {
    const rows = await query('cmdb_sam_sw_install', `display_name=${p.install}^instance_key=source:itam-demo-data`, ['installed_on.assigned_to'], 1000);
    const ids = new Set(rows.map((r) => r['installed_on.assigned_to']).filter(Boolean));
    users = us.filter((u) => ids.has(u.sys_id));
  } else {
    users = p.depts.flatMap(([d, n]) => { const pool = us.filter((u) => u['department.name'] === d); return n < 0 ? pool : pool.slice(0, n); });
  }
  const have = new Set((await query('alm_entitlement_user', `licensed_by=${lic.sys_id}`, ['assigned_to'], 1000)).map((r) => r.assigned_to));
  let avail = Number(lic.allocations_available);
  const todo = users.filter((u) => !have.has(u.sys_id));
  const fit = todo.slice(0, Math.max(0, avail));
  const noSeat = todo.length - fit.length;
  const run = MAX ? fit.slice(0, MAX) : fit;
  console.log(`${p.key.padEnd(13)} ${lic.display_name}: rights ${lic.rights}, available ${avail}, users ${users.length}, already ${users.length - todo.length}, to allocate ${fit.length}${noSeat ? `, no seat ${noSeat}` : ''}${MAX ? ` (this run ${run.length})` : ''}`);
  for (const u of run) {
    if (DRY_RUN) { counts.created++; continue; }
    const r = spawnSync('node', ['scripts/ui/sam-allocate-user-license-ui.mjs', lic.sys_id, u.sys_id, '1'], { encoding: 'utf8', env: process.env });
    if (r.status === 0) counts.created++;
    else { counts.failed++; console.log(`FAIL    ${p.key} ${u.user_name}: ${(r.stderr ?? '').split('\n').find((l) => /Error/.test(l)) ?? r.status}`); }
  }
  results.push({ p, lic, users });
}

// Verify (read-only): allocations on each entitlement = min(users, rights); available = rights - allocated.
const bad = [];
for (const { p, lic, users } of results) {
  const rows = await query('alm_entitlement_user', `licensed_by=${lic.sys_id}`, ['quantity'], 1000);
  const [now] = await query('alm_license', `sys_id=${lic.sys_id}`, ['allocations_available'], 1);
  const used = rows.reduce((s, r) => s + Number(r.quantity || 1), 0);
  const want = Math.min(users.length, Number(lic.rights));
  console.log(`verify  ${p.key}: allocated ${used} of ${want} wanted, available ${now.allocations_available}`);
  if (used !== want || Number(now.allocations_available) !== Number(lic.rights) - used) bad.push(p.key);
}
printSummary(DRY_RUN ? 'DRY' : bad.length ? `FAIL ${bad.join(', ')}` : 'PASS');
