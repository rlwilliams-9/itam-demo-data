# SAM publisher packs: what a pack is, how it is activated, what feeds it, and the comparison table

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.snc.samp.oracle, com.snc.samp.microsoft, com.sn_samp_ibm, com.sn_samp_sap, com.sn_samp_vmware, com.sn_samp_citrix, com.sn_samp_adobe all Active; sn_samp_ibm_lic 6.0.7; sn_itam_samp 4.1.7 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Sources: public Australia docs (software-asset-management folder) plus read-only reads on rlwap4 (confirmed before use): `GlideRecord`/`GlideAggregate` through a background-script read, results read from `syslog`; no record was written or created. `UNVERIFIED` marks anything not read on the instance. Per-pack detail: `SAM_Publisher_Packs_Oracle.md`, `SAM_Publisher_Packs_IBM.md`, `SAM_Publisher_Packs_SAP.md`, `SAM_Publisher_Packs_Microsoft.md`, `SAM_Publisher_Packs_Other.md` (VMware, Red Hat, Citrix, engineering, virtualization). Windows Server specifics stay in `SAM_Windows_Server_Licensing.md`.

## 1. What a publisher pack is

A pack is a plugin (sometimes plus a Store app) that adds publisher-specific content and calculators on top of the one common reconciliation engine. It does not add a second engine. A pack contributes:

| Layer | What it adds | Where it lives (verified on rlwap4 unless marked) |
|---|---|---|
| Metric group + license metrics | Rows in `samp_sw_metric_group` and `samp_sw_license_metric` (a metric can belong to several groups) | Groups present: Common, Microsoft, Oracle, IBM, SAP, Adobe, Citrix, VMware, Red Hat, ... (see section 3) |
| Default metric attributes | Rules as data: `samp_sw_default_metric_attribute` (`license_metric`, `metric_group`, `attribute`, `attribute_value`, `attribute_value_is_unlimited`, `description`). Per-model overrides go in `samp_sw_metric_attribute` | Oracle, IBM, Citrix, VMware, Red Hat rows read (section 4) |
| Input tables | Pack-owned tables that hold discovered/imported facts (hosts, option usage, license keys, users, ILMT peaks) | Per-pack docs |
| Calculators | Script includes registered through `samp_license_calculator_registry` (5 registrars on the target instance: `sn_itam_samp.samsLicenseCalculatorRegistrar`, `samStoreLicenseCalculatorRegistrar`, `sampLicenseCalculatorRegistrar`, `sn_samp_ibm_lic.ibmLicenseCalculatorRegistrar`, `sn_sam_saas_int.saasLicenseCalculatorRegistrar`). Which registrar covers Oracle, Citrix, VMware, Red Hat, SAP is `UNVERIFIED` (bodies are protected) | Registry table |
| Result and report tables | Generic: `samp_license_metric_result`, `samp_product_result`, `samp_licenses_required(_by)`, `samp_entitlement_result`, `samp_remediation_result`. Pack-specific: `samp_ms_infra_lic_report`, `samp_win_sql_infra_report`, `samp_ms_optimization_report`, `samp_license_optimization_summary` (Red Hat), `samp_oracle_options` (option usage + reconciliation links) | Mostly empty on the target instance |
| Content downloads | Content Service jobs: "Download Software Content: Licensable Oracle Options", "SAP License Metrics", "IBM PVU Map" (all active) | `samp_oracle_option_set` 33, `samp_sap_license_metric` 1,423, `ibm_pvu_map` 50, `samp_processor_factor_map` 47, `samp_processor_map` 71 |
| Scheduled jobs | Pack jobs (section 5) | `sysauto` |
| UI | Publisher overview pages, "Publisher optimizations", dashboards, module groups (SAP Compliance and Optimization, ILMT, IBM ASP) | Workspace |

