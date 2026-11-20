Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_cmdb_advisor (scope, version UNVERIFIED), sn_samp 1.0.0, sn_sam_workspace 11.0.18 | Verified: 2026-11-02 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM CMDB success advisor: what each tile counts and how to complete or stage it

Where: CMDB Workspace, `/now/cmdb/home` (opens "Software Asset Management - Dashboard"; tree nodes Installs, Installed on, Virtual CI relationships). Source: `sn_cmdb_advisor` scope, `SAMAggregateHandler.js` (sys_module `d4e17292607047ac9edce7b28a18fb35`). Build scripts: 70 (fill CI fields), 71 (run the collection job).

## How it works (verified)

- Tiles read a daily snapshot in `sn_cmdb_advisor_sam_aggregate_data` (REST 403). Any fix shows only after the job "CMDB Advisor - SAM Daily Data Collection" runs; `gs.executeNow` on it worked (script 71) and the dashboard "Last updated" moved to the run time.
- **Trap: the collection job differs between instances.** Its sys_id is instance-specific, and on another patch 5b instance (checked 2026-11-20) there is no "CMDB Advisor - SAM Daily Data Collection" at all; the nearest job is "CMDB success advisor data collection for SAM" (`sysauto_pa`, shipped inactive). Whether that job feeds the same tiles is UNVERIFIED. Script 71 therefore finds the job by name, runs it only when active, and otherwise reports it and changes nothing.
- **The tiles count INSTALLS, not CIs.** Every tile is a COUNT over the view `sn_cmdb_advisor_sam_sw_install` with the host CI's field empty. A CI with no install adds nothing, and a CI with 4 installs adds 4. Only the CI classes the dashboard scope lists count (Computer, VMware Virtual Machine Instance, Windows Server).
- Counting query on `cmdb_sam_sw_install`: `installed_on.<field>ISEMPTY`. The cpu fields live on `cmdb_ci_computer`, so the dot-walk needs the cast `installed_on.ref_cmdb_ci_computer.cpu_countISEMPTY`; without the cast the clause matches every install.

## Tiles (rlwap4, 2026-11-02)

| Tile | Empty field it counts | Before | After script 70 + job |
|---|---|---|---|
| Installs missing edition | `discovery_model.norm_edition` | 60 | 60 |
| Installs missing version | `discovery_model.norm_version` | 40 | 40 |
| CIs missing environment | host `environment` | 98 | 70 |
| CIs missing assigned to | host `assigned_to` | 11 | 6 |
| Server CIs missing CPU attributes | host `cpu_count` or `cpu_core_count` or `cpu_core_thread` | 98 | 70 |
| CIs not updated in last 30 days | host `sys_updated_on` older than 30 days (cmdb_ci_computer hosts) | 60 | 0 (cause UNVERIFIED, see below) |
| Server installs missing cloud license | `cloud_license_type` empty with `cloud_provider` set | 0 | 0 |
| Virtual CI tiles | need VMs with installs and `Virtualized by` relations | no data | not changed |

Install total 98 on the tile, 99 on `cmdb_sam_sw_install` (one install is outside the view, cause UNVERIFIED).

## What was completed, and what cannot be

- Script 70 filled environment (Production), assigned to (Beth Anglin, by name), cpu_count / cpu_core_count / cpu_core_thread on 19 demo-tagged hosts (14 `ITD-LT-*`/`ITD-DT-*` computers, `ITD-WSD-HOST01`, `ITD-WSD-VM01..04`). All plain CI fields; only empty ones are filled.
- **The rest cannot be fixed without touching data that is not ours:** the remaining environment and CPU gaps (70) are installs on untagged MacBooks and Dell Pros (base data, skipped by the source-tag rule). The 6 remaining assigned-to are the `ITD-WSV-VM01..06` VMware VMs (class `cmdb_ci_vmware_instance`, not a computer: they have no cpu fields at all, so the CPU tile can never reach 0 while they have installs; they do have `assigned_to`, not filled because script 70 only fills `cmdb_ci_computer` hosts).
- To stage a gap on purpose: leave the CI out, or list it in `LEAVE_BLANK` in script 70.
- **Edition (60) and version (40):** both come from the discovery model's `norm_*` fields, not the install. All 60 edition gaps are Adobe installs (Photoshop is Normalized with no edition). The 40 version gaps are the Adobe Acrobat Pro DC `24.002.20736` model (`4c7225843b9c9350608ef0ae53e45ac1`), status Partially Normalized, `norm_version` empty. Do not write the install's `edition` (see `SAM_Windows_Server_Licensing.md`).
- **The classic Normalize button does not fill it:** on the discovery model form (`cmdb_sam_sw_discovery_model.do`) Normalize (`#normalize_form`, visible for new / partially normalized / missed / publisher normalized) only re-runs the engine. On the Acrobat model it returned "Normalization process completed, status was not changed". All `norm_*` fields are read-only on a Partially Normalized model. Whether the workspace (Normalization, edit a read-only value) turns it into Manually Normalized and clears the tile: UNVERIFIED, next to test. Revert Normalization (Partially Normalized can be reverted to Match Not Found, then key fields are editable) is the other route; manual models cannot be reverted, so confirm first.
- **Stale tile:** went 60 to 0 after the job. Script 70 touched only 19 CIs, and the tile counts installs on 98 hosts, so other updates that day (for example script 69 renaming CIs, which sets `sys_updated_on`) contributed; which writes did it is UNVERIFIED. It cannot be staged without a backdated `sys_updated_on`, a platform-computed field (real-flow rule), so keep it at 0 and do not try to seed it.
- Banner "Relationship data incomplete. Run the compliance processor job" (Run job button) was not touched.
