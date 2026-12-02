# SAM Windows Server Licensing: playbooks, publisher pack, host/VM model

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.snc.samp.microsoft Active ("Software Asset Management Professional for Microsoft"), sn_itam_samp 4.1.7, sn_sam_playbook 7.0.1 | Verified: 2026-10-29 (rlwap4; sections 1-4 read 2026-10-28, sections 5-6 updated through 2026-10-29)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Everything below was read from rlwap4 on 2026-10-28; nothing was written. `UNVERIFIED` marks what was not read. Not yet done: a live walk of the guided setup in the workspace, and a seeded host/VM scenario (see "Next").

## 1. SAM playbooks (guided setups)

Playbooks are Process Automation Designer definitions (`sys_pd_process_definition`) rendered by the Playbook Experience (`sys_playbook_experience` "SAM Playbook Experience", scope Software Asset Management Guided Experiences). Eight are published:

| Definition (`name`) | Label |
|---|---|
| `sam_guided_setup` | Sam Guided Setup |
| `entitlement_playbook` | Entitlement Playbook |
| `lifecycle_management_playbook` | Add lifecycle data |
| `microsoft_windows_server_license_management_guided_setup_1` | Microsoft Windows Server License Management Guided Setup (33 activities, 3 lanes) |
| `microsoft_sql_server_license_management_guided_setup_1` | Microsoft SQL Server License Management Guided Setup |
| `microsoft_m365` | Microsoft 365 |
| `adobe_cloud_saas` | Adobe Cloud |
| `saas_direct_integration_set_up_playbook` | Add Direct Integration Profile (scope SaaS License Management) |

- Executions: `sys_playbook_execution` and `sys_pd_context` hold none on the target instance (`sys_playbook_execution` 0 rows), so no playbook has been started. SAM-side state tables `sam_playbook_entitlement_setup`, `sam_sw_lifecycle_playbook`, `sam_saas_playbook_task` are empty. `samp_published_products` and `samp_sp_publisher_pack_utilization` are empty.
- Workspace route: `/now/softwareasset/home` (module "Software Asset Workspace", `sys_app_module` `027006e6...`). The playbook page is the app route `playbook` with params `table,sysId` (`sys_ux_app_route` `2467d18d...`), plus `lifecycle-playbook-modal` and `saas-playbook`. The playbook launch point in the left rail was not found yet: coordinate clicks did not navigate. `UNVERIFIED`.
- Activities are mostly `External Links` or `Iframe` types: each is a pointer to an existing SAM screen, so the playbook creates nothing itself.
- "Value builder" content (`samp_sp_value_builder`, 58 rows, `samp_sp_vb_task` 52 rows is the per-customer task table) lists the pack/integration tasks (`category` `publisher_pack`, `integration`, `guided_setup`, ...). The Microsoft pack row is "Software Asset Management Professional for Microsoft plugin" (`plugin_app_id` `com.snc.samp.microsoft`). Others: IBM (`com.sn_samp_ibm`), Adobe (`com.sn_samp_adobe`), VMware, Citrix, Oracle (`com.snc.samp.oracle`), SAP (`com.sn_samp_sap`), Red Hat. The row for SQL Server guided setup is `guided_setup` rank -100 under `com.sn_sam_playbook`.

### Windows Server playbook, in order

| Lane | Activities (order) |
|---|---|
| Prerequisites | 1 success goal for deployment, 2 activate the publisher pack for Microsoft plugin, 3 activate ITOM Discovery, 4 activate latest Discovery and Service Mapping Patterns, 5 configure discovery solutions, 6 **set up environments in the CMDB**, 7 health checks on Windows Server CMDB configuration |
| Software Asset Management Configurations | 1 verify discovered Windows Server and System Center installs, 2 verify normalization, 3 end-of-life installs, 4 manage Windows Server / System Center / CIS entitlements, 5 manage software models, 6 suite inferences, 7 verify users and devices accessing Windows Server, 8 User CAL and Device CAL entitlements, 9 client access records, 10 **installation conditions for Windows Server**, 11 for CIS, 12 for System Center, 13 for Visual Studio, 14 Visual Studio Community, 15 **disaster recovery installation conditions**, 16 **cluster preferences or allocations**, 17 license consumption rules |
| Verify | 1 health check, 2 add Windows Server to the Published products list, 3 **run reconciliation**, 4 review installs requiring action / unlicensed / ignored, 5 license utilization, 6 device license consumption, 7 license position report, 8 optimizations, 9 success goal for maintenance |

