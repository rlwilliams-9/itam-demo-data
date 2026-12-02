# rlwap4 Population State (Row Counts)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: see rlwap4_plugin_inventory.md | Verified: 2026-10-22

> **Historic snapshot (2026-10-22, patch 5a).** The state before the demo builds; the instance will not match it again. Current demo counts and named entities are in `../../manifests/`. Re-read the instance for current platform facts.

Baseline before any build. Counts from read-only `GlideAggregate` COUNT, run 2026-10-22, over 595 tables with prefixes `alm_`, `sn_hamp_`, `sn_itam_`, `sn_eam_`, `sn_ent_`, `sn_asset`, `samp_`, `sn_samp_`, `sn_sam_`, `sn_hwnorm`, `cmdb_sam` plus named CMDB, company, user and location tables. Only non-empty tables are listed, so a table missing from a group is empty or does not exist (not distinguished). Tables outside those prefixes, including `cmdb_ci_vm_instance`, `cmdb_ci_cloud_service_account` and `cmdb_sam_sw_install`, were not listed with rows and are treated as empty (UNVERIFIED that each exists).

The run was a baseline for a clean build instance; rlwap2 counts are in `rlwap2_population_state.md` for comparison.

## Core asset and CMDB

| Table | rlwap4 | rlwap2 |
|---|---|---|
| alm_asset | 3,535 | 29,683 |
| alm_hardware | 902 | 2,840 |
| alm_consumable | 1,791 | 4,766 |
| alm_license | 77 | 233 |
| alm_entitlement | 8,536 | 259 |
| alm_entitlement_asset | 6,746 | 200 |
| alm_entitlement_user | 1,790 | 59 |
| alm_stockroom | 9 | 66 |
| alm_stock_rule | 6 | 57 |
| alm_transfer_order | 6 | 25 |
| cmdb_ci | 2,995 | 70,228 |
| cmdb_ci_computer | 855 | 9,825 |
| cmdb_ci_server | 40 | 6,496 |
| cmdb_rel_ci | 220 | 43,397 |
| cmdb_model | 971 | 13,897 |
| cmdb_hardware_product_model | 80 | 385 |
| cmdb_software_product_model | 137 | 1,411 |
| core_company | 379 | 717 |
| sys_user | 662 | 2,142 |
| cmn_location | 427 | 9,055 |
| cmn_department | 7 | 87 |
| cmn_cost_center | 8 | 47 |

Notes:
- AI digital assets: `alm_ai_digital_asset` 718, `alm_ai_prompt_digital_asset` 498, `alm_ai_system_digital_asset` 170, `alm_ai_model_digital_asset` 49, `alm_mcp_digital_asset` 1; `alm_information_asset` 718.
- Other `alm_` tables with rows: `alm_asset_ci_field_mapping` 29, `alm_asset_ci_state_mapping` 52, `alm_hardware_state_mapping` 64, `alm_user_stockroom` 41, `alm_m2m_stockroom_model` 24, `alm_transfer_order_line` 6, `alm_transfer_order_line_task` 45, `alm_template_task` 5, `alm_stockroom_type` 6.
- `alm_entitlement` is about 33 times the rlwap2 count. Read 2026-10-22: all 8,536 rows are the platform base-system sample data (created 2012-02-26 to 2012-05-24 by `admin`), split into 6,746 Device Allocations and 1,790 User Allocations (`alm_entitlement_asset`, `alm_entitlement_user`). State and publisher are empty on every row. They are not SAM license entitlements.

## HAM (`sn_hamp_*`): content library loaded, no operational data

