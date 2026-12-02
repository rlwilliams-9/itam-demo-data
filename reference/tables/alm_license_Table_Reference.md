# Software Entitlement Table Reference: `alm_license`

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.7, sn_itam_common 15.1.4 | Verified: 2026-10-29 (rlwap4; field names, reference targets and mandatory flags compared for all 171 rows; types and descriptions not re-checked)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

**Source:** field table generated May 2026 from an Australia Patch 1 schema dump, then spot-checked against rlwap2.  
**Verified 2026-10-29 on rlwap4:** every column row below was compared with `sys_dictionary` for `alm_license` and `alm_asset` (name, reference target, mandatory flag). 156 of 171 match; 15 are **not in the target instance's dictionary** (listed under "Not on rlwap4" at the end) and no reference or mandatory flag differs. The 7 mandatory fields hold (`purchased_rights`, `product_type`, `license_metric`, `software_model` on `alm_license`; `model_category`, `model`, `quantity` on `alm_asset`). One own field is not in this doc: `ai_automation_type` (string). Types, descriptions and the "Common values" lists were not re-checked, so those stay as first written.  
**Earlier check, 2026-10-22 on the reference instance:** the 7 mandatory fields; type, reference target and mandatory flag for 11 fields (`software_model`, `purchased_rights`, `product_type`, `license_metric`, `metric_group`, `publisher_part_number`, `rights`, `unlimited_license`, `maintenance`, `license_duration`, `agreement_type`); the two `u_` fields and which table each sits on. **Description text and types were UNVERIFIED against patch 5 and still are.**  
**Parent Table:** `alm_asset` (Asset), which is a root table (no parent)  
**Module Path:** Software Asset > Entitlements > Software Entitlements

---

> **Scope of this doc:** the field dictionary only (name, type, reference, mandatory). What each field does to the license position, the business rules that compute fields, and how to create an entitlement through the real UI flow are in `SAM_Entitlement_Records.md`; allocations are in `SAM_Entitlement_Allocations.md`.

## Mandatory Fields Summary

**Mandatory on `alm_license` (dictionary-level):**
- `software_model` — Software model
- `purchased_rights` — Purchased rights
- `product_type` — License type
- `license_metric` — License metric

**Inherited mandatory from `alm_asset`:**
- `model_category` — Model category
- `model` — Model
- `quantity` — Quantity

**Total mandatory for a valid insert:** All 7 fields above must be populated.

---

## Complete Field Reference