## 2. What the Microsoft publisher pack contributes

Pack plugin: `com.snc.samp.microsoft` (active). It does not add a new reconciliation engine; it adds content and calculators on top of the common one:

- **License metrics** (content library, `samp_sw_license_metric`, 172 rows; Microsoft-relevant ones): `Per Core (Physical Core)` (host layer), `Per Core (Virtual OSE)` (VM layer), `Per Core (with CAL)`, `Per Processor`, `Server (Per Instance)`, `Per Device`/`Per User`, `Device CAL`, `User CAL`, `User/Device CAL`. Metric descriptions are readable and are the best statement of the rules (below).
- **Default metric attributes** (`samp_sw_default_metric_attribute`, 50 rows, group `Microsoft`; readable only through a server-side `GlideRecord`, REST returns 0 rows):

| Metric | Attribute | Default |
|---|---|---|
| Per Core (with CAL) | `min_core_per_server` | 16 |
| Per Core (with CAL) | `min_core_per_processor` | 8 |
| Per Core (with CAL) | `min_core_per_vm` | 8 |
| Per Core (with CAL) | `max_active_ose_per_server` | 2 |
| Per Core (with CAL) | `max_install_per_ose` | 1 |
| Per Core | `min_core_per_processor` / `min_core_per_vm` | 4 / 4 |
| Per Processor | `max_processor_per_right` / `max_active_ose_per_server` | 2 / 2 |
| Per Processor | `min_core_per_vm` (Azure) | 8 |
| Per Device, Per User | `max_install_per_right` | unlimited |

  Licensable cores = `Max(Processors * Max(min_core_per_processor, Cores), min_core_per_server)`. These are the Windows Server 2016+ rules (16 core floor per server, 8 per processor, 2 VMs per Standard license). Per-model overrides go in `samp_sw_metric_attribute` (5 rows, all Office/Project/Visio/Acrobat/Photoshop "Maximum installs per right"; none for Windows Server).
- **Content**: product `Windows Server` (Microsoft, Licensable, `samp_sw_product` `ac301046...`) has 103 active entitlement definitions (`samp_sw_entitlement_definition`, a.k.a. Discovery Map), covering Standard, Datacenter, Essentials, Foundation, External Connector, Enterprise, Web, HPC for 2000 through 2025. Windows Server 2016/2019/2022/2025 Standard and Datacenter exist (for example Standard 2025 `DMAP0287393`, Datacenter 2025 `DMAP0287392`, Datacenter 2022 `DMAP0159838`, Standard 2016 `DMAP0007952`). 14,862 suite definitions (`samp_m2m_suite_entitlement_def`) cover System Center and CIS suites.
- **Calculators** (`sn_itam_samp`): `SamMicrosoftServerCalculator` (host/VM grid, rights consumption, optimization; readable), `SamMSInfraLicReportGenerator` (builds the infrastructure report; readable), `SamMicrosoftLicensingCostEvaluator`, `SamMicrosoftClusterOptimization`, `SamPublisherCalculatorMicrosoft`, `SampVirtualizationAdapter`, `SamClusterHostAffinityHelper`, `SamNewHostVMGridUtil` (all protected, empty body over REST). Registered through `samp_license_calculator_registry` (5 registrars, `sn_itam_samp.samsLicenseCalculatorRegistrar` among them). Related property: `sn_itam_samp.windowserver.license.threshold` = 4.59.

## 3. How host and VM link, and what drives the count

### Metric rules (from the metric descriptions on the target instance)

