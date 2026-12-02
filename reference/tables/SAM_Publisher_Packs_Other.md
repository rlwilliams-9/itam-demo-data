# SAM publisher packs: VMware, Red Hat, Citrix, engineering applications, virtualization support

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.sn_samp_vmware, com.sn_samp_citrix, com.sn_samp_ibm (Red Hat) all Active; sn_samp_eng_app not installed; sn_itam_samp 4.1.7 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Read-only on the target instance plus the public Australia docs. Overview: `SAM_Publisher_Packs_Overview.md`. `UNVERIFIED` = not read or not run.

## 1. VMware (`com.sn_samp_vmware`)

Licenses VMware products installed in the environment, not the Windows/Oracle workloads on top of it.

- **Suites (subscription):** VMware vSphere Standard (VVS) and Essentials Plus (VVEP), metric **Per Core**: one right per core on the physical hosts of the VMs running vSphere, with a floor of **16 cores per processor** (default attribute). vCenters are inferred as suite components and consume nothing. Doc example: ESXHost1 2 x 20 cores = 40; ESXHost2 2 x 8 cores -> 2 x 16 = 32; total 72.
- **Perpetual products (existing only; no new perpetual since 2023-12-11):** Per Application Instance (1 install per right), Per Device (physical host), Per Named User, Per OSI (physical and virtual servers), Per Processor (one right per 32 cores per processor, attribute "Maximum cores per processor" 32).
- **Tables:** `samp_vmware_license_key` (VMware Discovered License Key: `license_key`, `product_name`, `product_version`, `edition`, `features`, `cost_unit`, `rights_owned`, `rights_used`, `vcenter_ref` > `cmdb_ci_vcenter`, `vcenter_uuid`; 0 rows), `samp_vmware_license_key_usage` (key consumption: `license_key`, `software_install` > `cmdb_sam_sw_install`, `used_by` > `cmdb_ci_computer`, `rights_used`, `used_features`, `evaluation_expiration_date`; 0 rows). Both are input/feed tables. Platform-computed: the usage rows (created by the job "SAM - Update Software Usage" from key + CI links, per the payload doc).
- **Feed:** Discovery vCenter pattern or the documented IRE payload: (1) POST the vCenter CI with related `samp_vmware_license_key`, keep returned sys_id; (2) query CI sys_ids with Enhanced IRE; (3) POST a second payload with the key and CI ids; (4) run "SAM - Update Software Usage". Needs `com.snc.samp.ire.datasource.integration` true (false on the target instance).
- **Infrastructure on the target instance:** `cmdb_ci_vcenter` 1, `cmdb_ci_esx_server` 3 (2 CPU x 16 cores), `cmdb_ci_vmware_instance` 6 (from scripts 41). Hosts and cores already fit the Per Core rule. vSphere software products under publisher "VMware, Inc." were not counted; the "VMware Inc" publisher row has 0 products, so the content mapping for vSphere/vCenter installs is `UNVERIFIED`. No VMware entitlement or software model exists (`alm_license` VMware group 0, `cmdb_software_product_model` VMware 0).
- **Usage criterion:** installs in `cmdb_sam_sw_install`.
- **Demonstrable without integration:** yes in principle (install rows written as a feed would + entitlement VVS/VVEP Per Core + host allocations); depends on the content mapping above.

## 2. Red Hat Enterprise Linux (inside `com.sn_samp_ibm`)

