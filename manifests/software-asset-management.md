# SAM Dataset Manifest

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 (last read on patch 5a; NOT re-read on patch 5b) | Verified: 2026-12-02 software request check and its requesters (scripts 144-145, portal walk); 2026-11-30 Now Assist for SAM runs (scripts 140, 141, section "Now Assist for SAM runs"). Also 2026-11-30: Microsoft 365 Copilot / E7 probes and mocked feed (scripts 130-134, see the section at the end). Earlier: 2026-11-17 script 30 Adobe host rule added (tags on rlwap4, fallback elsewhere); rlwap4 dry-run plan unchanged, see "Adobe host rule" below; base-data scripts 123-125 added (dry runs only, demo counts unchanged). Earlier: 2026-11-16 counts re-read on patch 5b: installs explained (Oracle probes), license, rule and candidate rows corrected; SAM product and usage counts not re-checked. See "Count check 2026-11-16" below. Earlier: 2026-11-12 (Oracle section added, read-only counts; SAM counts not re-read); earlier: 2026-11-06 (read-only read-back, see "Read-back 2026-11-06"); earlier: 2026-11-02 (CMDB advisor tiles re-read, scripts 70 and 71 added; earlier: SaaS candidates run, `scripts/ui/sam-run-sso-job-ui.mjs`; scripts 61, 62 added; scripts 30-40 as of 2026-10-28; rlwap4 read-back 2026-10-29: 86 base installs, 86 `samp_sw_usage` rows, 0 `cmdb_sam_sw_usage` rows, 1 rule with 4 products, 21 candidates, reconciliation RR0001020, EOL request completed, change CHG0030001 Closed)

Target: rlwap4 (MCP `zboot`). Baseline before any build and how installs enter the platform: `reference/instance-notes/rlwap4_sam_baseline.md`. Tag convention: `reference/instance-notes/source_tag_convention.md`. Stage ladders: `reference/flows/SAM_stage_ladders.md`.

Status key as in the HAM manifest: **Built** = run and verify passed.

## Builds

| Script | Build version | Status |
|---|---|---|
| `scripts/30-sam-installs.server.js` + `scripts/30-sam-installs.mjs` (verify) | `sam-2026.10.27.1` | Built 2026-10-27 (probe of 5 first, then full: 86 installs; verify PASS). A first REST attempt wrote 5 blank rows because every install field is ACL-denied over REST; the server script filled those rows in rather than deleting them |
| `scripts/31-sam-software-models.server.js` | `sam-2026.10.27.2` | Built 2026-10-27: 5 software models created by the platform class `AutomaticSMRCreation` (the Office model by an earlier probe call of the same class), tagged in `description`; stamped on the 5 discovery models |
| `scripts/archive/32-sam-licenses.mjs` | `sam-2026.10.27.3` | Built 2026-10-27 (REST, verify PASS): 5 licenses. SUPERSEDED 2026-10-28 by script 57 (UI rebuild); do not re-run, it would create duplicates beside the UI-built licenses. Scripts 43 and 45 (Windows Server licenses, REST) are superseded the same way |
| `scripts/57-sam-licenses-ui.mjs` (+ `scripts/ui/sam-create-entitlement-ui.mjs`, `sam-link-related-entitlement-ui.mjs`, `sam-allocate-license-ui.mjs`) | `sam-2026.10.28.4` | Built 2026-10-28 through the workspace form (Save in Build, Publish): 7 products, 11 `alm_license` rows (7 base + 4 linked Software Assurance entitlements), 2 Datacenter host allocations; verify PASS. Real-flow rebuild of the REST licenses, see section below |
| `scripts/61-sam-adobe-user-subscription.mjs` (+ UI drivers `sam-create-entitlement-ui.mjs`, `sam-allocate-user-license-ui.mjs`, `sam-run-reconciliation-ui.mjs`) | `sam-2026.10.29.1` | Built 2026-10-29 through the workspace form: 1 `alm_license` (Adobe Systems Acrobat, Subscription, metric User Subscription, 20 rights at $180, state In use, tagged `source:itam-demo-data;build:sam-2026.10.29.1`, sys_id `0dadf9a493141f50cabdfe019803d6d5`) and 12 `alm_entitlement_user` allocations (users picked by `allocation-targets.mjs`, all with a device that has Acrobat). Verify PASS (20 rights, 8 available). Reconciliation RR0001018 then produced the User Subscription metric result (consumed 12, spend 3,609.86, over-licensed 1,443.95). Purpose: light the Software asset analytics SaaS overview tab, see `reference/tables/SAM_Analytics_and_Dashboards.md` |
| `scripts/archive/62-sam-usage-cleanup.server.js` | `sam-2026.10.29.2` | Run 2026-10-29 (dry run 83 of 86 matched, guard widened to the script 35 creation window, then live; user confirmed the deletion): the 86 unused `cmdb_sam_sw_usage` rows from script 35 deleted, 0 remain. Reclamation was never fed by them (it reads `samp_sw_usage`, script 38), so no result changed |
| `scripts/33-sam-run-jobs.server.js` + `scripts/33-sam-run-jobs.mjs` (verify) | n/a (no records of ours) | Run 2026-10-27: "SAM - Set 'assigned_to' Field on Licensable Install Records" and "SAM - Software License Reconciliation" via `gs.executeNow` (went straight to live; the dry-run mode is only a listing). Result `RR0001006` completed; verify PASS (numbers below) |
| `scripts/34-sam-reclamation-rules.mjs` | `sam-2026.10.27.4` | Built 2026-10-27 (REST, verify PASS): 1 rule, 4 product links |
| `scripts/archive/35-sam-usage.server.js` | `sam-2026.10.27.5` | Built 2026-10-27: 86 rows in `cmdb_sam_sw_usage`. **Superseded by script 38:** this table is a different feed (discovery metering) and reclamation does not read it (its rows stay `is_normalized` false). Deleted by script 62 on 2026-10-29. No verify script |
| `scripts/36-sam-reclamation-candidates.mjs` | `sam-2026.10.27.6` | Built 2026-10-27 (REST, verify PASS): 8 candidates, all set to 11 Ready by the platform |
| `scripts/37-sam-roles-and-lifecycle-log.server.js` | n/a | Run 2026-10-28 at the user's request: Beth Anglin granted `sam_admin` and `sam` (she now holds `sam_user` through containment); the hung `samp_job_log` row for "SAM - Generate Software Lifecycle Report" (in progress since 2026-10-21) set to `failed`, not deleted |
| `scripts/38-sam-software-usage.server.js` + `scripts/38-sam-software-usage.mjs` (verify) | `sam-2026.10.28.1` | Built 2026-10-28: 86 `samp_sw_usage` rows written through the platform class `SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI`; verify PASS. Then the platform's candidate job created 13 candidates (see below) |
| `scripts/39-sam-eol-request.server.js` + `scripts/39-sam-eol-request.mjs` (verify) | `sam-2026.10.28.2` | Built 2026-10-28: End of Life request `SEOLREQ00001001` for Microsoft Office Professional Plus 2021 (16 installs, end of life since 2026-10-13) created with `SampEOLUtil.createRequest` and opened with `startWorkflow`; verify PASS |
| `scripts/40-sam-eol-close-architecture.server.js` | n/a | Run 2026-10-28: the six architecture child tasks closed Complete with `SampEOLUtil.closeTaskFromAction` (browser session had expired; same class the form action calls). Platform then closed the parent and created the security tree; request left at stage analysis, flow WAITING, security tasks open |
| Reclamation ladder (UI, `scripts/ui/ham-flow-ui.mjs`) | n/a | 2026-10-27: `RCC0000001` walked Reclaim, user approve, group approve to 17 Closed Canceled; `RCC0000002` walked Reclaim, user reject to 14 Awaiting Revocation. As `admin` clicking the approvals. `RCC0000003`-`8` left at 11 |
| Platform jobs run on demand (no script file) | n/a | 2026-10-27, from background scripts: "SAM - Collect Reclamation Entity Data" and "SAM - Identifying New Reclamation Candidates" (completed, 0 candidates); "SAM - Normalize discovery models using content library rules" (completed); `SAMPUdateUsageUtils().process()` called directly (completed, 0 usage rows) |

