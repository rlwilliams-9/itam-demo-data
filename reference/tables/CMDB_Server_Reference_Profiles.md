Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_sam_workspace 11.0.18 | Verified: 2026-11-02 (rlwap4 read-only query of the R760 model, `ITD-*` server CIs and VMware VMs; everything marked MOCK is a proposed value, not on the instance)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# Server reference profiles (mock operational data)

Purpose: when a build needs a server CI, copy its operational fields from here instead of inventing them. Each profile ties the **hardware model record** (what the model says) to the **CI record** (what Discovery reports). Inputs for the SAM calculators are listed in `SAM_CMDB_Success_Advisor.md` and the `SAM_Publisher_Packs_*` docs.

Status key: **ON INSTANCE** = read from rlwap4 on 2026-11-02. **MOCK** = proposed value, not on the instance yet. CPU, RAM and power figures are typical vendor configurations, not checked against vendor pages (`UNVERIFIED`); change them freely, but keep the rules in section 1.

## 1. Rules that keep the numbers consistent

- `cpu_count` = physical sockets. `cpu_core_count` = cores **per socket**. `cpu_core_thread` = threads per core (1 = no hyper-threading, 2 = on). Logical processors = `cpu_count` x `cpu_core_count` x `cpu_core_thread`.
- `cmdb_hardware_product_model.socket_count` must equal the CI's `cpu_count`. The model field is entered by hand (Discovery does not set it) and drives the Oracle Standard Edition socket rule.
- `cpu_name`, `cpu_manufacturer` and `cpu_speed` (MHz) must be filled for the Oracle and Microsoft core-factor lookup (`samp_processor_map`); on the target instance only 56 of 937 computers have `cpu_name` today.
- A VM has `virtual` = true and its own `cpu_count` / `cpu_core_count` (vCPUs), plus a `Virtualized by` relation to its host. The class `cmdb_ci_vmware_instance` has no CPU fields at all; use `cmdb_ci_win_server` or `cmdb_ci_linux_server` with `virtual` = true when a VM needs cores.
- Fill `environment`, `assigned_to` (Beth Anglin, by name) and the three CPU fields on every server CI that hosts installs, or the CMDB success advisor counts the installs as gaps.
- Tag every record with the source tag (`reference/instance-notes/source_tag_convention.md`); never write `sys_updated_on` or `discovery_source`-style fields the platform computes (see section 4).

## 2. Hardware model profiles (`cmdb_hardware_product_model`)

| Profile | Model record | Manufacturer | Model number | Rack units | Power (W) | `socket_count` | Status |
|---|---|---|---|---|---|---|---|
| A | PowerEdge R760 | Dell Inc. | PE-R760 | 1 on the record (vendor spec is 2U: fix) | empty on the record (MOCK 1100) | empty on the record (MOCK 2) | **ON INSTANCE** (model and 4 assets `ITD-HW-000031..34`); `socket_count` and `power_consumption` are empty, `rack_units` reads 1 |
| B | ProLiant DL380 Gen11 | Hewlett-Packard | DL380-G11 | 2 | 1000 | 2 | MOCK (model not on instance) |
| C | ThinkSystem SR655 V3 | Lenovo | SR655-V3 | 2 | 750 | 1 | MOCK (model not on instance) |
| D | ESX host (on `cmdb_ci_esx_server`) | model record (name not read) | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED | **ON INSTANCE** as 3 CIs `ITD-WSV-ESX01..03` sharing that model |

New models: category Server, `useful_life` 36 months (same as the other 22 models), and the lookup key manufacturer + model number, as in `scripts/01-hardware-models.mjs`.

## 3. CI operational profiles

All CIs: `environment` Production, `assigned_to` Beth Anglin, `install_status` Installed, `virtual` as shown. `ram` is in MB.

