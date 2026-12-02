# SAM publisher pack for Microsoft (server products): SQL Server, Hyper-V, optimization, reports

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.snc.samp.microsoft Active ("Software Asset Management Professional for Microsoft"), sn_itam_samp 4.1.7, sn_sam_playbook 7.0.1 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Extends, does not repeat, `SAM_Windows_Server_Licensing.md` (playbooks, host/VM model, Windows Server experiments, scripts 41-45). Microsoft 365 / Visual Studio subscriptions belong to the SaaS cluster. Read-only on the target instance plus the public docs. `UNVERIFIED` = not read or not run.

## 1. What the pack adds beyond the generic engine

| Feature | Docs behavior | Target-instance status |
|---|---|---|
| Metrics (group Microsoft) | Per User, Per Device, Per Core, Per Core (with CAL), User CAL, Device CAL, Server (Per Instance), Server (Per Server), Per Processor, User Subscription; Software Assurance as an entitlement flavor ("P+SA" PPNs get the exact product version automatically; fix script "SAMP - Update generic PSA entitlements") | All present (Overview section 3) |
| Windows Server / System Center / CIS Per Core (with CAL) | Licensed by physical cores (host) or per VM; 16-core floor per server, 8 per processor, 2 VMs per Standard right | Defaults read: `SAM_Windows_Server_Licensing.md` section 2 |
| SQL Server Per Core | 4-core minimum per physical processor / per VM; container licensing (per core, minimum 4 per container; or Server/CAL); Enterprise Server+CAL legacy rule `Max(VMs / 4, VM cores / 20)` per cluster (needs software assurance); Always On availability groups: one HA and one DR passive secondary replica are "ignored installations" | Rules are calculators/data; none exercised |
| Component edition discovery | Discovery and Service Mapping Patterns 1.7.0+ identifies SQL components and editions; `samp_mssql_component_mapping` (2 rows: `publisher`, `product`, `service_type`) maps component to edition; components count against the parent SQL edition (suite logic); one license per device even when database and components share it | 2 mapping rows read |
| Hyper-V | Windows Server Standard on Hyper-V: license hosts first then VMs; Hyper-V classes `cmdb_ci_hyper_v_server`, `cmdb_ci_hyper_v_cluster`, `cmdb_ci_hyper_v_instance` through the Hyper-V adapter (order 200 in `samp_va_dbview_details`) | Classes exist; 0 rows |
| Cost-based licensing optimization | Automatic with `com.snc.samp`: compares host layer vs VM layer vs mixed editions for Per Core (SQL Server, BizTalk) and Per Core (with CAL) (Windows Server, Core Infrastructure Server, System Center) using entitlement unit cost; output `samp_ms_optimization_report`; bypassed by a preferred licensing assignment (`samp_device_license_assignment`, Per Core / Per Core (with CAL) only) or by manual allocations ("use one or the other per cluster") | Report table 0 rows, evaluator body protected; see Windows doc for the experiments |
| Reports | Windows and SQL Server Infrastructure (`samp_win_sql_infra_report`), Microsoft infrastructure license consumption (`samp_ms_infra_lic_report`), Licensable Software Products Deployed on Containers, Core License Optimization (`samp_ms_optimization_report`, SAM Cluster 360 view), potential/realized savings in the Optimization dashboard | All 0 rows. Job "SAM - Generate Microsoft Infra Licensing Report" (weekly) exists and ran after script 44 without filling `samp_ms_infra_lic_report` |
| Entitlements from a Microsoft License Statement | `samp_bulk_import` with import type "Microsoft license statement (MLS)"; matched to software models; auto-version for P+SA | UI/import form; not run |
| M365 / Azure AD integration | Out of scope here | |

## 2. Additional tables (rlwap4)

