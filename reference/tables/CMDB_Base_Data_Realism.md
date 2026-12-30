Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_samp 1.0.0, sn_sam_workspace 11.0.18 (last read on patch 5a, not re-read) | Verified: 2026-11-17 (rlwap4 read-only probes and dry runs of scripts 123-125; rlwap2 read-only REST samples. Profile CPU/RAM figures are typical vendor configurations, `UNVERIFIED` against vendor pages)

# Base data realism: target values for CPU, RAM, OS, environment and owner

Purpose: say what "realistic" means for the CI fields SAM and HAM demos read, for **base data** (rows without the `source:itam-demo-data` tag: platform sample data, earlier demo kits, imports), and where each value comes from. Scripts 123, 124 and 125 apply these rules, fill-only. Use this doc to decide what a base CI should hold before a demo, and to read what those scripts changed.

Related: `CMDB_Server_Reference_Profiles.md` (the demo server profiles these rules reuse), `SAM_Server_CI_Data_Requirements.md` (which calculator reads which field), `SAM_CMDB_Success_Advisor.md` (what the advisor tiles count), `reference/instance-notes/rlwap4_os_inventory.md` (the make/OS inventory and the script 50/53 OS values), `reference/instance-notes/source_tag_convention.md` (the base-data exception and how to audit a change).

## 1. What base data looks like (read 2026-11-17)

| Problem | The reference instance (reference, reads only) | The target instance (base scope) | Why it matters |
|---|---|---|---|
| Server CIs with no CPU data | 5,745 (audit) | 40 servers with at least one empty CPU or RAM field (none with an empty `cpu_count`) | Per-core calculators get `NaN` for an empty count (`SAM_Server_CI_Data_Requirements.md` section 1) |
| Install hosts with no CPU or RAM | 9,006 installs (audit) | 43 hosts (40 Intel MacBooks, 3 Dell Pro 14): `ram` empty on all 43, CPU counts on 3 | Advisor "missing CPU" tile; on-prem-to-cloud recommendation reads `ram` |
| Computers with no OS | 6,576 (audit) | 4 (1 Dell server, 1 PC, 1 ASUS with manufacturer Apple, 1 storage switch) | OS drives the normalized OS install, Windows Server and Mac stories |
| Apple CIs showing Windows | 22 | 0 (12 fixed by script 50 on 2026-10-28) | A Mac running Windows XP is not credible on screen |
| Install hosts with no environment | 25,679 installs (audit) | 43 hosts, 65 installs | Advisor "missing environment" tile |
| Install hosts with no assigned user | 4,152 installs (audit) | 0 | Advisor "missing assigned to" tile, reclamation and allocation targets |

Patterns seen in the reference instance's samples (they shape the rules below):

- **Partial CPU data:** `cpu_count` set but `cpu_core_count`, `cpu_core_thread` and `ram` empty; `ram` = -1 on several servers (an "unknown" value, treated as empty). `cpu_speed` sometimes set with no `cpu_name`.
- **VMs that say `virtual` = false:** cloud-host names (`172.15.x.y-n.compute.<domain>`), serials starting `VMware-` or `MSF_VMware-`, manufacturer VMware/VMWARE, models such as `VMware7,1`. These come from security-scanner and OT feeds (SG-Rapid7, SGO-Datadog, SG-OT MSFT D4IoT).
- **Wrong manufacturer:** 10 of the 22 the reference instance "Apple showing Windows" rows are not Macs at all: models Surface Pro Laptop, ThinkServer TD230, Latitude 5000, Precision WorkStation T1600, DX Series, PanelView Plus 6, all cloud VMs with a VMware serial. Two more (MacBook Pro 15", iMac 27") carry Mac models but also VMware serials and cloud names, so they are VMs with a wrong make too. The other 12 are real Mac models (iMac 27", MacBook Air 13") with decades-old Windows strings (XP, NT 4.0, 2000 Server, 98), source "Other Automated" or empty.
- **Model and make disagree:** server CIs with make "Asus" and model "XPS 14z", make "Dell" and model "EliteBook 850 Gen 4", make "IBM" and model "Lenovo BladeCenter HS22". The rules use the CI's own `manufacturer` first, then the model name.

## 2. CPU and RAM profiles (script 123)

