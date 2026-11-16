# rlwap2 ITAM Common Scheduled Job Summaries (`sn_itam_common`)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_itam_common 15.0.0 | Verified: 2026-10-21

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Scope: the 38 jobs in `sn_itam_common`. Source: the `script` field of each `sysauto_script` record, plus the script includes `AssetCIHelper` and `StockroomUtils`, which were read in full. Other classes the jobs call were **not** read; what they do is inferred from their names and marked `UNVERIFIED`. Job list and schedule types are in `rlwap2_scheduled_jobs.md`.

## Conventions

- Jobs guard against overlapping runs with `isJobRunning(<job sys_id>)` or `isConsecutiveJobRunning`, and log through `AssetJobLogUtil` into `asset_job_log`.
- Settings read by `AssetUtils.getAssetProperty(...)` live in the ITAM asset property table, **not** `sys_properties`. A `sys_properties` search for `mac_address_sync` found nothing.
- `sys_properties` values found for this scope (2026-10-21): `sn_itam_common.enable_asset_attestation_playbook=true`, `sn_itam_common.sn_contract_enable_renewal_flow=true`, `sn_itam_common.onprem_content_import_export=false`, `sn_itam_common.close_attestation_async=false`, `sn_itam_common.receive_assets_batch_size=1000`, `sn_itam_common.asset_tco_benchmark_threshold_percentage=75`.

## CMDB and asset linkage

| Job | Type | What it does | Reads / writes |
|---|---|---|---|
| CI to asset sync | daily | `AssetCIHelper.runCIToAssetSyncJob()`. The only sync it performs today is **MAC address**: when the asset property `com.sn_itam_common.mac_address_sync` is `true`, it finds `cmdb_ci_network_adapter` rows that have a MAC, whose CI has an asset, and whose asset has an empty `mac_addr`, then writes the MAC onto the asset. If the property is not `true` it only logs a message and does nothing. | Reads `cmdb_ci_network_adapter` and `cmdb_ci.asset`; writes `alm_asset.mac_addr` (with business rules disabled via `ModelUtils.updateDisableBR`). Property's current value: `UNVERIFIED`. |
| RFID Asset Mapping Job | daily | `RFIDAssetMappingJob.process()`, then records the last map time (`RFIDCommonUtil.updateMapJobTime`). Matches RFID tags to assets. Matching logic: `UNVERIFIED`. | `sn_itam_common_rfid_asset` (1,143 rows). |

Related behaviour in `AssetCIHelper` (not a job, but part of CI-to-asset mapping): when an asset creates or updates its CI, the CI name is calculated as `<serial number> - <model name>`, falling back to `<MAC> - <model name>`, then the model name alone. The name is only updated if the CI's `discovery_source` equals the asset-created source (`AssetCMDBUtil.DISCOVERY_SOURCE`) and the current CI name still matches the name derived from the previous asset values. A new MAC on an asset creates a `cmdb_ci_network_adapter` row on the CI. For OT entities, `ot_entity` on the asset follows `cmdb_ot_entity` on the CI.

## Stockroom and inventory

| Job | Type | What it does | Reads / writes |
|---|---|---|---|
| Populate model and stockroom data | daily | `StockroomUtils.runPopulateTableJob()`: **resets** all counts in the model-and-stockroom table to zero, then recalculates them: available assets (install status 6, substatus available / reserved / pending install / pending transfer, with a stockroom and model); incoming and outgoing transfer order lines by stage; purchase order lines with status `ordered` (stock orders); parts requests, asset requests and refresh orders from catalog request items (`sc_req_item`, `sc_item_option_mtom`) mapped to the stockroom that services the location; then supply = available + stock orders + incoming and demand = outgoing + part requests + asset requests + refresh orders. | Writes `sn_asset_model_and_stockroom` (every row, daily). Reads `alm_asset`, transfer order and line tables, purchase order line table, `sc_req_item`. Also creates `metric_instance` rows for stockroom change history (via `createMetricInstance`/`updateMetricInstance`, called from elsewhere). |
| ITAM: Process integration profiles and stale shipments | daily | `ITAMIntegrationUtil.createShipmentJobs()` then `identifyStaleShipments()`. Creates shipment import jobs for configured integration profiles and flags stale shipments. Internals: `UNVERIFIED`. | `sn_itam_carrier_int_profile` (1 row), `sn_itam_common_shipment` (26 rows). |
| ITAM Common - Shipment Import | on demand | `ASNImportJob.process()`: imports advance shipping notices (ASN). | `sn_itam_common_asn_upload`, `sn_itam_common_asn_import_row`, shipments. |
| ITAM Common - Import Vendor Data | on demand | `ImportVendorDataJob.process()`. Imports vendor data; internals `UNVERIFIED`. | `UNVERIFIED`. |
| Asset Service Import - Upload / Transform | on demand | `AssetServiceImportJob.process()` and `AssetServiceTransformJob.process()`: upload then transform rows from the asset import service. | `sn_itam_cmn_import_asset_row` (15 rows); target tables `UNVERIFIED`. |

