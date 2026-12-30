Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.0.0, sn_itam_common 15.0.0 | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

# Hardware Asset Table Reference: `alm_hardware`

**Instance:** the reference instance (read-only verification)
**Parent table:** `alm_asset` (Asset)
**Child tables:** none (sys_db_object query for `super_class.name=alm_hardware` returned only `alm_hardware` itself)
**Rows on the reference instance:** 2,840 (population state, 2026-10-21); `alm_asset` total 29,683
**Related docs:** `../instance-notes/rlwap2_Table_Schema_Reference.md` sec. 2 and 6.2 (summary), `HAM_Stockroom_and_Transfer.md`, `HAM_Lifecycle_Refresh_Audit.md`, `HAM_RMA_and_Disposal.md`, `../relationships/CMDB_Asset_Reconciliation_Data_Quality.md`

How this was verified: `SN-Get-Table-Schema` on `alm_hardware` returns only the fields defined on the table itself (18 columns). The inherited `alm_asset` fields were read from `sys_dictionary` (`name=alm_asset`, 144 elements, collection rows excluded). Field labels, types, reference targets and the mandatory flag are as returned. Choice values, defaults and business-rule behaviour were NOT read and are marked `UNVERIFIED` where a description depends on them.

---

## Mandatory Fields Summary

**Mandatory on `alm_hardware` (dictionary-level):** none. All 18 own fields returned `mandatory=false`.

**Inherited mandatory from `alm_asset`:**
- `model_category` (Model category) -> `cmdb_model_category`
- `model` (Model) -> `cmdb_model`
- `quantity` (Quantity) -> integer

**Total mandatory for a valid insert:** 3 (all inherited). Note `alm_asset` has no `name` column; `display_name` is the label field (see Identifiers).

---

## Fields Defined on `alm_hardware`

Own fields, mostly mobile device and MDM enrollment data plus refresh and risk flags.

### Mobile device and enrollment

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `imei` | IMEI | string(40) | - | No | Mobile device IMEI. |
| `phone_number` | Phone number | string(40) | - | No | SIM phone number. |
| `carrier` | Carrier | reference | `core_company` | No | Mobile carrier. |
| `platform` | Platform | string(80) | - | No | Device platform (free text). |
| `ownership` | Ownership | string(80) | - | No | Ownership model (free text, e.g. corporate / BYOD). Values in use `UNVERIFIED`. |
| `device_activated` | Device activated | string(40) | - | No | Activation indicator (string, not boolean). |
| `onboarding_status` | Onboarding status | choice | - | No | MDM onboarding status. Choice list `UNVERIFIED`. |
| `enrollment_id` | Enrollment ID | string(80) | - | No | MDM enrollment ID. |
| `enrollment_name` | Enrollment name | string(80) | - | No | MDM enrollment name. |
| `enrollment_state` | Enrollment state | string(80) | - | No | Current MDM state. |
| `enrollment_date` | Enrollment date | glide_date | - | No | Date enrolled. |
| `last_enrolled` | Last enrolled | glide_date | - | No | Most recent enrollment event. |
| `pre_enrollment_id` | Pre-enrollment ID | string(80) | - | No | Pre-enrollment identifier. |
| `mac_address` | MAC Address (Deprecated) | string(40) | - | No | Deprecated. Use `alm_asset.mac_addr` (see Identifiers). |

### Refresh, risk and contract

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `eligible_for_refresh` | Eligible for refresh | boolean | - | No | **Read-only.** Set by the weekly job SAM - Calculate Asset Refresh Eligibility (`SAMRefreshEligibityCalculator`) where the record was created longer ago than the model's `useful_life` in months; never cleared (read on rlwbz1, 2026-12-30). Making it happen for new records: script 165, `reference/use-cases/HAM_working_estate.md`. |
| `upgrade_eligible_date` | Upgrade eligible date | glide_date | - | No | Date the device becomes eligible for upgrade or refresh. Writable. |
| `risk_score` | Failure risk score | string(40) | - | No | **Read-only.** Calculated failure risk. Calculation source `UNVERIFIED`. |
| `service_contract` | Service contract | reference | `ast_contract` | No | Contract linked to the device. |

---

## Inherited from `alm_asset` (relevant to HAM)