| Table | rlwap4 | rlwap2 |
|---|---|---|
| sn_hamp_hw_normalization_map | 18,438,495 | 771,210 |
| sn_hamp_lifecycle_definition | 7,146,507 | 756,099 |
| sn_hamp_hw_product_model | 5,343,339 | 1,313,582 |
| sn_hamp_hw_product | 272,434 | 220,106 |
| sn_hamp_content_audit | 208,210 | 87 |
| sn_hamp_apx_lifecycle_definition | 84,499 | not listed |
| sn_hamp_hw_manufacturer | 4,000 | 3,705 |
| sn_hamp_hw_device_type | 354 | 305 |
| sn_hamp_maturity_content / maturity_item | 41 / 40 | not listed |
| sn_hamp_model_ctg_norm_summary | 14 | not listed |
| sn_hamp_resource_category | 8 | not listed |
| sn_hamp_configuration | 5 | not listed |
| sn_hamp_manage_hw_library | 2 | not listed |

No rows in RMA, disposal, refresh, audit, reclaim or loaner tables. `sn_hwnorm` has no rows.

## SAM (`samp_*`, `sn_samp_*`, `sn_sam_*`): content library and configuration, no operational data

| Table | Rows |
|---|---|
| samp_package_map | 30,342,441 |
| samp_product_map | 16,633,605 |
| samp_sw_package | 6,660,153 |
| samp_sw_product_definition | 4,893,582 |
| samp_sw_product | 580,266 |
| samp_sw_publisher | 168,048 |
| samp_sw_entitlement_definition | 133,939 |
| samp_wide_net_map | 125,774 |
| samp_m2m_suite_entitlement_def | 14,862 |
| samp_sw_subscription_product_definition | 6,083 |
| samp_sw_product_process | 4,548 |
| samp_dmap_downgrade_model | 4,451 |
| samp_sw_product_category | 2,272 |
| samp_sw_eccn_map | 1,936 |
| samp_pattern_normalization_rule | 1,503 |
| samp_sap_license_metric | 1,423 |
| samp_content_version | 824 |
| samp_job_log | 593 |
| samp_sw_product_classification | 504 |
| samp_saas_event_mapping | 535 |
| samp_scan_finding | 368 |
| samp_named_user_type | 185 |
| samp_language | 188 |
| samp_sw_license_metric | 172 |
| samp_prod_lic_excep_rules | 173 |
| samp_group_filter | 150 |
| samp_processor_map | 71 |
| samp_regex_normalization_rule | 69 |

Small tables (under 60 rows) omitted: reconciliation tables hold 4 to 16 rows each (`samp_reconciliation_result` 4, `samp_recon_task_queue` 4, `samp_recon_progress_details` 16), `samp_sw_metric_group` 13, `samp_configuration` 8, `cmdb_sam_sw_name_mapping` 7, plus IBM, SAP and Workday configuration tables (`sn_sam_workday_modules_master` 32). Full list is in the 2026-10-22 syslog, source prefix `ITAMINV`, which may be purged.

No rows in install, subscription, usage or reclamation-candidate tables; `cmdb_sam_sw_install` not listed.

## EAM (`sn_eam_*`, `sn_ent_*`, `sn_asset_cmn_*`): content library and configuration, no operational data

- `sn_eam_cd_product_model` 36, `sn_eam_cd_model_library` 26, `sn_eam_cd_lifecycle_definition` 26, `sn_eam_cd_manufacturer` 16, `sn_eam_cd_model_type` 10, `sn_eam_cd_normalization_map` 65, `sn_eam_model_asset_configuration` 28, `sn_eam_model_lifecycle` 3, `sn_eam_linear_asset_type` 6, `sn_eam_configuration` 3, `sn_eam_workspace_to_dashboard_mapping` 12, `sn_eam_manage_cd_library` 2.
- `sn_asset_cmn_performance_track` 94, `sn_asset_cmn_unit_category` 24, `sn_asset_model_and_stockroom` 25, `sn_asset_cmn_schedule_policy` 1.
- `sn_ent_ai_tool` 436, `sn_ent_ai_system_subcomponent_m2m` 457, `sn_ent_ai_input_output` 368, `sn_ent_model` 1.
- No `sn_ent_asset` or subclass rows; no EAM orders, tasks, work order plans, condition or risk data.