Field meaning (`CMDB_Server_Reference_Profiles.md` section 1): `cpu_count` = sockets, `cpu_core_count` = cores **per socket**, `cpu_core_thread` = threads per core, `cpu_speed` in MHz, `ram` in MB. `cpu_manufacturer` is a **reference to `core_company`** (verified 2026-11-17: `sys_dictionary` type reference), so it is resolved by company name (Intel or Intel Corporation, AMD or Advanced Micro Devices, IBM, Oracle, Apple or Apple Inc.); with no matching company the field stays empty and a REPORT line is logged. `processor_name` is **not written**: the before rule "Populate Processor Name" on `cmdb_ci_computer` sets it from `cpu_name` (verified 2026-11-17 that the rule exists; on `ITD-SV-000031` it reads XEON).

### Which CIs

- Every `cmdb_ci_server` CI (and child class) with any empty CPU/RAM field, except retired ones (`install_status` 7) that host no install.
- Every `cmdb_ci_computer` CI that is `installed_on` of a `cmdb_sam_sw_install` and has an empty field.
- Other `cmdb_ci_computer` child classes that host installs (storage switches and similar) are reported, not filled.

### Profile choice, in order

1. Class: `cmdb_ci_esx_server` -> ESX; `cmdb_ci_aix_server` -> AIX; `cmdb_ci_solaris_server` -> Solaris.
2. Virtual-like CI (any of: `virtual` = true, serial contains VMware, make VMware/Xen/KVM/QEMU/Parallels/VirtualBox, model contains VMware/Virtual/KVM/HVM/Hyper-V, name contains `.compute.`, `compute.internal` or `cloudapp`) -> VM.
3. Server with an existing `cpu_manufacturer`: AMD -> Lenovo profile; IBM -> AIX; Sun or Oracle -> Solaris; Intel -> HPE if the make is HP, else Dell. This keeps a filled `cpu_name` consistent with the maker already on the record.
4. Server by make: Dell -> Dell; HP/Hewlett -> HPE; Lenovo -> Lenovo; otherwise Windows OS or class `cmdb_ci_win_server` -> Dell; otherwise a hash of the sys_id picks HPE or Lenovo.
5. Computer, Apple make with a Mac model: model name contains M1..M5 -> Apple silicon; "Air" -> Intel MacBook Air; other Macs -> Intel Mac.
6. Other computer: model name matches a current line (Pro 13-16, Pro Max, Ultra, Copilot, Gen 10+, G10+) -> modern PC; else legacy PC.

### Profiles

| Key | Typical model | `cpu_count` | `cpu_core_count` | `cpu_core_thread` | `cpu_name` | CPU maker | `cpu_speed` | `ram` | Source |
|---|---|---|---|---|---|---|---|---|---|
| srv-dell | PowerEdge R760 | 2 | 24 | 2 | Intel(R) Xeon(R) Gold 6442Y | Intel | 2600 | 524288 | Profile A, `CMDB_Server_Reference_Profiles.md` |
| srv-hpe | ProLiant DL380 Gen11 | 2 | 32 | 2 | Intel(R) Xeon(R) Gold 6430 | Intel | 2100 | 262144 | Profile B |
| srv-lenovo | ThinkSystem SR655 V3 | 1 | 32 | 2 | AMD EPYC 9354P | AMD | 3250 | 262144 | Profile C |
| srv-esx | ESX host | 2 | 16 | 2 | Intel(R) Xeon(R) Gold 6426Y | Intel | 2500 | 262144 | Profile D and script 72 |
| srv-aix | IBM Power | 1 | 12 | 8 | IBM POWER10 | IBM | 3900 | 262144 | `UNVERIFIED` (new) |
| srv-solaris | SPARC server | 1 | 32 | 8 | SPARC M8 | Oracle | 5000 | 524288 | `UNVERIFIED` (new) |
| vm | any VM | 1 | 2, 4, 8 or 16 (hash of sys_id) | 1 | Intel(R) Xeon(R) Gold 6430 (AMD EPYC 9354P when the CPU maker is AMD) | Intel | 2100 | cores x 4096 | Profile V2 sizing; host CPU name, as guest discovery reports it |
| mac-silicon | MacBook / Mac mini M1-M5 | 1 | 8 (M1-M3), 10 (M4, M5) | 1 | Apple M`n` (from the model name) | Apple | 3200 / 3490 / 4050 / 4400 / 4600 | 16384 | `UNVERIFIED`; `samp_processor_map` has `Apple M` rows |
| mac-intel | MacBook Pro 15"/17", iMac | 1 | 4 | 2 | Intel(R) Core(TM) i7-4870HQ | Intel | 2500 | 16384 | `UNVERIFIED` |
| mac-intel-air | MacBook Air 13" (Intel) | 1 | 2 | 2 | Intel(R) Core(TM) i5-5350U | Intel | 1800 | 8192 | `UNVERIFIED` |
| pc-modern | Dell Pro 14, ThinkPad Gen 10+ | 1 | 12 | 1 | Intel(R) Core(TM) Ultra 7 265U | Intel | 2100 | 32768 | `UNVERIFIED`; a hybrid CPU is stored as 12 cores x 1 thread, because the fields cannot express P and E cores |
| pc-legacy | Latitude, EliteBook, OptiPlex | 1 | 4 | 2 | Intel(R) Core(TM) i7-8650U | Intel | 1900 | 16384 | `UNVERIFIED` |

