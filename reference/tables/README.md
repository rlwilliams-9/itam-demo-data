# Table Reference Index

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22 (rlwap2; the docs listed as 2026-10-22 below were built from `sys_db_object` and `sys_dictionary` reads, sample rows and read-only counts)

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

## Layout

Table docs are split by product, plus one shared ITAM Common doc. The product docs are the source for each table. The older cross-domain inventory from the reference instance (generated on Patch 2, mostly `UNVERIFIED`) moved to `../instance-notes/rlwap2_Table_Schema_Reference.md` on 2026-12-02; use it only to find which tables exist.

Why split by product: builds, manifests and scripts are per product, and the overview (1,353 lines) cannot hold full field detail.

Why a shared doc: `alm_asset` is the root for HAM, SAM and EAM. EAM order and task tables extend `sn_itam_common_*` tables one-for-one. HAM does not: its disposal, RMA, refresh and reclaim tables are separate roots, and it touches the common layer only through five `asset_task` children.

Naming: flat files here, product prefix first (`HAM_`, `SAM_`, `CMDB_`, `EAM_`, `ITAM_Common_`), one table or tightly related group per file. Only `alm_license` and `alm_hardware` have full field references; everything else lists key fields.

## Docs

| Doc | Product | Covers |
|---|---|---|
| `CMDB_cmdb_ci_and_Classes.md` | CMDB | `cmdb_ci`, `cmdb_ci_computer`, `cmdb_ci_server`, `cmdb_ci_vm_instance` |
| `CMDB_Models.md` | CMDB | `cmdb_model`, hardware and software product models |
| `CMDB_Base_Data_Realism.md` | CMDB / SAM / HAM | Realistic targets for base (untagged) CIs: CPU/RAM profiles by class and make, OS by make, host environment and owner rules, what scripts 123-125 change (2026-11-17, target-instance dry runs) |
| `CMDB_Server_Reference_Profiles.md` | CMDB / SAM | Mock server profiles (hardware model + CI CPU, RAM, OS fields), which calculation each feeds, Discovery as source (2026-11-02, repo-derived, not live-read) |
| `CMDB_Relationships.md` | CMDB | `cmdb_rel_ci`, `cmdb_rel_type`, asset-to-CI storage |
| `CMDB_Reference_Data.md` | CMDB | `core_company`, location, department, cost center, `sys_user` |
| `HAM_alm_hardware_Table_Reference.md` | HAM | Full `alm_hardware` field reference |
| `HAM_Stockroom_and_Transfer.md` | HAM | Stockrooms, stock rules, transfer orders, shipments, audits; verified flow on the target instance 2026-10-27 |
| `HAM_Lifecycle_Refresh_Audit.md` | HAM | Model lifecycle, refresh, audit, reclaim, loaner |
| `HAM_RMA_and_Disposal.md` | HAM | RMA and disposal tables |
| `HAM_Hardware_Model_Normalization.md` | HAM / CMDB | Model normalization against the content library (verified 2026-10-20) |
| `alm_license_Table_Reference.md` | SAM | Full `alm_license` field reference |
| `SAM_Entitlement_Allocations.md` | SAM | `alm_entitlement` and its user, device, assigned children |
| `SAM_License_Metrics.md` | SAM | `samp_sw_license_metric`, metric groups |
| `SAM_Content_Library.md` | SAM | Publisher, product, package, product definition |
| `SAM_Windows_Server_Licensing.md` | SAM | SAM playbooks, Microsoft publisher pack, host/VM linkage and Windows Server reconciliation tables |
| `SAM_Overview_and_Administration.md` | SAM | Architecture, plugins, properties, roles, administration modules (the target instance is patch 5a: no Product Hub or Configuration Console) |
| `SAM_Content_Service_and_Publisher_Packs.md` | SAM | Content service, downloaded content, custom products, published products |
| `SAM_Discovery_Sources_and_Installs.md` | SAM | Install sources, dedup, discovery model statuses, how installs reach reconciliation, plus the `cmdb_sam_sw_install`, discovery model and name mapping field reference (merged 2026-10-29 with the former `SAM_Installs_and_Discovery.md`) |
| `SAM_Normalization_and_Software_Models.md` | SAM | Normalization, software models, suites, custom content |
| `SAM_Entitlement_Records.md` | SAM | `alm_license` rules and derived fields, license and agreement types, allocation tables, consumption rules, how many Per Core rights to buy (sized from the last reconciliation) |
| `SAM_License_Metric_Consumption.md` | SAM | How each metric type consumes installs, users, devices and resources; BYOL |
| `SAM_Reconciliation_Position_Chain.md` | SAM | License to position chain, result tables and their fields (merged 2026-10-29 with the former `SAM_Reconciliation_Results.md`), field derivations, true-up and over-licence maths, position report |
| `SAM_Contracts_Obligations.md` | SAM | Contracts, obligations (tables absent on the target instance), renewal calendar |
| `SAM_Reclamation_and_Usage.md` | SAM | Reclamation rules and candidates, states, savings, usage tables, mandatory flags (merged 2026-10-29 with the on-prem part of the former `SAM_Subscriptions_and_Usage.md`) |
| `SAM_Lifecycle_and_EOL.md` | SAM | Product lifecycle, calculated lifecycles, EOL request and risk |
| `SAM_Analytics_and_Dashboards.md` | SAM | Which tables each dashboard, KPI and tile reads |
| `SAM_CMDB_Success_Advisor.md` | SAM | CMDB workspace SAM advisor: what each tile counts, how to complete or stage the gaps |
| `SAM_doc_coverage.md` | SAM | Page-by-page coverage of the 473 ServiceNowDocs SAM pages (australia) against this repo: Documented / Partial / Gap per page, cluster totals, built status, open work (2026-11-06, title-term check, indicative) |
| `SAM_Spend_Demand_Offboarding_Optimization.md` | SAM | Spend detection, demand, offboarding, value builder (spend and demand plugins not installed on rlwap4) |
| `SAM_M365_Feed_and_Recommendations.md` | SAM | Microsoft 365 usage feed, jobs, tables, and how Low usage, Downgrade, Overlapping and Consolidate candidates are produced (2026-11-03, the target instance read-only; chart map UNVERIFIED) |
| `SAM_Server_CI_Data_Requirements.md` | SAM / CMDB | Which server CI fields each licence calculation reads (Windows Server, SQL, VMware, Oracle, IBM PVU, Red Hat), per server type, processor-name and core-factor lookup, advisor gap checks, rlwap4 state (2026-11-03, calculator source read; protected classes marked DOC) |
| `SAM_Overlapping_Usage.md` | SAM | Overlapping usage page: `samp_aggregated_saas_spend`, `SAMSaasAggregationUtil`, feature usage feed (2026-11-03, the target instance read-only) |
| `SAM_SaaS_Data_Model.md` | SAM | Integration, subscription, discovered user, usage summary, downgrade, user resolution (carries the subscription part of the former `SAM_Subscriptions_and_Usage.md`) |
| `SAM_SaaS_Microsoft365_Adobe_and_Integrations.md` | SAM | M365, Adobe, CrowdStrike, SSO, target-instance integration state |
| `SAM_Microsoft_Copilot_E7_Licensing.md` | SAM | Microsoft 365 Copilot, E7, Agent 365 licensing model (2026), Software Assurance and From SA impact, E7 suite definition and SKUs in the content library (2026-11-30) |
| `SAM_Publisher_Packs_Overview.md` | SAM | What a pack adds, activation, comparison of packs (demonstrable without integration or not) |
| `SAM_Publisher_Packs_Oracle.md` | SAM | Oracle pack: Database, options, management packs, WebLogic, Java; NUP and Per Processor inputs, metrics, demo levers |
| `SAM_Publisher_Packs_IBM.md` | SAM | IBM pack: PVU, RVU, VPC, user-based, Cloud Paks; tables, feeds, reconciliation |
| `SAM_Publisher_Packs_SAP.md` | SAM | SAP pack: tables, license types, feeds, optimization |
| `SAM_Publisher_Packs_Microsoft.md` | SAM | Microsoft server products pack: SQL Server, Hyper-V, optimization, reports |
| `SAM_Publisher_Packs_Other.md` | SAM | VMware, Red Hat, Citrix, engineering applications, virtualization adapters |
| `SAM_Software_Assurance.md` | SAM | Microsoft Software Assurance: the licensing concept, what it grants, and how SAM records and reconciles it |