### Core License & Entitlement Fields

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `software_model` | Software model | reference | `cmdb_software_product_model` | **YES** | The normalized software product model this entitlement covers. This is the primary link between the entitlement and the software installations/discovery models that reconciliation evaluates. Every entitlement must reference exactly one software model. |
| `purchased_rights` | Purchased rights | integer | — | **YES** | The total number of license rights purchased under this entitlement. This is the "rights owned" numerator in the compliance equation. For pack-based licensing, this equals `number_of_packs × rights_per_license_pack`. Locked by the system when a maintenance entitlement is linked via `parent`. |
| `rights` | Active rights | integer | — | No | The currently active/effective rights count. May differ from `purchased_rights` if maintenance has expired, rights have been transferred, or partial retirement has occurred. Used by reconciliation as the actual "rights available" value. |
| `product_type` | License type | string | — | **YES** | The type of license agreement. Common values: Perpetual, Subscription, Maintenance, OEM, Freeware, Site License, Enterprise, Academic, Trial, Evaluation. Determines lifecycle behavior and renewal logic. |
| `license_metric` | License metric | reference | `samp_sw_license_metric` | **YES** | The specific unit of measure SAM uses to calculate rights consumed during reconciliation. Examples: Per Device, Per User, Per Named User, Per Processor, PVU, Per Core. Must be a valid metric within the selected `metric_group`. |
| `metric_group` | Metric group | reference | `samp_sw_metric_group` | No | The publisher-specific or common metric framework that filters available license metrics. Values: Common (default), Microsoft, Oracle, IBM, Adobe, SAP, Custom, etc. Set automatically when a PPN is matched against the content library. |
| `publisher_part_number` | Publisher part number | reference | `samp_sw_product_definition` | No | The publisher's SKU/part number from the SAM Content Library. When populated, the content library auto-populates `software_model`, `product_type`, `metric_group`, and `license_metric`. This is the primary mechanism for entitlement setup in mature SAM deployments. |
| `license_key` | License Key | string | — | No | The actual software license key or activation code associated with this entitlement. Free-text field. For structured key management, use the License Keys related list (`samp_sw_license_key`) instead. |
| `unlimited_license` | Unlimited license | boolean | — | No | When true, marks this entitlement as having unlimited rights. Overrides `purchased_rights` in reconciliation — the product will always show as compliant regardless of installation count. Use for enterprise/site-wide agreements. |
| `unrestricted_consumption` | Unrestricted consumption | boolean | — | No | When true, consumption is not limited or enforced. Similar to `unlimited_license` but applies to consumption-based metrics rather than install counts. |
| `rights_per_license_pack` | Rights per license pack | integer | — | No | The number of individual rights contained in each license pack. Used with `number_of_packs` to calculate `purchased_rights` for pack-based SKUs (e.g., a 5-user pack with 10 packs = 50 purchased rights). |
| `number_of_packs` | Number of packs | integer | — | No | The number of license packs purchased. Multiplied by `rights_per_license_pack` to derive total `purchased_rights`. |
| `license_metric_result` | License metric result | reference | `samp_license_metric_result` | No | Link to the most recent reconciliation result for this entitlement's software model and license metric combination. Populated automatically after reconciliation completes. Provides the compliance position (over-licensed, under-licensed, compliant). |
| `maintenance` | Active maintenance | boolean | — | No | Indicates whether active maintenance/Software Assurance is in effect for this entitlement. When true, the entitlement may qualify for upgrade rights, downgrade rights, and version migration benefits depending on publisher rules. |
| `maintenance_expiration_date` | Maintenance expiration date | glide_date | — | No | The date when maintenance/Software Assurance coverage expires. After this date, `maintenance` should flip to false and upgrade/downgrade rights may be affected depending on publisher rules. |
| `subscription_period` | Subscription period | string | — | No | The billing period for subscription licenses (Monthly, Annual, Multi-year). Used for cost calculation and renewal tracking. |
| `license_duration` | License duration | string | — | No | Descriptor for the license term length (e.g., "1 Year", "3 Year", "Perpetual"). Informational field used in reporting and renewal calendars. |
| `license_yearly_cost` | Yearly cost | currency | — | No | Annualized cost of the entitlement. For subscriptions, this is the recurring annual fee. For perpetual licenses with maintenance, this may reflect the maintenance annual cost. Used in optimization and cost reporting. |
| `agreement_type` | Agreement type | string | — | No | The commercial agreement framework (e.g., Enterprise Agreement, Select Plus, Open License, CSP, MOSP). Informational field for contract context. |
| `product_instance_id` | Product instance identifier | string | — | No | External system identifier for the product instance. Used by integrations (e.g., Microsoft 365, SaaS connectors) to correlate entitlements with external subscription management systems. |
| `data_source` | Data source | string | — | No | Identifies how or where this entitlement record originated (e.g., "Manual", "Import", "M365 Integration", "Procurement"). Used for audit trail and data governance. |

