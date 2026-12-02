# SAM Flows (sn_samp, sn_itam_samp, sn_sam_playbook)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.7, sn_samp 1.0.0, sn_sam_playbook 7.0.1 | Verified: 2026-10-29 (rlwap4: every table and view cited here exists; content first read on rlwap2 patch 5 / sn_itam_samp 4.1.5 on 2026-10-22; run results 2026-10-27)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

## How to read this

- Everything here was read from rlwap2 (read-only queries): flow definition tables (`sys_hub_flow`, `sys_hub_trigger_instance_v2`, `sys_hub_action_instance_v2`, `sys_hub_flow_logic_instance_v2`, `sys_hub_sub_flow_instance_v2`), custom action step scripts (`sys_hub_step_instance` + `sys_variable_value`), business rules (`sys_script`), script includes (`SampEOLUtil`, `SAMPReclamationUtil`, `ReclamationCandidateAPI`, `UpdateReclamationCandidates`), `sys_choice`, `sysevent_email_action`, `sys_properties` and `sys_flow_context`.
- Steps are listed in Flow Designer `order`. Branch nesting comes from `parent_ui_id`. Step numbers in the per-family sections are my renumbering for readability, not the designer numbers.
- Subflow calls inside flows point at other `sys_hub_flow_base` ids than the in-scope subflows (same internal names). Treat those ids as snapshot copies of the same subflows (reclamation: `62af4131`, `a7488b9f`, `ea845bda`, `fbd8ff67`, `e67ff336`; EOL: `988953a7`, `b5a14a05`). The flow ids in scope are the `sys_hub_flow` rows.
- Anything inferred rather than read is marked `UNVERIFIED`. Runtime outcomes were not executed; they are derived from the definitions and scripts.
- Candidate state values (`samp_sw_reclamation_candidate.state`, from `sys_choice`): 10 Attention Required, 11 Ready, 12 Awaiting User, 13 Awaiting Approval, 14 Awaiting Revocation, 15 Closed Complete, 16 Closed Skipped, 17 Closed Canceled, 18 Error. The "Set state ..." custom actions are named for these states; the numeric value each writes was not read (only their names), so mapping action name to number is `UNVERIFIED` except where a flow writes the number directly.
- EOL task states (from `SampEOLUtil.TASK_STATE`): 1 Open, 2 Work in progress, 3 Closed Complete, 4 Closed Incomplete.

## Trigger model

| How the flow starts | Count | Flows |
|---|---|---|
| Record trigger with a real condition | 1 | Software Reclamation Flow (`record_create_or_update` on `samp_sw_reclamation_candidate`, `state=12^ORstate=14`, strategy `always`) |
| Record trigger with placeholder condition (`sys_idISEMPTY`, never matches data), started by script | 1 | Software End of Life Flow (`record_create` on `samp_sw_eol_request`) |
| No trigger row; started by a business rule through script | 2 | Software asset reclamation flow, Software asset reclamation line flow |
| Called as subflow from another flow | 7 | Reclamation: User approval, Group approval, User group approval wait timer, Reclaim install subscription, Error time out flow. EOL: SAM Send Email, Software End of Life - Assess, Backup, Implement, Change |
| Scheduled trigger | 0 | none in scope |
| Subflow with no caller found | 3 | Create SAM Success Activity, Get SAM Success Activity Inputs, Parse User Input (sn_sam_playbook). Caller `UNVERIFIED` |

Total in scope: 14 (4 flows and 10 subflows: sn_samp 3 flows and 5 subflows, sn_itam_samp 1 flow and 2 subflows, sn_sam_playbook 3 subflows). All 14 are covered. Both Reclamation Flow and End of Life Flow have a second trigger row on a snapshot flow id (`aa2c1f6c...`, `5e47a8ce...`) with the identical table and condition; these are duplicates of the same flows, not separate flows.

Start mechanics read from scripts:

- Reclamation Flow: starts by itself when a candidate is inserted or updated while `state` is 12 or 14, on every such save (`always`).
- Software End of Life Flow: `SampEOLUtil.triggerEOLFlow` is run by the async business rule `Trigger Workflow` (sn_itam_samp, `samp_sw_eol_request`, on update when `stage` changes to `open`). It picks the flow from decision table `Software End of Life Flow` with default `sn_itam_samp.software_end_of_life_flow`, snapshots installs into `samp_m2m_sw_eol_req_install`, then calls `global.SAMPremiumUtils.triggerFlowAsyncronously`. The body of `SAMPremiumUtils` is not readable (empty script field), so the exact FlowAPI call is `UNVERIFIED`; `sys_flow_context.calling_source` is `SCRIPT` and `source_table` is `sys_script`, which matches.
- Software asset reclamation flow: business rule `Trigger software asset reclamation flow` (sn_samp, `asset_reclamation_request`, after insert, order 200) runs decision table `Software asset reclamation flow` with default `sn_samp.software_asset_reclamation_flow`, then `triggerFlowAsyncronously`. It writes the context id into the request's `flow_context` JSON.
- Software asset reclamation line flow: business rule `Trigger software asset reclaim line flow` (sn_samp, `samp_asset_reclaim_line`, after insert) runs decision table `Software asset reclamation line flow` with default `sn_samp.software_asset_reclamation_line_flow`.
- Decision table rules were not read (the case table query failed); a decision table could route to a different flow. `UNVERIFIED`.

## Master table

