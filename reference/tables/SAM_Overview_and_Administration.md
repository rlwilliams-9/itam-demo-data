Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18, sn_sam_playbook 7.0.1, sn_itam_health_chk 3.0.5 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Enterprise: architecture, administration, workspace, roles

Sources: public Australia docs (c_SAMOverview, c_SAMAdministration, sam-properties, config-console-*, sam-workspace*, operations-workspace, sam-installed-components, domain-separation-*) plus read-only checks on rlwap4 on 2026-10-28. Anything not seen on rlwap4 is marked UNVERIFIED. The public docs describe Australia **patch 7** features; the target instance is patch 5a.

## 1. The building blocks in one chain

```mermaid
flowchart LR
  CL[Content library<br/>samp_sw_publisher / product / package / maps] --> N
  D[Discovery, SCCM, IRE, imports] --> I[cmdb_sam_sw_install]
  I --> DM[cmdb_sam_sw_discovery_model<br/>one per publisher+name+version]
  DM -->|normalization| N[norm_publisher / norm_product / norm_version]
  N -->|"Discovery Model to Software Model matching (weekly)"| SM[cmdb_software_product_model]
  E[alm_license entitlement] --> SM
  SM --> R[Reconciliation]
  I --> R
  R --> RES[samp_product_result / software_model_result / license_metric_result / license position]
  R --> REC[Reclamation candidates, true-up, over-licensed]
```

| Layer | What it is | Who populates it |
|---|---|---|
| Content library | Vendor-neutral reference data (publishers, products, packages, PPNs, discovery maps, lifecycles, rules). See `SAM_Content_Library.md`, `SAM_Content_Service_and_Publisher_Packs.md` | Platform (CDS download jobs). Builder never writes it |
| Installs | What is installed where. See `SAM_Discovery_Sources_and_Installs.md` | A feed (Discovery, SCCM, IRE REST, SG connectors). Raw values only |
| Discovery models | De-duplicated name buckets | Platform business rule at install insert |
| Normalization | Maps raw strings to content library product/publisher/version. See `SAM_Normalization_and_Software_Models.md` | Platform jobs and rules |
| Software models + entitlements | What you own and the rule for which installs it covers | User input (or auto-created) |
| Reconciliation + reclamation | Compliance position, savings | Platform (weekly job or Run reconciliation). See `SAM_Reconciliation_Position_Chain.md` |

## 2. Features (from c_SAMOverview)

Dashboards (Performance Analytics, classic and workspace), Licensing (models, entitlements, PPN lookup, metrics, discovery maps, client access, import), Discovery and normalization, Reconciliation (grouping, remediation), Optimization (reclamation, usage, procurement link, CSD for automated uninstall), Downgrade rights. UI: the **Software Asset Workspace** is primary; the classic UI has "limited support" from Australia and keeps some menus (Administration: custom products, custom part numbers, custom license metrics, pattern normalization rules, reclamation rules, job results, content service setup, properties, revert customizations; SaaS License profiles; SAP).

## 3. Administration tables and records

| Table | Label | Parent | Notes (target-instance count 2026-10-28) |
|---|---|---|---|
| `asset_job_log` | Asset Job Log | none | 6,634. High-level import/job log shown under Administration > Job Results |
| `samp_job_log` | (SAM job log) | none | Read by jobs as a run guard (stuck "in progress" rows block jobs; see `rlwap4_sam_baseline.md`) |
| `samp_import_file` | Samp Import File | none | 0. One row per file in a Manage Software Library import |
| `sam_content_audit` | Sam Content Audit | `asset_content_audit` | 43,537. Audit trail of content-library changes; platform-written |
| `cds_client_schedule` | Data Services: Download Schedule | `sysauto` | 65. The "Download Software Content: ..." jobs; first run is a full pull, then twice weekly deltas |
| `samp_published_products` | Published Products | none | 0. Fields `publisher` (ref `samp_sw_publisher`, read-only), `product` (ref `samp_sw_product`, read-only). Only used if property `com.snc.samp.manage.published.products` = true (false on the target instance) |
| `samp_pinned_user_publisher` | Pinned User Publisher | none | 0. Per-user pin of publisher cards on License usage; written by the UI, never seed |

**Properties** (Administration > Properties; the Configuration Console wraps the same). Already tabulated in `rlwap4_sam_baseline.md`; additions from the doc and the target instance reads:

| Property | The target instance | Effect |
|---|---|---|
| `com.snc.samp.manage.published.products` | false | When true, a "Published" filter appears on Overview/License usage and reports show only published products (phase-wise rollout). Reconcile after changing |
| `com.snc.samp.enable.ml_normalization` | unset | Docs say default on; ML normalization needs plugin `com.sn_sam_ml_normalization` (not in the target instance inventory, UNVERIFIED) |
| `com.snc.samp.ire.datasource.integration` | true (set 2026-10-28, script 46) | Must be true for third-party (IRE) feeds to trigger the SAM scheduled jobs |
| `com.snc.samp.auto_accept_normalization_suggestion` | true | Auto-accepts a suggestion identical to the manual normalization |
| `sn_sam_workspace.sam_license_operations_list_count` | 5000000 | Cap on the record count shown in License operations lists |
| `glide.samp.spend_detection_opt_in.enabled` | unset | Hides/shows the Spend Detection opt-in toggle |
| `com.snc.samp.recon.group`, `.subgroup` | none | Reconciliation grouping (Company, Cost Center, Country, Department, Region); must differ unless None |

## 4. Install and configure path (Product Hub, Configuration Console)

Product Hub (Admin Home > Software Asset Management tile; roles `sn_ia_config.ia_admin` / `ia_user`) and the **Configuration Console** (needs app `sn_samp_admin` "SAM Admin Experience", roles `sam_admin` + `sn_ia_config.ia_user`) are documented as **Australia Patch 7+**. `sn_samp_admin` is not in the target instance's plugin inventory, so neither exists on the target instance (inferred, UNVERIFIED in the UI). Console categories: Software foundations (Override customizations, Content job progress, Content Service setup, Properties, Otto skills, Migrate software installations), Governance (Scheduled jobs, Groups, Users), Data management (SSO, Direct connection). Rlwap4 equivalent: classic Administration modules and the Success portal.

DOC CORRECTION to flag: the docs say "Migrate software installations" copies installs into `samp_m2m_candidate_install`. On the target instance that table (label "Software Installations", 21 rows) has a **mandatory read-only reference to `samp_sw_reclamation_candidate`** plus `software_install`, `installed_on`, `product`, `publisher`, `software_model`: it is the **removal-candidate-to-install link table** (21 rows = the 21 candidates from `rlwap4_sam_baseline.md`), not a migration target. The classic migrate action (`t_MigrateSWInstalls`) copies `cmdb_software_instance` rows into `cmdb_sam_sw_install` (UNVERIFIED on rlwap4).

## 5. Success portal, maturity, value builder, health check

| Table | Label | Parent | Rows | Notes |
|---|---|---|---|---|
| `samp_success_goal` | SAM Success Goal | `success_goal` | 0 | User input: sam_admin creates from Success portal > Create success goal; savings tracked on completion. Emails go to owner/group |
| `samp_success_activity` | SAM Success Activity | `success_activity` | 0 | User input (sam_admin or sam_user); appears under License operations > Success activities |
| `samp_maturity_content` | SAM Maturity Content | `maturity_content` (sn_itam_common) | 25 | Shipped catalog of Crawl / Walk / Run items |
| `samp_maturity_item` | SAM Maturity Item | `maturity_item` | 0 | Per-instance state of a content item (state New / Work in Progress / Closed Complete / Closed Skipped; maturity level and suggested level). Created when the Success portal initializes (UNVERIFIED trigger) |
| `samp_sp_value_builder` | Software value builder task content | none | 58 | Shipped template library |
| `samp_sp_vb_task` | SAM Value Builder Task | `task` | 52 | Tasks "created automatically" per the docs; recommends upgrades, publisher packs, integrations. 52 already exist on the target instance |
| `samp_m2m_maturity_vb_task` | SAM Maturity Value Builder Tasks | none | 0 | Links maturity items to VB tasks |

Maturity stages: Crawl (healthy CMDB, discovery, roles; end-user computing or SaaS), Walk (automate, datacenter/BYOL), Run (standardised, automated, rightsizing). Item types: Process, End user, SaaS, Data center, Cloud.

Health check: Store app `sn_itam_health_chk` (3.0.5 on the target instance). Weekly job "SAM - Trigger Full Scan" runs KPI categories shipped by the content service; manual Execute Scan in Success portal > Health check; results in Scan Result > Scan Findings with task creation. Checks: SQL Server, Windows Server, Oracle DB, Java, WebLogic, Microsoft 365, General. Tables not enumerated (UNVERIFIED).

Quick start tests (`quick-tests-sam`): regression scripts per feature (PPN swap, Oracle PaaS BYOL, lifecycle on model, BYOL, CIS suites, per core MS cluster) that need demo data and publisher plugins; useful as a catalog of what demo data a publisher feature needs.

## 6. Software Asset Workspace screens

Per docs: Software asset overview (landing), License usage (Publishers tab, Publisher details with Product Results, Software Model Results, License Metric Results, Removal candidates, Entitlements, Product install analysis; node map under Products with installs > License usage), License operations (Licensing, Administration, Reclamation, Contract, Discovery, Content, SAM Implementation, SaaS lists), Software asset analytics (SaaS, Discovered inventory, Optimization and savings, Lifecycle management, Cloud cost simulator, Engineering licence, Normalization and content), Success portal, Renewals calendar, Overlapping usage, Content lookup (Store app `sn_itam_contlookup` 4.1.1 on the target instance).

