// 51-sam-sccm-windows-laptop: repeat of script 48 on a Windows laptop (48 hit an Apple MacBook by mistake; see rlwap4_os_inventory.md).
// Also puts the MacBook's discovery source back to SNAssetManagement (the SCCM run had set SG-SCCM on it; its OS is fixed by script 50).
// Original header of 48 follows. one-device probe of the Service Graph Connector for Microsoft SCCM (sn_sccm_integrate 3.9.0).
// The connector's JDBC data sources cannot run here (no SCCM database, no MID server), so the rows a data source would load into
// its import-set staging tables are posted to the Import Set API instead. Everything after that is the connector's own flow:
// the staging insert starts the Robust Transform Engine definitions "SG-SCCM Computer Identity" (identifies the existing computer
// by serial number through IRE, discovery source SG-SCCM) and "SG-SCCM Software" (entity mapping "SCCM Software Temp to Sam"
// writes cmdb_sam_sw_install: display_name, version, publisher, install_date, discovery_source, installed_on).
// Real flow caveat: no UI button exists for loading a staging table; the Import Set API is the platform's own loader (same as
// "Load data" on the data source). Say so in any doc that uses this. Nothing computed is written by us.
// Natural key: staging rows are found by u_resourceid and skipped on re-run. Order: identity row first, then software row.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/probes/48-sam-sccm-sgc-probe.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write

import { DRY_RUN, counts, query, post, update, confirmInstance, printSummary } from '../lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.28.2';
const IDENTITY_TABLE = 'sn_sccm_integrate_sccm_2019_computer_id';
const SOFTWARE_TABLE = 'sn_sccm_integrate_sccm2019_software';
const RESOURCE_ID = '99000090';
const HOST = { name: 'ITDDP0090 - Dell Pro 14', serial: 'ITDDP0090' };
const INSTALL = { publisher: 'Microsoft Corporation', display_name: 'Microsoft Project Professional 2021', version: '16.0.14332.20300', install_date: '2026-08-14 09:00:00.000' };
const NOW = new Date().toISOString().replace('T', ' ').slice(0, 19) + '.000';

const identityRow = { u_resourceid: RESOURCE_ID, u_name: HOST.name, u_systemserialnumber: HOST.serial, u_biosserialnumber: HOST.serial, u_caption: 'Microsoft Windows 11 Enterprise', u_version: '10.0.26100', u_lasthwscan: NOW };
const softwareRow = { u_resourceid: RESOURCE_ID, u_displayname: INSTALL.display_name, u_version: INSTALL.version, u_publisher: INSTALL.publisher, u_installdate: INSTALL.install_date, u_lasthwscan: NOW, u_prodid: 'PRJPRO2021', u_groupid: 'project-pro-2021', u_revisionid: '1', u_artimestamp: NOW };

const installs = () => query('cmdb_sam_sw_install', `installed_on.serial_number=${HOST.serial}^display_name=${INSTALL.display_name}^discovery_source=SG-SCCM`, ['sys_id', 'active', 'discovery_source', 'primary_install', 'source_native_key'], 5);

async function load(table, row, label) {
  const seen = await query(table, `u_resourceid=${RESOURCE_ID}`, ['sys_id'], 1);
  if (seen.length) { counts.skipped++; console.log(`skip  ${label}: staging row for resource ${RESOURCE_ID} exists`); return true; }
  console.log(`${DRY_RUN ? 'would post' : 'posting'} ${label} -> ${table}: ${JSON.stringify(row)}`);
  if (DRY_RUN) { counts.created++; return true; }
  const res = await post(`/api/now/import/${table}`, row);
  console.log(`  response: ${JSON.stringify(res)}`);
  // RTE-based loads report status "error" / "Invalid table" (no classic transform map) but put the real outcome, counts per
  // target table, in status_message. Success = a parsable count message.
  const bad = !Array.isArray(res) || res.some((r) => { try { return !Object.keys(JSON.parse(r.status_message)).length; } catch { return r.status !== 'inserted' && r.status !== 'updated'; } });
  if (bad) { counts.failed++; return false; }
  counts.created++;
  return true;
}

async function restoreMacBook() {
  const mb = await query('cmdb_ci_computer', 'asset_tag=ITD-HW-000016', ['sys_id', 'discovery_source'], 1);
  if (mb[0]?.discovery_source !== 'SG-SCCM') { counts.skipped++; return; }
  console.log(`${DRY_RUN ? 'would set' : 'set'} ITD-HW-000016 discovery_source SG-SCCM -> SNAssetManagement`);
  if (!DRY_RUN) await update('cmdb_ci_computer', mb[0].sys_id, { discovery_source: 'SNAssetManagement' });
  counts.updated++;
}

async function apply() {
  await restoreMacBook();
  const hosts = await query('cmdb_ci_computer', `serial_number=${HOST.serial}`, ['sys_id', 'name', 'discovery_source'], 2);
  if (hosts.length !== 1) { counts.failed++; console.log(`FAIL  host lookup: ${JSON.stringify(hosts)}`); return; }
  console.log(`host ${hosts[0].name}, discovery_source now ${hosts[0].discovery_source}`);
  if (await load(IDENTITY_TABLE, identityRow, 'computer identity')) await load(SOFTWARE_TABLE, softwareRow, 'software');
}

async function verify() {
  if (DRY_RUN) return 'not run (dry run)';
  const rows = await installs();
  rows.forEach((r) => console.log(`install ${r.sys_id}: source ${r.discovery_source}, active ${r.active}, primary ${r.primary_install || '-'}`));
  const ci = await query('cmdb_ci_computer', `serial_number=${HOST.serial}`, ['name', 'discovery_source', 'sys_class_name'], 2);
  console.log(`host after: ${JSON.stringify(ci)}`);
  return rows.length === 1 ? 'PASS' : `FAIL (${rows.length} SG-SCCM installs; check the import set rows and RTE logs)`;
}

await confirmInstance();
await apply();
printSummary(await verify());
