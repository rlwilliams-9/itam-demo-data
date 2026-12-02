Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_itam_common 15.0.0 | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

# ITAM Common Orders, Lines and Tasks Table Reference (`sn_itam_common_*`, `asset_task`)

**Instance:** the reference instance (read-only checks)
**Scope:** `sn_itam_common` (HAM and EAM extend it). One exception: `sn_itam_common_resale_order` is owned by scope `sn_eam`.
**Sources:** `sys_db_object` (`super_class`, scope), `sys_dictionary` (own fields of each table, `mandatory`, `reference`), and `SN-Get-Table-Schema` for `asset_task`, `sn_itam_common_asset_order`, `sn_itam_common_asset_orderline`. Row counts are reused from `reference/instance-notes/rlwap2_population_state.md` (2026-10-21). Job context: `reference/relationships/job_to_table_map.md`, `reference/instance-notes/rlwap2_job_summaries.md` (ITAM Common section). Cross-domain inventory: `rlwap2_Table_Schema_Reference.md` section 2.4.

**What "mandatory" means here:** the dictionary flag on that table's own fields only. UI policies, client scripts and flow logic were not checked (`UNVERIFIED`). Fields inherited from a parent are listed once on the parent.

---

## Key findings

1. **Most order tables are roots, not `task` children.** Disposal, RMA, recall and resale orders, shipments, refresh lines, reclaim lines and RMA order lines have **no** `super_class`. Only `sn_itam_common_asset_order`/`_orderline` form a real order/line hierarchy.
2. **`move_order`, `loaner_asset_order`, `donation_order`, `donation_task` extend `task`**, not the asset order tables.
3. **HAM (`sn_hamp_*`) does not extend any `sn_itam_common_*` order or line table.** `sn_hamp_hardware_disposal`, `sn_hamp_rma_request`, `sn_hamp_rma_request_line`, `sn_hamp_hw_refresh_line` and `sn_hamp_asset_reclaim_line` are roots; `sn_hamp_loaner_asset_order` and `sn_hamp_hw_asset_disposal_task` extend `task`. HAM touches the common layer only through `asset_task` (5 tables, see below).
4. **EAM (`sn_eam_*`) extends the common order tables 1:1**, and EAM tasks extend `sn_eam_asset_task` (which extends `asset_task`), not `asset_task` directly.
5. `sn_eam_asset_audit` extends `sn_itam_common_asset_audit` and is labelled DEPRECATED.

---

## Hierarchy

Verified by `sys_db_object.super_class` on rlwap2. Tables with no parent are shown as roots. `sn_daas_common_*` and `sn_itam_ham_doc_extraction` are outside HAM/EAM and shown only where they extend a common table.