### Entitlement Relationships

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `parent` | Parent | reference | `alm_asset` | No | Links a maintenance or Software Assurance entitlement to its parent baseline entitlement. When set, the parent's `purchased_rights` field is locked by the system to prevent accidental modification. Also used for entitlement hierarchies (suite → component). |
| `source_entitlement` | Source entitlement | reference | `alm_license` | No | References the original entitlement from which this record was derived. Used in scenarios like entitlement splitting, migration, or when a new entitlement is created from an existing one during true-up. |
| `merged_into` | Merged into | reference | `alm_license` | No | When entitlements are consolidated, this field points to the surviving/target entitlement record. The merged record is typically retired. |
| `is_merged_license` | Is merged license | boolean | — | No | Flag indicating this entitlement was created as the result of merging two or more entitlements. |
| `upgrade_entitlement` | Upgraded Entitlements | reference | `samp_upgraded_entitlement` | No | Links to upgrade entitlement tracking when version upgrade rights have been exercised (e.g., upgrading from Office 2019 to Office 2021 under Software Assurance). |
| `specific_version_updated` | Updated to specific version | boolean | — | No | Indicates the entitlement has been updated to target a specific product version, typically through a version upgrade or downgrade action. |
| `playbook_entitlement_setup` | Entitlement Setup ID | reference | `sam_playbook_entitlement_setup` | No | Links to the SAM Guided Experience (playbook) record that was used to create this entitlement. Provides audit trail back to the guided setup workflow. |
| `reserve_entitlement` | Reserve entitlement | boolean | — | No | When true, this entitlement is held in reserve and not consumed during reconciliation. Used for pre-purchased licenses that haven't been deployed yet or for holding buffer stock. |
| `reserved_for` | Reserved for | reference | `sys_user` | No | The user for whom this reserved entitlement is being held. |

### Allocation & Reconciliation Controls

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `allocations_available` | Allocations available | integer | — | No | Calculated field showing remaining unallocated rights (purchased rights minus allocated rights). Used by the allocation engine and displayed on the entitlement form. |
| `pre_allocated` | Pre-allocated | boolean | — | No | Indicates rights have been pre-allocated to specific devices or users before reconciliation runs. Pre-allocated entitlements are consumed first during reconciliation. |
| `assigned_condition` | Assigned condition | conditions | — | No | An encoded query condition that defines automatic assignment rules. When reconciliation runs, installations matching this condition are automatically assigned to this entitlement. |
| `entitlement_condition` | Allocated condition | conditions | — | No | An encoded query condition that controls which devices/users can be allocated against this entitlement. Acts as a filter to restrict allocation scope (e.g., only computers in a specific location or department). |
| `total_units` | Total units | integer | — | No | Total unit count for the entitlement. May differ from `purchased_rights` in scenarios involving complex pack math or unit-based licensing. |

### Dates & Lifecycle

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `install_status` | State | integer | — | No | The lifecycle state of the entitlement asset record. Values: In use (1), In stock (6), Retired (7), Missing (8), etc. Inherited from `alm_asset`. Only entitlements in "In use" state are included in reconciliation. |
| `substatus` | Substate | string | — | No | Secondary lifecycle qualifier within the current state (e.g., "Available", "Pending install", "Pre-allocated"). Provides granularity beyond the primary state. |
| `old_status` | Old status | string | — | No | Stores the previous state value before the most recent state transition. Used by workflows and business rules that need to know the prior state. |
| `old_substatus` | Old substatus | string | — | No | Stores the previous substate value before the most recent transition. |
| `start_date` | Start date | glide_date | — | No | The date when this entitlement becomes effective/active. For subscriptions, this is the subscription start date. Used in reconciliation date filtering and renewal calendar. |
| `end_date` | End date | glide_date | — | No | The date when this entitlement expires. Critical for subscription and maintenance types. After this date, the entitlement may no longer contribute active rights to reconciliation depending on configuration. Drives the Renewals Calendar view in SAM Workspace. |
| `purchase_date` | Purchased | glide_date | — | No | The date the license was purchased. Used for financial reporting, depreciation calculations, and audit trail. |
| `install_date` | Installed | glide_date_time | — | No | The date/time the entitlement was activated or deployed. Inherited from `alm_asset`. |
| `order_date` | Ordered | glide_date_time | — | No | The date the purchase order was placed for this entitlement. |
| `delivery_date` | Order received | glide_date_time | — | No | The date the license was received/delivered. |
| `retirement_date` | Scheduled retirement | glide_date | — | No | Planned retirement date for the entitlement. Used for lifecycle planning and renewal forecasting. |
| `retired` | Retired date | glide_date | — | No | Actual retirement date when the entitlement was moved to Retired state. |
| `due` | Due | glide_date_time | — | No | Due date for actions or reviews related to this entitlement. |
| `due_in` | Due in | string | — | No | Calculated or descriptive field showing time remaining until the due date. |
| `residual_date` | Residual date | glide_date | — | No | The date at which the residual/salvage value applies for depreciation purposes. |
| `life_cycle_stage` | Life Cycle Stage | reference | `life_cycle_stage` | No | Current lifecycle stage of the asset (e.g., Acquisition, Operation, Disposal). Part of the ITAM lifecycle management framework. |
| `life_cycle_stage_status` | Life Cycle Stage Status | reference | `life_cycle_stage_status` | No | Status within the current lifecycle stage. |

