Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.0.0, sn_itam_common 15.0.0 | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

# HAM RMA and Disposal Tables

Key fields only. Fields read with `SN-Get-Table-Schema` on the reference instance (own columns; system columns omitted). Population state lists RMA requests 8 and disposals 9; it does not say which table each count came from, so the attribution is UNVERIFIED. Per-table counts for lines and tasks were not read. Choice values and flow behaviour are `UNVERIFIED`. `sn_itam_common_rma_order` (32 rows), `sn_itam_common_rma_order_line`, `sn_itam_common_disposal_order` (24 rows) and `sn_itam_common_resale_order` also exist; see `ITAM_Common_Orders_and_Tasks.md`. Asset side fields (`disposal_order_number`, `sn_itam_common_disposal_order_number`, `disposal_date`, `disposal_reason`, `like_kind_exchange`) are in `HAM_alm_hardware_Table_Reference.md`.

## Overview

| Table | Label | Parent | Rows |
|---|---|---|---|
| `sn_hamp_rma_request` | RMA Request | none | 8 (UNVERIFIED attribution) |
| `sn_hamp_rma_request_line` | RMA Request Line | none | not counted |
| `sn_hamp_asset_rma_task` | Asset RMA Task | `asset_task` | not counted |
| `sn_hamp_hardware_disposal` | Hardware Disposal Order | none | 9 (UNVERIFIED attribution) |
| `sn_hamp_m2m_hw_asset_disposal` | Planned Assets | none | not counted |
| `sn_hamp_hw_asset_disposal_task` | Hardware Disposal Tasks | `task` | not counted |

```mermaid
graph TD
  sn_hamp_rma_request --> sn_hamp_rma_request_line
  alm_asset --> sn_hamp_rma_request_line
  sn_hamp_rma_request_line --> sn_hamp_asset_rma_task
  sn_hamp_hardware_disposal --> sn_hamp_m2m_hw_asset_disposal
  alm_asset --> sn_hamp_m2m_hw_asset_disposal
  sn_hamp_hardware_disposal --> sn_hamp_hw_asset_disposal_task
  alm_stockroom --> sn_hamp_hardware_disposal
```

## RMA

### `sn_hamp_rma_request`

Header only. Fields: `number` (string(40), read-only), `state` (integer, read-only), `stage` (workflow, read-only), `flow_context` (reference `sys_flow_context`, read-only), `additional_info` (string(4000)). Nothing mandatory. It does not extend `task`.

### `sn_hamp_rma_request_line`

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `rma_request` | reference | `sn_hamp_rma_request` | **Yes** (read-only) | Parent. |
| `number` | string(40) | - | No (read-only) | |
| `asset` | reference | `alm_asset` | No (read-only) | Asset being returned. |
| `model` | reference | `cmdb_model` | No (read-only) | |
| `quantity` | integer | - | No (read-only) | |
| `vendor` | reference | `core_company` | No | |
| `rma_action` | string(40) | - | No | Repair or replace style action; values `UNVERIFIED`. |
| `vendor_action` | string(40) | - | No | |
| `vendor_rma_number` | string(40) | - | No | |
| `replacement_asset` | reference | `alm_asset` | No | |
| `replacement_model` | reference | `cmdb_model` | No | |
| `stockroom` | reference | `alm_stockroom` | No | |
| `asset_received` | string(40) | - | No | String, not boolean. |
| `shipping_carrier`, `vendor_shipping_carrier` | reference | `sn_itam_common_shipping_carrier` | No | Outbound and vendor carriers. |
| `carrier` | string(40) | - | No | Labelled "Carrier DEPRECATED". |
| `tracking_number`, `vendor_tracking_number` | string(40) | - | No | |
| `ship_date`, `vendor_ship_date` | glide_date | - | No | |
| `stage` | workflow | - | No (read-only) | |
| `flow_context` | reference | `sys_flow_context` | No (read-only) | |
| `additional_info` | string(4000) | - | No | |

### `sn_hamp_asset_rma_task` (extends `asset_task`)

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `rma_request_line` | reference | `sn_hamp_rma_request_line` | No (read-only) | Parent line. |
| `rma_action` | choice | - | No | `onsite` On-site, `offsite` Off-site (list taken from `sn_hamp_rma_request_line.rma_action`; read on rlwap4 2026-11-17). |
| `rma_action_change` | string(40) | - | No | |
| `vendor` | reference | `core_company` | No | |
| `vendor_action` | choice | - | No | `repair` Repair, `replace` Replace (list taken from `sn_hamp_rma_request_line.vendor_action`; read on rlwap4 2026-11-17). |
| `vendor_rma_number` | string(40) | - | No | |
| `asset_received` | choice | - | No | `Y` Yes, `N` No (list taken from `sn_hamp_rma_request_line.asset_received`; read on rlwap4 2026-11-17). |
| `repair_confirmation` | string(40) | - | No | Own choice list: `Y` Yes, `N` No (read on rlwap4 2026-11-17). |
| `replacement_asset` | reference | `alm_asset` | No | |
| `replacement_model` | reference | `cmdb_model` | No | |
| `shipping_carrier`, `vendor_shipping_carrier` | reference | `sn_itam_common_shipping_carrier` | No | |
| `carrier` | string(40) | - | No | Labelled "Carrier DEPRECATED". |
| `tracking_number`, `vendor_tracking_number`, `ship_date`, `vendor_ship_date` | string / glide_date | - | No | |