| Flow | Type (status) | Trigger (type, table, condition) | What actually starts it | Outcome | Runs on instance (sys_flow_context) |
|---|---|---|---|---|---|
| Software Reclamation Flow (sn_samp, `18275b9e...`) | flow (published, run as system) | record_create_or_update, `samp_sw_reclamation_candidate`, `state=12^ORstate=14`, always | Any insert or update of a candidate in state 12 or 14 | If state 12: asks the candidate's user for approval, then group approval, with a days-before-reclamation timer; then if state 14 revokes installs or reclaims the subscription and closes the candidate. Writes work notes throughout. | 0 retained contexts; 2 subflow contexts (both CANCELLED 2026-01-28) whose parent context no longer exists |
| Software asset reclamation flow (sn_samp, `8603cbd5...`) | flow (published, run as system) | none (no trigger row) | BR `Trigger software asset reclamation flow` on `asset_reclamation_request` insert | Not readable: no actions, logic or subflow rows under the flow, its master snapshot `54cf208e`, or latest snapshot `bafcd1ed`. Outcome `UNVERIFIED` | 0 |
| Software asset reclamation line flow (sn_samp, `129d160d...`) | flow (published, run as system) | none | BR `Trigger software asset reclaim line flow` on `samp_asset_reclaim_line` insert | Not readable (same as above; master snapshot `95cb22c5`, latest `b00d9ded`). Outcome `UNVERIFIED` | 2, both WAITING (2026-03-10, 2026-03-12), source `sys_script` |
| Software Reclamation Flow : User approval (`842e45bd...`) | subflow | n/a | Called by Reclamation Flow when state is 12 | Creates one approval for the candidate user and waits; on approve sets Awaiting Approval, on reject sets Awaiting Revocation, otherwise not required. Output `status`. | 1 (CANCELLED 2026-01-28) |
| Software Reclamation Flow : Group approval (`74b0239a...`) | subflow | n/a | Called by Reclamation Flow after the user approved | Creates approvals for each member of the candidate's assignment group; polls every minute until one is answered; sets final status. | 0 |
| Software Reclamation Flow : User group approval wait timer (`6784c31a...`) | subflow | n/a | Called by Reclamation Flow in parallel with the approvals | Waits `days_before_reclamation` days for the candidate to reach 14, 15, 16 or 17. On timeout, cancels open approvals and sets Awaiting Revocation. | 1 (CANCELLED 2026-01-28) |
| Software Reclamation Flow : Reclaim install subscription (`82f297ab...`) | subflow | n/a | Called by Reclamation Flow when state is 14; also by Error time out flow | Runs the revocation script; closes the candidate Complete; on error sets Error and calls Error time out flow. | 0 |
| Software Reclamation Flow : Error time out flow (`bccef7b2...`) | subflow | n/a | Called by Reclaim install subscription on error | Waits up to 30 days in error state; skips the candidate on timeout, or reruns the reclaim subflow if state returns to 14. | 0 |
| Software End of Life Flow (sn_itam_samp, `9d8120c6...`) | flow (published, run as user) | record_create, `samp_sw_eol_request`, `sys_idISEMPTY` | BR `Trigger Workflow` when `stage` changes to `open` | Creates a tree of `samp_sw_eol_task` records (architecture, security, strategy), waits on them, emails the assignment groups, then branches on the chosen action (remove, upgrade, Azure, buy support, accept risk). | 1 (WAITING since 2026-07-27, source `sys_script`) |
| Software End of Life - Assess, Backup, Implement, Change (`ad4b098d...`) | subflow | n/a | Called by EOL flow when action is 1, 2 or 4 | Tasks: licensing impact, secure backup, change plans; creates a change request with the affected CIs and waits for it to close; optional package task for upgrades. | 0 |
| SAM Send Email (`aa68db27...`, internal `send_email_activity_as_system_user`) | subflow (run as system) | n/a | Called by EOL flow and the EOL change subflow | Sends an email with or without record watermark. | 0 |
| Create SAM Success Activity (sn_sam_playbook, `8b48d138...`) | subflow (run as user) | n/a | Caller not found. `UNVERIFIED` | Inserts one `samp_success_activity` record from inputs. Output `success_activity`. | 0 |
| Get SAM Success Activity Inputs (`ea069174...`) | subflow | n/a | Caller not found. `UNVERIFIED` | Creates a Flow Data record (definition `c4cf5430...`) with state PENDING for the assignee/group and waits. | 0 |
| Parse User Input (`f16a5dde...`) | subflow | n/a | Caller not found. `UNVERIFIED` | Parses a user selection into product/publisher/selection and outputs saas or on-prem link strings. | 0 |

Note: "Runs" are the rows currently present in `sys_flow_context`; the table may be cleaned, so history may be larger.

## Family: Software reclamation

User steps to reach each candidate state: `SAM_stage_ladders.md` section 2. This section is the flow definition as read.

### Candidate lifecycle context (read from scripts)

- A candidate is created by SAM jobs or by users in state 10 (Attention Required) or 11 (Ready). BR `Set state attn req if invalid insert` (before insert) sets 10 when `checkCandidateRequireAttentionObj` finds problems; `Set state ready when qualify` (before update, state=10) moves it to 11 when it passes.
- `checkCandidateRequireAttentionObj` flags: missing install (installed software), missing subscription or SaaS plugin inactive (subscription), missing SAP user/type, missing eng app license or right to reclaim; and when `notify_user` is true: missing `user`, missing or non-positive `days_before_reclamation`, missing `assignment_group`, or an assignment group with no members.
- BR `Check candidate ready for reclamation` (before insert/update when state is 12 or 14) aborts the save with an error message if the same validation fails.
- 11 becomes 12 (if `notify_user`) or 14 (if not) in `ReclamationCandidateAPI.startWorkflowHelper`, called from the UI "reclaim" action (Ajax; the UI action itself was not read). Other state writers read: `UpdateReclamationCandidates` job sets 15 or 16 when installs/subscriptions disappear; BR `Handle non-stale reclamations` (on `samp_sw_subscription`) sets 17; the flow sets 13, 14, 15, 16, 18 and in one branch 17.
- Where jobs create candidates directly in 12 or 14: none do (verified 2026-10-27, open item 12 under "Run results on rlwap4"); the identify job creates them in 11. BR `Set state to awaiting revocation` (blacklisted, insert) has an empty script.

### Software Reclamation Flow, ordered steps