## Records written by our scripts

| Table | Rows | Named entities |
|---|---|---|
| `cmdb_sam_sw_install` | 86 | Office Professional Plus 2021 x16 and Visio Professional 2021 x6 and Project Professional 2021 x4 on the 16 In-use, assigned `ITD-` computers (script 03); Acrobat Pro DC x40 and Photoshop 2025 x20 on 60 base-data Macs (asset tags in `scripts/lib/software-set.mjs`; host rule `tags`). On an instance where none of those tags exists, script 30 uses the fallback host rule instead (see "Adobe host rule" below). Marker `instance_key` = `source:itam-demo-data` |
| `cmdb_sam_sw_usage` | 0 | The 86 rows of script 35 were deleted by script 62 (2026-10-29): unused, reclamation reads `samp_sw_usage` |
| `cmdb_software_product_model` | 5 | Microsoft Office, Microsoft Visio, Microsoft Project, Adobe Systems Acrobat, Adobe Systems Photoshop (created by the platform, tag in `description`) |
| `alm_license` | 24 tagged (base five, see the count check below) | Base five: Rights: Office 12, Visio 6, Project 5, Acrobat 30, Photoshop 25; metric Per Device; unit cost 439 / 589 / 619 / 239 / 263; vendors Microsoft and Adobe Systems; tag in `comments` |
| `samp_sw_reclamation_rule` + `samp_m2m_rule_product` | 2 ours + 4 platform-made | Ours: `ITD - Reclaim installs unused for 90 days` (Installed Software, last used date, 90 days, notify user, 14 days before reclamation, group Software) covering Acrobat, Photoshop, Visio, Project (script 34). Also ours: `ITD - Reclaim Oracle Database installs unused for 90 days` (created 2026-11-06 with the Oracle reclamation probe; its product coverage is `UNVERIFIED`, because the m2m table returns 403 to this user). Platform-made: Slack, Smartsheet, DocuSign, Asana (created 2026-10-29 by the Okta SSO run) |
| `samp_sw_reclamation_candidate` | 7 ours + 36 other | Ours (script 36): `RCC0000001`-`7` (Acrobat x4, Photoshop x3, Visio x1), tag in `description`. `RCC0000008` does not exist on the instance: the number was skipped, cause not known. States on 2026-11-16: 17 x1, 14 x1, 11 x5. The other candidates are platform-made and untagged: on-prem from the "SAM - Identifying New Reclamation Candidates" job, SaaS from the Okta SSO job (which keeps creating them, for example `RCC0000023`-`26` and `RCC0000044`), and Oracle from the probes (`RCC0000036`-`43`, probe output, not demo data). Not re-checked: whether the on-prem set still covers every install last used over 90 days ago |
| `samp_sw_usage` | 86 | Written by the platform integration class from our installs (script 38); no tag field |
| `samp_sw_eol_request` | 1 | `SEOLREQ00001001`, Office 2021, stage analysis; platform-made: 12 `samp_sw_eol_task`, 16 `samp_m2m_sw_eol_req_install` rows, flow context |

## Platform-derived records (not counted as ours, not written by scripts)

The platform made 5 discovery models (one per product, `cmdb_sam_sw_discovery_model`) that carry the 86 installs; reconciliation `RR0001006` (plus the 5 empty weekly results `RR0001001-5` that existed before); `samp_license_metric_result` 5, `samp_product_result` `PR0001001`-5, `samp_software_model_result` 5, install m2m rows for the 8 candidates, approvals and flow contexts from the ladder.

## Expected license position (reconciliation RR0001006, verified by script 33)

| Model | Owned | Installs (consumed) | Available | True-up / over-licensed |
|---|---|---|---|---|
| Microsoft Office | 12 | 16 | -4 | true-up $1,756 |
| Microsoft Visio | 6 | 6 | 0 | none |
| Microsoft Project | 5 | 4 | +1 | over-licensed $619 |
| Adobe Systems Acrobat | 30 | 40 | -10 | true-up $2,390 |
| Adobe Systems Photoshop | 25 | 20 | +5 | over-licensed $1,315 |

14 installs flagged `unlicensed_install` (4 + 10). A later weekly reconciliation recomputes this; the numbers hold unless installs, usage or licenses change.

## Findings that change how SAM is built (details in the baseline and flow docs)

1. Installs and usage cannot be written over REST at all (field ACL `nobody`); write them from a server-side script, as discovery does.
2. Normalization happens at install insert (business rules), not in a job; models and licenses come after.
3. Reclamation reads `samp_sw_usage`, fed through `SAMPSoftwareUsageDataSourceIntegration` (script 38), not `cmdb_sam_sw_usage` (`SAMPUdateUsageUtils` is the VMware key-usage util). With that feed the platform job created the candidates itself.
4. Reclamation: approve = keep (state 17), reject or timeout = state 14. See ladders.
5. The lifecycle report job was blocked by a hung log row; once that was closed the job ran and produced lifecycle reports (Office, Visio and Project 2021 are at end of life as of 2026-10-13), which End of Life requests need.
6. SAM roles: Beth Anglin now has them; the walks so far were still done as `admin`.

## Oracle database (GLAS stand-in, Rung G, 2026-11-12)

Scripts: `scripts/probes/110-sam-oracle-glas-standin.server.js` (build `sam-glas-standin-2026.11.12.1`), `scripts/probes/112-sam-oracle-glas-middleware-standin.server.js` (build `sam-glas-mw-standin-2026.11.12.1`), `scripts/probes/113-sam-oracle-glas-weblogic-ire.server.js` (build `sam-glas-weblogic-ire-2026.11.12.1`), `scripts/archive/114-sam-oracle-glas-weblogic-dedupe.server.js` (build `sam-glas-weblogic-dedupe-2026.11.12.1`). The stand-in rows are simulated because no Oracle collector is available; they carry `standin:oracle-glas-collector` in `comments`. Probe rows from script 105 (ORCLPRB2 DBA users) carry `sam-oracle-probe-2026.11.12.2`.

| Table | Rows | Named entities | Notes |
|---|---|---|---|
| `cmdb_ci_ora_lms_overview` | 6 (stand-in) | ORCLPRB1 to ORCLPRB6 (ORCLWSV1 skipped) | Feeds the GLAS "Instances" report |
| `cmdb_ci_orcl_options` | 5 (stand-in) | ORCLPRB1 Diagnostic Pack and Partitioning (user), ORCLPRB4 and ORCLPRB5 Diagnostic Pack, ORCLPRB6 Tuning pack | Input for the option usage job (legacy path) |
| `cmdb_ci_orcl_dba_users` | 12 (probe 105) | APP_* schema owners on ORCLPRB2 | Input for Named User Plus counts |
| `cmdb_ci_app_server_weblogic` | 1 (stand-in) | "ITD-WLS-01 WebLogic" (`a3756a4d…`), identified through the "Weblogic" rule (attributes set by script 114) | Duplicate created by the IRE run was deleted 2026-11-12 |
| `cmdb_ci_linux_server` (host) | 1 (stand-in) | ITD-WLS-01 | `Runs on` the WebLogic CI |
| `cmdb_ci_config_file_tracked` | 2 (stand-in) | config.xml (captured), domain.xml (not captured) | Both related to the WebLogic CI and host |
| `samp_oracle_options` | 108 (job output) | Usage rows written by `OracleOptionUsageEngine` from the stand-in input | Not tagged; platform-written |
| `sys_report` (Oracle audit reports) | 0 | Deleted 2026-11-12 on user request | `scripts/111` is kept for history only |

Verify: the Oracle counts above were read on 2026-11-12. The GLAS download was run by the user in the UI (job log row 23:04 UTC, status completed).