```mermaid
classDiagram
    direction LR

    %% --- Order / line hierarchy ---
    class sn_itam_common_asset_order
    class sn_itam_common_asset_orderline
    sn_itam_common_asset_order <|-- sn_itam_common_repair_order
    sn_itam_common_asset_order <|-- sn_itam_common_asset_onboarding_order
    sn_itam_common_asset_order <|-- sn_daas_common_inbound_asset_order
    sn_itam_common_asset_order <|-- sn_daas_common_rma_response_order
    sn_itam_common_asset_orderline <|-- sn_itam_common_repair_orderline
    sn_itam_common_asset_orderline <|-- sn_itam_common_m2m_onboarding_assets
    sn_itam_common_asset_orderline <|-- sn_itam_common_m2m_dropoff_assets
    sn_itam_common_asset_orderline <|-- sn_daas_common_inbound_asset_orderline
    sn_itam_common_asset_orderline <|-- sn_daas_common_rma_response_orderline

    %% --- Root common tables extended by EAM ---
    sn_itam_common_disposal_order <|-- sn_eam_disposal_order
    sn_itam_common_recall_order <|-- sn_eam_recall_order
    sn_itam_common_resale_order <|-- sn_eam_resale_order
    sn_itam_common_rma_order <|-- sn_eam_rma_order
    sn_itam_common_rma_order_line <|-- sn_eam_rma_order_line
    sn_itam_common_refresh_line <|-- sn_eam_refresh_line
    sn_itam_common_reclaim_line <|-- sn_eam_reclaim_line
    sn_itam_common_loaner_asset_order <|-- sn_eam_loaner_asset_order
    task <|-- sn_itam_common_loaner_asset_order
    task <|-- sn_itam_common_move_order
    task <|-- sn_itam_common_donation_order
    task <|-- sn_itam_common_donation_task
    class sn_itam_common_shipment

    %% --- Tasks ---
    task <|-- asset_task
    asset_task <|-- sn_eam_asset_task
    asset_task <|-- sn_itam_common_task_tables_14
    asset_task <|-- sn_hamp_hw_refresh_line_task
    asset_task <|-- sn_hamp_asset_rma_task
    asset_task <|-- sn_hamp_loaner_asset_task
    asset_task <|-- sn_hamp_asset_reclaim_task
    asset_task <|-- sn_hamp_contract_asset_task
    sn_eam_asset_task <|-- sn_eam_task_tables_12
    sn_itam_common_asset_onboarding_task <|-- sn_eam_enterprise_asset_onboarding_task
    asset_task <|-- sn_itam_common_asset_onboarding_task
```

`sn_itam_common_task_tables_14` (14 `sn_itam_common_*_task` tables) and `sn_eam_task_tables_12` (12 children of `sn_eam_asset_task`) are grouping nodes, not tables. They are expanded in the task tables below. The onboarding task appears separately because EAM extends it directly.

### Parent / child and extension summary

| Common table | Parent | Label | Scope | `sn_hamp_*` extension | `sn_eam_*` extension |
|---|---|---|---|---|---|
| `sn_itam_common_asset_order` | (root) | Asset order | sn_itam_common | none | none |
| `sn_itam_common_asset_orderline` | (root) | Asset order line | sn_itam_common | none | none |
| `sn_itam_common_repair_order` | `sn_itam_common_asset_order` | Repair order | sn_itam_common | none | none |
| `sn_itam_common_repair_orderline` | `sn_itam_common_asset_orderline` | Repair order line | sn_itam_common | none | none |
| `sn_itam_common_asset_onboarding_order` | `sn_itam_common_asset_order` | Asset Onboarding Order | sn_itam_common | none | none |
| `sn_itam_common_m2m_onboarding_assets` | `sn_itam_common_asset_orderline` | Onboarding Asset Details | sn_itam_common | none | none |
| `sn_itam_common_m2m_dropoff_assets` | `sn_itam_common_asset_orderline` | Drop off Assets | sn_itam_common | none | none |
| `sn_itam_common_shipment` | (root) | Shipment | sn_itam_common | none | none |
| `sn_itam_common_rma_order` | (root) | RMA Order | sn_itam_common | none (`sn_hamp_rma_request` is a separate root) | `sn_eam_rma_order` |
| `sn_itam_common_rma_order_line` | (root) | RMA Order Line | sn_itam_common | none (`sn_hamp_rma_request_line` is a separate root) | `sn_eam_rma_order_line` |
| `sn_itam_common_disposal_order` | (root) | Disposal Order | sn_itam_common | none (`sn_hamp_hardware_disposal` is a separate root) | `sn_eam_disposal_order` |
| `sn_itam_common_move_order` | `task` | Move order | sn_itam_common | none | none (EAM moves use `sn_eam_move_task` and `sn_eam_m2m_asset_move`, the latter extending `sn_itam_common_m2m_asset_move`) |
| `sn_itam_common_recall_order` | (root) | Recall Order | sn_itam_common | none | `sn_eam_recall_order` |
| `sn_itam_common_resale_order` | (root) | Resale Order | **sn_eam** | none | `sn_eam_resale_order` |
| `sn_itam_common_refresh_line` | (root) | Asset Refresh Line | sn_itam_common | none (`sn_hamp_hw_refresh_line` is a separate root) | `sn_eam_refresh_line` |
| `sn_itam_common_reclaim_line` | (root) | Asset Reclamation Line | sn_itam_common | none (`sn_hamp_asset_reclaim_line` is a separate root) | `sn_eam_reclaim_line` |
| `sn_itam_common_loaner_asset_order` | `task` | Loaner Asset Order | sn_itam_common | none (`sn_hamp_loaner_asset_order` extends `task`) | `sn_eam_loaner_asset_order` |
| `sn_itam_common_donation_order` | `task` | Asset Donation Order | sn_itam_common | none | none |
| `sn_itam_common_donation_task` | `task` | Asset Donation Task | sn_itam_common | none | none |
| `asset_task` | `task` | Asset Task | global | 5 children (below) | `sn_eam_asset_task` |