All are available on `alm_hardware` records. Types and targets from `sys_dictionary`.

### Core identity and model

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `model_category` | Model category | reference | `cmdb_model_category` | **YES** | Category of the model (e.g. Computer, Server). |
| `model` | Model | reference | `cmdb_model` | **YES** | The hardware model. For HAM normalization this should be a `cmdb_hardware_product_model`; see `HAM_Hardware_Model_Normalization.md`. |
| `quantity` | Quantity | integer | - | **YES** | Normally 1 for a serialized hardware asset. |
| `sys_class_name` | Class | sys_class_name | - | No | `alm_hardware` for these records. |
| `ci` | Configuration Item | reference | `cmdb_ci` | No | Paired CI. Primary asset-to-CI link; see `../relationships/CMDB_Asset_Reconciliation_Data_Quality.md`. |
| `parent` | Parent | reference | `alm_asset` | No | Parent asset (bundles, components). |
| `model_component_id` | Model component | reference | `cmdb_m2m_model_component` | No | Model component this asset fulfils. |

### Identifiers

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `asset_tag` | Asset tag | string | - | No | Natural key candidate for idempotent scripts together with `serial_number`. Uniqueness enforcement `UNVERIFIED`. |
| `serial_number` | Serial number | string | - | No | Natural key candidate. Drives CI naming (`<serial> - <model>`) per `job_to_table_map.md`. |
| `display_name` | Display name | string | - | No | Label field. Derivation rule `UNVERIFIED`. |
| `mac_addr` | MAC address | string | - | No | Synced to CI only when property `com.sn_itam_common.mac_address_sync` is true (per job map). |
| `rfid_tag` | RFID tag | reference | `sn_itam_common_rfid_asset` | No | RFID tag record (1,143 rows exist). |

### State and lifecycle

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `install_status` | State | integer | - | No | Asset state. Stored as integer; label "State". Per job map, 6 is used by the model-and-stockroom job as the "In stock" state. Full choice list `UNVERIFIED`. |
| `substatus` | Substate | string | - | No | Substate (e.g. available, reserved, pending install, pending transfer per job map). Full list `UNVERIFIED`. Set on insert with `install_status` = In stock, the platform keeps `available`, `defective`, `pending_repair` and `pending_disposal` as entered (verified on rlwap4, 2026-12-07, script 150: 100 inserts, none changed). |
| `old_status` | Old status | string | - | No | Previous state. |
| `old_substatus` | Old substatus | string | - | No | Previous substate. |
| `life_cycle_stage` | Life Cycle Stage | reference | `life_cycle_stage` | No | Platform lifecycle stage (separate from HAM model lifecycle). |
| `life_cycle_stage_status` | Life Cycle Stage Status | reference | `life_cycle_stage_status` | No | Status within the stage. |
| `asset_function` | Asset function | choice | - | No | Function of the asset. Choices `UNVERIFIED`. |
| `retirement_date` | Scheduled retirement | glide_date | - | No | Planned retirement date. |
| `retired` | Retired date | glide_date | - | No | Actual retirement date. |
| `install_date` | Installed | glide_date_time | - | No | Install date. |
| `checked_in` / `checked_out` | Checked in / Checked out | glide_date_time | - | No | Check-in and check-out timestamps. |
| `assigned` | Assigned | glide_date_time | - | No | When assigned. |
| `cmn_end_of_useful_life` | End of useful life | glide_date_time | - | No | Common (ITAM) EOL field. |
| `cmn_first_used` / `cmn_last_used` | First used / Last used | glide_date_time | - | No | Usage timestamps. |