### Oracle rung E changes (builds `sam-oracle-probe-2026.11.12.5` and `.6`, 2026-11-12)

| Change | Count / value | Script and verify | Note |
|---|---|---|---|
| `cmdb_ci_orcl_options` "ORCLPRB5 Multitenant" (feature `multitenant`, stand-in, Contains from ORCLPRB5) | +1 (tagged `probe:E-MT-GLAS`) | `scripts/115`, PASS (1 row, 1 relation) | Produced no Multitenant usage (no mapping feature exists) |
| `cmdb_ci_ora_lms_overview` ORCLPRB6 `partitioning_method` | Set to "Hard" (RR0001119, RR0001120: no effect), then reverted to empty (script 117) | `scripts/116` PASS, `scripts/117` PASS | Net change: none. Hard partitioning has no demo story yet |
| Reconciliations | RR0001117 to RR0001120 (Execute Now through `scripts/ui/sam-execute-job-ui.mjs`) | n/a | Earlier positions: Enterprise PP (model `499d6f0b`) consumed 62 before and after |
| Option usage job "SAM - Evaluate database option usage from Oracle GLAS data" run at 20:18 UTC and again at 23:32 UTC | Multitenant rows (`samp_oracle_options`) set `currently_used` No at 20:18; Diagnostics, Tuning and Partitioning rows set Yes at 23:32 | Not a script; read by REST | Side effect on Multitenant, see "Rung E probes" in `reference/flows/SAM_Oracle_stage_ladder.md` |
| `cmdb_ci_ora_lms_detail` ORCLPRB6 (GLAS detail stand-in, script 118, tag `probe:E-HARD-DETAIL`) | +1 row, `partitioning_method` set to "Hard" then reverted to empty (script 119, PASS) | `scripts/118` PASS, `scripts/119` PASS | No effect on consumption (RR0001122, RR0001123). Row kept, value empty |
| Cloud host `ITD-AZ-ORA01` (`cmdb_ci_cloud_host`, Azure, host type Dsv3-Type1, 16 vCPU) | +1 CI (tag `probe:E-BYOL-CLOUD`, stand-in by GlideRecord) | `scripts/122` PASS | IRE could not take the cloud hierarchy (script 120, rejected, nothing written) |
| Oracle instance `ORCLAZ1` (Enterprise 19.0.0.0, CDB NO, on the cloud host) | +1 CI (stand-in, `standin:cloud-host-chain`) | `scripts/122` PASS | Runs on the cloud host |
| Azure datacenter `ITD-AZ-EASTUS` and subscription `ITD-AZ-SUB-PROD` (object_id a fictional probe GUID) | +1 datacenter (stand-in, `scripts/121` PASS), +1 subscription (IRE, script 120 step A) | `scripts/121` PASS | Datacenter `Hosted on` subscription |
| Relations | +3 `cmdb_rel_ci`: datacenter Hosted on subscription (script 121), instance Runs on host and host Hosted on datacenter (script 122) | `scripts/121` PASS, `scripts/122` PASS | The rejected IRE attempts (script 120) wrote no relations |
| Install "Database Server Enterprise" on `ITD-AZ-ORA01` (platform-created by Connections) | +1 install, `active` true, reconciled to the Enterprise model, no metric result | Jobs run by UI: Connections, Deduplicate, reconciliation RR0001124 and RR0001125 | `cloud_license_type` and the cloud fields stayed empty; the install is not counted |
| Reconciliations | RR0001117 to RR0001125 | n/a | Enterprise Per Processor position consumed 62 throughout (no change from the cloud install) |

**Rung E status (2026-11-16): BYOL BLOCKED.** The cloud install is not counted and the BYOL result cannot be reached on rlwap4 (no cloud discovery source; the manual-tag route does not apply to Oracle Database, see `reference/flows/SAM_cloud_license_type.md`). Accepted as blocked by the user. The stand-in cloud records stay (no deletes).


Multitenant position after this build: owned 10, consumed **0** (was 4 at 19:37 UTC, before the 20:18 usage run). Restoring 4 needs a Multitenant usage input the platform can map; no mapping feature exists on the instance, and none was added.

## Not yet built

Direct-integration subscriptions (`samp_sw_subscription` needs a tenant connection: Microsoft 365, Adobe), SQL Server / Oracle server scenarios, Now Assist for SAM (deferred by the user), other End of Life branches (Remove, Purchase support, Move to Azure, Accept risk). Guided setups: see "Guided setups" below.

## Entitlement probe (scripts 54, 55, UI driver tests; 2026-10-28)

Probe data is REMOVED (script 56, confirmed by the user): 0 tagged probe licenses remain, the 7 demo licenses are unchanged. Findings and the UI-first recipe: `reference/tables/SAM_Entitlement_Records.md`. UI drivers verified: `scripts/ui/sam-create-entitlement-ui.mjs` (Perpetual and Subscription), `scripts/ui/sam-allocate-user-license-ui.mjs`; helper `scripts/lib/allocation-targets.mjs`.

## Licenses rebuilt through the UI (script 57, build `sam-2026.10.28.4`, 2026-10-28)

Why: the REST-built licenses skipped the real flow (Build state then Publish, the form's cost calculation, metric choice limited to the publisher's group, SA linking). Each was deleted and recreated with the workspace form; SA background and SAM mechanics: `reference/tables/SAM_Software_Assurance.md`. Rights, metrics (except Datacenter) and unit costs are unchanged.

| Product | Base license | Software Assurance |
|---|---|---|
| Microsoft Office | Perpetual + Software Assurance (combined record), Per Device, 12 x 439, SA term -400d..+695d | in the same record (no separate SA, so `maintenance_expiration_date` stays blank) |
| Microsoft Visio | Perpetual, Per Device, 6 x 589 | separate Software Assurance entitlement, 6 x 147/right, -400d..+695d, linked (covers 6) |
| Microsoft Project | Perpetual, Per Device, 5 x 619 | Software Assurance 5 x 155, same term, linked (covers 5) |
| Microsoft Windows Server Standard | Perpetual, Per Device, 3 x 972 | Software Assurance 3 x 243, -200d..+895d, linked |
| Microsoft Windows Server Datacenter | Perpetual, **Per Core** (Microsoft), 4 packs x 16 = 64 rights, 385/core, host allocations 32 to ITD-WSV-ESX01 and 32 to ITD-WSV-ESX02 | Software Assurance 4 x 16, 96/core, -1035d..+60d (term ends within two months), linked (covers 64) |
| Adobe Acrobat / Photoshop | Perpetual, Per Device, 30 x 239 / 25 x 263 | none: SA types are Microsoft-only |

Changes to the position after the rebuild (reconciliation RR0001017, run from the workspace Run reconciliation button): Office 12 owned / 16 consumed, Visio 6/6, Acrobat 30/40, Photoshop 25/20 match the plan. Project reads 5 consumed (plan 4) because of a fifth Project install (ITDDP0090 - Dell Pro 14, created 2026-10-28 by an earlier session, script 51), so script 33's expected numbers are stale, not the rebuild. **Windows Server Datacenter now reads 64 owned / 64 consumed / 0 unlicensed (compliant)**: the old Not-compliant shortfall depended on the metric `Per Core (Physical Core)`, which the workspace form cannot select for a Windows Server model (it offers `Per Core` and `Per Core (with CAL)`). Windows Server Standard (Per Device x3) reads compliant. If the shortfall story is wanted again it has to be produced with the real metric (buy fewer packs, or leave a host unallocated), a decision for the demo owner. The Windows and SQL infrastructure report job was re-run after the rebuild (2026-10-28, see "Windows Server and EOL status" below).

## Windows Server and EOL status (updated 2026-10-29, build `sam-2026.10.28.4`)

