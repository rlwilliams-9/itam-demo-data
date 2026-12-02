# rlwap4 SAM Baseline (before the SAM build) and how installs enter the platform

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 | Verified: 2026-10-28 (rlwap4; first written 2026-10-27, corrected below)

> **Historic snapshot (2026-10-27, patch 5a).** The state before the demo builds; the instance will not match it again. Current demo counts and named entities are in `../../manifests/`. Re-read the instance for current platform facts.

Read-only `GlideAggregate`, `sys_dictionary`, `sys_script`, `sysauto`, `sys_properties`, `sys_security_acl` reads on 2026-10-27, before script 30 wrote anything. Read-back method: `reference/instance-notes/rlwap4_browser_validation.md` (log with `gs.info`, read `syslog`).

## Corrections to the earlier SAM summary

The earlier summary said rlwap4 had "no operational SAM data". Not quite:

| Item | Found on rlwap4 | Origin |
|---|---|---|
| `alm_license` (class Software Entitlement) | 77 rows `SW000001`-`SW000077`, all created by `admin` 2025-05-17, `install_status` 1. Sample products (Microsoft Office Professional 2010, MSDN 2010, IBM WebSphere 8, Norton 360, Service-now.com ServiceNow, ...), 25 software models | Base-system sample data, not ours |
| `alm_entitlement` | 8,536 rows (`alm_entitlement_asset` 6,746, `alm_entitlement_user` 1,790), created 2012-02-26. Allocations of those licenses to old hardware CIs/users | Base-system sample data |
| `cmdb_software_product_model` | 137 (Microsoft 37, SAP 46, Adobe 21, IBM 14, Oracle 5, others). None has `product` (content library link) or an entitlement definition set | Base sample (136 `admin`, 1 `maint`) |
| `samp_reconciliation_result` | 5 (`RR0001001`-`RR0001005`, created by `system` 2026-09-28 .. 2026-10-26, weekly, Monday 09:00 UTC) plus 5 `samp_recon_progress_summary`. Empty: no installs existed | The weekly job "SAM - Software License Reconciliation" is running |
| `samp_job_log` | 698 rows (688 completed, 2 failed, 2 in progress, 6 skipped) | Scheduled jobs are live |
| `cmdb_sam_sw_install`, `cmdb_sam_sw_discovery_model`, `cmdb_sam_sw_usage`, `samp_sw_subscription`, `samp_sw_reclamation_candidate`, `samp_sw_reclamation_rule`, `samp_sw_eol_request`, `samp_license_metric_result`, `samp_product_result`, `samp_software_model_result`, `samp_license_position_report`, `samp_success_activity` | 0 | Empty before script 30 |
| `samp_asset_reclaim_line` | 4 | From the HAM reclamation work, not software |
| Content library | `samp_sw_product` 580,526; `samp_sw_publisher` 168,601; `samp_sw_product_definition` 4.9M; `samp_sw_entitlement_definition` 133,945; `samp_sw_package` 6.7M; `samp_product_map` 16.6M; `samp_package_map` 30.4M; `samp_wide_net_map` 125,774; `samp_sw_license_metric` 172; `samp_sw_product_lifecycle` 2.09M; `samp_pattern_normalization_rule` 1,503; `samp_regex_normalization_rule` 69 | Downloaded by the "Download Software Content: ..." jobs |
| Misc content | `samp_named_user_type` 185, `samp_price_list` 8, `samp_sw_subscription_integration` 51, `samp_saas_event_mapping` 535, `samp_sw_metric_group` 13, `samp_license_metric_config` 14, `samp_sap_license_metric` 1,423 | Content library |

## Plugins, roles, properties

