// 34-sam-reclamation-rules: the reclamation rule a software asset manager would define (Reclamation Rules form) and the
// products it covers (samp_m2m_rule_product). Run order: after 33. Real flow: only the rule is written; reclamation candidates
// are created by the platform's monthly job "SAM - Identifying New Reclamation Candidates" (script 35 runs it on demand), never
// inserted here.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/34-sam-reclamation-rules.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag and natural key: reference/instance-notes/source_tag_convention.md (name prefix "ITD - "; rule name; rule + product)
// Expected result: manifests/software-asset-management.md

import { DRY_RUN, counts, query, insert, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.27.4';
const GROUP = 'Software'; // has members incl. Beth Anglin (the default approver); read 2026-10-27
const RULES = [
  { name: 'ITD - Reclaim installs unused for 90 days', threshold: '90', daysBefore: 14, notify: true,
    products: ['Acrobat', 'Photoshop', 'Visio', 'Project'] },
];
const READ = ['sys_id', 'name', 'applies_to', 'reclamation_type', 'last_activity_threshold', 'create_reclamation_candidate', 'notify_user', 'days_before_reclamation', 'assignment_group'];

// Products are the ones the platform normalized the demo installs to (read from the installs, not guessed by name).
async function productIds(names) {
  const out = [];
  for (const n of names) {
    const [i] = await query('cmdb_sam_sw_install', `instance_key=source:itam-demo-data^norm_product.prod_name=${n}`, ['norm_product', 'norm_product.prod_name'], 1);
    if (i) out.push({ sys_id: i.norm_product, prod_name: i['norm_product.prod_name'] });
  }
  return out;
}

async function build() {
  const [grp] = await query('sys_user_group', `name=${GROUP}`, ['sys_id'], 1);
  for (const r of RULES) {
    const [found] = await query('samp_sw_reclamation_rule', `name=${r.name}`, READ, 2);
    let ruleId = found?.sys_id;
    if (found) { counts.skipped++; console.log(`SKIP    rule ${r.name}: already present`); }
    else {
      console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  rule ${r.name} (Installed Software, last used ${r.threshold} days, notify ${r.notify}, ${r.daysBefore} days before reclamation, group ${GROUP})`);
      if (!DRY_RUN) {
        try {
          const row = await insert('samp_sw_reclamation_rule', {
            name: r.name, applies_to: 'Installed Software', reclamation_type: 'last_used_date', last_activity_threshold: r.threshold,
            create_reclamation_candidate: true, notify_user: r.notify, days_before_reclamation: r.daysBefore, assignment_group: grp.sys_id,
          });
          ruleId = row.sys_id; counts.created++;
        } catch (e) { counts.failed++; console.log(`FAIL    rule ${r.name}: ${e.message}`); continue; }
      } else counts.created++;
    }
    for (const p of await productIds(r.products)) {
      const have = ruleId ? await query('samp_m2m_rule_product', `reclamation_rule=${ruleId}^software_product=${p.sys_id}`, ['sys_id'], 1) : [];
      if (have.length) { counts.skipped++; console.log(`SKIP    ${r.name} + ${p.prod_name}: already linked`); continue; }
      console.log(`${DRY_RUN ? 'WOULD LINK ' : 'LINK '}   ${r.name} + ${p.prod_name}`);
      if (DRY_RUN) { counts.created++; continue; }
      try { await insert('samp_m2m_rule_product', { reclamation_rule: ruleId, software_product: p.sys_id }); counts.created++; }
      catch (e) { counts.failed++; console.log(`FAIL    link ${p.prod_name}: ${e.message}`); }
    }
  }
}

async function verify() {
  let ok = true;
  for (const r of RULES) {
    const [row] = await query('samp_sw_reclamation_rule', `name=${r.name}`, READ, 2);
    const links = row ? await query('samp_m2m_rule_product', `reclamation_rule=${row.sys_id}`, ['software_product'], 20) : [];
    const good = row && row.last_activity_threshold === r.threshold && row.applies_to.toLowerCase() === 'installed software' && Number(row.days_before_reclamation) === r.daysBefore && links.length === r.products.length;
    if (!good && !DRY_RUN) ok = false;
    console.log(`${DRY_RUN ? 'DRY ' : good ? 'OK  ' : 'FAIL'}    ${r.name}: ${row ? `${row.applies_to}, ${row.reclamation_type}, ${row.last_activity_threshold} days, notify ${row.notify_user}, create candidates ${row.create_reclamation_candidate}, ${links.length}/${r.products.length} products` : 'not found'}`);
  }
  return DRY_RUN ? 'DRY RUN (nothing to compare yet)' : ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
console.log(`Build ${BUILD_VERSION}`);
await build();
printSummary(await verify());
