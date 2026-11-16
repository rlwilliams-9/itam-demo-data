// 52-sam-os-verify: read-only verification of scripts 50 and 51 against the instance (manifests/software-asset-management.md).
// Checks: no Apple computer shows a Windows OS and no non-Apple shows a Mac OS; no demo CI (asset tag ITD-HW-*) lacks an OS except the
// Windows Server scenario hosts; no Microsoft install on an Apple host; the three moved installs sit on Windows laptops with a usage row each;
// the stale Visio install has a reclamation candidate (re-created by the platform job); the SCCM installs belong to a Windows laptop.
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/52-sam-os-verify.mjs
import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';

let ok = true;
const check = (good, text) => { if (!good) ok = false; counts[good ? 'skipped' : 'failed']++; console.log(`${good ? 'OK  ' : 'FAIL'}  ${text}`); };

async function verify() {
  const all = await query('cmdb_ci_computer', '', ['name', 'asset_tag', 'sys_class_name', 'manufacturer.name', 'os'], 10000);
  const apple = (r) => /apple/i.test(r['manufacturer.name']);
  const win = all.filter((r) => apple(r) && /windows/i.test(r.os));
  const mac = all.filter((r) => !apple(r) && /mac|os\s?x/i.test(r.os));
  check(!win.length && !mac.length, `OS matches make: ${win.length} Apple with Windows, ${mac.length} non-Apple with a Mac OS`);
  const blank = all.filter((r) => /^ITD-HW/.test(r.asset_tag) && !r.os && !['cmdb_ci_win_server'].includes(r.sys_class_name));
  check(!blank.length, `demo CIs without an OS: ${blank.length}${blank.length ? ' (' + blank.slice(0, 5).map((r) => r.name).join(', ') + ')' : ''}`);
  const msOnApple = await query('cmdb_sam_sw_install', 'installed_on.manufacturer.name=Apple^publisherLIKEMicrosoft', ['display_name', 'installed_on.name'], 50);
  check(!msOnApple.length, `Microsoft installs on Apple hosts: ${msOnApple.length}`);
  for (const [tag, product] of [['ITD-HW-000088', 'Office'], ['ITD-HW-000088', 'Visio'], ['ITD-HW-000089', 'Office']]) {
    const i = await query('cmdb_sam_sw_install', `installed_on.asset_tag=${tag}^display_nameLIKE${product}^active=true`, ['sys_id', 'installed_on', 'norm_product', 'last_used', 'software_model.name'], 2);
    const u = i[0] ? await query('samp_sw_usage', `configuration_item=${i[0].installed_on}^norm_product=${i[0].norm_product}`, ['sys_id'], 2) : [];
    check(i.length === 1 && u.length === 1, `${product} on ${tag}: ${i.length} active install(s), ${u.length} usage row(s), model ${i[0]?.['software_model.name'] || 'not set yet'}`);
  }
  const visio = await query('cmdb_sam_sw_install', 'installed_on.asset_tag=ITD-HW-000088^display_nameLIKEVisio', ['sys_id'], 1);
  const cand = visio[0] ? await query('samp_m2m_candidate_install', `software_install=${visio[0].sys_id}`, ['reclamation_candidate.number', 'reclamation_candidate.state'], 3) : [];
  check(cand.length >= 1, `reclamation candidate for the moved stale Visio: ${cand.map((c) => `${c['reclamation_candidate.number']} state ${c['reclamation_candidate.state']}`).join(', ') || 'none yet (job may not have created it)'}`);
  const sccm = await query('cmdb_sam_sw_install', 'discovery_source=SG-SCCM', ['display_name', 'installed_on.name', 'installed_on.manufacturer.name'], 20);
  check(sccm.length > 0 && sccm.every((s) => !/apple/i.test(s['installed_on.manufacturer.name'])), `SG-SCCM installs: ${sccm.map((s) => `${s.display_name} on ${s['installed_on.name']}`).join('; ')}`);
  return ok ? 'PASS' : 'FAIL (see above)';
}
await confirmInstance();
printSummary(await verify());
