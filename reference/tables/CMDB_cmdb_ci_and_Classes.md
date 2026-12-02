# CMDB Table Reference: `cmdb_ci` and the populated classes

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: `sys_db_object` and `sys_dictionary` on the reference instance (read-only, 2026-10-22). Row counts are reused from `reference/instance-notes/rlwap2_population_state.md` (2026-10-21). Only key fields are listed. Mandatory means `sys_dictionary.mandatory` is true; UI policies and business rules may add more. The dictionary query for child classes returned 200 rows (the cap), so a child-class field list may be incomplete.

## Class hierarchy (verified from `sys_db_object.super_class`)

```mermaid
flowchart TD
  cmdb --> cmdb_ci
  cmdb_ci --> cmdb_ci_hardware
  cmdb_ci_hardware --> cmdb_ci_computer
  cmdb_ci_computer --> cmdb_ci_server
  cmdb_ci_server --> cmdb_ci_win_server
  cmdb_ci_server --> cmdb_ci_linux_server
  cmdb_ci --> cmdb_ci_vm_object
  cmdb_ci_vm_object --> cmdb_ci_vm_instance
```

| Table | Label | Parent | Rows |
|---|---|---|---|
| `cmdb_ci` | Configuration Item | `cmdb` | 70,228 |
| `cmdb_ci_hardware` | Hardware | `cmdb_ci` | not counted (UNVERIFIED) |
| `cmdb_ci_computer` | Computer | `cmdb_ci_hardware` | 9,825 |
| `cmdb_ci_server` | Server | `cmdb_ci_computer` | 6,496 |
| `cmdb_ci_vm_instance` | Virtual Machine Instance | `cmdb_ci_vm_object` | 12,892 |

Notes:
- `cmdb_ci_vm_instance` is **not** under `cmdb_ci_computer`. It is under `cmdb_ci_vm_object`, so it has no `asset`, `serial_number`-style hardware fields from `cmdb_ci_hardware` on its own dictionary (UNVERIFIED whether inherited fields are the same; the dictionary showed only VM-specific fields on it). Do not assume a VM CI has an `alm_hardware` asset.
- `cmdb_ci_vm` (label "Virtual Machine HyperVisor") is a different table, under `cmdb_ci_appl`. Do not confuse it with `cmdb_ci_vm_instance`.
- `cmdb_ci_computer` includes rows whose `sys_class_name` is `cmdb_ci_computer` itself (for example names like "ESX Server 183 VM 447" carry a populated `asset`).
- Counts of a parent table include subclass rows, so `cmdb_ci_computer` (9,825) includes `cmdb_ci_server` (6,496).

## `cmdb_ci` (Configuration Item)

Parent: `cmdb`. Root of every CI (~700 subclasses per the schema overview). Verified key fields (dictionary rows on `cmdb_ci`):

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `name` | string | | No | Not mandatory at dictionary level. |
| `sys_class_name` | sys_class_name | | No | Class discriminator; use it to find the leaf class. |
| `sys_class_path` | sys_class_path | | No | Encoded class path. |
| `asset` | reference | `alm_asset` | No | CI-to-asset pointer. See CMDB_Relationships.md. |
| `asset_tag` | string | | No | |
| `serial_number` | string | | No | |
| `model_id` | reference | `cmdb_model` | No | Model of the CI. See CMDB_Models.md. |
| `manufacturer` | reference | `core_company` | No | |
| `install_status` | integer | | No | Choice list; values UNVERIFIED here. |
| `operational_status` | integer | | No | Choice list; values UNVERIFIED here. |
| `company` | reference | `core_company` | No | |
| `location` | reference | `cmn_location` | No | |
| `department` | reference | `cmn_department` | No | |
| `cost_center` | reference | `cmn_cost_center` | No | |
| `assigned_to` | reference | `sys_user` | No | |
| `owned_by` | reference | `sys_user` | No | |
| `managed_by` | reference | `sys_user` | No | |
| `support_group` | reference | `sys_user_group` | No | |
| `ip_address` | ip_addr | | No | |
| `mac_address` | string | | No | |
| `correlation_id` | string | | No | Often used as an external key. |
| `discovery_source` | string | | No | |
| `first_discovered` / `last_discovered` | glide_date_time | | No | |

How populated: Discovery, Service Graph connectors and IRE for real CIs (UNVERIFIED which feed populates the reference instance). Demo scripts should insert through the IRE or a class-specific table and look up by a natural key such as `serial_number` or `name` plus class.

## `cmdb_ci_hardware` and `cmdb_ci_computer`