### Ownership and location

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `assigned_to` | Assigned to | reference | `sys_user` | No | User holding the asset. |
| `owned_by` | Owned by | reference | `sys_user` | No | Owner. |
| `managed_by` | Managed by | reference | `sys_user` | No | Manager. |
| `supported_by` | Supported by | reference | `sys_user` | No | Support contact. |
| `support_group` | Support group | reference | `sys_user_group` | No | Support group. |
| `reserved_for` | Reserved for | reference | `sys_user` | No | User the asset is reserved for (substate reserved). |
| `company` | Company | reference | `core_company` | No | Owning company. |
| `department` | Department | reference | `cmn_department` | No | Department. |
| `cost_center` | Cost center | reference | `cmn_cost_center` | No | Cost center. |
| `location` | Location | reference | `cmn_location` | No | Location. |
| `stockroom` | Stockroom | reference | `alm_stockroom` | No | Stockroom when in stock. See `HAM_Stockroom_and_Transfer.md`. |
| `aisle_space_location` | Aisle and space | reference | `sn_itam_common_aisle_space` | No | Current aisle/space (replaces deprecated string fields). |
| `sn_itam_common_aisle` / `sn_itam_common_space` | Aisle (deprecated) / Space (deprecated) | string | - | No | Deprecated. |
| `account` / `consumer` / `primary_contact` | Account / Consumer / Primary Contact | reference | `customer_account` / `csm_consumer` / `customer_contact` | No | CSM-side links. |

### Financial and acquisition

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `cost` | Cost | currency | - | No | Purchase cost. |
| `purchase_date` | Purchased | glide_date | - | No | Purchase date. |
| `warranty_expiration` | Warranty expiration | glide_date | - | No | Warranty end. |
| `vendor` | Vendor | reference | `core_company` | No | Vendor. |
| `po_number` / `invoice_number` | PO number / Invoice number | string | - | No | Purchase references. |
| `acquisition_method` | Acquisition method | string | - | No | How acquired. |
| `order_date` | Ordered | glide_date_time | - | No | Order date. |
| `delivery_date` | Order received | glide_date_time | - | No | Receipt date. |
| `due` / `due_in` | Due / Due in | glide_date_time / string | - | No | Due date and text. |
| `purchase_line` | Purchase order line | reference | `proc_po_item` | No | Legacy procurement line. |
| `purchase_order` / `purchase_order_line` | Purchase order / line | reference | `sn_shop_purchase_order` / `sn_shop_purchase_order_line` | No | Shop procurement links. |
| `receiving_line` | Receiving line | reference | `proc_rec_slip_item` | No | Legacy receiving line. |
| `receipt` / `receipt_task` | Receipt / Receipt task | reference | `sn_shop_receipt` / `sn_shop_receipt_task` | No | Shop receipt links. |
| `shipment_detail` | Shipment detail | reference | `sn_shop_shipment_details` | No | Shipment link. |
| `request_line` | Request line | reference | `sc_req_item` | No | Originating request item. |
| `depreciation` | Depreciation | reference | `cmdb_depreciation` | No | Depreciation schedule. |
| `depreciation_date` / `depreciated_amount` | Depreciation effective date / Depreciated amount | glide_date_time / currency | - | No | Depreciation values. |
| `residual` / `residual_date` / `salvage_value` | Residual value / Residual date / Salvage value | currency / glide_date / currency | - | No | End-of-life value. |
| `gl_account` / `expenditure_type` | GL account / Expenditure type | string | - | No | Accounting codes. |
| `beneficiary` | Beneficiary | reference | `core_company` | No | Beneficiary company. |
| `cmn_asset_tco` / `cmn_asset_tco_benchmark_status` | Asset TCO / TCO Benchmark Status | currency / string | - | No | TCO values (TCO jobs). |

### Lease (both sets exist)

Two parallel sets of lease fields exist on `alm_asset`. Which set the UI and jobs use is `UNVERIFIED`; populate the plain set and check before relying on the `cmn_` set.

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `lease_contract` | Lease contract | reference | `ast_contract` | No | Lease contract (plain set). |
| `lease_id` | Lease contract | string | - | No | Lease identifier text. |
| `lease_expiration_date` | Lease expiration date | glide_date | - | No | Lease end (plain set). |
| `lease_term_months` | Lease term (months) | integer | - | No | Term (plain set). |
| `monthly_lease_payment` | Monthly lease payment | currency | - | No | Payment (plain set). |
| `cmn_lease_contract` | Lease contract | reference | `ast_contract` | No | `cmn_` set. |
| `cmn_lease_expiration_date` | Lease expiration date | glide_date | - | No | `cmn_` set. |
| `cmn_lease_term_months` | Lease term (months) | integer | - | No | `cmn_` set. |
| `cmn_monthly_lease_payment` | Monthly lease payment | currency | - | No | `cmn_` set. |