| Table | Label | Rows | Key fields | Populated by |
|---|---|---|---|---|
| `samp_win_sql_infra_report` | Windows and SQL Server infrastructure report | 0 | deployment type (on premise/cloud), cloud provider, vCenter, cluster, host, host processor count, host core count, virtualization technology, virtual server, `windows_server_install`, `sql_server_install`, VM processor/core/thread counts, cloud host type (shared/dedicated), cloud license type (BYOL/License Included) for Windows and SQL | Platform (report generator `SamMSInfraLicReportGenerator`) from CI + install + `samp_cloud_host_configuration` |
| `samp_ms_infra_lic_report` | Microsoft infrastructure license consumption report | 0 | `licensing_layer` (physical, virtual, mixed, cross-licensed), `host_cpu_core_count`, `vm_cpu_core_count`, `licenses_required`, `unlicensed_reason`, `vm_movement_details` | Platform |
| `samp_ms_optimization_report` | Microsoft Core License Optimization Report | 0 | product, cluster/host type, virtualization technology, host affinity configured, hosts, host/VM cores, VMs, VMs with installs, host core and VM core licenses required, current/recommended/conservative consumption + layer + cost, `recommended_license_applied`, licensing status, `has_allocation`, `savings_achieved`, `realized_savings`, `potential_savings`, recommendation details | Platform |
| `samp_ms_optimization_internal` | Microsoft Optimization (Internal) | 0 | working JSON | Platform |
| `samp_device_license_assignment` | Cluster License Assignment | 0 | Cluster, Product, Product edition, Product version, Licensing layer (physical/virtual), License metric, Domain | **User input** (form); the only pack table in this group a user fills |
| `samp_license_optimization_summary` | (Red Hat Socket-Pair report; Microsoft "Potential savings by optimizing licenses" also cites it in `pub-opt-microsoft`) | 0 | `cluster`, `device`, `rights_used`, `recommended_rights`, `actual_spend`, `recommended_spend`, `potential_savings`, `license_used`, `recommended_license` | Platform |
| `samp_mssql_component_mapping` | MSSQL Component Mapping | 2 | `publisher`, `product`, `service_type` | Content |
| `samp_product_install_condition` | Product Install Condition | 0 | product, install condition (Environment) | User (Windows Server: production-only consumption) |
| `samp_sw_client_access*` | CAL records and breakdowns | 0 | | User/integration |
| `samp_cloud_host_configuration` | Cloud Host Configuration | 20 | Azure dedicated host types, physical cores, vCPU:core | Content |

## 3. What the Windows Server work proves for the pack (short)

- Pack inputs seeded as a feed would write them were accepted and normalized (scripts 41/42); the generic reconciliation and result tables ran; a per-host allocation made the Per Core rights consume.
- The pack-specific report tables (`samp_ms_infra_lic_report`, `samp_win_sql_infra_report`, `samp_ms_optimization_report`) did not fill even with host/VM/cluster CIs, relationships, allocations, unit costs (972) and Production environment. Untested toggles that could explain it: `samp_published_products` (read-only, 0 rows; how rows arrive is unknown), installation conditions, discovery-derived rows rather than manual CIs, a different edition mix, the weekly report job needing prior `samp_licenses_required_by` rows for hosts (only the Standard host got one). All `UNVERIFIED`.
- SQL Server has not been tried: no SQL installs/models/entitlements; `cmdb_ci_db_mssql_instance` exists as a class and the Connections job maps "SQL Server" through `cmdb_sam_sw_name_mapping`, so a SQL scenario could be seeded the same way as Oracle (instance CI -> install).

## 4. Demo-data levers

| Builder creates | Platform produces |
|---|---|
| Host/VM/cluster CIs (CPU and core attributes, `Virtualized by`, `Members`), installs, models, licenses (Per Core / Per Core with CAL, with unit cost), host allocations or one cluster preferred assignment (UI form) | Rights consumed, licenses required (by device), product/publisher compliance, remediation options |
| `samp_product_install_condition` for the Environment rule (optional) | Production-only consumption |
| (maybe) published products entry | Infra/optimization report rows: not yet reproduced |

For a first demo that shows a Microsoft result without the pack reports, Windows Server on the default adapter is already built (build `sam-2026.10.28.1`). SQL Server and Hyper-V are untried.

