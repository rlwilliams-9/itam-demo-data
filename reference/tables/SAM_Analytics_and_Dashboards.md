Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18, sn_itam_common 15.1.4, sn_itam_health_chk 3.0.5, sn_pa_samp 1.0.0 | Verified: 2026-10-28 (rlwap4, read-only plus on-demand job classes). Tile-to-source mapping is from the public docs; the instance dashboard definitions were not located (see UNVERIFIED), so "state on rlwap4" is computed from the source tables, not read off a screen.

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Dashboards, Analytics and Success Portal: what each tile reads

Public docs read: `analytics-workspace`, `optimization-dashboard-workspace`, `lifecycle-management-dashboard`, `discovered-inventory-dashboard`, `itam-exec-dashboard`, `c_SAMDashboard`, `c_SAMDashSAA`, `health-check-dboard`, `sam-value-builder`, `create-valuebuilder-task`, `cmdb-sa-sam-optimize-dashboard`. Other concurrent builds on the target instance were adding installs, licenses and reconciliations during this pass (installs 86 to 97, reconciliation up to RR0001015), so numbers below are a snapshot.

## Where the data is aggregated

- **Source tables read live by workspace tiles** (reports on the table itself): `samp_sw_reclamation_candidate`, `cmdb_sam_sw_install`, `cmdb_sam_sw_discovery_model`, `sam_sw_product_lifecycle_report`, `samp_sw_eol_request`, `samp_product_result`, `samp_license_metric_result`, `cmdb_ci_server`, `cmdb_ci_computer`, cluster tables.
- **KPI aggregate table `asset_kpi_aggregate`** (scope `sn_itam_common`; fields `product`, `metric`, `category`, `integer`, `currency`, `cycle_start_date`): feeds the Asset Management Executive dashboard. Written by job "Asset Management - Populate KPI aggregate table" (daily 07:00 UTC; `sn_itam_common.AssetKPIAggregateUtil().process()`, then a PA collection job). One row per metric per month cycle (`cycle_start_date` = first of month), updated in place during the month.
- **Performance Analytics** (`sn_pa_samp`: 109 indicators, 98 widgets, 40 reports) for the classic "Software Asset Analytics" dashboard (no longer offered to new Australia users) and trend charts; needs PA collection jobs (`com.snc.pa` active). Whether PA scores exist on the target instance was not checked (UNVERIFIED).

`asset_kpi_aggregate` rows on the target instance after running the class on 2026-10-28:

| product | metric | value | reads |
|---|---|---|---|
| software | total_spend | 25,642 at 07:00, 53,198 after the class re-ran (other builds added licenses) | sum of entitlement cost across license metric results (matched 12x439 + 6x589 + 5x619 + 30x239 + 25x263 = 25,642 before the extra licenses) |
| software | potential_savings | 2,095 at 07:00 then 6,004 | sum of `potential_savings` of non-closed candidates. 2,095 = 7 then-active candidates; 6,004 = the 20 active now. Proves the tile is the candidates' savings |
| software | true_up_cost | 4,146 (not re-stamped by the class run) | true-up from the reconciliation (Office 1,756 + Acrobat 2,390) |
| hardware / none | total_spend, asset_fulfillment_time, pool_v_purchase, expiring_contracts | present | HAM and contracts |
| software | actual_savings | **no row** | sum of savings of Closed Complete (15) candidates; none exist, so no row |

## Executive dashboard (Asset Executive Workspace; role `sn_itam_common.asset_exec`)

| Widget | Source | State on the target instance |
|---|---|---|
| Total spend (software) | `samp_license_metric_result` through KPI | populated |
| Actual savings | `samp_sw_reclamation_candidate` state Closed Complete | empty (no state 15) |
| Potential savings | candidates, via KPI | populated (6,004) |
| Assessment fulfillment time | `asset_fulfillment_time` (software catalog requests) | no software rows (table not countable; KPI row exists for hardware only) |
| Completed software success goals / Software success savings | `samp_success_goal` | empty (0 goals, 0 activities) |
| Software true-up cost | `samp_product_result` | populated (4,146) |
| Expiring contracts in 90 days | contracts (software plus hardware combined) | populated (4) |
| Assets pulled from pool vs net new purchase | `alm_licenses_assigned` and `proc_po_item` | pool side 0 (no allocations through assignment rows) |
| EOL models in next 90 days | `sam_sw_product_lifecycle_report` | 0 (the three EOL products are already past EOL, not "next 90 days") |