### Refresh, audit, attestation, disposal, resale

The plain field and the `sn_itam_common_` field with the same label both exist. The plain-name audit and disposal references point at `sn_hamp_*` tables; the `sn_itam_common_` ones point at `sn_itam_common_*` tables. Which pair the instance populates is `UNVERIFIED`.

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `refresh_request_line` | Refresh request line | reference | `sc_req_item` | No | Catalog request for refreshing this asset. |
| `sn_itam_common_refresh_request_line` | refresh request line | reference | `sc_req_item` | No | ITAM Common variant. |
| `sn_itam_common_refresh_line` | refresh line | reference | `sn_itam_common_refresh_line` | No | ITAM Common refresh line. |
| `cmn_refresh_score` | Refresh score | string | - | No | Refresh score. |
| `like_kind_exchange` | Like-kind exchange | reference | `alm_asset` | No | Replacement asset in an exchange. |
| `audit_number` | Audit number | reference | `sn_hamp_asset_audit` | No | Latest HAM audit. |
| `sn_itam_common_audit_number` | Audit number | reference | `sn_itam_common_asset_audit` | No | ITAM Common audit. |
| `last_audit_date` / `sn_itam_common_last_audit_date` | Last audit date | glide_date | - | No | Two copies. |
| `last_audit_state` / `sn_itam_common_last_audit_state` | Last audit state | string | - | No | Two copies. |
| `audited_by` / `sn_itam_common_audited_by` | Audited by | reference | `sys_user` | No | Two copies. |
| `audit_type` / `sn_itam_common_audit_type` | Audit type | string | - | No | Two copies. |
| `attestation_number` | Attestation number | reference | `sn_itam_common_asset_attestation` | No | Latest attestation. |
| `last_attestation_date` / `last_attestation_state` / `attested_by` | Last attestation date / state / Attested by | glide_date / string / reference `sys_user` | - | No | Attestation results. |
| `disposal_order_number` | Disposal order number | reference | `sn_hamp_hardware_disposal` | No | HAM disposal order. |
| `sn_itam_common_disposal_order_number` | Disposal order number | reference | `sn_itam_common_disposal_order` | No | ITAM Common disposal order. |
| `disposal_date` / `sn_itam_common_disposal_date` | Disposal date | glide_date | - | No | Two copies. |
| `disposal_reason` | Disposal reason | string | - | No | Reason. |
| `disposal_vendor` / `sn_itam_common_disposal_vendor` | Disposal vendor | reference | `core_company` | No | Two copies. |
| `vendor_disposal_order_id` / `sn_itam_common_vendor_disposal_order_id` | Vendor disposal order ID | string | - | No | Two copies. |
| `sn_itam_comm_resale_order_num` | Resale order number | reference | `sn_itam_common_resale_order` | No | Resale order. |
| `resale_price` / `resold_value` | Resale price / Resold value | price / currency | - | No | Resale values. |
| `active_to` | Active transfer order | boolean | - | No | An active transfer order exists for the asset. |

### Risk, DaaS, integration and control flags

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `asset_risk_likelihood` | Failure likelihood | reference | `sn_asset_cmn_risk_likelihood_config` | No | Risk likelihood. |
| `asset_risk_impact` | Failure impact | reference | `sn_asset_cmn_risk_impact_config` | No | Risk impact. |
| `model_override_risk` | Override model risk | boolean | - | No | Override model-level risk. |
| `daas_asset` / `daas_account` | DaaS asset / DaaS account | boolean / reference `core_company` | - | No | Device-as-a-service flags. |
| `excluded_from_ham` | Exclude from HAM features | boolean | - | No | Excludes the asset from HAM processing (counted in audits as "Excluded from HAM"). |
| `ot_entity` | OT entity | boolean | - | No | Operational technology asset. |
| `pre_allocated` | Pre-allocated | boolean | - | No | Pre-allocated flag. |
| `skip_sync` / `skip_sync_to_ib` | Skip sync / Skip sync to ib | boolean | - | No | Exclude from CI sync and Install Base sync. |
| `install_base` | Install Base | reference | `sn_install_base_item` | No | Install Base item. |
| `process_table` / `process_id` | Process table / Process ID | table_name / document_id | - | No | Process acting on the record. |
| `sn_itam_common_process_table` / `sn_itam_common_process_id` | Process table / Process ID | table_name / document_id | - | No | ITAM Common variants. |
| `justification` | Justification | string | - | No | Business justification. |
| `comments` / `work_notes` | Comments / Work notes | string / journal_input | - | No | Notes. |

