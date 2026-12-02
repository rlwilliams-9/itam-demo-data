Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_sam_workspace 11.0.18, sn_itam_samp / sn_samp_ibm_lic (versions not read) | Verified: 2026-11-03 (rlwap4 read-only: calculator source read over REST, live `cmdb_ci_server` and processor-map data)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# Server CI data required by each SAM calculation

Purpose: for each licence calculation, which server CI fields it reads, how it uses them, which server types can feed it, and what breaks when a field is empty. Use with `CMDB_Server_Reference_Profiles.md` (the mock values per profile) and the `SAM_Publisher_Packs_*` docs (the product rules).

## How to read this

Every statement carries one of three levels:

- **CODE**: read in the script include source on the target instance on 2026-11-03.
- **DOC**: taken from the platform's own metric descriptions or an earlier doc in this repo. The class that does the work is protected (REST returns an empty script body), so the formula is not confirmed in code. Protected on the target instance: `SamLicensingValidator`, `SamServerLicenseCalculator`, `PerProcessorLicenseCalculator`, `PerCoreLicenseCalculator`, `SamOracleLicenseCalculator`, `SamRedHatPerCoreLicenseCalculator`, `SamPerSocketPairForRedHatCloudLicenseCalculator`, `SamIBMCalLicenseCalculator`, `SamIBMCoreLicenseCalculator` and the other `sn_itam_samp` / `sn_samp_ibm_lic` calculators (about 40 classes).
- **INSTANCE**: read from rlwap4 data.

Anything else is `UNVERIFIED`.

## 1. Rules that apply to every calculation

| Rule | Level |
|---|---|
| The Microsoft and VMware calculators read the device from **`cmdb_ci_computer`** (`getDeviceToInfoMap`, `new GlideRecord('cmdb_ci_computer')`). A CI that is not a `cmdb_ci_computer` descendant (for example `cmdb_ci_vmware_instance`, which extends `cmdb_ci_vm_instance`) is never found, so it cannot be licensed per core. Use `cmdb_ci_win_server` / `cmdb_ci_linux_server` with `virtual` = true for a VM that needs cores | CODE |
| Fields read: `cpu_count` (sockets), `cpu_core_count` (cores per socket), `cpu_core_thread`, `virtual`, `sys_class_name`. Host licensable cores = `cpu_count` x `cpu_core_count` (no thread factor; report columns `host_cores` and `vm_cores` are both `cpuCount * cpuCoreCount`) | CODE |
| VM vcores = `cpu_count` x `cpu_core_count` x `cpu_core_thread`, then the `min_core_per_vm` floor (text written by `SamLicenseConsumptionSummaryUtil.getVMRights`) | CODE |
| The Microsoft device map does `parseInt(getValue(...))` with **no default**. An empty `cpu_count`, `cpu_core_count` or `cpu_core_thread` becomes `NaN`, so the arithmetic yields no number. Always fill all three on every server CI that carries an install. (What the evaluator then prints is `UNVERIFIED`; its class is protected.) | CODE |
| Defaults that exist elsewhere: Microsoft-cloud per-processor calculator uses thread = 1 and count/cores = 0 when empty; the Oracle PaaS reclamation job uses `cpu_count` = 1 when empty; the cloud recommendation uses thread = 1 | CODE |
| `cpu_count` means physical sockets, not logical CPUs. `cpu_core_count` is cores **per socket** | DOC (profile rules, `CMDB_Server_Reference_Profiles.md` section 1) |
| Reconciliation keys on installs: a server with no install of the product consumes nothing, even if its host is licensed | DOC |
| Host-to-VM and host-to-cluster links come from `cmdb_rel_ci`: `Virtualized by::Virtualizes` (VM is parent, host is child) and `Members::Member of` (cluster is parent, host is child), resolved by `SampVirtualizationAdapter` (protected) | DOC (`SAM_Windows_Server_Licensing.md`) |
| The result `samp_license_consumption_details` stores `processor_count`, `core_count`, `thread_count`, `core_factor`, `notes`; the workspace explanation text is rebuilt from them | CODE |

## 2. Calculation by calculation