## Software Asset Workspace > Software asset analytics

### Job chain behind the analytics tabs (read on rlwap4, 2026-10-29)

The five tabs host Platform Analytics dashboards. Many tiles are weekly or daily **snapshots** ("Data from W43"), so records created today appear only after the next collection. Two families of job feed them:

| Job (type, scope) | Schedule | What it does | Feeds |
|---|---|---|---|
| **SAM - Software Estate Weekly PA Job** (`sysauto_script`, `sn_sam_workspace`, `d73078f743708210fa2bcb9098b8f280`) | weekly, Saturday 17:30 UTC (last 2026-10-24, next 2026-10-31) | Skips if two instances already run; writes a `samp_job_log` row; runs `sn_sam_workspace.SAMSoftwareEstatePAUtil().execute()` | Starts the PA job below |
| **SAM - Software Estate Weekly Job** (`sysauto_pa`, `91789cca43c84210fa2bcb9098b8f203`, run type on demand, collects scores) | triggered by the script above; also logs as `samp_job_log` "SAM - Software Estate Weekly Job" | Collects 3 indicators: "Software installation count", "Software estate discovery model", "SAM Estate Management Get CI Counts". Its condition calls `SamSoftwareEstateAjaxUtil().getBaseCMDBClassBreakdownElements('cmdb','sys_class_name', ...)` | **Discovered inventory tab** (install count with week-over-week change, installs by source, top publishers/products, server/cluster/device/container counts) |
| **SAM - Daily Job** (`sysauto_pa`, `sn_pa_samp`, `ffc55a94dbfb22003fc57bfdae9619d9`) | daily 11:00 UTC | PA collection, about 30 indicators | Trend and summary tiles on the savings, lifecycle and normalization tabs |
| **SAM - Data Collection** (`sysauto_pa`, `sn_pa_samp`, `24e64a6d534103008235258beec58708`) | on demand | PA collection, about 70 indicators (includes "SAM: Total scan check count", "SAM: Failed Scan checks count") | Same dashboards, plus health check |
| SAM - Normalize discovery models using content library rules | daily 07:00 UTC | Normalizes installs to software models (`samp_job_log`, last run 2026-10-29 completed) | Normalization tab (normalized / partially normalized counts) |
| SAM - Find Normalization Suggestions | weekly, Monday 04:00 UTC | Suggestions for unnormalized models | Normalization tab |
| CMDB success advisor data collection for SAM; "SAM - Success..." indicators | on demand | Success goals and value builder indicators (`SAM Success Goals: ...`, `SAM Value builder tasks completed`) | Success portal |
| SAM Saas Integration Data Collection (monthly), SAM - Microsoft 365 Daily Job (daily 12:15), SAM - Collect Microsoft 365 Usage, SAM - Collect Microsoft Purchased Subscription Details (`sn_sam_saas_int`) | various | Need integrations and subscriptions | SaaS overview and Microsoft 365 charts: empty on the target instance |

Tiles that are **not** snapshots read the live tables (reclamation candidates, `sam_sw_product_lifecycle_report`, `samp_product_result`), so they fill as soon as the platform writes those rows.

Why Discovered inventory was empty: the last weekly run (W43, 2026-10-24) predates the installs (2026-10-27). Run on demand on 2026-10-29 with `scripts/58-sam-estate-weekly-job.server.js` (same as "Execute Now" on the scheduled script); `samp_job_log` shows it completed at 16:55 UTC with 99 installs present. To refresh a demo after adding installs, re-run that script rather than waiting for Saturday.

Confirmed on screen after the run: Discovered inventory shows 99 installs, "Data from W44 (Oct 26 - Nov 1)" (see "Confirmed in the browser" below).

`UNVERIFIED`: where the snapshot values are stored (a `pa_scores` query by indicator name returned 0 rows, so the query is not what the tiles read; the tiles read through the Platform Analytics API instead).

### Indicators and source tables (read on rlwap4, 2026-10-29, `scripts/59-sam-analytics-indicators.mjs`, read-only)

