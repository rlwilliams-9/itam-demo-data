# ITAM Common: Contracts (ast_contract and coverage)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4, sn_eam 10.0.0 | Verified: 2026-10-27 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Contracts are shared by HAM, SAM and EAM, so they live in the ITAM Common layer. Cost side (rate cards, expense lines, TCO) is in `ITAM_Common_Rate_Cards_and_Expenses.md`; how the pieces connect is in `../relationships/Contract_Asset_Cost_Chain.md`; approval and daily processing are in `../flows/ITAM_Common_flows.md`; instance quirks and findings are in `../instance-notes/rlwap4_contract_notes.md`.

Source: `sys_db_object`, `sys_dictionary`, `sys_choice`, `sys_security_acl`, business rules and script includes read on rlwap4, row counts from the Stats API on 2026-10-27, and the live builds of scripts 08 and 09. Anything not read is marked `UNVERIFIED`.

## Table map

| Table | Parent | Label | Rows on rlwap4 (2026-10-27) |
|---|---|---|---|
| `ast_contract` | none (root) | Contract | 118 = 111 stock + 7 demo (`ITD-CTR-`) |
| `ast_lease`, `ast_warranty`, `ast_service` | `ast_contract` | Lease, Warranty, Service Contract | 0 each. Only `ast_lease` adds a field (`lease_terms`, string 4000). All 118 contracts are class `ast_contract`; the type is the contract model |
| `sn_wsd_la_workplace_contract` | `ast_contract` | Workplace Contract | not counted (`sn_wsd_la` scope, out of scope here) |
| `cmdb_contract_product_model` | `cmdb_model` | Contract Model | 10 (adds `attach_sla`) |
| `clm_m2m_contract_asset` | none | Asset Covered | 434 = 397 stock + 37 demo |
| `contract_rel_ci`, `contract_rel_user`, `contract_rel_location`, `contract_rel_group` | none | Contract CI, User, Location, group | 0 each |
| `ast_contract_instance` | none | Lease Instance (`ci_item`, `ast_contract`, `contract_type`, `ci_type`) | 14 |
| `contract_sla`, `contract_rel_contract_sla` | `sys_metadata` | SLA Definition | 22 SLA definitions |
| `clm_contract_history` | none | Contract History (`contract_id`, `previous_contract_id`) | 7 stock, none for demo contracts |
| `clm_condition_check`, `clm_condition_checker` | none | Condition checks that compute contract fields | 6 and 23 |
| `sn_contract_renewal_request`, `sn_contract_renewal_request_line`, `sn_contract_renewal_task`, `sn_m2m_renewal_contract` | (task child for the task) | Renewal request, line, task, link | 0 each |
| `sn_m2m_contract_entitlement` | none | Planned Entitlement (`contract`, `software_entitlement` to `alm_license`) | 0 |
| `sn_hamp_contract_asset_task`, `sn_eam_contract_asset_task` | `asset_task`, `sn_eam_asset_task` | Lease action tasks (HAM, EAM) | 0 each |
| `clm_m2m_contract_user`, `clm_m2m_contract_document`, `clm_m2m_contract_and_terms` | none | Users covered, documents, terms | not counted |

## Contract models

The model (`ast_contract.contract_model`, mandatory, reference to `cmdb_model`) decides the behavior. Four sys_ids are hard-coded inside platform rules, so scripts must look models up by name and never create replacements.