| Calculation | Fields read | Formula and floors | Needs | Level |
|---|---|---|---|---|
| **Windows Server Per Core (Physical Core)**, host layer | Host `cpu_count`, `cpu_core_count`; installs on the host or on a VM it hosts | `Max(processors x Max(min_core_per_processor, cores), min_core_per_server)`, defaults 8 per processor and 16 per server for the "with CAL" metric. Extra rights when active OSEs exceed licensable cores (`max_active_ose_per_server` 2, additional rights = OSE count minus licensable cores) | VM-to-host relation if installs are on VMs; cluster `Members` relation to evaluate a cluster as one grid | CODE (formula text, OSE) / DOC (defaults) |
| **Windows Server Per Core (Virtual OSE)**, VM layer | VM `virtual` = true, `cpu_count`, `cpu_core_count`, `cpu_core_thread` | `Max(vcores, min_core_per_vm)`, default 8 | `Virtualized by` host (the infrastructure report row says "VM can run on: host") | CODE (vcores, floor) / DOC (default 8) |
| **Microsoft infrastructure report** (`samp_ms_infra_lic_report`) | Host and VM: all three CPU fields (`host_cpu_*`, `vm_cpu_*`); layers `physical`, `virtual`, `mixed`, `cross-licensed` | Chooses the cheapest layer; stores both host and VM core figures | Host and VM both present, relation resolved | CODE |
| **SQL Server infra report** (`SamWindowsSQLInfraReportGenerator`) | Physical: `installed_on.cpu_count`, `cpu_core_count`. VM: `cpu_count`, `cpu_core_count`, `cpu_core_thread` plus its host's count and cores from the host view. Cloud: host from `cmdb_rel_ci` child | Per-core SQL on host or VM, same floors | Same as above | CODE |
| **Microsoft Per Processor in cloud** (`PerProcessorForMicrosoftCloudLicenseCalculator`) | VM `cpu_count`, `cpu_core_count`, `cpu_core_thread` | vcpu = count x cores x thread; rights = `Max(vcpu, min_core_per_vm)` (note says 8 core minimum); core rights / **16** = processor rights | VM class under `cmdb_ci_computer`, cloud install | CODE |
| **VMware Per Core** (`SamVMWarePerCoreCalculator`) | ESX host `cpu_count`, `cpu_core_count`, `virtual` | `Max(cores, min_core_per_processor) x sockets`, default floor **16** cores per processor. Validators: `max_sockets_per_server`, `max_core_per_processor` (32 on Per Processor), `max_servers_per_vcenter` (all unlimited by default) | ESX host (`cmdb_ci_esx_server` extends computer), vSphere install on it, cluster/vCenter relations for the server cap | CODE |
| **Oracle Per Processor** | Host `cpu_core_count`, `cpu_count`; `cpu_name` or `cpu_type` (normalized to `processor_name`, see section 3) | Cores x **core factor** (`samp_processor_factor_map.oracle_core_factor`, XEON 0.5), then a processor count; Oracle NUP minimum 25 per processor | Host CI with the three CPU fields and a matching processor definition | DOC |
| **Oracle SE / SE2 socket rule** | `cpu_count` and `cmdb_hardware_product_model.socket_count` (host's `model_id`) | Violation when sockets exceed `max_sockets_per_server` (2; per-edition handling `UNVERIFIED`). The Oracle health scan flags Standard Edition installs whose host model has `socket_count` empty or 0 | Model record with `socket_count` set by hand | CODE (health scan) / DOC (rule) |
| **Oracle PaaS / cloud reclamation** (`SampOracleRCForInstallsJob`) | IaaS: `samp_virtual_installs_on_cloud.hostrel_parent.cpus`. PaaS: `cpu_count` (default 1) x `cpu_core_count` x `cpu_core_thread` | vCPU size compared with the max instance size on cloud (default 8; 16 default for the standard edition type 0) | Cloud host relation or computer CI | CODE |
| **IBM PVU** | Host `cpu_name` or `cpu_type` (normalized), `model_id` display name, `cpu_count`; cores from the ILMT/ASP feed | PVU per core from `ibm_pvu_map`: all conditions (normalized CPU name, model display name, `cpu_count`) must match, first active match wins, else "Default Mapping" (100). Xeon: 70 if `cpu_count`<=2, 100 if 3-4, 120 if >4; EPYC 70 | ILMT or ASP-shaped feed for the cores; the map result is stamped on the ILMT metadata row | CODE (mapping) / DOC (rest) |
| **Red Hat Per Socket-pair** | `cpu_count` (sockets), `virtual` | Host: sockets / 2, rounded up, so one socket still needs 1 right; VM pairs for virtual (`max_sockets_per_right` 2, `max_vms_per_right` 2) | `cmdb_ci_linux_server` (or RHV/VMware host), RHEL installs | DOC |
| **Red Hat Per Core** | `cpu_count` x `cpu_core_count`; VM cores capped by host capacity | Physical, virtual or hybrid | Linux host/VM, allocations to host or VM only | DOC |
| **On-premises to cloud recommendation** (`SampGenerateCloudRecommendation`) | `cpu_count` x `cpu_core_count` x (`cpu_core_thread` or 1), `ram` | Adds a buffer percentage to vcpus and RAM before picking a cloud size | Computer CI with the CPU fields and `ram` (MB) | CODE |

## 3. Processor name and core factor (Oracle, IBM, Microsoft factor lookup)

CODE, `ProcessorNormalizationUtil` and `IBMPVUMapping`:

1. The CI's `cpu_type` is read first, then `cpu_name` if `cpu_type` is empty. If both are empty no processor name is found and no factor applies.
2. `samp_processor_map` (71 rows on the target instance, content) rows match the text with regular-expression conditions; the first specific match wins (for example any text containing "xeon" gives `XEON`; "AMD EPYC 9xx4" gives `EPYC`; `Apple M` rows exist). Otherwise the filter rows strip noise words such as `(r)`, `(tm)`, `intel`, `cpu`, `@` and clock speeds.
3. A `samp_processor_definition` row is found or created per processor name + `cpu_core_count` (+ `cpu_speed` for UltraSPARC T1; + `purchase_date` for Itanium 93XX). The CI's `processor_name` reference is set to it.
4. `samp_processor_factor_map` conditions (processor name, `cpu_core_number`, speed, purchased date) choose `oracle_core_factor` and `microsoft_core_factor` for the definition (`core_factor_mapping`).

INSTANCE (read 2026-11-03): all 12 physical `cmdb_ci_server` / `cmdb_ci_win_server` / `cmdb_ci_esx_server` demo CIs now have `cpu_name`, `cpu_manufacturer`, `cpu_speed` and a `processor_name` reference. Five XEON definitions exist (4, 8, 12, 16, 24 cores) and all map to factor map "SPARC T4, SPARC T5, XEON" (Oracle 0.5, Microsoft 1). `cpu_type` is empty everywhere (so `cpu_name` is used). EPYC has a factor map row (Oracle 0.5) and an IBM row (70 PVU/core), so the mock Linux profile C works once built.

## 4. What each server type must carry

"Fill" = set on the CI; "relation" = a `cmdb_rel_ci` row. Class column is the class that works for the calculators (all under `cmdb_ci_computer`).

| Server type | Class | Fields required | Relations | Feeds |
|---|---|---|---|---|
| Physical Windows server | `cmdb_ci_win_server` (or `cmdb_ci_server`; the 4 R760 CIs are still `cmdb_ci_server`) | `virtual` false, `cpu_count`, `cpu_core_count`, `cpu_core_thread`, `cpu_name`, `cpu_manufacturer`, `cpu_speed`, `ram`, `os`, `environment`, `assigned_to`, `model_id` (with `socket_count` on the model) | none required; the host side of every VM link | Windows Per Core physical, SQL per core, Oracle Per Processor, IBM PVU |
| Physical Linux server | `cmdb_ci_linux_server` | same as above | none | Red Hat socket-pair and per core, Oracle on Linux, IBM PVU |
| ESX host | `cmdb_ci_esx_server` | same CPU fields; `os` ESX | VM `Virtualized by` host; host `Member of` cluster; cluster under `cmdb_ci_vcenter` | VMware Per Core, host layer for Windows/Oracle on VMs |
| VM that needs cores | `cmdb_ci_win_server` or `cmdb_ci_linux_server`, `virtual` = true | `cpu_count`, `cpu_core_count`, `cpu_core_thread` (vCPUs), `ram`, `os`, `environment`, `assigned_to` | `Virtualized by` host | Windows Per Core virtual, SQL per core, Red Hat per core on VM |
| VM record from vCenter | `cmdb_ci_vmware_instance` | `memory`; the class has `cpus` but no `cpu_count`/`cpu_core_count`/`virtual` | `Virtualized by` host | Relation and RAM only; **cannot** be licensed per core by the Microsoft or VMware calculators (they read `cmdb_ci_computer`) |
| Cluster | a hypervisor cluster class (exact class `UNVERIFIED`; `SAM_Windows_Server_Licensing.md` lists the supported ones) | none of its own | `Members` hosts | Groups hosts into one grid for cluster licensing |
| vCenter | `cmdb_ci_vcenter` | none of its own | clusters under it | `max_servers_per_vcenter` check |
| Cloud VM (Azure/AWS) | cloud VM class (`cmdb_ci_vm_instance` family) | vCPUs: `cpus` on the cloud host relation parent (`samp_virtual_installs_on_cloud`); `cmdb_ci_computer` VMs use the three CPU fields | cloud host relation | Oracle cloud reclamation, Microsoft per processor in cloud, `samp_cloud_host_configuration` |
| Container | the Docker container class (`ReconciliationConstants.DOCKER_CONTAINER`; table name `UNVERIFIED`) | `v_cpu` (read as cores, count fixed at 1, thread 1, treated as virtual) | none | Microsoft per core with container support |

## 5. Fields people set, not Discovery (CMDB success advisor)

CODE, `SAMPHealthScanUtil` and `SAMPOracleHealthScanUtil`. These do not change a licence number; they flag installs as data gaps:

| Check | Field test |
|---|---|
| VM installs whose host lacks CPU data | host `cpu_count` empty or 0, or `cpu_core_count` empty or 0 |
| Installs on a computer lacking CPU data, **excluding dev** | `installed_on.cpu_count` or `cpu_core_count` empty or 0, **and** `installed_on.environment` empty or not containing "dev" (so a Development server is not flagged) |
| Installs without an environment | `installed_on.environment` empty |
| Installs without an owner | `assigned_to` empty |
| Oracle: hosts, VMs and Solaris servers | `cpu_count`, `cpu_core_count`, `processor_name` present and not 0 |
| Oracle Standard Edition on a host whose model has no sockets | `model_id.socket_count` empty or 0 |

## 6. State on the target instance against these requirements (INSTANCE, 2026-11-03)

| CI group | CPU fields, `cpu_name`, `processor_name`, RAM | `environment` | `assigned_to` | Model `socket_count` | Gap |
|---|---|---|---|---|---|
| `ITD-SV-000031..34` (R760, class `cmdb_ci_server`) | filled (2 x 24 cores, 2 threads, Xeon Gold 6442Y, 512 GB) | **empty** | **empty** | **empty** | Environment, owner, model sockets; class is not `cmdb_ci_win_server` (decision pending) |
| `ITD-WSD-HOST01` (win server, physical) | filled (2 x 12, Xeon Silver 4410Y, 128 GB) | Production | Beth Anglin | n/a: model reads "Unknown" | none for the calculators |
| `ITD-WSD-VM01..04` (win server, virtual) | filled (1 x 4 or 1 x 8, 2 threads) | Production | Beth Anglin | n/a | none |
| `ITD-WSV-ESX01..03` (ESX) | filled (2 x 16, 2 threads, Xeon Gold 6426Y, 256 GB) | **empty** | **empty** | n/a: model reads "Unknown" | Environment, owner |
| `ITD-WSV-VM01..06` (`cmdb_ci_vmware_instance`) | `memory` only; `cpus` empty | n/a | n/a | n/a | By design: relation-only, cannot carry cores |
| Mock Linux profiles B, C | not on instance | | | | Build if Red Hat or Oracle-on-Linux demos are needed |

Corrections to `CMDB_Server_Reference_Profiles.md` (stamped 2026-11-02): section 3 profile D says `cpu_name`, manufacturer and speed are empty on the ESX hosts and section 5 says no `ITD-*` server CI has `cpu_name`; both are out of date after script 72 (all 12 now have them). `cmdb_ci_vmware_instance` is described as having no CPU fields; it has `cpus` (empty) and `memory`, but still no `cpu_count`, `cpu_core_count` or `virtual`.

## 7. Open items

- Behaviour with an empty `cpu_core_thread` on a host or VM (the device map yields `NaN`): not run, so the evaluator's result is `UNVERIFIED`.
- The protected Oracle, Red Hat and generic per-processor calculators: formulas above are from metric descriptions and earlier docs, not code. A server-side `GlideRecord` read (or a background script that prints the class) would confirm them, but the classes may be protected from that too.
- Whether the Microsoft calculator applies the thread factor to a physical host in "Per Core" (the report columns say no; the consumption text mentions threads only for VMs).
- How a server with `environment` = Development changes any licence number (the health scan excludes it from the gap count; calculators were not seen to read `environment`).

## See also

- `CMDB_Server_Reference_Profiles.md` (mock values per server profile)
- `SAM_CMDB_Success_Advisor.md` (gap counts and the advisor job)
- `SAM_Windows_Server_Licensing.md`, `SAM_Publisher_Packs_Overview.md`, `SAM_Publisher_Packs_Oracle.md`, `SAM_Publisher_Packs_IBM.md`, `SAM_Publisher_Packs_Other.md` (product rules)
- `scripts/72-sam-server-discovery-attributes.mjs` (how the CPU fields were filled)