Per-metric rules (for example Oracle NUP minimums, VMware 16 cores per processor floor, Red Hat 2 sockets per right) are mostly **data in `samp_sw_default_metric_attribute`**, not code. The core factor tables (`samp_processor_map` -> `samp_processor_factor_map`: `oracle_core_factor`, `microsoft_core_factor`) are also content.

## 2. How a pack is activated

1. **Plugin activation.** The docs say to request the plugin from ServiceNow ("Request Software Asset Management"). On the target instance all of Adobe, Citrix, IBM, Microsoft, Oracle, SAP, VMware are Active (GlidePluginManager read), as are `com.sn_samp_master_ws` (umbrella "activate all"), `com.snc.samp`, `com.snc.samp.core`, `com.snc.pa.samp`. `com.sn_samp_rhel` does not exist: **Red Hat Enterprise Linux support is inside the IBM plugin** (`com.sn_samp_ibm`).
2. **Store apps and companion plugins** (not part of the plugin): IBM License Compliance for SAM (`sn_samp_ibm_lic` 6.0.7, **installed** on the target instance), Data Collection for Oracle GLAS (**not installed**: no "Evaluate database option usage from Oracle GLAS data" job found), Engineering Applications (`sn_samp_eng_app`, **not installed**: no `samp_eng_app_*` table), CMDB CI Class Models, Discovery and Service Mapping Patterns, Anglepoint IBM Licensing, SAP ABAP transports (outside ServiceNow).
3. **Properties/switches.** target-instance values: `com.snc.samp.ire.datasource.integration` false (must be true for the "SAM - Software Asset Connections / Create Citrix ... / Update Software Usage" jobs to work on third-party feeds; payload docs for Oracle, VMware, Citrix say to enable it), `com.snc.samp.ibm.use_samp_ibm_licensing` false (true = ASP route instead of ILMT), `sn_samp_ibm_lic.ilmt_api_version` V1, `sn_samp_ibm_lic.default_region` americas, `com.snc.samp.oracle.reconlevel` cluster (docs: `esx`, `cluster`, `vcenter`), `com.snc.samp.oracle.hostaffinityenabled` false, `com.snc.samp.redhat.license.threshold` 3.2, `com.snc.samp.citrix.app.license.period` 90, `sn_itam_samp.windowserver.license.threshold` 4.59 (meaning `UNVERIFIED`).
4. **Visibility rules (docs):** the "Software Publisher Overviews" navigation appears only if at least one pack other than Adobe is active; each publisher tab appears when its own pack is active. In the workspace the publisher page is `/now/softwareasset/publisheroverviewresults/<publisher result sys_id>`.
5. **Pack utilization.** Guided-setup "value builder" tracks usage with `samp_sp_publisher_pack_utilization` (fields `value_builder_task`, `content`, `name`, `utilized`, `usage_details`; **0 rows** on the target instance, as is `samp_sp_apps_and_plugins`). Documented "usage found" criteria (`publisher-pack-criteria-usage`):

| Pack | Usage counts as found when rows exist in |
|---|---|
| Red Hat, IBM, Oracle, VMware | `cmdb_sam_sw_install` |
| Adobe | `cmdb_sam_sw_install`, `samp_sw_subscription` |
| Microsoft | `cmdb_sam_sw_install`, `samp_sw_subscription` |
| Citrix | `cmdb_sam_sw_install`, `samp_sw_client_access` |
| SAP | `samp_sap_system_user`, `samp_sap_sw_client_access` |

   The criteria are the cheapest statement of "what must exist for the pack to show something".

## 3. License metrics per metric group (rlwap4, `samp_sw_license_metric` via `metric_group`)