SAM docs added 2026-10-28 (rlwap4, Australia patch 5a) from the public docs plus read-only instance checks. Counts drift because other builds ran on rlwap4 at the same time; re-read before relying on a number.

Target-instance restamp (2026-10-29): the older SAM table docs (`SAM_Content_Library`, `SAM_Entitlement_Allocations`, `SAM_License_Metrics`, `alm_license_Table_Reference`) were compared with the target instance's dictionary and carry the patch 5a stamp; each ends with a "Restamp notes" section listing what differs (counts, tables and fields absent on the target instance, corrected references). Three older docs were merged into their newer counterparts the same day, keeping all newer content and moving every older fact that was still true into a clearly marked section: `SAM_Reconciliation_Results` into `SAM_Reconciliation_Position_Chain`, `SAM_Installs_and_Discovery` into `SAM_Discovery_Sources_and_Installs`, `SAM_Subscriptions_and_Usage` into `SAM_Reclamation_and_Usage` and `SAM_SaaS_Data_Model`. `../instance-notes/rlwap2_Table_Schema_Reference.md` keeps its patch 5 stamp: only SAM table existence was checked on rlwap4 (178 of 202 present). Earlier target-instance facts (install and usage ACLs, `active` read-only default false, `instance_key` marker, result tables written by reconciliation, usage not reaching `samp_sw_usage`) are in `../instance-notes/rlwap4_sam_baseline.md` and `../../manifests/software-asset-management.md`.
| `EAM_Asset_Classes.md` | EAM | `sn_ent_asset` and subclasses, linear assets, facilities, asset groups |
| `EAM_Content_Library_and_Models.md` | EAM | `sn_eam_cd_*`, model lifecycle, imports |
| `EAM_Tasks_and_Orders.md` | EAM | `sn_eam_asset_task` hierarchy, EAM orders |
| `EAM_Maintenance_and_Condition.md` | EAM | Work order plans, service attributes, condition, risk, performance |
| `ITAM_Common_Orders_and_Tasks.md` | Shared | `sn_itam_common_*` orders, lines, tasks and who extends them |
| `ITAM_Common_Contracts.md` | Shared (HAM, SAM, EAM) | `ast_contract` and its models, state and substate rules, `clm_m2m_contract_asset`, renewal tables, what a contract changes on an asset (verified 2026-10-27, rlwap4) |
| `ITAM_Common_Rate_Cards_and_Expenses.md` | Shared | `fm_rate_card` family, `fm_contract_rate_card`, `clm_m2m_rate_card_asset`, `fm_expense_line`, TCO fields, how `FMCostProcessor` and the daily job produce lines (verified 2026-10-27, rlwap4) |
| `ITAM_Common_Currency_Display.md` | Shared (HAM, SAM, EAM) | Why currency fields show 4 decimals and how to make the platform round to the nearest penny (`glide.currency_price.use_all_fraction_digits` = false); display only, never write rounded costs (verified 2026-11-30, REST reads) |
| `ITAM_Common_Service_Catalog_Items.md` | Shared (HAM, SAM) | `sc_cat_item`, `pc_product_cat_item`, `pc_hardware_cat_item`, `pc_software_cat_item`: what makes an item fulfillable by HAM or SAM (model, flow), variable sets and catalog client scripts, ordering as an employee on the portal (verified 2026-12-02, rlwap4) |
| `../relationships/CMDB_Asset_Reconciliation_Data_Quality.md` | CMDB / HAM | Asset-to-CI link problems and write rules |
| `../relationships/job_to_table_map.md` | HAM, SAM, ITAM Common | Which jobs write which tables |
| `../relationships/Contract_Asset_Cost_Chain.md` | HAM, ITAM Common | How a contract, its coverage, its rate card, expense lines and asset TCO connect; contract state path; build order |
| `../instance-notes/rlwap4_contract_notes.md` | HAM, ITAM Common | What was learned building contracts on the target instance: REST limits, server-side route, approval path, processing |
| `../flows/README.md` | HAM, SAM, EAM, ITAM Common | How flows start and what they produce (index of per-product flow docs) |