1. Add work note "Starting reclamation" (custom action, writes work notes on the candidate).
2. If candidate `state` = 12:
   - In parallel:
     - Branch A: call User approval subflow. If its status = APPROVED, call Group approval subflow.
     - Branch B: call User group approval wait timer subflow.
3. Look up the candidate again.
4. If state is 12 or 13 (still waiting): add work note "User group approval no longer required"; update all `sysapproval_approver` rows for the candidate in state `not requested` or `requested` to `not_required`; run "Set state awaiting revocation".
5. Look up the candidate again.
6. If state = 14: call Reclaim install subscription subflow.
7. Add work note "Complete". The flow ends. It does not set a final state itself; the reclaim subflow does.

Notes: there is no Send Email or notification action in this flow or its subflows. When a candidate arrives in state 14 (no `notify_user`), step 2 is skipped and the flow goes straight to revocation.

### User approval subflow

1. Work note. Custom action "Create user approval": inserts one `sysapproval_approver` row with `approver` = candidate `user`, `source_table` = `samp_sw_reclamation_candidate`, `sysapproval` and `document_id` = the candidate. State is `requested`; it is `approved` immediately when `notify_user` is false and `justification` = `user_surrendered`.
2. Look up the approval, then Wait For Condition on that approval: state approved, rejected, cancelled or not_required. No timeout on this wait (`timeout_flag=0`).
3. Approved: work note, set state Awaiting Approval, output APPROVED. Rejected: work note, set state Awaiting Revocation, output REJECTED. Anything else: work note, output NOTREQUIRED.
4. Error path (catch): work notes for add-approval error, record-not-found, or wait error; output ERROR.

Who is asked: the candidate's `user` (a person, not a group).

### Group approval subflow

1. Work note. Custom action "Create group approvals": for each `sys_user_grmember` of the candidate's `assignment_group` inserts a `sysapproval_approver` row in `requested`.
2. Loop until at least one other approval is answered (approved, rejected, cancelled or not_required): look up answered approvals, otherwise wait 1 minute.
3. Look up all approvals and iterate: any rejected sets status REJECTED; cancelled or not_required and requested/not requested rows are handled by nested branches (their effect on status was not fully decoded; `UNVERIFIED`). Default status APPROVED.
4. Status APPROVED: work note "All group approvals approved", look up the candidate, Update Record with `state=17` (Closed Canceled) as read from the definition. This looks inconsistent with the parent flow, which only reclaims in state 14. Not run-verified; flag for review.
5. Status REJECTED: work note, set state Awaiting Revocation.
6. Output `status`. Catch: work note and output ERROR.

Who is asked: every member of the candidate's `assignment_group`; one answer ends the wait.

### User group approval wait timer subflow

1. Work note, look up the candidate, custom action "Convert days to duration": duration = `days_before_reclamation` days (throws "Days before reclamation not populated" if empty). A system property `software_reclamation_flow_test_wait_time` (seconds) would override it; that property does not exist on rlwap2.
2. Wait For Condition: candidate state = 14, 15, 16 or 17, with timeout = the duration (calendar schedule `38fa64ed...` applied).
3. If the wait timed out: look up the candidate; if state is 12 or 13, add work note, set open approvals to `not_required`, run "Set state awaiting revocation"; add a timeout work note. Else (condition met first): work note "timer cancelled". Output COMPLETE. Catch: work note, output ERROR.

Timeout behaviour: on timeout with no response, the candidate is moved to Awaiting Revocation, so the install/subscription is reclaimed without approval.

### Reclaim install subscription subflow