| Group | Metrics (name [value]) |
|---|---|
| Oracle | Named User Plus [named user plus for oracle]; Per Processor [per processor for oracle]; Employee [Employee for Oracle] |
| IBM | Authorized User; Authorized User Value Unit; Employee User Value Unit; External User Value Unit; Per Device; Per Named User; Per Processor; Per User; Processor Value Unit (PVU) [pvu sub capacity]; Resource Value Unit (RVU) [rvu full capacity]; plus (from the IBM License Compliance app) Events Per Second, Flows Per Minute, Order Lines, Resource Value Unit - Decimal Petabyte Managed. Docs also list Virtual Processor Core (VPC); not in the IBM group list read here (UNVERIFIED which group carries it) |
| SAP | Named User [named user for sap]; Engine Measurement; Digital Access; Full Usage Equivalent |
| Citrix | Concurrent User; Per Device; Per Processor; Per User; Per User/Device |
| VMware | Per Application Instance; Per Core (value shows null); Per Device; Per Named User; Per OSI; Per Processor |
| Red Hat | Per Core [per core for redhat]; Per Socket-pair [per socket pair for redhat] |
| Microsoft | Device CAL; Per Core; Per Core (with CAL); Per Device; Per Processor; Per User; Server (Per Instance); Server (Per Server); User CAL; User Subscription |

Names are not unique ("Per Core" exists for Microsoft, Red Hat, VMware): match on `value`. `samp_license_metric_config` (14 rows, `license_metric`, `display_name`, `metric_category`, `tier_calculation_mode`, `active`) holds volume/tier metrics (Storage Device, Flows Per Minute, Terabyte, Concurrent User, Token, Floating User, ...), used with the IBM License Compliance content.

An entitlement picks the pair `alm_license.metric_group` + `alm_license.license_metric`, plus `agreement_type` (Oracle: Generic/ULA; Red Hat: Generic/ELA) and, for pack metrics, `rights_per_license_pack` x `number_of_packs` (Red Hat Per Core, SAP Engine Measurement). `alm_license` has **0 rows** for the Oracle, IBM, SAP, Citrix, VMware and Red Hat groups on rlwap4.

## 4. Default metric attributes read on rlwap4 (non-Microsoft; Microsoft is in `SAM_Windows_Server_Licensing.md`)

| Group | Metric | Attribute | Default |
|---|---|---|---|
| Oracle | Named User Plus | Minimum users per processor | 25 |
| Oracle | Named User Plus | Minimum NUPs (Standard / SE One) | 5 |
| Oracle | Named User Plus | Minimum NUPs per server (SE2) | 10 |
| Oracle | Named User Plus | Minimum NUPs for WebLogic on-premise / cloud | 10 / 10 |
| Oracle | Named User Plus | Minimum NUPs on cloud (SE2, per 8 vCPUs) | 10 |
| Oracle | NUP and Per Processor | Maximum number of sockets per server | 2 (documented 4 for SE; per-edition handling `UNVERIFIED`) |
| Oracle | NUP and Per Processor | Maximum size of instance on cloud (vCPUs) | 8 |
| VMware | Per Core | Minimum cores per processor | 16 |
| VMware | Per Processor | Maximum cores per processor | 32 |
| VMware | Per Core | max sockets per server / max servers per vCenter / max CPUs per ESX host | unlimited |
| VMware | Per Application Instance | Maximum installs per right | 1 |
| VMware | Per Device / Per Named User / Per OSI | Maximum installs per right | unlimited |
| Red Hat | Per Socket-pair | Maximum sockets per right | 2 |
| Red Hat | Per Socket-pair | Maximum VMs per right | 2 |
| IBM | Per Device / Per User / Per Named User | Maximum installs per right | unlimited |
| IBM | Per Processor | Maximum cores per processor | unlimited |
| Citrix | Per Device / Per User | Maximum installs per right | unlimited |
| Citrix | Per Processor | Maximum cores per processor | unlimited |

## 5. Pack scheduled jobs on the target instance (`sysauto`, all active; "next run" values are stale/meaningless)