## Older docs: corrections made 2026-10-22

Checked against rlwap2 and fixed in place:
- `../instance-notes/rlwap2_Table_Schema_Reference.md` sec. 6.1 listed `name` as required on `alm_asset`. `alm_asset` has no `name` column; required fields are `model_category`, `model`, `quantity`. Corrected.
- `alm_license_Table_Reference.md` listed `u_purchase_type` as inherited from `alm_asset`. It is defined on `alm_license`; only `u_eligible_for_a_new_laptop` is on `alm_asset`. Corrected.
- `alm_license_Table_Reference.md` showed `cmdb` as the parent of `alm_asset`. `alm_asset` is a root table. Corrected.

Both older docs now carry the repo version stamp, marked partial. Only the items named in their headers and status notes were re-verified; the rest is UNVERIFIED against patch 5.

## Names that look right but do not exist (traps)

Seen in third-party ITAM material and checked absent on the target instance on 2026-10-26 (`sys_db_object`, `sys_dictionary`, `sys_properties`). A script that uses them fails or writes nothing.

| Wrong name | Real name or fact |
|---|---|
| `configuration_item` as the asset-to-CI link | `alm_asset.ci` and `cmdb_ci.asset` (`configuration_item` exists only on `cmdb_rel_asset_ci`) |
| String `install_status` values (`in_stock`, `in_use`) | Integers: 1 In use, 2 On order, 3 In maintenance, 6 In stock, 7 Retired, 8 Missing, 9 In transit, 10 Consumed, 11 Build. Hardware CIs also use `hardware_status` / `hardware_substatus` |
| `disposed`, `pre_allocated` as states | They are substates |
| `retired_date` | `retirement_date` (scheduled) and `retired` (actual); assignment date is `assigned` |
| `samp_software_model`, `samp_publisher`, `samp_m_license_position`, `samp_license_allocation`, `sam_sw_reclaim_candidate`, `samp_sw_removal_candidate`, `cmdb_sam_sw_suite_mbr`, `samp_sw_install` | `cmdb_software_product_model`, `samp_sw_publisher`, `samp_license_metric_result`, `alm_entitlement`, `samp_sw_reclamation_candidate`, `cmdb_sam_sw_install` |
| `eam_work_order`, `cmdb_hardware`, `alm_asset_reservation`, `alm_asset_attestation`, `alm_stockroom_model`, `cmdb_data_source` | EAM uses `sn_eam_*`, `sn_ent_*`, `wm_order`; stockroom models are `alm_m2m_stockroom_model`; attestation is `sn_itam_common_asset_attestation` |
| Entitlement mandatory fields `rights`, `license_type`, `cost` in cents | `purchased_rights` and `product_type` (see `alm_license_Table_Reference.md`) |
| Properties `glide.asset.auto_create_ci`, `auto_update_ci`, `enable_ci_sync`, `glide.cmdb.ire.*`, any `glide.ham.*`, `sam.*`, `sampro.*`, `eam.*` | Only `glide.asset.create_ci_with_ire` and `glide.asset.procurement.sourcing.local_stock_transfer` exist (see `CMDB_cmdb_ci_and_Classes.md`) |
| Plugin ids `com.snc.ham.pro`, `com.snc.samp.*` | Scopes `sn_hamp`, `sn_itam_common`, `sn_samp`, `sn_itam_samp`, `sn_sam_saas`, `sn_eam`, `sn_ent` |
| Roles `asset_admin`, `sam_manager`, `cmdb_admin`, `sn.aia_admin`, `sn_hamp.hardware_asset_manager` | See `../instance-notes/rlwap4_roles.md` |

