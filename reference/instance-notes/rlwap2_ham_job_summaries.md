# rlwap2 HAM Scheduled Job Summaries (`sn_hamp`)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.0.0, sn_hwnorm 1.0.0 | Verified: 2026-10-21

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Scope: the 22 jobs in `sn_hamp`. Source: the `script` field of each `sysauto_script` record and the script includes it calls (`sys_script_include`, scope `sn_hamp`). Job list and schedule types are in `rlwap2_scheduled_jobs.md`.

**Confidence:** a statement here comes from code that was read, unless marked `UNVERIFIED`. `HAMLicensingUtility` and `HAMConstants` are protected (no script returned through the API), so everything that depends on them is marked `UNVERIFIED`. Table names inside a method are listed only where they appear in the source.

## Conventions seen in every HAM job

- Each job first calls `HAMUtils.isJobRunning(<job sys_id>)` and exits if a run is already in progress, so overlapping triggers are harmless.
- Most jobs log through `AssetJobLogUtil` into `asset_job_log` (start, steps, completed or failed). Check that table for run history.
- Several jobs skip work on a "ZTM-only" instance (`HAMUtils.isZTMOnlyInstance()` / `HAMAppUtils.isOnlyAppLicensed(ZTM_APP)`), i.e. when only the Zero Touch app is licensed.

## Script jobs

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

## Performance Analytics job

| Job | Type | What it does |
|---|---|---|
| [PA HAM] Daily collection job | daily (`sysauto_pa`) | Runs the Performance Analytics collection for the HAM indicators so HAM dashboards have score data. Which indicators it covers: `UNVERIFIED`. |

## Content download jobs (`cds_client_schedule`, on demand)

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

## How the HAM pipeline fits together

1. **Content in:** the download jobs pull library content, "Apply latest content changes" applies it (weekly), and "Content File Manager" is the offline alternative.
2. **Matching:** "Hardware Normalization" (daily) matches local models to the library; "Sync TRM information" and "Content Upload" follow up on the results.
3. **Derived data:** "Hardware Lifecycles" (weekly) and "Daily Job" (lifecycle phase, category counts) build lifecycle and count data from the matched models.
4. **Operations:** loaner allocation and licensing data jobs run on the operational tables; the PA job collects the dashboard scores; the monthly purge trims old audits.

For a demo build, the jobs that need records to exist first are normalization (needs local models), lifecycles (needs matched models plus lifecycle content) and licensing data (needs assets and licensing configuration).