1. Work note. Custom action "Run orchestration" (script): for `applies_to` = subscription_software: needs plugin sn_sam_saas_int; bulk candidates revoke installs through CSD and are treated as hybrid; M365 candidates call `SampO365ReclamationUtil.reclaimSubscription` (may be async); other subscriptions call `SAMSaasIntegrationUtils.reclaimSubscription`. For installed software: for each `samp_m2m_candidate_install` with an install, `revokeInstallsUsingCSD` (needs sn_csd or the older client software distribution plugin and a provider for the install's discovery source; otherwise logs an error and writes `reclamation_error` on the candidate, and the script throws). SAP named user, DB options and Oracle CI branches are empty.
2. If sync subscription software: work note and Set state Closed Complete.
3. Else if async subscription: poll every 10 seconds up to 3600 seconds via "Check async reclamation status"; when complete set Closed Complete; if the check errors, set Closed Complete anyway; on 1 hour timeout note and set Closed Complete.
4. Otherwise (installed software path) note "Reclamation completed". Note: no explicit state write in this branch as read (the final work note only); closure for installs relies on branch 2 conditions. Verified 2026-10-27 (open item 5 under "Run results on rlwap4"): the subflow leaves the candidate in 14, and the weekly job "SAM - Updating Existing Reclamation Candidates" sets 15 once the install is gone.
5. Catch on orchestration error: work note, "Set error state" (state Error plus `reclamation_error`), call Error time out flow.

After Closed Complete, BR `Updates on state change to complete` clears the link field (install, subscription, etc.) on the candidate. The flow does not delete install or subscription records; it asks CSD or the SaaS integration to revoke, and discovery/integration data later removes them. `UNVERIFIED` end state of install records.

### Error time out flow

1. Work note "Waiting in error state". Duration from `sn_samp.sam_reclamation_flow_error_timeout` days (instance value 30; script reads the property without the `sn_samp.` prefix so default 30 applies; same result).
2. Wait For Condition: candidate state 14, 17 or 16, with that timeout.
3. On timeout: work note, set Closed Skipped, end.
4. Otherwise if state is 14: work note "Restarting", call Reclaim install subscription subflow again.

### Notifications and approvals summary

- Approval records are `sysapproval_approver`, created by custom actions. Whether approvers get an email is `UNVERIFIED`: no reclamation-specific approval notification was found among `sysevent_email_action` rows on `sysapproval_approver` (listing capped at 25 rows).
- The only reclamation email read: notification `Notify user auto reclamation` (event `sn_samp.software.auto.reclaim.notify`, table `samp_sw_reclamation_candidate`, active). BR `Email user auto reclamation` queues the event after insert when `justification` is `unlicensed` or `blacklisted` and `user` is set. It is not part of the flow. Recipients not read.
- BR `Email to reclaim adobe subscription` (state 14, Creative Cloud rule, justification dual_license or consolidate_subscription) exists; not read further.

### Diagram

```mermaid
flowchart TD
  A["UI reclaim action / API sets candidate state 12 or 14"] --> B["Trigger: samp_sw_reclamation_candidate state 12 or 14 (always)"]
  B --> C["Software Reclamation Flow"]
  C -->|state 12| D["User approval subflow: sysapproval_approver for candidate user"]
  C -->|state 12, parallel| E["Wait timer subflow: days_before_reclamation"]
  D -->|APPROVED| F["Group approval subflow: approvals for assignment group members"]
  D -->|REJECTED| G["state 14 Awaiting Revocation"]
  E -->|timeout| G
  F -->|rejected| G
  C -->|state 14| H["Reclaim install subscription subflow"]
  G --> H
  H -->|ok| I["state 15 Closed Complete"]
  H -->|error| J["state 18 Error, Error time out flow"]
  J -->|30 days| K["state 16 Closed Skipped"]
  J -->|state back to 14| H
```

### The two "Software asset reclamation" flows

Both sit in the same family but no definition rows were found (design tables empty under the flow id, master snapshot and latest snapshot). Starter business rules are known (see Trigger model). The line-flow contexts that exist are WAITING, 2026-03-10 and 2026-03-12, `calling_source` SCRIPT, `source_table` sys_script, `attributes.stack` listing both flow ids, so the run at least exists and is waiting on something. What it does is `UNVERIFIED`. Possible reason: content stored in a form the queried tables do not expose. Not guessed.

**Correction 2026-11-05 (REST read, rlwap4):** the statement above that no definition rows exist is wrong. The two flows are OLD-generation: their steps are in the v1 tables `sys_hub_action_instance` and `sys_hub_flow_logic` (the v2 tables, which were the only ones queried before, are empty for them; the same split is documented for the contract renewal flows in `ITAM_Common_flows.md`). Rows are keyed by the flow id and, as copies, by the snapshot id. The v1 rows give step order, step type and nesting, but not the inputs or the logic type (`type`, `label` and input fields were not returned or not decoded). Read from the rows:

- **Software asset reclamation flow** (`8603cbd5...`): 3 actions and 2 logic nodes: step 2 Device hierarchy, steps 4 and 6 Create Record. By name it expands an asset reclamation request over a device hierarchy and creates records; the target table of the Create Record steps was not read (the label cache points to Software Asset Reclamation Line records). `UNVERIFIED`.
- **Software asset reclamation line flow** (`129d160d...`; the v1 rows are duplicated under the snapshot id; 39 logic nodes): action types used are Create Task, Update Record, Look Up Records, Wait For Condition, Remove SAM records, Log SAM records and Plugin state (by name a plugin-active check; which plugin is `UNVERIFIED`); steps shown as "9➛10", "16➛17", "27➛28", "34➛35", "42➛43" to "50➛51" are paired entries whose meaning was not decoded. Create Task (steps 5, 12, 19, 30, 37, 56, 61, 68, 71, 76) creates the Software Asset Reclamation Task records. "Remove SAM records" (14, 21, 32, 39) and "Log SAM records" (13, 20, 31, 38) are custom SAM actions at steps that sit next to the task steps; their inputs and what they remove or log are `UNVERIFIED` (inferred from names only). Wait For Condition (6) holds the flow until a condition holds; the label cache shows a wait with Total Duration and Scheduled End (72) before a final Remove/Delete count step (73).

The label cache (`label_cache` on the flow row) is consistent with that and names the data each step touches:

- **Software asset reclamation line flow** (`label_cache` 284 labels): trigger record is the Software Asset Reclamation Line, with pills for its asset reclamation request number, device (and its asset) and type. Steps 1, 31, 32, 33 are "Is active" checks; 17, 20, 21, 34, 37, 41, 68 handle a record and table; 35 handles a Software Asset Reclamation Task; 40 iterates items; 42 counts records; 66 and 74 look up Removal Candidate records and a count of them; 72 has State, Total Duration and Scheduled End date/time (a wait); 73 reports Status, Error message and Delete count (a delete step with a wait before it).
- **Software asset reclamation flow** (`label_cache` 162 labels): trigger is an Asset Reclamation Request record. Steps cover the Software Asset Reclamation Line (steps 5, 6, 7, 14, 19) and Task (steps 7, 11, 12, 14, 15) tables, an "Is computer" check (2), an Is active check (1, 5), an Asset record pill (1, 3), a State pill (5, 6), an Answer (9), a wait with Total Duration and Scheduled End date/time (9), and a delete step with Status, Error message and Delete count (10, 14).
- Reading: the request flow creates reclamation lines per device, the line flow creates tasks and removes or logs SAM records, and both flows wait on a duration and can delete lines or tasks. This agrees with the observed WAITING line-flow contexts. Which lines get tasks, who is assigned and what the wait is for remain `UNVERIFIED`. Inputs and branch conditions need the Flow Designer UI (open the flow) or a `processflow` API read; the v1 rows do not expose them.
- Quirk: the master snapshot of "Software asset reclamation flow" (`54cf208e...`) is named "Software asset reclamation line", not the flow name.

## Family: Software End of Life

User steps to reach each EOL stage: `SAM_stage_ladders.md` section 3. This section is the flow definition as read.

### Start

1. Request row `samp_sw_eol_request` is created (draft) by `SampEOLUtil.createRequest` (needs a lifecycle report row; blocked while job "SAM - Generate Software Lifecycle Report" is in progress in `samp_job_log`).
2. User moves it forward: `SampEOLUtil.startWorkflow` sets `stage` to `open`. This fires async BR `Trigger Workflow` which runs `triggerEOLFlow`. If the lifecycle job is running at that point the request is set to `cancelled` and no flow starts.
3. `createInstallsSnapshot` writes `samp_m2m_sw_eol_req_install` rows (installs of the same product/edition/version from view `samp_seol_request_install_view`).
4. The flow starts as an async SCRIPT context and writes the context id to the request's `flow_context`.

### Software End of Life Flow, ordered steps

1. Create task `assess_architecture_impact` (parent task, not waited on).
2. Create five child tasks under it: `determine_business_applications`, `determine_os`, `assess_usage`, `assess_upgrade`, and (only if `product.publisher` matches the Microsoft publisher id `28dcccc2...`, as read from the condition) `assess_azure_migration`; then `assess_purchase`.
3. Wait for the architecture parent task to reach state 3 or 4. If 4 (Closed Incomplete), the flow ends.
4. Create task `assess_security_impact` with children `security_vulnerabilities`, `security_measures`, `security_issues`, `security_recommendations`.
5. Wait for the security parent task to reach 3 or 4. If 4, end.
6. If the security parent task's assignment group has an email: call SAM Send Email (template `after_assess_security_impact` in `SampEOLUtil.getEmailDetails`; the flow's field mapping to the template was not read).
7. Create task `decide_strategy` and wait (task action `wait=1`). If state 4, end.
8. Update the request: `seol_action_initiated` from the chosen action. If the decide task's group has an email: call SAM Send Email (template `after_decide_strategy`, names the action and device count).
9. If task `seol_action` is 1, 2 or 4: call the Assess/Backup/Implement/Change subflow; then end if its state is 3. Labels for the action values were not found in `sys_choice`; from `getChangeDetails`: 1 removal, 2 upgrade, 4 migrate to Azure. 3 and 5 are inferred from the branches below as buy additional support and accept risk (`UNVERIFIED`).
10. If action = 3: create task `assess_purchase_details` and wait; if state 4, end. If plugin `com.snc.procurement` is active and the task has `create_po` true: create a `proc_po` record (vendor = request company, `source_table`/`source_id` = the request) and wait for it to be canceled or received; canceled ends the flow. Then create task `implement_adtnl_security_measures`, wait, and if state 3 email the group via SAM Send Email.
11. If action = 5: create task `document_reasons`, wait; if state 3 email via SAM Send Email.

