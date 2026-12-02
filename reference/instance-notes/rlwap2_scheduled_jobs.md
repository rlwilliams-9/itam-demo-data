# rlwap2 ITAM Scheduled Jobs

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see rlwap2_plugin_inventory.md | Verified: 2026-10-21

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

**Incomplete for SAM:** this list was filtered by scope and misses about 50 SAM jobs that live in the global scope and a few other scopes (e.g. normalization, licensing data, reclamation, SAP and Citrix). They are covered in `rlwap2_job_summaries.md` (SAM section). Find SAM jobs by name (`STARTSWITH SAM`) as well as by scope.

Source: `sysauto` (and child classes) filtered to ITAM/HAM/SAM scopes. 151 jobs, all active at time of survey. Last-run times were not captured; the content-download jobs (`cds_client_schedule`) pull from the content library and are on-demand or weekly.

Run type is the `run_type` field. Class is `sys_class_name`: `sysauto_script` = scripted job, `sysauto_pa` = Performance Analytics collection, `cds_client_schedule` = content library download, `scheduled_import_set` = import.

## sn_hamp (22)

| Job | Class | Run type |
|---|---|---|
| HAM - Apply latest content changes | sysauto_script | weekly |
| HAM - Content Upload | sysauto_script | daily |
| HAM - Daily Job | sysauto_script | daily |
| HAM - Handle SKU change | sysauto_script | daily |
| HAM - Hardware Lifecycles | sysauto_script | weekly |
| HAM - Hardware Normalization | sysauto_script | daily |
| HAM - Loaner Asset Order Allocations | sysauto_script | periodically |
| HAM - Populate Licensing Data | sysauto_script | daily |
| HAM - Populate Licensing Data (Weekly) | sysauto_script | weekly |
| HAM - Sync TRM information | sysauto_script | daily |
| HAM - Update exclusion for custom category assets | sysauto_script | daily |
| HAMP - Content File Manager | sysauto_script | on_demand |
| Purge Asset Audits More Than Year Old or with More Than 10k Assets | sysauto_script | monthly |
| [PA HAM] Daily collection job | sysauto_pa | daily |
| Download Hardware Content: Approximated Lifecycle | cds_client_schedule | on_demand |
| Download Hardware Content: Device type | cds_client_schedule | on_demand |
| Download Hardware Content: Hardware Maturity Item | cds_client_schedule | on_demand |
| Download Hardware Content: Lifecycle | cds_client_schedule | on_demand |
| Download Hardware Content: Manufacturer | cds_client_schedule | on_demand |
| Download Hardware Content: Map | cds_client_schedule | on_demand |
| Download Hardware Content: Product | cds_client_schedule | on_demand |
| Download Hardware Content: Product model | cds_client_schedule | on_demand |

## sn_eam (25) and sn_ent (1)

Added 2026-10-22. Full detail in `rlwap2_job_summaries.md` (EAM section). No jobs exist in `sn_eamfam`, `sn_eamhc`, `sn_ai_eam_adv` or `sn_eam_now_assist`.

| Job | Class | Run type |
|---|---|---|
| EAM - Daily Job | sysauto_script | daily |
| EAM - Enterprise Normalization | sysauto_script | daily |
| EAM - Content Upload | sysauto_script | daily |
| EAM - Loaner Asset Order Allocations | sysauto_script | daily |
| EAM Populate Licensing Data | sysauto_script | daily |
| EAM User Check | sysauto_script | daily |
| EAM: Important Action Eval - Daily | sysauto_script | daily |
| EAM - Enterprise Lifecycles | sysauto_script | weekly |
| EAM - Apply latest content changes | sysauto_script | weekly |
| EAM - Calculate Asset Refresh Eligibility | sysauto_script | weekly |
| EAM Bulk Import - Upload File / Transform Model / Transform Asset (3) | sysauto_script | on_demand |
| EAM Classification Import - Upload File / Transform (2) | sysauto_script | on_demand |
| EAM - Update model risk values to asset | sysauto_script | on_demand |
| EAM - Content File Manager | sysauto_script | on_demand |
| EAM - Load demo data (inactive) | sysauto_script | periodically |
| Embed multimedia tab (inactive) | sysauto_script | periodically |
| Download Enterprise Content: Manufacturer, Model Type, Product Model, Model Library, Map, Lifecycle (6) | cds_client_schedule | weekly |
| Migrate AI System Product Model data (`sn_ent`) | sysauto_script | on_demand |

## sn_itam_common (38)