**End of Life walk (UI, complete 2026-10-29):** `SEOLREQ00001001` (Office 2021 Professional Plus) walked end to end as `admin` in the Software Asset Workspace and the classic change form. Architecture and security trees closed, Action Upgrade on `decide_strategy`, then `assess_licensing_impact`, `secure_backup`, `create_change_plans`. The platform created change `CHG0030001`; it was walked New, Assess (two Change Management approvals approved), Scheduled, Implement, Review (14 Affected CIs given Asset action Update/Repair), Closed (successful) with `scripts/ui/change-step-ui.mjs` and `scripts/ui/change-asset-action-ui.mjs`. The EOL flow then resumed and created `manage_new_package` (`SEOLTSK000001017`); closing it set the request stage to `completed` (the platform leaves `active` true, state 1). No open EOL tasks. Details and gotchas: `reference/flows/SAM_stage_ladders.md` section 3.

**Windows Server (decision 2026-10-29, reconciliation RR0001020):** the demo state is the shortfall on **Standard**: 3 Per Device rights (972 each, SA linked) against 5 Standard installs, so the Windows Server product reads **Not compliant** (status 1) and the workspace offers the platform's remediation options (Create Allocations, Remove Unallocated Installs). **Datacenter** stays compliant on purpose: Per Core 64 rights (4 packs of 16, SA linked, term ends within two months) allocated 32 + 32 to `ITD-WSV-ESX01`/`ESX02`, consumed 64/64. Tried and rejected: cutting the ESX02 allocation to 16 (RR0001019) made the engine report 48 of 64 consumed with nothing unlicensed, so partial allocation is not a way to create a shortfall; reverted to 32. The engine still shows no true-up dollar amount for Windows Server (no Purchase Rights option, unlike Office) and no Standard 2-VM-per-right rule; `samp_ms_infra_lic_report` empty (job "SAM - Generate Microsoft Infra Licensing Report" does not exist), `samp_win_sql_infra_report` 23 rows, `samp_ms_optimization_report` 1 row. Why the true-up is missing is `UNVERIFIED`. Scripts 41-44 built the CIs, installs, models and jobs; 43 and 45 (REST licenses) are superseded by script 57.

**Script 33 verify** now PASS: it adds the fifth Project install (script 51) as an explicit extra and counts only the five product models (Windows Server installs share the install marker).

## Guided setups (UI, 2026-10-29)

Microsoft Windows Server License Management Guided Setup: 9 tasks marked complete in the workspace (2 Prerequisites, 6 SAM Configurations, 1 Verify) with `scripts/ui/sam-guided-setup-ui.mjs`; the rest left open because the work is not in place. Table and reasons: `reference/flows/SAM_guided_setups.md`. SQL Server, Adobe Cloud, Microsoft 365 and the generic Sam Guided Setup were opened earlier (tasks skipped or In Progress) and not completed. Setup state is stored by the playbook, not in a table we write.

## Renewal walked in the UI (2026-10-29)

`ITD-CTR-SAM-MNT-001` was renewed through the real flow (no script): request `CMR0001001` (completed), line `CMRL0001001`, tasks `AT0010095` to `AT0010102` (all closed), approval for Beth Anglin (approved by `admin`), renewal contract `ITD-CTR-SAM-MNT-002` (`CNTR0010012`, draft, substate approved, 2026-12-14 to 2027-12-13), PO `PO0010012`. The original is now substate `renewed` (the calendar needs an empty substate; confirmed on screen 2026-10-29: the contract no longer shows, list view 2 contracts, timeline 3 bars; script 63 verify still flags it, expected). Steps and findings: `reference/flows/ITAM_Common_flows.md`, section "Run on rlwap4". Only the PO carries the source tag; the other rows are platform-made, and the renewal contract has none.

## Renewal contracts (script 63, build `sam-2026.10.29.1`, 2026-10-29)

Three Adobe contracts over Adobe `alm_license` rows, created as drafts by `63-sam-renewal-contracts.mjs`, then submitted and approved (approver Beth Anglin) by `63-sam-renewal-contracts.server.js`. All active, substate empty. Dates are offsets from the run date. No rate cards (`total_cost` 0).

| Contract | Model | Covers | Starts | Ends |
|---|---|---|---|---|
| `ITD-CTR-SAM-SWL-001` | Software License | Adobe Systems Photoshop (full) | 2026-01-12 | 2027-01-12 |
| `ITD-CTR-SAM-MNT-001` | Maintenance | Adobe Systems Acrobat (full) | 2025-12-13 | 2026-12-13 |
| `ITD-CTR-SAM-SUB-001` | Subscription | Adobe Systems Acrobat (subscription) | 2025-12-28 | 2026-12-28 |

Counts: 3 `ast_contract`, 3 `clm_m2m_contract_asset`. The Subscription contract ends before its license's `end_date` (2027-09-29) on purpose, so it falls inside the 90-day window. Verify: PASS (2026-10-29). Seen in the Renewals calendar the same day: 3 contract bars plus the Windows Server Datacenter entitlement at 90 days. Details: `reference/tables/SAM_Contracts_Obligations.md`.

## Renewals calendar finish (2026-10-29, build `sam-2026.10.29.6`)

Decisions by the user: keep the renewed Maintenance story (no second Maintenance contract), add costs, add two entitlement bars. Done in the UI with drivers that default to dry run:

- **Rate cards** (`scripts/ui/sam-contract-rate-card-ui.mjs`, contract form > Contract Rate Cards > New): `ITD-RC-SAM-SWL-001` (yearly, base 5,975, `to_contract`) on `ITD-CTR-SAM-SWL-001`, and `ITD-RC-SAM-SUB-001` (yearly, base 3,600) on `ITD-CTR-SAM-SUB-001`. The platform set the rest: `total_cost` 6,438.06 and 3,879.00 (7.75% sales tax on the contract), `payment_amount` 5,975.00 and 3,600.00, `ratecard` true. Rate cards carry the source tag in `description`; no asset rows, no expense lines written (the platform job makes those).
- **Entitlement end dates** (`scripts/ui/sam-set-entitlement-end-date-ui.mjs`): Slack `end_date` 2027-09-29 to 2026-12-28 (+60 days) and Asana to 2027-02-06 (+100 days). Neither has a coverage row, so both show as entitlement bars. Those dates gave costs of 261.7808 and 236.8767: the platform prorates `unit_cost x rights x inclusive days / 365` and the calendar prints the stored four decimals. **Changed 2026-10-30** to clean terms (a multiple of 73 inclusive days gives exact cents): Slack to 2026-12-10 (+41 days, 73 days, cost 210), Asana to 2027-02-21 (+114 days, 146 days, cost 264), both saved in the UI, costs read back over REST. Calendar screenshot after the change not yet taken. Their reconciliation positions were not re-run.
- **On screen** (`captures/cal-after-90.png`, `cal-after-150.png`): 150 days shows 5 bars (Datacenter, Acrobat subscription, Slack, Photoshop, Asana); the Maintenance contract stays off the calendar by design. Script 63 verify prints that as an observation, not a failure.

## SaaS: Okta subscriptions, candidates, compliance (2026-10-29, build `sam-2026.10.29.5`)

Okta sandbox, SSO profile "Okta - ITAM Demo", scripts 64-68 and the Connect clicks produced 4 `samp_sso_application` (Slack, Asana, DocuSign, Smartsheet), 17 `samp_sso_subscription` rows (`sourced_from_integration` yes), 4 `User Subscription` licenses (script 67, tag `sam-2026.10.29.3`) and 4 platform-made `samp_sw_reclamation_rule` rows (30 days). `last_activity` on 13 rows is script 68 (deliberate deviation, see `reference/tables/SAM_SaaS_Data_Model.md`).

Run 2026-10-29 22:22 UTC: "SAM - SSO Okta update connected applications" run with Execute Now (`scripts/ui/sam-run-sso-job-ui.mjs`, no records of ours written): 4 stale rows, 4 `low_usage` candidates `RCC0000023`-`26` (state 11, potential savings 300.82 / 132.36 / 108.30 / 105.29). PA jobs "SAM - Daily Job" and "SAM - Data Collection" started afterwards (`scripts/60`). Counts now: `samp_sw_reclamation_candidate` 8 ours + 13 platform on-prem + 4 SaaS; `samp_sso_subscription` 17; `alm_license` User Subscription 5 (Acrobat from script 61 plus the four from script 67).