Sequencing/completion of the request `stage` after the last step is not set by the flow as read. Cancel/close of tasks is handled by BRs: `Close sub tasks`, `Update parent task`, `Update current task in request`. `SampEOLUtil.cancelWorkflow` sets stage `cancelled` (needs role `sam_admin` and no active change or PO).

### Assess, Backup, Implement, Change subflow

1. Create task `assess_licensing_impact` and wait. If state 3:
2. Create `secure_backup` and wait. If state 3:
3. Create `create_change_plans` and wait. If state 3:
4. Custom action "Create Software EOL Change Request": inserts a `change_request` (normal, parent = EOL request, category from `getChangeDetails`: Software for remove/upgrade, Cloud Migration for Azure), then adds the request's installed-on CIs as affected CIs.
5. Wait for the change request to reach state 3 or 4. If state 3 and close code is `successful` or `successful_issues`:
   - If action = 2 (upgrade): create task `manage_new_package` and wait; if it ends in state 4 email its group, output state 4 and end.
   - If the change group has an email: call SAM Send Email.
   - Output `change_request` and state 3, end.
6. Otherwise output state 4.

### SAM Send Email subflow

If `target_record` is given: Send Email action with record watermark; else Send Email without record. Inputs: to, cc, bcc, subject, body. It is a normal Send Email action, so delivery depends on the instance email configuration (`UNVERIFIED` on the reference instance).

### Diagram

```mermaid
flowchart TD
  A["samp_sw_eol_request created (draft)"] --> B["stage changed to open"]
  B --> C["BR Trigger Workflow (async) -> SampEOLUtil.triggerEOLFlow"]
  C --> D["installs snapshot: samp_m2m_sw_eol_req_install"]
  C --> E["Software End of Life Flow"]
  E --> F["samp_sw_eol_task: architecture tree, wait"]
  F --> G["samp_sw_eol_task: security tree, wait, email group"]
  G --> H["task decide_strategy, wait, email group"]
  H -->|action 1, 2, 4| I["Assess, Backup, Implement, Change subflow: tasks + change_request"]
  H -->|action 3| J["task + optional proc_po + security task"]
  H -->|action 5| K["task document_reasons"]
  I --> L["change_request, SAM Send Email"]
```

## Family: Guided experiences (sn_sam_playbook)

Three subflows, none with a trigger. No flow, business rule or script include in sn_sam_playbook or sn_sam_workspace calling them was found. The scope holds seven playbook process definitions (`sys_pd_process_definition`): `lifecycle_management_playbook`, `microsoft_sql_server_license_management_guided_setup_1`, `microsoft_m365`, `sam_guided_setup`, `adobe_cloud_saas`, `entitlement_playbook`, `microsoft_windows_server_license_management_guided_setup_1`. Activity labels in `sam_guided_setup` (for example "Verify software usage", "Create Value builder task") match the subflow purposes, but the link from a playbook activity to a subflow was not read. Copies of the subflows exist as snapshots in scope `sn_sam_workspace` (`create_sam_success_activity` `634636aa`, `get_sam_success_activity_inputs` `9005fee6`) and `sn_sam_playbook` (`parse_user_input` `56da9512`), which suggests the workspace/playbook layer invokes them. Caller is `UNVERIFIED`.