### Financial & Cost Fields

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `cost` | Cost | currency | — | No | Total purchase cost of the entitlement. |
| `unit_cost` | Unit cost | currency | — | No | Cost per individual license unit. |
| `salvage_value` | Salvage value | currency | — | No | Expected residual value at end of useful life. Used in depreciation calculations. |
| `residual` | Residual value | currency | — | No | Current residual value of the asset. |
| `depreciation` | Depreciation | reference | `cmdb_depreciation` | No | Links to the depreciation schedule/method applied to this entitlement (straight-line, declining balance, etc.). |
| `depreciated_amount` | Depreciated amount | currency | — | No | Cumulative depreciation amount applied to date. |
| `depreciation_date` | Depreciation effective date | glide_date_time | — | No | The date from which depreciation calculations begin. |
| `resale_price` | Resale price | price | — | No | The resale value if the license is transferred or sold. |
| `resold_value` | Resold value | currency | — | No | Actual value received on resale. |
| `gl_account` | GL account | string | — | No | General ledger account code for financial posting. |
| `cost_center` | Cost center | reference | `cmn_cost_center` | No | The cost center charged for this entitlement. Used in financial reporting and chargeback. |
| `expenditure_type` | Expenditure type | string | — | No | CapEx vs OpEx classification. |
| `cmn_asset_tco` | Asset TCO | currency | — | No | Total Cost of Ownership calculated for this asset. |
| `cmn_asset_tco_benchmark_status` | TCO Benchmark Status | string | — | No | Status of TCO benchmarking for this asset. |
| `monthly_lease_payment` | Monthly lease payment | currency | — | No | Monthly payment amount if the license is leased. |
| `cmn_monthly_lease_payment` | Monthly lease payment | currency | — | No | Duplicate/variant monthly lease payment field (inherited from `alm_asset`). |

### Ownership, Assignment & Organization

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `assigned_to` | Assigned to | reference | `sys_user` | No | The individual responsible for or assigned to manage this entitlement. Typically the SAM admin or license manager. |
| `managed_by` | Managed by | reference | `sys_user` | No | The manager or administrator overseeing this entitlement. |
| `owned_by` | Owned by | reference | `sys_user` | No | The business owner of the license. |
| `supported_by` | Supported by | reference | `sys_user` | No | The support contact for this entitlement. |
| `support_group` | Support group | reference | `sys_user_group` | No | The group responsible for support of this entitlement. |
| `company` | Company | reference | `core_company` | No | The legal entity that owns this entitlement. Critical for multi-entity reconciliation where compliance is measured per legal entity. |
| `department` | Department | reference | `cmn_department` | No | The department associated with this entitlement. |
| `vendor` | Vendor | reference | `core_company` | No | The reseller or vendor from whom the license was purchased. |
| `beneficiary` | Beneficiary | reference | `core_company` | No | The entity that benefits from this entitlement (may differ from owning company in shared services or MSP scenarios). |
| `location` | Location | reference | `cmn_location` | No | The location associated with this entitlement. Used for geographic license restrictions or allocation scoping. |
| `consumer` | Consumer | reference | `csm_consumer` | No | CSM consumer reference. Used when entitlements are associated with external customer/consumer records. |
| `account` | Account | reference | `customer_account` | No | Customer account reference for CSM-integrated scenarios. |
| `primary_contact` | Primary Contact | reference | `customer_contact` | No | Primary contact for this entitlement in customer-facing scenarios. |