| Job | Class | Run type |
|---|---|---|
| AM Exec Dashboard Score Collector | sysauto_pa | on_demand |
| Asset Common Expesense lines for Historical tasks | sysauto_script | on_demand |
| Asset Management - Populate KPI aggregate table | sysauto_script | daily |
| Asset Service Import - Transform | sysauto_script | on_demand |
| Asset Service Import - Upload | sysauto_script | on_demand |
| Asset availability data collection | sysauto_pa | weekly |
| Asset performance - Map schedule policies | sysauto_script | weekly |
| CI to asset sync | sysauto_script | daily |
| Calculate asset performance KPIs | sysauto_script | weekly |
| Calculate availability for historical data | sysauto_script | on_demand |
| Download Asset Warranty Information - Lenovo | sysauto_script | weekly |
| Firmware - Apply latest content changes | sysauto_script | weekly |
| Firmware - Content File Manager | sysauto_script | on_demand |
| Firmware - Content Upload | sysauto_script | weekly |
| Firmware - Daily Job | sysauto_script | daily |
| Firmware - Generate Lifecycles | sysauto_script | weekly |
| Firmware Normalization | sysauto_script | daily |
| ITAM Common - Asset attestation daily job | sysauto_script | daily |
| ITAM Common - Import Vendor Data | sysauto_script | on_demand |
| ITAM Common - Shipment Import | sysauto_script | on_demand |
| ITAM Common - Update Average Assets TCO for Models | sysauto_script | monthly |
| ITAM Common - Update Offline TCO Reports | sysauto_script | daily |
| ITAM: Process integration profiles and stale shipments | sysauto_script | daily |
| Populate model and stockroom data | sysauto_script | daily |
| RFID Asset Mapping Job | sysauto_script | daily |
| Seed model categories for KPI Opt in | sysauto_script | on_demand |
| TCO Upgrade for Enterprise Assets | sysauto_script | on_demand |
| TCO Upgrade for hardware Assets | sysauto_script | on_demand |
| [Asset common]Weekly collection job | sysauto_pa | weekly |
| Download Asset Management Common Content: Lifecycle code | cds_client_schedule | weekly |
| Download Firmware Content:  Product Classification | cds_client_schedule | weekly |
| Download Firmware Content: CPE Mapping | cds_client_schedule | weekly |
| Download Firmware Content: Lifecycle | cds_client_schedule | weekly |
| Download Firmware Content: Normalization Map | cds_client_schedule | weekly |
| Download Firmware Content: Product | cds_client_schedule | weekly |
| Download Firmware Content: Publisher | cds_client_schedule | weekly |
| Download Firmware Content: Version | cds_client_schedule | weekly |
| Download ITAM content: ECCN | cds_client_schedule | periodically |

## sn_itam_contlookup (7)

| Job | Class | Run type |
|---|---|---|
| [Content Library] Content version breakdown collection | sysauto_script | periodically |
| [Content Library] HAM - Historical Data Collection for past One Year | sysauto_pa | on_demand |
| [Content Library] HAM - Historical Data Collection for past Three Months | sysauto_pa | on_demand |
| [Content Library] Monthly Content Trend Data Collection | sysauto_pa | monthly |
| [Content Library] SAM - Historical Data Collection for past One Year | sysauto_pa | on_demand |
| [Content Library] SAM - Historical Data Collection for past Three Months | sysauto_pa | on_demand |
| [Content Library] Weekly Content Count Data collection | sysauto_pa | on_demand |

## sn_itam_health_chk (1)

| Job | Class | Run type |
|---|---|---|
| SAM - Trigger Full Scan | sysauto_script | weekly |

## sn_itam_recomm (1)

| Job | Class | Run type |
|---|---|---|
| ITAM: Important Action Eval - Daily | sysauto_script | daily |

## sn_itam_samp (15)

| Job | Class | Run type |
|---|---|---|
| Add custom grouping field for ELP grouping | sysauto_script | on_demand |
| SAM - Deduplicate Install Table | sysauto_script | daily |
| SAM - Generate BYOL Savings Report | sysauto_script | weekly |
| SAM - Generate Microsoft Infra Licensing Report | sysauto_script | weekly |
| SAM - Generate Software Lifecycle Report | sysauto_script | weekly |
| SAM - Generate Windows SQL Infra Report | sysauto_script | weekly |
| SAM - Generate software component model | sysauto_script | on_demand |
| SAM - Match Vulnerable Software to Discovery Models | sysauto_script | weekly |
| SAM - Populate Custom Lifecycle Staging Records | sysauto_script | on_demand |
| SAM - Software License Reconciliation | sysauto_script | weekly |
| SAM - Stamp Cloud Installs | sysauto_script | weekly |
| SAM - Sync group allocations | sysauto_script | weekly |
| Download Software Content: Software ECCN Map | cds_client_schedule | on_demand |
| Download Software Content: Software Versions Rank | cds_client_schedule | on_demand |
| Download Software content: CPE Normalization Mapping | cds_client_schedule | on_demand |

## sn_sam_ml_norm (1)

| Job | Class | Run type |
|---|---|---|
| SAM - Normalize discovery models using machine learning | sysauto_script | on_demand |

## sn_sam_saas_int (18)

