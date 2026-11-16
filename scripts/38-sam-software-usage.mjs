// 38-sam-software-usage: read-only verification of script 38 and of what the platform built from it. Checks one samp_sw_usage row per demo
// install (host + product), last-used dates agree with the install, and that the reclamation job's candidates exist for every stale install
// (older than the rule's 90 days): one candidate per stale install, from either the job or script 36, none duplicated.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/38-sam-software-usage.mjs
// Expected result: manifests/software-asset-management.md
import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { INSTALL_MARKER } from './lib/software-set.mjs';

async function verify() {
  let ok = true;
  const installs = await query('cmdb_sam_sw_install', `instance_key=${INSTALL_MARKER}`, ['sys_id', 'installed_on', 'norm_product', 'last_used', 'display_name'], 500);
  const usage = await query('samp_sw_usage', '', ['configuration_item', 'norm_product', 'last_used_time', 'reclamation_type'], 1000);
  const byKey = new Map(usage.map((u) => [`${u.configuration_item}|${u.norm_product}`, u]));
  const missing = installs.filter((i) => !byKey.has(`${i.installed_on}|${i.norm_product}`));
  const wrongDate = installs.filter((i) => { const u = byKey.get(`${i.installed_on}|${i.norm_product}`); return u && !u.last_used_time.startsWith(i.last_used); });
  if (missing.length || wrongDate.length || usage.length < installs.length) ok = false;
  console.log(`${missing.length || wrongDate.length ? 'FAIL' : 'OK  '}    usage: ${usage.length} rows for ${installs.length} installs, ${missing.length} installs without usage, ${wrongDate.length} with a different last-used date`);
  const cutoff = new Date(); cutoff.setUTCDate(cutoff.getUTCDate() - 90);
  const stale = installs.filter((i) => new Date(`${i.last_used}T00:00:00Z`) < cutoff);
  const links = await query('samp_m2m_candidate_install', '', ['software_install', 'reclamation_candidate'], 1000);
  const perInstall = new Map();
  links.forEach((l) => perInstall.set(l.software_install, (perInstall.get(l.software_install) ?? 0) + 1));
  const uncovered = stale.filter((i) => !perInstall.has(i.sys_id));
  const dup = stale.filter((i) => (perInstall.get(i.sys_id) ?? 0) > 1);
  if (uncovered.length || dup.length) ok = false;
  console.log(`${uncovered.length || dup.length ? 'FAIL' : 'OK  '}    reclamation: ${stale.length} stale installs, ${uncovered.length} without a candidate, ${dup.length} with more than one`);
  counts[ok ? 'skipped' : 'failed']++;
  return ok ? 'PASS' : 'FAIL (see above)';
}
await confirmInstance();
printSummary(await verify());