### Asset Model & Category (Inherited from `alm_asset`)

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `model_category` | Model category | reference | `cmdb_model_category` | **YES** | The model category classification. For software entitlements, this should always be "Software". Inherited mandatory from `alm_asset`. |
| `model` | Model | reference | `cmdb_model` | **YES** | The product model reference at the `cmdb_model` level. Inherited mandatory from `alm_asset`. Auto-populated when `software_model` is set. |
| `quantity` | Quantity | integer | — | **YES** | Asset quantity. Inherited mandatory from `alm_asset`. Typically 1 for software entitlements (use `purchased_rights` for license count). |
| `model_component_id` | Model component | reference | `cmdb_m2m_model_component` | No | Links to a specific component within a model (for suite/bundle entitlements). |
| `asset_function` | Asset function | choice | — | No | Functional classification of the asset. |
| `ci` | Configuration Item | reference | `cmdb_ci` | No | The CMDB CI associated with this asset. Rarely used for software entitlements (entitlements map to software models, not individual CIs). |

### Procurement & Purchasing

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `po_number` | PO number | string | — | No | Purchase order number as a free-text field. |
| `purchase_order` | Purchase order | reference | `sn_shop_purchase_order` | No | Reference to the ServiceNow Shop purchase order. |
| `purchase_order_line` | Purchase order line | reference | `sn_shop_purchase_order_line` | No | Specific line item on the purchase order. |
| `purchase_line` | Purchase order line | reference | `proc_po_item` | No | Legacy procurement module purchase order line reference. |
| `invoice_number` | Invoice number | string | — | No | Invoice number associated with this purchase. |
| `request_line` | Request line | reference | `sc_req_item` | No | The service catalog request item that originated this entitlement. |
| `receiving_line` | Receiving line | reference | `proc_rec_slip_item` | No | The receiving slip line item confirming delivery. |
| `receipt` | Receipt | reference | `sn_shop_receipt` | No | ServiceNow Shop receipt record. |
| `receipt_task` | Receipt task | reference | `sn_shop_receipt_task` | No | The receiving task associated with this entitlement. |
| `shipment_detail` | Shipment detail | reference | `sn_shop_shipment_details` | No | Shipment tracking details. |
| `acquisition_method` | Acquisition method | string | — | No | How the license was acquired (Purchase, Lease, Transfer, OEM, Free, etc.). |

### Lease Management

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `lease_contract` | Lease contract | reference | `ast_contract` | No | The lease agreement associated with this entitlement. |
| `cmn_lease_contract` | Lease contract | reference | `ast_contract` | No | Variant lease contract reference field (inherited from `alm_asset`). |
| `lease_id` | Lease contract | string | — | No | Free-text lease identifier. |
| `lease_term_months` | Lease term (months) | integer | — | No | Duration of the lease in months. |
| `cmn_lease_term_months` | Lease term (months) | integer | — | No | Variant lease term field (inherited). |
| `lease_expiration_date` | Lease expiration date | glide_date | — | No | When the lease expires. |
| `cmn_lease_expiration_date` | Lease expiration date | glide_date | — | No | Variant lease expiration field (inherited). |
| `daas_asset` | DaaS asset | boolean | — | No | Indicates this is a Device-as-a-Service asset. |
| `daas_account` | DaaS account | reference | `core_company` | No | The DaaS provider account. |

