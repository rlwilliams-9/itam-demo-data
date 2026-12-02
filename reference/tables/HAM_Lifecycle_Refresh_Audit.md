Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.0.0, sn_itam_common 15.0.0 | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

# HAM Lifecycle, Refresh, Audit, Reclaim and Loaner Tables

Key fields only. Fields read with `SN-Get-Table-Schema` on the reference instance (own columns; system columns omitted). Counts from `reference/instance-notes/rlwap2_population_state.md`, which lists operational totals only as a group ("refresh models 6, audits 3, reclaim tasks 8, loaner orders 5"); per-table counts for lines and tasks were not read (UNVERIFIED). Choice values and flow behaviour are `UNVERIFIED` unless stated. Job context: `reference/relationships/job_to_table_map.md`, `reference/instance-notes/rlwap2_job_summaries.md` (HAM section). ITAM Common counterparts (`sn_itam_common_refresh_line`, `sn_itam_common_reclaim_line`, `sn_itam_common_loaner_asset_order`, `sn_itam_common_asset_audit`) exist on this instance; see `ITAM_Common_Orders_and_Tasks.md`.

## Overview

| Table | Label | Parent | Rows |
|---|---|---|---|
| `cmdb_hardware_model_lifecycle` | Hardware Model Lifecycle | `cmdb_model_lifecycle` | not counted |
| `sn_hamp_lifecycle_definition` | Hardware Lifecycle Definition (content) | none | 756,099 |
| `sn_hamp_apx_lifecycle_definition` | Approximated Lifecycle Definition | `sn_hamp_lifecycle_definition` | not counted |
| `sn_hamp_ztr_refresh_model` | Zero Touch Refresh Model | none | 6 ("refresh models") |
| `sn_hamp_m2m_ztr_replacement_model` | Replacement Models | none | not counted |
| `sn_hamp_hw_refresh_line` | Hardware Asset Refresh Line | none | not counted |
| `sn_hamp_hw_refresh_line_task` | Refresh Line Tasks | `asset_task` | not counted |
| `sn_hamp_ztr_request`, `sn_hamp_ztr_task` | Zero Touch Refresh Request / Task | `task` | not counted |
| `sn_hamp_asset_reclaim_line` | Hardware Asset Reclamation Line | none | not counted |
| `sn_hamp_asset_reclaim_task` | Hardware Asset Reclamation Task | `asset_task` | 8 ("reclaim tasks") |
| `sn_hamp_asset_audit` | Asset Audits | none | 3 ("audits"; table attribution UNVERIFIED) |
| `sn_hamp_m2m_audit_asset` | Audits to Scanned Assets | none | not counted |
| `sn_hamp_loaner_asset_order` | Loaner Asset Order | `task` | 5 |
| `sn_hamp_loaner_asset_task` | Loaner Asset Task | `asset_task` | not counted |

Note: `sn_itam_common_m2m_audit_asset` has 5,093 rows, while the HAM-side audit tables are small. Which audit family the 3 audits count refers to was not read.

```mermaid
graph TD
  sn_hamp_hw_product_model -->|content| sn_hamp_lifecycle_definition
  sn_hamp_lifecycle_definition --> cmdb_hardware_model_lifecycle
  cmdb_hardware_product_model --> cmdb_hardware_model_lifecycle
  sn_hamp_ztr_refresh_model --> sn_hamp_m2m_ztr_replacement_model
  alm_asset --> sn_hamp_hw_refresh_line
  sn_hamp_hw_refresh_line --> sn_hamp_hw_refresh_line_task
  alm_asset --> sn_hamp_asset_reclaim_line
  sn_hamp_asset_reclaim_line --> sn_hamp_asset_reclaim_task
  sn_hamp_asset_audit --> sn_hamp_m2m_audit_asset
  alm_asset --> sn_hamp_m2m_audit_asset
  sn_hamp_loaner_asset_order --> sn_hamp_loaner_asset_task
```

## Lifecycle

### `cmdb_hardware_model_lifecycle`

Extends `cmdb_model_lifecycle` (inherited fields, including the model reference and phase dates, were not read; UNVERIFIED). Own fields:

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `content_lifecycle_definition` | reference | `sn_hamp_lifecycle_definition` | No | Content record the lifecycle was built from. |
| `content_active_status` | string(40) | - | No (read-only) | |
| `reported_flag` | boolean | - | No | |
| `exclude_content_service_flag` | boolean | - | No | Excludes the row from the content service upload. |

Written by "HAM - Hardware Lifecycles" (weekly) and "HAM - Daily Job" (active lifecycle phase). A demo build normally lets the jobs build these once models are normalized (see `HAM_Hardware_Model_Normalization.md`) rather than inserting rows. `sn_hamp_lifecycle_definition` is downloaded content (756,099 rows); do not write it.

## Refresh

### `sn_hamp_ztr_refresh_model`

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `model` | reference | `cmdb_model` | **Yes** | Model being refreshed. |
| `location` | reference | `cmn_location` | **Yes** | |
| `provider` | reference | `core_company` | No | |
| `request_type` | string(40) | - | No | |
| `active` | boolean | - | No | |

### `sn_hamp_m2m_ztr_replacement_model`

`refresh_model` (reference `sn_hamp_ztr_refresh_model`, mandatory, read-only), `hardware_model` (reference `cmdb_model`, mandatory). Replacement model options per refresh model.

