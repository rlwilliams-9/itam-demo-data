# rlwap2 Population State (Row Counts)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see rlwap2_plugin_inventory.md | Verified: 2026-10-21

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Counts from read-only `GlideAggregate` COUNT per table, run 2026-10-21. Only non-empty tables were listed for the prefix sweeps, so a table missing from a group is empty or does not exist. Counts change as scheduled jobs run.

## Core asset and CMDB

| Table | Rows |
|---|---|
| alm_asset | 29,683 |
| alm_hardware | 2,840 |
| alm_consumable | 4,766 |
| alm_license | 233 |
| alm_entitlement | 259 |
| alm_stockroom | 66 |
| alm_transfer_order | 25 |
| cmdb_ci | 70,228 |
| cmdb_ci_computer | 9,825 |
| cmdb_ci_server | 6,496 |
| cmdb_ci_vm_instance | 12,892 |
| cmdb_ci_cloud_service_account | 120 |
| cmdb_rel_ci | 43,397 |
| cmdb_model | 13,897 |
| cmdb_hardware_product_model | 385 |
| cmdb_software_product_model | 1,411 |
| core_company | 717 |
| sys_user | 2,142 |
| cmn_location | 9,055 |
| cmn_department | 87 |
| cmn_cost_center | 47 |

Notes:
- `alm_asset` includes non-hardware classes, e.g. `alm_ai_digital_asset` (8,588), `alm_ai_prompt_digital_asset` (7,056), `alm_ai_system_digital_asset` (1,332), `alm_ai_model_digital_asset` (188), `alm_information_asset` (8,588).
- Other `alm_` tables with rows: `alm_entitlement_asset` 200, `alm_entitlement_user` 59, `alm_licenses_assigned` 84, `alm_pallet` 24, `alm_stock_rule` 57, `alm_asset_ci_field_mapping` 29, `alm_asset_ci_state_mapping` 52, `alm_hardware_state_mapping` 64.

## HAM (`sn_hamp_*`) - content library loaded

| Table | Rows |
|---|---|
| sn_hamp_hw_product_model | 1,313,582 |
| sn_hamp_hw_normalization_map | 771,210 |
| sn_hamp_lifecycle_definition | 756,099 |
| sn_hamp_hw_product | 220,106 |
| sn_hamp_hw_manufacturer | 3,705 |
| sn_hamp_hw_device_type | 305 |
| sn_hamp_content_audit | 87 |

Operational tables (small, demo-scale): RMA requests 8, loaner orders 5, disposals 9, refresh models 6, audits 3, reclaim tasks 8.

`sn_hwnorm` has no rows in any table.

## ITAM common (`sn_itam_*`)

- Workflow order and task tables have tens of rows each (asset orders 25, order lines 49, shipments 26, RMA orders 32, disposal orders 24, move orders 24, repair orders 12).
- `sn_itam_common_m2m_asset_expense` 7,904; `sn_itam_common_m2m_audit_asset` 5,093; `sn_itam_common_rfid_asset` 1,143; `sn_itam_common_time_spent_line` 949.
- Firmware content: `sn_itam_firmware_cpe_mapping` 96,659; `norm_mapping` 133,050; `product` 37,484; `product_version` 57,082; `publisher` 1,407; `lifecycle_def` 2,257.
- Recommendations: `sn_itam_recomm_setup` 118, `dashboard_result` 25.

## EAM (`sn_eam_*`, `sn_ent_*`, `sn_asset_cmn_*`)

Counts from the EAM table docs (`GlideAggregate` COUNT, 2026-10-22). Parent counts include child classes. Detail and empty tables are in `reference/tables/EAM_*.md`.

| Table | Rows |
|---|---|
| sn_ent_asset (all enterprise asset classes) | 13,166 |
| sn_ent_medical_asset | 3,355 |
| sn_ent_industrial_asset | 2,100 |
| sn_ent_construction_asset | 1,935 |
| sn_ent_facility_asset | 1,657 |
| sn_ent_tactical_asset | 1,597 |
| sn_ent_retail_asset | 925 |
| sn_eam_linear_asset (incl. 554 `sn_eam_linear_segment`) | 759 |
| sn_ent_transportation_asset | 618 |
| sn_ent_wearable_asset | 200 |
| sn_asset_cmn_group | 48 |
| alm_facility | 1 |
| sn_ent_model (all enterprise models) | 350 |
| sn_ent_model_classification | 843 |
| sn_eam_model_lifecycle | 1,632 |
| sn_eam_model_normalization | 435 |
| sn_eam_asset_usage | 13,381 |
| sn_ent_asset_availability | 6,840 |
| sn_eam_asset_service_record (deprecated twin) | 1,112 |
| sn_asset_cmn_service_record | 510 |
| sn_eam_asset_task (9 non-empty children) | 271 |
| sn_asset_cmn_work_order_plan | 0 |