Compliance narratives: DocuSign short by 1 (3 users, 2 rights, true-up 300.82; the extra assignment is kept on purpose); Slack, Asana spare rights; Acrobat over-licensed; **Smartsheet license was edited by the user to 25 rights** (built as 5), so its position shows 23 spare until the next reconciliation; script 67's expected numbers are stale for Smartsheet. Superseded by the 2026-11-05 walks and the "Read-back 2026-11-06" section below (the Okta connection can revoke direct assignments; group-based ones are not revoked). Still open: SaaS overview tab screenshot after the PA run.

## Count check 2026-11-16 (rlwap4, patch 5b, reads only, nothing written)

Tag filter per table: `instance_key` for installs (`source:itam-demo-data`), `comments` for licenses (`source:itam-demo-data`), `description` for candidates and contracts. Reclamation rules are matched by the `ITD` name prefix.

| Table | Manifest says | Instance says | Status |
|---|---|---|---|
| `cmdb_sam_sw_install` (tagged) | 86 | 97 | **Explained (user confirmed 2026-11-16)**: the 11 extra are Oracle probe installs (scripts 75 to 122). The manifest's 86 covers the base build only. Oracle probe rows are not part of the demo dataset |
| `alm_license` (tagged, all SAM builds) | 5 (base five products) | 24 | **Explained**: breakdown below. The manifest's row above now shows 24 |
| `samp_sw_reclamation_rule` (all rules) | 1 ours | 6 (2 ours, 4 platform-made) | **Corrected**: the second ours is the Oracle rule (2026-11-06). The four platform-made rules come from the Okta SSO run (2026-10-29) |
| `samp_sw_reclamation_candidate` (tagged) | 8 (`RCC0000001`-`8`) | 7 (`RCC0000001`-`7`) | **Corrected**: the manifest was wrong. `RCC0000008` has never existed on the instance: the number was skipped, cause not known. The manifest now says 7 |
| `cmdb_software_product_model` | 5 | not re-counted | Open |
| `samp_sw_usage` | 86 | not re-counted | Open (no tag field) |

**`alm_license` breakdown (24 tagged, read 2026-11-16):**
- Base five (script 57, through the UI): Office 12, Visio 6, Project 5, Acrobat 30, Photoshop 25 = **5**
- Software Assurance records linked to base licenses (script 57): Visio 6, Project 5 = **2**
- Windows Server Standard and Datacenter (scripts 43 and 57; the four rows are not traced one by one here) = **4**
- Adobe user subscription (script 61): Acrobat 20 = **1**
- Okta user subscriptions (script 67): Slack 10, Asana 5, Smartsheet 25, DocuSign 2 = **4**
- Oracle licences from the probes (see the Oracle section; not traced line by line): Diagnostics Pack 10, Multitenant 10, Enterprise 12 and 250, Standard 4 and 50, Partitioning 10 = **7**
- Oracle Java SE 500 (origin not traced to a script in this pass) = **1**

Total 24. Build scripts for SAM were not re-run. Counts above are a read, not a verify run.

## Read-back 2026-11-06 (rlwap4, reads only, nothing written)

Taken after the user ran a reconciliation from the workspace at 2026-11-06 19:12 UTC (result `47d91bc393509310cabdfe019803d6ae`; its `RR` number was not read). Tables: `samp_reconciliation_result`, `samp_software_model_result`, `samp_license_metric_result`.