`cmdb_ci_hardware` (parent `cmdb_ci`) redefines the hardware and financial fields. Verified fields present on it:

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `asset` | reference | `alm_asset` | No |
| `asset_tag`, `serial_number`, `service_tag` | string | | No |
| `model_id` | reference | `cmdb_model` | No |
| `manufacturer`, `vendor` | reference | `core_company` | No |
| `hardware_substatus` | string | | No |
| `purchase_date`, `warranty_expiration` | glide_date | | No |
| `install_date`, `order_date`, `delivery_date` | glide_date_time | | No |
| `cost` | float | | No |
| `po_number`, `invoice_number`, `lease_id` | string | | No |
| `life_cycle_stage` | reference | `life_cycle_stage` | No |
| `life_cycle_stage_status` | reference | `life_cycle_stage_status` | No |
| `duplicate_of` | reference | `cmdb_ci` | No |
| `most_frequent_user` | reference | `sys_user` | No |
| `skip_sync` | boolean | | No |

`cmdb_ci_computer` (parent `cmdb_ci_hardware`) repeats those and adds:

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `os`, `os_version`, `os_domain` | string | | No |
| `ram` | integer (MB) | | No |
| `form_factor`, `chassis_type` | string | | No |
| `virtual` | boolean | | No |
| `fqdn`, `dns_domain` | string | | No |
| `hardware_status` | string | | No |
| `business_unit` | reference | `business_unit` | No |
| `object_id` | string | | No |

The dictionary rows did not include CPU fields; they may exist but fell outside the 200-row cap (UNVERIFIED).

## `cmdb_ci_server`

Parent: `cmdb_ci_computer`. Key added fields:

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `host_name` | string | | No |
| `classification` | string | | No |
| `used_for` | string | | No |
| `cluster_id` | string | | No |
| `dr_backup` | reference | `cmdb_ci_server` | No |
| `processor_name` | reference | `samp_processor_definition` | No |
| `attested_date` | glide_date_time | | No |

Subclasses seen: `cmdb_ci_win_server` (Windows Server), `cmdb_ci_linux_server` (Linux Server). Other server subclasses and their counts: UNVERIFIED.

## `cmdb_ci_vm_instance`

Parent: `cmdb_ci_vm_object` (itself under `cmdb_ci`). Key fields:

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `vm_inst_id` | string | | No |
| `cpus` | integer | | No |
| `memory` | integer (MB) | | No |
| `disks_size` | integer (GB) | | No |
| `nics` | integer | | No |
| `guest_os_fullname` | string | | No |
| `state` | string | | No |
| `persistence_type` | string | | No |
| `terminated_on` | glide_date_time | | No |

How populated: cloud and virtualization discovery. A 12,892-row table on a lab instance is almost certainly bulk demo or cloud-connector data; source UNVERIFIED.

## Identification and reconciliation settings on the target instance

Verified on rlwap4, 2026-10-26 (`sys_properties`, `sys_db_object`, read-only). The rest of this doc was read on rlwap2.

| Property | Value on the target instance |
|---|---|
| `glide.identification_engine.dynamic_ire_enabled` | `true` |
| `glide.identification_engine.dynamic_ire.auto_compare` | `false` |
| `glide.identification_engine.skip_duplicates` | `true` (`skip_duplicates.threshold` = 5) |
| `glide.identification_engine.multisource_enabled` | `false` |
| `glide.identification_engine.multisource_cmdb_ci_enabled` | `true` |
| `glide.asset.create_ci_with_ire` | `true` (assets create their CI through IRE) |
| `glide.asset.procurement.sourcing.local_stock_transfer` | `false` (read 2026-10-26) |

- Dynamic IRE is on, and its comparison table `cmdb_ire_output_comparison_item` exists. CIs created through IRE can therefore be identified without a class rule; how it treats the demo hardware CIs is `UNVERIFIED`.
- CMDB Health tables `cmdb_health_result`, `cmdb_health_metric` and `cmdb_health_config` exist. `cmdb_health_config` had 0 rows, so no stale or orphan rule is configured there (default thresholds `UNVERIFIED`).
- Not found as properties: `glide.cmdb.ire.*`, `glide.asset.auto_create_ci`, `auto_update_ci`, `enable_ci_sync`.
- IRE API signature and payload shape were not tested. Writing to `cmdb_ci` classes by Table API bypasses IRE; that behavior is general platform knowledge, `UNVERIFIED` on this instance.

## Which CI classes count as hardware (CIs with an asset are not all hardware)

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: not read | Verified: 2026-11-17 (rlwap4, read-only: `sys_db_object.super_class` chain, `TableUtils('cmdb_ci_hardware').getTableExtensions()`, `GlideAggregate` on `cmdb_ci` grouped by `sys_class_name`)

**Trap: `cmdb_ci.asset` is populated on non-hardware CIs too.** A filter of "has an asset" does not mean "is hardware". AI digital assets (`alm_ai_system_digital_asset` and its siblings, under `alm_ai_digital_asset`) create or link CIs of the AI Function classes, so those CIs carry an `asset` and an `AIS…` asset tag. Rule for anything meant to touch hardware only: query `cmdb_ci_hardware` (it returns every child class), or check `sys_class_name` against `TableUtils('cmdb_ci_hardware').getTableExtensions()` plus `cmdb_ci_hardware` itself. Do not group or filter `cmdb_ci` by `asset` alone.

CI classes with a populated `asset` on rlwap4, 2026-11-17:

| Class | Rows with asset | Super class chain (to `cmdb_ci`) | Hardware? |
|---|---|---|---|
| `cmdb_ci_computer` | 883 | `cmdb_ci_hardware` | yes |
| `cmdb_ci_printer` | 31 | `cmdb_ci_hardware` | yes |
| `cmdb_ci_server` | 23 | `cmdb_ci_computer` > `cmdb_ci_hardware` | yes |
| `cmdb_ci_netgear` | 18 | `cmdb_ci_hardware` | yes |
| `cmdb_ci_win_server` | 13 | `cmdb_ci_server` > `cmdb_ci_computer` > `cmdb_ci_hardware` | yes |
| `cmdb_ci_linux_server` | 11 | `cmdb_ci_server` > … > `cmdb_ci_hardware` | yes |
| `cmdb_ci_unix_server` | 7 | `cmdb_ci_server` > … > `cmdb_ci_hardware` | yes |
| `cmdb_ci_ups` | 6 | `cmdb_ci_hardware` | yes |
| `cmdb_ci_esx_server` | 3 | `cmdb_ci_vcenter_server_obj` > `cmdb_ci_virtualization_server` > `cmdb_ci_server` > … > `cmdb_ci_hardware` | yes |
| `cmdb_ci_msd` | 3 | `cmdb_ci_hardware` | yes |
| `cmdb_ci_aix_server` | 2 | `cmdb_ci_unix_server` > … > `cmdb_ci_hardware` | yes |
| `cmdb_ci_ip_router` | 1 | `cmdb_ci_netgear` > `cmdb_ci_hardware` | yes |
| `cmdb_ci_function_ai` (AI Function) | 170 | `cmdb_ci_vm_object` | **no** |
| `cmdb_ci_ai_model_deployment` | 40 | `cmdb_ci_function_ai` > `cmdb_ci_vm_object` | **no** |
| `cmdb_ci_function_mcp` | 1 | `cmdb_ci_function_ai` > `cmdb_ci_vm_object` | **no** |
| `cmdb_ci_service` | 29 | `cmdb_ci` | no |
| `cmdb_ci_database` | 10 | `cmdb_ci` | no |
| `cmdb_ci_web_server` | 9 | `cmdb_ci_infra_service` > `cmdb_ci_appl` | no |
| `cmdb_ci_rack` | 5 | `cmdb_ci` | no |
| `cmdb_ci_peripheral` | 2 | `cmdb_ci` | no |

- The hardware rows add up to 1,001, and a `GlideAggregate` on `cmdb_ci_hardware` with `assetISNOTEMPTY` also returned 1,001, so querying `cmdb_ci_hardware` caught every child class here (no traversal gap of the kind described in `reference/relationships/CMDB_Asset_Reconciliation_Data_Quality.md`). `cmdb_ci_hardware` has 290 extensions on rlwap4.
- Other AI classes (no asset rows on the target instance): `cmdb_ci_aws_bedrock_ai_agent`, `cmdb_ci_azure_ai_agent` (both under `cmdb_ci_function_ai`), `cmdb_ci_azure_ai_foundry`, `cmdb_ci_azure_ai_project` (under `cmdb_ci_vm_object`), `cmdb_ci_appl_ai_application` (under `cmdb_ci_appl`). None is hardware.
- **OT classes are hardware:** `cmdb_ci_ot` extends `cmdb_ci_hardware`; `cmdb_ci_ot_field_device`, `cmdb_ci_ot_control`, `cmdb_ci_ot_supervisory` extend `cmdb_ci_ot`; `cmdb_ci_ot_control_module` extends `cmdb_ci_ot_control`. The exception is `cmdb_ci_ot_system_service` (OT System Service), a service class under `cmdb_ci_service_calculated`. The target instance has no OT CIs with an asset; on the reference instance OT Field Device and OT Control Module CIs share generic names (seen in an earlier read-only audit; class chain not re-read there).
- `cmdb_ci_rack` and `cmdb_ci_peripheral` sit directly under `cmdb_ci`, so a hardware-only rule leaves them out although they can carry a hardware-like asset.
- Used by `scripts/69-unique-ci-names.server.js` (unique names for duplicate-named hardware CIs). Before this rule the script grouped `cmdb_ci` by asset alone and its only duplicate group on the target instance was "Explain SLA" (`cmdb_ci_function_ai`, 2 CIs). With the rule its dry run on 2026-11-17 saw 902 in-scope hardware CIs (non-`ITD-` names) and 0 duplicate groups.

## See also
- CMDB_Models.md (`model_id`), CMDB_Relationships.md (`asset` link, `cmdb_rel_ci`), CMDB_Reference_Data.md (company, location, department, cost center, user).
- `reference/relationships/CMDB_Asset_Reconciliation_Data_Quality.md` for dangling `asset` references.
- `reference/instance-notes/rlwap2_Table_Schema_Reference.md` for the class inventory on the reference instance (Patch 2, mostly `UNVERIFIED`).