107 indicators are collected by four jobs: **W** = SAM - Software Estate Weekly Job (3), **D** = SAM - Daily Job (about 30), **C** = SAM - Data Collection (about 65), **A** = CMDB success advisor data collection for SAM (13). Table and condition come from each indicator's description. All scores were last modified 2026-10-29 (04:00 UTC for C and A, 11:00 for D, 16:55 for W after the on-demand run), so the collections run daily even though C and A are typed on demand (what triggers them: UNVERIFIED; the sys_trigger rows for them are stale). "Freq" is the indicator's own frequency.

| Source table | Indicators (job, freq) and condition | Tab it most likely feeds |
|---|---|---|
| `cmdb_sam_sw_install` | Software installation count (W, weekly; Active install = true); Microsoft Products Across Hybrid Environments (C; normalized product publisher = Microsoft) | Discovered inventory |
| `cmdb_sam_sw_discovery_model` | Software estate discovery model (W; count distinct `norm_version`); Total installs count, Total normalized installs count (D, daily; sum, status Normalized) | Discovered inventory, Normalization |
| `cmdb` (class breakdown) | SAM Estate Management Get CI Counts (W) | Discovered inventory (server, cluster, device, container counts) |
| `cmdb_ci_computer` | Count of ESX Servers, CPU Core Count, CPU Count (C; Class = ESX Server) | Optimization (virtualization) |
| `cmdb_ci_db_instance` | Count of Oracle Instances (C) | Optimization (Oracle) |
| `samp_product_result` | Count of Products, Over-licensed Amount, Potential Savings, Products in Compliance, Products Over-licensed, Publishers Out of Compliance, Publishers Over-licensed, Total True-up Cost, SAM Products Out of Compliance, IBM over license amount (C weekly); Over-licensed Amount, Potential Savings, Products Out of Compliance, Products Over-licensed, Publishers Out of Compliance, Publishers Over-licensed, True-up Cost (D daily). Most with Latest = true and Parent = false | Optimization (spend vs savings, true-up, compliance) |
| `samp_license_metric_result` | Rights Owned, Rights Consumed, Software Spend, Total spend, True-up cost (D weekly), Units consumed/remaining, Unused Subscriptions, Current Subscription Spend, Purchased Subscriptions, PVU usage for top 10 products, Total PVU Consumption Trend, SAP engine usage. Most with Software model result Latest = true | Optimization, SaaS overview |
| `samp_software_model_result` | True-up Cost, Software Models Out of Compliance, SAP over-licensed, potential savings and true-up (C) | Optimization |
| `samp_sw_reclamation_candidate` | Active Removal Candidates, Candidates Requiring Attention (Justification = Low Usage), Restricted Installs Being Removed, SAM Potential Savings from Removal Candidates (Active = true), Actual Savings Year-to-date (State = Closed Complete, closed this month), Actual savings, Potential savings (D) | Optimization (reclamation, savings) |
| `samp_ms_optimization_report` | SAM Microsoft On Premise Optimization Realized Savings; SAM Microsoft Potential Savings By Optimizing Licenses (C; Potential Savings > 0) | Optimization (Microsoft publisher tiles) |
| `samp_sw_subscription` | Actively Used, Stale (D; Active = true, Stale license); Assigned Subscriptions (C; Microsoft or Adobe, subscription software) | SaaS overview |
| `alm_license` | Expiring maintenance and subscriptions (D); IBM total license amount (C) | Home tile, Optimization |
| `samp_license_consumption_history`, `samp_concurrent_license_consumption` | Citrix License consumption history, Concurrent license consumption (D) | Optimization (Citrix) |
| `samp_sp_vb_task` | SAM Value builder tasks completed (D; State in Closed Complete, Closed Skipped) | Success portal |
| `scan_check` | SAM: Total scan check count, SAM: Failed Scan checks count (C, daily) | Success portal (health check) |
| `samp_sw_client_access` | Count of Client Access Users (C; database CAL) | Optimization |
| SAP tables (`samp_sap_system_user`, `samp_sap_license_metric_measurement`, `samp_sap_user_activity_spotlight`, `samp_sap_web_activity_spotlight`) | 12 SAP indicators (C), SAP User/Web Activity (D) | Optimization (SAP); empty on the target instance |
| `sn_cmdb_advisor_sam_sw_install`, `sn_cmdb_advisor_sam_sw_install_duplicate` | Installs by software products, missing assigned to / edition / version / environment / cpu attributes / cloud license, not updated in 30/60/90 days, duplicate CIs (A, daily) | CMDB success advisor SAM dashboard |
| Table not shown in the description (17) | Application usage trend, Count of Citrix/SQL Server/VMware installs, Over-licensed amount, Potential savings by optimizing licenses, True-up cost (C); SAM CI-host status matched/mismatched, host missing cluster relationship, incorrect infrastructure relationships, virtual server CIs missing host relationship (A); SAM Product Result - Non-Compliant; SAP User/Web Activity; Unallocated/Unlicensed Installs Being Removed (D) | UNVERIFIED (scripted or formula indicators) |