- **Per Core (Physical Core)** licenses the host: a right is consumed for every core on a physical server that has at least one install in its own OSE **or on a VM it hosts**. Enterprise edition also checks OSE count against rights. Non-Enterprise editions must be installed on the physical server only; if they are found on VMs and no Per Core (Virtual OSE) rights exist, the result is Not compliant. "Rights do not span physical servers" and "all Device Allocations should be created against the Physical Server". Minimum applies when discovered cores are below `min_core_per_processor`.
- **Per Core (Virtual OSE)** licenses the VM: one right per virtual core of each VM with at least one install, with the `min_core_per_vm` floor.
- Reconciliation keys on installs: a server with no discovered Windows Server install consumes nothing, even if its host is licensed.

### Tables the reconciliation reads (CI side)

- Host and VM are CIs (host `cmdb_ci_server`/`cmdb_ci_win_server` or a hypervisor class, VM `cmdb_ci_vm_instance` or a `cmdb_ci_win_server` with `virtual` true). Fields read: `cpu_count`, `cpu_core_count`, `cpu_core_thread`, `virtual` on `cmdb_ci_computer` (`SamMicrosoftServerCalculator.getDeviceToInfoMap`).
- **Relationship that carries the link:** `cmdb_rel_ci` type `Virtualized by::Virtualizes` (sys_id `d93304fb0a0a0b78006081a72ef08444`). Parent is the VM (descriptor "Virtualized by"), child is the host. Source: DB views in `samp_va_dbview_details`: `samp_vmware_vm_on_host` joins `cmdb_ci_esx_server` as `cmdbrel_child` with that type; install-to-host view `samp_vmware_vminstall_on_host` joins `cmdb_sam_sw_install.installed_on = cmdbrel_parent`.
- **Cluster link:** type `Members::Member of` (`55c913d3c0a8010e012d1563182d6050`): parent is the cluster, child is the host (`samp_vmware_host_on_cluster`). A cluster is where VM mobility changes the answer: with a cluster, `getClusterHostswithVMs(cluster)` puts every host of the cluster in one grid, so licensing is evaluated across the cluster, not per host.
- **Adapters** (`samp_va_dbview_details`, 5 rows, `order`): VMware (`cmdb_ci_esx_server`, cluster `cmdb_ci_vcenter_cluster`, order 100), Hyper-V (`cmdb_ci_hyper_v_server`, `cmdb_ci_hyper_v_cluster`, 200), RHEV (`cmdb_ci_rhv_server`, 300), Nutanix (`cmdb_ci_nutanix_host`, 400), and **DEFAULT** (order 10,000): any `cmdb_ci_computer` that is not a hypervisor class (and not `cmdb_ci_vm_instance`) is accepted as host, with VMs linked by the same `Virtualizes` relation. No cluster in the default view. The default adapter is the path for a plain Windows Server host with VM CIs linked by relationship; whether `cmdb_ci_win_server` VMs with `virtual` true qualify on the default view `UNVERIFIED` (view condition read, not executed).
- Physical Windows host running Hyper-V is detected by class (`cmdb_ci_win_server` with `virtual` false is resolved through `SAMPremiumUtils.getClassFromCISysId`).
- DR: playbook activity "disaster recovery installation conditions" and `samp_product_install_condition` (`product`, `install_condition`); `samp_install_license_options` stores a per-install licensing preference (`software_model`, `preference_source`, `preference_rank`).

### Output tables (all empty on the target instance until a Microsoft reconciliation runs with entitlements)

