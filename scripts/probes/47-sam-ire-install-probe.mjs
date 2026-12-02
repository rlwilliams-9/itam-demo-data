// 47-sam-ire-install-probe: one-CI probe of the third-party install route. Sends what a discovery tool such as BigFix Inventory
// would send to the Identification and Reconciliation (IRE) REST API: the computer CI (identified by serial number, class given
// so it is not reclassified) plus one software install on it. Needs com.snc.samp.ire.datasource.integration = true (script 46).
// Real flow: the install values are raw (publisher, display name, version, install date); the platform builds the primary key,
// discovery model, normalization and, because the same product was already reported by source "ServiceNow", the duplicate
// handling (job "SAM - Deduplicate Install Table"). Nothing computed is written. The payload shape is UNVERIFIED until this runs;
// the result is recorded in reference/tables/SAM_Discovery_Sources_and_Installs.md.
// Natural key: host + display name + version + data source; a re-run finds the install and skips.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/probes/47-sam-ire-install-probe.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write

import { DRY_RUN, counts, query, post, confirmInstance, printSummary } from '../lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.28.1';
const SOURCE = 'BigFix Inventory';
const HOST = { className: 'cmdb_ci_computer', serial_number: 'ITDLT000016' };
const INSTALL = { publisher: 'Microsoft Corporation', display_name: 'Microsoft Visio Professional 2021', version: '16.0.14332.20255', install_date: '2026-06-05 09:00:00' };

const payload = {
  items: [
    { className: HOST.className, values: { serial_number: HOST.serial_number } },
    { className: 'cmdb_sam_sw_install', values: { ...INSTALL, discovery_source: SOURCE, instance_key: 'source:itam-demo-data' } },
  ],
  relations: [{ parent: 0, child: 1, type: 'Installed on::Installs' }],
};

const installs = () => query('cmdb_sam_sw_install', `installed_on.serial_number=${HOST.serial_number}^display_name=${INSTALL.display_name}^discovery_source=${SOURCE}`, ['sys_id', 'active', 'discovery_source', 'primary_install'], 5);

async function apply() {
  const props = await query('sys_properties', 'name=com.snc.samp.ire.datasource.integration', ['value'], 1);
  if (props[0]?.value !== 'true') { counts.failed++; console.log('FAIL  IRE property is not true'); return; }
  const hosts = await query('cmdb_ci', `serial_number=${HOST.serial_number}`, ['sys_id', 'name', 'sys_class_name'], 2);
  if (hosts.length !== 1 || hosts[0].sys_class_name !== HOST.className) { counts.failed++; console.log(`FAIL  host lookup: ${JSON.stringify(hosts)}`); return; }
  if ((await installs()).length) { counts.skipped++; console.log(`skip  ${hosts[0].name}: install from ${SOURCE} already exists`); return; }
  console.log(`${DRY_RUN ? 'would send' : 'sending'} to /api/now/identifyreconcile?sysparm_data_source=${SOURCE} for ${hosts[0].name}:\n${JSON.stringify(payload, null, 2)}`);
  if (DRY_RUN) { counts.created++; return; }
  const res = await post(`/api/now/identifyreconcile?sysparm_data_source=${encodeURIComponent(SOURCE)}`, payload);
  console.log(`IRE response: ${JSON.stringify(res)}`);
  if (res.hasError) { counts.failed++; return; }
  counts.created++;
}

async function verify() {
  if (DRY_RUN) return 'not run (dry run)';
  const rows = await installs();
  rows.forEach((r) => console.log(`install ${r.sys_id}: source ${r.discovery_source}, active ${r.active}, primary ${r.primary_install || '-'}`));
  return rows.length === 1 ? 'PASS' : `FAIL (${rows.length} installs from ${SOURCE}; see IRE response above)`;
}

await confirmInstance();
await apply();
printSummary(await verify());
