# SAM Stage Ladders

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7 | Verified: 2026-10-29 (rlwap4, run results; EOL and its change walked to completed; Windows Server guided setup tasks completed in the UI, see SAM_guided_setups.md)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

"Ask for a SAM build at stage X" works like HAM (`HAM_stage_ladders.md`): build the data with scripts 30-36, then run the ladder to the stage. Nothing here writes a stage; each rung is a user action (UI) or a platform job run on demand. Flow definitions: `SAM_flows.md`. Dataset: `../../manifests/software-asset-management.md`.

Drivers: `scripts/ui/ham-flow-ui.mjs` (`inspect`, `act`; attaches to the signed-in browser on port 9222, sign-in stays with the person). Button ids on the candidate form: `#run_reclamation_workflow` (Reclaim), `#recc_close_skipped`; on the approval form `#approve`, `#reject`. Run with `PLAYWRIGHT_MODULE_DIR` pointing at the node_modules that hold playwright.


How each flow starts and what its definition does (triggers, steps, generated records): `SAM_flows.md`. This doc is the user steps only.

## 1. License position (reconciliation)

| Stage | How to reach it | Verified |
|---|---|---|
| Installs present, normalized | Script 30 (server side). The platform creates and normalizes the discovery model at insert time; no job needed | Yes: 86 installs, 5 products, all `licensable`, right product |
| Software model stamped | Script 31 (calls the platform class `AutomaticSMRCreation`; the weekly matching job does not create models because `com.snc.samp.automaticsmcreation` is false) | Yes |
| License entered | Script 32 (`alm_license`, REST). Platform derives `SW00xxxx` name, allocations available | Yes |
| Reconciled | Script 33 runs "SAM - Set 'assigned_to' Field..." then "SAM - Software License Reconciliation" with `gs.executeNow`. Result `RR0001006` completed in under a minute for 172 license entries | Yes |
| License position read | `samp_license_metric_result` per model: Office 12 owned / 16 consumed (-4, true-up $1,756); Visio 6/6; Project 5/4 (+1, $619 over-licensed); Acrobat 30/40 (-10, $2,390); Photoshop 25/20 (+5, $1,315). 14 installs flagged `unlicensed_install`; `samp_product_result` PR0001001-5 | Yes (script 33 verify) |

Note: a reconciliation also runs weekly (Monday 09:00 UTC) and adds a result `RR000100n`; the verify reads the latest completed one.

## 2. Reclamation candidate (`samp_sw_reclamation_candidate`)

