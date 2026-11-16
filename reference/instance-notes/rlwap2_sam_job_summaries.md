# rlwap2 SAM Scheduled Job Summaries

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.5, sn_samp 1.0.0, sn_sam_saas_int 17.0.4, sn_sam_workspace 11.0.15, sn_sam_spend 1.0.0 (full list in rlwap2_plugin_inventory.md) | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

## Scope and sources

- Script jobs below come from the `script` field of `sysauto_script` records, read in full or to the point where the called class and method were clear. The classes they call (`SamSoftwareLicenseReconciliation`, `SamDeduplicationEngine`, and most others) have script includes that were **not** read, or returned no script through the API. What those classes do is inferred from their names and marked `UNVERIFIED`.
- **`rlwap2_scheduled_jobs.md` is incomplete for SAM.** It was filtered by scope and missed about 50 SAM jobs that live in the **global** scope or in other scopes (Now Assist SAM, SAM PA scope). They are included here (section "Global-scope jobs"). A scope filter alone is not enough to find SAM jobs; also query `sysauto` by name `STARTSWITH SAM`.
- Run history comes from `samp_job_log` (11,627 rows). A 14-day sample (2026-10-08 to 2026-10-22, capped at 300 rows, ordering not guaranteed) was used; a job missing from the sample is not necessarily idle.

## Conventions

- Most jobs write a start row to `samp_job_log` (status `in progress`), then set `completed`, `failed` or `skipped`. Some use `SampJobLogUtil` or `SamSpendLogUtil` to find or create the same row. Use this table first when debugging.
- Overlap guards: a `sys_trigger` query for the job's id with state 1 (two or more running = exit), or `SAMUtils.areMultipleJobsRunning(<id>)`.
- Several reports **skip while license reconciliation is running** (`SamReconUtils.isReconRunning()`): Windows SQL infra, Microsoft infra, BYOL savings, Stamp Cloud Installs. License change projection also skips.
- Feature flags found on rlwap2 (`sys_properties`): `glide.samp.spend_prediction.enabled=true`, `glide.samp.spend_detection_opt_in.enabled=true`, `glide.samp.spend_prediction_service.batch_size=250`, `com.snc.samp.enable.ml_normalization=true`, `sn_itam_samp.windowserver.license.threshold=4.59`, `sn_itam_samp.cloud.install.stamping.iterative=false`, `sn_samp.sam_reclamation_flow_error_timeout=30`.

## Run health, last 14 days

- Running and completing every day: content library normalization, ML normalization, spend labelling, Premium Content Upload, CDS health check, client pull schedule updates, licensing data (`SAM/CI - Populate Licensing Data`), IBM install-to-classification and delta sync, Citrix CAL consumption, M365 usage collection, DEX application usage, value builder, reclamation entity and rule suggestions, blacklisted software identification, Oracle reclamation candidates, `SAM - Sync Auto-generated Client Access With Database Users`.
- **Failed in the sample:** `SAM - Import SAP Data` (2026-10-11, 10-18), `SAM - Import Adobe User Subscriptions` (10-09, 10-16), `SAM - IBM Data Import` (10-10, 10-17), `SAM - Create suites for a software model` (10-12). Causes not investigated. These integrations need external connections or credentials the demo instance probably lacks.
- Not seen in the sample (inconclusive): `SAM - Software License Reconciliation`, `SAM - Deduplicate Install Table`, the Spend import/delete jobs (on demand).

## Core licensing pipeline (flow of data)

