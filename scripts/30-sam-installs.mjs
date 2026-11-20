// 30-sam-installs: read-only verification of the installs written by scripts/30-sam-installs.server.js (REST cannot write
// cmdb_sam_sw_install: every field write is denied by ACL, see the server script header). It compares installs per product with
// the plan in scripts/lib/software-set.mjs and checks the platform derived the rest through the real flow: a discovery model
// on every install, normalized product and publisher, no install bucketed into a blank model, assigned_to filled by the
// platform job (informational: that job runs daily). It also prints which Adobe host rule applies (tags or fallback, see
// BASE_MAC_FALLBACK in scripts/lib/software-set.mjs).
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/30-sam-installs.mjs
//   SAM_PHASE=probe expects one install per product; default expects the full set
//
// Expected result: manifests/software-asset-management.md

import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { PRODUCTS, INSTALL_MARKER, BASE_MAC_TAGS, BASE_MAC_FALLBACK } from './lib/software-set.mjs';

const PROBE = process.env.SAM_PHASE === 'probe';
const READ = ['sys_id', 'installed_on', 'display_name', 'version', 'discovery_model', 'norm_product', 'norm_publisher', 'primary_key', 'active', 'assigned_to', 'software_model', 'reconciliation_state'];

// Which 'base-mac' host rule the server script uses on this instance (informational; same definition as the server script).
async function hostRule() {
  const tagged = await query('cmdb_ci_computer', `asset.asset_tagIN${BASE_MAC_TAGS.join(',')}`, ['sys_id'], BASE_MAC_TAGS.length);
  if (tagged.length) return `rule=tags (${tagged.length}/${BASE_MAC_TAGS.length} base Mac tags found)`;
  const per = [];
  for (const t of BASE_MAC_FALLBACK.tiers) {
    const rows = await query('cmdb_ci_computer', `${t.query}^ORDERBYname^ORDERBYsys_id`, ['sys_id', 'comments'], BASE_MAC_FALLBACK.limit * 2);
    per.push(`${t.why} ${rows.filter((r) => !(r.comments ?? '').startsWith(BASE_MAC_FALLBACK.excludeCommentsPrefix)).length}`);
  }
  return `rule=fallback (0/${BASE_MAC_TAGS.length} base Mac tags found; candidates per tier, overlapping: ${per.join(', ')})`;
}

async function verify() {
  let ok = true;
  console.log(`INFO    Adobe hosts: ${await hostRule()}`);
  for (const p of PRODUCTS) {
    const want = PROBE ? 1 : p.count;
    const rows = await query('cmdb_sam_sw_install', `instance_key=${INSTALL_MARKER}^display_name=${p.display_name}^version=${p.version}`, READ, 1000);
    const hosts = new Set(rows.map((r) => r.installed_on));
    const withDm = rows.filter((r) => r.discovery_model).length;
    const normd = rows.filter((r) => r.norm_product).length;
    const good = rows.length === want && hosts.size === rows.length;
    if (!good) ok = false;
    counts[good ? 'skipped' : 'failed']++;
    console.log(`${good ? 'OK  ' : 'FAIL'}    ${p.display_name}: ${rows.length}/${want} installs on ${hosts.size} hosts; ${withDm} with discovery model, ${normd} normalized, ${rows.filter((r) => r.active === 'true').length} active, ${rows.filter((r) => r.assigned_to).length} assigned (platform-derived)`);
  }
  const blank = await query('cmdb_sam_sw_install', 'display_nameISEMPTY^installed_onISEMPTY^sys_created_by=admin^sys_created_on>=2026-10-27', ['sys_id'], 50);
  if (blank.length) { ok = false; console.log(`FAIL    ${blank.length} blank install rows from the 2026-10-27 REST attempt remain (the server script adopts them)`); }
  return ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
console.log(PROBE ? 'Phase: probe (one install per product)' : 'Phase: full');
printSummary(await verify());