### System fields

`sys_id`, `sys_created_on`, `sys_created_by`, `sys_updated_on`, `sys_updated_by`, `sys_mod_count`, `sys_domain` (domain_id), `sys_domain_path`. All not mandatory.

---

## Custom Fields (Instance-Specific `u_`)

| Column Name | Label | Type | Defined on | Notes |
|---|---|---|---|---|
| `u_eligible_for_a_new_laptop` | Eligible for a new laptop | glide_date | `alm_asset` | Inherited by `alm_hardware`. A refresh-eligibility date added by a customer on the instance, not a product field. Distinct from the platform `upgrade_eligible_date` and read-only `eligible_for_refresh`. How it is populated is `UNVERIFIED`. |

No `u_` fields are defined on `alm_hardware` itself. `u_purchase_type`, listed in `alm_license_Table_Reference.md`, does not appear in the `alm_asset` dictionary, so it is not inherited by `alm_hardware`.

---

## Key Related Lists (Child Tables)

Derived from reference fields found in dictionary reads on this instance. Related-list labels on the form are `UNVERIFIED`.

| Related list | Table | Reference field | Doc |
|---|---|---|---|
| Transfer order lines | `alm_transfer_order_line` | `asset` | `HAM_Stockroom_and_Transfer.md` |
| Refresh lines | `sn_hamp_hw_refresh_line` | `asset`, `replacement_asset` | `HAM_Lifecycle_Refresh_Audit.md` |
| Reclamation lines | `sn_hamp_asset_reclaim_line` | `asset` | `HAM_Lifecycle_Refresh_Audit.md` |
| Audit scanned assets | `sn_hamp_m2m_audit_asset` | `asset` | `HAM_Lifecycle_Refresh_Audit.md` |
| Loaner orders | `sn_hamp_loaner_asset_order` | `asset` | `HAM_Lifecycle_Refresh_Audit.md` |
| RMA request lines | `sn_hamp_rma_request_line` | `asset`, `replacement_asset` | `HAM_RMA_and_Disposal.md` |
| Planned disposal assets | `sn_hamp_m2m_hw_asset_disposal` | `hardware` | `HAM_RMA_and_Disposal.md` |
| Entitlement device allocations | `alm_entitlement_asset` | UNVERIFIED (field name not read) | `../instance-notes/rlwap2_Table_Schema_Reference.md` sec. 2.2 |

---

## Table Hierarchy

```mermaid
graph TD
  cmdb[cmdb / CMDB base] --> alm_asset
  alm_asset --> alm_hardware
  alm_asset --> alm_license
  alm_asset --> alm_consumable
  alm_asset --> alm_pallet
  alm_hardware -.ci.-> cmdb_ci
  alm_hardware -.model.-> cmdb_model
  alm_hardware -.stockroom.-> alm_stockroom
```

Parent confirmed: `alm_hardware.super_class` resolves to `alm_asset`. The base above `alm_asset` is not queried here and the `cmdb` node is `UNVERIFIED`; the existing `alm_license` doc shows the same chain. `alm_hardware` has no child classes on rlwap2.

---

## Notes for builds

- Hardware class choice: records inserted into `alm_hardware` have `sys_class_name=alm_hardware`. Computers, servers and network gear all live here; the paired CI class (`cmdb_ci_computer`, etc.) is on the `ci` field.
- Read-only fields (`eligible_for_refresh`, `risk_score`) cannot be set through the normal form path. Whether a script-side insert can set them is `UNVERIFIED`; prefer driving them via `upgrade_eligible_date` and model lifecycle data.
- Idempotency key: `serial_number` plus `model`, or `asset_tag`. Uniqueness is not confirmed as enforced.
- Tag demo records with a source marker per repo CLAUDE.md. Which free-text field to use (`comments` or `justification`) is a build decision, not verified on the instance.