| Subflow | Steps |
|---|---|
| Create SAM Success Activity | 1) Create Record in `samp_success_activity`: `success_goal`, `assignment_group`, `assigned_to`, `state`, `short_description`, `description` from inputs. 2) Output `success_activity` = new record. |
| Get SAM Success Activity Inputs | 1) Create Flow Data (flow-data definition `c4cf5430...`) with `assigned_to`, `assignment_group`, state PENDING, `wait=yes`. The flow waits for the user to submit the form. 2) Assign subflow outputs (empty mapping read). |
| Parse User Input | 1) Action ParseUserInputAction on `user_input` returns `product`, `selection`, `publisher`. 2) Action "Generate Dynamic Variables" for the product. 3) If selection = saas: output `dilink` and `reclamationfiltersaas`. 4) If selection = onprem: output `verifydiscoverymodellink`, `getverifysoftwareinstallation`, `getverifysoftwareusage`. |

```mermaid
flowchart LR
  A["Playbook activity (sn_sam_playbook), caller UNVERIFIED"] --> B["Parse User Input"]
  A --> C["Get SAM Success Activity Inputs: Flow Data, wait for user"]
  A --> D["Create SAM Success Activity: insert samp_success_activity"]
```

## Completeness check

Query of `sys_hub_flow` (active and inactive):

| Scope | Flows | Subflows | Inactive |
|---|---|---|---|
| sn_samp | 3 | 5 | 0 |
| sn_itam_samp | 1 | 2 | 0 |
| sn_sam_playbook | 0 | 3 | 0 |
| sn_sam_saas_int | 0 | 13 | 0 |
| sn_now_assist_sam | 2 | 1 | 0 |
| sn_samp_change, sn_sam_spend, sn_sam_ml_norm, sn_sam_saas, sn_sam_workspace, sn_samp_workbench, sn_samp_master, sn_samp_master_ws, sn_samp_eng_app, sn_samp_ibm, sn_samp_ibm_lic, sn_samp_sap, sn_samp_vmware, sn_samp_adobe, sn_samp_citrix, sn_ai_sam_advanced, sn_ai_sam_prime, sn_pa_samp | 0 | 0 | 0 |

- 27 flows/subflows in the `sn_sam*`/`sn_samp*`/`sn_itam_samp` scope-prefix query, all published and active; none inactive. No row with `status` other than `published` in those scopes.
- sn_sam_saas_int (out of scope, 13 subflows, not analysed): Workplace from Facebook x5 (Update Feed Activity, Reclaim User Subscription, Update User Activity, Update Conversation Activity, Download Subscriptions), Jira x4 (Download Subscriptions, Update User Activity, Look up Group Members, Reclaim Subscription), Microsoft 365 x2 (Remove User License, Reclaim Subscriptions), SaaS Checklist Task Activity with Multiple Description, SAP Ariba Download Subscription. The count of 13 matches the brief, but only 5 are "Workplace from Facebook"; the rest are other integration subflows. Three of them are reclaim-related (Workplace Reclaim User Subscription, Jira Reclaim Subscription, Microsoft 365 Reclaim Subscriptions) and are probably what `SAMSaasIntegrationUtils.reclaimSubscription` and `SampO365ReclamationUtil` call for SaaS candidates; not read (open item).
- sn_now_assist_sam (not requested): 2 flows ("Requested Item - Use case: Manage Software Requests - ...", "Requested Item - Use case: Help manage software requests - ...") and subflow "Allocate License". Not analysed.
- Name search across all scopes (software, license, subscription, SaaS, reclamation, EOL, end of life, publisher, "sam "): the combined query hit the 50-row cap, so the list below is not guaranteed complete. SAM-related items seen outside the scopes above, all scope `global` and active: SAM AI Agents Loader, SAM AI Agents Unloader, SAM AI Agents Scheduled Jobs, SAM Zurich Loader/UnLoader, SAM Yokohama Unloader, SAM Washington Unloader, SAM E2E V Loader/Unloader, SAM E2E Features Loader/Unloader, Unload SAM V data, Recon Empty Publishers Fix, UpdateCloseDateOnReclamations, Update Saas Data, SaaS User resolution with Now Assist Loader, SecOps SAM+VR: Process Change Request, Update License Count, Delete License and Metrics, Software Procurement Flow, Software Procurement Workflow - Auto Allocation, Automated Software Request, "Copy of Software Procurement Flow" (inactive), monthly "<MON> Update M365 Subscriptions Assigned" flows (APR, JAN, MAR, FEB, OCT, NOV, DEC seen). Not analysed, outside the requested scopes. "UpdateCloseDateOnReclamations" and the "Update M365 Subscriptions Assigned" flows may touch reclamation or subscription data and are worth a follow-up read.
- Excluded as non-SAM name matches: Client Software Distribution (`sn_csd`: Order/Deploy/Revoke Client Software, Assign/Revoke License, Configure SAM Software Model, Look up SAM Software Models), Microsoft Exchange/Teams/SharePoint/HR/Azure "Subscription" flows, Sample-named spoke flows, HAM/EAM reclamation line flows (`sn_hamp`, `sn_eam`; covered by sibling docs), ITAM Common `Asset Reclamation Flow` (`sn_itam_common`; sibling doc).
- Inactive flows with SAM-like names: only "Copy of Software Procurement Flow" (global). The scope-prefix query found no inactive flow.

## What this means for demo data

Only conclusions supported by the reads above; runtime results were not executed.