Notes:
- Content library (`sn_eam_cd_*`) is small: model type 10, manufacturer 16, product model 36, model library 26, lifecycle definition 26, normalization map 65.
- Condition and calibration: service attributes 56 (14 condition + 42 calibration), calibration points 107, calibration lines 158, service events 21, assessment lines 22, performance tracking 84.
- Order and task tables are demo-scale (tens of rows): RMA orders 32, RMA order lines 84, disposal orders 24, resale orders 20, recall orders 8, loaner orders 21, onboarding tasks 22.
- EAM RMA and disposal order counts equal the ITAM common counts above (32, 24); likely the same rows seen through the parent class (inference).
- `sn_ent_asset` subclass counts sum to 13,146, about 20 short of 13,166 (`UNVERIFIED` where the rest sit).

## SAM

Not-empty highlights (full set was 190+ non-empty `samp_*` tables):

| Table | Rows |
|---|---|
| samp_sw_product_definition | 2,328,757 |
| samp_package_map | 3,559,995 |
| samp_product_map | 994,769 |
| samp_scan_finding | 421,055 |
| samp_file_map | 361,177 |
| sam_sw_product_lifecycle | 356,735 |
| samp_file_set | 350,609 |
| samp_sw_entitlement_definition | 128,452 |
| samp_sw_product | 146,004 |
| samp_sw_publisher | 105,503 |
| samp_wide_net_map | 90,873 |
| samp_sw_package | 488,004 |
| samp_sw_subscription | 16,105 |
| samp_license_metric_result | 9,029 |
| samp_licenses_owned / required | 8,723 each |
| samp_subscription_usage | 8,554 |
| samp_software_model_result | 7,205 |
| samp_product_result | 6,440 |
| samp_entitlement_result | 4,903 |
| samp_sw_reclamation_candidate | 3,355 |
| cmdb_sam_sw_install | 28,800 |
| cmdb_sam_sw_discovery_model | 2,535 |
| samp_discovered_user | 1,585 |
| samp_sw_usage | 264 |
| samp_reconciliation_result | 68 |
| sam_spend_transaction | 225 |
| samp_sw_license_metric | 169 |
| samp_ms_infra_lic_report | 4,556 |

Notes:
- The content library is loaded (product definitions, maps, entitlement definitions, lifecycles).
- Customer-side data is small relative to content: 28.8k installs, 233 licenses, 264 usage rows, 68 reconciliation results, 225 spend transactions.
- Tables guessed in advance that **do not exist**: `sam_sw_product`, `sam_sw_install`, `sam_sw_product_model`, `sam_sw_usage`, `sam_sw_spend_transaction`, `samp_license_metric`, `reclamation_candidate`, `alm_asset_audit`. Use the `samp_*` / `cmdb_sam_sw_install` equivalents above.
- Prefixes `sn_sam_*` and `sn_samp*` have no non-empty tables (those scopes use `samp_`/`sam_` table names).

## Cloud (`sn_cmp_*`)

Provisioning blueprint and resource block tables are populated (e.g. `sn_cmp_cloud_event` 1,382,772; `sn_cmp_bp_blueprint` 28). Cost Management tables were not found.

## Collection method (quirks)

- Counts were gathered with `SN-Execute-Background-Script`, which runs through a self-deleting `sys_trigger` and does not return output.
- `gs.print` output is not logged; use `gs.info` with a unique prefix and read it back from `syslog` with a time-window query.
- `syslog` queries with `ORDERBY` or an unbounded `LIKE` returned HTTP 500; filter by `sys_created_on>=javascript:gs.hoursAgoStart(1)` plus `messageSTARTSWITH<prefix>`.
- A background script that counts every table of many prefixes in one run stopped after the first prefix; run one or two prefixes per script.
- `syslog` timestamps are UTC and ran about 7 hours ahead of the trigger's scheduled time shown by the tool.