Other `sn_itam_common` / related extensions seen in the same sweep: `sn_eam_asset_audit` extends `sn_itam_common_asset_audit` (DEPRECATED label); `sn_eam_recall_m2m_order_asset` extends `sn_itam_common_recall_m2m_order_asset`; `sn_eam_m2m_asset_resale` extends `sn_itam_comm_m2m_asset_resale`. Those parent tables were not otherwise examined (`UNVERIFIED`).

### Task tables

Parent `asset_task` (label "Asset Task", scope global, parent `task`).

| Table | Parent | Scope | Label |
|---|---|---|---|
| `sn_itam_common_assessment_task` | `asset_task` | sn_itam_common | Assessment task |
| `sn_itam_common_asset_onboarding_task` | `asset_task` | sn_itam_common | Asset Onboarding Task |
| `sn_itam_common_asset_rmdt_task` | `asset_task` | sn_itam_common | Asset remediation task |
| `sn_itam_common_drop_off_task` | `asset_task` | sn_itam_common | Drop off Task |
| `sn_itam_common_evaluate_task` | `asset_task` | sn_itam_common | Asset evaluate task |
| `sn_itam_common_pick_task` | `asset_task` | sn_itam_common | Asset pick task |
| `sn_itam_common_prepare_task` | `asset_task` | sn_itam_common | Asset prepare task |
| `sn_itam_common_put_away_task` | `asset_task` | sn_itam_common | Asset put away task |
| `sn_itam_common_receive_task` | `asset_task` | sn_itam_common | Receive Task |
| `sn_itam_common_repair_task` | `asset_task` | sn_itam_common | Asset repair task |
| `sn_itam_common_schedule_task` | `asset_task` | sn_itam_common | Schedule task |
| `sn_itam_common_selection_task` | `asset_task` | sn_itam_common | Asset selection task |
| `sn_itam_common_ship_task` | `asset_task` | sn_itam_common | Asset ship task |
| `sn_itam_common_troubleshoot_task` | `asset_task` | sn_itam_common | Asset troubleshoot task |
| `sn_contract_renewal_task` | `asset_task` | sn_itam_common | Contract Renewal Task |
| `consume_asset_task` | `asset_task` | global | Consume Asset Task |
| `sn_hamp_hw_refresh_line_task` | `asset_task` | sn_hamp | Refresh Line Tasks |
| `sn_hamp_asset_rma_task` | `asset_task` | sn_hamp | Asset RMA Task |
| `sn_hamp_loaner_asset_task` | `asset_task` | sn_hamp | Loaner Asset Task |
| `sn_hamp_asset_reclaim_task` | `asset_task` | sn_hamp | Hardware Asset Reclamation Task |
| `sn_hamp_contract_asset_task` | `asset_task` | sn_hamp | Contract Asset Task |
| `sn_eam_asset_task` | `asset_task` | sn_eam | EAM Asset Task |