### Audit & Attestation

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `last_audit_date` | Last audit date | glide_date | — | No | Date of the most recent audit that included this entitlement. |
| `audited_by` | Audited by | reference | `sys_user` | No | The user who performed the last audit. |
| `audit_type` | Audit type | string | — | No | Type of audit performed (Internal, External, Publisher, Compliance, etc.). |
| `audit_number` | Audit number | reference | `sn_hamp_asset_audit` | No | Reference to the HAM audit record. |
| `sn_itam_common_audit_number` | Audit number | reference | `sn_itam_common_asset_audit` | No | ITAM Common audit number reference. |
| `sn_itam_common_audit_type` | Audit type | string | — | No | ITAM Common audit type field. |
| `sn_itam_common_last_audit_date` | Last audit date | glide_date | — | No | ITAM Common last audit date. |
| `sn_itam_common_audited_by` | Audited by | reference | `sys_user` | No | ITAM Common audited by reference. |
| `last_audit_state` | Last audit state | string | — | No | The state/result of the last audit. |
| `sn_itam_common_last_audit_state` | Last audit state | string | — | No | ITAM Common variant of last audit state. |
| `last_attestation_date` | Last attestation date | glide_date | — | No | Date of the most recent attestation (owner confirmation that entitlement data is accurate). |
| `attested_by` | Attested by | reference | `sys_user` | No | The user who performed the last attestation. |
| `last_attestation_state` | Last attestation state | string | — | No | Result of the last attestation. |
| `attestation_number` | Attestation number | reference | `sn_itam_common_asset_attestation` | No | Reference to the attestation record. |

### Disposal & Retirement

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `disposal_date` | Disposal date | glide_date | — | No | Date the entitlement was disposed of. |
| `sn_itam_common_disposal_date` | Disposal date | glide_date | — | No | ITAM Common variant disposal date. |
| `disposal_reason` | Disposal reason | string | — | No | Reason for disposal (Expired, Consolidated, Replaced, Vendor return, etc.). |
| `disposal_vendor` | Disposal vendor | reference | `core_company` | No | The vendor handling disposal/resale. |
| `sn_itam_common_disposal_vendor` | Disposal vendor | reference | `core_company` | No | ITAM Common variant disposal vendor. |
| `disposal_order_number` | Disposal order number | reference | `sn_hamp_hardware_disposal` | No | HAM disposal order reference. |
| `sn_itam_common_disposal_order_number` | Disposal order number | reference | `sn_itam_common_disposal_order` | No | ITAM Common disposal order reference. |
| `vendor_disposal_order_id` | Vendor disposal order ID | string | — | No | The vendor's disposal/return order identifier. |
| `sn_itam_common_vendor_disposal_order_id` | Vendor disposal order ID | string | — | No | ITAM Common variant vendor disposal order ID. |
| `sn_itam_comm_resale_order_num` | Resale order number | reference | `sn_itam_common_resale_order` | No | Resale order tracking reference. |

### Check-Out & Usage Tracking

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `checked_out` | Checked out | glide_date_time | — | No | Date/time the asset was checked out (for loaner/shared license scenarios). |
| `checked_in` | Checked in | glide_date_time | — | No | Date/time the asset was checked back in. |
| `cmn_last_used` | Last used | glide_date_time | — | No | Last usage timestamp. Informational; actual software usage is tracked in `samp_sw_usage`. |
| `cmn_first_used` | First used | glide_date_time | — | No | First usage timestamp. |
| `cmn_end_of_useful_life` | End of useful life | glide_date_time | — | No | Calculated or manually set end-of-useful-life date for depreciation and lifecycle planning. |
| `assigned` | Assigned | glide_date_time | — | No | Date/time the asset was assigned. |

