// 36-sam-reclamation-candidates: creates reclamation candidates the way a software asset manager does on the Reclamation Candidate
// form: pick the stale install, its product and user, a justification, the rule and group. Run order: after 34 (needs the rule).
// Why by hand: the monthly job "SAM - Identifying New Reclamation Candidates" completed on rlwap4 with 0 candidates even with the
// rule, 86 installs and 86 usage rows (usage was not consumed: samp_sw_usage stayed empty after "SAM - Update Software Usage"
// and the class SAMPUdateUsageUtils; cause UNVERIFIED, see reference/instance-notes/rlwap4_sam_baseline.md). Candidates can also
// be created by users (SAM_flows.md "Candidate lifecycle context").
// Real flow: `state` is NOT written. The platform's rules set it on insert (10 Attention Required if validation fails, else 11 Ready
// via "Set state ready when qualify"), and fill the install-related fields and the install m2m row. The reclamation flow does not
// start: it starts only when a user acts on a Ready candidate (state 12 or 14); that is the job of the UI ladder.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/36-sam-reclamation-candidates.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Natural key: software_install. Tag: task description (source tag). Expected result: manifests/software-asset-management.md

import { DRY_RUN, counts, query, insert, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.27.6';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const RULE = 'ITD - Reclaim installs unused for 90 days';
const GROUP = 'Software';
// product display name on the install -> how many of its stalest installs become candidates
const PLAN = [['Adobe Acrobat Pro DC', 4], ['Adobe Photoshop 2025', 3], ['Microsoft Visio Professional 2021', 1]];
const READ = ['sys_id', 'number', 'state', 'software_install', 'product', 'user', 'justification', 'applies_to', 'days_before_reclamation', 'notify_user', 'assignment_group', 'reclamation_rule', 'description', 'name'];
const STALE_BEFORE_DAYS = 90;

const cutoff = () => { const t = new Date(); t.setUTCDate(t.getUTCDate() - STALE_BEFORE_DAYS); return t.toISOString().slice(0, 10); };

async function picks() {
  const out = [];
  for (const [name, n] of PLAN) {
    const rows = await query('cmdb_sam_sw_install', `instance_key=${SOURCE_PREFIX}^display_name=${name}^last_used<${cutoff()}^assigned_toISNOTEMPTY^ORDERBYlast_used`,
      ['sys_id', 'display_name', 'installed_on.name', 'norm_product', 'norm_publisher', 'assigned_to', 'last_used'], n);
    out.push(...rows);
  }
  return out;
}

async function build() {
  const [rule] = await query('samp_sw_reclamation_rule', `name=${RULE}`, ['sys_id'], 1);
  const [grp] = await query('sys_user_group', `name=${GROUP}`, ['sys_id'], 1);
  if (!rule || !grp) { counts.failed++; console.log(`FAIL    rule or group missing (run 34 first)`); return; }
  for (const i of await picks()) {
    const label = `${i.display_name} on ${i['installed_on.name']} (last used ${i.last_used})`;
    // A walked candidate (closed or canceled) loses the install link on its own row, but the install m2m row stays: check both.
    let [found] = await query('samp_sw_reclamation_candidate', `software_install=${i.sys_id}`, READ, 2);
    if (!found) {
      const [link] = await query('samp_m2m_candidate_install', `software_install=${i.sys_id}`, ['reclamation_candidate.number'], 1);
      if (link) found = { number: link['reclamation_candidate.number'] };
    }
    if (found) { counts.skipped++; console.log(`SKIP    ${label}: candidate ${found.number} exists`); continue; }
    console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  candidate for ${label}`);
    if (DRY_RUN) { counts.created++; continue; }
    try {
      await insert('samp_sw_reclamation_candidate', {
        applies_to: 'installed_software', software_install: i.sys_id, product: i.norm_product, publisher: i.norm_publisher, user: i.assigned_to,
        justification: 'low_usage', reclamation_rule: rule.sys_id, assignment_group: grp.sys_id, days_before_reclamation: 14, notify_user: true,
        short_description: `Reclaim ${i.display_name} from ${i['installed_on.name']}: not used since ${i.last_used}`, description: TAG,
      });
      counts.created++;
    } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
  }
}

// Read-only. Checks each candidate exists and has its install m2m row; reports the states (set by the platform, never by this script).
async function verify() {
  const want = PLAN.reduce((s, [, n]) => s + n, 0);
  const rows = await query('samp_sw_reclamation_candidate', `descriptionSTARTSWITH${SOURCE_PREFIX}`, READ, 100);
  const states = {};
  rows.forEach((r) => { states[r.state] = (states[r.state] || 0) + 1; });
  let m2m = 0;
  for (const r of rows) m2m += (await query('samp_m2m_candidate_install', `reclamation_candidate=${r.sys_id}`, ['sys_id'], 2)).length > 0 ? 1 : 0;
  // After a ladder walk (reference/flows/SAM_stage_ladders.md) some candidates are legitimately in 12-18; only the count and the m2m rows are checked.
  const ok = rows.length === want && m2m === rows.length;
  console.log(`${DRY_RUN ? 'DRY ' : ok ? 'OK  ' : 'FAIL'}    ${rows.length}/${want} candidates, states ${JSON.stringify(states)} (platform-set), ${m2m} with install m2m row`);
  return DRY_RUN ? 'DRY RUN (nothing to compare yet)' : ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
console.log(`Build ${BUILD_VERSION}`);
await build();
printSummary(await verify());