| Model | sys_id (rlwap4) | Stock contracts | Behavior tied to it |
|---|---|---|---|
| Lease | `1881a836c3102000b959fd251eba8fc9` | 12 | HAM and EAM lease rules; stamps `alm_asset.lease_contract`; expense category `contract_lease` |
| Warranty | `a781e836c3102000b959fd251eba8f80` | 11 | `ContractRenewalUtils.updateWarrantyExpirationOnAsset` (EAM assets only); category `contract_warranty` |
| Maintenance | `a581e836c3102000b959fd251eba8fba` | 14 | category `contract_maintenance` |
| Service Contract | `8881e836c3102000b959fd251eba8f29` | 10 | category `contract_service` (choice exists; assignment read from the rule's code, not yet observed on a line) |
| Insurance | `bc81e072c3102000b959fd251eba8f86` | 15 | category `contract_other` (choice exists; assignment read from the rule's code, not yet observed on a line) |
| Purchase Order | `0c81e836c3102000b959fd251eba8f5d` | 12 | `contract_other` |
| Purchase Agreement | `3c967c55dfa1010068c37a0d3df26350` | 10 | `contract_other`; rule "Verify purchase agreement discount price" |
| Software License | `d781e836c3102000b959fd251eba8f89` | 10 | `contract_other`; `sn_ml_contract` import status rules |
| Subscription | `84941ac0ef60300035c61ab995c0fbc4` | 10 | `contract_other`; special read ACL |
| NDA | `1513c0a0dcba11e2a28f0800200c9a66` | 7 | `contract_other` |

The sys_ids are target-instance values. Whether they match the reference instance is `UNVERIFIED`.

## ast_contract: key fields

Types and reference targets from `sys_dictionary`. `M` mandatory, `R` read-only in the dictionary. There are about 90 fields; the ones below matter for building and demoing contracts.

| Field | Type / target | Notes |
|---|---|---|
| `vendor_contract` | string 40, M | Contract number. The demo natural key (`ITD-CTR-...`) |
| `number` | string 40, R | `CNTR` plus seven digits, set by the platform |
| `short_description` | string 100 | Shown as Name |
| `description` | string 4000 | Demo source tag goes here |
| `contract_model` | reference `cmdb_model`, M | See above. Writable only while `state=draft` |
| `vendor`, `customer` | reference `core_company` | Vendor of the contract |
| `contract_administrator`, `approver`, `renewal_contact`, `business_owner` | reference `sys_user` | `approver` is not read-only and is required before Submit For Review. `contract_administrator` is needed by the lease flows |
| `starts`, `ends` | glide_date | Writable only while `state=draft` (`ends` also when empty) |
| `state` | string 40, R | `draft`, `active`, `expired`, `cancelled`. Computed, see below |
| `substate` | string 40, R, depends on `state` | See below |
| `payment_schedule`, `payment_amount`, `total_cost`, `sub_total_cost`, `tax_cost`, `tax_rate`, `sales_tax` | string, currency | `ratecard` (R, boolean) says the cost comes from rate cards; then `payment_amount` and `total_cost` are set by the rule "Update Contract" from the active rate cards' `base_cost` and `amount` |
| `monthly_cost`, `yearly_cost`, `cost_per_unit` | currency | Computed by "Calculate projected costs (Reports)" and "Update contract cost per asset" |
| `lifetime_cost` | currency | Sum of expense lines whose `source_id` is the contract; set by "Update Contract Lifetime Cost" |
| `lease_term_months`, `lease_expiration_date` | integer, glide_date | Lease model. `lease_expiration_date` is copied from `ends` by "Set lease expiration date" and copied onward to the covered assets. `cmn_lease_term_months` and `cmn_lease_expiration_date` are the EAM copies |
| `renewable`, `renewal_options`, `renewal_date`, `renewal_end_date`, `renewal_notice_period`, `termination_notice_period` | boolean, string, dates, integers | Renewal terms. Renewal tables are empty here |
| `parent_contract` | reference `ast_contract` | |
| `purchase_order`, `po_number`, `cmn_purchase_order` | reference `proc_po`, string | |
| `expiration` | reference `clm_condition_checker` | Set by the "Within 30/60/90 days" and "Expired" checks |
| `asset_types` | glide_list, R | Maintained by rules when coverage rows change |
| `life_cycle_stage`, `life_cycle_stage_status` | reference | CSDM life cycle; empty on all demo contracts and does not block writes |
| `ratecard` | boolean, R | See above |
| `process`, `process_id`, `process_table`, `flow_context`, `cmn_flow_context` | R | Set by the renewal and lease flows |

Contract terms fields (governing law, liability, termination, force majeure and so on) exist and are plain strings or booleans; they were not used.

## State and substate

`state` and `substate` are read-only in the dictionary. Over REST a write to either returns HTTP 200 and is discarded. They are set by server-side code only: the Submit For Review UI action, the approval flow, and the condition checks.

Substate values depend on state (from `sys_choice`):

| State | Substates |
|---|---|
| `draft` | `awaiting_review` (default), `under_review`, `approved`, `rejected` |
| `active` | `awaiting_review`, `under_review`, `expiring` (HAM lease), `cmn_expiring` (Common lease), `renewal_in_process`, `renewal_approved`, `renewal_rejected`, `renewed`, `extension_approved`, `extension_rejected` |
| `expired` | `awaiting_review`, `under_review`, `renewal_in_process`, `renewal_approved`, `renewal_rejected`, `renewed`, `extension_approved`, `extension_rejected`, `retired`, `cmn_retired` |
| any | `renewal_active`, `extension_active` (transient, consumed by "Manage Contract Lifecycle") |

How state is computed (`clm_condition_check` field `state`, rule "Manage Contract Lifecycle" runs it after an update that changes `starts`, `ends`, `renewal_date` or `substate`):

- `active`: `state!=cancelled`, `substate=approved` (or the renewal and extension equivalents), `starts` before tomorrow, `ends` after yesterday or empty, `state!=active`. So a contract can only become active while today is inside its dates.
- `expired`: `state!=cancelled`, `ends` before today, `state!=draft`, `state!=expired`. A draft never expires.
- A contract with past dates therefore cannot be active, and is made expired by setting `state=expired` server side.

The supported way to activate a draft: set `approver`; set `substate=under_review` (the Submit For Review UI action does exactly this and refuses with "Select an approver to review this contract" if `approver` is empty); the after rule "Create Approval Record" starts the approval flow and a `sysapproval_approver` row appears in state `requested`; when it is approved the substate becomes approved, the condition checks run and the contract goes active.

## Which fields can be written, and when

Read from the write ACLs on the target instance (condition on the record):

| Field | Writable when |
|---|---|
| `starts`, `contract_model`, `payment_schedule`, `cost_center`, `renewable`, `renewal_contact`, `renewal_date`, `renewal_end_date`, `renewal_options`, `tax_exempt`, `invoice_payment_terms` | `state=draft` |
| `ends` | `state=draft` or `ends` empty |
| `payment_amount`, `sales_tax` | `ratecard=false` and `state=draft` |
| `total_cost`, `tax_cost` | the ACL conditions (`ratecard=false^ratecard=true` and the reverse) can never be met, so not writable over REST; set by rules ("Update Contract" from the rate cards, "Calculate Totals with Tax") |
| `approver` | substate `awaiting_review`, `rejected`, `renewal_rejected` or `extension_rejected` |
| `state`, `substate` | never over REST (dictionary read-only) |

Consequence for builds: REST can create a draft contract with all fields. A POST with `state=expired` comes back expired but with `starts`, `ends` and `contract_model` empty, because those ACLs require `state=draft`. Past-dated and approval-driven states need a server-side script (see `rlwap4_contract_notes.md`).

## clm_m2m_contract_asset: key fields

| Field | Type / target | Notes |
|---|---|---|
| `contract` | reference `ast_contract`, M | |
| `asset` | reference `alm_asset`, M | Hardware and EAM assets both. A duplicate (contract, asset) is rejected by "Prevent duplicate assets covered"; end coverage by setting `removed` |
| `added` | glide_date, M | |
| `removed` | glide_date | Stock rows often have `added` after `removed` (reversed dates) |
| `lease_action`, `stage`, `current_task` | string, workflow (R), reference `asset_task` | HAM lease expiration flows; `cmn_lease_action` is the Common copy |
| `buyout_amount`, `buyout_date`, `buyout_confirmation`, `extension_start_date`, `extension_end_date`, `extension_cost`, `extension_confirmation`, `lease_extension_contract`, `return_confirmation`, `return_confirmation_number`, `lease_settlement`, `lease_settlement_amount`, `renewal_cost`, `like_kind_returned_asset` | various | Lease buyout, extension and return data. Each has a `cmn_` copy for Common |
| `po_line_item`, `purchase_order`, `flow_context` | reference, R | |

Rules that react to a coverage row: stamp `alm_asset.lease_contract` for lease contracts ("LeaseAssetCovered Update - Handle assets", `sn_hamp`; the EAM version sets `cmn_lease_contract` and `acquisition_method=lease` on enterprise assets); update `contract.asset_types`; recalculate `contract.cost_per_unit` ("Update contract cost per asset"); reject duplicates.

## What a contract changes on a hardware asset

- Lease (active contract, covered asset): `alm_asset.lease_contract` is stamped; `lease_expiration_date` and `lease_term_months` are copied from the contract. Observed: the active lease stamped its five assets and copied `2027-03-14`. A contract inserted as expired (past dates) did not stamp its assets (0 of 5, `lease_expiration_date` empty).
- Warranty: `updateWarrantyExpirationOnAsset` only acts on enterprise (EAM) class assets (`sn_eam.EAMUtils.isEnterpriseClassAsset`). `alm_hardware` is not one, so `warranty_expiration` on a hardware asset is not changed by a Warranty contract. Observed: ITD-HW-000001 stayed 2026-02-07.
- Cost: rate-card expense lines (see the cost doc) are added to `alm_asset.cmn_asset_tco`.
- Maintenance, Insurance, Service and the other models write nothing back to the asset.

## Row counts and demo data

| Item | Stock (baseline) | Demo build | Script |
|---|---|---|---|
| `ast_contract` | 111: active 10, cancelled 1, draft 25, expired 75; all class `ast_contract`; 12 Lease, 11 Warranty, 14 Maintenance, 10 Service | 7: four active (`WAR-001`, `MNT-001`, `MNT-002`, `LSE-001`), three expired with past dates (`WAR-002`, `MNT-003`, `LSE-002`) | 08, 09 |
| `clm_m2m_contract_asset` | 397 (352 with `removed` set, one with an empty contract) | 37 (22 + 15) | 08, 09 |
| `contract_rel_ci` and the other `contract_rel_*` | 0 | 0 | |

Demo contracts, rate cards and links carry `ITD-CTR-` and `ITD-RC-` keys and the tag in `description` (see `../instance-notes/source_tag_convention.md`). The stock contracts have no tag and mostly `total_cost` of 0.

## UNVERIFIED

- Renewal request, line, task and the renewal flow were not exercised (0 rows); the flow doc reads them from rlwap2.
- `contract_rel_ci` and `ast_contract_instance` semantics (the asset link is the one used here).
- Whether Insurance, Purchase Order, Subscription and the other "other" models have behavior beyond the expense category.
- Contract models' sys_ids on rlwap2.