## ITAM Common (`sn_itam_*`): configuration only

- `sn_itam_eccn` 130, `sn_itam_recomm_setup` 77, `sn_itam_recomm_setup_result` 72, `sn_itam_recomm_dashboard` 18, `sn_itam_recomm_dashboard_result` 14, `sn_itam_common_lifecycle_code` 13, `sn_itam_common_resource_cat` 5, `sn_itam_common_asset_workspace` 4, `sn_itam_recomm_workspace` 3, `sn_itam_recomm_action_card` 2, `sn_itam_common_asset_schedule` 1, `sn_itam_common_roles_class_mapping` 1.
- No orders, lines, shipments, RMA, disposal, move or repair rows. Firmware content tables are empty (rlwap2 has about 96K CPE mappings).

## Contracts and cost management: before and after the contract builds (2026-10-27)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Verified: 2026-10-27. Counts from the Stats API (`/api/now/stats`) on 2026-10-27, after scripts 08, 09 and 10. "Stock" is everything not carrying the demo keys (`ITD-CTR-` on `vendor_contract`, `ITD-RC-` on rate card name). This section was added after the 2026-10-22 survey, which did not cover contract tables.

| Table | Stock (baseline) | Demo (added) | Total now |
|---|---|---|---|
| `ast_contract` | 111: active 10, cancelled 1, draft 25, expired 75; all class `ast_contract`; models Insurance 15, Maintenance 14, Lease 12, Purchase Order 12, Warranty 11, Purchase Agreement 10, Service 10, Software License 10, Subscription 10, NDA 7 | 7 (4 active, 3 expired) | 118 |
| `clm_m2m_contract_asset` | 397 (352 with `removed` set, one with an empty contract) | 37 | 434 |
| `fm_rate_card` | 129 (all `fm_task_rate_card`) | 7 (`fm_contract_rate_card`) | 136 |
| `clm_m2m_rate_card_asset` | 0 | 37 (15 orphans from a script defect, empty `rate_card`, were created and deleted the same day) | 37 |
| `fm_expense_line` | 3,525 (see below) | 321, all from contract rate cards | 3,846 |
| `cmdb_contract_product_model` | 10 | 0 | 10 |
| `contract_sla` | 22 | 0 | 22 |
| `ast_contract_instance` | 14 | 0 | 14 |
| `clm_contract_history` | 7 | 0 | 7 |
| `clm_condition_check`, `clm_condition_checker` | 6, 23 | 0 | 6, 23 |
| `fm_expense_allocation_rule` | 2 | 0 | 2 |
| Empty (0 rows) | `ast_lease`, `ast_warranty`, `ast_service`, `contract_rel_ci`, `contract_rel_user`, `contract_rel_location`, `contract_rel_group`, `clm_m2m_rate_card_user`, `fm_ci_rate_card`, `fm_ci_rate_card_cost`, `fm_distribution_cost`, `fm_labor_rate_card`, `fm_expense_allocation`, `sn_itam_common_m2m_asset_expense`, `sn_contract_renewal_request`, `sn_contract_renewal_request_line`, `sn_contract_renewal_task`, `sn_m2m_renewal_contract`, `sn_m2m_contract_entitlement`, `sn_hamp_contract_asset_task`, `sn_eam_contract_asset_task` | | |

Stock `fm_expense_line` (3,525): by source class `alm_consumable` 1,790, `cmdb_ci_computer` 838, `alm_ai_prompt_digital_asset` 498, `alm_ai_system_digital_asset` 170, `alm_license` 77, `alm_ai_model_digital_asset` 49, `cmdb_ci_printer` 31, `cmdb_ci_server` 23, `alm_hardware` 8, `cmdb_ci_netgear` 8, `cmdb_ci_win_server` 8, `cmdb_ci_unix_server` 7, `cmdb_ci_rack` 5, `cmdb_ci_linux_server` 4, `cmdb_ci_msd` 3, `cmdb_ci_aix_server` 2, `cmdb_ci_peripheral` 2, `alm_mcp_digital_asset` 1, `cmdb_ci_web_server` 1; by category `purchase_part` 1,772, `purchase_asset` 1,562, blank 151, `configuration` 40. No stock line has a rate card. The 40 `configuration` lines match the 40 demo hardware assets (checked on the first six: amount equal to the asset cost, for example 1,650 on a Latitude 7450, dated the day script 02 inserted them); the full match is UNVERIFIED.

