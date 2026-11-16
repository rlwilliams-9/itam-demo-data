Instance release: Australia patch 5a | Plugin versions: sn_sccm_integrate 3.9.0, sn_tanium_integ 1.10.2, sn_tanium_endpoint 1.1.1, sn_tanium_atlas 1.0.0, sn_sgc_central 2.6.0 | Verified: 2026-10-28 (rlwap4; SCCM run live, Tanium read-only)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# Service Graph Connectors that feed SAM installs (SCCM, Tanium)

Installed on rlwap4 on 2026-10-28. Okta Spoke 4.8.3 and Entra ID Spoke 4.8.2 are installed but were not examined here.

## How installs get written (read on rlwap4)

- A connector is a set of **data sources** (SCCM: 15 JDBC; Tanium: CUSTOM script sources) that load **import-set staging tables**. Scheduled imports (`sysauto`, class `scheduled_import_set`) run them; most are active, a few (SCCM Software Edition, SAMP Usage, Software Last Used, Computer Identity) are inactive by default. JDBC sources need an SCCM database and a MID server; Tanium needs a token (token-refresh jobs are active).
- Staging tables are not run through classic transform maps for hardware/software. They run **Robust Transform Engine (RTE)** definitions (`sys_rte_eb_definition`): staging row -> temp entity -> entity mappings (`sys_rte_eb_entity_mapping`) -> target tables, identifying CIs through IRE.
- The mappings that write `cmdb_sam_sw_install` (conditional on `com.snc.sams` / `com.snc.software_asset_management` being active):
  - SCCM: "SCCM Software Temp to Sam" (definition SG-SCCM Software; fields install_date, discovery_source, publisher, installed_on, revision, prod_id, display_name, version, source_native_key) and "SCCM Computer Temp to SAM Software" (definition SG-SCCM Computer Identity; writes the OS as an install when `caption` is present).
  - Tanium: "...ToSoftware Installation 1" in Atlas, Atlas Endpoints and the classic Tanium definition (installed products per node; needs Name, Version, nodeId).
- Only transform map targeting installs: "Update software install with edition" (SCCM Software Edition staging); it ignores rows whose computer `SCCMHelper.findComputer(resourceid|connectionid)` cannot find.
- Staging tables are creatable by admin (ACL admin override), so the Import Set API (`POST /api/now/import/<table>`) works as the loader.

## Run on rlwap4 (script 48, one device, 2026-10-28)

1. Posted a Computer Identity row for ITD-LT-000016 (matched on serial number). RTE response: `cmdb_ci_computer updated 1`, `cmdb_sam_sw_install inserted 1`, `cmdb_key_value inserted 1`, `cmdb_serial_number inserted 2`. The CI's `discovery_source` changed from SNAssetManagement to **SG-SCCM**. The OS install "Windows 11 Enterprise" 10.0.22631 was created with source SG-SCCM and **active = false**.
2. Posted a Software row for Visio Professional 2021. RTE response: `cmdb_sam_sw_install updated 1`. The existing demo install (source ServiceNow) was **updated in place, not duplicated**: publisher became "Microsoft" (cleansed from "Microsoft Corporation"), install_date moved to 2025-12-06 08:00:00 (from the sent 2026-06-05; the date format SCCM sends is UNVERIFIED), `discovery_source` stayed ServiceNow.
3. The Import Set API reports `status: error, "Invalid table"` for RTE loads because no classic transform map exists; the real outcome is the per-table counts in `status_message`.

Consequences for the demo: the same host + product + version from a second source updates one row rather than creating a duplicate, so a deduplication story needs a genuinely different row (different version or name). A connector run also rewrites the matched CI's discovery source and cleanses publisher names.

## Jamf (`sn_jamf_integrate` 2.15.0, source `SG-Jamf`) and Tanium Atlas: read, and first run attempts (2026-10-28)

Jamf: 5 CUSTOM data sources (Computers, Mobile Devices, Software Usage, Remove Computers/Mobile Software); staging tables hold one JSON document per device in `u_data`. Data source script `JAMFDataSourceUtil` inserts `u_data = JSON.stringify(computer)` where `computer` is the Jamf classic API record (`general`, `hardware`, `software.applications[]`, `location`, `extension_attributes`), adds `general.instance_name`, and splits devices with more than 50 applications into batches. RTE definitions "SG-JAMF Computers" / "SG-JAMF Mobile Devices". Computer entity mapping is conditional on `general.udid`; installs come from `software.applications[*]` (display_name from cleansed name, version, publisher, `last_scanned` from `general.last_contact_time_utc`) and the OS from `hardware.os_*` (`os_sw_key`). Scheduled imports: Mobile Devices and "Lookup Mac Software Bundle Ids" active, Computer inactive.

Tanium Atlas (`sn_tanium_atlas`, `sg_tanium_atlas_hardware_software`) and the classic Tanium connector (`sn_tanium_integ`): one JSON document per node (`node.*`). Windows/Mac installs come from `node.AssetSIUInstalledProducts[*]` (Name, Version, nodeId) when `ProviderType` is `Tanium Client`; other OSes and mobile use `AssetInstalledApplications[*]`. Source field list includes `node.id`, `node.connectionAlias`, `node.eidLastSeen`, `node.Manufacturer`, `node.Model`, `node.OperatingSystem`, CPU details.

**Runs, both unsuccessful, nothing written to CIs or installs:**
- Jamf (staging row posted with a Mac record): `IRE Payload is empty. There are no records to insert or update`, row state `ignore`. Cause not found; the `general.udid` condition was satisfied, so another precondition (UNVERIFIED: connection alias / `instance_name`, or a duplicate-row hash) filtered the row.
- Tanium Atlas (node with serial, name, SIU products): `cmdb_ci_computer warnings 1, partial 1`; the IRE payload kept only `discovery_source` and a source native key of `||` (empty), so the node fields were not read. `node.id` and `node.connectionAlias` were not sent and are the likely identity inputs. Two rows in `cmdb_ire_partial_payloads`.
- Import Set API note: a `u_data` JSON field must be sent as a JSON string (what the real data sources do); sending an object stores Java map text that cannot be parsed. Both attempts (string and object) failed, so this was not the cause.
- Leftover test rows: 2 staging rows per table and the 2 partial payload rows; staging data, harmless.

**Second attempt (same day):** added `general.instance_name` (Jamf) and `node.id`, `node.connectionAlias`, `eidLastSeen`, manufacturer/model/OS fields (Tanium Atlas), with `u_data` sent as a JSON string exactly as `JAMFDataSourceUtil` does. Same results (Jamf "IRE Payload is empty"; Tanium partial, native key `||`). The RTE "Import" entity for both is the staging table and reads dotted names (`node.ComputerSerialNumber`, `general.udid`) from the JSON-typed `u_data` column; the SCCM staging tables have plain columns and worked. No business rule exists on the staging tables, so how the dotted paths are resolved from `u_data` is UNVERIFIED; Import Set API loading of JSON-typed staging rows may not reach the engine the way a data source run does. Stopped here. Connection aliases exist ("SG-Jamf Default Connection", "Tanium Atlas", "Tanium Default Connection", "SG-SCCM Default Connection"); no connection has credentials.