### Rules and traps

- **Fill-only, field by field.** A value already on the record is never changed. 0 or a negative number (`ram` -1) counts as empty. So a CI that has `cpu_count` 4 from an old feed and no cores ends with 4 x 24 cores: the result is consistent enough for the calculators, but not a real SKU. Overwriting partial data was ruled out on purpose (it would hide what the feed reported).
- An existing `cpu_speed` or `cpu_name` stays even when the profile would pick another CPU, so a filled row can show, for example, Gold 6442Y next to a 3192 MHz speed. Rule 3 above prevents the worst case (an EPYC name next to an Intel maker).
- `virtual` is not corrected. A VM that says `virtual` = false gets VM-sized CPU data (so the numbers are small and believable) but the calculators still treat it as physical. Reported in the plan as "virtual-like".
- Deterministic: the only varying choice (VM size, HPE versus Lenovo for an unknown make) is a hash of the sys_id, so a re-run plans the same values.

## 3. OS by make and class (script 124)

| Class / make | `os` | `os_version` | Notes |
|---|---|---|---|
| `cmdb_ci_esx_server` | ESX | 8.0.3 | as script 50 |
| `cmdb_ci_aix_server` | AIX | 7.3 | `UNVERIFIED` version |
| `cmdb_ci_solaris_server` | Solaris | 11.4 | |
| `cmdb_ci_linux_server` | Linux Red Hat | 9.4 | existing base choice; "Red Hat Enterprise Linux" also appears on the target instance as a non-choice value |
| `cmdb_ci_win_server`, `cmdb_ci_server` | Windows Server 2019 / 2022 / 2025 | 10.0.17763 / 10.0.20348 / 10.0.26100 | about 30 / 50 / 20 % by hash, so a base fleet lags; a generic `cmdb_ci_server` with no OS is treated as Windows |
| Other server classes (`cmdb_ci_unix_server`, `cmdb_ci_cloud_host`, HP-UX and others) | no rule | | reported |
| `cmdb_ci_computer`, Apple make, Mac model, Apple silicon | macOS Golden Gate 27 (27.0), about 30 % macOS Tahoe 26 (26.7) | | as script 53 |
| `cmdb_ci_computer`, Apple make, Mac model, Intel | Mac OS 10 (OS/X) | 10.15.7 | the value 474 base Macs already carry on the target instance; 10.15.7 is the last 10.x release |
| `cmdb_ci_computer`, Apple make, not a Mac model or virtual-like | no rule | | **reported as a likely wrong manufacturer**, nothing written |
| `cmdb_ci_computer`, Mac model, make not Apple | no rule | | reported as a likely wrong manufacturer |
| `cmdb_ci_computer`, any other make | Windows 11 Enterprise | 10.0.26200 (25H2), about 30 % 10.0.26100 (24H2) | as script 53 |
| Other computer child classes (storage switch and similar) | no rule | | reported |

- **Fill:** CIs with an empty `os`, not retired. `os_version` is set only when it is empty too.
- **Correct:** an Apple CI with a Windows OS that is a real Mac (Mac model, not virtual-like) gets the Mac OS above and its `os_version` replaced (an XP build number on a Mac is wrong too). Boot Camp did let Intel Macs run Windows 7 to 10, but the base rows show XP, NT 4.0, 2000 and 98, which no Boot Camp release supported, so they are treated as data errors.
- **Report, not rewrite, a wrong manufacturer.** The manufacturer usually comes from a feed (scanner, OT import) and the fix belongs to that source or its reconciliation rules; changing it in place would be overwritten by the next run of the feed and would mask the data-quality story. The REPORT line gives name, class, sys_id, OS, make, model, model maker, serial and discovery source so a person can decide.
- **Choices:** `os` is a choice field that accepts values outside the list (`rlwap4_os_inventory.md`), but a value that is not an active choice shows blank on the form. Script 124 writes only active choices; on an instance without the macOS and Windows Server choices it reports those rows. Two ways to add them, both `sys_choice` writes that land in the current update set: script 53 (its whole list, first and separately), or `ADD_CHOICES = true` in script 124 (only the values its own rows need, in the same run; the demo builder uses this). A choice someone made inactive is left alone. **A new Brazil instance needs this:** its list ends at Windows 11 Pro and Home, Windows 2008 R2 and "Mac OS 10 (OS/X)", with no Windows 11 Enterprise (read on rlwhtm 2026-12-30; on rlwbz1 script 124 found two of the same gaps, Windows 11 Enterprise and macOS Golden Gate 27, and added both on 2026-12-30).
- The OS install row (`cmdb_sam_sw_install` of the OS) is separate and is not touched.