Not on the weekly chain: the tiles above are PA scores. Tiles that read tables live (Lifecycle management, EOL stages) have no indicator here: `sam_sw_product_lifecycle_report` and `samp_sw_eol_request` appear in none of the 107.

### Confirmed in the browser (2026-10-29, Playwright on the signed-in Chrome, port 9222)

Method: open each tab (`/now/softwareasset/analytics/params/selected-tab-index/0..4`), record the `POST /api/now/analytics/data/multivisdata` calls the widgets make. Each request names the data source (indicator sys_id, or a table for a live report); each response states the indicator, its `table`, the `scoreDate` and the values. 36 widget calls, all HTTP 200. Screens: `sam-analytics-live-tab0.png` to `sam-analytics-live-tab4.png` (captures/, gitignored). The tabs read two ways:

- **PA indicator (snapshot, has a `scoreDate`)**: the widget shows the last collected score, so it lags the table.
- **Live table report (no `scoreDate`)**: the widget queries the table when opened.

| Tab | Widget (data source) | Table | Mode | Value seen |
|---|---|---|---|---|
| 0 Discovered inventory | Software installation count, installs by discovery source, by environment, hybrid infrastructure, highest installs by publisher (indicator "Software installation count", sys_id `6d26d40a...`) | `cmdb_sam_sw_install` | snapshot, scoreDate 2026-10-26 (W44) | 99; sources ServiceNow plus SG-SCCM (two); environment and infrastructure each one bucket ("Empty", "On-premise") |
| 0 | Products with highest number of versions (indicator "Software estate discovery model") | `cmdb_sam_sw_discovery_model` | snapshot, W44 | 5 products (Acrobat, Office, Photoshop, Project, Visio), 1 version each |
| 0 | Server count, Cluster count (6), Client device count, Container count (0) | `cmdb` class breakdown ("SAM Estate Management Get CI Counts") | snapshot | server and device counts truncated on screen ("5...", "8...") |
| 0 | Cloud installations by license type | none | n/a | "No data available" (installs carry no cloud license type) |
| 1 Normalization | Normalization rate (indicator, scripted, table not reported) | n/a | snapshot, 2026-10-28 | 59.6% (was 53.5% the day before) |
| 1 | Normalization status (indicator "Total installs count", daily job) | `cmdb_sam_sw_discovery_model` | snapshot | by status |
| 2 Lifecycle | Product lifecycle overview, current and past end of life, upcoming end of life | `sam_sw_product_lifecycle_report` | **live** | availability 1, end of life 3, blank 1 |
| 2 | End of life workflow stages and actions | `samp_sw_eol_request` | **live** | 1 request, stage action_initiated |
| 3 SaaS overview | Total spend (`e0c2f7`), True-up cost (`6c7c98`), Over-licensed amount (`346945`), Units consumed/remaining | `samp_license_metric_result` | snapshot, scoreDate 2026-10-26 (monthly ones 2026-10-01) | 0 (SaaS-filtered) |
| 3 | Potential savings (`b7b088`), Actual savings to date (`1fcb6a`), Stale subscription by instance, Potential software subscription savings | `samp_sw_reclamation_candidate` | snapshot | 0 (no subscription candidates) |
| 3 | Total number of products, Active/Stale subscriptions, Assigned Subscriptions Monthly | `samp_sw_subscription` | snapshot | 0 |
| 3 | Current Subscription Spend (`48ddb3`) | `alm_license` | snapshot, 2026-10-01 | 13,745 (the only non-zero tile; not SaaS-specific) |
| 4 Optimization | Optimization summary (Total actual savings YTD, cumulative, potential savings, reclamation) | `samp_sw_reclamation_candidate` | **live** | -- / -- / $5.42K / 20 |
| 4 | Total spend vs potential savings, top 10 publishers | `samp_product_result` (spend), `samp_sw_reclamation_candidate` (savings), grouped by publisher | **live** | Microsoft about 48K spend, Adobe about 18K; savings 4.2K for the first publisher |
| 4 | Actual savings | `samp_sw_reclamation_candidate` | **live** | No data (no Closed Complete) |
| 4 | Microsoft 365 subscription details and assignment | `samp_sw_subscription`, `samp_purchased_subscription_details` | **live** | No data |
| 4 | Microsoft 365 potential savings by type, optimization recommendations (Downgrade, Overlapping, Consolidate) | `samp_sw_reclamation_candidate` | snapshot (monthly, 2026-10-01) | 0 |
| 4 | Microsoft potential savings; On-premise realized savings | `samp_ms_optimization_report` | snapshot, W44 | 0 |