| Pack | Jobs |
|---|---|
| Oracle | SAM - Update licensable oracle options (weekly); SAM - Create Reclamation Candidates For Tuning Pack installation on Non Enterprise Oracle Database (weekly); SAM - Create Reclamation Candidates For Oracle Database On Cloud; SAM - Remove installs and Oracle options for retired servers (on demand); Download Software Content: Licensable Oracle Options |
| IBM | SAM - IBM Data Import (weekly, ILMT v1; failing/credential-bound); SAM - Import IBM Usage Data From ILMT V2 (weekly); SAM - Audit IBM Usage, Calculate IBM Usage, Sync IBM Delta Table, Update IBM PVU Mapping, Transform IBM Classification Data (on demand); SAM - Sync IBM Install to Classification (daily); Download Software Content: IBM PVU Map |
| SAP | SAM - Request SAP Data, SAM - Import SAP Data (weekly, need a connection); SAM - SAP Role Optimization, SAP Transaction Optimization, SAP USMM Based Optimization (on demand); Download Software Content: SAP License Metrics |
| Citrix | SAM - Create Citrix CAL Entries (weekly), SAM - Create Citrix Software Installs (weekly), SAM - Calculate Concurrent Consumption Citrix CAL Records (daily) |
| Microsoft | SAM - Generate Microsoft Infra Licensing Report (weekly); SAM - Collect Microsoft 365 Usage / Purchased Subscription Details / Microsoft 365 Daily Job (M365 is a different cluster) |
| Generic helpers | SAM - Software Asset Connections (daily; builds installs from CIs of classes in `cmdb_sam_sw_name_mapping`: Oracle Database Server, WebLogic Server, MySQL Server, GlassFish, SQL Server, Exchange), SAM - Update Software Usage, SAM - Software License Reconciliation |
| Not found | VMware, Red Hat: no dedicated jobs by name. Oracle GLAS option-usage job: absent (app not installed) |

Skip for demos (need external systems): IBM Data Import, Import IBM Usage Data From ILMT V2, Request/Import SAP Data.

## 6. What the Windows Server work already on the target instance proves about the pattern

(Facts from `SAM_Windows_Server_Licensing.md` and scripts 41-45; nothing re-run here.)

1. **Inputs for a pack can be seeded the way a feed would write them.** Host/VM CIs with `cpu_count`/`cpu_core_count`/`virtual`, `Virtualized by` and `Members` relationships, and software installs written from system context (scripts 41/30) were accepted by the platform and normalized by its own rules (discovery model, product, edition). Installs cannot be inserted by a user over REST (create ACL `nobody`); a background script in system context is the stand-in for the feed. That is the same boundary that applies to every pack input table.
2. **The pack's content is already there once the plugin is active** (entitlement definitions, metrics, default attributes, adapter definitions). The builder supplies models, licenses, allocations and CI/install data only.
3. **The generic engine produces the generic result tables even when the pack calculator does not.** Windows Server reached `samp_license_metric_result`, `samp_product_result` and a `samp_licenses_required_by` row, but `samp_ms_infra_lic_report` and `samp_ms_optimization_report` stayed empty after the Microsoft report jobs ran, and the 2-VMs-per-Standard-license rule was not enforced. Lesson for every pack: **do not assume the publisher-specific report tables fill** just because inputs exist; verify per pack and treat the generic results as the safe outcome.
4. **Allocations to the physical host unlocked per-core results.** Per-host metrics (Microsoft Per Core, Oracle Per Processor on a physical host, IBM PVU, Red Hat Per Socket-pair/Per Core) are documented as allocation-driven on the physical host ("allocations on a physical host are valid, on a VM invalid" for Oracle). Plan an allocation step (UI form `alm_entitlement_asset`, driver `scripts/ui/sam-allocate-license-ui.mjs`).
5. **Do not write platform-derived fields** (install `edition`: writing it broke normalization). Leave `norm_*`, `is_reconciled`, `unlicensed_install`, `licensing_status`, `allocations_available`, `licenses_required` alone.
6. **A preferred cluster licensing assignment (`samp_device_license_assignment`) and per-host allocations are alternatives, not additive**; with the assignment present the Datacenter rights read 0 consumed on the target instance (experiment already reverted).
7. **Existing infrastructure to reuse** (all `ITD-WS*`, source-tagged): vCenter `ITD-WSV-VCENTER01` (the only `cmdb_ci_vcenter`), 3 ESX hosts at 2 CPUs x 16 cores (`cmdb_ci_esx_server` 3), 6 `cmdb_ci_vmware_instance`, 1 `cmdb_ci_win_server` host with 4 VMs. These already fit VMware vSphere Per Core (16-core floor), Oracle-on-VMware (cluster aggregation) and IBM VMware sub-capacity scenarios; no new infrastructure CIs would be needed, only new installs/entitlements. `cmdb_ci_vmware_instance` has no `cpu_count`/`cpu_core_count`/`ram`/`virtual` field (only `memory`), a limit for sub-capacity (VM core) metrics `UNVERIFIED` for VPC and Red Hat Per Core virtual.