| Profile | Class | Example name | OS | `virtual` | `cpu_count` | `cpu_core_count` | `cpu_core_thread` | `cpu_name` | `cpu_manufacturer` | `cpu_speed` (MHz) | `ram` | Logical CPUs | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | `cmdb_ci_server` today (target `cmdb_ci_win_server`, see section 5) | ITD-SV-000031..34 (the 4 R760 CIs) | Windows Server 2025 | false | 2 | 24 | 2 | Intel(R) Xeon(R) Gold 6442Y | Intel | 2600 | 524288 | 96 | CIs **ON INSTANCE** with the OS; every CPU, RAM, environment and assigned-to field is empty, so all values here are MOCK to fill |
| B | `cmdb_ci_linux_server` | ITD-SV-000041 | Red Hat Enterprise Linux 9 | false | 2 | 32 | 2 | Intel(R) Xeon(R) Gold 6430 | Intel | 2100 | 262144 | 128 | MOCK |
| C | `cmdb_ci_linux_server` | ITD-SV-000042 | Red Hat Enterprise Linux 9 | false | 1 | 32 | 2 | AMD EPYC 9354P | AMD | 3250 | 262144 | 64 | MOCK |
| D | `cmdb_ci_esx_server` | ITD-WSV-ESX01..03 | ESX (as stored) | false | 2 | 16 | 2 | (empty) | (empty) | (empty) | 262144 (on instance) | 64 | **ON INSTANCE**: 2 x 16 cores and RAM set; `cpu_core_thread`, `cpu_name`, manufacturer, speed, `environment`, `assigned_to` empty (MOCK to add; 2 threads assumed) |
| V1 | `cmdb_ci_win_server` | ITD-WSD-VM01..04 | Windows Server 2022 | true | 1 | 4 (VM01, 02) or 8 (VM03, 04) | 2 | (empty) | (empty) | (empty) | 16384 (VM01, 02) or 32768 (VM03, 04) | 8 or 16 | **ON INSTANCE** as VMs of `ITD-WSD-HOST01`, all filled; `cpu_name` family empty |
| V2 | `cmdb_ci_linux_server` | ITD-VM-000051 | Red Hat Enterprise Linux 9 | true | 1 | 8 | 1 | (inherit host) | (inherit host) | (inherit host) | 32768 | 8 | MOCK |
| V3 | `cmdb_ci_vmware_instance` | ITD-WSV-VM01..06 | (not read) | class has no field | none | none | none | none | none | none | `memory` only (16384 or 32768) | n/a | **ON INSTANCE**; cannot carry cores (class limit) |

Relationships to build with each profile (relation types already on the target instance, ids in script 41): VM `Virtualized by` host; ESX host `Member of` cluster `Members`; cluster under vCenter `ITD-WSV-VCENTER01`.

Which calculation each profile feeds:

| Profile | Calculations it supports |
|---|---|
| A | Windows Server Per Core (physical, 2 x 24 = 48 cores; the default-adapter story host `ITD-WSD-HOST01` is 2 x 12 with 128 GB RAM instead), SQL Server Per Core, Oracle Per Processor (core factor 0.5 -> 24 processors) |
| B | Oracle Database on a physical host (NUP minimum and Per Processor), IBM PVU, Red Hat Per Socket-pair (2 sockets = 1 right) and Per Core (64) |
| C | Single-socket cases: Red Hat socket-pair (1 socket still needs 1 right), Oracle SE2 socket rule (1 of 2 allowed) |
| D | VMware vSphere Per Core (2 x 16, at the 16-core-per-processor floor), cluster aggregation for Oracle and Windows Server |
| V1, V2 | Sub-capacity: VM cores capped by host capacity, per-VM licensing, Windows Server virtual layer |

## 4. Discovery as the source (decision 2026-11-02)

The data source for every CPU, memory and OS field is ServiceNow Discovery. Expected population (`UNVERIFIED`: the exact probe or pattern per class has not been read on rlwap4):

Today's `discovery_source` on the target instance (read 2026-11-02): the four R760 CIs `ITD-SV-000031..34` read `SNAssetManagement` (the HAM asset-to-CI path created them); the host, VM and ESX CIs from script 41 are empty. No `ITD-*` server CI reads a Discovery value.