`alm_hardware`: 942 rows, 48 with a non-zero `cmn_asset_tco`.

Defects and open points from the contract builds are in `rlwap4_contract_notes.md` and `../tables/ITAM_Common_Rate_Cards_and_Expenses.md` (the 15 orphan rate card asset rows were deleted on 2026-10-27).

## Stockroom, transfer and shipment data: before and after the stockroom builds (2026-10-27)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Verified: 2026-10-27. After counts from the Stats API on 2026-10-27, after scripts 02, 03, 12, 13, 14, 16 and the UI steps. "Before" is the 2026-10-22 baseline above, or read before the first write.

| Table | Before | After | Added by |
|---|---|---|---|
| `alm_stockroom` | 9 | 9 | none; all 9 edited by script 13 (manager, flags) |
| `alm_stockroom_type` | 6 | 6 | |
| `alm_m2m_stockroom_model` | 24 (2026-10-22); 28 when this work started | 35 | 7 links created by the platform when assets were stocked (5 for the warehouse, 2 for San Diego South Warehouse); the 24 to 28 change predates this work and was not explained |
| `alm_stock_rule` | 6 | 11 | script 12 (server side), 5 rules |
| `alm_hardware` | 902 | 986 | script 02: 84 demo assets (seq 1-84; 902 + 84 = 986) |
| `cmdb_ci_computer` / `cmdb_ci_netgear` | 855 / not read | 923 / 22 | script 03 and the platform's CI rule; the computer increase (68) is larger than the 60 computer-class demo CIs (56 computers + 4 servers, a child class), not reconciled (`UNVERIFIED`) |
| `alm_transfer_order` | 6 | 9 | 3 orders (`TO0010005`, `8`, `9`); 3 empty and 2 directly staged orders were created and deleted the same day |
| `alm_transfer_order_line` | 6 | 16 | 10 lines |
| `alm_transfer_order_line_task` | 45 | 89 | created by the platform's flows |
| `sn_itam_common_shipment` | 0 | 3 | created by the platform when Ship tasks were closed; 4 directly inserted shipments were created and deleted |
| `sn_itam_common_m2m_shipment_asset` | 0 | 10 | the platform |
| `sn_hamp_asset_audit` | 0 | 2 | script 14 |
| `sn_asset_model_and_stockroom` | 25 | 38 | the daily job, run by hand after each build step |

Deleted on 2026-10-27 with the user's confirmation: `TO0010002`-`4` (empty headers, script 15), `TO0010006`-`7` with lines and open tasks and `SHP0001001`-`4` (script 17). The four assets those lines had reserved went back to available on their own.

## Currency display (read 2026-11-30)

- `glide.currency_price.use_all_fraction_digits` = `true` on rlwap4 (record created 2016-04-30 by `admin` with the base image, never updated), so every currency field shows all 4 stored decimals (Microsoft 365 E7 entitlement Total cost `59,562.7397`). rlwap2 has `false`. Fix and trade-offs: `../tables/ITAM_Common_Currency_Display.md`; script `scripts/137-currency-display-two-decimals.mjs`. Not changed yet: needs Rob's OK (instance-wide setting).

## Method notes

- Large-table counts are slow: the HAM and SAM sweeps took about a minute each, and running several background scripts at once is wasteful. Run one per prefix.
- Background-script output goes to `syslog` through `gs.info`; `gs.print` did not appear in the log from a `sys_trigger` run.