### `sn_hamp_hw_refresh_line`

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `number` | string(40) | - | No (read-only) | |
| `asset` | reference | `alm_asset` | No | Asset being replaced. |
| `replacement_asset` | reference | `alm_asset` | **Yes** | |
| `replacement_model` | reference | `cmdb_hardware_product_model` | **Yes** (read-only) | |
| `request_item` | reference | `sc_req_item` | No (read-only) | |
| `location` | reference | `cmn_location` | No | |
| `scheduled_date` | glide_date_time | - | No | Scheduled deployment date. |
| `is_reclaimed` | string(40) | - | No | String, not boolean. |
| `stage` | workflow | - | No (read-only) | |
| `flow_context` | reference | `sys_flow_context` | No (read-only) | |
| `additional_info` | string(4000) | - | No | |

`sn_hamp_hw_refresh_line_task` (extends `asset_task`) own fields were not read; UNVERIFIED. `sn_hamp_ztr_request` and `sn_hamp_ztr_task` extend `task`; fields not read.

## Reclaim

### `sn_hamp_asset_reclaim_line`

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `number` | string(40) | - | No (read-only) | |
| `asset` | reference | `alm_asset` | **Yes** (read-only) | |
| `asset_reclaim_request` | reference | `asset_reclamation_request` | **Yes** (read-only) | Parent request table exists on the reference instance; its fields were not read. |
| `stage` | workflow | - | No (read-only) | |
| `flow_context` | reference | `sys_flow_context` | No (read-only) | |
| `additional_info` | string(4000) | - | No | |

### `sn_hamp_asset_reclaim_task` (extends `asset_task`)

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `asset_reclaim_line` | reference | `sn_hamp_asset_reclaim_line` | No (read-only) | Parent line. |
| `return_stockroom` | reference | `alm_stockroom` | No | Label "Stockroom". |
| `evaluation_status` | string(40) | - | No | |
| `is_reclaimed` | boolean | - | No | |
| `scheduled_date`, `start_date` | glide_date_time | - | No | `start_date` read-only. |
| `pickup_contact`, `pickup_details`, `additional_info` | string / multi_two_lines | - | No | |
| `shipping_carrier` | reference | `sn_itam_common_shipping_carrier` | No | |
| `carrier` | string(40) | - | No | Plain-text carrier alongside the reference. |
| `vendor`, `vendor_order_id` | reference / string | `core_company` | No | |
| `tracking_number`, `ship_date`, `quantity_received` | string / glide_date / integer | - | No | |

## Audit

### `sn_hamp_asset_audit`

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `audit_number` | string(40) | - | No (read-only) | |
| `type` | string(40) | - | **Yes** | Allowed values `UNVERIFIED`. |
| `stockroom` | reference | `alm_stockroom` | **Yes** | |
| `location` | reference | `cmn_location` | **Yes** | |
| `include_child_locations` | boolean | - | No | |
| `aisle_and_space` | glide_list | `sn_itam_common_aisle_space` (inferred) | No | Target table `UNVERIFIED`. |
| `assigned_to`, `assignment_group` | reference | `sys_user`, `sys_user_group` | No | |
| `scheduled_date` | glide_date | - | No | |
| `scan_date` | glide_date | - | No (read-only) | |
| `status` | string(40) | - | No (read-only) | Purge job keeps `in_progress` rows. |
| `expected`, `not_found`, `not_expected`, `new`, `excluded` | integer | - | No (read-only) | Result counters: scanned and expected, expected and not found, scanned and not expected, new, excluded from HAM. |

Purged monthly ("Purge Asset Audits...": older than 1 year, status not `in_progress`).

### `sn_hamp_m2m_audit_asset`

`asset_audit` (reference `sn_hamp_asset_audit`, mandatory, read-only), `asset` (reference `alm_asset`, mandatory, read-only), `scanned` (boolean), `audit_status` (string, read-only). Natural key: `asset_audit` + `asset`. Asset-side latest-audit fields: `alm_asset.audit_number`, `last_audit_date`, `last_audit_state` (see `HAM_alm_hardware_Table_Reference.md`).

## Loaner

### `sn_hamp_loaner_asset_order` (extends `task`)

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `requested_for` | reference | `sys_user` | No | |
| `model` | reference | `cmdb_model` | No | Requested model. |
| `asset` | reference | `alm_asset` | No | Allocated loaner. |
| `asset_stockroom` | reference | `alm_stockroom` | No | |
| `request_type`, `loaner_order_status` | string(40) | - | No (read-only) | Values `UNVERIFIED`. |
| `start_date`, `return_date`, `preparation_start_date` | date | - | No (read-only) | |
| `returned_on` | date | - | No | |
| `lead_time` | integer | - | No (read-only) | |
| `justification` | string(2000) | - | No (read-only) | |
| `is_waitlisted`, `asset_prepared` | boolean | - | No | `asset_prepared` read-only. |
| `asset_returned`, `is_asset_functional` | string(40) | - | No | Strings, not booleans. |
| `stage` | workflow | - | No (read-only) | |
| `flow_context` | reference | `sys_flow_context` | No (read-only) | |

The "HAM - Loaner Asset Order Allocations" job fulfils waitlisted orders by picking assets and consumables from stockrooms by location.

### `sn_hamp_loaner_asset_task` (extends `asset_task`)

`loaner_order` (reference `sn_hamp_loaner_asset_order`), `return_stockroom` (reference `alm_stockroom`). Neither mandatory.

## Build notes

- Dependencies: models (normalized) -> hardware assets -> stockrooms -> audits, loaner, refresh and reclaim records. Lifecycle rows come from jobs.
- Most read-only workflow fields (`stage`, `flow_context`, status) are set by flows. Whether a script-inserted row reaches a sensible stage without the flow is `UNVERIFIED`; compare against the existing demo rows before building.