## 7. Demo-data levers (cross-pack)

| Builder creates | Platform produces |
|---|---|
| Host/VM/cluster CIs with CPU, core, socket attributes and relationships (stand-in for Discovery) | Normalization, discovery models, installs-to-product links |
| Software installs, or pack input rows (Oracle instance + options, Citrix payload tables, VMware license keys, SAP users) from system context | `norm_*`, `is_reconciled`, `unlicensed_install` |
| Software models (via `AutomaticSMRCreation` where the platform class exists), entitlements (`alm_license` with metric group + metric), allocations to physical hosts, client access records for user-based metrics (Oracle NUP, Citrix, SAP engine self-declaration) | Rights consumed, `samp_licenses_required(_by)`, product/publisher results, remediation options, compliance flags |
| Properties (reconciliation level, host affinity, region) via the properties form | Reports (infrastructure, optimization) if and when their jobs produce rows |

Run reconciliation by running the existing weekly job ("SAM - Software License Reconciliation") the same way scripts 33/44 do; no job storms.

## 8. Comparison table of packs

"Demonstrable without integration" = inputs can be seeded in the discovery-feed style (system-context write or platform API) with no external system. It does not guarantee that the pack-specific report tables fill (Windows Server shows they may not). Evidence level: **V** = inputs/jobs/tables read on rlwap4, **D** = docs only.

