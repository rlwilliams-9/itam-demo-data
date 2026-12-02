# rlwap2 Scheduled Job Summaries (HAM, ITAM Common, SAM, EAM)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: per section | Verified: 2026-10-21 to 2026-10-22 (rlwap2, read-only)

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

What each ITAM scheduled job does, read from its script on rlwap2. Merged on 2026-12-02 from four per-product notes; the content is unchanged. The job list with schedules is `rlwap2_scheduled_jobs.md`; which job reads or writes which table is `../relationships/job_to_table_map.md`.

Sections: [HAM](#ham), [ITAM Common](#itam-common), [SAM](#sam), [EAM](#eam).

<a id="ham"></a>

## HAM (`sn_hamp`)

Section stamp: Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.0.0, sn_hwnorm 1.0.0 | Verified: 2026-10-21

Scope: the 22 jobs in `sn_hamp`. Source: the `script` field of each `sysauto_script` record and the script includes it calls (`sys_script_include`, scope `sn_hamp`). Job list and schedule types are in `rlwap2_scheduled_jobs.md`.

**Confidence:** a statement here comes from code that was read, unless marked `UNVERIFIED`. `HAMLicensingUtility` and `HAMConstants` are protected (no script returned through the API), so everything that depends on them is marked `UNVERIFIED`. Table names inside a method are listed only where they appear in the source.

### Conventions seen in every HAM job

- Each job first calls `HAMUtils.isJobRunning(<job sys_id>)` and exits if a run is already in progress, so overlapping triggers are harmless.
- Most jobs log through `AssetJobLogUtil` into `asset_job_log` (start, steps, completed or failed). Check that table for run history.
- Several jobs skip work on a "ZTM-only" instance (`HAMUtils.isZTMOnlyInstance()` / `HAMAppUtils.isOnlyAppLicensed(ZTM_APP)`), i.e. when only the Zero Touch app is licensed.

### Script jobs

| Job | Type | What it does | Reads / writes | Notes |
|---|---|---|---|---|
| HAM - Hardware Normalization | daily | Runs `HAMHardwareNormalization.process()`, which calls `HAMHardwareNormalizationEngine.runHwNormalizationJob()` to match local models to the HAM content library. If the system property behind `UPDATE_ASSET_NAME_PROPERTY` is `true` (and the instance is not ZTM-only), it also recalculates asset display names and stamps the last-run date in the asset property table. | Local `cmdb_hardware_product_model` normalized fields (see `reference/tables/HAM_Hardware_Model_Normalization.md`); asset display names. Engine internals not read: `UNVERIFIED`. | This is the job that fills the `normalized_*` fields. `sn_hwnorm` tables are empty on rlwap2, so check this job's output, not that scope. |
| HAM - Daily Job | daily | Three steps, each isolated so one failure doesn't stop the others: (1) set the pull times of the content download jobs (`HAMSetClientSchedulePullTime`), (2) update the active lifecycle phase for models (`HAMHWModelLifecycleAPI.updateActiveLifecyclePhase`), (3) recalculate the number of hardware and consumable models per model category (`HAMUpdateModelCategoryCount`). Steps 1 and 3 are skipped on ZTM-only instances. | Step 1 updates `cds_client_schedule` and `sysauto_script` run times. Step 2 uses `cmdb_hardware_model_lifecycle` and `sn_itam_common_lifecycle_code`. Step 3: model category counts. | Failures are collected and reported together in the job log. |
| HAM - Hardware Lifecycles | weekly | `HAMHWModelLifecycleAPI.generateLifecycles()`: builds lifecycle records for models from the content library's lifecycle content, using approximated dates where needed. | `cmdb_hardware_model_lifecycle`, `sn_itam_common_lifecycle_code`; content lifecycle tables. | Depends on the content downloads and "Apply latest content changes" having run. |
| HAM - Apply latest content changes | weekly | Runs `global.ContentUpdateAPI` with the HAM job parameters (`HAMUpdateHandler.JOB_PARAMS`), applying downloaded content updates to the library. | Library tables named in `HAMUpdateHandler`: `sn_hamp_hw_manufacturer`, `sn_hamp_hw_product`, `sn_hamp_hw_product_model`, `sn_hamp_hw_device_type`, `sn_hamp_maturity_content`, `sn_hamp_content_audit`, `sn_hamp_manage_hw_library`. | Second step of the content pipeline: download (on-demand jobs) then apply (this job). |
| HAM - Content Upload | daily | `HAMContentAPI.runJob()`: sends local hardware model data that did not match the library ("misses") to the content service through a staging table. It checks the latest content pull date and whether normalization has run since the pull before pushing. | Reads `cmdb_hardware_product_model`, consumable models, `sn_hamp_custom_hw_prod_model`, `sn_hamp_configuration`; writes `cds_client_staging` and `cds_client_schedule`; logs to `asset_job_log`. | **Sends data off the instance.** On a demo instance consider whether you want custom models pushed. Exact push conditions beyond the above: `UNVERIFIED`. |
| HAM - Sync TRM information | daily | `HAMTRMUtil.processTRMUpdates()`: handles reverted models and normalized models, then updates models. | `cmdb_hardware_product_model`. What "TRM" content it syncs from: `UNVERIFIED`. | Errors are caught and logged, not raised. |
| HAM - Loaner Asset Order Allocations | periodically | `HampLoanerOrderAssetAllocations.process()`: finds loaner orders waiting for assets, picks assets and consumables from stockrooms by location, fulfils orders, and moves unfulfilled orders onto or off a waitlist. Respects a job time window. | `alm_asset`, `alm_consumable`, `sn_itam_common_m2m_stockroom_location`; loaner order tables (`sn_hamp_loaner_asset_order`, `sn_hamp_loaner_asset_task`). | Only has work to do when loaner orders exist (5 on rlwap2 at survey time). |
| HAM - Populate Licensing Data | daily | Calls `HAMLicensingUtility.populateAssetUsageData()`. Runs **only if** the batch insert API (`HAMBatchInserter`) is available for the ITAM asset usage table. On failure it deletes unprocessed in-progress license report data. | ITAM asset usage table (the constant's value is `UNVERIFIED`); `asset_job_log`. | Pair with the weekly variant: exactly one of the two does the work on any given instance. |
| HAM - Populate Licensing Data (Weekly) | weekly | Same work as the daily job, but runs **only if** the batch insert API is **not** available. | Same as above. | If the daily one runs on this instance, this weekly job is a no-op. |
| HAM - Handle SKU change | daily | Calls `HAMLicensingUtility.processSKUChange(current)`. | `UNVERIFIED` (protected script include). | The script references `current`, which does not exist in a plain scheduled job context. Whether this job does anything useful is `UNVERIFIED`. |
| HAM - Update exclusion for custom category assets | daily | Calls `HAMLicensingUtility.processAssetExclusion(current)`. | `UNVERIFIED` (protected script include). | Same `current` caveat as above. |
| HAMP - Content File Manager | on demand | Triggered from the Manage Hardware Library page. Imports a content file (zip) for on-prem content loading. If `HAMContentUtil.getFileListFromZipFile` exists it uses `HAMOnPremContentEngine` (parallel import tasks); otherwise `HAMPContentFileManagerUtil` runs a serial import. | `sn_hamp_manage_hw_library`, `sn_hamp_import_file`, `sys_attachment`, `asset_parallel_job`. | Used to load content without the online content service. Do not run unless you are importing a file. |
| Purge Asset Audits More Than Year Old or with More Than 10k Assets | monthly | Deletes `sn_hamp_asset_audit` records created more than a year ago whose status is not `in_progress` (`deleteMultiple`). | Deletes from `sn_hamp_asset_audit`. | The job name mentions "more than 10k assets" but the script only applies the age rule. The comment says related audit-to-asset records are purged too; the script only deletes audits (any cascade would be a table-level rule, `UNVERIFIED`). Only 3 audits exist, so this does nothing today. |

### Performance Analytics job

| Job | Type | What it does |
|---|---|---|
| [PA HAM] Daily collection job | daily (`sysauto_pa`) | Runs the Performance Analytics collection for the HAM indicators so HAM dashboards have score data. Which indicators it covers: `UNVERIFIED`. |

### Content download jobs (`cds_client_schedule`, on demand)

These pull one content type each from the content service into the library tables. The table each one fills is inferred from the name and from the table names in `HAMUpdateHandler` (`UNVERIFIED` until checked against the content definitions). All are on-demand; their run times are reset daily by "HAM - Daily Job" step 1. The `last_record_timestamp` field on each record shows how current the content is.

| Job | Likely target |
|---|---|
| Download Hardware Content: Manufacturer | `sn_hamp_hw_manufacturer` |
| Download Hardware Content: Product | `sn_hamp_hw_product` |
| Download Hardware Content: Product model | `sn_hamp_hw_product_model` |
| Download Hardware Content: Map | `sn_hamp_hw_normalization_map` |
| Download Hardware Content: Device type | `sn_hamp_hw_device_type` |
| Download Hardware Content: Lifecycle | `sn_hamp_lifecycle_definition` |
| Download Hardware Content: Approximated Lifecycle | lifecycle content used when exact dates are missing |
| Download Hardware Content: Hardware Maturity Item | `sn_hamp_maturity_item` / `sn_hamp_maturity_content` |

### How the HAM pipeline fits together

1. **Content in:** the download jobs pull library content, "Apply latest content changes" applies it (weekly), and "Content File Manager" is the offline alternative.
2. **Matching:** "Hardware Normalization" (daily) matches local models to the library; "Sync TRM information" and "Content Upload" follow up on the results.
3. **Derived data:** "Hardware Lifecycles" (weekly) and "Daily Job" (lifecycle phase, category counts) build lifecycle and count data from the matched models.
4. **Operations:** loaner allocation and licensing data jobs run on the operational tables; the PA job collects the dashboard scores; the monthly purge trims old audits.

For a demo build, the jobs that need records to exist first are normalization (needs local models), lifecycles (needs matched models plus lifecycle content) and licensing data (needs assets and licensing configuration).

<a id="itam-common"></a>

## ITAM Common (`sn_itam_common`)

Section stamp: Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_itam_common 15.0.0 | Verified: 2026-10-21

Scope: the 38 jobs in `sn_itam_common`. Source: the `script` field of each `sysauto_script` record, plus the script includes `AssetCIHelper` and `StockroomUtils`, which were read in full. Other classes the jobs call were **not** read; what they do is inferred from their names and marked `UNVERIFIED`. Job list and schedule types are in `rlwap2_scheduled_jobs.md`.

### Conventions

- Jobs guard against overlapping runs with `isJobRunning(<job sys_id>)` or `isConsecutiveJobRunning`, and log through `AssetJobLogUtil` into `asset_job_log`.
- Settings read by `AssetUtils.getAssetProperty(...)` live in the ITAM asset property table, **not** `sys_properties`. A `sys_properties` search for `mac_address_sync` found nothing.
- `sys_properties` values found for this scope (2026-10-21): `sn_itam_common.enable_asset_attestation_playbook=true`, `sn_itam_common.sn_contract_enable_renewal_flow=true`, `sn_itam_common.onprem_content_import_export=false`, `sn_itam_common.close_attestation_async=false`, `sn_itam_common.receive_assets_batch_size=1000`, `sn_itam_common.asset_tco_benchmark_threshold_percentage=75`.

### CMDB and asset linkage

| Job | Type | What it does | Reads / writes |
|---|---|---|---|
| CI to asset sync | daily | `AssetCIHelper.runCIToAssetSyncJob()`. The only sync it performs today is **MAC address**: when the asset property `com.sn_itam_common.mac_address_sync` is `true`, it finds `cmdb_ci_network_adapter` rows that have a MAC, whose CI has an asset, and whose asset has an empty `mac_addr`, then writes the MAC onto the asset. If the property is not `true` it only logs a message and does nothing. | Reads `cmdb_ci_network_adapter` and `cmdb_ci.asset`; writes `alm_asset.mac_addr` (with business rules disabled via `ModelUtils.updateDisableBR`). Property's current value: `UNVERIFIED`. |
| RFID Asset Mapping Job | daily | `RFIDAssetMappingJob.process()`, then records the last map time (`RFIDCommonUtil.updateMapJobTime`). Matches RFID tags to assets. Matching logic: `UNVERIFIED`. | `sn_itam_common_rfid_asset` (1,143 rows). |

Related behaviour in `AssetCIHelper` (not a job, but part of CI-to-asset mapping): when an asset creates or updates its CI, the CI name is calculated as `<serial number> - <model name>`, falling back to `<MAC> - <model name>`, then the model name alone. The name is only updated if the CI's `discovery_source` equals the asset-created source (`AssetCMDBUtil.DISCOVERY_SOURCE`) and the current CI name still matches the name derived from the previous asset values. A new MAC on an asset creates a `cmdb_ci_network_adapter` row on the CI. For OT entities, `ot_entity` on the asset follows `cmdb_ot_entity` on the CI.

### Stockroom and inventory

| Job | Type | What it does | Reads / writes |
|---|---|---|---|
| Populate model and stockroom data | daily | `StockroomUtils.runPopulateTableJob()`: **resets** all counts in the model-and-stockroom table to zero, then recalculates them: available assets (install status 6, substatus available / reserved / pending install / pending transfer, with a stockroom and model); incoming and outgoing transfer order lines by stage; purchase order lines with status `ordered` (stock orders); parts requests, asset requests and refresh orders from catalog request items (`sc_req_item`, `sc_item_option_mtom`) mapped to the stockroom that services the location; then supply = available + stock orders + incoming and demand = outgoing + part requests + asset requests + refresh orders. | Writes `sn_asset_model_and_stockroom` (every row, daily). Reads `alm_asset`, transfer order and line tables, purchase order line table, `sc_req_item`. Also creates `metric_instance` rows for stockroom change history (via `createMetricInstance`/`updateMetricInstance`, called from elsewhere). |
| ITAM: Process integration profiles and stale shipments | daily | `ITAMIntegrationUtil.createShipmentJobs()` then `identifyStaleShipments()`. Creates shipment import jobs for configured integration profiles and flags stale shipments. Internals: `UNVERIFIED`. | `sn_itam_carrier_int_profile` (1 row), `sn_itam_common_shipment` (26 rows). |
| ITAM Common - Shipment Import | on demand | `ASNImportJob.process()`: imports advance shipping notices (ASN). | `sn_itam_common_asn_upload`, `sn_itam_common_asn_import_row`, shipments. |
| ITAM Common - Import Vendor Data | on demand | `ImportVendorDataJob.process()`. Imports vendor data; internals `UNVERIFIED`. | `UNVERIFIED`. |
| Asset Service Import - Upload / Transform | on demand | `AssetServiceImportJob.process()` and `AssetServiceTransformJob.process()`: upload then transform rows from the asset import service. | `sn_itam_cmn_import_asset_row` (15 rows); target tables `UNVERIFIED`. |

### Total cost of ownership (TCO)

| Job | Type | What it does |
|---|---|---|
| TCO Upgrade for hardware Assets | on demand | Backfills expense lines for HAM tasks: sets the asset on all expense lines, sets the expense category, and recalculates TCO for assets (`AssetCommonTCOUtils`, source argument `HAM`). One-time upgrade style job. |
| TCO Upgrade for Enterprise Assets | on demand | The same for Enterprise (`EAM`) tasks. |
| Asset Common Expesense lines for Historical tasks | on demand | `AssetTCOHistoricalCal.generateExpenseLinesForHistoricalTasks` creates expense lines for tasks completed before the TCO feature. |
| ITAM Common - Update Offline TCO Reports | daily | Starts the Flow Designer subflow named by `AssetCommonTCOReportUtils.UPDATE_OFFLINE_REPORTS_FLOW_NAME` to refresh offline TCO reports. |
| ITAM Common - Update Average Assets TCO for Models | monthly | `AssetCommonTCOReportUtils.calculateAverageAssetsTCO()`. Average TCO per model, used for the TCO benchmark (threshold property 75%). |

Tables: `sn_itam_common_m2m_asset_expense` (7,904 rows), `sn_itam_common_tco_report` (14), `sn_itam_common_tco_report_source` (22). Internals of the TCO classes were not read (`UNVERIFIED`).

### Asset performance and KPIs

| Job | Type | What it does |
|---|---|---|
| Seed model categories for KPI Opt in | on demand | `AssetPerformanceHelper.seedModelCategoriesForPerformanceKPITrackingForScheduledJob()`. Seeds which model categories are tracked for performance KPIs. |
| Asset performance - Map schedule policies | weekly | `AssetPerformanceHelper.mapSchedulePolicyJob()`. Maps asset availability schedule policies. |
| Calculate asset performance KPIs | weekly | `AssetPerformanceHelper.updateAssetPerformanceRecords()` (logged, consecutive-run guard). |
| Calculate availability for historical data | on demand | `AssetPerformanceHelper.calculateAvailablityForHistoricalData()`: backfill. |
| Asset Management - Populate KPI aggregate table | daily | `AssetKPIAggregateUtil.process()`; if the `com.sn_clin_core` plugin is active also computes cloud insight metrics; then runs a Performance Analytics job (`sysauto_pa`, id in script) immediately. |
| Asset availability data collection | weekly (`sysauto_pa`) | PA collection for asset availability. Indicators: `UNVERIFIED`. |
| [Asset common]Weekly collection job | weekly (`sysauto_pa`) | PA collection for common asset indicators. `UNVERIFIED`. |
| AM Exec Dashboard Score Collector | on demand (`sysauto_pa`) | PA collection for the asset management executive dashboard. `UNVERIFIED`. |

### Attestation and warranty

| Job | Type | What it does | Tables |
|---|---|---|---|
| ITAM Common - Asset attestation daily job | daily | `AssetAttestationUtils.runDailyJob()`: drives scheduled asset attestation (checks that assets are accounted for). Errors are caught and logged. Specific actions: `UNVERIFIED`. | `sn_itam_common_asset_attestation` (6), `attestation_schedule` (3), `attestation_asset_m2m` (14) |
| Download Asset Warranty Information - Lenovo | weekly | `AssetWarrantyUtils.triggerLenovoAssetWarrantyFlow()`: starts a flow that fetches warranty data for Lenovo assets from Lenovo. **Calls an external service**; needs credentials and connectivity. | `sn_itam_common_asset_warranty` (6) |

### Firmware content and lifecycle

Mirrors the HAM content pipeline for firmware.

| Job | Type | What it does |
|---|---|---|
| Firmware - Apply latest content changes | weekly | Runs `ContentUpdateAPI` with `FirmwareContentUpdateAPI.JOB_PARAMS` (or the older `sn_eam` variant if `FWHashAPI` is missing) to apply downloaded firmware content. |
| Firmware - Content Upload | weekly | `FirmwareContent.stageContent(...)`: stages firmware product classification, publisher, product, version, normalization map, lifecycle definition and CPE map tables for upload to the content service. **Sends data off the instance.** |
| Firmware - Content File Manager | on demand | Triggered from the Firmware Library page; imports a content file (`FirmwareContentFileManagerUtil`). |
| Firmware Normalization | daily | `FirmwareNormalization.process()`: matches local firmware to library content. Internals `UNVERIFIED`. |
| Firmware - Daily Job | daily | Two steps: set the firmware content download pull times, then calculate the active lifecycle phase for firmware models. |
| Firmware - Generate Lifecycles | weekly | `FirmwareModelLifecycleAPI.generateLifecycles()`. |

Firmware library tables are populated: `sn_itam_firmware_cpe_mapping` 96,659; `norm_mapping` 133,050; `product` 37,484; `product_version` 57,082; `publisher` 1,407; `lifecycle_def` 2,257.

### Content download jobs (`cds_client_schedule`)

Each pulls one content type from the content service. Weekly unless noted. Target tables inferred from names (`UNVERIFIED`).

- Firmware: Version, Product, Lifecycle, Normalization Map, CPE Mapping, Product Classification, Publisher.
- Asset Management Common: Lifecycle code (`sn_itam_common_lifecycle_code`, 13 rows).
- ITAM content: ECCN (periodically; `sn_itam_eccn`, 130 rows).

### What a demo build needs to feed these jobs

- **CI to asset sync, RFID mapping, stockroom counts:** need assets with CIs, network adapters with MACs, stockrooms, and model-stockroom pairs. Stockroom counts are fully recomputed each run, so loading assets is enough; do not write the count table by hand.
- **TCO jobs:** need expense lines and tasks, which come from HAM and EAM order processes.
- **Attestation, shipments, warranty:** operational records plus configuration (schedules, carrier profiles, Lenovo credentials).

<a id="sam"></a>

## SAM

Section stamp: Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.5, sn_samp 1.0.0, sn_sam_saas_int 17.0.4, sn_sam_workspace 11.0.15, sn_sam_spend 1.0.0 (full list in rlwap2_plugin_inventory.md) | Verified: 2026-10-22

### Scope and sources

- Script jobs below come from the `script` field of `sysauto_script` records, read in full or to the point where the called class and method were clear. The classes they call (`SamSoftwareLicenseReconciliation`, `SamDeduplicationEngine`, and most others) have script includes that were **not** read, or returned no script through the API. What those classes do is inferred from their names and marked `UNVERIFIED`.
- **`rlwap2_scheduled_jobs.md` is incomplete for SAM.** It was filtered by scope and missed about 50 SAM jobs that live in the **global** scope or in other scopes (Now Assist SAM, SAM PA scope). They are included here (section "Global-scope jobs"). A scope filter alone is not enough to find SAM jobs; also query `sysauto` by name `STARTSWITH SAM`.
- Run history comes from `samp_job_log` (11,627 rows). A 14-day sample (2026-10-08 to 2026-10-22, capped at 300 rows, ordering not guaranteed) was used; a job missing from the sample is not necessarily idle.

### Conventions

- Most jobs write a start row to `samp_job_log` (status `in progress`), then set `completed`, `failed` or `skipped`. Some use `SampJobLogUtil` or `SamSpendLogUtil` to find or create the same row. Use this table first when debugging.
- Overlap guards: a `sys_trigger` query for the job's id with state 1 (two or more running = exit), or `SAMUtils.areMultipleJobsRunning(<id>)`.
- Several reports **skip while license reconciliation is running** (`SamReconUtils.isReconRunning()`): Windows SQL infra, Microsoft infra, BYOL savings, Stamp Cloud Installs. License change projection also skips.
- Feature flags found on rlwap2 (`sys_properties`): `glide.samp.spend_prediction.enabled=true`, `glide.samp.spend_detection_opt_in.enabled=true`, `glide.samp.spend_prediction_service.batch_size=250`, `com.snc.samp.enable.ml_normalization=true`, `sn_itam_samp.windowserver.license.threshold=4.59`, `sn_itam_samp.cloud.install.stamping.iterative=false`, `sn_samp.sam_reclamation_flow_error_timeout=30`.

### Run health, last 14 days

- Running and completing every day: content library normalization, ML normalization, spend labelling, Premium Content Upload, CDS health check, client pull schedule updates, licensing data (`SAM/CI - Populate Licensing Data`), IBM install-to-classification and delta sync, Citrix CAL consumption, M365 usage collection, DEX application usage, value builder, reclamation entity and rule suggestions, blacklisted software identification, Oracle reclamation candidates, `SAM - Sync Auto-generated Client Access With Database Users`.
- **Failed in the sample:** `SAM - Import SAP Data` (2026-10-11, 10-18), `SAM - Import Adobe User Subscriptions` (10-09, 10-16), `SAM - IBM Data Import` (10-10, 10-17), `SAM - Create suites for a software model` (10-12). Causes not investigated. These integrations need external connections or credentials the demo instance probably lacks.
- Not seen in the sample (inconclusive): `SAM - Software License Reconciliation`, `SAM - Deduplicate Install Table`, the Spend import/delete jobs (on demand).

### Core licensing pipeline (flow of data)

1. **Installs arrive:** discovery or integrations write `cmdb_sam_sw_install` (28,800 rows) and `cmdb_sam_sw_discovery_model` (2,535). `SAM - Software Asset Connections` (daily) walks each class in `cmdb_sam_sw_name_mapping` and creates installs from those source tables (`SAMPDataSourceIntegrationUtils`).
2. **Normalize:** `SAM - Normalize discovery models using content library rules` (daily) runs `SamDiscoveryModelNormalization` and then updates install counts; `SAM - Normalize discovery models using machine learning` (on demand, runs daily here) covers what rules miss and is gated by `com.snc.samp.enable.ml_normalization`. `SAM - Discovery Model to Software Model matching` (weekly) stamps the software model onto discovery models. `SAM - Find Normalization Suggestions` and `SAM - Find Product Definition Suggestions` (weekly) produce suggestions for manually normalized models.
3. **Clean up inputs:** `SAM - Deduplicate Install Table` (daily), `SAM - Adjust installs for excluded CIs` (weekly; uses property `com.snc.samp.exclude_device_flag` on `cmdb_ci_hardware` to disable or enable SAM per CI), `SAM - Remove installs and Oracle options for retired servers` (on demand; deletes installs on CIs that are stolen, retired, or install status 7/8), `SAM - Delete Discovery Models if there are no related Installations` (monthly; keeps manually normalized models).
4. **Licensing data and usage:** `SAM/CI - Populate Licensing Data` (daily) calls `SAMLicensingUtility.populateSAMCloudInsightsCIUsageData()`. `SAM - Update Software Usage` (daily, `SAMPUdateUsageUtils`) updates usage. `SAM - Update Software Total Usage Metric` (monthly) persists advanced discovery usage final data. `SAM - Set 'assigned_to' Field on Licensable Install Records` (daily).
5. **Reconcile:** `SAM - Software License Reconciliation` (weekly, `SamSoftwareLicenseReconciliation().start(true)`) calculates license position. Inferred outputs from the populated tables: `samp_reconciliation_result`, `samp_license_metric_result`, `samp_product_result`, `samp_publisher_result`, `samp_entitlement_result`, `samp_licenses_owned` / `required` (`UNVERIFIED`; class not readable).
6. **Reports and optimization after reconcile:** Windows SQL infra, Microsoft infra, BYOL savings (needs `sn_clin_core` and `sn_cld_intg_azure`), software lifecycle, Stamp Cloud Installs, license change projection, group allocations, SAP and IBM optimization.

### Job reference

#### Installs, discovery and normalization

| Job | Type | What it does |
|---|---|---|
| SAM - Software Asset Connections | daily (global) | Creates software installs from each class listed in `cmdb_sam_sw_name_mapping` using `SAMPDataSourceIntegrationUtils`. |
| SAM - Normalize discovery models using content library rules | daily (global) | `SamDiscoveryModelNormalization.process()`, then schedules `updateInstallCount()`. |
| SAM - Normalize discovery models using machine learning | on demand (`sn_sam_ml_norm`) | `MLNormalizationUtil.queryAndProcessDiscoveryModels()`; skipped if ML normalization property is not `true`. |
| SAM - Discovery Model to Software Model matching | weekly (global) | `StampSwModelOnDiscoveryModelJob.process()`. `UNVERIFIED` detail. |
| SAM - Find Normalization Suggestions | weekly (global) | `SamFindNormalizationSuggestions.process()` for models with manually-normalized status. |
| SAM - Find Product Definition Suggestions | weekly (global) | `SamFindProductDefinitionSuggestions.runJob()`. |
| SAM - Deduplicate Install Table | daily (`sn_itam_samp`) | `SamDeduplicationEngine.process()`. Removes duplicate install rows (`UNVERIFIED`). |
| SAM - Adjust installs for excluded CIs | weekly (global) | Flags installs on CIs whose exclusion field (named by property `com.snc.samp.exclude_device_flag`) is `1`, in batches of 100. Does nothing if the property is empty. |
| SAM - Remove installs and Oracle options for retired servers | on demand (global) | Deletes `cmdb_sam_sw_install` for computers that are stolen, retired or install status 7/8, in batches of 100, with workflow disabled. **Destructive.** |
| SAM - Delete Discovery Models if there are no related Installations | monthly (global) | Deletes discovery models (not manually normalized) that have no install. **Destructive.** |
| SAM - Get install count for software model | weekly (global) | `SamGetInstallCountForSoftwareModel.process()`. |
| SAM - Create suites for a software model | weekly (global) | `SamCreateSuitesForASoftwareModel.process()` and records the last run date via `SAMPPreBuiltSuitesAPI`. Failed in the sample. |
| SAM - Create downgrades/upgrades for a software entitlement | weekly (global) | `SampDowngradeUpgradeAPI.postDownloadProcess()`. Feeds the downgrade model tables (`samp_downgrade_model` 698, `samp_dmap_downgrade_model` 4,328). |
| SAM - Generate software component model | on demand (`sn_itam_samp`) | `SamComponentModelGenerator.generate()`. |
| SAM - Identify Blacklisted Software | daily (global) | `SamIdentifyBlacklistedSoftware.process()`. |
| SAM - Match Vulnerable Software to Discovery Models | weekly (`sn_itam_samp`) | If `sn_vul` and `sn_itam_samp` are active, `MatchVulnerableSoftwareToDiscoveryModels.execute()`; otherwise just logs completed. |
| SAM - Populate Custom Lifecycle Staging Records | on demand (`sn_itam_samp`) | `SamCustomLifecycleStaging.populateRecords()` (fills `sam_custom_sw_product_lifecycles_staging`, 3,620 rows). |
| Add custom grouping field for ELP grouping | on demand (`sn_itam_samp`) | **Template script.** Empty `COLUMN`/`COLUMN_LABEL` variables at the top must be filled in; with the defaults it does nothing. Adds a custom grouping option for ELP reports. Do not run as is. |

#### Licensing, reconciliation and reports

| Job | Type | What it does |
|---|---|---|
| SAM/CI - Populate Licensing Data | daily (global) | `SAMLicensingUtility.populateSAMCloudInsightsCIUsageData()`. |
| SAM - Software License Reconciliation | weekly (`sn_itam_samp`) | `SamSoftwareLicenseReconciliation().start(true)`. The main license calculation. Class not readable (`UNVERIFIED`). |
| SAM - Subscription Maintenance | daily (global) | Large script (17k chars): updates subscription state and status, including expiring reserved entitlements (`SAMPReserveEntitlementUtil`) and computing allocations available from `alm_entitlement` against purchased rights. Only partly read (`UNVERIFIED` beyond that). |
| SAM - Run License Change Projection | periodically (global) | `SampSoftwareProjectionScheduler.process()`; skips if already running or reconciliation is running. |
| SAM - Generate Windows SQL Infra Report | weekly (`sn_itam_samp`) | `SamWindowsSQLInfraReportGenerator.process()` (`samp_win_sql_infra_report`, 24,227 rows). Skips during reconciliation. |
| SAM - Generate Microsoft Infra Licensing Report | weekly (`sn_itam_samp`) | `SamMSInfraLicReportGenerator.process()` (`samp_ms_infra_lic_report`, 4,556 rows). Skips during reconciliation. |
| SAM - Generate BYOL Savings Report | weekly (`sn_itam_samp`) | `BYOLSavingsReportGenerator.process()`. Skipped when `sn_clin_core` or `sn_cld_intg_azure` is not active, or reconciliation is running. |
| SAM - Generate Software Lifecycle Report | weekly (`sn_itam_samp`) | `SampLifecycleReportGenerator.process()` (`sam_sw_product_lifecycle_report`, 1,738 rows). |
| SAM - Create Calculated Software Lifecycles | weekly (global) | `SamCalculatedLifecycleWrapper.process()`. |
| SAM - Stamp Cloud Installs | weekly (`sn_itam_samp`) | `SamStampCloudInstalls.runJob()`; skipped during reconciliation. |
| SAM - Sync group allocations | weekly (`sn_itam_samp`) | `GroupAllocationJob.process()`. |
| SAM - Calculate Asset Refresh Eligibility | weekly (global) | `SAMRefreshEligibityCalculator.process()`. |
| SAM - Generate cloud recommendation for on-premise VMs | weekly (global) | Calls `SampGenerateCloudRecommendation` only when cloud insights and AWS or Azure integrations are active. **Script bug:** the condition tests `cloudInsightsDisabled`, a variable that is never defined, so it likely errors or never runs. `UNVERIFIED` how it behaves. |

#### Reclamation

| Job | Type | What it does |
|---|---|---|
| SAM - Identifying New Reclamation Candidates | monthly (`sn_samp`) | `SamIdentifyingNewReclamationCandidates.process()`. |
| SAM - Updating Existing Reclamation Candidates | weekly (`sn_samp`) | `UpdateReclamationCandidates.updateRCStatuses()` and `process()`. |
| SAM - Collect Reclamation Entity Data | daily (Now Assist SAM scope) | `SamReclamationEntityDataUtil.process()` (feeds `samp_reclaim_entity_analysis`). |
| SAM - Generate Reclamation Rule Suggestions | daily (Now Assist SAM scope) | `SAMReclamationRuleSuggestionJob.process()` (feeds `samp_reclaim_rule_suggestion`). |
| SAM - Create Reclamation Candidates For Oracle Database On Cloud | on demand | `SampOracleRCForOptionsJob` and `SampOracleRCForInstallsJob`. |
| SAM - Create Reclamation Candidates For Tuning Pack installation on Non Enterprise Oracle Database | weekly | `SampOracleRCForTuningPackJob.process()`. |
| SAM - Create Reclamation Candidates For Windows Server Software On AWS/GCP Environment | on demand | `SampNotSupportedByolReclamationCandidatesJob.process()`. |
| SAM - Update licensable oracle options | weekly | Sets `licensable` on `samp_oracle_options` rows depending on whether the option exists in `samp_oracle_option_set`. |
| SAM - Evaluate database option usage from Oracle GLAS data | weekly, **inactive** | `OracleOptionUsageEngine`; needs `sn_itom_oracleglas`. |

#### Spend detection (`sn_sam_spend`, plus global)

| Job | Type | What it does |
|---|---|---|
| SAM - Label Spend Transactions | daily | If `glide.samp.spend_prediction.enabled` is true: updates spend transaction records in batches, and either schedules the prediction job (when untagged records remain and detector version is not v5) or marks complete and starts the PA collection. |
| SAM - Label Unnormalized Spend Transactions | weekly | Sets unnormalized transactions back to pending, then the same labelling flow. |
| SAM - Import Spend Transactions | on demand | `SamSpendTransactionImportJob.process()`. |
| SAM - Delete Spend Transactions | on demand | `SamSpendTransactionDeleteJob.process()`. **Destructive.** |
| SAM - Spend-Populate Overlapping Software Summary | on demand (runs daily in the sample) | `SamSpendOverlappingSoftwareUtils.process()` then cleanup; fills `sam_sw_overlap_summary` (156 rows). |
| SAM - Clean Up Spend Detection V5 Predictor ML Solution Records | daily | Deletes `ml_solution` rows for the spend prediction workflow older than 30 days and older than the 5 most recent. |
| [PA SAM] Conditionally update Spend detection graph collection | daily | `SAMSpendPACollectionUtil.execute()`. |

#### SaaS and subscriptions (`sn_sam_saas_int`)

| Job | Type | What it does |
|---|---|---|
| SAM - Collect Microsoft 365 Usage | daily | `SamCollectUsageO365.process()`. Requires `sn_sam_saas_int` active. |
| SAM - Import M365 User Subscriptions | weekly | `SamImportUserSubscriptionsO365.process()`, then recounts subscriptions (`SampSubscriptionUtil`). |
| SAM - Import Adobe User Subscriptions | weekly | `SamImportUserSubscriptionsAdobe.process()`, then recount. **Failed in the sample.** |
| SAM - Optimize Adobe Subscriptions | monthly | `SamOptimizeAdobeUserSubscriptions.process()`; needs `sn_sam_saas_int` and `com.sn_samp_adobe`. |
| SAM - Collect Microsoft Purchased Subscription Details | on demand | Collects purchased M365 subscriptions. |
| SAM - Create New Reclamation Candidates for Office 365 Integration | weekly | Creates reclamation candidates for unused M365 subscriptions. |
| SAM - Clean up feature usage table | weekly | `SAMSaasEventPurgeUtil.process()`. |
| DEX - Application Usage Data Pull | daily | `DEXApplicationUsageDataProcess.publishData()` (Digital Employee Experience application usage). |
| SAM - Refresh Salesforce CRM Demo Subscriptions | daily, **inactive** | Downloads demo subscription data via the SaaS integration. |
| SAM Saas Integration Data Collection | monthly (PA) | PA collection for SaaS data. `UNVERIFIED` indicators. |
| SAM - Microsoft 365 Daily Job | daily (PA) | PA collection for M365. `UNVERIFIED`. |
| Import All Contract Workspaces; Import Number of Users Creating Projects; Import Sourcing - User Names and Permissions; Import SPM Project Report | import sets | `scheduled_import_set` jobs for the SaaS integration. Purpose and sources `UNVERIFIED`. |

#### Publisher packs

| Job | Scope | What it does |
|---|---|---|
| SAM - IBM Data Import | `sn_samp_ibm`, weekly | `SamIbmDataImportJob.process()`. **Failed in the sample.** |
| SAM - Import IBM Usage Data From ILMT V2 | `sn_samp_ibm_lic`, weekly | `SamILMTV2ImportJob.process()`. |
| SAM - Transform IBM Classification Data | `sn_samp_ibm_lic`, on demand | `IBMDataTransformUtil.transformImportSets()`. |
| SAM - Sync IBM Install to Classification | `sn_samp_ibm_lic`, daily | Syncs IBM installs, discovery end date, host info and deletion date; then triggers "Update IBM PVU Mapping". |
| SAM - Update IBM PVU Mapping | `sn_samp_ibm_lic`, on demand | `IBMPVUMapping.updatePVUMapping()`; then triggers "Sync IBM Delta Table". |
| SAM - Sync IBM Delta Table | `sn_samp_ibm_lic`, on demand | `DeltaTableSyncer.syncDeltaInfo()`; then triggers the IBM usage job. |
| SAM - Calculate IBM Usage / Audit IBM Usage | `sn_samp_ibm_lic`, on demand | Usage recalculation, daily usage calculation, and high-water-mark update. Audit mode passes `true` to `UsageRecalculationManager`. |
| Populate vCores | `sn_samp_ibm_lic`, periodically | Reads `ibm_vm_manager` (vCenter, ESX, HMC, AIX) and discovery data to compute virtual core counts. Needs those VM managers. |
| SAM - Request SAP Data / Import SAP Data | global, weekly | `SamSAPRequestDataJob` and `SamSAPImportDataJob`; import then triggers the SAP role and transaction optimization jobs. Import failed in the sample. |
| SAM - SAP Role / Transaction / USMM Based Optimization | global, on demand | `SAPRoleOptimizationEngine`, `SAPTransactionOptimization`, `SAPUSMMOptimization`. |
| SAM - Create Citrix Software Installs / Create Citrix CAL Entries / Calculate Concurrent Consumption Citrix CAL Records | global | Citrix installs (weekly), client access records (weekly), and daily concurrent consumption history. |
| SAM - Sync Auto-generated Client Access With Database Users | global, daily | `SamCalSyncDbUsers.process()`. |
| SAM - Process engineering software data / Process Engineering App Usages | `sn_samp_eng_app`, on demand | Engineering app data import and usage summary. |

#### Content, workspace, AI and housekeeping

| Job | Type | What it does |
|---|---|---|
| SAM - Software Asset Management Premium Content Upload | daily (`sn_samp`) | If ready, `SampContent.upload()` pushes unmatched local `samp_sw_publisher`, `samp_sw_product`, `samp_sw_package`, `samp_product_map` and `samp_package_map` rows to the content service. **Sends data off the instance.** |
| SAM - Apply latest content changes | periodically (global) | `ContentUpdateAPI` with `SAMContentUpdateAPI.JOB_PARAMS`. Applies downloaded SAM content. |
| SAM - Content File Manager | on demand (global) | `SamOnPremContentEngine` for offline content import. |
| SAM - Set client pull schedules | daily (global) | Staggers the content download schedules for SAM tables across the day. |
| SAM - Central Data Service Download Status | periodically (global) | `SampCentralDataServiceDownloadStatus.process()`. Tracks content download state. |
| SAM - Trigger Full Scan | weekly (`sn_itam_health_chk`) | Triggers the SAM suite scan in Instance Scan (`sn_instance_scan.ScanInstance.triggerSuiteScan`). |
| SAM - Fetch Workspace Activity Center Items | daily (`sn_sam_workspace`) | `SAMWsActivityCenterUtil.process()` (`samp_ws_activity_center_items`). |
| SAM - Update value builder usage / Value builder content handler | daily (`sn_sam_workspace`) | Value builder usage and content (`samp_sp_value_builder`, `samp_sp_vb_task`). |
| SAM - Software Estate Weekly PA Job; SAM - Software Estate Weekly Job | weekly / on demand | `SAMSoftwareEstatePAUtil.execute()` and PA collection for the software estate. |
| SAM - Collect Product Prompt Data / Collect Publisher Prompt Data | daily (Now Assist SAM scope) | Collects product and publisher data for Now Assist prompts (`sam_recomm_actions_prompt_data`, 98 rows). |
| ITAM: Important Action Eval - Daily | daily (`sn_itam_recomm`) | Runs the recommendation evaluators on dashboards and clears stale results (`sn_itam_recomm_*`). |
| SAM - Daily Job; SAM - Data Collection; [PA SAM] Spend Daily Data Collection; [PA SAM] Spend Historical Data Collection | PA (`sysauto_pa`) | PA collections for SAM and spend indicators. Which indicators each fills: `UNVERIFIED`. |
| DEX Update Installations/CI Mapping Table | periodically, **inactive** | Deletes updated mappings and fills null CIs. |

#### Content downloads (`cds_client_schedule`, on demand)

`sn_samp` has 20 download jobs (product definition, product map, package, package map, entitlement definition, price list, lifecycles, suite definitions, regex and pattern normalization rules, wide net map, downgrade rights, named user type, processor name mapping, SAP license metrics, product category, product process, cloud host configurations, discovered-to-normalized mapping, lifecycle code). `sn_itam_samp` has 3 (CPE normalization mapping, ECCN map, software versions rank); `sn_sam_saas_int` has 4 (SaaS event mapping, subscription product definition, subscription integrations, publisher integration map); `sn_sam_workspace` has 2 (value builder task content, software maturity item); `sn_samp_ibm_lic` has 1 (IBM PVU map). Each pulls one content type into the matching `samp_*` table. Table targets inferred from names (`UNVERIFIED`); content tables are already heavily populated (see `rlwap2_population_state.md`).

### What a demo build needs to feed these jobs

- **Installs and discovery models** are the root input. Almost every SAM job reads `cmdb_sam_sw_install` and `cmdb_sam_sw_discovery_model`.
- **Entitlements** (`alm_license`, `alm_entitlement`) and **software product models** (`cmdb_software_product_model`) are needed for reconciliation to produce non-zero positions.
- **Usage** (`samp_sw_usage`, 264 rows) is thin; the usage jobs need discovery or usage source data.
- **Spend** needs `sam_spend_transaction` rows (225 exist); the labelling jobs will classify new ones daily.
- **Integration jobs** (SAP, IBM, Adobe, M365, Oracle GLAS) depend on external systems and will fail or skip without them. Failures are already recorded for SAP, Adobe and IBM import.
- Deleting jobs (retired servers, empty discovery models, spend delete) can remove demo data you built; know they exist before loading data on retired CIs or models without installs.

<a id="eam"></a>

## EAM (`sn_eam`, `sn_ent`)

Section stamp: Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0, sn_ent 2.16.0 | Verified: 2026-10-22

Source: read-only `sysauto` / `sysauto_script` / `cds_client_schedule` queries on rlwap2, 2026-10-22, filtered by scope (`sn_eam*`, `sn_ent*`, `sn_ai_eam_adv`) and by name. The `script` field of every `sn_eam` scripted job was read. Script includes read in full: `EAMRefreshEligibityCalculator`, `EAMUpdateModelRiskToAssetJob`, `EAMLoanerOrderAssetAllocations`, `EAMDemoData`, `EAMContentAPI`, `EnterpriseModelLifecycleAPI`, `EAMLicensingUtils`. `EAMEnterpriseNormalization` returned an empty script (likely protected), so its logic is inferred from run logs. Run history from `asset_job_log` (2026-08-07 to 2026-10-22). Flows, business rules and Now Assist content were surveyed by scope. Collection method quirks: see `rlwap2_population_state.md`.

### Scope findings

- 25 jobs in `sn_eam` (19 `sysauto_script`, 6 `cds_client_schedule`), 1 in `sn_ent`, plus 1 EAM-related job in `sn_itam_common` (`TCO Upgrade for Enterprise Assets`, already in `rlwap2_job_summaries.md` (ITAM Common section)).
- No scheduled jobs exist in `sn_eamfam`, `sn_eamhc`, `sn_ai_eam_adv` or `sn_eam_now_assist`. What those scopes contain is in the Flows, business rules and Now Assist section below.
- 2 of the 19 scripted jobs are inactive: `EAM - Load demo data` and `Embed multimedia tab`. All others are active.
- A name search for "EAM" also matched unrelated platform jobs (Teams, Activity Stream, Licensing Engine in `sn_entitlement`); those are not EAM.
- Jobs guard against overlap with `EAMUtils.isJobRunning(<sys_id>)` and log through `AssetJobLogUtil` into `asset_job_log`, same as HAM. Run history is in `asset_job_log` (fields `name`, `status`, `started_at`, `ended_at`, `comments`). Log names differ from job names in places (the normalization job logs as `EAM - Enterprise Model Normalization`). See Run history below.

### Daily and weekly jobs

| Job | Type | What it does | Reads / writes |
|---|---|---|---|
| EAM - Daily Job | daily 18:00 | Three isolated steps (a failure in one does not stop the others): (1) `EAMSetClientSchedulePullTime` sets pull times of the content download jobs, (2) `EnterpriseModelLifecycleAPI.populateActiveLifecyclePhase` calculates the active lifecycle phase for enterprise models, (3) `EAMLinearUtils.validateTypePath` validates the linear asset type path. Failures are collected and reported together. **Fails on every run**; see Run history. | Step 1: `cds_client_schedule`, `sysauto_script` run times. Step 2: `sn_eam_model_lifecycle.current_lifecycle_phase`: first clears the flag on rows that are internal, inactive, expired or not started, then sets it on the newest active `publisher` lifecycle per model. Step 3: `sn_eam_linear_asset_type.path` (inferred). Log: `asset_job_log`. |
| EAM - Enterprise Normalization | daily | `EAMEnterpriseNormalization.process()`. Matches customer enterprise models to content library entries by hash. Script include body not returned (protected or empty), so logic is inferred. Run log: processes 347 records and reports `MATCH NOT FOUND: 347` every run (see Run history). | `sn_eam_model_normalization`, `sn_ent_model`, `sn_eam_cd_normalization_map` (inferred from table docs and log). |
| EAM - Content Upload | daily | `EAMContentAPI.runJob()`: sends local models that did not match the library up to the content service. Mirrors `HAM - Content Upload`. Pushes only if (a) a content pull has occurred and (b) a normalization run completed after the latest pull; otherwise it logs why and does nothing. It then stages rows from the tables whose `sn_eam_configuration` row has `value=true` (opt-in per table: model type, manufacturer, product model, model library). **Sends data off the instance when opted in.** Current values of the 3 `sn_eam_configuration` rows were not read (`UNVERIFIED`). | Reads `sn_eam_configuration`, `cds_client_schedule`, `asset_job_log`; writes `cds_client_staging`. |
| EAM - Loaner Asset Order Allocations | daily | `EAMLoanerOrderAssetAllocations.runJob()`. Per location with pending orders, only while local time is within the day: (1) fills loaner orders (`sn_eam_loaner_asset_order`, stage new or prepare, no asset) from `alm_asset` with `install_status` In stock and substatus Available, Reserved or blank, matched on model and location; unfilled orders get `is_waitlisted=true`, filled ones `false`; (2) cancels prepare-stage orders with no asset whose `return_date` has passed (stage `cancelled`, work note, event `sn_eam.loaner_order_cancel.notification`) and sets their active `sn_eam_loaner_asset_task` rows to state 4. | Reads `alm_asset`; writes `sn_eam_loaner_asset_order`, `sn_eam_loaner_asset_task`; log `asset_job_log`. |
| EAM Populate Licensing Data | daily 00:30 | `EAMLicensingUtils.populateAssetUsageData(...)`: clears and rebuilds licensing usage. Counts enterprise assets, `alm_hardware` and `alm_consumable` by licensed resource category (applying model-category exclusions and a per-category ratio), writes one row per counted asset, and a summary row per category for the current accrual period. | Deletes and rewrites `sn_eam_asset_usage` (13,381 rows) and the ITAM licensing summary table (name held in `ITAM_LICENSING_TABLE`, `UNVERIFIED`). Reads `sn_itam_common` license resource categories. |
| EAM User Check | daily | `EAMLicensingUtils.runJob()`: finds users holding licensed EAM roles via `sys_user_has_role` and writes them to `sn_eam_user` (licensed-user tracking). | Reads `sys_user_has_role`, licensed entitlements; writes `sn_eam_user`. |
| EAM: Important Action Eval - Daily | daily | Runs `sn_itam_recomm.ImportantActionUtils` evaluators on dashboards for this job, then clears results for the real-time workspace. | `sn_itam_recomm_dashboard_result` (25 rows), `sn_itam_recomm_setup` (118). |
| EAM - Enterprise Lifecycles | weekly | `EnterpriseModelLifecycleAPI.generateLifecycles()`: processes content lifecycle definitions changed since the last run (date kept in an asset property): inactive definitions deactivate the matching model lifecycles, active ones insert lifecycles for models whose hash matches. | Reads `sn_eam_cd_lifecycle_definition`; writes `sn_eam_model_lifecycle` (1,632 rows). Its last 11 runs processed 0 changes. |
| EAM - Apply latest content changes | weekly (Fri) | `ContentUpdateAPI` with `EAMUpdateHandler.JOB_PARAMS`: applies downloaded content to the `sn_eam_cd_*` and model tables. | `sn_eam_cd_*` -> enterprise model tables (inferred). |
| EAM - Calculate Asset Refresh Eligibility | weekly (Sat) | `EAMRefreshEligibityCalculator.process()`. For each `sn_ent_model` with `useful_life` set, sets `sn_eam_eligible_for_refresh=true` on `sn_ent_asset` rows of that model that have `install_date` earlier than (`useful_life` - 2) months ago and are not yet eligible. It only ever sets true; it never clears the flag. | Reads `sn_ent_model`; bulk-updates `sn_ent_asset.sn_eam_eligible_for_refresh`. |

### Content download jobs (`cds_client_schedule`, weekly, Friday ~09:45-10:35)

| Job | Target table (inferred from name) |
|---|---|
| Download Enterprise Content: Manufacturer | `sn_eam_cd_manufacturer` |
| Download Enterprise Content: Model Type | `sn_eam_cd_model_type` |
| Download Enterprise Content: Product Model | `sn_eam_cd_product_model` |
| Download Enterprise Content: Model Library | `sn_eam_cd_model_library` |
| Download Enterprise Content: Map | `sn_eam_cd_normalization_map` |
| Download Enterprise Content: Lifecycle | `sn_eam_cd_lifecycle_definition` |

Run times are re-set by `EAM - Daily Job`, so edits to them do not stick.

### On-demand jobs

| Job | What it does |
|---|---|
| EAM Bulk Import - Upload File / Transform Model / Transform Asset | `EAMUploadFileJob`, `EAMTransformModelJob`, `EAMTransformAssetJob` `.process()`: the three stages of a bulk import record (`sn_eam_bulk_import`). Upload parses the file into import sets, transforms create models then assets. This is the product's file route for loading enterprise assets. |
| EAM Classification Import - Upload File / Transform | Same pattern for classifications (`sn_eam_classification_import`, `sn_ent_model_classification`). |
| EAM - Update model risk values to asset | `EAMUpdateModelRiskToAssetJob.run(model, likelihood, impact)`. For every `alm_asset` of the model with `model_override_risk=false`, sets `asset_risk_likelihood`, `asset_risk_impact` and `risk_score` = likelihood value x impact value (`0` if likelihood is none). Enterprise-class assets are updated with workflow off; others via `alm_hardware` with business rules disabled. Runs when model risk is changed (trigger `UNVERIFIED`). |
| EAM - Content File Manager | `EAMContentFileManagerUtil.invokeContentManagerAPI()`; triggered from Manage Enterprise Library (offline content import). |
| Migrate AI System Product Model data (`sn_ent`) | One-off: `MigrateAISystemProductModelUtil.migrateAISystems()` moves data from `cmdb_ai_system_product_model` to `cmdb_ai_system_component_product_model`. |
| TCO Upgrade for Enterprise Assets (`sn_itam_common`) | See `rlwap2_job_summaries.md` (ITAM Common section). |

### Inactive jobs

| Job | Why it matters |
|---|---|
| EAM - Load demo data | `EAMDemoData.loadDemoDataFromEAM()`, runs once if the scope's `demo_data` is `demo_data_loaded`, then deactivates itself. Read in full: see Demo data loader below. |
| Embed multimedia tab | One-off config fix: sets `include_in_tab` and `include_in_dialog` true on one `sn_eam_model_asset_configuration` row, then deactivates itself. Inactive means it already ran. |

### What this means for a build

- **Nothing in EAM creates assets on a schedule.** Assets arrive through bulk import, UI, or the demo-data loader. A build script has to create them (or drive the import tables).
- **Jobs that will touch built data:** refresh eligibility (weekly, sets flag on aged assets), loaner allocations (daily, needs in-stock assets and orders at a location), model risk update (needs risk config rows), lifecycle generation, normalization.
- **Jobs that reach outside:** `EAM - Content Upload` and the six `Download Enterprise Content` jobs. Same demo-instance caution as HAM.
- **Prerequisite data a build must create:** work order plan tables and `sn_eam_cd_custom_*` are empty (see `reference/tables/README.md`).

### Open items

- `EAMEnterpriseNormalization` script was empty; the match rules it applies are unread.
- Confirm the cause of the `EAM - Daily Job` failure (hypothesis below) by reading the failing row's model.
- Flow internals (steps, tables written) were not read; only names and scopes.
- Business rules were counted by scope, not read.
- `sn_ai_eam_adv` returned no metadata rows in this survey; whether it is empty or the query missed it is `UNVERIFIED`.

### Run history (`asset_job_log`, 2026-08-07 to 2026-10-22)

| Log name | Runs | Result |
|---|---|---|
| EAM - Daily Job | 77 | **77 failed, 0 completed.** Every run reports `Failure to update table sn_eam_model_lifecycle ... aborted by Business Rule 'Verfiy model on lifecycle'` for `current_lifecycle_phase: true`. |
| EAM - Enterprise Model Normalization | 76 | All completed. Each run: `TOTAL_RECORDS: 347`, `MATCH NOT FOUND: 347`, `RECORDS_WITH_DEACTIVATED_RULES: 0`. No model has ever matched the content library. |
| EAM - Enterprise Lifecycles | 11 | All completed, 0 created, 0 deactivated. |
| EAM - Apply latest content changes | 11 | All completed (`Updates Processed`), latest 2026-10-16. |
| EAM - Content Upload | recurring | Completed with `Upload completed` (pull and normalization both preceded it). |
| EAM - Loaner Asset Order Allocations | recurring | Completed. |
| EAM Populate Licensing Data, EAM User Check | recurring | Completed, no comments. |

Notes on the Daily Job failure:
- The aborting rule is `Verfiy model on lifecycle` (global scope, `cmdb_model_lifecycle`, before). It aborts a lifecycle write when the model's class hierarchy includes `cmdb_software_product_model`, or when the model is not in the hierarchy the lifecycle table expects (for `sn_eam_model_lifecycle` that is `cmdb_model`).
- Hypothesis (not verified): a lifecycle row points at a software or firmware model (`sn_ent_firmware_model` and `sn_ent_discov_firmware_model` sit under `cmdb_sw_component_model`), so the rule blocks the update every day.
- Effect: step 2 of the daily job fails every day, so `current_lifecycle_phase` is never refreshed. Steps 1 and 3 are isolated and still run; the job status is `failed` because the failures are reported together.
- 347 normalization records vs 350 `sn_ent_model` rows (`EAM_Content_Library_and_Models.md`): close but not equal; the extra 3 are unexplained. Zero matches with 36 content product models and 26 library rows suggests the demo models are not in the content library.

### Demo data loader (`EAMDemoData.loadDemoDataFromEAM`)

Read in full (about 1,700 lines). Facts:
- It **creates orders, not assets**. It uses hard-coded sys_ids (stockrooms East and West, locations New York and Santa Clara, about 20 named users, vendor companies such as Samsung and EDI USA, and specific enterprise assets by tag, e.g. TGK10301, M10036, MP10046). A new instance without those sys_ids will not load it cleanly.
- Three guarded sets, each skipped if its marker order already exists:
  - Set 1 (marker: recall order with `recall_notice_number` SM100346): disposal order, loaner asset order, RMA order, recall order, transfer order.
  - Set 2 (marker: resale order, East stockroom, assigned to Arnold the Tech, vendor Samsung): resale order, reclamation request.
  - Set 3 (marker: resale order, East stockroom, same assignee, vendor EDI USA): resale, transfer, disposal, RMA and loaner orders ("Vanc" variants), a move order, component data updates.
- If `com.sn_map_core` is active it also sets `include_in_tab` on four `sn_eam_model_asset_configuration` rows (indoor map tab per workspace).
- It runs through the inactive scheduled job, which self-deactivates after one run, and only when the scope's demo-data flag is `demo_data_loaded`.
- The order counts on rlwap2 (25 asset orders, 32 RMA, 24 disposal) are consistent with this loader having run, plus other sources (`UNVERIFIED`).

### Flows, business rules and Now Assist

Survey by scope, 2026-10-22.

| Scope | Flows / subflows | Business rules | Other |
|---|---|---|---|
| sn_eam | 27 (all published) | 332 | |
| sn_ent | 15 subflows | 44 | |
| sn_eam_now_assist | 2 flows | none seen | 2 AI use cases, 2 skills, 2 teams (see below) |
| sn_eamfam | none | none | Roles only: `facility_asset_manager`, `facility_asset_technician` |
| sn_eamhc | none | none | Roles only: `medical_asset_manager`, `medical_asset_technician` |
| sn_ai_eam_adv | none found | none found | Nothing found in survey (`UNVERIFIED`) |

(379 business rules were returned for `sn_eam*`/`sn_ent*`/`sn_ai_eam*` scopes combined, of which 3 belong to `sn_entitlement` and are not EAM. 363 are active, 16 inactive.)

**`sn_eam` process flows** (names only; internals not read):
- Orders: Standard Enterprise Asset Request, Enterprise Asset Stock Order Flow, Enterprise local order, Enterprise Asset Loaner Request flow, Enterprise move flow.
- RMA: Enterprise Asset RMA Flow, RMA On-site Flow, RMA Off-site Flow, Automate Enterprise RMA Order Line Task.
- Recall: Enterprise Recall Flow, Recall On-site Repair, Recall Off-site Repair, and notation, replace and retire remediation flows.
- Disposal, resale, refresh, reclamation: Enterprise Asset Disposal Flow, Automate EAM Alectri Disposal, Enterprise Asset Resale Flow, Enterprise Asset Refresh Flow, Refresh Line Flow, Reclamation Line Flow.
- Work order: Enterprise Work Order Parts Request Flow, Update list of affected assets activity, Ready for work.
- Import: EAM Bulk Import, EAM Classification Import (subflows).
- Cleanup: Delete EAM RMA/Disp Yokohama.

**`sn_ent` subflows** are demo-data load and unload helpers, not product behaviour: EAM Asset Load / Unload, DC EAM Asset Load / Unload, OTAM Load / Loader / Unload / Unloader, HAM X Features Load / Unload, EAM Unload 1 - Alectri, Disposal unload, CRM_FSM_03_EAM+FSM_BT_load / unload, and a staging subflow for facilities data. These look like the loaders that populated the 13,166 enterprise assets (inference; the flows were not opened). They are the likely source of the asset population on rlwap2 and may not exist on a clabs instance.

**Business rules by trigger** (`sn_eam`, `sn_ent`): 196 before, 155 after, 24 before-display, 4 async. They sit mostly on asset classes (`alm_asset`, `sn_ent_asset`), model tables (`sn_ent_model`), and the order and task tables. Per-rule detail not read.

**Now Assist (`sn_eam_now_assist`)**: two use cases, each with an agent team, skill and flow: *Help repair enterprise assets* (triggers on `sn_itam_common_troubleshoot_task` and `sn_itam_common_repair_task`; flows: asset troubleshoot task, asset repair task) and *Help manage enterprise asset requests* (trigger on `sc_req_item`). ACLs grant the skills to `sn_eam.asset_technician` and `procurement_user`.

### Added to the build notes

- The Daily Job failure and the 0-of-347 normalization result are properties of rlwap2 data, not of EAM itself. Do not copy them into the expectations for a clabs instance.
- A clabs build that wants the product's demo orders must supply the stockrooms, locations, users, companies and assets that `EAMDemoData` hard-codes, or write its own order loader.