Children of `sn_eam_asset_task` (all scope `sn_eam`): `sn_eam_pick_up_asset_task`, `sn_eam_resale_task`, `sn_eam_recall_task`, `sn_eam_move_task`, `sn_eam_reclaim_task`, `sn_eam_refresh_line_task`, `sn_eam_contract_asset_task`, `sn_eam_loaner_asset_task`, `sn_eam_disposal_task`, `sn_eam_deploy_asset_task`, `sn_eam_rma_order_line_task`, `sn_eam_confirm_asset_task`.

Also: `sn_eam_enterprise_asset_onboarding_task` extends `sn_itam_common_asset_onboarding_task` (scope `sn_eam`). `sn_hamp_ztr_request`, `sn_hamp_ztr_task` and `sn_hamp_hw_asset_disposal_task` extend `task` directly, not `asset_task`.

HAM task pattern: each `sn_hamp_*` task mirrors an EAM one (`sn_hamp_asset_rma_task` / `sn_eam_rma_order_line_task`, `sn_hamp_asset_reclaim_task` / `sn_eam_reclaim_task`, `sn_hamp_loaner_asset_task` / `sn_eam_loaner_asset_task`, `sn_hamp_contract_asset_task` / `sn_eam_contract_asset_task`, `sn_hamp_hw_refresh_line_task` / `sn_eam_refresh_line_task`). The pairing is inferred from names and labels (`UNVERIFIED` as design intent).

---

## Row counts (rlwap2, from population_state, 2026-10-21)

| Table | Rows |
|---|---|
| `sn_itam_common_asset_order` (incl. child classes) | 25 |
| `sn_itam_common_asset_orderline` (incl. child classes) | 49 |
| `sn_itam_common_shipment` | 26 |
| `sn_itam_common_rma_order` | 32 |
| `sn_itam_common_disposal_order` | 24 |
| `sn_itam_common_move_order` | 24 |
| `sn_itam_common_repair_order` | 12 |
| `sn_hamp_rma_request` (separate root) | 8 |
| `sn_hamp_loaner_asset_order` | 5 |
| `sn_hamp_hardware_disposal` | 9 |

Not recorded in population_state, so not stated here: recall, resale, refresh line, reclaim line, donation, and all task tables (`UNVERIFIED`; count before building). Whether the 25/49 counts include child classes is not stated in the source (`UNVERIFIED`). The population note lists "disposals 9" and "RMA requests 8" under HAM, which map to the `sn_hamp_*` tables above; mapping inferred from names.

---

## Table details (own fields, key only)

Mandatory = dictionary flag (`YES` shown only where true). Fields `sys_*` omitted except `sys_class_name` where it matters.

### `asset_task` (Asset Task)

Parent: `task`. Inherits all `task` fields (number, state, short_description, assignment_group, assigned_to and so on); not repeated here. No own field has the dictionary mandatory flag (query of `mandatory=true` returned 0 rows).

| Column | Label | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|---|
| `asset` | Asset | reference | `alm_asset` | No | |
| `model` | Model | reference | `cmdb_model` | No | |
| `quantity` | Quantity | integer | - | No | |
| `stockroom` | Stockroom | reference | `alm_stockroom` | No | |
| `requested_for` | Requested for | reference | `sys_user` | No | |
| `asset_order` | Asset order | document_id | - | No | Read-only. Points at an order record; table named in `asset_order_table`. |
| `asset_order_table` | Asset order table | table_name | - | No | Read-only. |
| `asset_orderline` | Asset order line | document_id | - | No | Read-only. Table named in `asset_orderline_table`. |
| `asset_orderline_table` | Asset order line table | table_name | - | No | Read-only. |
| `failure_code` | Failure code | reference | `sn_ent_asset_service_code` | No | |
| `resolution_code` | Resolution code | reference | `sn_ent_asset_service_code` | No | |
| `task_name` | Task name | string | - | No | |
| `task_source` | Source of task | choice | - | No | Read-only. |
| `multi_asset` | Is multi asset | boolean | - | No | Read-only. |
| `substate` | Substate | integer | - | No | |
| `daas_account` | DaaS account | reference | `core_company` | No | Read-only. |