**Positions (platform-computed):** Office 4 unlicensed, true-up 1,756; Acrobat Pro 10 unlicensed, true-up 2,390, over-licensed 1,443.95; Photoshop over-licensed 1,315; DocuSign 1 unlicensed subscription, true-up 300.82 (status 1, the kept extra assignment); Smartsheet over-licensed 2,599.10 (the user's 25-right edit is now in the position); Slack over-licensed 42; Asana over-licensed 52.80; Windows Server see below.

**Reclamation candidates: 35 in total** (27 Ready, 1 Awaiting Revocation `RCC0000002`, the rest closed). `RCC0000001`-`22` as before. SaaS: `RCC0000023` DocuSign (Adela Cervantsz) still Ready; `RCC0000024` Asana, `25` Smartsheet and `26` Slack are Closed Complete (walked 2026-11-05; 25 direct, so Okta access was revoked; 24 and 26 group-based, so nothing was revoked, see `reference/tables/SAM_SaaS_Data_Model.md`). `RCC0000027`-`35` were created by the platform jobs on 2026-11-03 and 2026-11-06 (Slack, Asana, Photoshop and Acrobat users), not by our scripts. **`RCC0000034` (Slack, Aileen Mottern) and `RCC0000035` (Asana, Alejandra Prenatt) are re-flags of the two users closed in `RCC0000026` and `RCC0000024`**: the group-based close did not remove their access, so the next SSO job found them idle again.

**Windows Server: no drift (checked 2026-11-06).** An earlier pass in this section read the Standard software-model result (status 0) and wrongly concluded the Not-compliant state had gone. The compliance status lives on the **product result** (`samp_product_result`): the latest, PR0001136 (RR0001024, 2026-11-06 19:12), reads status 1 Not compliant, 3 licensed installs, 8 actionable installs, unlicensed 0, exactly as RR0001020 and every run since RR0001015. The Standard model result and the Per Device metric result read status 0 / consumed 3 of 3 / unlicensed 0 in every run since RR0001015 too, so the 2026-10-29 shortfall decision still holds. Licenses are unchanged (Standard Per Device 3 at 972, Datacenter Per Core 64 at 385).

## Base data fixes (scripts 123-125, build `base-2026.11.17.1`, 2026-11-17, dry runs only)

These scripts change **untagged base CIs**, not the demo dataset, so the record counts in this manifest do not change. Rules and target values: `reference/tables/CMDB_Base_Data_Realism.md`; the source-tag exception and the audit trail: `reference/instance-notes/source_tag_convention.md`. Each live run is a bulk update on base data and needs the user's confirmation; none has been run.

| Script | What it fixes | rlwap4 dry-run plan (`SCOPE='base'`) |
|---|---|---|
| `123-base-cpu-ram.server.js` | CPU and RAM on servers and install hosts, fill-only | 83 CIs: 40 servers, 43 install hosts (40 Intel MacBooks, 3 Dell Pro 14); failed 0 |
| `124-base-os-by-make.server.js` | Blank OS by class/make; real Macs showing Windows; wrong-manufacturer rows reported | 2 fills, 2 reported (an ASUS with make Apple, a storage switch), 0 Macs showing Windows; failed 0 |
| `125-base-host-env-owner.server.js` | `environment` and `assigned_to` on install hosts, fill-only | 43 hosts / 65 installs get environment Production; 0 owner gaps; failed 0 |

## CMDB success advisor: complete the host CI gaps (2026-11-02, build `sam-2026.11.02.1`)

Scripts 70 (`70-sam-advisor-ci-attributes.server.js`: environment, assigned to, cpu fields on demo-tagged hosts of installs) and 71 (`71-sam-advisor-collect.server.js`: runs the SAM daily data collection job, found by name and run only when active; since 2026-11-20 it reports and skips when the instance has no active job). Run live on rlwap4 2026-11-02: 19 CIs updated, 0 failed. Tile read-back after the job (dashboard "Last updated" 2026-11-02 11:45:33): missing environment 70 (was 98), missing assigned to 6 (was 11), missing CPU attributes 70 (was 98), not updated in 30 days 0 (was 60), missing edition 60 and missing version 40 unchanged, cloud license 0. Remaining gaps are installs on untagged base-data computers and the `ITD-WSV-VM01..06` VMware VMs. Detail and open items: `reference/tables/SAM_CMDB_Success_Advisor.md`. Open: Acrobat `norm_version` (classic Normalize does not fill it).

## Server CIs: simulated Discovery attributes (script 72, build `sam-2026.11.02.2`, 2026-11-02)

Discovery is simulated, not run (no reachable environment, decision 2026-11-02): script 72 (`72-sam-server-discovery-attributes.mjs`) fills the fields Discovery owns on 18 demo-tagged CIs, fill-only, and sets `discovery_source` = ServiceNow. Run live on rlwap4: updated 18 / failed 0; verify PASS (18 CIs); the re-run skips all 18.

| CIs | Written |
|---|---|
| `ITD-SV-000031..34` (R760, `cmdb_ci_server`) | 2 sockets x 24 cores x 2 threads, Intel Xeon Gold 6442Y, 2600 MHz, 524288 MB; `discovery_source` SNAssetManagement -> ServiceNow |
| `ITD-WSD-HOST01`, `ITD-WSD-VM01..04` | `cpu_name` Intel Xeon Silver 4410Y, manufacturer, 2000 MHz, `discovery_source` |
| `ITD-WSV-ESX01..03` | `cpu_core_thread` 2, Intel Xeon Gold 6426Y, 2500 MHz, `discovery_source` |
| `ITD-WSV-VM01..06` | `discovery_source` only (class has no CPU fields) |

Not written: `environment` and `assigned_to` (not Discovery data; still empty on the R760 and ESX CIs), the R760 model `socket_count` (still empty, entered by hand), class (R760 CIs stay `cmdb_ci_server`). 80 other demo-tagged CIs still read `discovery_source` SNAssetManagement (64 computers, 13 network gear, 3 printers); left as they are. The advisor tiles refresh after script 71. Profiles: `reference/tables/CMDB_Server_Reference_Profiles.md`.

## Adobe host rule (script 30, 2026-11-17)

Script 30 (`scripts/30-sam-installs.server.js`, kept in step with `BASE_MAC_FALLBACK` in `scripts/lib/software-set.mjs`) picks the hosts for Acrobat Pro DC and Photoshop 2025 by one of two rules, and logs which one: `SAMINST hosts: rule=tags|fallback (<found>/60 base Mac tags found ...)`.

1. **`tags`** (used when at least one tag in `BASE_MAC_TAGS` is found): the 60 base-data Macs named by asset tag. This is the set this manifest counts. On rlwap4 all 60 are found.
2. **`fallback`** (used only when none of the tags is found): In-use, assigned `cmdb_ci_computer` rows (class exactly `cmdb_ci_computer`, so no servers) that are not demo CIs (comments do not start with `source:itam-demo-data`). Apple first (CI or model manufacturer name starts with `Apple`), then any other computer, each ordered by name then sys_id, up to 60 hosts. The log line gives the count per tier (`fallback picks: apple N, other N`). Each product's hosts that already carry its tagged install come first, so a re-run after the base data changes stays on the same hosts.

Verified 2026-11-17 on rlwap4 with dry runs only (`PHASE='full'`, `DRY_RUN=true`):

- Real tags: `rule=tags (60/60 ...)`. Plan lines before and after the change are identical (88 lines, 0 differences). Summary `created 3 / updated 0 / skipped 83 / failed 0` both times.
- Tags replaced by 60 made-up tags, to exercise the fallback branch: `rule=fallback (0/60 ...; fallback picks: apple 60, other 0)`. Every Adobe host already present comes first (Photoshop 20/20, Acrobat 40/40 already present, 0 would be created). Some Apple CIs in the base data have Windows-style names (for example an iMac named like a Windows PC). The rule goes by manufacturer, not name.
- The fallback has not been run on any other instance. Which hosts it picks there, and whether that instance has 60 qualifying computers, is `UNVERIFIED`. With fewer, the remaining installs are skipped with "no host".

Open item seen in the same dry run, not caused by this change: the plan would create 3 installs on the `ITD-` computers that the 86-row count does not include (Office on ITD-LT-000016 and ITD-LT-000017, Visio on ITD-LT-000016). The name order of In-use, assigned `ITD-` computers has moved since the 2026-10-27 build. Not written; needs a decision before any live re-run of script 30 on rlwap4.

## Microsoft 365 Copilot / E7 probes (scripts 130-132, build `sam-m365-2026.11.30.1`, 2026-11-30)

Story and results: `reference/use-cases/SAM_microsoft_copilot_e7.md` (probes P1-P3). All through the UI drivers; verify PASS for each script.

| Table | Rows ours | Named entities |
|---|---|---|
| `cmdb_software_product_model` | 5 (tag in `description`) | Microsoft Microsoft 365 Enterprise E5, Microsoft Microsoft 365 Copilot, Microsoft Agent 365, Microsoft Entra Suite, Microsoft Microsoft 365 Enterprise E7. Platform-made alongside them (untagged, `created_source` Software Model Suites 97 / Downgrade Rights 27): 124 Microsoft models, 130 `cmdb_m2m_suite_model` rows |
| `alm_license` | 5 (`comments` ends `role:m365-<key>`) | E5 Subscription 600, Copilot Subscription 400, E7 Subscription 50, Agent 365 Subscription 80, E5 From SA 200; User Subscription; 2026-01-14 to 2027-01-14 (end = run + 45 days, the EA anniversary) |
| `alm_entitlement_user` | 23 | E7 + Copilot: Abel Tuter, Adela Cervantsz, Aileen Mottern; E5 + Copilot + Agent 365: Alejandra Prenatt, Alene Rabeck, Alfonso Griglen; E5 + Copilot: Alissa Mountjoy, Allan Schwantd, Allie Pumphrey, Alva Pennigton |
| `samp_reconciliation_result` | platform-made | RR0001134 (before allocations: all consumed 0), RR0001135 (after: E5 7, Copilot 10, E7 3, Agent 365 3 consumed, all "allocated not in use") |

### Mocked feed (scripts 133-134, build `sam-m365-2026.11.30.2`, 2026-11-30) — MOCK FEED, no tenant

| Table | Rows | Named entities |
|---|---|---|
| `samp_sw_subscription_profile` | 1 ours | "ITAM Demo - Microsoft 365 (mock feed)", Microsoft 365, Draft, placeholder connection values, reclaim off, `custom_properties.mock_feed` = build (the profile is the tag of every row below) |
| `samp_sw_subscription` | 23, platform-written | E5 7, Copilot 10, E7 3, Agent 365 3, for the same 10 users as the allocations |
| `samp_discovered_user` | 10, platform-written | source `microsoft_office_365` |
| `samp_purchased_subscription_details` | 4, platform-written | E5 600/7, Copilot 400/10, E7 50/3, Agent 365 80/3 |
| `samp_sw_reclamation_rule` | 10, platform-written | Microsoft 365 product rules, 30 days |
| `samp_sw_reclamation_candidate` | 7, platform-made | RCC0000055-57 Overlapping (Abel Tuter, Adela Cervantsz, Aileen Mottern), RCC0000058-60 Consolidate to E7 (Alejandra Prenatt, Alene Rabeck, Alfonso Griglen), RCC0000063 Low Usage Copilot (Allie Pumphrey); all Attention Required |
| `samp_reconciliation_result` | platform-made | RR0001136 (consumption allocated in use) |

### Recipe run 2 (`sam-m365-copilot-e7` 0.2.x, build `sam-m365-2026.11.30.5`, 2026-11-30) — MOCK FEED

| Table | Count | Named entities / notes |
|---|---|---|
| `alm_entitlement_user` | +15 (script 136) | E5, Copilot and Agent 365 for Latisha Bahls, Leif Bachta, Lucius Bagnoli, Melvin Auteri, Neil Backus |
| `samp_reconciliation_result` | platform-made | RR0001138: Copilot 400 owned / 432 consumed (32 unlicensed, true-up 11,551.56); E5 800/470; E7 50/33; Agent 365 80/8; nothing inferred as E7 |
| `samp_sw_reclamation_candidate` | platform-made | 5 Consolidate Subscriptions (RCC0000956, 959, 963, 989, 1001; assign E7 1,191.25, saving 24.75 each), Attention Required (Software Managers has no members). 25 run-1 Overlapping "reclaim E5" candidates closed with Close Skipped (state 16) to unblock them. Later the same day the 5 Consolidate candidates were also closed with Close Skipped, which permanently suppresses Consolidate for those users' subscriptions (run 3 `20261201002555-ce7d0421`: 0 new candidates, RR0001139) |

### Recipe run 4 (`sam-m365-copilot-e7` 0.2.2, run 20261201004154-bf57a0b5, 2026-11-30) — MOCK FEED, PASS 10/10

| Table | Count | Named entities / notes |
|---|---|---|
| `samp_sw_subscription` | 940 active, platform-written | 10 E5 + Copilot + Agent 365 users, 410 E5 + Copilot |
| `alm_entitlement_user` | +15 (script 136) | E5, Copilot and Agent 365 for Bette Barcelona, Georgette Bandyk, Jessie Barkle, Reyna Bangle, Socorro Balandran |
| `samp_reconciliation_result` | platform-made | RR0001140: E5 800/470; Copilot 400/432 (32 unlicensed, true-up 11,551.56); E7 50/33; Agent 365 80/13 |
| `samp_sw_reclamation_candidate` | platform-made | 5 open Consolidate Subscriptions: RCC0001437, 1517, 1542, 1642, 1667 (assign E7 1,191.25, saving 24.75 each); 2026-12-01: Beth Anglin added to Software Managers (its only member) and set as Assigned to on all 5; the platform moved them to 11 Ready |

## Now Assist for SAM runs (build `sam-na-2026.11.30.1`, 2026-11-30)

Every skill and agentic workflow tried in the signed-in workspace; ladders and rules in `reference/flows/SAM_Now_Assist.md`. People acted as: admin (summaries, Evaluate, Create rule, contract extraction, import), Avery Parbol by impersonation (ordered the catalog item), Beth Anglin by impersonation (ran Help manage software requests).

| Table | Change | Named entities / notes |
|---|---|---|
| `cmdb_sam_sw_install`, `samp_sw_usage` | 26 installs refreshed (script 140) | Visio and Acrobat demo installs with no open candidate: `last_used` 2026-11-28, same date in their usage rows; analysis rows now Visio 1/5 (20%), Acrobat 14/40 (35%) |
| `samp_sw_reclamation_candidate` | 1 moved by the agent | RCC0000020 (Visio, Alissa Mountjoy) 11 Ready -> 12 Awaiting User, `source` automatic_reclamation_ai_agent; Software Reclamation Flow WAITING on her approval |
| `samp_sw_reclamation_rule` | +1 created, 2 updated by the agent | New "Microsoft Windows Server" (Last Used Date, three months, create candidates false, notify true, VIP condition, `source` reclamation_rule_creation_ai_agent; untagged, agent-made). "ITD - Reclaim installs unused for 90 days" and "ITD - Reclaim Oracle Database installs unused for 90 days" got install condition `assigned_to.vip=false` |
| `pc_software_cat_item` | +1 (script 141) | "Microsoft Visio", model = demo Visio, $250, tag in `meta` |
| `sc_request`, `sc_req_item` | +1 each, real flow | REQ0010017 / RITM0010017 (Avery Parbol, 1 x Microsoft Visio), auto-approved, assigned to Beth Anglin, `sourced` true, stage configuration (configure task open) |
| `alm_entitlement_asset` | +1, agent-made | Visio Per Device right allocated to ITD-LT-000028 (Avery Parbol) by the software entitlement allocation agent |
| `ast_contract` attachments, contract analysis | +1 analysis, PDF attached | IMP0001001 on ITD-CTR-SAM-SWL-001 (Adobe Photoshop contract), fixture `scripts/ui/fixtures/ITD Software Order - Adobe Photoshop.pdf` |
| `samp_entitlement_import` | +2 | EIMPE0001001 (from the contract, `data_source` AI, Reviewed); EIMPE0001002 (from the Excel import, Needs review, AI suggestion Adobe Systems / Photoshop from the probe; left open for a demo) |
| `alm_license` | +1, platform-made from the reviewed import | Adobe Systems Photoshop, 2 rights, Per Device, full, $526, covered by ITD-CTR-SAM-SWL-001 (untagged) |
| `samp_bulk_import` | +1 | EIMP0001001 "ITD Entitlement Import - unnormalized names - 2026-11-30", completed_errors, 1 AI suggestion; fixture `scripts/ui/fixtures/ITD Entitlement Import - unnormalized names.xlsx` |
| `sn_aia_execution_plan` | platform | Plans for Evaluate (x3), Create rule, Help manage software requests (beth.anglin) |

Not run: SaaS user resolution, error log skills, Microsoft licence assignment, PO branch (reasons in the doc). Positions not re-reconciled after the new Photoshop entitlement and the Visio allocation.

## Software request check (scripts 144-145, builds `sam-2026.12.02.1` to `.3`, 2026-12-02)

Doc: `reference/flows/SAM_software_request_check.md`. Verify PASS for both scripts; re-runs skip everything.

| Table | Records | Notes |
|---|---|---|
| `sys_script_include` | +1 | `ITAMSoftwareRequestCheck` (global, client callable), tag in `description` |
| `item_option_new_set`, `item_option_new` | +1 set, +4 variables | "Software entitlement check" (`software_entitlement_check`): `sw_requested_for`, `sw_check_detail`, `sw_justification`, `sw_check_result` |
| `catalog_script_client` | +3 | "ITAM sw check - onLoad", "- requested for" (onChange, bound by the `.server.js`), "- onSubmit"; build `.3` added persistent field messages |
| `sys_script` | +1 | "ITAM software request check note" (`sc_req_item`, async insert): writes the check to the RITM work notes |
| `io_set_item` | +1 | Set on Microsoft Visio (script 141 item) |
| `cmdb_software_product_model` | +2, created in the UI | Microsoft Visio 2016 Standard (product Visio, edition is Standard, version is 2016); Lucid Software Lucidchart. Tag in `description` |
| `alm_license` | +2, created in the UI (Build, Publish) | Microsoft Visio 2016 Standard: Per Device perpetual, 1 right, $300, allocated 1. Lucid Software Lucidchart: User Subscription, start -30 days, end +335 days from the run, raised from 1 to 2 rights in the form, allocated 2. Tag in `comments` |
| `alm_entitlement_asset` | +1 | Visio 2016 Standard on ITD-LT-000016 (Angelique Schermerhorn); created on ITDDP0088 (Abel Tuter) and moved in the form |
| `alm_entitlement_user` | +2 | Lucidchart to Adela Cervantsz (first pick; Assigned to cannot be changed, so kept) and Angelo Ferentz |
| `sc_request`, `sc_req_item` | +3 each, real flow (portal, impersonated) | `RITM0010018` Aileen Mottern (none), `RITM0010019` Angelique Schermerhorn (version, justification), `RITM0010020` Angelo Ferentz (similar, justification): all Microsoft Visio, auto-approved ($250), stage fulfillment (Software Procurement Flow), each with the check's work note. Avery Parbol (same) was blocked: no request |

Requesters: same Avery Parbol, version Angelique Schermerhorn, similar Angelo Ferentz, none Aileen Mottern. Positions not re-reconciled after the two new entitlements.

### More items with the check (script 146 + 144, build `sam-2026.12.02.4`, 2026-12-02)

| Table | Records | Notes |
|---|---|---|
| `pc_software_cat_item` | +4 | Adobe Acrobat ($239), Microsoft Project ($155), Adobe Photoshop ($263), Lucidchart ($120), on the demo models; tag in `meta`. Stock software items unchanged |
| `io_set_item` | +4 | "Software entitlement check" on the four items (5 items in all) |

Verify PASS for 146 and 144. Portal: Lucidchart as Alissa Mountjoy = similar, Adobe Acrobat as Alissa Mountjoy = same (blocked, no request). Answer counts per item in `reference/flows/SAM_software_request_check.md`.

### Version and similar requesters for Acrobat, Project, Photoshop (script 147, build `sam-2026.12.02.5`, 2026-12-02)

Verify PASS; re-run skips all 18 steps.

| Table | Records | Notes |
|---|---|---|
| `cmdb_software_product_model` | +4, created in the UI, tagged | Adobe Systems Acrobat 2017 Standard, Microsoft Project 2016 Standard, Adobe Systems Photoshop CS6, Adobe Systems Lightroom. Microsoft Word and Smartsheet existing platform models used untagged |
| `alm_license` | +5, created in the UI (Build, Publish), tagged in `comments` | Acrobat 2017 Standard ($300), Microsoft Word ($160), Project 2016 Standard ($590), Photoshop CS6 ($699): Per Device perpetual, 1 right each. Lightroom: User Subscription, 1 right, $120, start -30 / end +335 days from the run |
| `alm_entitlement_asset` | +4 | Acrobat 2017 Std on ITD-LT-000022 (Antony Thierauf), Word on ITD-LT-000023 (Armando Kolm), Project 2016 Std on ITD-LT-000024 (Armando Papik), Photoshop CS6 on ITD-LT-000027 (Audra Cantu) |
| `alm_entitlement_user` | +2 | Smartsheet to Athena Fontanilla (existing entitlement from build `sam-2026.10.29.3`, now 24 free), Lightroom to Barbara Hindley |

No requests placed. Positions not re-reconciled after the new entitlements.


## Enterprise software set (scripts 151, 152, build `sam-2026.12.07.1`, 2026-12-07)

Story: the 142 US users from HAM script 149 run a realistic desktop and SaaS estate whose positions differ by product (over-licensed, under-licensed, compliant, unrecognised). Consumers are picked by department (script 151 header).

**Probe run done (live, 2026-12-07):** 14 tagged installs (`instance_key` = `source:itam-demo-data`), one per product (two for Microsoft Teams: laptop and desktop of a Development user), on `ITD-LT-`/`ITD-DT-` hosts from script 149. Where each normalizes: `reference/tables/SAM_Normalization_and_Software_Models.md`, section "Where common desktop installs normalize". Tableau and SAP GUI stay unnormalized on purpose (unrecognised titles); Alteryx Designer carries the analytics licence instead of Tableau.

**Full run done (live, 2026-12-07, verify PASS):** 863 created + the 14 probe installs = 877 tagged installs, no host missing, failed 0. Per product: Microsoft 365 Apps 200 and Teams 200 (laptop + desktop), Visio 40, Project 14, Acrobat 70, Creative Cloud 12, Zoom 142, Slack 56, Box 111, AutoCAD 6, SAP GUI 10, Alteryx Designer 15, Tableau 1. 55 are stale (last used 95-160 days ago): Visio 8, Project 4, Acrobat 6, Creative Cloud 5, Zoom 20, Box 10, AutoCAD 2.

Open finding: every discovery model is normalized (or partially normalized), but the install rows carry `norm_product` only for Acrobat, AutoCAD and Alteryx right after the run; the others show blank. `UNVERIFIED` which job fills them and whether reconciliation needs it (check after the software models exist and reconciliation runs).

**Software models done (script 153, build `sam-2026.12.07.3`, live through the form, verify PASS, 2026-12-07):** 7 models created and tagged: Microsoft Planner and Project, Adobe Systems Creative Cloud, Zoom Workplace, salesforce.com Sales Cloud, Alteryx Designer, Box, Autodesk AutoCAD (ids in `reference/instance-notes/instance_record_ids.md`). Visio uses the platform's existing `Microsoft Visio Online` model (on the Visio subscription product, no entitlements before). The 152 dry run then resolved one model for each of its 11 products.

**Entitlements (script 152, build `sam-2026.12.07.2`, live through the workspace form, 2026-12-07):** 8 of 11 created and published (In use), all Subscription 2026-05-21 to 2027-05-21: Visio Online 30 Per User, Planner and Project 25 Per User, Acrobat +50 Per User, Alteryx Designer 15 Per User, AutoCAD 10 Per Device, Creative Cloud 25 User Subscription, Sales Cloud 55 User Subscription, DocuSign +38 User Subscription (ids in `reference/instance-notes/instance_record_ids.md`). Then (user's decision) Zoom 200, Box 120 and Slack +40 created as User Subscription, since the form offers nothing else for those publishers (`reference/tables/SAM_License_Metrics.md`): 11 of 11 built. Consumption for the six User Subscription entitlements comes from script 154 (allocations through the UI). Done 2026-12-07 (after a pause): Creative Cloud 12, Sales Cloud 52, DocuSign 38 (17 more users without a seat), Slack 40 (16 more without a seat), Box 111, Zoom 142 = 395 allocations, verify PASS.

**Not yet run (rest):** 152 entitlements (UI) and the allocations for Creative Cloud, Salesforce and DocuSign, then reconciliation.

Planned positions (152): Microsoft 365 Apps no new entitlement (142 users against the existing 400 rights); Visio Plan 2 30 for 40 (under); Project 25 for 14 (over); Acrobat +50 Per User on the existing model, combined about 100 rights for about 110 consumers (under); Creative Cloud 25 User Subscription for 12 (over); Zoom 200 for 142 (over); Slack +40 on the Okta model, 50 for 56 (under); Salesforce 55 for 52 (compliant); Alteryx 15 for 15 (exactly compliant); DocuSign +38 on the existing model, 40 for 55 (under); Box 120 for 111 (over); AutoCAD 10 for 6 (over). UNVERIFIED: how reconciliation splits Acrobat consumption between its Per Device, User Subscription and Per User entitlements.

### Positions after reconciliation `RR0001145` (scheduled run, 2026-12-08, after all builds)

"SAM - Set 'assigned_to' Field on Licensable Install Records" and "SAM - Normalize discovery models using content library rules" were run first with Execute Now (UI). Results from `samp_software_model_result`:

| Model | Status | True-up | Over-licensed | Matches plan? |
|---|---|---|---|---|
| Adobe Systems Acrobat | Not compliant | $6,692.00 | $1,443.94 | Yes: under-licensed (the over-licensed part is the older 20-right user subscription with 8 unused) |
| Alteryx Designer | Compliant | 0 | 0 | Yes: exactly compliant |
| Autodesk AutoCAD | Compliant | 0 | $8,142.25 | Yes: 4 of 10 unused |
| Adobe Systems Creative Cloud | Compliant | 0 | $14,078.46 | Yes: 13 of 25 unused |
| Zoom Workplace | Compliant | 0 | $8,723.84 | Yes: 58 of 200 unused |
| Box | Compliant | 0 | $2,707.40 | Yes: 9 of 120 unused |
| salesforce.com Sales Cloud | Compliant | 0 | $5,956.27 | Yes: 3 of 55 unused |
| salesforce.com Slack | Compliant | 0 | $297.19 | Partly: allocations stop at the rights, so the 16 users without a seat do not show as a true-up |
| DocuSign | Compliant | 0 | 0 | Partly: all 40 seats used; the 17 users without a seat do not show |
| Microsoft Visio Online | Compliant | 0 | $5,414.79 (all) | **No**: planned under-licensed; installs ignored (`ignore_installs`), nothing consumes |
| Microsoft Planner and Project | Compliant | 0 | $9,024.66 (all) | **No**: planned 11 unused; nothing consumes, same cause |
| Microsoft 365 Apps for enterprise | Compliant | 0 | $57,600.00 | Over-licensed as planned, but from zero consumption, not from the 142 users |

Open: how the Acrobat true-up of $6,692 splits between the Per Device (40 old Mac installs, 30 rights) and Per User (70 users, 50 rights) entitlements (`UNVERIFIED`).