| Table | Holds |
|---|---|
| `samp_licenses_required_by` (86 rows from the Office/Adobe runs) | rights required per device, with `cluster`, `virtual`, `host_type`, `dual_use_rights_applied`, `edition_flexibility_applied`, `licensing_status` |
| `samp_ms_infra_lic_report` | host/VM/cluster rows: `licensing_layer` (`physical`, `virtual`, `mixed`, `cross-licensed`), `host_cpu_core_count`, `vm_cpu_core_count`, `licenses_required`, `unlicensed_reason`, `vm_movement_details` |
| `samp_win_sql_infra_report` | host, VM, cluster, vCenter, CPU/core counts, `windows_server_install`, `sql_server_install`, cloud license types |
| `samp_ms_optimization_report` | Microsoft Core License Optimization: current vs recommended vs conservative layer, cost, `potential_savings`, `host_affinity_configured` |
| `samp_ms_optimization_internal` | working JSON (`host_to_vms`, `device_installs`, `optimal_devices`) |
| `samp_device_license_assignment` | cluster license assignment (`layer`, `edition`, `license_metric`, `device`) |
| `samp_sw_client_access`, `samp_sw_client_access_*` | CAL records and breakdowns |

The reconciliation also reads cost (`SamMicrosoftLicensingCostEvaluator`) to recommend Standard vs Datacenter (host layer) vs per-VM layer; the evaluator body is protected, so the break-even rule is `UNVERIFIED`.

## 4. State on the target instance today

- `cmdb_ci_win_server` 8 rows (Windows 2003 Standard, `virtual` false, no CPU or core values, no relationships); `cmdb_ci_server` 44, `cmdb_ci_linux_server` 4. `cmdb_ci_vm_instance`, `cmdb_ci_vmware_instance`, `cmdb_ci_hyper_v_instance`, `cmdb_ci_esx_server`, `cmdb_ci_hyper_v_server`, `cmdb_ci_vcenter`, `cmdb_ci_host_cluster`, `cmdb_ci_environment`, `cmdb_environment_to_ci`: 0 rows. No `Virtualizes` relations.
- No Windows Server installs, software models or Microsoft Windows Server entitlements exist. Only Office/Visio/Project (Microsoft) and Adobe are built.

## 5. Seeded scenarios on rlwap4 (2026-10-28, build `sam-2026.10.28.1`)

Scripts: `scripts/archive/41-sam-winserver-hosts.server.js` (CIs, relations, installs), `42-sam-winserver-models.server.js` (software models), `scripts/archive/43-sam-winserver-licenses.server.js` (two deliberately wrong licenses), `44-sam-winserver-run-jobs.server.js` (reconciliation and the two Microsoft report jobs). All written live once; 41 wrote 40 records, 0 failed.

| Scenario | CIs | Installs | License bought (wrong on purpose) |
|---|---|---|---|
| Default adapter | `ITD-WSD-HOST01` (`cmdb_ci_win_server`, 2 CPU x 12 cores) + `ITD-WSD-VM01..04` (`virtual` true), 4 `Virtualized by` relations | 5 x Windows Server 2022 Standard | Standard, Per Core (with CAL), 24 rights; four VMs on one host need two sets (48) |
| VMware adapter | `ITD-WSV-VCENTER01`, `ITD-WSV-CLUSTER01`, `ITD-WSV-ESX01..03` (2 x 16 cores), `ITD-WSV-VM01..06` (`cmdb_ci_vmware_instance`), 3 `Members` + 6 `Virtualized by` | 6 x Windows Server 2022 Datacenter | Datacenter, Per Core (Physical Core), 64 rights; cluster has 96 cores |