Because `asset_order` is a `document_id` field, the task-to-order link is polymorphic and can point at any of the order tables, including roots that do not extend `sn_itam_common_asset_order`. Which order tables actually populate it: `UNVERIFIED`.

### `sn_itam_common_asset_order` (Asset order)

Parent: none (root). Does **not** extend `task`: it carries its own `number`, `state`, `stage`, `active`, `opened_*`, `assigned_to` and so on. No own mandatory fields.

| Column | Label | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|---|
| `number` | Number | string | - | No | Read-only. |
| `short_description` | Short description | string | - | No | |
| `description` | Description | string | - | No | |
| `state` | State | integer | - | No | Read-only. |
| `stage` | Stage | workflow | - | No | Read-only. |
| `active` | Active | boolean | - | No | |
| `parent` | Parent | reference | `sn_itam_common_asset_order` | No | Self-reference. |
| `model` | Model | reference | `cmdb_model` | No | |
| `model_classes` | Model classes | glide_list | - | No | Read-only. |
| `asset` | Asset | reference | `alm_asset` | No | |
| `quantity` | Quantity | integer | - | No | Read-only. |
| `stockroom` | Stockroom | reference | `alm_stockroom` | No | |
| `location` | Location | reference | `cmn_location` | No | |
| `requested_for` | Requested for | reference | `sys_user` | No | |
| `assigned_to` | Assigned to | reference | `sys_user` | No | |
| `assignment_group` | Assignment group | reference | `sys_user_group` | No | |
| `opened_by` | Opened by | reference | `sys_user` | No | |
| `opened_at` | Opened | glide_date_time | - | No | |
| `due_date` | Due date | glide_date_time | - | No | |
| `current_task` | Current task | reference | `task` | No | Read-only. |
| `flow_context` | Flow context | reference | `sys_flow_context` | No | Read-only. |
| `daas_account` | DaaS account | reference | `core_company` | No | |
| `additional_info` | Additional info | string | - | No | |
| `work_notes` | Work notes | journal_input | - | No | |
| `sys_class_name` | Class | sys_class_name | - | No | |

### `sn_itam_common_asset_orderline` (Asset order line)

Parent: none (root). Same shape as the order table, with `parent` read-only and referencing the order. No own mandatory fields.

| Column | Label | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|---|
| `number` | Number | string | - | No | Read-only. |
| `parent` | Parent | reference | `sn_itam_common_asset_order` | No | Read-only. Order that owns the line. |
| `model` | Model | reference | `cmdb_model` | No | |
| `asset` | Asset | reference | `alm_asset` | No | |
| `quantity` | Quantity | integer | - | No | Read-only. |
| `stockroom` | Stockroom | reference | `alm_stockroom` | No | |
| `location` | Location | reference | `cmn_location` | No | |
| `state` / `stage` / `active` | State / Stage / Active | integer / workflow / boolean | - | No | `state` and `stage` read-only. |
| `assigned_to`, `assignment_group`, `opened_by` | - | reference | `sys_user`, `sys_user_group`, `sys_user` | No | |
| `current_task` | Current task | reference | `task` | No | Read-only. |
| `flow_context` | Flow context | reference | `sys_flow_context` | No | Read-only. |
| `daas_account` | DaaS account | reference | `core_company` | No | |

### `sn_itam_common_repair_order` and `sn_itam_common_repair_orderline`

`sn_itam_common_repair_order` (parent `sn_itam_common_asset_order`): no own fields beyond `sys_id` in the dictionary. Everything comes from the parent.

