# rlwap4: Software Asset Workspace UI Tour (what screen needs what data)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_sam_workspace 11.0.18, sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_playbook 7.0.1, sn_now_assist_sam 10.4.0 | Verified: 2026-10-28 (rlwap4; browser tour plus read-only counts)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

## Method and caveats

- A new tab was opened in the user's signed-in headed Chrome and closed again; nothing was clicked that creates data or starts a flow (Summarize, Run reconciliation, Create, Get Started were not clicked). The signed-in session was on debug port **9223** (`.pw-profile/sam`); port 9222 had no signed-in page. Opening the Otto panel was read-only (it kept an old hardware-repair conversation from another session and stayed open in later page loads).
- Screenshots are in `captures/` (gitignored) with prefix `sam-ui-`; named per screen below.
- "Reads" comes from the public Australia docs (named per section) and, for the list views, from the workspace's own list definitions (`sys_ux_list`, scope `sn_sam_workspace`: title, table, filter). Row counts were read with `GlideAggregate` on 2026-10-28 (read-only background script, results in `syslog` prefix `SAMTOUR`) and match what the screens showed where both were checked.
- State of the data is a snapshot taken while other sessions were still running reconciliations (RR0001015 had just completed); numbers on tiles move.
- Anything not seen on a screen or in the docs is `UNVERIFIED`.

## Workspace map

Workspace: **Software Asset Workspace**, base `/now/softwareasset/`, scope `sn_sam_workspace` (app config "Software Asset Workspace App Config"). Left rail (icon order, each verified by clicking):

| Rail | View | Route | Screenshot |
|---|---|---|---|
| 1 | Software asset overview (home) | `/now/softwareasset/home` | `sam-ui-home.png` |
| 2 | License usage | `/now/softwareasset/licenseworkbench/params/selected-tab-index/0..4` | `sam-ui-rail1.png`, `sam-ui-lu-recon.png`, `sam-ui-lu-removal.png`, `sam-ui-lu-reports.png`, `sam-ui-lu-elp.png` |
| 3 | License operations | `/now/softwareasset/operations/params/list-id/<ux_list sys_id>` | `sam-ui-rail2.png` |
| 4 | Software asset analytics | `/now/softwareasset/analytics/params/selected-tab-index/0..4` | `sam-ui-analytics*.png` |
| 5 | Success portal | `/now/softwareasset/successportal/params/selected-tab-index/0..3` | `sam-ui-successportal.png`, `sam-ui-sp-*.png` |
| 6 | Renewal calendar | `/now/softwareasset/renewal-calendar` | `sam-ui-renewals.png` |
| 7 | Overlapping usage | `/now/softwareasset/overlapping-usage` | `sam-ui-overlap.png` |
| 8 | Content lookup | `/now/softwareasset/contentlookup` | `sam-ui-contentlookup.png` |
| (from a publisher card) | Publisher details | `/now/softwareasset/publisheroverviewresults/<samp_publisher_result sys_id>` | `sam-ui-publisher-ms.png` |

Header workspace tabs on this browser (Microsoft, Windows Server License Management Guided Setup) are saved record tabs of other sessions, not part of the workspace. Header sparkle icon opens the Otto panel (`sam-ui-otto-panel.png`; AI detail in `reference/flows/SAM_Now_Assist.md`).

The classic Software Asset Management UI stays alive for a few menus after the workspace is on (doc explore-sam-workspace): Software Asset Demand (Create New, Demands, Demand Requirement), Administration (Custom Products, Custom part numbers, Custom License Metrics, Software Asset Demand Actions, Pattern Normalization Rules, Reclamation Rules, Job Results, Content Service Setup, Refresh Processor Definitions, Migrate Software Results, Properties, Revert Customizations, Software Models with De-activated Discovery Maps), SaaS License (Unrecognized Subscription Identifier, SSO and Direct Integration Profiles) and SAP Compliance and Optimization (Connections, Connection Setup, Scheduled Import, Transform History). These were not toured (`UNVERIFIED` on rlwap4). The older "Software Asset Management" dashboard (c_SAMDashboard) is not available once the workspace is the default (doc).

## 1. Software asset overview (home)

Doc: sam-workspace-landing. Filters: Publisher, Product (Published status filter only if property `com.snc.samp.manage.published.products` is true; it is false). Buttons: **Run reconciliation**, **Create entitlement**. All tiles update when a new reconciliation result arrives. Values shown 2026-10-28:

| Tile | Reads | Now |
|---|---|---|
| Publishers out of compliance | `samp_product_result` (publishers with at least one non-compliant model) | 2 |
| Products out of compliance | `samp_product_result` | 3 |
| Over-licensed amount | `samp_product_result` | $1.93K |
| Expiring maintenance and subscriptions | `alm_license` end date within 6 months (perpetual, maintenance, SA, upgrade, step-up) | 0 |
| Total true-up cost | `samp_product_result` (average entitlement prices x shortfall) | $4.15K |
| Top 5 publishers true-up cost (pie) | `samp_product_result` | Adobe Systems $2,390 (57.65%), Microsoft $1,756 (42.35%) |
| Potential savings (donut by justification) | `samp_product_result` (removal candidates' savings) | $2.1K, all Low Usage |
| Actual savings | `samp_sw_reclamation_candidate` closed complete, per month | $0 |
| Software spend | `samp_license_metric_result` (cost of non-retired entitlements) | $53.2K |
| Software installs normalization status | `cmdb_sam_sw_discovery_model` by status. Doc: filled only after daily jobs "SAM - Normalize discovery models using content library rules" and "SAM - Daily Job" ran | 86 installs: Normalized 46 (53.49%), Partially normalized 40 (46.51%) |
| End of life products | `sam_sw_product_lifecycle` | 3 (EOL chart) |

Activity center (right column, role `sam_user`; two alerts need `sam_admin`):
- **AI activity log** card: Reclamation rules "0 rules created, 2 suggestions"; Removal candidates "0 removals initiated, 4 suggestions" (the figures moved between 3/6 and 2/4 during the tour); SaaS user resolution "Review needed"; Software request "Moved to AI specialist"; Contract analysis "0 entitlements created"; Entitlement creation "Moved to AI specialist". Feeds and meaning: `SAM_Now_Assist.md`.
- **Alerts**: doc list is Removal candidates identified (`samp_sw_reclamation_candidate` active, state Ready), New normalization suggestions (`samp_normalization_suggestion`, new), Unrecognized subscription identifiers (`samp_sw_unrecognized_subscription_identifier`), New software request (`sc_request` pending approval), Last reconciliation failure (`samp_reconciliation_result`), Scheduled jobs failed (`samp_job_log`, sam_admin), Entitlement import errors (`samp_entitlement_import` open), Last content download failed (`asset_job_log`, sam_admin), failed entitlement import (`samp_bulk_import`), New CPE normalization suggestion (`sn_samp_vr_cpe_mapping_suggestion`, needs vulnerability integration), Renewals in 90 days (`ast_contract`, `alm_license`). Now showing: "6 removal candidates identified" only.
- **Notifications**: "Last reconciliation on 2026-10-28 completed", "Health check completed on 2026-10-24", "92 issues found through health check", "944 new PPNs added to the library".

## 2. License usage (`licenseworkbench`)

Doc: sam-workspace-workbench. Header "Last reconciliation run was N minutes ago". Five tabs:

| Tab | What it lists | Reads | Now |
|---|---|---|---|
| Publishers (0) | Publisher cards (card or list view; pin, filter by compliance status, sort, **Run Reconciliation**). Card: % compliant, compliant products n/m, true-up, over-licensed, potential savings. Pinned publishers saved per user in `samp_pinned_user_publisher` | publisher results of the latest reconciliation | Adobe Systems 50% (1/2, $2.39K true-up, $1.32K over-licensed, $4.21K potential), Microsoft 50% (2/4, $1.76K, $619, $1.8K). Pinned: 0 |
| Reconciliation (1) | Reconciliation results, **Run reconciliation**, Export | `samp_reconciliation_result` | 15 rows `RR0001001`-`RR0001015`, newest completed 2026-10-28 09:35 (All Publishers, no group) |
| Removal candidates (2) | Removal candidates, **Reclaim All**, Edit, Export, New | `samp_sw_reclamation_candidate` | 21 rows: RCC0000001 Closed Canceled, RCC0000002 Awaiting Revocation, rest Ready (Acrobat, Photoshop, Visio, Project, Low Usage) |
| Reports (3) | Report catalogue: Software license compliance position (`License Position Report`), Windows and SQL Server infrastructure details (`Windows and SQL Server infrastructure report`), Software product lifecycle report (`sam_sw_product_lifecycle_report`) and more; search, manage | the named report tables | License position last updated 2026-10-28 09:35:42; infrastructure report 08:24:25 |
| ELP Grouping (4) | Effective License Position report results, **Create ELP Grouping Report** | ELP report tables (no table read) | 0 rows (banner "Group Field is invalid" shows on load) |

### Publisher details (open a publisher card; screenshot `sam-ui-publisher-ms.png`)

Left tree: publisher, products (Office, Project, Visio, Windows Server with editions Datacenter, Standard) with compliance badges; each product has "Any Version and/or Edition" children. Buttons: **Summarize** (publisher, and per product; AI, see `SAM_Now_Assist.md`). **Key metrics**: True-up cost, Savings (potential, actual), Unlicensed entities (unlicensed installs, non-entitled product installs, installs requiring action, unlicensed client access), Progress indicators (ignored installs, inactive installs, removal candidates), Peak concurrent usage for last 30 days (showed "Unable to display content": UNVERIFIED cause, no concurrent-usage data). Related lists with counts for Microsoft: Product Results (4: PR0001056 Project compliant, PR0001057 Visio compliant, PR0001058 Office not compliant $1,756, PR0001059 Windows Server not compliant), Removal candidates (3), Entitlements (5), Remediation options (10), Product install analysis (4; node map from `samp_install_consumption_nodes`, 287 rows in total). Reads `samp_product_result`, `samp_software_model_result`, `samp_license_metric_result`, `samp_sw_reclamation_candidate`, `alm_license`, `samp_remediation_option`.

## 3. License operations (`operations`)

Left navigation tree of lists (Default lists / My lists), each list is a `sys_ux_list` (title, table, filter). Categories and lists read from the definitions (scope `sn_sam_workspace`), with row counts 2026-10-28 (counts are of the whole table, not the list filter):

| Group | List | Table | Filter | Rows |
|---|---|---|---|---|
| Licensing | Software entitlements (opens by default; "84" in header) | `alm_license` | none | 84 (77 base-sample `SW0000xx`, our 5, 2 Windows Server) |
| Licensing | Software models | `cmdb_software_product_model` | `sw_product_type=licensable` | table 146 |
| Licensing | Entitlement import | `samp_bulk_import` | newest first | 0 |
| Licensing | Entitlement import error | `samp_entitlement_import` | error status open or excluded | 0 |
| Licensing | Software lifecycle averages | `samp_sw_lifecycle_averages` | none | 1 |
| Licensing | Publisher Add-On Lifecycles | `sam_sw_active_add_on_lifecycles` | none | 0 |
| Licensing | Cluster license assignments | `samp_device_license_assignment` | none | 0 |
| Licensing | Consumption rules | `samp_consumption_rule` | none | 0 |
| Licensing | Product install condition | `samp_product_install_condition` | none | 0 |
| Licensing | Software installs | `cmdb_sam_sw_install` | none | 97 |
| Licensing | Products with Installs | node map list over `samp_install_consumption_nodes` (list definition not read) | | 287 nodes |
| Administration | Reclamation Rules | `samp_sw_reclamation_rule` | none | 1 |
| Contracts | Software contracts | `ast_contract` | state draft or active and contract model Software License, Maintenance or Subscription | table 119 |
| Discovery | Discovery models | `cmdb_sam_sw_discovery_model` | none | 10 |
| Discovery | Software usage | `samp_sw_usage` | none | 86 |
| Discovery (SAP) | All SAP engines / All SAP users / SAP named user types / SAP price lists / SAP USMM Rules / SAP Digital Access Data | `samp_sap_license_metric_measurement` / `samp_sap_system_user` / `samp_named_user_type` / `samp_price_list` / `samp_sap_usmm_rule` / `samp_sap_digital_access` | none | 0 / 0 / 185 / 8 / 0 / 0 |
| Discovery (IBM) | ILMT computers, License consumption | `imp_samp_ilmt_computer_system`, `imp_samp_ilmt_license_usage` | none | 0, not counted |
| SaaS and subscriptions | User subscription, SaaS license management > User resolution rules, Direct integration profiles, SSO applications and groups | `samp_sw_subscription` and related (list definitions in the SaaS app scope) | | 0 subscriptions; profiles 0; rules 0 |
| (other) | Client access | `samp_sw_client_access` | none | 0 |
| (other) | Resource value | `samp_sw_resource_value` | none | 0 |
| (other) | Settings (on-prem to cloud) | `samp_onprem_to_cloud_settings` | none | 0 |
| Normalization (custom content) | Custom software products, Custom software product suggestions, Normalization suggestions, Part number suggestions, Parent-Child Relationship, Software ECCN Mapping | `samp_custom_sw_product`, `samp_custom_sw_product_suggestion`, `samp_normalization_suggestion`, `samp_sw_part_number_suggestion`, `samp_sw_product_rel_parent_child`, `samp_sw_eccn_map` | suggestions: status new; ECCN: active | 0, 0, 0, 0, 0, 1,936 |
| Published products | Published products | `samp_published_products` | none | 0 |

The grouping of the last rows into menu groups is inferred from category ids and is `UNVERIFIED`; only the Licensing, Administration, Contracts and Discovery groups were seen on screen (`sam-ui-rail2.png`, list scrolls beyond SAP lists to SSO applications and groups).

Where "Software entitlements" shows what it reads: columns Display name, Metric group, License metric, License type, State, Active rights, Purchased rights, Total cost. Actions: Edit, Export, **New** (entitlement form; `SAM_flows.md`).

## 4. Software asset analytics (`analytics`)

Five tabs, each hosts a Platform Analytics dashboard (docs: discovered-inventory-dashboard, norm-content-dashboard-workspace / sam-normalization-dash, lifecycle-management-dashboard, saas-dashboard-workspace, optimization-dashboard-workspace; also engineering and cloud-simulator dashboards exist). Filters Publisher and Product. Many tiles are weekly or daily **snapshots** ("Data from W43"), so data created today appears only after the next collection; see the tab notes.

| Tab | Content | Now |
|---|---|---|
| 0 Discovered inventory | Inventory overview: Software installation count (with change vs prior week), installs by discovery source, highest number of installs by publisher/product, install deployment by environment type | **Empty**: count 0 "Data from W43 (Oct 19-25)", charts "No data available". Installs were created 2026-10-27 (W44), after the last weekly snapshot |
| 1 Normalization and content | Normalization rate ("53%", data from Oct 27), installs normalization status donut (Normalized 46 / Partially 40), table "Central data service download status" (39 CDS schedule rows, e.g. Content Version 825/825, Downgrade Rights 4,451/4,451) | Populated |
| 2 Lifecycle management | Product lifecycle overview (5 product lifecycles; phases General availability, End of life), current and past end-of-life by year (2026: up to 3), lifecycle data completeness; button "Add lifecycle data" | Populated (5 lifecycle reports) |
| 3 SaaS overview | Total spend, potential savings, actual savings, true-up, over-licensed, total products, user summary (owned, assigned, stale subscriptions); buttons Create direct integration, Create entitlement | All 0 or "--": no subscriptions |
| 4 Optimization and savings | Total actual savings YTD, cumulative actual savings, potential savings ($6K), reclamation count (20), total spend vs potential savings for top 10 publishers (Microsoft, Adobe Systems), publisher optimizations (Microsoft 365 subscription and assignment details) | Partly populated; M365 charts "No data available" |

## 5. Success portal (`successportal`)

Doc: view-maturity-items, sam-maturity-stages, sam-maturity-item-details; description "evaluate the current health of your SAM program". Buttons Take a tour, Create success activity, Create success goal; period filter "YTD".

| Tab | Content | Reads | Now |
|---|---|---|---|
| 0 Overview | SAM maturity (Stage 1 - Crawl, "You're on your way!", counts of maturity items, **View all maturity items**), Performance overview (completed success goals, total success savings, projected savings by category, all goals), Health check and value builder data (health checks passed, completed value builder tasks), Open activities list | `samp_maturity_item` (0), `samp_success_goal` (0), `samp_success_activity` (0), `success_goal_category` (9), health check results | Stage 1; most tiles "No score" or "No data"; **Health checks passed 93.94%** |
| 1 Health check | Health check results and a "For which suite check do you want to execute scan?" dialog (Execute) | `scan_finding` (77,176 rows) via the Health check suites | Populated (health check ran 2026-10-24) |
| 2 Value builder | SAM apps and plugins by category, publisher pack utilisation, usage under management (6 of 6 complete), value builder tasks | `samp_sp_vb_task` (52 rows), plugin inventory | Partly: category and pack charts "No data"; usage under management 6/6 |
| 3 Product Setups | Guided setup cards with completion status: Adobe Cloud, Microsoft 365, Microsoft SQL Server (and others below, e.g. Windows Server; each "0 / 3 steps completed" and a **Get Started** button) | `sn_sam_playbook` (Guided Experiences 7.0.1), docs install-sam-playbook, guidedwalk-workspace, install-licenseusage-journey | Nothing started. The "Microsoft Windows Server License Management Guided Setup" tab in the header is a saved tab |

## 6. Renewal calendar, Overlapping usage, Content lookup

| Screen | Content | Reads | Now |
|---|---|---|---|
| Renewal calendar | Roadmap of contract and entitlement renewals; filters: days past/until renewal (60 to 150), renewal type (all contracts and entitlements), renewal period, publisher; Print; window 2026-04-29 to 2027-04-28 | `ast_contract`, `alm_license` end dates | "No items to display" (none of the 84 entitlements nor 119 contracts renew in the window with the saved filter; `UNVERIFIED` cause) |
| Overlapping usage | Tabs "Overlapping application" and "Application feature usage"; top 10 overlapping application categories, total count, total spend; filters application category, type | SaaS/SSO application usage (feature-level) | "No data available" |
| Content lookup | Content Library: "7 days until next content update"; tabs Software Overview, Hardware Overview, Software Publishers, Software Products, Software DMAPs, Software Lifecycles, Software PPNs, Hardware Manufacturers; software overview by content version chart | Content library tables (`samp_sw_publisher`, `samp_sw_product`, DMAP, `sam_sw_product_lifecycle`, PPN) | Populated: publishers 168,587; products 580,094; DMAPs 121,421; lifecycles 2,051,276; PPNs 4,501,150 |

## 7. Normalization and content dashboard (doc norm-content-dashboard-workspace)

Same as analytics tab 1; added fields from the doc: normalization rate by publisher and product, suggestions, content download status. Source tables: discovery models (`cmdb_sam_sw_discovery_model`), content download schedule (CDS), normalization suggestions. Only the tab 1 view was seen.

## 8. Summary: which screens need what data to be non-empty

| Screen or tile | Data that fills it | Rlwap4 now |
|---|---|---|
| Home compliance, true-up, spend, over-licensed tiles; License usage cards; Publisher details | Installs normalized to a software model + entitlements + a completed reconciliation | Filled |
| Home "Software installs normalization status" | Installs and the normalization daily jobs | Filled |
| Home "End of life products", Lifecycle tab | Lifecycle reports (`sam_sw_product_lifecycle_report`, job "SAM - Generate Software Lifecycle Report") | Filled (5) |
| Home "Expiring maintenance and subscriptions", Renewal calendar | `alm_license` / `ast_contract` end dates inside the window | Empty (0) |
| Potential and actual savings, Removal candidates, Optimization tab | Usage rows (`samp_sw_usage`), a reclamation rule, candidates; actual savings need candidates closed complete (state 15) | Potential filled; actual $0 |
| Discovered inventory tab | Weekly snapshot after installs exist | Empty until the W44 snapshot (installs dated 2026-10-27; `UNVERIFIED`) |
| SaaS overview, Overlapping usage, Microsoft 365 charts, subscription lists | Integrations with credentials, `samp_sw_subscription` | Empty |
| Success portal maturity, goals, activities | User-created goals and activities; `samp_maturity_item` rows come from the platform | Empty (stage 1) |
| Product Setups | User starts a guided setup | 0 of 3 for each |
| Entitlement import and errors | Excel import | Empty |
| SAP, IBM ILMT, client access | SAP/IBM imports | Empty (SAP named user types 185 and price lists 8 are content) |
| Content lookup | Content library downloads | Filled |
| Activity center AI activity log | Agent and skill runs | Counters of suggestions only; no run ever |

## Open questions

- Why Renewal calendar shows nothing although alm_license has 84 rows: what filter is saved (renewal type, period)?
- Does the Discovered inventory tab fill after the next weekly collection (which job collects it)?
- Not toured: "Products with Installs", SaaS list definitions, the classic menus, Windows Server guided setup contents, the Reports catalogue beyond three entries.
- Confirm group names in License operations for the lists not visible on screen (`sam-ui-rail2.png` shows Licensing, Administration, Contracts, Discovery).