Consequences for demos: Lifecycle, the Optimization summary and the savings-by-publisher chart update as soon as the platform writes the rows (live). Discovered inventory, Normalization, SaaS and the Microsoft optimization tiles move only after the daily job (04:00 or 11:00 UTC) or the weekly estate job, or after an on-demand run (`scripts/58-sam-estate-weekly-job.server.js`; for the daily and data-collection PA jobs `gs.executeNow` on the `sysauto_pa` record, not yet run). The Over-licensed amount indicator (`346945`) reads `samp_license_metric_result`, which resolves one of the 17 indicators listed above as table unknown. Earlier notes that the discovery source was a single value are out of date: SG-SCCM now appears as a second source.

**Run of the daily and data-collection PA jobs (2026-10-29 17:50 UTC, `scripts/60-sam-pa-jobs.server.js`)**: "SAM - Daily Job" (28 indicators) and "SAM - Data Collection" (61) were executed on demand; the indicators' `scores_modified_at` moved to 17:51 UTC. A re-capture of all 36 widget calls (57 data series) showed **no change**. The zeros are not stale snapshots: they are what the indicators compute from the tables.

- The SaaS overview indicators (Total spend, True-up cost, Over-licensed amount) sum `samp_license_metric_result` where `software_model.latest=true`, `product.subscription_software=true` **and** `license_metric = User Subscription` (`48c5d8d293200300544814f1b47ffb45`). On the target instance: 83 latest metric results, 24 on subscription-software products, **0 with the User Subscription metric**. So the SaaS tab stays 0 until entitlements use the User Subscription metric on a subscription product (or subscriptions arrive through an integration).
- Tables with 0 rows (2026-10-29): `samp_sw_subscription`, `samp_purchased_subscription_details`, `samp_license_consumption_history`, `samp_concurrent_license_consumption`, `samp_sw_client_access`, `samp_sap_system_user`, `sn_cmdb_advisor_sam_sw_install` (CMDB advisor dashboard). Populated: `samp_license_metric_result` 83, `samp_product_result` 73, `alm_license` 88, `samp_sw_reclamation_candidate` 21, `scan_check` 1,061, `samp_sp_vb_task` 52, `cmdb_sam_sw_install` 99, `cmdb_sam_sw_discovery_model` 14, `sam_sw_product_lifecycle_report` 5, `samp_sw_eol_request` 1, `samp_ms_optimization_report` 1 (was 0 in earlier notes).
- **Done 2026-10-29 (`scripts/61-sam-adobe-user-subscription.mjs`, build `sam-2026.10.29.1`)**: Adobe Systems Acrobat, Subscription, metric User Subscription, 20 rights x $180, 12 user allocations, all through the UI. Reconciliation RR0001018 (UI button) produced a `samp_license_metric_result` row for it (rights owned 20, consumed 12, available 8, total spend 3,609.86 prorated, over-licensed 1,443.95, true-up 0). After the two PA jobs ran again, the SaaS overview showed Total spend $3.61K (up $3.61K since W43), Over-licensed amount $1.44K, User summary 20 owned / 12 assigned / 0 stale; Optimization chart Adobe spend 13,745 to 17,355. Screens: `sam-analytics-after-saas-tab3.png`.
- Still 0 or empty after that run: Potential savings, Actual savings, True-up cost (the 12 users cover no shortfall), Total number of products and the subscription charts (`samp_sw_subscription` has 0 rows: needs a SaaS integration or imported subscriptions, which a license entitlement does not create), Active vs stale subscriptions, last meaningful activity, Microsoft 365 charts.