Verified findings:
- **Default adapter links host and VM:** the first Microsoft infra report row for each VM read "VM can run on: ITD-WSD-HOST01 (standalone host)" with host 2 CPU / 12 cores. `host_cpu_core_count` is cores per CPU as written.
- **VMware DB views resolve** (`samp_vmware_vm_on_host`, `samp_vmware_host_on_cluster` return the seeded relations). `cmdb_ci_vmware_instance` has no `cpu_count`, `cpu_core_count`, `ram` or `virtual` field, only `memory`.
- **Do not write install `edition`.** (Corrects an earlier note in this section.) The platform derives `norm_edition` from the display name: the discovery models for "Microsoft Windows Server 2022 Standard/Datacenter" normalized to product Windows Server, `norm_edition` Standard/Datacenter, and the matching edition model, with no edition input. Writing `edition` on an install rebuilt its primary key (`...Standard`), created new discovery models named "... Standard Standard" / "... Datacenter Datacenter" with status `missed`, and stripped product and model from the installs. Reverted on 2026-10-28 (installs back on the original models); script 41 no longer writes it. Two orphan "missed" discovery models remain (install count 0), harmless but present.
- **Model class creates all editions.** `AutomaticSMRCreation` creates one model per Windows Server edition (Standard, Datacenter, Enterprise, Datacenter Azure), each with `discovery_map` (entitlement definition, for example DMAP0128153 for Standard) set.
- **What the generic reconciliation does with these installs** (RR0001009, after the revert): Windows Server product result PR0001018 reads licensed installs 20, unlicensed 0, over-licensed amount 1,315, true-up 0; `samp_license_metric_result` rights consumed 0 for both models (24 and 64 owned). In the workspace (Microsoft publisher page) Windows Server shows Compliant. No row in `samp_licenses_required_by` for the `ITD-WS*` devices, `samp_ms_infra_lic_report` empty, `samp_ms_optimization_report` empty. So the generic engine does not apply the core / host / cluster rules; the Microsoft core calculator did not run. Cause `UNVERIFIED`.
- **Published products list** (`samp_published_products`) is empty and read-only (no New button); the guided-setup step "Add Windows Server to the Published products list" points at the docs page "Publish a specific set of your software products". How rows get added is `UNVERIFIED` (not found in script includes or UI actions).
- Workspace screens (captures/): `sam-license-usage.png` (publisher cards), `sam-ms-publisher.png` (Microsoft publisher, product results, Windows Server Compliant). Route: `/now/softwareasset/licenseworkbench`, publisher `/now/softwareasset/publisheroverviewresults/<publisher result sys_id>`.

### Device allocations unlock the core path (2026-10-28, verified)

- The Windows Server licenses had **no allocations** (`alm_entitlement` 0 rows, `samp_device_license_assignment` 0). Per Core (Physical Core) rights are allocated to the physical server by a person: license form > Device Allocations tab, or the New form `alm_entitlement_asset` with the license pre-filled. The inline grid ("Insert a new row...") did not take typing from Playwright; the standalone form (`alm_entitlement_asset.do?sys_id=-1&sysparm_query=licensed_by=<license>`, inner frame, `g_form.setValue('allocated_to'|'quantity')`, `#sysverb_insert`) works. Driver: `scripts/ui/sam-allocate-license-ui.mjs`.
- Allocated: Datacenter 32 to `ITD-WSV-ESX01`, 32 to `ITD-WSV-ESX02` (ESX03 deliberately left out; Allocations available 64 -> 0), Standard 24 to `ITD-WSD-HOST01`. The platform derived `allocations_available`.
- Result after reconciliation (RR with the allocations) and the Microsoft report jobs: `rights_consumed` 64/64 and 24/24; `samp_licenses_required` 64 (Datacenter) and 24 (Standard); a `samp_licenses_required_by` row for `ITD-WSD-HOST01` (24, licensed). Workspace: Microsoft 2 of 4 compliant, **Windows Server Not compliant** (PR0001027 status 1, licensed installs 5, actionable installs 6), publisher "Installs requiring action" 6. Per install: the 5 Standard installs are `is_allocated` true / licensed; **all 6 Datacenter VM installs are `unlicensed_install` true**, including the 4 on the two allocated hosts.
- What the engine does NOT do yet: the Standard scenario reads fully licensed (the 2-VM-per-license limit is not enforced: 4 VMs on 24 core rights), no `samp_licenses_required_by` rows for the ESX hosts or cluster, `samp_ms_infra_lic_report` and `samp_ms_optimization_report` still empty, and no Windows Server rows among the 8 remediation options (all Office/Project/Visio). Whether a further job, the cluster preference, installation conditions or the Published products step produce these is `UNVERIFIED`.
- Datacenter license form also shows Downgrade Rights (3): Standard, Enterprise, Datacenter Azure (platform-derived), so Datacenter rights can cover Standard installs.

### Guided setup walked in the workspace (2026-10-28, verified)