The same action and carrier fields exist on both the line and the task as `string` (line) and `choice` (task). The task's `rma_action`, `vendor_action` and `asset_received` take their choice lists from the line table (`choice_table` = `sn_hamp_rma_request_line` in `sys_dictionary`), so the stored values are the same on both. Do not use the `sn_itam_common_rma_order_line` lists: that table also offers `reject` (and `offsite` under `vendor_action`), which the HAM task does not.

### RMA choice values (read on rlwap4, 2026-11-17)

Instance release: Australia patch 5b | Plugin versions: sn_hamp not re-read | Verified: 2026-11-17 (sys_choice and sys_dictionary reads only; not yet set through the UI)

| Task field | Label shown on the task | Stored value |
|---|---|---|
| `rma_action` (Assessment task) | On-site / Off-site | `onsite` / `offsite` |
| `repair_confirmation` (On-site repair task) | Yes / No | `Y` / `N` |
| `vendor_action` (Vendor RMA decision task) | Repair / Replace | `repair` / `replace` |
| `asset_received` (Receive task) | Yes / No | `Y` / `N` |

## Disposal

### `sn_hamp_hardware_disposal`

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `number` | string(40) | - | No (read-only) | |
| `location` | reference | `cmn_location` | **Yes** | |
| `stockroom` | reference | `alm_stockroom` | **Yes** | |
| `assigned_to` | reference | `sys_user` | **Yes** | |
| `vendor` | reference | `core_company` | No | Disposal vendor. |
| `vendor_order_id` | string(40) | - | No | |
| `scheduled_date` | glide_date_time | - | No | |
| `shipped_to` | reference | `cmn_location` | No | |
| `carrier` | reference | `sn_itam_common_shipping_carrier` | No | |
| `tracking_number` | string(80) | - | No | |
| `certificate_of_disposal` | string(40) | - | No | |
| `pickup_contact`, `pickup_details`, `additional_info` | string / multi_two_lines | - | No | |
| `stage` | workflow | - | No (read-only) | |

### `sn_hamp_m2m_hw_asset_disposal` (Planned Assets)

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `hardware_disposal` | reference | `sn_hamp_hardware_disposal` | **Yes** (read-only) | |
| `hardware` | reference | `alm_asset` | **Yes** | Label "Hardware" but target is `alm_asset`. |
| `stage` | string(40) | - | No (read-only) | |
| `verify_scanned`, `depart_scanned` | boolean | - | No (read-only) | Both labelled "Scanned": verify at pickup prep and at departure (interpretation UNVERIFIED). |

Natural key: `hardware_disposal` + `hardware`.

### `sn_hamp_hw_asset_disposal_task` (extends `task`)

`hardware_disposal` (reference `sn_hamp_hardware_disposal`, **mandatory**), `task_name` (string(40), read-only), `substate` (integer, read-only), `shipped_to` (reference `cmn_location`), `carrier` (reference `sn_itam_common_shipping_carrier`), `tracking_number` (string(80)), plus read-only counters `expected_assets`, `verified_assets`, `not_verified_assets`, `departed_assets`, `not_departed_assets`.

## Build notes

- Order: assets exist -> disposal order (needs location, stockroom, assigned_to) -> planned assets -> tasks (usually created by the flow; direct creation `UNVERIFIED`). RMA: request -> request line (needs the parent and asset) -> task.
- Two disposal families coexist (`sn_hamp_*` and `sn_itam_common_*`), and `alm_asset` carries a reference for each. A build should pick one family per demo story and set the matching asset reference; which family the flows use for hardware is `UNVERIFIED`.

## Verified on rlwap4 (2026-10-27)

Instance release: Australia patch 5a | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-27

Read back after walking an RMA request and a disposal order end to end (steps in `../flows/HAM_stage_ladders.md`).

- `sn_hamp_rma_request.state`: 1 Open, 2 Completed, 3 Cancelled (written by the platform from line stages). `stage` on the request follows (`open`, `completed`).
- `sn_hamp_rma_request_line.stage`: `assess`, `repair`, `ship`, `vendor_confirmation`, `receive`, `completed`, `cancelled`. Fields filled by tasks: `rma_action`, `vendor`, `stockroom`, `vendor_rma_number`, `tracking_number`, `ship_date`, `vendor_action`, `replacement_asset`, `asset_received`.
- `sn_hamp_asset_rma_task.task_name`: `assessment`, `onsite_repair`, `shipment`, `vendor_rma_decision`, `receive`.
- `sn_hamp_hardware_disposal.stage` choices: `draft`, `scheduled` (label Scheduling), `in_transit` (Transit), `pending_certificate` (Confirmation), `documentation`, `completed`, `cancelled`. `sn_hamp_m2m_hw_asset_disposal.stage`: `draft`, `verified`, then departed and disposed (set by the list actions).
- Disposal asset outcomes: Depart empties the stockroom and sets `install_status` 9, substatus `pending_disposal`; Dispose sets `install_status` 7, substatus `disposed`. RMA replace sets the old asset `install_status` 7, substatus `vendor_credit`, and the replacement's acquisition method `rma_replacement`.