| Pack | Input data it needs | Metric(s) | Result tables | Demonstrable without integration |
|---|---|---|---|---|
| Oracle (`com.snc.samp.oracle`, active) | Host CI with `cpu_count`, `cpu_core_count`, `cpu_name` (core factor lookup), Oracle instance CI `cmdb_ci_db_ora_instance` (`edition`, `version`, `host`, `sid`, `is_clustered`), option usage `samp_oracle_options`, `samp_oracle_feature_usage`; client access records for NUP; vCenter/ESX/cluster for VMware aggregation; `samp_aws_hyperthreading`, cloud host config for cloud | Named User Plus, Per Processor, Employee | generic results + `samp_oracle_options` reconciliation links; "Oracle infrastructure report" is a report over licenses-required-by, no dedicated table found | Yes for DB/WebLogic on physical or VMware hosts (V for tables, D for result behavior). Option/feature usage normally comes from the GLAS app (not installed): seed as feed rows only |
| IBM, non-PVU (`com.sn_samp_ibm`) | Normal installs; user counts via client access | Authorized User, UVU (authorized/employee/external), Per Device/User/Named User, Per Processor | generic results | Yes (D) |
| IBM PVU/RVU/VPC | ILMT/BigFix peaks (`ilmt_discovered_computer`, `samp_ilmt_sw_install`, `ilmt_v2_product_usage`, `ilmt_v2_usage_per_server`) or ASP (Anglepoint etc.) catalog + `IBM License Compliance` app data; `ibm_pvu_map` content | PVU, RVU, VPC | same tables + `ilmt_v2_*` result links | No by default (external feed). A stand-in write into the ILMT tables is conceivable but `UNVERIFIED` and needs an `http_connection` record |
| SAP (`com.sn_samp_sap`) | SAP users/roles/activity (`samp_sap_system_user`, `samp_sap_user_has_role`, `samp_sap_user_activity`, `samp_sap_web_activity`), engine measurements (`samp_sap_license_metric_measurement`), digital access (`samp_sap_digital_access`) via ABAP + connection; or self-declared engine usage via client access | Named User, Engine Measurement, Digital Access, Full Usage Equivalent | `samp_license_metric_result`, `samp_sap_sw_client_access` (engine usage), `samp_discovered_user` | Partial: engines by self-declaration yes (software model + entitlement + `samp_sw_client_access` usage, the documented user path, D). Named users, digital access, role optimization need SAP-fed tables (stand-in write `UNVERIFIED`) |
| Microsoft server (`com.snc.samp.microsoft`) | Host/VM/cluster CIs with CPU/cores, installs, allocations or preferred assignments; SQL components via Discovery patterns; cloud host info | Per Core, Per Core (with CAL), Per Processor, Server, CALs | generic results + `samp_licenses_required_by`; `samp_ms_infra_lic_report`, `samp_win_sql_infra_report`, `samp_ms_optimization_report` (empty on the target instance so far) | Yes for generic compliance (V, scripts 41-45); the infrastructure/optimization reports not yet produced |
| VMware (`com.sn_samp_vmware`) | ESX hosts (cores/sockets), vCenter, installs of vSphere/vCenter, license keys (`samp_vmware_license_key`, `samp_vmware_license_key_usage`) via IRE-style payload | Per Core (suites VVS, VVEP), Per Processor, Per Application Instance, Per Device, Per Named User, Per OSI | generic results | Yes (hosts exist on the target instance; V for tables, D for payload). Content for vSphere products under the "VMware, Inc." publisher `UNVERIFIED` |
| Red Hat (inside IBM plugin) | Linux physical hosts with sockets/cores, RHEL installs, optional VM/cluster (RHV or VMware) | Per Socket-pair, Per Core | `samp_license_optimization_summary` (Red Hat Socket-Pair report), generic results | Yes for physical/virtual hosts (D; plugin and tables V). Needs the CMDB CI Class Models app for RHV classes only |
| Citrix (`com.sn_samp_citrix`) | License server CI + `samp_concurrent_license_consumption` / `samp_user_device_license_consumption`; delivery controller + 7 Citrix tables (`samp_citrix_*`); jobs create client access and installs | Concurrent User, Per User/Device, Per Device, Per User, Per Processor | `samp_sw_client_access`, `cmdb_sam_sw_install`, generic results | Yes through the documented IRE payload route or an equivalent system-context write (D for payload, V for tables and jobs); needs `com.snc.samp.ire.datasource.integration` true |
| Engineering apps (`sn_samp_eng_app` store app) | OpenLM / Open iT license-server data: `samp_eng_app_*` tables | named user, concurrent | `samp_eng_app_usage`, `..._concurrent_usage`, `..._denial` | No: store app not installed on rlwap4 (no tables), data comes from OpenLM/Open iT. Autodesk and Bentley appear only as subscription-integration maps (`samp_publisher_integration_map` 2 rows) |

## 9. Open questions

- Which calculator class and registrar serve Oracle, Citrix, VMware, Red Hat, SAP (bodies protected)? Does the generic engine alone reproduce their rules the way it did not reproduce Windows Server's?
- Does `cmdb_ci_db_ora_instance` written from system context create an install via "SAM - Software Asset Connections" without `com.snc.samp.ire.datasource.integration`? (needs a probe record; not done, listed here instead.)
- Where is the SAP publisher pack "demo data" the docs mention (plugin demo-data option)? All SAP data tables are empty on rlwap4.
- Is a stand-in write into ILMT/SAP/Citrix staging or final tables permitted by the table ACLs (no explicit create ACL was listed for these tables in the read; only `samp_ilmt_sw_install.usage_type` and `ilmt_v2_product_usage.*` write ACLs were found)?