A CI is created on asset insert by the business rule "Create CI on insert" (`AssetandCI.canCreateCIForAsset`), not only when the asset is deployed, and it ignores a pre-set `ci` (see `../relationships/CMDB_Asset_Reconciliation_Data_Quality.md`).

## Still open

- Manifests and scripts now exist for HAM (`manifests/hardware-asset-management.md`, scripts 01 to 10); these docs were their inputs. The two contract docs above were written from the target instance reads and the live builds, unlike the older docs here that were read on rlwap2.
- Open `UNVERIFIED` items are marked inside each doc (about 130 across the set). Biggest gaps: choice values, flow-enforced mandatory rules, which jobs write the SAM result tables, `cmdb_rel_asset_ci` meaning, EAM linear segment link field, and about 20 `sn_ent_asset` rows not accounted for by its subclasses.
- EAM jobs inventoried 2026-10-22 in `reference/instance-notes/rlwap2_job_summaries.md` (EAM section). Script includes, run history, flows, business rule counts and Now Assist content are covered there; flow and business-rule internals and `EAMEnterpriseNormalization` are unread.
- The four `sn_eam_cd_custom_*` tables and the work order plan tables are empty, so an EAM build must create that data itself.
- Each new doc: version stamp at top, `UNVERIFIED` on anything not read from the instance, Mermaid for relationships. Update this index when adding a doc.