`sn_itam_common_repair_orderline` (parent `sn_itam_common_asset_orderline`), own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `evaluated_by` | Evaluated by | reference | `sys_user` | No |
| `evaluation_result` | Evaluation result | choice | - | No |
| `troubleshoot_result` | Troubleshoot result | choice | - | No |
| `repair_result` | Repair result | choice | - | No |
| `failure_code` | Failure code | reference | `sn_ent_asset_service_code` | No |
| `resolution_code` | Resolution code | reference | `sn_ent_asset_service_code` | No |

### `sn_itam_common_shipment` (Shipment)

Parent: none (root). No own mandatory fields. No reference field to an order or order line exists among its own fields; how a shipment is tied to an order is `UNVERIFIED` (may be via `asset_task` document fields or an m2m table).

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `shipment_number` | Shipment number | string | - | No |
| `tracking_number` | Tracking number | string | - | No |
| `stage` | Stage | workflow | - | No |
| `carrier` | Carrier | reference | `sn_itam_common_shipping_carrier` | No |
| `carrier_status`, `carrier_status_detail` | Carrier status / detail | string | - | No |
| `carrier_link` | Carrier link | url | - | No |
| `ship_date`, `receive_date` | Ship / receive date | glide_date_time | - | No |
| `carrier_pickup_date`, `carrier_delivered_date` | Carrier dates | glide_date_time | - | No |
| `shipped_from`, `shipped_to` | From / to | string | - | No |
| `shipped_by`, `received_by` | By | string | - | No |
| `shipment_quantity` | Shipment quantity | integer | - | No |
| `stale_shipment`, `ignore_stale_check` | Stale flags | boolean | - | No |
| `weight`, `currency`, `delivery_services_cost` | - | string | - | No |

The daily "ITAM: Process integration profiles and stale shipments" job reads and flags this table (`reference/relationships/job_to_table_map.md`, inferred).

### `sn_itam_common_rma_order` (RMA Order) and `sn_itam_common_rma_order_line`

`sn_itam_common_rma_order`, parent none (root). No own mandatory fields. Own fields found: `number`, `state` (integer), `stage` (workflow), `additional_info`, `flow_context`, `sys_class_name`, `sys_domain`.

`sn_itam_common_rma_order_line`, parent none (root):

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `rma_order` | RMA order | reference | `sn_itam_common_rma_order` | **YES** |
| `number` | Number | string | - | No |
| `stage` | Stage | workflow | - | No |
| `asset` | Asset | reference | `alm_asset` | No |
| `model` | Model | reference | `cmdb_model` | No |
| `quantity` | Quantity | integer | - | No |
| `stockroom` | Stockroom | reference | `alm_stockroom` | No |
| `rma_action` | RMA action | string | - | No |
| `vendor` | Vendor | reference | `core_company` | No |
| `vendor_rma_number` | Vendor RMA number | string | - | No |
| `vendor_action` | Vendor action | string | - | No |
| `vendor_tracking_number` | Vendor tracking number | string | - | No |
| `vendor_shipping_carrier` | Vendor shipping carrier | reference | `sn_itam_common_shipping_carrier` | No |
| `vendor_ship_date` | Vendor ship date | glide_date | - | No |
| `replacement_asset` | Replacement asset | reference | `alm_asset` | No |
| `replacement_model` | Replacement model | reference | `cmdb_model` | No |
| `replacement_asset_stockroom` | Replacement asset stockroom | reference | `alm_stockroom` | No |
| `shipping_carrier` | Shipping carrier | reference | `sn_itam_common_shipping_carrier` | No |
| `carrier` | Carrier | string | - | No |
| `tracking_number` | Tracking number | string | - | No |
| `ship_date` | Ship date | glide_date | - | No |
| `asset_received` | Asset received | string | - | No |
| `flow_context` | Flow context | reference | `sys_flow_context` | No |

Note the RMA order stores no asset or model of its own; those live on the line. Both `carrier` (string) and `shipping_carrier` (reference) exist on the line.

### `sn_itam_common_disposal_order` (Disposal Order)