## 4. Environment and owner on install hosts (script 125)

Hosts are every CI that is `installed_on` of a `cmdb_sam_sw_install`, any class (computers, servers, VMware VM instances, cloud hosts). Neither field is discovered (`CMDB_Server_Reference_Profiles.md` section 4): a person or a CMDB data-management rule sets them.

### `environment` (choices on `cmdb_ci`: Development, Test, Production, verified 2026-11-17)

1. Name contains "dev" (not "device") -> Development.
2. Name contains test, tst, qa, uat, stg, stage or staging -> Test.
3. Otherwise Production (end-user computers included; the advisor counts an empty value on any host).

The value must be an active choice on the instance, or the row fails. A Development host is excluded from the advisor's "installs on a computer lacking CPU data" check (`SAM_Server_CI_Data_Requirements.md` section 5), which is a reason to keep the name rule rather than set everything to Production.

### `assigned_to`, first active user in this order

1. The user on the CI's linked asset (`asset.assigned_to`), so CI and asset agree.
2. The CI's `owned_by`.
3. Servers, virtual-like CIs and any non-computer class: `SERVER_OWNER` (default Beth Anglin, resolved by name, the repo's default approver and owner); if no active user has that name, the first active user with a department, by name then sys_id.
4. End-user computers (class exactly `cmdb_ci_computer`): the next active user with a department who is not yet `assigned_to` on any computer, users by name then sys_id, hosts by name then sys_id, one device each. This is rule 3 of `scripts/lib/allocation-targets.mjs` ("active users with a department, by name") with one device per user. With no free user left the host is reported and stays empty.

Deterministic for a given instance state; after a live run the field is filled, so a re-run changes nothing. Platform side effect: the asset-CI synchroniser may copy `assigned_to` from the CI to the linked asset (`UNVERIFIED` on the target instance). Rule 4 has not been exercised on rlwap4 (every base host there already has an owner); rule 3 was exercised by a dry run with `SCOPE='demo'` (14 demo hosts -> Beth Anglin).

## 5. Dry-run plans on rlwap4 (2026-11-17, `SCOPE='base'`, nothing written)

| Script | Plan |
|---|---|
| 123 CPU/RAM | would update 83 CIs (40 servers, 43 install hosts), reported 0, failed 0. Profiles: srv-dell 19, srv-lenovo 12, srv-aix 6, srv-solaris 2, srv-hpe 1, mac-intel 24, mac-intel-air 16, pc-modern 3 |
| 124 OS | blank OS with a rule 2 (Webserver FLX -> Windows Server 2019, Workstation FLX -> Windows 11 Enterprise), reported 2 (P1000244: make Apple, model ASUS G73, model maker Asus; IP-Storage-Sw-1: storage switch), real Macs showing Windows 0, failed 0 |
| 125 env/owner | would update 43 hosts (environment Production on all, covering 65 installs), assigned_to gaps 0, failed 0. With `SCOPE='demo'`: 14 hosts, environment Production and assigned_to Beth Anglin (SERVER_OWNER) |

All three ran as `system` through the MCP tool. Running them as an admin on Scripts - Background is expected to behave the same (GlideRecord does not check ACLs; `gs.getUserName()` is logged on the start line) but has not been run that way: `UNVERIFIED`.

## 6. Open items

- Live runs: none yet. Each is a bulk update on base data and needs the user's confirmation per run.
- Whether "Populate Processor Name" sets `processor_name` for the new CPU strings (Apple M, POWER10, SPARC M8, Core Ultra): read after the first live run.
- Whether filling `assigned_to` on a CI copies it to the asset, and whether that changes the asset's state or substate (`UNVERIFIED`).
- Advisor tiles change only after the job "CMDB Advisor - SAM Daily Data Collection" runs (script 71).
- Correcting `virtual` on virtual-like CIs and fixing wrong manufacturers are deliberately out of scope: both are reported.