- `sn_csd` (Client Software Distribution) is **active**, as are `com.snc.client_software_distribution`, `com.snc.sam`, `com.snc.samp`, `com.snc.software_asset_management`, `sn_sam_saas_int` 17.6.0. This settles open item 11 in `SAM_flows.md` for the plugin; whether a CSD provider exists for a discovery source is still UNVERIFIED.
- SAM roles: `sam`, `sam_admin`, `sam_user`, `sam_integrator`, `sam_developer`. Users holding them: `sam` (Software Manager) has `sam`; `sam.pa.jobs.scheduler` has `sam_admin` and `sam_user`. **No person holds a SAM role**, and `admin` holds none (it holds `admin`, `asset`-family is not among its direct roles).
- Containment (read 2026-10-27): `sam_admin` contains `sam_user`, `sam_integrator`, `procurement_user`, `asset`, `scan_user`, `contract_manager`, `model_manager`, `sn_cmdb_advisor.scope_editor`, `sn_help_setup_admin`. `sam_user` contains `now_assist_panel_user`, `workspace_user`, `cmdb_read`, `scan_user`, `pa_viewer`, `report_user`, ... `sam` contains `contract_manager`, `model_manager`, `cmdb_read`, `sn_itam_recomm.recommendations_read`.
- Properties (all `com.snc.samp.*` unless noted): `automaticsmcreation` false, `automaticsmrcreation` false (software models and licenses are not auto-created), `unlicensed_smr_creation` false, `auto_accept_normalization_suggestion` true, `wide_net_normalization.enabled` true, `use_lifecycle_approximation` true, `recon.group` none, `recon.subgroup` none, `recon.max_workers` 4, `recon.enablecustommetrics` true, `exclude_device_flag` empty. `sn_samp.sam_reclamation_flow_error_timeout` 30. `sn_itam_samp.windowserver.license.threshold` 4.59.
- Install ACLs: `cmdb_sam_sw_install` **create** and `cmdb_sam_sw_install.*` **write** are `nobody`; only `edition` (sam_admin) and `omit_from_suites` (sam) have field write ACLs. See "How installs enter" below.

## Scheduled jobs (`sysauto`, 134 matched by name; all SAM jobs below are active unless noted)

Content download (`cds_client_schedule`, ~35 "Download Software Content: ..." jobs), plus the jobs that matter for the build:

| Job | Run | Does (read from the job script) |
|---|---|---|
| SAM - Normalize discovery models using content library rules | daily | `SamDiscoveryModelNormalization.process()` then `updateInstallCount()` |
| SAM - Discovery Model to Software Model matching | weekly | `StampSwModelOnDiscoveryModelJob`: clears automatched models, then for each publisher stamps an existing software model on discovery models by product; creates models only if `automaticsmcreation`/`automaticsmrcreation` are true (they are false) |
| SAM - Software License Reconciliation | weekly (Mon 09:00 UTC) | `sn_itam_samp.SamSoftwareLicenseReconciliation().start(true)` (class protected, body unreadable) |
| SAM - Set 'assigned_to' Field on Licensable Install Records | daily | `SamSetAssignedToField.run()`: copies `installed_on.assigned_to` to installs that have `norm_product` and `norm_publisher` |
| SAM - Identifying New Reclamation Candidates | monthly | `sn_samp.SamIdentifyingNewReclamationCandidates().process()` (protected); driven by `samp_sw_reclamation_rule` |
| SAM - Updating Existing Reclamation Candidates | weekly | `UpdateReclamationCandidates`: updates potential savings and software model; closes candidates whose installs are gone (state 14 -> 15, other states -> 16 and cancels the flow); re-attaches matching installs |
| SAM - Update Software Usage | daily | `SAMPUdateUsageUtils.process()` (usage table from `cmdb_sam_sw_usage`) |
| SAM/CI - Populate Licensing Data | daily | `SAMLicensingUtility.populateSAMCloudInsightsCIUsageData()` |
| SAM - Deduplicate Install Table | daily | `SamDeduplicationEngine.process()` |
| SAM - Software Asset Connections | daily | creates installs from CIs of the classes in `cmdb_sam_sw_name_mapping` (Oracle DB, MySQL, MSSQL, WebLogic, GlassFish, Exchange) |
| SAM - Generate Software Lifecycle Report | weekly | fills `sam_sw_product_lifecycle_report`, needed by the EOL flow |
| SAM - Collect Reclamation Entity Data, Generate Reclamation Rule Suggestions, Identify Blacklisted Software | daily | reclamation inputs |
| Failing or credential-bound: SAM - IBM Data Import, Import SAP Data, Import Adobe User Subscriptions, Import M365 User Subscriptions | weekly | avoid for the demo |

Run one job on demand from a background script with `gs.executeNow(<sysauto GlideRecord>)` (pattern from `rlwap4_browser_validation.md`); this is what the UI "Execute Now" button does.

## How installs enter the platform (verified 2026-10-27)