Parent: none (root). Own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `stockroom` | Stockroom | reference | `alm_stockroom` | **YES** |
| `location` | Location | reference | `cmn_location` | **YES** |
| `assigned_to` | Assigned to | reference | `sys_user` | **YES** |
| `disposal_number` | Disposal number | string | - | No |
| `stage` | Stage | workflow | - | No |
| `vendor` | Vendor | reference | `core_company` | No |
| `vendor_order_id` | Vendor order ID | string | - | No |
| `carrier` | Carrier | reference | `sn_itam_common_shipping_carrier` | No |
| `tracking_number` | Tracking number | string | - | No |
| `shipped_to` | Shipped to | reference | `cmn_location` | No |
| `scheduled_date` | Scheduled date | glide_date_time | - | No |
| `pickup_contact` | Pickup contact | string | - | No |
| `pickup_details` | Pickup details | multi_two_lines | - | No |
| `certificate_of_disposal` | Certificate of disposal | string | - | No |
| `additional_info` | Additional info | multi_two_lines | - | No |
| `sys_class_name` | Class | sys_class_name | - | No |

EAM child `sn_eam_disposal_order` (scope `sn_eam`, "Enterprise Disposal Order"): own fields not queried (`UNVERIFIED`).

### `sn_itam_common_move_order` (Move order)

Parent: `task` (inherits number, state, assignment fields). Own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `from_location` | From location | reference | `cmn_location` | **YES** |
| `to_location` | To location | reference | `cmn_location` | **YES** |
| `move_date` | Move date | glide_date | - | **YES** |
| `requested_for` | Requested for | reference | `sys_user` | No |
| `include_child_locations` | Include child locations | boolean | - | No |
| `model_classes` | Model classes | glide_list | `sys_db_object` | No |
| `additional_info` | Additional info | string | - | No |

### `sn_itam_common_recall_order` (Recall Order)

Parent: none (root). Own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `model` | Model | reference | `cmdb_model` | **YES** |
| `models` | Models | glide_list | `cmdb_model` | **YES** |
| `remediation` | Remediation | string | - | **YES** |
| `number` | Number | string | - | No |
| `state` | State | integer | - | No |
| `recall_source` | Recall source | reference | `core_company` | No |
| `recall_notice_number` | Recall notice number | string | - | No |
| `remediate_by` | Remediate by | glide_date | - | No |
| `instruction` | Instruction | string | - | No |
| `serial_numbers`, `vins` | Serial numbers / VINs | string | - | No |
| `location` | Location | reference | `cmn_location` | No |
| `include_child_locations` | Include child locations | boolean | - | No |
| `model_classes` | Model classes | glide_list | `sys_db_object` | No |
| `assigned_to` | Assigned to | reference | `sys_user` | No |
| `assignment_group` | Assignment group | reference | `sys_user_group` | No |
| `additional_info` | Additional info | string | - | No |

### `sn_itam_common_resale_order` (Resale Order)

Parent: none (root). Scope `sn_eam`. Own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `stockroom` | Stockroom | reference | `alm_stockroom` | **YES** |
| `location` | Location | reference | `cmn_location` | **YES** |
| `number` | Number | string | - | No |
| `stage` | Stage | workflow | - | No |
| `vendor` | Vendor | reference | `core_company` | No |
| `vendor_order_id` | Vendor order ID | string | - | No |
| `carrier` | Carrier | reference | `sn_itam_common_shipping_carrier` | No |
| `tracking_number` | Tracking number | string | - | No |
| `shipped_to` | Shipped to | reference | `cmn_location` | No |
| `assigned_to` | Assigned to | reference | `sys_user` | No |
| `scheduled_date` | Scheduled date | glide_date_time | - | No |
| `pickup_contact` | Pickup contact | string | - | No |
| `pickup_details` | Pickup details | multi_two_lines | - | No |
| `certificate_of_resale` | Certificate of resale | string | - | No |
| `additional_info` | Additional info | multi_two_lines | - | No |

