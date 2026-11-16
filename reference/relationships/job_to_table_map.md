# Scheduled Job to Table Map (HAM, ITAM Common, SAM, EAM)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4, sn_itam_samp 4.1.7, sn_samp 1.0.0, sn_sam_saas_int 17.6.0 | Verified: SAM tables 2026-10-29 (rlwap4: table names checked in sys_db_object); job-to-table rows themselves first read on rlwap2 patch 5 on 2026-10-22 and not re-read on rlwap4

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Which scheduled jobs read or write which tables. Use it to decide what a demo build has to create itself and what a job will fill in afterwards. Full job descriptions are in `reference/instance-notes/rlwap2_{ham,itam_common,sam}_job_summaries.md`.

**Verified** means the table name appears in the job script or in a script include that was read. **Inferred** means taken from the job name or from populated table names; confirm before relying on it.

## Verified from code

| Table | Job | Operation |
|---|---|---|
| `cmdb_hardware_product_model` | HAM - Hardware Normalization; HAM - Sync TRM information | Normalization fills `normalized_*` fields (see `reference/tables/HAM_Hardware_Model_Normalization.md`); TRM sync updates models. Engine internals not read. |
| `cmdb_hardware_model_lifecycle` | HAM - Hardware Lifecycles; HAM - Daily Job (active lifecycle phase) | Write |
| `sn_itam_common_lifecycle_code` | HAM - Hardware Lifecycles / Daily Job | Read |
| `sn_hamp_hw_manufacturer`, `sn_hamp_hw_product`, `sn_hamp_hw_product_model`, `sn_hamp_hw_device_type`, `sn_hamp_maturity_content`, `sn_hamp_content_audit`, `sn_hamp_manage_hw_library` | HAM - Apply latest content changes | Write (apply downloaded library content) |
| `cds_client_schedule`, `sysauto_script` | HAM - Daily Job (set pull schedules); SAM - Set client pull schedules | Update run times of content download jobs |
| `cds_client_staging` | HAM - Content Upload | Write (stages unmatched local models for upload) |
| `sn_hamp_import_file`, `asset_parallel_job`, `sys_attachment` | HAMP - Content File Manager | Offline content import |
| `sn_hamp_asset_audit` | Purge Asset Audits... (monthly) | Delete rows older than 1 year with status other than `in_progress` |
| `alm_asset`, `alm_consumable`, `sn_itam_common_m2m_stockroom_location` | HAM - Loaner Asset Order Allocations | Read; allocate to loaner orders |
| `asset_job_log` | All HAM and ITAM common jobs using `AssetJobLogUtil` | Write (run history) |
| `samp_job_log` | Most SAM jobs | Write (run history: `in progress`, `completed`, `failed`, `skipped`) |
| `sn_ent_asset.sn_eam_eligible_for_refresh` | EAM - Calculate Asset Refresh Eligibility (weekly) | Bulk set true where `install_date` is older than model `useful_life` - 2 months; never clears |
| `sn_ent_model.useful_life` | EAM - Calculate Asset Refresh Eligibility | Read |
| `alm_asset` / `alm_hardware` / `sn_ent_asset` risk fields (`asset_risk_likelihood`, `asset_risk_impact`, `risk_score`) | EAM - Update model risk values to asset (on demand) | Write for assets of a model where `model_override_risk=false`; score = likelihood x impact |
| `sn_eam_model_lifecycle.current_lifecycle_phase` | EAM - Daily Job (step 2) | Write; **fails daily on rlwap2** (business rule aborts) |
| `sn_eam_model_lifecycle` | EAM - Enterprise Lifecycles (weekly) | Insert / deactivate from `sn_eam_cd_lifecycle_definition` |
| `sn_eam_asset_usage`, ITAM licensing summary table | EAM Populate Licensing Data (daily) | Delete and rewrite |
| `sn_eam_user` | EAM User Check (daily) | Write licensed users from `sys_user_has_role` |
| `cds_client_staging` | EAM - Content Upload (daily) | Write, only for tables opted in through `sn_eam_configuration` and only after a pull and a later normalization run |
| EAM order tables, `alm_transfer_order`, `asset_reclamation_request` | EAM - Load demo data (inactive, one-off) | Insert demo orders against hard-coded sys_ids |
| `sn_eam_loaner_asset_order`, `sn_eam_loaner_asset_task` | EAM - Loaner Asset Order Allocations (daily) | Assign in-stock assets, set waitlist flag, cancel overdue orders and close their tasks |
| `cds_client_schedule`, `sysauto_script` | EAM - Daily Job | Update run times of the six Download Enterprise Content jobs |
| `cmdb_ci_network_adapter`, `cmdb_ci.asset` | CI to asset sync | Read |
| `alm_asset.mac_addr` | CI to asset sync | Write, only when asset property `com.sn_itam_common.mac_address_sync` is `true` |
| `cmdb_ci_network_adapter` | Asset create or update (`AssetCIHelper`, not a job) | Write: new MAC on an asset adds a network adapter to its CI |
| `cmdb_ci.name` | Asset create or update (`AssetCIHelper`) | Name set to `<serial> - <model>`, else `<MAC> - <model>`, else model name, only if the CI's discovery source is the asset-created source |
| `sn_asset_model_and_stockroom` | Populate model and stockroom data (daily) | Reset every row to 0, then recompute `available_assets`, `stock_orders`, `incoming_to`, `outgoing_to`, `part_requests`, `asset_request`, `refresh_orders`, `supply`, `demand` |
| `alm_asset` (install status 6, substatus available / reserved / pending install / pending transfer, with stockroom and model) | Populate model and stockroom data | Read (drives `available_assets`) |
| Transfer order and line tables, purchase order line table, `sc_req_item`, `sc_item_option_mtom` | Populate model and stockroom data | Read |
| `metric_instance` | Stockroom change history (`StockroomUtils`, called from elsewhere) | Write |
| `cmdb_sam_sw_install` | SAM - Software Asset Connections (create, via `cmdb_sam_sw_name_mapping` classes); SAM - Remove installs and Oracle options for retired servers (delete); SAM - Adjust installs for excluded CIs | Write / delete |
| `cmdb_sam_sw_name_mapping` | SAM - Software Asset Connections | Read (lists source install classes) |
| `cmdb_sam_sw_discovery_model` | SAM - Delete Discovery Models if there are no related Installations (monthly) | Delete rows with no install, unless status is manually normalized |
| `cmdb_ci_hardware`, `cmdb_ci_computer` | SAM - Adjust installs for excluded CIs; SAM - Remove installs... | Read (exclusion field named by property `com.snc.samp.exclude_device_flag`; hardware status stolen/retired, install status 7/8) |
| `alm_entitlement` | SAM - Subscription Maintenance | Read (sum of quantity by `licensed_by`) |
| `samp_oracle_options`, `samp_oracle_option_set` | SAM - Update licensable oracle options | Update `licensable` |
| `ml_solution` | SAM - Clean Up Spend Detection V5 Predictor ML Solution Records | Delete older than 30 days beyond the 5 newest |
| `samp_sw_publisher`, `samp_sw_product`, `samp_sw_package`, `samp_product_map`, `samp_package_map` | SAM - Software Asset Management Premium Content Upload | Read (unmatched rows pushed to the content service) |
| `ibm_vm_manager` | Populate vCores | Read |
| `sam_spend_transaction` (via spend utilities; **not found as a table on rlwap4, 2026-10-29**) | SAM - Label Spend Transactions; Label Unnormalized...; Import / Delete Spend Transactions | Update / import / delete (class names verified, table written by the utility `UNVERIFIED`) |
| `fm_expense_line` | Process FM Costs (`sys_trigger`, daily 08:00 UTC; `FMCostProcessor.processDateRange("", "", endOfYesterday)`) | Write: one line per covered asset per period for every active rate card that is due, from `fm_contract_rate_card`, `fm_ci_rate_card_cost` and `fm_distribution_cost` (verified 2026-10-27). One period per rate card per day. Contracts must be `active` or `expired` |
| `fm_contract_rate_card` | Process FM Costs | Update (`next_process`, `last_processed`; the rule "Update Contract Lifetime Cost" then updates `ast_contract.lifetime_cost`) |
| `fm_expense_line` (state) | Process Expense Allocation (daily 08:30 UTC; `ExpenseAllocator`) | Update: `pending` to `processed`; allocations written only where an allocation rule matches |
| `ast_contract` (state) | Contract Compliance Checks (`sys_trigger`, daily 07:00 UTC, UNVERIFIED which script) | The condition checks that set `state` (expired and so on) also run from the rule "Manage Contract Lifecycle" on update |