- **Launch point:** Software Asset Workspace left rail > Success Portal (`/now/softwareasset/successportal`) > **Product Setups** tab (4 cards: Adobe Cloud, Microsoft 365, Microsoft SQL Server, Microsoft Windows Server, each "0 / 3 steps"). **Get Started** opens `/now/softwareasset/sam-guided-setups/<definition>` (the playbook page, 3 categories: Prerequisites, Software Asset Management Configurations, Verify Software Asset Management Configurations; switch category with the title dropdown). Opening it started the execution and showed "Your current update set has been changed to Default [Global]" (side effect of the page, no action taken). Nothing was marked complete or skipped; the Discovery plugin (`com.snc.discovery`) shows Inactive and was not activated.
- **SAM Configurations category** (17 steps): verify discovered installs, verify normalization, end-of-life installs, manage Windows Server / System Center / CIS entitlements, software models, suite inferences, users and devices, User CAL and Device CAL, client access records, installation conditions for Windows Server / CIS / System Center / Visual Studio (+ Community), disaster recovery installation conditions, **cluster preferences or allocations**, license consumption rules.
- **Installation conditions for Windows Server:** licenses are consumed in **production environments only**; the step says to create a product installation condition on the CI `Environment` field (`cmdb_ci.environment`, a choice field). `samp_product_install_condition` has no rows for Windows Server here, so nothing restricts consumption. The seeded CIs have no Environment value.
- **Cluster preferences or allocations:** the step lists `alm_entitlement_asset` rows for the Windows Server product, and shows the three allocations made by `sam-allocate-license-ui.mjs` (ESX01 32, ESX02 32, HOST01 24). It states that since Zurich a **preferred licensing assignment** can license software on hypervisor clusters through Windows Server, System Center or CIS entitlements, and that **either a preferred assignment or allocations should be used per cluster, not both**. The cluster-level route (`samp_device_license_assignment`, 0 rows) is the intended path for the VMware cluster story; not yet tried (it would replace the two host allocations, which is a delete needing confirmation).

### Experiments after the guided setup (2026-10-28, verified)