### Risk Management

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `asset_risk_impact` | Failure impact | reference | `sn_asset_cmn_risk_impact_config` | No | The impact rating if this entitlement fails or becomes non-compliant. Part of the asset risk framework. |
| `asset_risk_likelihood` | Failure likelihood | reference | `sn_asset_cmn_risk_likelihood_config` | No | The likelihood rating of compliance failure. |
| `model_override_risk` | Override model risk | boolean | — | No | When true, the risk values on this specific entitlement override the default risk values inherited from the model. |

### Refresh & Lifecycle Management

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `cmn_refresh_score` | Refresh score | string | — | No | Calculated refresh eligibility score. |
| `refresh_request_line` | Refresh request line | reference | `sc_req_item` | No | The catalog request for refreshing this entitlement. |
| `sn_itam_common_refresh_request_line` | Refresh request line | reference | `sc_req_item` | No | ITAM Common variant refresh request line. |
| `sn_itam_common_refresh_line` | Refresh line | reference | `sn_itam_common_refresh_line` | No | ITAM Common refresh tracking line. |
| `like_kind_exchange` | Like-kind exchange | reference | `alm_asset` | No | Reference to a replacement asset in a like-kind exchange scenario. |

### Identifiers & Tracking

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `asset_tag` | Asset tag | string | — | No | The asset tag identifier. Auto-generated or manually assigned. Limited to 40 characters. |
| `display_name` | Display name | string | — | No | Computed display name shown in lists and references. Typically auto-derived from model and asset tag. |
| `serial_number` | Serial number | string | — | No | Serial number if applicable. Rarely used for software entitlements. |
| `mac_addr` | MAC address | string | — | No | MAC address. Inherited from `alm_asset`; not typically relevant for software entitlements. |
| `rfid_tag` | RFID tag | reference | `sn_itam_common_rfid_asset` | No | RFID tag reference. Inherited from `alm_asset` for hardware asset tracking; not relevant for software. |
| `number` | Number | string | — | No | Auto-generated asset number (e.g., "AST0012345"). Inherited from `alm_asset`. |

### Integration & Sync

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `skip_sync` | Skip sync | boolean | — | No | When true, this record is excluded from synchronization processes. |
| `skip_sync_to_ib` | Skip sync to IB | boolean | — | No | When true, this record is not synchronized to Install Base. |
| `install_base` | Install Base | reference | `sn_install_base_item` | No | Link to the Install Base item for CSM/depot repair integration. |
| `active_to` | Active transfer order | boolean | — | No | Indicates an active transfer order exists for this asset. |
| `excluded_from_ham` | Exclude from HAM features | boolean | — | No | When true, this record is excluded from HAM-specific processing. |
| `ot_entity` | OT entity | boolean | — | No | Flags this as an Operational Technology asset. |

### Notes & Documentation

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `work_notes` | Work notes | journal_input | — | No | Journal field for internal notes and communication history. Timestamped entries visible to ITAM team. |
| `comments` | Comments | string | — | No | Free-text comments field. |
| `justification` | Justification | string | — | No | Business justification for the entitlement purchase. |

### Process & Workflow

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `process_table` | Process table | table_name | — | No | The table name of the workflow process acting on this record. |
| `process_id` | Process ID | document_id | — | No | The sys_id of the workflow process record. |
| `sn_itam_common_process_table` | Process table | table_name | — | No | ITAM Common variant process table. |
| `sn_itam_common_process_id` | Process ID | document_id | — | No | ITAM Common variant process ID. |

### Stockroom & Physical Location

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `stockroom` | Stockroom | reference | `alm_stockroom` | No | The stockroom where this asset is stored (when in "In stock" state). |
| `sn_itam_common_space` | Space (deprecated) | string | — | No | Deprecated space location field. |
| `sn_itam_common_aisle` | Aisle (deprecated) | string | — | No | Deprecated aisle location field. |
| `aisle_space_location` | Aisle and space | reference | `sn_itam_common_aisle_space` | No | Current aisle/space location reference (replaces deprecated fields). |
| `warranty_expiration` | Warranty expiration | glide_date | — | No | Warranty expiration date. Inherited from `alm_asset`; rarely relevant for software. |