- Inserting or updating `samp_sw_reclamation_candidate` rows in state 12 or 14 starts Software Reclamation Flow (async, background). Rows in states 10, 11, 13, 15, 16, 17, 18 do not start it. Inserting in states 10 or 11 is the safe way to seed candidates without starting any flow. Flipping an existing candidate to 12 or 14 starts it; so does any later save while the state stays 12 or 14 (`always`).
- Validation BRs: a candidate in 12 or 14 with failed validation either gets state 10 on insert or the save is aborted on update. For `notify_user=true` a demo row needs: `user`, `days_before_reclamation` > 0, an `assignment_group` with at least one member; plus the applies-to field (`software_install` / `user_subscription` etc.). For state 14 (`notify_user=false`) the same applies-to field is needed.
- State 12 path needs: a user (approver) who can act on `sysapproval_approver` (approval is by the candidate user, then any group member), a group with members, and an approver to approve or reject or the timer to expire (`days_before_reclamation` days; no test override property exists). Approval email delivery is `UNVERIFIED`; the instance email configuration was not read.
- State 14 path calls the revocation script. For installed software it relies on plugin sn_csd (or the older client software distribution plugin) and a CSD provider for the install's discovery source. Without a provider the script writes `reclamation_error` and throws, which per the definition leads to state Error and a 30-day Error time out wait, then Closed Skipped. Whether sn_csd is active on the reference instance was not checked here (see `reference/instance-notes/rlwap2_plugin_inventory.md`). SaaS candidates need plugin sn_sam_saas_int and, for non-M365, `SAMSaasIntegrationUtils` integrations; completion for demo subscriptions is `UNVERIFIED`.
- The Group approval subflow, as read, writes state 17 when all group approvals are approved; the demo should not rely on a group-approved candidate reaching state 14 and Closed Complete without a test run.
- Updates made with workflow disabled (as the SAM jobs do, `setWorkflow(false)`) are expected not to start record-trigger flows; that is standard platform behaviour, `UNVERIFIED` on this instance.
- Existing runs: Software Reclamation Flow has no retained contexts. The two retained subflow contexts were cancelled by `cancelExistingWorkflow` (FlowAPI.cancel, "Script : Flow cancelled."), which candidates also trigger when `Handle non-stale reclamations` closes them.
- EOL: inserting `samp_sw_eol_request` rows does not start the flow. Setting `stage` to `open` through the API (update) starts it via the async BR, unless job "SAM - Generate Software Lifecycle Report" has an in-progress `samp_job_log` row, in which case the request is cancelled. It then creates tasks and waits on them: the demo needs users with role `sam_user` to close tasks (`canCloseTask` checks it), assignment groups with email addresses for the notification steps, a lifecycle report row (`sam_sw_product_lifecycle_report`) for justification, and matching installs for the snapshot. Task assignment groups are not set in the flow's field values read, so who gets each task is `UNVERIFIED` (probably assignment rules). If procurement is active and `create_po` is chosen it creates a `proc_po`. The one existing context is WAITING since 2026-07-27, so a seeded request is already mid-flow.
- Inserting `asset_reclamation_request` or `samp_asset_reclaim_line` rows fires the sn_samp BRs that start the two "Software asset reclamation" flows. What those flows do is `UNVERIFIED`. Two line-flow contexts are WAITING. The ITAM Common BR `Trigger asset reclamation flow` also exists on `asset_reclamation_request`; whether both fire for software lines was not read.
- Guided experience subflows fire only when a playbook or workspace action calls them; no build script input starts them as far as read.
- Any build script that touches these tables should run under DRY_RUN and name the state it writes; state 12 and 14 rows are the only reclamation writes that cause flow side effects.

## Open items

1. Content of Software asset reclamation flow and line flow: no steps read. Find where the definition lives (possibly in a table not queried) or run with the flow's execution details. Check what the WAITING line-flow contexts are waiting on.
2. Decision table rules (`Software asset reclamation flow`, `... line flow`, `Software End of Life Flow`): cases not read; confirm no alternate flow is returned.
3. `global.SAMPremiumUtils` body not readable (empty script); confirm `triggerFlowAsyncronously` and `getFlowFromDecisionTable`.
4. **Answered 2026-10-27** (see "Run results on rlwap4"). Group approval subflow: confirm the `state=17` write in the "Group approved" branch and the logic of the For Each branches (conditions read, effects not fully decoded).
5. **Answered 2026-10-27.** Installed-software completion path in Reclaim install subscription: confirm what moves such candidates to state 15.
6. Approval notifications for reclamation: query `sysevent_email_action` beyond the 25-row cap, including notifications on `sysapproval_approver` generated from approvals with `source_table=samp_sw_reclamation_candidate`; check outbound email configuration.
7. Callers of the three sn_sam_playbook subflows (inspect `sys_pd_activity` inputs / activity definitions in the 7 playbooks and `sn_sam_workspace` UI).
8. sn_sam_saas_int reclaim subflows (Microsoft 365 Reclaim Subscriptions, Jira Reclaim Subscription, Workplace Reclaim User Subscription): not analysed; they are SAM-specific and invoked from the reclaim script.
9. Global SAM flows (UpdateCloseDateOnReclamations, Update M365 Subscriptions Assigned monthly flows, Recon Empty Publishers Fix, loader/unloader flows): outside the requested scopes; the name search was capped at 50 rows.
10. **Answered 2026-10-28.** Assignment of EOL tasks (who gets each `samp_sw_eol_task`) and what sets the request `stage` after the last step.
11. **Partly answered:** `sn_csd` is active on the target instance; the CSD provider question is still open. Whether sn_csd is active on the reference instance and whether discovery sources of demo installs have a CSD provider (affects the 14 path).
12. **Answered 2026-10-27: none.** Which jobs, if any, write candidates directly in state 12 or 14 (only the UI Ajax path `ReclamationCandidateAPI.startWorkflowHelper` was read).

## Oracle option usage job, and what it does to positions (verified 2026-11-12)

Job "SAM - Evaluate database option usage from Oracle GLAS data" (Execute Now). Reads GLAS option CIs (legacy path), maps each feature through `samp_feature_option_mapping`, and updates `samp_oracle_options` (`currently_used`, `detected_usage_type`, `first_usage`, `last_usage`), inserting missing rows as licensable.

Ordered effect (read from the instance, build `sam-oracle-probe-2026.11.12.5`):