- **Products/metrics:** RHEL Server and RHEL for Virtual Datacenters; metric group Red Hat: **Per Socket-pair** and **Per Core**. Entitlement type Subscription, agreement Generic or ELA; Per Core uses `rights_per_license_pack` x `number_of_packs` (rights = product of both). Import via `samp_bulk_import` (Standard import document) works.
- **Socket-pair rules:** physical host = one right per socket pair (single socket hosts need 1, i.e. sockets/2 rounded up per host); virtual (low or high density) = one right per VM pair (single VM 0.5); cluster = totals across cluster hosts; cloud VM 0.5; hybrid = socket pairs + VM pairs. **RHEL for Virtual Datacenters** = socket pairs of all hosts in the cluster regardless of VMs, unlimited VMs; subset licensing for restricted VM mobility not supported. Default attributes: Maximum sockets per right 2, Maximum VMs per right 2.
- **Cost optimization:** compares Server vs Virtual Datacenters rights; threshold property `com.snc.samp.redhat.license.threshold` = 3.2 (ratio of required Server rights to Virtual Datacenters rights; list-price ratio); consumption order: RHEL for Virtual Datacenters on allocated hosts/VMs/clusters first, then RHEL Server. Output table `samp_license_optimization_summary` ("Red Hat Socket-Pair License Optimization Report": cluster/device, hosts, hosts with installs, sockets, virtual machines, density, `server_licenses_required`, `datacenter_licenses_required`, `recommended_license`, `recommended_rights`, `actual_spend`, `recommended_spend`, `potential_savings`; 0 rows). Shown under Publisher optimizations > Red Hat (on-premise only).
- **Core-based:** Per Core on physical hosts (sockets x cores), on VMs (VM cores capped by host capacity), or hybrid; allocations to VMs or hosts only; reconciliation creates/removes allocations; picks the optimal model.
- **Inputs:** Linux hosts (`cmdb_ci_linux_server`, 4 on the target instance) with `cpu_count` (sockets), `cpu_core_count`; RHEL installs; for virtual: RHV (`cmdb_ci_rhv_server` host class registered as adapter order 300; `cmdb_ci_rhv_cluster`, `cmdb_ci_rhv_vm_instance` need the CMDB CI Class Models app per docs) or VMware via the adapters; cloud: VM CIs. No Red Hat entitlement/model exists (Red Hat group 0).
- **Demonstrable without integration:** yes for physical hosts and VMware-hosted VMs (CIs + installs + entitlement + allocation); RHV needs the Class Models app (installed or not: `UNVERIFIED`). Report table fill is `UNVERIFIED` (see Windows Server lesson).

## 3. Citrix (`com.sn_samp_citrix`)

Products: Virtual Apps (XenApp) and Virtual Desktops (XenDesktop). Models: **Concurrent** (license checked out during a session; counts from the Citrix License Server) and **User/Device** (assigned to user or shared device; potential access through Delivery Groups / Application Groups; when both levels map users, only Application Group mapping counts). Metrics: Concurrent User, Per User/Device, Per Device, Per User, Per Processor.

| Table | Label | Rows | Role |
|---|---|---|---|
| `samp_concurrent_license_consumption` | Concurrent License Consumption | not counted | License-server input: `product_code`, `in_use_count`, `overdraft`, `pooled_available`, `total_count` (key attributes `product_code`, `number`) |
| `samp_user_device_license_consumption` | User Device License Consumption | 0 | `product_code`, `consumer`, `consumer_type` (user/device) |
| `samp_citrix_machine`, `samp_citrix_delivery_group`, `samp_citrix_application_group`, `samp_citrix_application_m2m_delivery_group`, `samp_citrix_app_grp_m2m_delivery_grp`, `samp_citrix_app_m2m_app_grp`, `samp_citrix_adgroup_m2m_user`, `samp_citrix_delivery_group_m2m_user_adgroup`, `samp_citrix_app_grp_m2m_user_adgroup` | the 7+ Citrix topology tables (machines, delivery groups, app groups, AD group membership and access) | all 0 | Input via the Delivery Controller identifier (`cmdb_ci_appl_delivery_controler`) |
| `samp_sw_client_access` | Client Access | 0 | **Computed**: job "SAM - Create Citrix CAL Entries" writes one record per product with user/device count; "SAM - Calculate Concurrent Consumption Citrix CAL Records" (daily) |
| `cmdb_sam_sw_install` | installs | | **Computed**: job "SAM - Create Citrix Software Installs" creates installs for third-party apps delivered through the farm |

Feed: Discovery (Citrix pattern, OData from Delivery Controller, license data from the Citrix License Server) or the documented IRE payload: `cmdb_ci_appl_license_server` with related consumption rows, then run the CAL job; delivery-controller payload for the 7 tables, then run the installs job. All three Citrix jobs are active on rlwap4. Property `com.snc.samp.citrix.app.license.period` 90 (days). Requires `com.snc.samp.ire.datasource.integration` true. No Citrix entitlement exists; 2 Citrix sample software models, 904 Citrix products in content. Usage criterion: installs and client access.

