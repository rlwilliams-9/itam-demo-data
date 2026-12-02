// 49-sam-jamf-tanium-probe: one-device probes of the Service Graph Connectors for Jamf (sn_jamf_integrate 2.15.0, Macs) and
// Tanium Atlas (sn_tanium_atlas 1.0.0, Windows). Same method as script 48: the connectors' data sources cannot run here
// (no Jamf Pro / Tanium tenant), so the JSON document each data source would load goes into the staging table's u_data field
// through the Import Set API; the connector's Robust Transform Engine definitions then identify the CI (IRE) and write
// cmdb_sam_sw_install. No UI button exists for loading a staging table; the Import Set API is the platform's own loader.
// Versions differ from the demo installs on purpose: an identical host + product + version updates the existing row in place
// (see reference/flows/SAM_SGC_connectors.md), a different version creates a second install from the new source.
//   Jamf:    new Mac (serial JAMFDEMO0001) with Adobe Acrobat Pro DC 24.005.20400, source SG-Jamf
//   Tanium:  existing ITD-LT-000017 (serial ITDLT000017) with Office Professional Plus 2021 16.0.14332.20300, source SG-TaniumAtlas
// Natural key: host serial + display name + discovery source; found installs are skipped.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/probes/49-sam-jamf-tanium-probe.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write

import { DRY_RUN, counts, query, post, confirmInstance, printSummary } from '../lib/servicenow.mjs';

const NOW_UTC = new Date().toISOString().replace('T', ' ').slice(0, 19);

const PROBES = [
  {
    label: 'Jamf Mac', table: 'sn_jamf_integrate_sg_jamf_computers', serial: 'JAMFDEMO0001', source: 'SG-Jamf', product: 'Adobe Acrobat Pro DC',
    data: {
      general: { instance_name: 'demo-jamf', id: '9001', name: 'ITD-MB-JAMF01', serial_number: 'JAMFDEMO0001', udid: '00000000-0000-0000-0000-JAMFDEMO0001', platform: 'Mac', mac_address: 'A4:83:E7:00:00:01', ip_address: '10.20.30.41', last_contact_time_utc: NOW_UTC, report_date_utc: NOW_UTC },
      hardware: { make: 'Apple', model: 'MacBook Pro (14-inch, 2023)', os_name: 'Mac OS X', os_version: '14.5', os_build: '23F79' },
      location: { username: 'luke.wilson', realname: 'Luke Wilson', email_address: 'luke.wilson@example.com' },
      software: { applications: [{ name: 'Adobe Acrobat Pro DC.app', version: '24.005.20400', path: '/Applications/Adobe Acrobat DC/Adobe Acrobat.app', bundle_id: 'com.adobe.Acrobat.Pro' }] },
    },
  },
  {
    label: 'Tanium Atlas Windows laptop', table: 'sg_tanium_atlas_hardware_software', serial: 'ITDLT000017', source: 'SG-TaniumAtlas', product: 'Microsoft Office',
    data: {
      node: {
        id: 'tanium-itd-lt-000017', connectionAlias: '0a0e40a747b18750c3738b40706d43aa', eidLastSeen: NOW_UTC, Manufacturer: 'Dell Inc.', Model: 'Latitude 7440', OperatingSystem: 'Windows 11 Enterprise', AssetOSVersion: '10.0.22631', EntityType: 'Computer', ProviderType: 'Tanium Client', OSPlatform: 'Windows', ComputerName: 'ITD-LT-000017', ComputerSerialNumber: 'ITDLT000017', DomainName: 'itd.example.com',
        AssetSIUInstalledProducts: [{ Name: 'Microsoft Office Professional Plus 2021', Version: '16.0.14332.20300', Vendor: 'Microsoft Corporation', nodeId: 'tanium-itd-lt-000017', nodeName: 'ITD-LT-000017' }],
        AssetInstalledApplications: [{ Name: 'Microsoft Office Professional Plus 2021', Version: '16.0.14332.20300', Vendor: 'Microsoft Corporation', nodeId: 'tanium-itd-lt-000017', nodeName: 'ITD-LT-000017', eidLastSeen: NOW_UTC }],
      },
    },
  },
];

const found = (p) => query('cmdb_sam_sw_install', `installed_on.serial_number=${p.serial}^display_nameLIKE${p.product}^discovery_source=${p.source}`, ['sys_id', 'display_name', 'version', 'publisher', 'active', 'discovery_source', 'primary_install'], 5);

async function apply() {
  for (const p of PROBES) {
    if ((await found(p)).length) { counts.skipped++; console.log(`skip  ${p.label}: install from ${p.source} already exists`); continue; }
    console.log(`${DRY_RUN ? 'would post' : 'posting'} ${p.label} -> ${p.table}: u_data ${JSON.stringify(p.data).slice(0, 220)}...`);
    if (DRY_RUN) { counts.created++; continue; }
    const res = await post(`/api/now/import/${p.table}`, { u_data: JSON.stringify(p.data) });
    console.log(`  response: ${JSON.stringify(res)}`);
    // RTE loads report status "error" / "Invalid table"; the outcome is the per-table counts in status_message.
    const bad = !Array.isArray(res) || res.some((r) => { try { const m = JSON.parse(r.status_message); return !Object.values(m).some((v) => v.inserted || v.updated) || Object.values(m).some((v) => v.partial || v.errors); } catch { return true; } });
    counts[bad ? 'failed' : 'created']++;
  }
}

async function verify() {
  if (DRY_RUN) return 'not run (dry run)';
  let ok = true;
  for (const p of PROBES) {
    const rows = await found(p);
    if (rows.length !== 1) ok = false;
    console.log(`${rows.length === 1 ? 'OK  ' : 'FAIL'}  ${p.label}: ${JSON.stringify(rows)}`);
  }
  return ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
await apply();
printSummary(await verify());