1. A feature with a mapping row sets its option row `currently_used` Yes (Diagnostics Pack, Tuning Pack, Partitioning on the target instance).
2. An option with no `currently_used` input from the job is set **No**. On 2026-11-12 at 20:18 UTC this hit both Multitenant rows (ORCLPRB4 and ORCLPRB5).
3. The next "SAM - Software License Reconciliation" unlinks a row that is not in use: its `software_model` clears and the model's metric result loses it. The Multitenant position went from consumed 4 to consumed 0 (owned 10). The row's `sys_updated_on` stays at the job time; check the **position**, not the row timestamp.
4. A GLAS feature with no mapping row (`multitenant`, script 115) writes nothing: no option row changes, no consumption. `samp_feature_option_mapping` (60 rows) has no Multitenant feature, so the Multitenant option cannot be turned on by GLAS input on this instance.

Traps: the job touches every licensable option, so run it only with the stand-in set you mean to keep. Reconciliation needs two passes before a position is read (interim rows show consumed 0 or blanks).

## Oracle on a cloud host: what the platform does with it (verified 2026-11-12)

Build `sam-oracle-probe-2026.11.12.6`. Oracle instance `ORCLAZ1` `Runs on` cloud host `ITD-AZ-ORA01` (`cmdb_ci_cloud_host`), the host `Hosted on` the Azure datacenter, the datacenter `Hosted on` the Azure subscription.

1. The IRE would not take this hierarchy on the target instance (the datacenter's `cmdb_ci_logical_datacenter >> Hosted on >> cmdb_ci_cloud_service_account` rule). The parent CIs were written by GlideRecord (stand-in). Real cloud parents come from the cloud integration.
2. Connections creates the install on the cloud host (inactive), the same as on a physical host. Deduplicate activates it and reuses the existing Enterprise discovery model.
3. Reconciliation links the install to the Enterprise software model, sets it `is_reconciled` true, and gives it **no metric result**. It is counted in neither the Per Processor nor the BYOL position.
4. `cloud_license_type`, `cloud_license_type_source`, `cloud_provider`, `cloud_service_type` and `cloud_host_type` stayed empty. Their sources are cloud discovery (`sn_discovery`), Cloud Insights, a third-party integration, manual tags, or defaulting in reconciliation. None ran on this instance.

Trap: a cloud host with a valid Oracle install did not change the Enterprise position on its own. Reconciliation did not count it. Whether it needs the cloud fields set from cloud data, or infers them from the host, is `UNVERIFIED`; the test here only shows that the empty fields did not count.

## Run results on rlwap4 (2026-10-27)

Instance release: Australia patch 5a | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7 | Verified: 2026-10-27 (rlwap4)

Walked for real through the UI and platform jobs (ladders: `SAM_stage_ladders.md`; data: `../../manifests/software-asset-management.md`). These settle the open items below; each is marked here and left in the list above as history.

- **Open item 4 (Group approval writes state 17): CONFIRMED, and it is the intended "keep" path.** `RCC0000001`: Reclaim (state 12), the candidate user approved (state 13, group approvals created for every member of the assignment group including two entries with no real user), one group member approved, the remaining approvals went to `not_required`, the flow completed, the candidate ended in state 17 Closed Canceled and inactive. The install was untouched. So user approve + group approve = software is kept. Reclaiming needs the **user to reject** or the timer to expire.
- **Open item 5 (how installed-software candidates reach 15): ANSWERED.** `RCC0000002`: Reclaim (12), user rejected, state 14 Awaiting Revocation, flow COMPLETE, no `reclamation_error`, install still present and active. The flow's last step is only a work note ("Reclamation completed"); the candidate stays in 14 until the weekly job "SAM - Updating Existing Reclamation Candidates" finds the install gone and sets 15. Whether `sn_csd` (active on the target instance) actually revoked anything for this install is UNVERIFIED: the install did not disappear.
- **Open item 11 (is sn_csd active): yes** on the target instance (`sn_csd` and `com.snc.client_software_distribution` active). CSD provider for discovery source `ServiceNow`: UNVERIFIED.
- **Open item 12 (jobs that write candidates directly in 12 or 14): ANSWERED, they do not.** "SAM - Identifying New Reclamation Candidates" creates candidates in state 11 (Ready), never 12 or 14. Its first run (2026-10-27) created none because it reads `samp_sw_usage`, which was empty. `samp_sw_usage` is fed by the platform class `SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI({items})` (payload: configuration_item, norm_product, norm_publisher (a `samp_sw_publisher`), reclamation_type `last_used_date` or `total_usage`, last_used_time, user, discovery_source; primary key = md5 of host@user@product). After script 38 pushed 86 items, the job created 13 candidates (2026-10-28) for the stale installs (last used over the rule's 90 days) that did not already have one, justification Low Usage. `SAMPUdateUsageUtils` (job "SAM - Update Software Usage") is the VMware license-key usage util and does nothing for this; the table `cmdb_sam_sw_usage` is a different feed that reclamation does not read.
- **Candidate creation by users works** (form route): the platform set state 11 on all 8 inserts (state is never written) and created the `samp_m2m_candidate_install` rows.
- **Approvals** are `sysapproval_approver` rows created by the flow: first one for the candidate user, then one per group member. Reject comments are accepted by the form.
- **Open item 10 (assignment of EOL tasks): ANSWERED.** Tasks are created with no assignment group and no assignee; nothing assigns them (no assignment rule fired on the target instance). The request `stage` goes `draft` -> `open` -> `analysis` (flow context set); the request's `current_task` follows the open top-level task (`assess_architecture_impact`, then `assess_security_impact`). Later stages not yet walked.
- **EOL:** walked 2026-10-28 (a hung lifecycle-report job had blocked it the day before); request `SEOLREQ00001001` for Office 2021 walked to the security tree (`SAM_stage_ladders.md` section 3). The flow followed its definition: six architecture children including `assess_azure_migration` (publisher is Microsoft), parent closed by rule when all children were complete, security tree created, flow WAITING.
- **Open items 1, 2, 3, 6, 7, 8, 9: still open.** The Software Reclamation Flow approval notifications and the two "Software asset reclamation" flows were not exercised (no `asset_reclamation_request` for software seeded).
