// Picks allocation targets from records that already exist, so a build never needs the user to name one.
// Read-only. Deterministic: same instance state gives the same picks (ordered by name, then sys_id), so re-runs stay idempotent.
//
// Rules, in order:
//   users   1. users assigned to a device that has an install of the software model (they actually use it)
//           2. active users who are the assignee of any computer with a SAM install
//           3. active users with a department, by name
//   devices 1. CIs the software model is installed on (cmdb_sam_sw_install.installed_on)
//           2. computers with any SAM install
//           3. active cmdb_ci_computer, by name
//   groups  active groups that have members; the smallest group with at least 2 members, so a group allocation stays within the rights
// Each pick returns { sys_id, name, why } so the build can log how it chose.

import { query } from './servicenow.mjs';

const uniq = (rows, key) => [...new Map(rows.map((r) => [r[key], r])).values()];
const byName = (a, b) => (a.name ?? '').localeCompare(b.name ?? '') || a.sys_id.localeCompare(b.sys_id);

export async function pickUsers(softwareModelId, n) {
  const used = await query('cmdb_sam_sw_install', `norm_product.software_model=${softwareModelId}^assigned_toISNOTEMPTY`, ['assigned_to'], 500);
  const seen = new Set(); const out = [];
  const add = (rows, why) => { for (const u of rows) { if (out.length < n && !seen.has(u.sys_id)) { seen.add(u.sys_id); out.push({ sys_id: u.sys_id, name: u.name, why }); } } };
  const ids = uniq(used, 'assigned_to').map((r) => r.assigned_to);
  if (ids.length) add((await query('sys_user', `sys_idIN${ids.join(',')}^active=true`, ['sys_id', 'name'], 200)).sort(byName), 'uses a device with this software');
  if (out.length < n) {
    const any = uniq(await query('cmdb_sam_sw_install', 'assigned_toISNOTEMPTY', ['assigned_to'], 500), 'assigned_to').map((r) => r.assigned_to);
    if (any.length) add((await query('sys_user', `sys_idIN${any.join(',')}^active=true`, ['sys_id', 'name'], 200)).sort(byName), 'has a device with SAM installs');
  }
  if (out.length < n) add((await query('sys_user', 'active=true^departmentISNOTEMPTY', ['sys_id', 'name'], 200)).sort(byName), 'active user with a department');
  return out;
}

export async function pickDevices(softwareModelId, n) {
  const seen = new Set(); const out = [];
  const add = (rows, why) => { for (const d of rows) { if (out.length < n && !seen.has(d.sys_id)) { seen.add(d.sys_id); out.push({ sys_id: d.sys_id, name: d.name, why }); } } };
  const on = uniq(await query('cmdb_sam_sw_install', `norm_product.software_model=${softwareModelId}^installed_onISNOTEMPTY`, ['installed_on'], 500), 'installed_on').map((r) => r.installed_on);
  if (on.length) add((await query('cmdb_ci', `sys_idIN${on.join(',')}`, ['sys_id', 'name'], 200)).sort(byName), 'has this software installed');
  if (out.length < n) {
    const any = uniq(await query('cmdb_sam_sw_install', 'installed_onISNOTEMPTY', ['installed_on'], 500), 'installed_on').map((r) => r.installed_on);
    if (any.length) add((await query('cmdb_ci_computer', `sys_idIN${any.join(',')}`, ['sys_id', 'name'], 200)).sort(byName), 'computer with SAM installs');
  }
  if (out.length < n) add((await query('cmdb_ci_computer', 'operational_status=1', ['sys_id', 'name'], 200)).sort(byName), 'operational computer');
  return out;
}

export async function pickGroup() {
  const members = await query('sys_user_grmember', 'group.active=true^user.active=true', ['group', 'user'], 2000);
  const size = new Map();
  for (const m of members) size.set(m.group, (size.get(m.group) ?? 0) + 1);
  const ids = [...size].filter(([, c]) => c >= 2).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).map(([g]) => g).slice(0, 25);
  if (!ids.length) return null;
  const groups = await query('sys_user_group', `sys_idIN${ids.join(',')}`, ['sys_id', 'name'], 25);
  const g = ids.map((id) => groups.find((x) => x.sys_id === id)).find(Boolean);
  return g ? { sys_id: g.sys_id, name: g.name, members: size.get(g.sys_id), why: 'smallest active group with 2+ active members' } : null;
}