## Total cost of ownership (TCO)

| Job | Type | What it does |
|---|---|---|
| TCO Upgrade for hardware Assets | on demand | Backfills expense lines for HAM tasks: sets the asset on all expense lines, sets the expense category, and recalculates TCO for assets (`AssetCommonTCOUtils`, source argument `HAM`). One-time upgrade style job. |
| TCO Upgrade for Enterprise Assets | on demand | The same for Enterprise (`EAM`) tasks. |
| Asset Common Expesense lines for Historical tasks | on demand | `AssetTCOHistoricalCal.generateExpenseLinesForHistoricalTasks` creates expense lines for tasks completed before the TCO feature. |
| ITAM Common - Update Offline TCO Reports | daily | Starts the Flow Designer subflow named by `AssetCommonTCOReportUtils.UPDATE_OFFLINE_REPORTS_FLOW_NAME` to refresh offline TCO reports. |
| ITAM Common - Update Average Assets TCO for Models | monthly | `AssetCommonTCOReportUtils.calculateAverageAssetsTCO()`. Average TCO per model, used for the TCO benchmark (threshold property 75%). |

Tables: `sn_itam_common_m2m_asset_expense` (7,904 rows), `sn_itam_common_tco_report` (14), `sn_itam_common_tco_report_source` (22). Internals of the TCO classes were not read (`UNVERIFIED`).

## Asset performance and KPIs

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

## Attestation and warranty

| Job | Type | What it does | Tables |
|---|---|---|---|
| ITAM Common - Asset attestation daily job | daily | `AssetAttestationUtils.runDailyJob()`: drives scheduled asset attestation (checks that assets are accounted for). Errors are caught and logged. Specific actions: `UNVERIFIED`. | `sn_itam_common_asset_attestation` (6), `attestation_schedule` (3), `attestation_asset_m2m` (14) |
| Download Asset Warranty Information - Lenovo | weekly | `AssetWarrantyUtils.triggerLenovoAssetWarrantyFlow()`: starts a flow that fetches warranty data for Lenovo assets from Lenovo. **Calls an external service**; needs credentials and connectivity. | `sn_itam_common_asset_warranty` (6) |

## Firmware content and lifecycle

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

## Content download jobs (`cds_client_schedule`)

Each pulls one content type from the content service. Weekly unless noted. Target tables inferred from names (`UNVERIFIED`).

- Firmware: Version, Product, Lifecycle, Normalization Map, CPE Mapping, Product Classification, Publisher.
- Asset Management Common: Lifecycle code (`sn_itam_common_lifecycle_code`, 13 rows).
- ITAM content: ECCN (periodically; `sn_itam_eccn`, 130 rows).

## What a demo build needs to feed these jobs

- **CI to asset sync, RFID mapping, stockroom counts:** need assets with CIs, network adapters with MACs, stockrooms, and model-stockroom pairs. Stockroom counts are fully recomputed each run, so loading assets is enough; do not write the count table by hand.
- **TCO jobs:** need expense lines and tasks, which come from HAM and EAM order processes.
- **Attestation, shipments, warranty:** operational records plus configuration (schedules, carrier profiles, Lenovo credentials).