| Stage (state) | How to reach it | Verified |
|---|---|---|
| 11 Ready | Two routes, both verified. (a) The platform job: feed usage (script 38, `samp_sw_usage` through `SAMPSoftwareUsageDataSourceIntegration`), then run "SAM - Collect Reclamation Entity Data" and "SAM - Identifying New Reclamation Candidates" (`gs.executeNow`); with the rule from script 34 it created 13 candidates, one per stale install not already covered. (b) The form route, script 36 (user, install, product, justification, rule, group). Either way the platform sets state 11 and creates the install m2m row. State 10 (Attention Required) appears when validation fails, for example a group with no members. To clear it: add a member to the group, then set Assigned to on the candidate; on save the platform moves it 10 -> 11 (verified 2026-12-01, M365 Consolidate candidates). Adding the member alone leaves it at 10 | Yes: 21 candidates, all 11 at creation |
| 12 Awaiting User | UI: open the candidate, click **Reclaim**. With `notify_user` true the platform sets 12 and the **Software Reclamation Flow** starts; it creates one approval for the candidate's `user` | Yes (`RCC0000001`, `RCC0000002`) |
| 13 Awaiting Approval | UI: the candidate user **approves** their approval (`#approve`). The flow then creates one approval per member of the candidate's assignment group (the `Software` group: Beth Anglin, Don Goodliffe, Fred Luddy, David Loo, plus two entries with no name and ITIL User) | Yes |
| 11 Ready (SaaS, low usage) | Not a click: the job "SAM - SSO Okta update connected applications" (Execute Now, `scripts/ui/sam-run-sso-job-ui.mjs`) reconnects each app and creates a candidate for every subscription idle past the rule threshold (30 days). `RCC0000023`-`26` made this way 2026-10-29. **Walked 2026-11-05 on `RCC0000025` (Alfonso Griglen, Smartsheet, direct Okta assignment, notify_user false): Reclaim button (`#run_reclamation_workflow`) took it 11 -> 15 Closed Complete within 60 s, `reclamation_error` empty, the `samp_sso_subscription` row removed, and the assignment was gone in the Okta admin console (Alfonso's apps afterwards: DocuSign, Slack).** Group-based candidate `RCC0000026` (Aileen, Slack via the Customer Support group) also reached 15 with no error but **nothing was revoked** (Okta unchanged). Details in `SAM_SaaS_Data_Model.md`, section "Okta reclaim confirmed". Details: `SAM_SaaS_Data_Model.md`, "SaaS reclamation candidates" | Yes (to 11) |
| 17 Closed Canceled (keep the software) | UI: one group member approves. The remaining group approvals become `not_required`, the flow completes, the candidate goes to 17 and is no longer active. **Approve means keep**: the install is untouched | Yes (`RCC0000001`: Raphael Bickel approved, Beth Anglin approved) |
| 14 Awaiting Revocation | UI: the candidate user **rejects** (`#reject`; a comment is REQUIRED on this build: without it the form says "Comments are required when rejecting an approval" and nothing changes, so set `comments=...` in the same driver call). The candidate goes to 14, the flow completes. Also reached when the wait timer (`days_before_reclamation`) runs out | Yes (`RCC0000002`; the install stayed present and active, no `reclamation_error`) |
| 15 Closed Complete | UI: at state 14 click **Close Complete** (`#recc_close_complete`; the form also offers Close Skipped, Flow Context). Walked 2026-11-05 on `RCC0000022`: state 15, `active` false, `closed_at` and `closed_by` set, the candidate's `software_install` link cleared, `reclamation_error` empty, `potential_savings` unchanged (736). **The install was NOT touched** (still active, `sys_updated_on` unchanged) and the m2m row stayed, so the button closes the candidate without removing software. Also reached by the weekly job "SAM - Updating Existing Reclamation Candidates" when the install disappears. Original note: the weekly job "SAM - Updating Existing Reclamation Candidates" sets 15 for a state 14 candidate once its install no longer exists (discovery or CSD removed it). Not reached on the target instance: the install is still there | Not reached |
| 16 Closed Skipped | The same job for other states when the install disappears, or "Close Skipped" button, or after 30 days in state 18 Error. **Microsoft 365 candidates (2026-11-30):** Close Skipped on the classic form (`#recc_close_skipped`) set 16 and inactive at once; the Office 365 job then never again makes a candidate of the same justification for those subscriptions (see `../use-cases/SAM_microsoft_copilot_e7.md`) | Yes (M365 candidates) |
| 18 Error | Reclaim script failure (CSD provider missing) | Not reached |

Walked again 2026-11-05 (rlwap4, build `sam-2026.11.05.1`): `RCC0000022` (Abel Tuter, Microsoft Visio Professional 2021, last used 2026-04-26, notify user, 14 days, group Software) was picked from the 24 Ready candidates whose user is active with email and department and whose install is active (stalest first). The candidate form (classic, `samp_sw_reclamation_candidate.do`) shows Update, Close Skipped and Reclaim (`#run_reclamation_workflow`); one click on Reclaim set state 12 and the flow created one `sysapproval_approver` row (state `requested`) for the candidate user within 25 seconds; no work notes were visible on the candidate by REST at that time. Next rungs are unchanged (approve = 13 then group approvals, reject = 14). The walk past 12 on this candidate is not yet done. Picking a candidate for a walk: Ready, `notify_user` true, active user, active install; read-only REST is enough.

The state 11 candidates `RCC0000003`-`RCC0000008` were left Ready for the next demo run. Each ladder run consumes a candidate (read 2026-11-06: 35 candidates exist, 27 Ready, so the pool is large; platform jobs keep adding SaaS ones, and a group-based SaaS close is followed by a fresh candidate for the same user, see `reference/tables/SAM_SaaS_Data_Model.md`); add more with script 36 (raise the plan counts) before a new walk.

Who acts: the walk above was done as `admin` clicking the buttons on behalf of the approvers (approvals can be answered by admin). To show it as the people, impersonate Raphael Bickel (user approval) and Beth Anglin (group approval); impersonation is allowed (`impersonation-allowed` memory). Raphael's and the other users' roles were not checked.

### Staging a demo candidate at a stage (recipe, verified 2026-11-05 on `RCC0000022`)

Ask for "a removal candidate at stage X". Steps, each a real user action; sign in stays with the person (debug browser on port 9222). `D` = `SN_INSTANCE_URL=https://<instance>.service-now.com PLAYWRIGHT_MODULE_DIR=<node_modules with playwright> node scripts/ui/ham-flow-ui.mjs`. A walk consumes the candidate, so the pool of Ready candidates (23 left after this walk) is what limits how many demos can be staged; make more with script 36 or the job.

1. **Pick** (read-only REST): `state=11^active=true^notify_user=true^user` set, user active with email and department, install active; stalest `last_used` first. Candidates with `notify_user` false skip 12 and go straight to 14 on Reclaim.
2. **Stage 11 Ready:** nothing to do.
3. **Stage 12 Awaiting User:** `D act samp_sw_reclamation_candidate <RCC> '#run_reclamation_workflow'`. The platform sets 12, starts the Software Reclamation Flow and creates one `sysapproval_approver` row (state `requested`) for the candidate user within about 25 seconds. Find it by REST: `sysapproval=<candidate sys_id>`.
4. **Stage 13 Awaiting Approval:** `D act sysapproval_approver sys_id:<approval> '#approve'`; the flow then creates one approval per member of the assignment group.
5. **Stage 14 Awaiting Revocation:** `D act sysapproval_approver sys_id:<approval> '#reject' 'comments=<text>'`; allow about 45 seconds; the flow context goes COMPLETE, install untouched.
6. **Stage 17 Closed Canceled (kept):** from 13, one group member approves (`#approve` on their approval).
7. **Stage 15 Closed Complete:** from 14, `D act samp_sw_reclamation_candidate <RCC> '#recc_close_complete'`.
8. **Stage 16 Closed Skipped:** `#recc_close_skipped` is on the form at 11 and 14; not clicked yet.
Check each rung by REST on `samp_sw_reclamation_candidate` (`state`, `active`, `reclamation_error`) and on the install before saying it is staged.

## 3. End of Life (`samp_sw_eol_request`)

Prerequisite (done 2026-10-28): lifecycle reports exist. They come from "SAM - Generate Software Lifecycle Report"; a hung `samp_job_log` row (in progress since 2026-10-21) made `SampEOLUtil` think it was running and blocked everything, so script 37 set that row to `failed` and the job was run on demand (5 reports; Office, Visio and Project 2021 show `end_of_life` since 2026-10-13).

| Stage | How to reach it | Verified |
|---|---|---|
| draft | Script 39: `sn_itam_samp.SampEOLUtil.createRequest(lifecycleReport)` (what the Software Lifecycle workspace "Manage end of life" action does). The class fills product, edition, version, justification ("Current phase is End of life...") and short description. Request `SEOLREQ00001001`, Office 2021 | Yes |
| open to analysis | Same script: `SampEOLUtil.startWorkflow(request)` sets stage `open`; the async rule "Trigger Workflow" snapshots the 16 installs (`samp_m2m_sw_eol_req_install`) and starts "Software End of Life Flow"; the request moves to `analysis` and gets a flow context | Yes |
| Architecture tree | The flow creates `assess_architecture_impact` with six children: business applications, operating system, usage, upgrade, **Azure migration (Microsoft products only)**, purchase. Task assignment groups are empty (nothing assigns them) | Yes |
| Architecture done | UI: open each child, **Close Complete**; role `sam_user` is needed (`canCloseTask`). Done with `SampEOLUtil.closeTaskFromAction(task, 3)` (script 40) because the browser session had expired. When the last child closes, a business rule closes the parent and the flow creates the security tree | Yes |
| Security tree | `assess_security_impact` (current task of the request) with four children: vulnerabilities, measures, issues, recommendations. Request still `analysis`, flow WAITING | Yes, left open |
| Security done | UI: open each security child in the workspace (`/now/softwareasset/record/samp_sw_eol_task/<id>`), **Close Task** (driver `scripts/ui/sam-eol-close-task-ui.mjs`). The last close closes the parent by rule and the flow creates `decide_strategy` | Yes (2026-10-28) |
| Decide strategy | UI: set the required **Action** (Remove EOL software 1, Upgrade 2, Purchase support 3, Move to Azure 4, Accept risk 5; field `seol_action`; a Now dropdown, option clicked with `dispatchEvent`), Save, **Close Task**. Request stage becomes `action_initiated` | Yes, Upgrade |
| Upgrade branch | Subflow Assess, Backup, Implement, Change creates `assess_licensing_impact`, `secure_backup`, `create_change_plans` in turn (each ~1 minute after the previous closes); closing the third makes the platform create normal change `CHG0030001` (New). The subflow then WAITS on the change; no open EOL task | Yes |
| Change lifecycle (ITSM, walked 2026-10-29) | Classic change form, driver `scripts/ui/change-step-ui.mjs` as `admin`: fill requested by, assignment group, risk, planned start/end, justification and the four plans, then **Request Approval** (state New to Assess; the platform asked two Change Management members, `sysapproval_approver`, via a group approval). The assigned-to person must be a member of the assignment group (the form rejects Beth Anglin for Change Management, so assigned to is left empty). Both approvals clicked **Approve** on the approval form (`ham-flow-ui.mjs act sysapproval_approver ... '#approve'`): change went to Scheduled by rule. **Implement**, then **Review**: blocked until every Affected CI row has **Asset action** (list cell edit, `scripts/ui/change-asset-action-ui.mjs`, Update/Repair; the field is on the related list, not the task_ci form). **Close** needs close code and close notes. | Yes: CHG0030001 Closed, successful |
| After the change | The waiting subflow resumed within a minute and created `manage_new_package` (`SEOLTSK000001017`). **Close Task** in the workspace (`sam-eol-close-task-ui.mjs SEOLREQ00001001 manage_new_package`) set the request stage to `completed` | Yes (2026-10-29) |

The Upgrade branch ends at `manage_new_package`; the other actions (Remove, Purchase support, Move to Azure, Accept risk) have other branches, `UNVERIFIED`. Do not re-run script 39 expecting a second request: it skips when one exists for the report. To demo another EOL stage, create it for Visio or Project 2021 (change `PRODUCT_NAME`).

## 4. Playbooks and Now Assist for SAM

**Now Assist for SAM: verified 2026-11-30.** The ladders for every skill and agentic workflow (Evaluate removal candidates, Create reclamation rule, Help manage software requests, summaries and recommended actions, contract extraction, import normalization) are in `reference/flows/SAM_Now_Assist.md` section 3. An agent-reclaimed candidate enters this doc's reclamation ladder at state 12 Awaiting User with `source` `automatic_reclamation_ai_agent`. The text below is the 2026-10-28 starting point.

Playbooks: UNVERIFIED beyond the Windows Server guided setup. Seven `sys_pd_process_definition` rows in `sn_sam_playbook`. Now Assist (2026-10-28): three SAM use cases exist in `sn_aia_usecase` (Create software reclamation rule Agentic workflow; Help manage software requests; Evaluate software removal candidate Agentic workflow). The only SAM trigger found, "Help manage software requests trigger" (on `sc_req_item`), is inactive. The Otto panel deployment `7bd9820f...` is active (checked 2026-10-27). Beth Anglin now holds `sam`, `sam_admin` and `sam_user` (script 37, 2026-10-28), so the panel and the agents can be tried as her once someone signs in.