## SQL Server optimization from seeded installs (patch 5b, resolved 2026-11-24)

Goal: a SQL Server Enterprise cluster licensed without Software Assurance, where `samp_ms_optimization_report` recommends "Enterprise Licenses with SA". The Demo Builder recipe `sam-sql-server-sa` builds it from 0.4.0. Evidence: `../instance-notes/rlwap2_patch5b_reverification.md`, section "Microsoft server licensing builds".

What the instance does for its own SQL clusters (read-only, verified):

- The report already recommends SA for real clusters: current "Microsoft SQL Server 2019 Enterprise Licenses (245 cores licenses)", recommended "... Enterprise Licenses with SA (144 cores licenses)" at the physical layer, with `potential_savings` filled in.
- The clusters it optimizes are Nutanix, recorded by Discovery as:
  - `cmdb_ci_nutanix_cluster` **Members** `cmdb_ci_nutanix_host` (cores on the host);
  - per VM, a `cmdb_ci_nutanix_vm_instance` (`cpus`, `state` on), **Registered on** its host and **Hosted on** the cluster;
  - a guest `cmdb_ci_win_server` (`virtual` true, cores) that **Instantiates** and is **Virtualized by** the VM instance, and carries the SQL install.
- Reconciled SQL installs read `edition` Enterprise (discovery model `...2019 Enterprise.2019.Enterprise`), `created_by_application_pattern` true and `software_model_source` `calculator`. The guest has no `cmdb_ci_db_mssql_instance` related to it.

What seeded installs got (three builds: VMware with 2014, VMware with 2019, Nutanix with 2019):

- Normalized and on the right discovery model, `is_reconciled` true, a product result.
- But **no `software_model`, no metric result and no optimization row**, while both licences (Perpetual, and Perpetual + SA) were published on the right model and metric.

Traps found on the way:

- **Record the SQL edition on the install.** Without `edition`, the installs get a discovery model without the edition (`...2014 Enterprise.2014`). Windows Server installs are the opposite: never write `edition` for them.
- **Link a VMware guest through a VM instance, not straight to the ESX host.** The layout Discovery records goes through the VM instance; the shortcut is not what the instance optimizes. Whether the VMware adapter needs `cmdb_ci_vmware_instance` in between is `UNVERIFIED`.

**The fix (verified 2026-11-24):** set `created_by_application_pattern` true on each seeded SQL install, as the SQL Server Discovery pattern does. With it, reconciliation set `software_model` on all 12 installs (Nutanix layout, edition Enterprise) and wrote the cluster's optimization row:
- recommended: "Microsoft SQL Server 2019 Enterprise Licenses with SA (48 cores licenses)" at the virtual layer, "the most cost-effective decision";
- conservative: "SQL Server Enterprise licenses with Software Assurance at Physical Layer".

Stage ladder for a SQL Server cluster position:
1. Servers in the Nutanix layout above (script 129 `ADAPTER` `nutanix`).
2. SQL installs with display name, version, `edition`, and `created_by_application_pattern` true (script 129 product entry `...|<version>|Enterprise|pattern`).
3. Licences on the Software Asset Workspace form: Per Core, packs of 2.
4. Reconciliation.

The saving (verified 2026-11-25): a second build and reconciliation gave each cluster's row current "Enterprise Licenses (96 cores licenses)", the hosts' physical cores without SA, at 1,174,001.92, against recommended "... with SA (48 cores licenses)" at 4,699.47, so `potential_savings` 1,169,302.45. Without SA, VMs that move need every host licensed; with SA only the VMs' cores are. The with-SA price, about 97.90 per core, is the weighted average of the instance's 2019 Enterprise licences with SA.

On the first build's reconciliation, `current_license_consumption` was empty and current cost equalled recommended cost, so `potential_savings` was 0. The next reconciliation rewrote that cluster's row with the saving. Run reconciliation a second time if the first shows no current consumption; the cause is `UNVERIFIED`.

