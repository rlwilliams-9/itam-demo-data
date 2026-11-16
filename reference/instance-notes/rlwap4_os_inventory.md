Instance release: Australia patch 5a | Plugin versions: n/a | Verified: 2026-10-28 (rlwap4, read-only REST)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# Computer CI inventory: make versus OS (rlwap4, 937 `cmdb_ci_computer` rows)

Apple = manufacturer Apple, or a Mac model / name. OS class from the `os` string.

| Make / OS | Rows |
|---|---|
| Apple / Mac OS 10 (OS/X) | 462 |
| Apple / blank | 29 |
| **Apple / Windows (mismatch)** | **13** |
| Non-Apple / Windows | 360 |
| Non-Apple / Linux or other | 22 |
| Non-Apple / blank | 51 |

Only one Mac OS value exists in the data: `Mac OS 10 (OS/X)`.

## The 13 mismatches

- 12 are base data (source `Other Automated`, asset tags P1000xxx / P22xxx): 11 iMac 27" with Windows XP, NT 4.0, 2000 or 2000 Server variants, and 1 MacBook Air 13" with Windows 98. Old demo data; the OS strings are also decades old.
- 1 is ours: ITD-HW-000016 (named ITD-LT-000016, an Apple MacBook Pro 14-inch M4). The SCCM probe (script 48) wrote `Windows 11 Enterprise` on it and created an inactive "Windows 11 Enterprise" install from SG-SCCM. The CI naming "LT" does not mean Windows.

## Problems inside the demo set (scripts 02-03, 30)

- All 74 ITD CIs have a blank OS (never written; discovery would write it). 29 Apple/blank rows overall.
- ITD hardware: 28 Apple (14 Mac mini M4, 9 MacBook Air M4, 5+1 MacBook Pro M4), 35 Dell/HP/Lenovo, 4 PowerEdge servers.
- Script 30 picked the `itd-computers` host group without regard to make: Windows-only Microsoft installs (Office, Visio, Project) sit on 3 Apple hosts (ITD-LT-000016 among them), 23 on Dell/HP/Lenovo.
- The 11 Windows Server installs are on CIs with a blank OS (5 show Windows Server 2022).

## Fixes applied 2026-10-28 (scripts 50, 51, 52; verify PASS)

1. Deleted the inactive SG-SCCM "Windows 11 Enterprise" install on the MacBook ITD-HW-000016; its discovery source was set back to SNAssetManagement (script 51).
2. Moved Office and Visio (from ITD-HW-000016) and Office (from ITD-HW-000017) to Windows laptops ITD-HW-000088 / 000089 (Dell Pro 14, assigned users). Installs re-created with the same raw values, the 3 usage rows re-fed through the platform's usage integration class, the old installs, usage rows and reclamation candidate RCC0000008 deleted. After the platform jobs (assigned_to, dedup, identify candidates, reconciliation) the stale Visio has a new candidate (RCC0000022, state 11) and each moved install is reconciled to its software model.
3. 12 legacy Apple records: OS set to `Mac OS 10 (OS/X)`.
4. 74 demo CIs plus 3 ESX hosts given an OS: Apple devices `macOS Tahoe 26` (26.0), Dell/HP/Lenovo `Windows 11 Enterprise` (10.0.26100), PowerEdge servers `Windows Server 2022` (10.0.20348), ESX hosts `ESX` 8.0.3. `os` is a dropdown field but accepts values outside its choice list (Windows Server 2022 was already stored that way); no new choices were added, so a form may show the macOS value as blank until choices are added.
5. SCCM connector run repeated on a Windows laptop (ITDDP0090 - Dell Pro 14, resource 99000090): Project Professional 2021 16.0.14332.20300 (a different version from the demo Project installs, so it is a new install) plus the OS install, both source SG-SCCM and, like all SCCM-written installs here, inactive. The CI now shows discovery source SG-SCCM.

## OS choices and current values (script 53, 2026-10-28)

Web research on 2026-10-28: macOS 27 Golden Gate shipped 2026-09-14 (Apple silicon only; Tahoe 26.7 and Sequoia 15.8 still updated); Windows 11 25H2 (build 26200) is the general release, 24H2 is build 26100, 26H1 is for new silicon only; Windows Server 2025 is current (build 26100); ESX 8.0 U3 still ships and 9.x exists (naming not confirmed, so the ESX hosts stay at ESX 8.0.3); Ubuntu 26.04 LTS released 2026-04-23. Sources: 9to5mac and MacRumors (macOS 27 date), Microsoft Learn release health (Windows 11), Ubuntu release announcement.

Added to the Operating System dropdown on `cmdb_ci_computer` (`sys_choice`, sequence 1010-1090): macOS Golden Gate 27, macOS Tahoe 26, macOS Sequoia 15, macOS Sonoma 14, Windows 11 Pro, Windows 10 Enterprise, Windows Server 2025, 2022, 2019. Existing choices untouched.

Demo CI values refreshed (63 records; 11 already correct): Apple devices 20 on macOS Golden Gate 27 (27.0) and 9 on Tahoe 26 (26.7); Windows laptops on Windows 11 Enterprise 25H2 (10.0.26200), the rest on 24H2 (10.0.26100); 4 PowerEdge servers on Windows Server 2025 (10.0.26100). The split is by asset-tag digits (about 70/30) so a fleet looks like it lags the newest release. Verify (script 52) still passes.