### Custom Fields (Instance-Specific)

| Column Name | Label | Type | Reference Table | Mandatory | Description |
|---|---|---|---|---|---|
| `u_purchase_type` | Purchase Type | string | — | No | Custom field defined on `alm_license` itself (not inherited from `alm_asset`). Purchase classification specific to this instance. |
| `u_eligible_for_a_new_laptop` | Eligible for a new laptop | glide_date | — | No | Custom field defined on `alm_asset` (verified) and inherited by `alm_license`. Appears to be a HAM refresh eligibility date. Not relevant for software entitlements. |

---

## Key Related Lists (Child Tables)

| Related List | Table | Relationship | Description |
|---|---|---|---|
| Device Allocations | `alm_entitlement_asset` | `licensed_by` → `alm_license` (inherited from `alm_entitlement`) | Maps specific devices (CIs) to entitlement rights for Per Device and Per Named Device metrics. |
| User Allocations | `alm_entitlement_user` | `licensed_by` → `alm_license` (inherited from `alm_entitlement`) | Maps specific users to entitlement rights for Per Named User metrics. |
| License Keys | `samp_sw_license_key` | `software_entitlement` → `alm_license` (mandatory; 0 rows on the target instance) | Stores license keys/activation codes associated with this entitlement. |
| License Metric Results | `samp_license_metric_result` | No direct `alm_license` reference on the target instance; reached through `samp_entitlement_result.entitlement` → `alm_entitlement` → `licensed_by` | Reconciliation output — compliance position per metric. |
| Metric Attributes | `samp_sw_metric_attribute` | No `alm_license` reference: keyed by `software_model`, `license_metric`, `metric_group` (9 rows) | Custom metric attributes for specific reconciliation scenarios. |
| Rights Used By | `samp_entitlement_result` | `entitlement` → `alm_entitlement` (not `alm_license`) | Detailed breakdown of which users/devices consumed rights post-reconciliation. |

---

## Table Hierarchy

```
alm_asset (Asset, root table, no parent)
  └── alm_license (Software Entitlement)
```

Earlier versions of this doc showed `cmdb` as the parent of `alm_asset`. On the reference instance `alm_asset` has no super class (checked 2026-10-22). `alm_asset` and `cmdb_ci` are linked by the `ci` / `asset` reference fields, not by inheritance; see `reference/relationships/CMDB_Asset_Reconciliation_Data_Quality.md`.

`alm_license` inherits all fields from `alm_asset`, which is why fields like `model`, `model_category`, `quantity`, `install_status`, `stockroom`, and physical asset tracking fields appear on software entitlements even though many are not relevant for software licensing.

---

*Field reference generated from an Australia Patch 1 schema dump; partially re-verified on rlwap2 (patch 5) on 2026-10-22, see the header. Field availability may vary by release and installed plugins.*

## Not on the target instance (checked 2026-10-29)

The dictionary for `alm_license` and `alm_asset` on the target instance has no column for these rows above: `consumer`, `account`, `primary_contact`, `purchase_order`, `purchase_order_line`, `receipt`, `receipt_task`, `shipment_detail`, `daas_asset`, `daas_account`, `number`, `skip_sync_to_ib`, `install_base`, `u_purchase_type`, `u_eligible_for_a_new_laptop`. The two `u_` fields were instance customisations on the reference instance (see the section above); where the others come from is UNVERIFIED (CSM install base, DaaS and procurement receipt plugins are the likely source). Do not write them in a target-instance build. The "Key Related Lists" table was also corrected on 2026-10-29: allocation rows reference `alm_license` through `licensed_by`, and the reconciliation result tables reference `alm_entitlement`, not `alm_license`.