Demonstrable without integration: yes via the payload route (builder acts as the third-party feed; IRE API or system-context writes of the same shapes), D for payload behavior, V for tables and jobs. Producing installs from the topology tables is not verified.

## 4. Engineering applications (OpenLM, Open iT; Autodesk, Bentley)

- Delivered by the Store app **Software Asset Management Professional for Engineering Applications** (`sn_samp_eng_app`), **not installed on rlwap4** (no `samp_eng_app_*` table, no such scope). Doc tables: license server and host, licenses (desktop definitions), usage sessions, concurrent usage by date, denials, workstations, user groups and mappings, projects, alerts, last activity, cloud concurrent usage/denial, product process (file name -> product), named user. Data arrives from the license-management servers (OpenLM or Open iT) connected to the instance ("Engineering License Server" admin form shows name, status, last connection).
- Related pieces present on the target instance: `samp_publisher_integration_map` has Autodesk and Bentley subscription integration rows (content version 20260923); `samp_unrec_publisher_integration_map`; `samp_sw_subscription*` (SaaS). The Engineering License Overview dashboard is legacy (not for new Australia users); the publisher overview for Bentley Systems shows true-up, savings, unlicensed entities, peak concurrent usage, denials.
- Demonstrable without integration: **no** (app not installed; feed is an external license server). Autodesk/Bentley as subscription publishers fall under the SaaS cluster.

## 5. Virtualization support matrix (what the pack calculators can walk)

`samp_va_dbview_details` (5 rows, Virtualization Adapter database views): VMware (host `cmdb_ci_esx_server`, cluster `cmdb_ci_vcenter_cluster`, order 100), Hyper-V (`cmdb_ci_hyper_v_server`, `cmdb_ci_hyper_v_cluster`, 200), RHEV (`cmdb_ci_rhv_server`, 300), Nutanix (`cmdb_ci_nutanix_host`, 400), DEFAULT (any `cmdb_ci_computer` host with `Virtualizes` relationships; no cluster; 10,000). Docs for IBM ASP add IBM LPAR (`cmdb_ci_ibm_frame`, `cmdb_ci_aix_server`, `cmdb_ci_lpar_instance`, `cmdb_ci_lpar_resource`, view `samp_frame_to_lpar_resource`) and public clouds (AWS, Azure, GCP); Oracle adds Solaris LDOM/Zone. Cloud references: `samp_cloud_host_configuration` 20, `samp_aws_hyperthreading`.

## 6. Other content/lookup items in the cluster (no pack behavior of their own)

- `samp_sw_part_number_suggestion` ("Part number suggestions"): Content Service suggestions for custom PPNs and custom DMAPs (`samp_custom_sw_product_definition`, `samp_custom_sw_entitlement_definition`); accepting replaces the custom PPN on entitlements and the custom DMAP on software models; rejecting keeps custom. Platform-computed from content; builder creates only the custom PPN/DMAP. Shown in workspace License operations > Content suggestions (role sam_admin).
- `samp_sw_eccn_map` ("Software ECCN Mapping"): ECCN export-control codes mapped to software products; curated content, read-only for users (License operations > Content > Software ECCN Mapping; role sam_user). Row count not read.

## 7. Demo-data levers (summary)

| Pack | Builder creates | Platform produces | Shows something when |
|---|---|---|---|
| VMware | vSphere installs on ESX hosts (reuse ITD-WSV), VVS/VVEP entitlement, license keys via feed shape | per-core rights, key usage | installs exist (and content maps vSphere products: `UNVERIFIED`) |
| Red Hat | Linux/RHV/VMware hosts with sockets/cores, RHEL installs, entitlement (socket-pair or core), allocations | rights, optimization summary | RHEL installs + entitlement |
| Citrix | license-server consumption rows, controller topology rows (payload route), entitlement | client access, installs, compliance | consumption rows plus the two jobs have run |
| Engineering | n/a | n/a | requires the store app and an OpenLM/Open iT feed |