1. **A REST insert as `admin` is accepted but writes nothing.** The five first inserts landed as blank rows (every field dropped by the ACLs above, `active` false, primary key `..`, all bucketed in one blank discovery model with status `missed`). They were not deleted; script 30 filled them in.
2. Discovery, imports and integrations run as system, so a background script (system context) writing the same raw values is the stand-in for the feed. This is the input boundary: **raw discovered values only**.
3. Business rules that then fire on `cmdb_sam_sw_install` (workflow left on): `Build Primary Key` (before, order 10: primary key = serial number if set, else `publisher.display_name.version[.edition]`), `Create a Software Normalization` (before, order 200: `SAMModelUtil.getOrCreateDiscoveryModel`, then `normalizeUsingWideNet`, then stamps `norm_product`, `norm_publisher`, `normalized_display_name` on the install when the product is licensable), `Set normalized fields` (170), `Update discovery model discovery source` (Citrix only). Do **not** set `serial_number`: it replaces the primary key and lumps every install into one discovery model.
4. `active` is read-only with default false; a feed writes it true. It is input, not a computed value.
5. Result of the probe and the full run (86 installs): every install got its own discovery model at insert time, with no job needed. Wide-net normalization produced status `normalized` or `partially normalized`, `norm_type` `licensable`, and the right product: Office `89209c06...`, Visio `8030dc06...`, Project `b920dc06...`, Acrobat `92105c06...`, Photoshop `2920dc06...` (Photoshop gets `norm_version` `CC 2025`). `norm_edition` stayed empty for the Office, Visio, Project and Acrobat strings.

## What the build runs showed (2026-10-27, after scripts 31-36)

- **Software models:** `automaticsmcreation` false means the weekly matching job creates none. The platform class `sn_itam_samp.AutomaticSMRCreation.stampNewSoftwareModelsOnDiscoveryModels(publisher, product)` creates the model (name from product, `product` set, `created_source` `system_property`, no version or edition) and stamps `model` on the discovery model. Called from script 31.
- **Licenses:** REST insert on `alm_license` is accepted and every field persists (unlike installs). Platform derives `SW00xxxx` display name and `allocations_available`.
- **Reconciliation:** `gs.executeNow` of "SAM - Software License Reconciliation" produced `RR0001006` (completed, 172 entries) in under a minute and wrote `samp_license_metric_result`, `samp_product_result`, `samp_software_model_result`; installs got `is_reconciled`, `unlicensed_install`. Per Device metric consumes one right per distinct host.
- **Usage (corrected 2026-10-28):** reclamation reads `samp_sw_usage`, fed through `global.SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI`; script 38 uses it (86 rows). `cmdb_sam_sw_usage` (ACL-restricted like installs) is a different metering feed that reclamation does not read; its rows (script 35) stay `is_normalized` false. The 2026-10-27 conclusion that usage "did not reach samp_sw_usage for an unknown reason" was wrong: `SAMPUdateUsageUtils` is the VMware license-key usage util, not an aggregator.
- **`gs.executeNow` quirk:** jobs that guard on running `sys_trigger` rows (Update Software Usage, Populate Licensing Data) return early because the on-demand trigger counts as running; call the job's class directly.
- **Reclamation job:** with the rule and `samp_sw_usage` in place it created 13 candidates (state 11) on 2026-10-28; script 36 candidates (form route) are 8 more. No duplicates (21 stale installs, 21 candidates).
- **Stuck job log (fixed 2026-10-28, script 37):** "SAM - Generate Software Lifecycle Report" had an `in progress` `samp_job_log` row since 2026-10-21 that `SampEOLUtil.isLifecycleJobRunning` reads; set to `failed`, job re-run, 5 lifecycle reports created.
- **SAM roles:** Beth Anglin granted `sam_admin` and `sam` on 2026-10-28 (script 37); the 2026-10-27 walks used `admin`.
- **Now Assist:** Otto panel deployment active; three SAM use cases exist; the only SAM trigger ("Help manage software requests trigger", `sc_req_item`) is inactive.

## Still to do

End of Life beyond the security tree, Windows Server/SQL/Oracle server products (server CIs have no CPU or core data), subscriptions and SaaS, playbooks, Now Assist for SAM. Tracked in `manifests/software-asset-management.md`.