- **Environment = Production** on the 16 seeded CIs (script 41 now writes it): no change to the result (Windows Server still PR 5 licensed / 6 requiring action, Not compliant). Not the blocker.
- **Cluster preferred licensing assignment** (form `samp_device_license_assignment`, title "Cluster License Assignment": Cluster, Product, Product edition, Licensing layer physical/virtual, Product version, License metric; created through the UI form for `ITD-WSV-CLUSTER01`, Windows Server, Datacenter, physical, Per Core (Physical Core)), with the two Datacenter host allocations deleted first (user-approved; the Standard allocation to `ITD-WSD-HOST01` kept). Result (RR0001012): Datacenter `rights_consumed` **0**, `licenses_required` 0, over-licensed amount **24,640** (all 64 rights unused), Windows Server still 6 installs requiring action. So the assignment did not make the engine consume cluster cores or produce cluster rows; it is worse for the demo than the host allocations. `samp_ms_infra_lic_report` and `samp_win_sql_infra_report` remain empty.
- **Standard (default adapter):** unchanged, consumed 24/24, reads licensed.
- **Reverted (user chose, 2026-10-28):** the cluster assignment was deleted through its form and the Datacenter allocations re-added with `sam-allocate-license-ui.mjs` (ESX01 32, ESX02 32). RR0001013: Datacenter consumed 64/64, Standard 24/24, Windows Server PR0001047 5 licensed / 6 requiring action / Not compliant. This is the current demo state.
- **Per Device experiment (script 45, 2026-10-28):** a second license on the Standard model, Per Device, 3 rights (972 each) against the 5 Standard installs. Result (RR0001014, product PR0001053): **no shortfall**. The Per Core (with CAL) license (24/24 consumed) already covers all 5 installs, so the Per Device license sits unused (consumed 0, over-licensed amount 2,916) and Windows Server stays 5 licensed / 6 requiring action (the Datacenter VMs). A shortfall on Standard would need the Per Core license replaced, not supplemented. Note: a `samp_product_result` query by `product.name` is unreliable here; filter by `product=<sys_id>` (Windows Server `ac3010460b3022002d6c650d37673a24`).
- **Standard switched to Per Device (user chose both, 2026-10-28):** deleted through their forms: the Per Device experiment license, the Standard Per Core (with CAL) license and its `ITD-WSD-HOST01` allocation; then script 45 re-created one Standard license, Per Device, 3 rights (972 each), and reconciliation RR0001015 ran. Result: Windows Server **Not compliant**, 11 installs, 27% consumption, **3 licensed, 8 requiring action** (2 Standard + 6 Datacenter VMs), unlicensed 0, true-up 0. The workspace Remediation options (10) now include **Create Allocations** (Microsoft Windows Server Standard, 3 actionable rights, Per Device) and **Remove Unallocated Installs** (3). No Purchase Rights option or true-up cost for Windows Server, unlike Office (unlicensed 4, Purchase Rights $1,756); why is `UNVERIFIED` (the Per Device rights are not yet allocated to devices; the "Create Allocations" remediation is the platform's own route and was not clicked). Datacenter keeps Per Core (Physical Core) 64 rights, allocated 32 + 32 to ESX01/ESX02, consumed 64/64. Screenshot: `captures/sam-ms-pd-remediation.png`.
- Not yet tried: the playbook steps "Set up environments in the CMDB" / "Run health checks", Discovery-sourced data (the plugin is inactive), whether the Microsoft calculator needs discovery-created `samp_ms_*` input rows rather than manual CIs. `UNVERIFIED`.

## 6. Current demo state and the shortfall decision (2026-10-29, RR0001020)

- Demo owner delegated the shortfall to me. Chosen story: **Standard is short, Datacenter is fine.** Standard Per Device 3 rights vs 5 installs: Windows Server reads Not compliant (status 1), workspace remediation options Create Allocations and Remove Unallocated Installs. Datacenter Per Core 64 rights, allocated 32 + 32, consumed 64/64.
- Tried and rejected 2026-10-29: allocation to `ITD-WSV-ESX02` cut from 32 to 16 (UI form, `scripts/ui/sam-update-allocation-ui.mjs`), reconciliation RR0001019. Result: rights consumed 48 of 64, unlicensed 0, product still status 1. The engine counts only what is allocated and does not flag the unallocated cores, so a partial allocation does not create a shortfall (and idles 16 rights). Reverted to 32 and re-reconciled (RR0001020).
- Still missing and `UNVERIFIED`: a true-up dollar amount for Windows Server, the Standard 2-VM rule, rows in `samp_ms_infra_lic_report`.
- The Microsoft publisher card on License usage reads 40% compliant (2 of 5 products): Office (true-up $1,756) and Windows Server not compliant, Visio/Project/others compliant or over-licensed. Capture: `captures/sam-license-workbench-1029.png`.

## Next

1. Find why the Microsoft core calculator does not produce rows (Published products `samp_published_products`, installation conditions).
2. Guided setup tasks that were completed or left open: `reference/flows/SAM_guided_setups.md`, last section.

## 7. Drift check 2026-11-06 (read-only): no drift

The decision in section 6 still holds. Where to read the state, because the three result levels look different:

| Level | Table | Standard reads | Meaning |
|---|---|---|---|
| Product result | `samp_product_result` (PR0001136, RR0001024, latest) | status 1 Not compliant; 3 licensed, 8 actionable installs, unlicensed 0 | The one the workspace shows as "Windows Server Not compliant". Identical in RR0001015 to RR0001024 |
| Software model result | `samp_software_model_result` | status 0, unlicensed 0, true-up 0, spend 3,645 | Reads 0 in every run; it is not the compliance flag |
| Metric result | `samp_license_metric_result` (Per Device) | rights 3, consumed 3, available 0, `not_allocated_in_use` 3, unlicensed 0 | Consumption is capped at the rights owned |

Why 3 of 5: the Per Device `samp_licenses_required_by` rows name `ITD-WSD-VM01`, `VM02` and `VM03` as licensed; the other two Standard installs (`ITD-WSD-HOST01`, `ITD-WSD-VM04`) have `unlicensed_install` true and make up the "actionable" count with the 6 Datacenter VM installs (2 + 6 = 8). The install rows are unchanged since 2026-10-28 15:40. So the shortfall is real and unlicensed shows 0 because the engine caps consumption, not because Standard became compliant. Reading only the model or metric result misleads; check the product result.

## 8. Standard host where SAM recommends Datacenter (patch 5b, verified 2026-11-23)

Built by the ITAM Demo Builder recipe `sam-windows-server-edition` 0.2.0. Evidence (instance, records, numbers): `../instance-notes/rlwap2_patch5b_reverification.md`, section "Microsoft server licensing builds".

### Stage ladder

1. **Servers:** a physical host (`cmdb_ci_win_server`, `virtual` false) with many Windows Server VMs (`cmdb_ci_win_server`, `virtual` true), each linked by Virtualized by, with a Windows Server Standard install on the host and every VM. Script `129-sam-server-estate.server.js` stands in for Discovery.
2. **Normalization:** the installs' discovery model must be normalized (product Windows Server, edition Standard) and mapped to the edition's software model (`cmdb_sam_sw_discovery_model.model`). Record the install version the way the instance already normalizes it: `Microsoft Windows Server 2022 Standard` with version `2022` joined an existing normalized discovery model at once.
3. **Standard licence:** create and publish it on the Software Asset Workspace form (Perpetual, Per Core (with CAL), 16-core packs). Allocate it to the **host** on the Device Allocations form.
4. **Datacenter licence (optional):** Perpetual + Software Assurance with start and end dates, for an SA renewal angle.
5. **Reconciliation** (Execute Now). It sets `software_model` on the installs and writes one `samp_ms_optimization_report` row for the host.

### What the platform computed

- **Current:** "Microsoft Windows Server 2022 Standard Licenses (32 cores licenses)", with the cost of the 32 allocated cores.
- **Recommended:** "Microsoft Windows Server 2022 Datacenter Licenses (32 cores licenses)" at the physical layer, cheaper, with `potential_savings` filled in.
- **Conservative:** "Windows Server DC licenses with Software Assurance at Physical layer".
- `recommendation_details`: "licensing the installations with Microsoft Windows Server 2022 Datacenter Licenses at the physical layer is the most cost-effective decision".

### How the comparison is priced (verified)

- **The current cost is the allocated Standard cores only.** 14 VMs on a 32-core host were costed as 32 Standard cores. The Standard two-VMs-per-set rule is not charged, so the report does not show the extra Standard sets 14 VMs would need. This confirms, on 5b, that the 2-VM rule is not enforced (section 5).
- **Datacenter is priced at the weighted average unit cost of every Datacenter licence of that version on the instance,** not only the build's. On the verified instance that average (37.90 per core) was below the Standard price (74), so Datacenter won on price alone. Where Datacenter licences cost more per core than Standard, whether the optimizer then recommends Datacenter for a dense host is `UNVERIFIED`.

### Traps

- **Installs get `software_model` only from reconciliation** (`../relationships/SAM_Discovery_to_Software_Model_Mapping.md`, stage D). Before reconciliation, check `discovery_model.model` instead.
- **A new version may not normalize.** "Microsoft Windows Server 2025 Standard" with version `10.0.26100` got a discovery model with status `missed` (no product, edition or version) on patch 5b, although content holds Windows Server 2025 definitions. Models created on the form did not help. Normalize the discovery model by hand, or use a version the instance already normalizes.
- **Software Assurance does not reach renewals (5b, as on 5a).** A Perpetual + SA licence created on the form reads `maintenance` true with start and end dates, but `maintenance_expiration_date` stays empty, and the renewals calendar reads that field.
- **Existing licences take part.** Every licence of the version (allocated or not) sets the Datacenter price, so pick a version whose licences you control, or state the prices in the story.

