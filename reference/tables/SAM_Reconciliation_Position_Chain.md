Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 | Verified: 2026-10-28 (chain, worked numbers, run behaviour); 2026-10-29 (table and field reference, counts)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM chain: license -> allocation -> metric -> reconciliation result -> position

Cluster B (entitlements, licensing, reconciliation). Reads on rlwap4 (`zboot`), reconciliation `RR0001015` (2026-10-28 16:35, completed, 194 entries) and `RR0001006`, plus the public Australia docs. Merged on 2026-10-29 with the former `SAM_Reconciliation_Results.md` (the table and field reference is the last section here); builds on `SAM_Entitlement_Allocations.md`. Entitlement record detail: `SAM_Entitlement_Records.md`. Metric behaviour: `SAM_License_Metric_Consumption.md`.

## The chain in one picture

```mermaid
flowchart LR
  PPN[samp_sw_product_definition / PPN] -.optional, fills model+metric.-> L
  SM[cmdb_software_product_model] --> L[alm_license entitlement]
  L -->|licensed_by| A[alm_entitlement allocations]
  M[samp_sw_license_metric] --> L
  INST[cmdb_sam_sw_install / subscriptions / resource values] --> R
  L --> R{{SAM - Software License Reconciliation}}
  A --> R
  R --> RR[samp_reconciliation_result RRnnnnnnn]
  RR --> PUB[samp_publisher_result]
  PUB --> PR[samp_product_result PRnnnnnnn]
  PR --> SMR[samp_software_model_result]
  SMR --> LMR[samp_license_metric_result]
  LMR --> LO[samp_licenses_owned]
  LMR --> LREQ[samp_licenses_required]
  LMR --> LRB[samp_licenses_required_by]
  LMR --> ER[samp_entitlement_result Rights Used By]
  LMR --> REM[samp_remediation_option]
  LMR --> POS[samp_license_position_report]
  LMR -->|license_metric_result| L
```

User input stops at `alm_license` (+ optional `alm_entitlement` allocations, consumption rules, resource values) and the installs. Everything right of the reconciliation node is platform output (written by `system`). Do not insert into it.

## Who writes what (verified on rlwap4)

| Record | Written by | Evidence |
|---|---|---|
| `alm_license` | user/script (REST insert persists every field, unlike installs) | 5 of ours `comments source:itam-demo-data` |
| `alm_license.allocations_available`, `rights`, `license_yearly_cost`, `install_date` | platform business rules ("Verify and set active rights" order 9000, "Calculate Allocations Available" 9100, "Set yearly cost") | `rights`=`purchased_rights` on all 5; `allocations_available` = rights minus sum of allocation quantity |
| `alm_license.license_metric_result` | platform, stamped at the end of reconciliation | points at the row from the latest run (sys_updated_by `system`) |
| `samp_override_license_cost` | platform, "Create License Cost Record" (after insert/update on `alm_license`) | 7 rows, one per software model + metric, `license_cost` 0, `maintenance_cost` 0, active |
| `samp_sw_metric_attribute` | platform, "Create Metric Attributes" (after insert/update) | 6 rows: `max_install_per_right` on Per Device, value null (unlimited) |
| All `samp_*_result`, `samp_licenses_*`, `samp_entitlement_result`, `samp_remediation_option`, `samp_license_position_report` | the weekly job or "Run Reconciliation" | all `system` |

## Worked numbers (RR0001015 on rlwap4, Per Device, no allocations)

