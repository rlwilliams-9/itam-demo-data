# CMDB Table Reference: `cmdb_ci` and the populated classes

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: `sys_db_object` and `sys_dictionary` on rlwap2 (read-only, 2026-10-22). Row counts are reused from `reference/instance-notes/rlwap2_population_state.md` (2026-10-21). Only key fields are listed. Mandatory means `sys_dictionary.mandatory` is true; UI policies and business rules may add more. The dictionary query for child classes returned 200 rows (the cap), so a child-class field list may be incomplete.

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

How populated: Discovery, Service Graph connectors and IRE for real CIs (UNVERIFIED which feed populates rlwap2). Demo scripts should insert through the IRE or a class-specific table and look up by a natural key such as `serial_number` or `name` plus class.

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

## Identification and reconciliation settings on rlwap4

Verified on rlwap4, 2026-10-26 (`sys_properties`, `sys_db_object`, read-only). The rest of this doc was read on rlwap2.

| Property | Value on rlwap4 |
|---|---|
| `glide.identification_engine.dynamic_ire_enabled` | `true` |
| `glide.identification_engine.dynamic_ire.auto_compare` | `false` |
| `glide.identification_engine.skip_duplicates` | `true` (`skip_duplicates.threshold` = 5) |
| `glide.identification_engine.multisource_enabled` | `false` |
| `glide.identification_engine.multisource_cmdb_ci_enabled` | `true` |
| `glide.asset.create_ci_with_ire` | `true` (assets create their CI through IRE) |

- Dynamic IRE is on, and its comparison table `cmdb_ire_output_comparison_item` exists. CIs created through IRE can therefore be identified without a class rule; how it treats the demo hardware CIs is `UNVERIFIED`.
- CMDB Health tables `cmdb_health_result`, `cmdb_health_metric` and `cmdb_health_config` exist. `cmdb_health_config` had 0 rows, so no stale or orphan rule is configured there (default thresholds `UNVERIFIED`).
- Not found as properties: `glide.cmdb.ire.*`, `glide.asset.auto_create_ci`, `auto_update_ci`, `enable_ci_sync`.
- IRE API signature and payload shape were not tested. Writing to `cmdb_ci` classes by Table API bypasses IRE; that behavior is platform knowledge from JARVIS notes, `UNVERIFIED` on this instance.

## See also
- CMDB_Models.md (`model_id`), CMDB_Relationships.md (`asset` link, `cmdb_rel_ci`), CMDB_Reference_Data.md (company, location, department, cost center, user).
- `reference/relationships/CMDB_Asset_Reconciliation_Data_Quality.md` for dangling `asset` references.
- `reference/tables/rlwap2_Table_Schema_Reference.md` for the full class inventory.