### `sn_itam_common_refresh_line` (Asset Refresh Line)

Parent: none (root). Own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `replacement_asset` | Replacement asset | reference | `alm_asset` | **YES** |
| `replacement_model` | Replacement model | reference | `cmdb_model` | **YES** |
| `number` | Number | string | - | No |
| `stage` | Stage | workflow | - | No |
| `asset` | Asset | reference | `alm_asset` | No |
| `location` | Location | reference | `cmn_location` | No |
| `request_item` | Request item | reference | `sc_req_item` | No |
| `scheduled_date` | Scheduled date | glide_date_time | - | No |
| `is_reclaimed` | Is reclaimed | string | - | No |
| `flow_context` | Flow context | reference | `sys_flow_context` | No |
| `additional_info` | Additional info | string | - | No |

The dictionary flags `replacement_asset` and `replacement_model` as mandatory, but how that is enforced for a script insert vs a UI form is `UNVERIFIED`.

### `sn_itam_common_reclaim_line` (Asset Reclamation Line)

Parent: none (root). Own fields:

| Column | Label | Type | Reference | Mandatory |
|---|---|---|---|---|
| `asset_reclaim_request` | Asset reclaim request | reference | `asset_reclamation_request` | **YES** |
| `asset` | Asset | reference | `alm_asset` | **YES** |
| `number` | Number | string | - | No |
| `stage` | Stage | workflow | - | No |
| `flow_context` | Flow context | reference | `sys_flow_context` | No |
| `additional_info` | Additional info | string | - | No |

### `sn_itam_common_loaner_asset_order` (Loaner Asset Order)

Parent: `task`. Own fields (no mandatory):

`model` (reference `cmdb_model`), `asset` (reference `alm_asset`), `asset_stockroom` (reference `alm_stockroom`), `requested_for` (reference `sys_user`), `stage` (workflow), `request_type`, `justification`, `loaner_order_status` (string), `start_date`, `return_date`, `returned_on`, `preparation_start_date` (date), `lead_time` (integer), `is_asset_functional` (string), `asset_returned`, `asset_prepared`, `is_waitlisted` (boolean), `flow_context` (reference `sys_flow_context`).

---

### `itam_aia_log` (AI agent audit log)

Verified on rlwap4, 2026-10-26 (`sys_dictionary`, read-only). Own fields, none mandatory:

| Field | Type | Reference |
|---|---|---|
| `aia_feature` | string | |
| `number` | string | |
| `source` | document_id | (record on `source_table`) |
| `source_table` | string | |
| `user` | reference | `sys_user` |

Plus the standard `sys_id`, `sys_created_on/by`, `sys_updated_on/by`, `sys_mod_count`, `sys_domain`. Parent table and row counts: `UNVERIFIED`. Written by flows (for example the PO extraction flow sets `aia_feature=purchase_order_document_extraction`; see `reference/flows/ITAM_Common_flows.md`). It has no field suited to the source tag, so flow-created rows must be found for cleanup through `source` / `source_table` pointing at tagged records.

---

## UNVERIFIED / not covered

- Fields of the EAM child tables (`sn_eam_*`) and HAM roots (`sn_hamp_hardware_disposal`, `sn_hamp_rma_request`, etc.): only their `super_class` was read.
- Field detail of `donation_order`, `donation_task`, the 14 `sn_itam_common_*_task` tables, `sn_contract_renewal_task`, `consume_asset_task`, and the onboarding order/line tables.
- UI policy, business rule and flow-driven requirements (the dictionary `mandatory` flag is the only check made).
- How shipments link to orders; which order tables `asset_task.asset_order` actually references.
- Row counts for tables not in `rlwap2_population_state.md`.
- `SN-Get-Table-Schema` for `sn_itam_common_shipment` failed once (ECONNRESET); shipment fields came from `sys_dictionary` instead.