### Optimization and savings (requires sn_sam_workspace)

| Tile | Source and rule | State |
|---|---|---|
| Total actual savings YTD | candidates, state Closed Complete, closed this year | 0 |
| Cumulative actual savings | candidates, Closed Complete, sum of savings | 0 |
| Potential savings | candidates not Closed Complete/Canceled/Skipped, sum | 6,004 |
| Reclamation | candidates with `active` true, by state | 19 Ready, 1 Awaiting Revocation |
| Actual savings (5 months) | Closed Complete history | empty |
| Total spend vs potential savings, top 10 publishers | `samp_product_result` plus candidates | populated (Microsoft, Adobe) |
| Publisher optimizations: Microsoft | `samp_ms_optimization_report` (0), `samp_ms_optimization_internal` (0), `samp_license_optimization_summary` (0) | empty. Needs hosts/VMs with core counts in clusters and Microsoft per-core products reconciled |
| Publisher optimizations: Adobe, Red Hat, SAP | subscription-based (`samp_sw_subscription` 0, `samp_discovered_user` 0), `rhel` socket-pair report, SAP USMM tables | empty |

### Lifecycle management (requires `com.sn_samp_master`)

| Tile | Source | State |
|---|---|---|
| Product lifecycle overview | `sam_sw_product_lifecycle_report` | 5 rows |
| Current and past end of life | report, EOL date in past | 3 rows (Office, Visio, Project 2021) |
| Upcoming end of life, next 18 months | report | 0 rows |
| Lifecycle data completeness | `sam_sw_lifecycle_playbook` | 0 playbooks |
| End of life workflow stages | `samp_sw_eol_request` by stage (draft and cancelled excluded from actions) | 1 request, analysis |
| End of life workflow actions | request `seol_action_initiated` | Pending |

### Discovered inventory

| Tile | Source | State |
|---|---|---|
| Software installation count (normalized vs not) | `cmdb_sam_sw_install` | 97 installs, one source |
| Installs by discovery source | `discovery_source` | single value `ServiceNow` |
| Highest number of installs by publisher/product | installs | populated |
| Install deployment by environment, hybrid infrastructure, cloud installs by license type | install environment/infrastructure fields | UNVERIFIED (our installs do not set them; probably one bucket or empty) |
| Server count | `cmdb_ci_server` | 52 |
| Cluster count | cluster tables | 5 (4 Windows, 1 vCenter) |
| Client device count | `cmdb_ci_computer` | 937 |
| Container count | `cmdb_ci_docker_container` | 0 |
| Products with highest number of versions | `cmdb_sam_sw_discovery_model` | 10 models |

### Other analytics tabs

SaaS overview (needs integrations, `samp_sw_subscription` 0 and `samp_aggregated_saas_spend` 0, so empty), Normalization and content (installs and discovery model statuses: normalized 6, partially normalized 1, missed 3), Engineering License Overview (engineering plugin, not built), Cloud cost simulator (needs cloud data), Overlapping usage (`sam_sw_overlap_*` tables absent: spend detection not installed).

## Software asset success portal

| Item | Source | State |
|---|---|---|
| Value builder: SAM apps and plugins | `samp_sp_apps_and_plugins` | 0 rows even after running the usage job class (widget empty) |
| Value builder: Publisher pack utilization | `samp_sp_publisher_pack_utilization` | 0 rows (widget empty); 8 `publisher_pack` tasks exist |
| Value builder: Usage under management | `samp_usage_under_management` (product, `utilized`, `usage_details` "Usage found?" and "Entitlements created?") | 6 rows, all complete (Office, Visio, Project, Acrobat, Photoshop, Windows Server); rows were created at 10:00 UTC by a platform run and Windows Server added by the class run |
| Value builder tasks (`samp_sp_vb_task`, extends task, number SVBnnnnnnn) | content download "Software value builder task content" | 52 tasks all New (39 integration, 8 publisher_pack, 3 guided_setup, 2 success_guides) created by system; user can add one (New task, `sam_admin`), Start/Complete/Dismiss/Close buttons by state and role |
| Success goals and activities | `samp_success_goal` (extends `success_goal`; 9 goal categories exist), `samp_success_activity` (extends `success_activity`) | 0 goals, 0 activities. Goals are created by guided playbooks (`sam_guided_setup`, subflows "Create SAM Success Activity"); not walked |
| Health check | `samp_scan_finding` (460 rows) and `samp_scan_finding_m2m_product`; ITAM Health Check store app active | populated; dashboard needs `scan_user` and `sam_admin` |
| CMDB success advisor SAM dashboard | scope of up to 200 licensable products; job "CMDB Advisor - SAM Daily Data Collection" | job active; whether data exists UNVERIFIED |