| Job | Class | Run type |
|---|---|---|
| DEX - Application Usage Data Pull | sysauto_script | daily |
| Import All Contract Workspaces | scheduled_import_set | parent |
| Import Number of Users Creating Projects | scheduled_import_set | parent |
| Import SPM Project Report | scheduled_import_set | parent |
| Import Sourcing - User Names and Permissions | scheduled_import_set | once |
| SAM - Clean up feature usage table | sysauto_script | weekly |
| SAM - Collect Microsoft 365 Usage | sysauto_script | daily |
| SAM - Collect Microsoft Purchased Subscription Details | sysauto_script | on_demand |
| SAM - Create New Reclamation Candidates for Office 365 Integration | sysauto_script | weekly |
| SAM - Import Adobe User Subscriptions | sysauto_script | weekly |
| SAM - Import M365 User Subscriptions | sysauto_script | weekly |
| SAM - Microsoft 365 Daily Job | sysauto_pa | daily |
| SAM - Optimize Adobe Subscriptions | sysauto_script | monthly |
| SAM Saas Integration Data Collection | sysauto_pa | monthly |
| Download Software Content: Publisher Integration Map | cds_client_schedule | on_demand |
| Download Software Content: Subscription Integrations | cds_client_schedule | on_demand |
| Download Software Content: Subscription Product Definition | cds_client_schedule | on_demand |
| Download Software content: SaaS Event Mapping | cds_client_schedule | on_demand |

## sn_sam_spend (6)

| Job | Class | Run type |
|---|---|---|
| SAM - Delete Spend Transactions | sysauto_script | on_demand |
| SAM - Import Spend Transactions | sysauto_script | on_demand |
| SAM - Label Spend Transactions | sysauto_script | daily |
| SAM - Label Unnormalized Spend Transactions | sysauto_script | weekly |
| SAM - Spend-Populate Overlapping Software Summary | sysauto_script | on_demand |
| [PA SAM] Conditionally update Spend detection graph collection | sysauto_script | daily |

## sn_sam_workspace (7)

| Job | Class | Run type |
|---|---|---|
| SAM - Fetch Workspace Activity Center Items | sysauto_script | daily |
| SAM - Software Estate Weekly Job | sysauto_pa | on_demand |
| SAM - Software Estate Weekly PA Job | sysauto_script | weekly |
| SAM - Update value builder usage | sysauto_script | daily |
| SAM - Value builder content handler | sysauto_script | daily |
| Download Content: Software Maturity Item | cds_client_schedule | on_demand |
| Download Content: Software value builder task content | cds_client_schedule | on_demand |

## sn_samp (23)

| Job | Class | Run type |
|---|---|---|
| SAM - Identifying New Reclamation Candidates | sysauto_script | monthly |
| SAM - Software Asset Management Premium Content Upload | sysauto_script | daily |
| SAM - Updating Existing Reclamation Candidates | sysauto_script | weekly |
| Download Content: Software Lifecycle Code | cds_client_schedule | on_demand |
| Download Software Content : Suite Definitions | cds_client_schedule | on_demand |
| Download Software Content: Cloud Host Configurations | cds_client_schedule | on_demand |
| Download Software Content: Content Pattern Normalization Rule | cds_client_schedule | on_demand |
| Download Software Content: Discovered to Normalized Mapping | cds_client_schedule | on_demand |
| Download Software Content: Entitlement Definition | cds_client_schedule | on_demand |
| Download Software Content: Named User Type | cds_client_schedule | on_demand |
| Download Software Content: Package | cds_client_schedule | on_demand |
| Download Software Content: Package Map | cds_client_schedule | on_demand |
| Download Software Content: Price List | cds_client_schedule | on_demand |
| Download Software Content: Processor Name Mapping | cds_client_schedule | on_demand |
| Download Software Content: Product Category | cds_client_schedule | on_demand |
| Download Software Content: Product Definition | cds_client_schedule | on_demand |
| Download Software Content: Product Lifecycles | cds_client_schedule | on_demand |
| Download Software Content: Product Map | cds_client_schedule | on_demand |
| Download Software Content: Product Process | cds_client_schedule | on_demand |
| Download Software Content: Regex Normalization Rules | cds_client_schedule | on_demand |
| Download Software Content: SAP License Metrics | cds_client_schedule | on_demand |
| Download Software Content: Wide Net Map | cds_client_schedule | on_demand |
| Download Software content: Downgrade Rights | cds_client_schedule | on_demand |

## sn_samp_eng_app (2)

| Job | Class | Run type |
|---|---|---|
| SAM - Process Engineering App Usages | sysauto_script | on_demand |
| SAM - Process engineering software data | sysauto_script | on_demand |

## sn_samp_ibm (1)

| Job | Class | Run type |
|---|---|---|
| SAM - IBM Data Import | sysauto_script | weekly |

## sn_samp_ibm_lic (9)

| Job | Class | Run type |
|---|---|---|
| Populate vCores | sysauto_script | periodically |
| SAM - Audit IBM Usage | sysauto_script | on_demand |
| SAM - Calculate IBM Usage | sysauto_script | on_demand |
| SAM - Import IBM Usage Data From ILMT V2 | sysauto_script | weekly |
| SAM - Sync IBM Delta Table | sysauto_script | on_demand |
| SAM - Sync IBM Install to Classification | sysauto_script | daily |
| SAM - Transform IBM Classification Data | sysauto_script | on_demand |
| SAM - Update IBM PVU Mapping | sysauto_script | on_demand |
| Download Software Content: IBM PVU Map | cds_client_schedule | on_demand |