1. **Installs arrive:** discovery or integrations write `cmdb_sam_sw_install` (28,800 rows) and `cmdb_sam_sw_discovery_model` (2,535). `SAM - Software Asset Connections` (daily) walks each class in `cmdb_sam_sw_name_mapping` and creates installs from those source tables (`SAMPDataSourceIntegrationUtils`).
2. **Normalize:** `SAM - Normalize discovery models using content library rules` (daily) runs `SamDiscoveryModelNormalization` and then updates install counts; `SAM - Normalize discovery models using machine learning` (on demand, runs daily here) covers what rules miss and is gated by `com.snc.samp.enable.ml_normalization`. `SAM - Discovery Model to Software Model matching` (weekly) stamps the software model onto discovery models. `SAM - Find Normalization Suggestions` and `SAM - Find Product Definition Suggestions` (weekly) produce suggestions for manually normalized models.
3. **Clean up inputs:** `SAM - Deduplicate Install Table` (daily), `SAM - Adjust installs for excluded CIs` (weekly; uses property `com.snc.samp.exclude_device_flag` on `cmdb_ci_hardware` to disable or enable SAM per CI), `SAM - Remove installs and Oracle options for retired servers` (on demand; deletes installs on CIs that are stolen, retired, or install status 7/8), `SAM - Delete Discovery Models if there are no related Installations` (monthly; keeps manually normalized models).
4. **Licensing data and usage:** `SAM/CI - Populate Licensing Data` (daily) calls `SAMLicensingUtility.populateSAMCloudInsightsCIUsageData()`. `SAM - Update Software Usage` (daily, `SAMPUdateUsageUtils`) updates usage. `SAM - Update Software Total Usage Metric` (monthly) persists advanced discovery usage final data. `SAM - Set 'assigned_to' Field on Licensable Install Records` (daily).
5. **Reconcile:** `SAM - Software License Reconciliation` (weekly, `SamSoftwareLicenseReconciliation().start(true)`) calculates license position. Inferred outputs from the populated tables: `samp_reconciliation_result`, `samp_license_metric_result`, `samp_product_result`, `samp_publisher_result`, `samp_entitlement_result`, `samp_licenses_owned` / `required` (`UNVERIFIED`; class not readable).
6. **Reports and optimization after reconcile:** Windows SQL infra, Microsoft infra, BYOL savings (needs `sn_clin_core` and `sn_cld_intg_azure`), software lifecycle, Stamp Cloud Installs, license change projection, group allocations, SAP and IBM optimization.

## Job reference

### Installs, discovery and normalization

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

### Licensing, reconciliation and reports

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

### Reclamation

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

### Spend detection (`sn_sam_spend`, plus global)

| Job | Type | What it does |
|---|---|---|
| SAM - Label Spend Transactions | daily | If `glide.samp.spend_prediction.enabled` is true: updates spend transaction records in batches, and either schedules the prediction job (when untagged records remain and detector version is not v5) or marks complete and starts the PA collection. |
| SAM - Label Unnormalized Spend Transactions | weekly | Sets unnormalized transactions back to pending, then the same labelling flow. |
| SAM - Import Spend Transactions | on demand | `SamSpendTransactionImportJob.process()`. |
| SAM - Delete Spend Transactions | on demand | `SamSpendTransactionDeleteJob.process()`. **Destructive.** |
| SAM - Spend-Populate Overlapping Software Summary | on demand (runs daily in the sample) | `SamSpendOverlappingSoftwareUtils.process()` then cleanup; fills `sam_sw_overlap_summary` (156 rows). |
| SAM - Clean Up Spend Detection V5 Predictor ML Solution Records | daily | Deletes `ml_solution` rows for the spend prediction workflow older than 30 days and older than the 5 most recent. |
| [PA SAM] Conditionally update Spend detection graph collection | daily | `SAMSpendPACollectionUtil.execute()`. |

### SaaS and subscriptions (`sn_sam_saas_int`)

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

### Publisher packs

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

### Content, workspace, AI and housekeeping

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

### Content downloads (`cds_client_schedule`, on demand)

`sn_samp` has 20 download jobs (product definition, product map, package, package map, entitlement definition, price list, lifecycles, suite definitions, regex and pattern normalization rules, wide net map, downgrade rights, named user type, processor name mapping, SAP license metrics, product category, product process, cloud host configurations, discovered-to-normalized mapping, lifecycle code). `sn_itam_samp` has 3 (CPE normalization mapping, ECCN map, software versions rank); `sn_sam_saas_int` has 4 (SaaS event mapping, subscription product definition, subscription integrations, publisher integration map); `sn_sam_workspace` has 2 (value builder task content, software maturity item); `sn_samp_ibm_lic` has 1 (IBM PVU map). Each pulls one content type into the matching `samp_*` table. Table targets inferred from names (`UNVERIFIED`); content tables are already heavily populated (see `rlwap2_population_state.md`).

## What a demo build needs to feed these jobs

- **Installs and discovery models** are the root input. Almost every SAM job reads `cmdb_sam_sw_install` and `cmdb_sam_sw_discovery_model`.
- **Entitlements** (`alm_license`, `alm_entitlement`) and **software product models** (`cmdb_software_product_model`) are needed for reconciliation to produce non-zero positions.
- **Usage** (`samp_sw_usage`, 264 rows) is thin; the usage jobs need discovery or usage source data.
- **Spend** needs `sam_spend_transaction` rows (225 exist); the labelling jobs will classify new ones daily.
- **Integration jobs** (SAP, IBM, Adobe, M365, Oracle GLAS) depend on external systems and will fail or skip without them. Failures are already recorded for SAP, Adobe and IBM import.
- Deleting jobs (retired servers, empty discovery models, spend delete) can remove demo data you built; know they exist before loading data on retired CIs or models without installs.
