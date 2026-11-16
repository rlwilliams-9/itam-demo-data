# rlwap2 EAM Scheduled Job Summaries (`sn_eam`, `sn_ent`)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0, sn_ent 2.16.0 | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: read-only `sysauto` / `sysauto_script` / `cds_client_schedule` queries on rlwap2, 2026-10-22, filtered by scope (`sn_eam*`, `sn_ent*`, `sn_ai_eam_adv`) and by name. The `script` field of every `sn_eam` scripted job was read. Script includes read in full: `EAMRefreshEligibityCalculator`, `EAMUpdateModelRiskToAssetJob`, `EAMLoanerOrderAssetAllocations`, `EAMDemoData`, `EAMContentAPI`, `EnterpriseModelLifecycleAPI`, `EAMLicensingUtils`. `EAMEnterpriseNormalization` returned an empty script (likely protected), so its logic is inferred from run logs. Run history from `asset_job_log` (2026-08-07 to 2026-10-22). Flows, business rules and Now Assist content were surveyed by scope. Collection method quirks: see `rlwap2_population_state.md`.

## Scope findings

- 25 jobs in `sn_eam` (19 `sysauto_script`, 6 `cds_client_schedule`), 1 in `sn_ent`, plus 1 EAM-related job in `sn_itam_common` (`TCO Upgrade for Enterprise Assets`, already in `rlwap2_itam_common_job_summaries.md`).
- No scheduled jobs exist in `sn_eamfam`, `sn_eamhc`, `sn_ai_eam_adv` or `sn_eam_now_assist`. What those scopes contain is in the Flows, business rules and Now Assist section below.
- 2 of the 19 scripted jobs are inactive: `EAM - Load demo data` and `Embed multimedia tab`. All others are active.
- A name search for "EAM" also matched unrelated platform jobs (Teams, Activity Stream, Licensing Engine in `sn_entitlement`); those are not EAM.
- Jobs guard against overlap with `EAMUtils.isJobRunning(<sys_id>)` and log through `AssetJobLogUtil` into `asset_job_log`, same as HAM. Run history is in `asset_job_log` (fields `name`, `status`, `started_at`, `ended_at`, `comments`). Log names differ from job names in places (the normalization job logs as `EAM - Enterprise Model Normalization`). See Run history below.

## Daily and weekly jobs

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

## Content download jobs (`cds_client_schedule`, weekly, Friday ~09:45-10:35)

| Job | Target table (inferred from name) |
|---|---|
| Download Enterprise Content: Manufacturer | `sn_eam_cd_manufacturer` |
| Download Enterprise Content: Model Type | `sn_eam_cd_model_type` |
| Download Enterprise Content: Product Model | `sn_eam_cd_product_model` |
| Download Enterprise Content: Model Library | `sn_eam_cd_model_library` |
| Download Enterprise Content: Map | `sn_eam_cd_normalization_map` |
| Download Enterprise Content: Lifecycle | `sn_eam_cd_lifecycle_definition` |

Run times are re-set by `EAM - Daily Job`, so edits to them do not stick.

## On-demand jobs

| Job | What it does |
|---|---|
| EAM Bulk Import - Upload File / Transform Model / Transform Asset | `EAMUploadFileJob`, `EAMTransformModelJob`, `EAMTransformAssetJob` `.process()`: the three stages of a bulk import record (`sn_eam_bulk_import`). Upload parses the file into import sets, transforms create models then assets. This is the product's file route for loading enterprise assets. |
| EAM Classification Import - Upload File / Transform | Same pattern for classifications (`sn_eam_classification_import`, `sn_ent_model_classification`). |
| EAM - Update model risk values to asset | `EAMUpdateModelRiskToAssetJob.run(model, likelihood, impact)`. For every `alm_asset` of the model with `model_override_risk=false`, sets `asset_risk_likelihood`, `asset_risk_impact` and `risk_score` = likelihood value x impact value (`0` if likelihood is none). Enterprise-class assets are updated with workflow off; others via `alm_hardware` with business rules disabled. Runs when model risk is changed (trigger `UNVERIFIED`). |
| EAM - Content File Manager | `EAMContentFileManagerUtil.invokeContentManagerAPI()`; triggered from Manage Enterprise Library (offline content import). |
| Migrate AI System Product Model data (`sn_ent`) | One-off: `MigrateAISystemProductModelUtil.migrateAISystems()` moves data from `cmdb_ai_system_product_model` to `cmdb_ai_system_component_product_model`. |
| TCO Upgrade for Enterprise Assets (`sn_itam_common`) | See `rlwap2_itam_common_job_summaries.md`. |