Jobs behind the success portal: "SAM - Update value builder usage" (`sn_sam_workspace.SampValueBuilderUsage`) and "SAM - Value builder content handler" (`SampValueBuilderContentHandler`). Calling them directly succeeded but left `samp_sp_apps_and_plugins` and `samp_sp_publisher_pack_utilization` at 0; why (a content download or a plugin-state condition) is UNVERIFIED.

## Demo-data levers (what must exist for a tile to be non-empty)

| To light up | You (builder) create | Platform computes |
|---|---|---|
| Potential savings tiles, exec potential savings | rule + products, installs with owners, usage older than threshold, entitlements with cost | candidates, savings, KPI row (daily) |
| Actual savings tiles, exec actual savings | a candidate walked to Awaiting Revocation by a user reject, then **Close Complete** in the UI; or an install disappearing then the weekly job | state 15, savings, KPI row |
| Spend vs savings top 10 | entitlements and reconciliation | product results |
| Lifecycle upcoming 18 months | a product with a future EOS/EOL date (content, custom lifecycle, or calculated lifecycle once the property is enabled) | report row |
| Lifecycle completeness | one lifecycle playbook started from the dashboard | playbook |
| EOL stages/actions | EOL requests at different stages via the UI | tasks and stage |
| Microsoft optimization tiles | Microsoft per-core products installed on hosts/VMs in clusters, cores populated, entitlements | `samp_ms_optimization_report` after reconciliation (UNVERIFIED trigger) |
| SaaS/Adobe/M365 tiles | integration credentials or imported subscriptions and discovered users | subscriptions, usage, savings |
| Success goals widgets | complete a guided playbook (goal and activity creation) | goals |

Daily refresh: exec tiles wait for the 07:00 UTC KPI job, or call the class on demand as noted in `SAM_Reclamation_and_Usage.md`.

## UNVERIFIED

- The dashboard/page definitions in `sn_sam_workspace` (55 UX screens, 10 PA indicators) and `sn_pa_samp` were not decoded; tile-to-table mapping is from public docs, state values from tables.
- RESOLVED 2026-11-05 (workspace home read in the browser plus `samp_product_result`): the "Total true-up cost" tile is the sum of `true_up_cost` over `samp_product_result` rows with `latest=true`, and it moves only when a reconciliation writes new product results. On 2026-11-05 the tile read $4.45K (W45) and the 11 latest rows (created by the 2026-11-02 10:00 reconciliation, shown in the home notifications as "Last reconciliation on 2026-11-02 completed") sum to 4,446.82: Office 1,756 + Acrobat 2,390 + DocuSign 300.8219. The earlier 4,146 (Office + Acrobat only) therefore did not change on the class re-run because that run did not write product results; DocuSign appeared with the later reconciliation. Same home page, read the same day: Publishers out of compliance 3, Products out of compliance 5, Over-licensed amount $5.34K, Expiring maintenance and subscriptions 3, Actual savings $0, Software spend $69.12K, 30 removal candidates identified (alert), 4 renewals in 90 days, 4 products nearing end of life. Capture: `captures/sam-overview.png`.
- RESOLVED 2026-11-05 (REST read of `pa_dimensions`): the discovered-inventory breakdowns are "Software estate environment" (choice list of `cmdb_ci.environment`, `name=cmdb_ci^element=environment`) and "Software estate infrastructure" (choice list of `cmdb_sam_sw_install.cloud_provider`). Both dimensions use `sys_choice` as facts table, so the buckets are the choice values; `cmdb_sam_sw_install` has no `environment` column of its own. Cloud installs by license type come from `cloud_license_type` (also a string on the install). Whether installs on the target instance populate `cloud_provider` or reach `cmdb_ci.environment` through `installed_on` Counted 2026-11-05: 0 active installs have `cloud_provider` set, so the infrastructure tile has no real bucket on the target instance; `cmdb_ci.environment` on the install hosts was not counted.