Verified on rlwap4 by config read (NOT by browser): scope `sn_sam_workspace`, app config "Software Asset Workspace App Config" (sys_id `d687b448077020106986e7430ad300e8`, landing path `home`) has 90 `sys_ux_app_route` rows. Route types: home (Software Asset Landing Page), overview, publishers, publisheroverviewresults, reconciliation, run-reconciliation (modal), licenseworkbench, operations ("Operations+License Setup"), reports, list-report, list, record, simplelist, removal-candidates, contracts, contract-analysis, renewal-calendar, successportal, value-builder, sam-maturity, health-check (+ modal), explanation, analytics, discovered-inventory, optimization, lifecycle-management (+ playbooks/modals), normalization-and-content-service, saas-overview, saas-playbook, saas-integration-popup, saas-domain-picker, overlapping-usage, overlapping-application, application-feature-usage, cloud-cost-simulator, cluster-360, suite-components, duplicate-sm-list, review-import-errors, elp-grouping, install-consumption-journey-map, new-entitlement-modal, create-model, software-catalog-modal, catalogsam, copyallocations, playbook, sam-guided-setups, sam-guided-setup, guided-setup-modal, product-setups, software-asset-management-foundation, itam-content-list-page / contentlookup (content lookup), cmdb-advisor-* (CMDB Advisor KPI pages), sam-asset-assist, ai-specialist-setup-page ("Setup - SAM operations AI specialist"), mra, kpi-details, confirmation-modal, page-not-found.

**Playwright check blocked:** on 2026-10-28 the CDP browser on port 9222 had no open pages and a fresh page to `/now/.../home` landed on "Log in | ServiceNow". The session needs the user to sign in (MFA); I did not attempt credentials. The exact URL slug of the workspace (guesses `/now/sam-workspace/home`, `/now/software-asset-workspace/home`, `/now/sam/home` all hit the login) and what each screen shows remain UNVERIFIED. Re-run after the user signs in; open it from the Workspaces menu and read the URL.

## 7. Roles

| Role | Contains (per docs; target-instance containment in `rlwap4_sam_baseline.md`) | Used for |
|---|---|---|
| `sam_admin` | sam_user, sam_spend_import, asset, model_manager, contract_manager (the target instance adds procurement_user, scan_user, sam_integrator, sn_cmdb_advisor.scope_editor, sn_help_setup_admin) | Import entitlements, reclamation and pattern rules, content service setup, accept/reject normalization and PPN suggestions, success goals, publish products, custom products |
| `sam_user` | pa_viewer, cmdb_read, report_user, sn_remote_dir_sync.reader | Everything except admin: view results, run health check, create success activities, view/manually normalize, create models (with model_manager) |
| `sam_developer` | sam_admin | Script/REST work: third-party discovery config, delete installs via API |
| `sam_integrator` | sam_user, connection_admin, flow_operator | SaaS integration profiles. Can see OAuth registry across domains: assign with care |
| `sam_spend_import` | pa_viewer | Spend Detection import |
| `model_manager` | | Create/view software models only; Product Catalog > Software Models |
| `cds_client_admin` | | Content job progress page |
| `sam_manager` | UNVERIFIED | Named in view-install-usage; not in the roles table |
| `file_normalization_admin` | | File signature normalization data |

## 8. Domain separation

Support level Enhanced (data and process separation from Paris). Needs `com.glide.domain.msp_extensions.installer`, PA Domain Support, SAM Professional. Content (CDS) data must sit in the **global** domain. Reconciliation and normalization settings are per domain (domain-specific application properties: `com.snc.samp.manage.published.products`, Oracle recon level, auto-accept suggestion); software lifecycle reports are generated at the domain level where compliance reporting is set (domain-sep-sam-lifecycle). Third-party IRE payloads stamp the domain of the calling user; send from the CI's own domain. Debug logs: property `asset.log_level`. The target instance uses no domain separation (UNVERIFIED but nothing in notes).

## Demo-data levers

- Builder-created: entitlements, software models (or let PPN create them), installs through a feed stand-in (see installs doc), reclamation rules, success goals/activities if the Success portal is to be shown, contracts.
- Platform-produced: content library, normalization, discovery models, results, job logs, VB tasks, maturity items, health-check findings, content audit.
- To make screens non-empty: reconciliation must have run after installs and entitlements exist (License usage/Overview read `samp_product_result`); Overview widgets refresh on each new result. Success portal widgets stay empty without `samp_success_goal` rows (0 today). Published filter does nothing while `manage.published.products` is false.
- Do not seed `samp_pinned_user_publisher`, `samp_import_file`, `sam_content_audit`, `asset_job_log`.