## Inferred, not read from code

| Table(s) | Likely filled by |
|---|---|
| `samp_reconciliation_result`, `samp_license_metric_result`, `samp_product_result`, `samp_publisher_result`, `samp_entitlement_result`, `samp_licenses_owned`, `samp_licenses_required`, `samp_licenses_required_by`, `samp_recon_*` | SAM - Software License Reconciliation (class not readable) |
| `samp_win_sql_infra_report`, `samp_ms_infra_lic_report` | SAM - Generate Windows SQL / Microsoft Infra Reports |
| `sam_sw_product_lifecycle_report` | SAM - Generate Software Lifecycle Report |
| `sam_sw_product_lifecycle`, `sam_custom_sw_product_lifecycles_staging` | Content download; SAM - Create Calculated Software Lifecycles; SAM - Populate Custom Lifecycle Staging Records |
| `samp_sw_reclamation_candidate`, `samp_reclaim_entity_analysis`, `samp_reclaim_rule_suggestion` | SAM reclamation jobs (identify, update, collect entity data, rule suggestions) |
| `samp_sw_subscription`, `samp_subscription_usage`, `samp_aggregated_saas_spend` | SaaS jobs (M365, Adobe imports and usage collection) |
| `sam_sw_overlap_summary` (**not found as a table on rlwap4, 2026-10-29**) | SAM - Spend-Populate Overlapping Software Summary |
| `samp_sw_usage` | SAM - Update Software Usage |
| `samp_discovered_user` | Discovery, plus SAM user sync jobs |
| `sn_itam_common_rfid_asset` | RFID Asset Mapping Job |
| `sn_itam_common_m2m_asset_expense`, `sn_itam_common_tco_report`, `sn_itam_common_tco_report_source` | TCO jobs |
| `sn_itam_common_asset_attestation`, `..._attestation_schedule`, `..._attestation_asset_m2m` | Asset attestation daily job |
| `sn_itam_common_asset_warranty` | Download Asset Warranty Information - Lenovo |
| `sn_itam_common_shipment`, `sn_itam_common_asn_*`, `sn_itam_carrier_int_profile` | Shipment, ASN and integration profile jobs |
| `sn_itam_firmware_*` | Firmware content jobs (download, apply, normalization, lifecycles) |
| `samp_ws_activity_center_items`, `samp_sp_value_builder`, `samp_sp_vb_task` | SAM workspace jobs |
| Content library tables (`sn_hamp_hw_*`, `sn_hamp_lifecycle_definition`, `samp_sw_product_definition`, `samp_package_map`, `samp_product_map`, `samp_sw_entitlement_definition`, ...) | `cds_client_schedule` download jobs |