| Model | purchased | unit cost | installs (consumed) | owned | used | needed | available | over-licensed | true-up |
|---|---|---|---|---|---|---|---|---|---|
| Office | 12 | 439 | 16 | 12 | 12 | 4 | -4 | 0 | 1,756 |
| Visio | 6 | 589 | 6 | 6 | 6 | 0 | 0 | 0 | 0 |
| Project | 5 | 619 | 4 | 5 | 4 | 0 | +1 | 619 | 0 |
| Acrobat | 30 | 239 | 40 | 30 | 30 | 10 | -10 | 0 | 2,390 |
| Photoshop | 25 | 263 | 20 | 25 | 20 | 0 | +5 | 1,315 | 0 |
| Windows Server Datacenter (other cluster's build) | 64 | 385 | 64 | 64 | 64 | 0 | 0 | 0 | 0 |

Field derivations (all fit the five rows above, formula inferred from numbers; the class is protected so the code is UNVERIFIED):

| Field (`samp_license_metric_result`) | Meaning / derivation |
|---|---|
| `rights_owned` | sum of `rights` (active rights) of in-use entitlements sharing the metric (and active-maintenance flag); equals `purchased_rights` here |
| `rights_consumed` | rights the entities would need = installs counted by the metric (16 Office) |
| `rights_used` | min(owned, consumed) = owned rights actually applied (12 Office) |
| `rights_needed` | max(0, consumed - owned); only set when short (Office 4, Acrobat 10; Visio/Project/Photoshop blank) |
| `licenses_available` | owned - consumed; negative means under-licensed (-4, -10) |
| `unused_rights` | max(0, owned - used) (Project 1, Photoshop 5) |
| `unlicensed_installs` | installs left unlicensed (Office 4, Acrobat 10); also stamped on `cmdb_sam_sw_install.unlicensed_install` |
| `avg_price` | weighted average of `unit_cost` over the entitlements, unless an override license cost record sets a price; = unit cost here |
| `total_spend` | sum of entitlement `cost` (owned x unit cost: 12 x 439 = 5,268); for subscriptions only the current period |
| `true_up_cost` | rights_needed x avg_price (4 x 439 = 1,756; 10 x 239 = 2,390) |
| `over_licensed_amount` | unused_rights x avg_price (1 x 619; 5 x 263 = 1,315) |
| `allocated_in_use` / `not_allocated_in_use` / `allocated_not_in_use` / `not_allocated` | with zero allocations: allocated_in_use 0, `not_allocated_in_use` = rights_used, `not_allocated` = rights_owned (25 for Photoshop). Allocations convert not-allocated-in-use into allocated-in-use |
| `potential_savings` | 0 on the metric result; set at product/model/position level (next section) |
| `legacy_license` | "1" on all rows (meaning UNVERIFIED) |
| `maintenance` | the active-maintenance flag the result was split on |

Position-level status: `samp_license_position_report.status` 0 = Compliant, 1 = Not compliant (Office and Acrobat 1; the rest 0). Docs say entitlements with agreement types Enterprise Agreement, ELA, ULA, SCE and similar are reported Compliant even with unlicensed installs; not exercised on rlwap4.

## Roll-up tables

- `samp_reconciliation_result` (RR number): `status`, `progress`, `total` (194 entries), `last_reconciled`, `group`/`subgroup` (`samp_group`; all rlwap4 runs use the "None" group `7de4a80c...`), `publisher` (blank = all), `recon_progress_summary` (log json). A manual workspace run and the weekly job both create one.
- `samp_publisher_result`: per publisher; adds `total_products`, `compliant_products`, `unlicensed_installs`, `true_up_cost`, `over_licensed_amount`, `potential_savings`, `installs_requiring_action_reasons`, `parent_result`, `latest`, `published_status`. Drives the License Workbench cards and the "Publishers out of compliance" tab.
- `samp_product_result` (PRnnnnnnn): per product; `licensed_installs`, `unlicensed_installs`, `actionable_installs`, `reclamation_candidates`, cost fields, `status` (0/1), `latest`.
- `samp_software_model_result`: per model (or "Any Version and/or Edition"); adds `agreement_type`, `inactive_installs`, `ignored_installs`, `unmanaged_installs`, `unlicensed_users/cals/engines/options/subscriptions`, `actionable_*`, `latest`.
- **`potential_savings` is reclamation-driven, not over-licence-driven.** On the product result: Photoshop 1,578 (= 6 stale installs x 263), Visio 1,178 (2 x 589), Acrobat 2,629 (11 x 239), Project 619 (1 x 619) match the stale (unused 90+ days) install counts from the SAM build (Acrobat 12 less 1 candidate closed Canceled by the reclamation ladder, RCC0000001). Formula inferred from numbers, UNVERIFIED. The position report copies the product figure (Project 619). `reclamation_candidates` on the same rows was 0 for all, so the saving counts stale installs, not candidate records.
- `samp_licenses_owned` / `samp_licenses_required`: one row per metric result holding the number; metric result points back at both (`licenses_owned`, `licenses_required` references).
- `samp_licenses_required_by` (one row per consuming entity): `required_by_device`/`required_by_user`/... pointers, `licenses_required` (1 per device for Per Device), `licensing_status` (`licensed` / `not_licensed`), `not_allocated_in_use`, `remediation_option` (set on the unlicensed rows), `entitlement` (EMPTY when nothing is allocated), `additional_detail` (json, e.g. `max_install_per_right: Infinity`), `consumption_rule`. This is the "Licenses Required By" explanation tab.
- `samp_entitlement_result` ("Rights Used By"): one row per entity using rights, `rights_used`, `used_by`, `entitlement` (empty when unallocated), `business_cost`.
- `sam_licensed_entity_to_metric_result`: join of software entity to metric result (UNVERIFIED use).
- `samp_remediation_option`: for each metric result with `not_allocated_in_use` > 0 or shortfall. On rlwap4: two rows, `remediation_action` `purchase_rights`, `status` `new`, `rights_needed` 4 and 10, `true_up_cost` 1,756 and 2,390, `affects_compliance` true, `purchase_order` empty (becomes a `proc_po` when the Purchase action is used). Docs add Create Allocations, Remove Unallocated Installs, Remove Allocations (not seen on rlwap4 because no allocations exist and the CAL/named metrics were not used).
- `samp_license_position_report` (flat copy of the metric result with publisher, product, edition, version, `status`): the "License Position" list. Docs: one row per software model per active-maintenance state; an extra row when unlicensed installs or subscriptions exist.
- `samp_lmr_consumption_result`: per consumption rule breakdown (see `SAM_License_Metric_Consumption.md`); 0 rows on rlwap4.
- `samp_elp_grouping_report`(+`_result`, `_filter`): Effective License Position report grouped by department, cost center, company, region or country, generated on demand from the latest recon results without re-running it; 0 rows. Needs a reconciliation that was run with a group.

## Running reconciliation

- Weekly job "SAM - Software License Reconciliation" (Mon 09:00 UTC). `gs.executeNow` on the job works and finishes in under a minute for this data volume (RR0001006 and RR0001015 both done in seconds).
- Manual: Workspace > Software asset overview or License usage > Run Reconciliation (publisher or all, optional Group and Subgroup: None, Country, Department, Company, Region, Cost Center). Classic: Software Asset > Reconciliation > Run Reconciliation. Roles `sam_user` or `sam_admin`.
- Scope: products that have entitlements or installs. Properties on rlwap4: `recon.group` and `recon.subgroup` none, `recon.max_workers` 4, `recon.enablecustommetrics` true.
- Each run creates a NEW set of result rows (`latest` flags move); older results stay. History grows: 69 `samp_licenses_owned`, 68 `samp_software_model_result`, 59 `samp_product_result`, 20 `samp_publisher_result`, 8 `samp_license_position_report` on 2026-10-28 after about ten runs today.
- Reconciliation also stamps `is_reconciled`, `unlicensed_install` and the result references on installs, and `license_metric_result` on each entitlement.

## UI surfaces fed by this chain

License Workbench (publisher cards, compliance banner, pin publisher, drill-down to product results), License Position report, Software model results > License Metric Results, Remediation options, Licenses Required By ("explanation of rights", Microsoft/IBM/Red Hat/VMware/Oracle/SAP/Citrix/Common), Software asset overview dashboard (needs `unit_cost` for spend and savings). Verification of these screens with Playwright was not done in this pass (UNVERIFIED).

## Demo-data levers

Builder creates: software models (via the platform class, see baseline), `alm_license` rows (model, metric, `purchased_rights`, `unit_cost`, `product_type`, vendor, optional dates), installs (server-side only), optional allocations, consumption rules and resource values. Platform produces: every number above. To make the position screens show something:
- One metric result needs an entitlement and/or installs; a model with installs and no entitlement still gets a result (all installs unlicensed, true-up = installs x average price; average price falls back to the content default or override cost when `unit_cost` is absent, UNVERIFIED).
- For a story with both a true-up and an over-licence: pick rights below installs for one product and above for another (as the five rows do); `unit_cost` drives every dollar figure.
- Savings figures also need `samp_sw_usage` rows (stale installs) as in script 38.
- Compliant-by-agreement (ELA/EA) and `unlimited_license` rows are not covered by the five-product set.
- Re-running reconciliation after changing licenses is safe and is how a number is refreshed; never write the result tables.

## Open / UNVERIFIED

1. Exact algorithm for `legacy_license`, `potential_savings` and the position `status` thresholds.
2. Which of Create Allocations / Remove Allocations / Remove Unallocated Installs remediation options appear without allocations.
3. `samp_publisher_result.installs_requiring_action_reasons` content.

## Table and field reference (from the former SAM_Reconciliation_Results.md)

First written from rlwap2 on 2026-10-22; every table, field and reference below was compared with the rlwap4 dictionary on 2026-10-29 and matches unless a note says otherwise. The result tables are **output**: never create them from a build script. Create inputs (installs, `alm_license`, allocations) and run reconciliation (see "Who writes what" and "Running reconciliation" above, which are the verified account of who writes what). Counts drift with every run (about ten runs a day during builds).

### Tables and counts

| Table | Label | Rows (rlwap4, 2026-10-29) |
|---|---|---|
| `samp_reconciliation_result` | Reconciliation Result | 17 |
| `samp_publisher_result` | Publisher Result | 24 |
| `samp_product_result` | Product Result | 73 |
| `samp_software_model_result` | Software Model Result | 82 |
| `samp_license_metric_result` | License Metric Results | 83 |
| `samp_licenses_owned` | Licenses Owned | 83 |
| `samp_licenses_required` | Licenses Required | 83 |
| `samp_licenses_required_by` | Licenses Required By | 92 |
| `samp_entitlement_result` | Rights Used By | 78 |

All are root tables (no parent), global scope. No mandatory own fields on the result tables (checked again on rlwap4 2026-10-29; `samp_consumption_rule.display_name` is mandatory but it is a rule table, not a result).

All are root tables (no parent), global scope. No mandatory own fields on the result tables (`samp_consumption_rule.display_name` is mandatory but is a rule table). Row counts on rlwap2 on 2026-10-22 for comparison: reconciliation results 68, product results 6,440, software model results 7,205, license metric results 9,029, licenses owned and required 8,723 each, entitlement results 4,903.

### samp_reconciliation_result (one row per run)

| Field | Type | Reference | Notes |
|---|---|---|---|
| `number` | string | | e.g. RR0001056. |
| `status` | string | | Seen: `completed`, `partially completed`. |
| `mode` | | | Seen: 1. |
| `progress`, `progress_step`, `progress_ux`, `total`, `current_processed` | | | Progress counters (total 16,122 / 21,363 on samples). |
| `last_reconciled` | date/time | | Run time. |
| `group`, `subgroup` | reference | `samp_group` | All 5 sampled rows use one group. |
| `publisher` | reference | `core_company` | Empty on samples (full run). |
| `recon_progress_summary` | reference | `samp_recon_progress_summary` | |

### samp_license_metric_result (core position row)

| Field | Type | Reference | Notes |
|---|---|---|---|
| `reconciliation_result` | reference | `samp_reconciliation_result` | Parent run. |
| `publisher` | reference | `core_company` | |
| `product` | reference | `samp_sw_product` | |
| `software_model` | reference | `cmdb_software_product_model` | |
| `software_model_result` | reference | `samp_software_model_result` | |
| `license_metric` | reference | `samp_sw_license_metric` | |
| `licenses_owned` | reference | `samp_licenses_owned` | |
| `licenses_required` | reference | `samp_licenses_required` | |
| `consumption_rules` | reference | `samp_consumption_rule` | |
| `downgrade_rights` | reference | `cmdb_software_product_model` | |
| `oracle_option` | reference | `samp_oracle_option_set` | |
| `rights_owned`, `rights_used`, `rights_needed`, `rights_consumed`, `unused_rights`, `licenses_available` | numeric (types not captured) | | Position figures. |
| `allocated_in_use`, `allocated_not_in_use`, `not_allocated_in_use`, `not_allocated`, `allocations_needed` | numeric | | Allocation breakdown. |
| `unlicensed_installs`, `unlicensed_subscriptions`, `unlicensed_options`, `unlicensed_product_usage` | numeric | | |
| `over_licensed_amount`, `potential_savings`, `true_up_cost`, `total_spend`, `avg_price`, `reserve_cost` | numeric | | Cost fields. |
| `unlimited_license`, `unrestricted_consumption`, `maintenance` | | | Flags echoed from entitlements. |
| `group_id`, `group_table`, `group_display`, `subgroup_*` | string | | Group of the run. |

Fields on rlwap4 not in the table above: `unlicensed_sap_users`, `aggregated_peak_consumption`, `legacy_license` (see the derivation table above), `display_name`, `subgroup_table`, `subgroup_display`, `subgroup_id`.

### samp_licenses_owned / samp_licenses_required

Each: `licenses_owned` / `licenses_required` (number) and `license_metric_result` (reference `samp_license_metric_result`). 83 rows each on 2026-10-29, equal to the 83 metric results (on rlwap2 it was 8,723 against 9,029).

### samp_entitlement_result ("Rights Used By") and samp_licenses_required_by

Both: `license_metric_result` (ref), `entitlement` (ref `alm_entitlement`), `publisher` (ref `core_company`), `reconciled_software_models` (ref `cmdb_software_product_model`), `cluster` (ref `cmdb_ci`), `allocated_in_use`, `allocated_not_in_use`, `not_allocated_in_use`, `allocations_needed`, `action_taken`, `host_type`, `virtual`, `cloud_provider`, `dual_use_rights_applied`, `edition_flexibility_applied`.

- `samp_entitlement_result`: `rights_used`, `used_by` + `used_by_table` (document reference), `business_cost`, `parent_rights_used_by` (self).
- `samp_licenses_required_by`: `licenses_required`, `required_by` + `required_by_table`, typed pointers `required_by_user` (`sys_user`), `required_by_device` (`cmdb_ci`), `required_by_discovered_user`, `required_by_subscription` (`samp_sw_subscription`), `required_by_cal`, `required_by_consumption`, `required_by_resource_value`, ILMT pointers, `consumption_rule`, `remediation_option`, `licensing_status`, `additional_detail`, `parent_licenses_required_by` (self).

Fields on rlwap4 not in the lists above: `samp_licenses_required_by.required_by_worker_category` (Workday FSE calculation), `required_by_ilmt_discovered_computer`, `required_by_ilmt_license_usage`.

### Inputs back-referenced from other tables

`cmdb_sam_sw_install.license_metric_result`, `.product_result`, `.software_model_result`; `samp_sw_subscription.license_metric_result`, `.product_result`, `.software_model_result` (all read-only on installs).

Reconciliation also gates other jobs (Windows SQL, Microsoft infra, BYOL, Stamp Cloud Installs skip while it runs). The "weekly job, inferred" statement in the first version of this reference is superseded by "Running reconciliation" above (job verified, Monday 09:00 UTC).

Open item carried over: the link from `samp_product_result` to `samp_software_model_result` is shown in the chain diagram above as product result to model result; the dictionary edge was not separately confirmed (UNVERIFIED).