| Field | Discovery source | Notes |
|---|---|---|
| `cpu_count`, `cpu_core_count`, `cpu_core_thread`, `cpu_name`, `cpu_manufacturer`, `cpu_speed`, `ram`, `os`, `os_version` | Windows and Linux server discovery patterns (WMI/PowerShell, SSH) | Windows pattern step "Insert System, OS, and CPU data to cmdb_ci_win_server" writes the three counts |
| ESX host CPU fields, `Virtualized by`, cluster `Members` | vCenter discovery (VMware patterns) | VM guest cores come from the guest's own discovery, not vCenter |
| `model_id`, `serial_number`, `manufacturer` | Discovery hardware data, linked to the model by the IRE | `cmdb_hardware_product_model.socket_count` is NOT discovered: enter it on the model |
| `environment`, `assigned_to`, `cloud_provider`, `cloud_license_type` | NOT discovered: set by a person or a CMDB data-management rule | Stays a manual or governance step |
| Installs (`cmdb_sam_sw_install`) | Discovery software data; SCCM, Jamf and Tanium as other install sources | See `SAM_Discovery_Sources_and_Installs.md` |

Decision (2026-11-02): Discovery cannot run (no reachable environment), so the demo keeps the stand-in. Scripts 41, 70 and 72 write the CI fields the way a feed would, and script 72 labels the source (`discovery_source` = ServiceNow). `last_discovered` and other platform-computed fields are still not written.

## 5. Gaps found in the live read (2026-11-02)

Update (same day): script 72 simulated Discovery on 18 CIs (profiles A, D, V1, V3): CPU, RAM and `cpu_name` family filled, `discovery_source` = ServiceNow (R760 CIs changed from SNAssetManagement). Resolved below: CPU/RAM on the R760 CIs, `cpu_name` family, ESX `cpu_core_thread`. Still open: the model record, class, `environment`, `assigned_to`. See `manifests/software-asset-management.md`.

- **Update 2026-11-03 (live read):** all 12 physical server CIs now have `cpu_name`, `cpu_manufacturer`, `cpu_speed` and a `processor_name` reference (the "no `cpu_name`" bullet and the ESX gaps for name, manufacturer and speed below are resolved). Still empty: `environment` and `assigned_to` on the R760 CIs and ESX hosts, and `socket_count` on the R760 model. `cmdb_ci_vmware_instance` has `cpus` (empty) and `memory`. Per-calculation field requirements: `SAM_Server_CI_Data_Requirements.md`.
- **R760 model record:** `rack_units` 1 (vendor spec 2U), `socket_count` and `power_consumption` empty. Fixing it is a model edit (a write): needs your go-ahead and a script in `scripts/`.
- **R760 CIs are class `cmdb_ci_server`**, not `cmdb_ci_win_server`, with OS Windows Server 2025, and none has a CPU, RAM, environment or assigned-to value. The CPU fields exist on `cmdb_ci_computer`, so they can be filled in place. Whether to reclass them to `cmdb_ci_win_server` is a separate decision (reclassing is a bulk update).
- **Names:** the R760 CIs are `ITD-SV-0000nn`, not `ITD-SRV-`. Use `ITD-SV-<seq6>` (the mock Linux rows above follow it) for hardware-backed servers.
- **No `cpu_name`, `cpu_manufacturer` or `cpu_speed` on any `ITD-*` server CI**, so the core-factor lookup has nothing to match.
- **ESX hosts** lack `cpu_core_thread`, `environment` and `assigned_to`.

## See also
- `CMDB_Base_Data_Realism.md` (the same profiles applied to base data by scripts 123-125)
- `CMDB_Models.md` (`socket_count`, model fields)
- `CMDB_cmdb_ci_and_Classes.md` (CI classes)
- `SAM_CMDB_Success_Advisor.md` (which CI fields the advisor counts)
- `SAM_Publisher_Packs_Overview.md`, `SAM_Windows_Server_Licensing.md` (what the calculators read)
- `scripts/archive/41-sam-winserver-hosts.server.js`, `scripts/70-sam-advisor-ci-attributes.server.js` (how hosts and CPU fields were seeded)