## Tables no surveyed job creates

None of the job scripts read for HAM, ITAM common or SAM insert rows into these, so a demo build has to create them directly (or rely on import, discovery, or user action):

- `alm_asset` / `alm_hardware` (hardware assets), `alm_consumable`, `alm_stockroom`
- `cmdb_ci` and subclasses (`cmdb_ci_computer`, `cmdb_ci_server`, VMs), `cmdb_rel_ci`
- `cmdb_hardware_product_model`, `cmdb_software_product_model`, `core_company`
- `alm_license`, `alm_entitlement` (the SAM subscription job only reads entitlements)
- `cmdb_sam_sw_install` (jobs create installs only from other source tables listed in `cmdb_sam_sw_name_mapping`, such as Citrix installs and discovery tables)
- `cmn_location`, `cmn_department`, `cmn_cost_center`, `sys_user`
- HAM and ITAM order and task tables (loaner, RMA, disposal, shipment)

This is based on the scripts read, not an exhaustive search of every business rule or flow.

## Dependency order that follows from this

1. Companies, locations, departments, users.
2. Models (`cmdb_hardware_product_model`, `cmdb_software_product_model`) and stockrooms.
3. Assets and CIs (link `alm_asset.ci` and `cmdb_ci.asset`; see `CMDB_Asset_Reconciliation_Data_Quality.md`).
4. Software installs / discovery models, then entitlements.
5. Let the jobs derive the rest: normalization, lifecycles, stockroom counts, reconciliation results, reclamation, spend labelling, reports. Trigger them only through reviewed scripts, with `DRY_RUN` as described in CLAUDE.md.