## Inactive jobs

| Job | Why it matters |
|---|---|
| EAM - Load demo data | `EAMDemoData.loadDemoDataFromEAM()`, runs once if the scope's `demo_data` is `demo_data_loaded`, then deactivates itself. Read in full: see Demo data loader below. |
| Embed multimedia tab | One-off config fix: sets `include_in_tab` and `include_in_dialog` true on one `sn_eam_model_asset_configuration` row, then deactivates itself. Inactive means it already ran. |

## What this means for a build

- **Nothing in EAM creates assets on a schedule.** Assets arrive through bulk import, UI, or the demo-data loader. A build script has to create them (or drive the import tables).
- **Jobs that will touch built data:** refresh eligibility (weekly, sets flag on aged assets), loaner allocations (daily, needs in-stock assets and orders at a location), model risk update (needs risk config rows), lifecycle generation, normalization.
- **Jobs that reach outside:** `EAM - Content Upload` and the six `Download Enterprise Content` jobs. Same demo-instance caution as HAM.
- **Prerequisite data a build must create:** work order plan tables and `sn_eam_cd_custom_*` are empty (see `reference/tables/README.md`).

## Open items

- `EAMEnterpriseNormalization` script was empty; the match rules it applies are unread.
- Confirm the cause of the `EAM - Daily Job` failure (hypothesis below) by reading the failing row's model.
- Flow internals (steps, tables written) were not read; only names and scopes.
- Business rules were counted by scope, not read.
- `sn_ai_eam_adv` returned no metadata rows in this survey; whether it is empty or the query missed it is `UNVERIFIED`.

## Run history (`asset_job_log`, 2026-08-07 to 2026-10-22)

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

## Demo data loader (`EAMDemoData.loadDemoDataFromEAM`)

Read in full (about 1,700 lines). Facts:
- It **creates orders, not assets**. It uses hard-coded sys_ids (stockrooms East and West, locations New York and Santa Clara, about 20 named users, vendor companies such as Samsung and EDI USA, and specific enterprise assets by tag, e.g. TGK10301, M10036, MP10046). A new instance without those sys_ids will not load it cleanly.
- Three guarded sets, each skipped if its marker order already exists:
  - Set 1 (marker: recall order with `recall_notice_number` SM100346): disposal order, loaner asset order, RMA order, recall order, transfer order.
  - Set 2 (marker: resale order, East stockroom, assigned to Arnold the Tech, vendor Samsung): resale order, reclamation request.
  - Set 3 (marker: resale order, East stockroom, same assignee, vendor EDI USA): resale, transfer, disposal, RMA and loaner orders ("Vanc" variants), a move order, component data updates.
- If `com.sn_map_core` is active it also sets `include_in_tab` on four `sn_eam_model_asset_configuration` rows (indoor map tab per workspace).
- It runs through the inactive scheduled job, which self-deactivates after one run, and only when the scope's demo-data flag is `demo_data_loaded`.
- The order counts on rlwap2 (25 asset orders, 32 RMA, 24 disposal) are consistent with this loader having run, plus other sources (`UNVERIFIED`).

## Flows, business rules and Now Assist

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

## Added to the build notes

- The Daily Job failure and the 0-of-347 normalization result are properties of rlwap2 data, not of EAM itself. Do not copy them into the expectations for a clabs instance.
- A clabs build that wants the product's demo orders must supply the stockrooms, locations, users, companies and assets that `EAMDemoData` hard-codes, or write its own order loader.
