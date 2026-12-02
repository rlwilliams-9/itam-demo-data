# HAM Flows (sn_hamp)

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_hamp 15.0.0 | Verified: 2026-11-19 (flow inventory, flow statuses, starter business rules and the lease UI action re-read on patch 5b; the rest read on 2026-10-22 on patch 5, see "Patch 5b status")

> **Patch 5b status (2026-11-19).** Re-read on patch 5b (read-only): the 23 active `sn_hamp` records (17 flows, 6 subflows; Zero Touch Asset Refresh Flow still a draft), their published status, the starter business rules named in the master table (active, same tables and timing), and the Begin lease expiration process condition. The flows' behaviour was exercised on patch 5b by end-to-end runs of RMA, disposal, loaner, reclamation, lease, the stock order and Standard Hardware Asset Request (2026-11-17 to 19). **Not re-verified on patch 5b:** the trigger conditions and step contents, the decision tables, and the "Runs on instance" counts (still the 2026-10-22 counts; they have grown since). The section "Verified by walking the flows" is from patch 5a; its RMA, disposal, loaner, lease and catalog-flow results were seen again on patch 5b, its reclamation three-flow result was not re-checked. Evidence: `reference/instance-notes/rlwap2_patch5b_reverification.md`.

## How to read this

- Everything here was read from rlwap2 (read-only queries) on 2026-10-22. Anything inferred, or not read, is marked `UNVERIFIED`.
- Scope: the 23 active records in scope `sn_hamp` (17 flows, 6 subflows). One flow, Zero Touch Asset Refresh Flow, is a draft. Other scopes (sn_eam, sn_itam_common, SAM) are covered in other docs.
- Flow structure lives in two table families on this instance. Newer flows use `sys_hub_*_instance_v2` tables (trigger, action, logic, subflow). Older flows (Reclamation, Reclamation Line, Loaner, Standard Hardware Asset Request, Refresh Flow, Zero touch request, ZT Refresh draft) use the legacy tables `sys_hub_action_instance`, `sys_hub_flow_logic`, `sys_hub_sub_flow_instance`, `sys_hub_trigger_instance`, listed together in `sys_hub_flow_component`. For the legacy group I read step order, step comments and some input values, but not every condition. Those gaps are flagged.
- Each flow has a master record (`sys_hub_flow`) and a published snapshot (`sys_hub_flow_snapshot`) with a different sys_id. Trigger rows that appear under another id in earlier extracts are those snapshots (same table, same condition). They are duplicates, not extra flows. Run history (`sys_flow_context.flow`) is keyed by the master id.
- "Real trigger" below means a trigger whose condition can match record data. "Script-started" means the condition contains `sys_idISEMPTY` (never true) and the flow is started by `sn_fd.FlowAPI.startFlow` from a business rule, UI action or script include.

## Trigger model

All script-started flows below use one shared helper. `HAMUtils.triggerFlowAsyncronously(flowName, inputs)` calls `sn_fd.FlowAPI.startFlow(flowName, inputs)` with `inputs.current` and `inputs.table_name`. The flow name comes from `HAMUtils.getFlowFromDecisionTable(decisionId, inputs, defaultFlow)`, which asks a decision table and falls back to a hard-coded default flow name if the lookup errors. If the decision table returns nothing, the caller shows "Flow is not configured in decision table" and no flow starts. Decision table contents were not read (UNVERIFIED which flow each returns on this instance).

| How the flow starts | Flows | Count |
|---|---|---|
| Catalog item (`service_catalog` trigger; item field `sc_cat_item.flow_designer_flow`) | Hardware Stock Order Flow, Standard Hardware Asset Request, Hardware Asset Refresh Flow, Zero touch request | 4 |
| Record create/update with a real condition | Hardware Asset Disposal flow (create on `sn_hamp_hardware_disposal`, no condition) | 1 |
| Script-started, trigger condition `sys_idISEMPTY` (comment: "triggered from script") | Asset RMA Flow, Asset RMA On-site Flow, Asset RMA Off-site Flow, Hardware Asset Refresh Line Flow, Hardware Asset Reclamation Flow, Hardware Asset Reclamation Line Flow, Loaner Asset Request flow | 7 |
| Script-started, trigger has real-looking lease conditions that cannot match (they also contain `sys_idISEMPTY`) | Lease Contract Expiration, Leased Asset Extension, Leased Asset Buyout, Leased Asset Return | 4 |
| Draft, never published | Zero Touch Asset Refresh Flow (legacy `record_create` trigger; table and condition not decoded, UNVERIFIED) | 1 |
| Called as a subflow | Validate and create hardware asset reclamation line record, Delete RMA, Ham Delete Disposal Records, ZTR Loader, ZTR Loader1, ZTR Unloader | 6 |
| Total | | 23 |

Counts of the legacy-format flows (Reclamation, Reclamation Line, Loaner) rely on the trigger comment ("The flow will be triggered from the script") and the starter business rule. Their trigger condition text was not decoded (UNVERIFIED).

Lease flows, which mechanism is real: the trigger on `clm_m2m_contract_asset` (`lease_action CHANGES TO extend|buyout|return` plus contract state, substate and model) and the trigger on `ast_contract` both end with `^sys_idISEMPTY`, so they never match on data. What starts them is script: business rule "LeaseContractExp - Handle lease action" (for the three lease_action flows) and the "Begin lease expiration process" UI action (for Lease Contract Expiration). A direct update that matches the trigger text would not start these flows on its own.

## Master table

Runs on instance = rows in `sys_flow_context` for the flow's master id, counted 2026-10-22. A count of 0 means no rows were found under the master id; whether older rows were purged was not checked (UNVERIFIED).

| Flow | Type (status) | Trigger (type, table, condition) | What actually starts it | Outcome | Runs on instance |
|---|---|---|---|---|---|
| Hardware Stock Order Flow | flow (published) | `service_catalog`, no table/condition | Catalog item "Hardware Inventory Stock Order" (`sc_cat_item.flow_designer_flow`) | Placeholder approval on the RITM, then waits for `sc_req_item.sourced=true` and `received=true`, then an explicit-duration wait. Creates no records itself. | 19 (all WAITING, source `sc_req_item`) |
| Standard Hardware Asset Request | flow (published, legacy format) | `service_catalog`, no table/condition | 16 catalog items of class `pc_hardware_cat_item` (examples: iPhone 12 Pro Max, Galaxy S21, ThinkPad T16, OptiPlex 7020, Apple MacBook Pro 15") | Placeholder approval, waits for item sourced and received, creates a pick task per asset that needs picking and waits for all picks, then a "Deploy item" step. Detail of some unnamed steps not read. | 0 |
| Hardware Asset Refresh Flow | flow (published, legacy format) | `service_catalog`, no table/condition | Catalog item "Hardware Asset Refresh Order" | Sets a sourcing variable, placeholder approval, waits for sourced, received, "items to be refreshed", then a wait before completion. Refresh lines come from separate business rules (see Refresh family). | 0 |
| Zero touch request | flow (published, legacy format) | `service_catalog`, no table/condition | Catalog item "11-inch iPad Pro Wi-Fi + Cellular" (only item bound to it) | Confirmation task, shipment task, receive of the RITM, with closure steps. Task table not read (UNVERIFIED). | 0 |
| Zero Touch Asset Refresh Flow | flow (draft) | legacy `record_create`; table/condition not decoded (UNVERIFIED) | None found; draft | Draft with 50+ legacy steps (order numbers reach 75): request confirmation, request shipment, ready for pickup, receive asset, receive return asset, asset evaluation. | 0 |
| Asset RMA Flow | flow (published) | `record_create`, `sn_hamp_rma_request`, `sys_idISEMPTY` | Business rule "Trigger RMA request flow" (`sn_hamp_rma_request`, after insert, `flow_contextISEMPTY`), which calls `HAMRMAUtils.triggerRMARequestFlow`; default flow `sn_hamp.asset_rma_flow` | Looks up request lines with `stage=assess`, creates one assessment task per line in `sn_hamp_asset_rma_task` (no wait), then waits until the request `state IN 3,2`. | 1 (WAITING, source `sys_script`) |
| Asset RMA On-site Flow | flow (published) | `record_update`, `sn_hamp_rma_request_line`, `sys_idISEMPTY` | Business rule "Handle RMA action change" (`sn_hamp_rma_request_line`, after update, `rma_action` changes) calls `HAMRMAUtils.triggerFlowOnRMAActionChange`; default flow for `rma_action=onsite` | Creates an `onsite_repair` task in `sn_hamp_asset_rma_task` and waits; error-stage marker if the task is not closed complete. | 1 (CANCELLED, source `sys_ui_action`) |
| Asset RMA Off-site Flow | flow (published) | `record_update`, `sn_hamp_rma_request_line`, `sys_idISEMPTY` | Same business rule; default flow for `rma_action=offsite` | Shipment task, then vendor RMA decision task, then receive task, each waited on; error-stage marker on the else branch of each check. | 1 (WAITING, source `sys_ui_action`) |
| Hardware Asset Disposal flow | flow (published) | `record_create`, `sn_hamp_hardware_disposal`, no condition (`^EQ`); comment "Trigger flow when hardware disposal record is created" | The trigger itself (real). Any insert on the table starts it. | Verify, schedule, depart, vendor-confirm and documentation tasks in `sn_hamp_hw_asset_disposal_task`; copies documentation attachments to the disposal record. | 3 (all WAITING, source `sn_hamp_hardware_disposal`) |
| Hardware Asset Reclamation Flow | flow (published, legacy format) | legacy `record_create`; comment "triggered from the script"; condition not decoded (UNVERIFIED) | Business rule "Trigger hardware asset reclamation flow" (`asset_reclamation_request`, after insert); default flow `sn_hamp.hardware_asset_reclamation_flow` | For each selected asset, calls subflow "Validate and create hardware asset reclamation line record". Ends after the loop. | 0 |
| Hardware Asset Reclamation Line Flow | flow (published, legacy format) | legacy `record_create`; comment "triggered from the script"; condition not decoded (UNVERIFIED) | Business rule "Trigger hardware asset reclaim line flow" (`sn_hamp_asset_reclaim_line`, after insert); default flow `sn_hamp.hardware_asset_reclamation_line_flow` | Creates ship, drop-off or pick-up task by reclaim method, then a receive task, then an evaluate task, all in `sn_hamp_asset_reclaim_task`. Nested conditions not read. | 0 |
| Validate and create hardware asset reclamation line record | subflow (published, legacy format) | Called as subflow | Hardware Asset Reclamation Flow (legacy sub-flow instance, order 2, inside its For Each) | Checks the asset is a HAM asset, then writes a record to `sn_hamp_asset_reclaim_line`. | n/a (see parent) |
| Hardware Asset Refresh Line Flow | flow (published) | `record_create`, `sn_hamp_hw_refresh_line`, `sys_idISEMPTY` | Business rule "Trigger Hardware Asset Refresh Line Flow" (`sn_hamp_hw_refresh_line`, after insert) calls `HAMAssetRefreshUtils.triggerRefreshLineFlow`; default flow `sn_hamp.hardware_asset_refresh_line_flow` | Optional pick, prepare, schedule, deploy and reclaim tasks; updates replacement asset and aged asset in `alm_asset`; moves device allocations. See Refresh family. | 0 |
| Lease Contract Expiration | flow (published) | `record_update`, `ast_contract`, `state=active^substate=expiring^contract_model=<lease>^sys_idISEMPTY` | UI action "Begin lease expiration process" (table `ast_contract`, client, condition `canBeginLeaseExpirationProcess`) which calls `HAMContractManagementUtils.beginLeaseExpirationProcess`; default flow `sn_hamp.lease_contract_expiration` | For each covered asset, sets `clm_m2m_contract_asset.stage=lease_planning` and creates a planning task; cancels excluded or removed assets; waits until the contract leaves substate expiring. | 0 |
| Leased Asset Extension | flow (published) | `record_update`, `clm_m2m_contract_asset`, `lease_action CHANGES TO extend^contract.state=active^contract.substate=expiring^contract.contract_model=<lease>^sys_idISEMPTY` | Business rule "LeaseContractExp - Handle lease action" (`clm_m2m_contract_asset`, after update, `lease_action` changes) calls `triggerFlowOnLeaseActionChange`; default flow `sn_hamp.leased_asset_extension` | Extension purchase-order task, then confirmation task, then an explicit-duration wait. | 0 |
| Leased Asset Buyout | flow (published) | same, `lease_action CHANGES TO buyout` | Same business rule; default flow `sn_hamp.leased_asset_buyout` | Buyout purchase-order task, then confirmation task, then an explicit-duration wait. | 0 |
| Leased Asset Return | flow (published) | same, `lease_action CHANGES TO return` | Same business rule; default flow `sn_hamp.leased_asset_return` | Collection task, then preparation, shipment and return-confirmation tasks, then a settlement task if `lease_settlement=Y`. | 0 |
| Loaner Asset Request flow | flow (published, legacy format) | legacy `record_create`; comment "triggered from the script"; condition not decoded (UNVERIFIED) | Business rule "Trigger Loaner Asset Request flow" (`sn_hamp_loaner_asset_order`, after insert) calls `HampLoanerUtils.triggerLoanerFlow`; default flow `sn_hamp.loaner_asset_request_flow` | Prepare task, deploy task, return-date reminder waits and email event, reclaim task if not returned. Tasks in `sn_hamp_loaner_asset_task`. | 1 (WAITING, source `sys_ws_operation`) |
| Delete RMA | subflow (published) | Called as subflow | "DC Unload" (global-scope subflow, order 16) | Demo clean-up: looks up `sn_hamp_rma_request` with `number=RMAO0001001`, deletes each match. | n/a |
| Ham Delete Disposal Records | subflow (published) | Called as subflow | "HAM Alectri Unloader" (global-scope subflow, order 15) | Demo clean-up: looks up one `sn_hamp_hardware_disposal` (stage documentation, fixed stockroom and assignee) and one `sn_itam_common_shipment` (tracking number 5234); deletes each if found. | n/a |
| ZTR Loader | subflow (published) | Called as subflow | No caller found (UNVERIFIED) | Demo load helper (zero touch request data). Not documented further. | n/a |
| ZTR Loader1 | subflow (published) | Called as subflow | "HAM E2E Loader W" (global-scope subflow, order 3) | Demo load helper. Not documented further. | n/a |
| ZTR Unloader | subflow (published) | Called as subflow | "HAM E2E Unloader W" (global-scope subflow, order 3) | Demo unload helper. Not documented further. | n/a |

## Requests and stock orders

User steps to reach each stage: `HAM_stage_ladders.md`, "Catalog flows", "Procurement" and "Standard Hardware Asset Request". This section is the flow definition as read.

Flows: Hardware Stock Order Flow, Standard Hardware Asset Request, Hardware Asset Refresh Flow (request side), Zero touch request. All four are catalog-triggered. The starter is the catalog engine when an item that carries the flow is checked out. Cart checkout in `sn_sc.CartJS` is the path HAM's own demo-data script uses (read in `HAMPDemoData`).

Hardware Stock Order Flow (read in full from v2 tables):
1. Ask For Approval on `sc_req_item` (field `approval`, journal `approval_history`, condition "approves or rejects any"). Comment: "Placeholder approval task for requested item".
2. Wait For Condition on the RITM: `sourced=true`.
3. Wait For Condition on the RITM: `received=true`.
4. Wait for a duration of time (explicit duration, "Wait before completion").
The flow ends after step 4. It writes no records itself. What sets `sourced` and `received` on the RITM was walked on rlwap4 on 2026-10-27 (`HAM_stage_ladders.md`, "Procurement" sections): **Source Request** on the catalog task sets `sourced` (Purchase or Transfer); `received` is set by **Receive** on the purchase order, or, for a transfer, by a business rule on the transfer order line when it reaches `delivered` or `cancelled`. All 19 runs read on rlwap2 were WAITING.

Standard Hardware Asset Request (legacy format, comments only; unnamed steps and conditions not read):
1. Placeholder approval task for requested item.
2. Wait for item to be sourced.
3. Wait for item to be received.
4. One unnamed action.
5. "Get all assets that need to be picked", then a condition; if any, a loop that creates a pick task per asset ("Creating pick task"), then "Waiting for all the asset to be picked".
6. "Deploy item", one more unnamed action, and a closing logic block.
Sixteen catalog items point at this flow (`pc_hardware_cat_item` class). Business rule "HAM - Validation over ZTR" (`sc_cat_item`, before insert/update when `flow_designer_flow` changes) validates flow assignment (script not read).

Hardware Asset Refresh Flow (legacy format): update sourcing variable, placeholder approval, wait sourced, wait received, "Wait for items to be refreshed", wait before completion, plus an unreachable block that exists "to include Request Cancelled stage". Bound to catalog item "Hardware Asset Refresh Order".

Zero touch request (legacy): creation of confirmation task, closure of confirmation task, shipment task creation, closure of shipment task, receive of RITM. Bound to one item.

```mermaid
flowchart LR
  U[User checks out catalog item] --> C[Catalog engine]
  C -->|Stock Order item| F1[Hardware Stock Order Flow]
  C -->|16 hardware items| F2[Standard Hardware Asset Request]
  C -->|Refresh Order item| F3[Hardware Asset Refresh Flow]
  C -->|iPad Pro 11-inch item| F4[Zero touch request]
  F1 --> R1[Approval on RITM, waits on sourced and received]
  F2 --> R2[Approval, pick tasks, deploy item]
  F3 --> R3[Waits on sourced, received, refreshed]
  F4 --> R4[Confirmation and shipment tasks]
```

## RMA

User steps to reach each stage: `HAM_stage_ladders.md`, "RMA". This section is the flow definition as read.

Flows: Asset RMA Flow (request level), Asset RMA On-site Flow and Asset RMA Off-site Flow (line level). Task table for all RMA tasks: `sn_hamp_asset_rma_task`.

Starters (all read):
- Business rule "Trigger RMA request flow": table `sn_hamp_rma_request`, after insert, filter `flow_contextISEMPTY`. Calls `HAMRMAUtils.triggerRMARequestFlow`, decision table `292061d5537120108125ddeeff7b122d`, default flow `sn_hamp.asset_rma_flow`. On success it writes `flow_context` back to the request.
- Business rule "Handle RMA action change": table `sn_hamp_rma_request_line`, after update, filter `rma_action VALCHANGES`. Calls `HAMRMAUtils.triggerFlowOnRMAActionChange`. Default flows: `onsite` gives `sn_hamp.asset_rma_onsite_flow` (decision table `46d3b8010f122010967863cda8767e3c`), `offsite` gives `sn_hamp.asset_rma_offsite_flow` (decision table `350538410f122010967863cda8767e9e`). It writes `flow_context` to the line.
- What changes `rma_action` on a line: the assessment task handler (`HAMRMAUtils.AssessmentTaskHandler`). It requires asset, stockroom, rma_action and vendor on the task, then sets the asset to In stock / Pending repair at that stockroom and copies vendor, vendor RMA number, stockroom and `rma_action` to the line. That update fires the line business rule. A task can also change the action later (`rma_action_change`, on-site to off-site).

Asset RMA Flow:
1. Look Up Records `sn_hamp_rma_request_line` where `rma_request` = this request and `stage=assess` (max 1000).
2. For each line: create an assessment task (`task_name=assessment`, fields asset, model, quantity, rma_request_line), no wait.
3. Wait For Condition on `sn_hamp_rma_request`: `state IN 3,2`.
4. If `state=2`, then if `state=3`, with an error-stage marker (0-duration wait "Set Open stage to error") on the else. States on this table: 1 Open, 2 Completed, 3 Cancelled, set by `HAMRMAUtils.setRMARequestState` from the line stages (walked on rlwap4 2026-10-27, see "Verified by walking the flows" below).
The flow ends when the request reaches one of those states.

Asset RMA On-site Flow:
1. Create Task `onsite_repair`, wait. Instruction text: enter vendor RMA number, choose repair confirmation; "No" plus action change to Off-site sends the line to the off-site path.
2. If the task `state=3`, finish; else error-stage marker "Set Repair stage error".

Asset RMA Off-site Flow:
1. Create Task `shipment`, wait.
2. If `state=3`: Create Task `vendor_rma_decision`, wait. Else error-stage marker "Set Ship stage error".
3. If decision task `state=3`: Create Task `receive`, wait.
4. If receive task `state=3`, finish.

Other business rules named in the scope list, read by name only: "Cancel flow on RMA request delete", "Cancel flow on RMA line delete" (cancel running contexts on delete; scripts not read, UNVERIFIED).

```mermaid
flowchart LR
  A[RMA request inserted] --> B[BR Trigger RMA request flow]
  B --> C[Asset RMA Flow]
  C --> D[Assessment task per line]
  D -->|task closed, rma_action set on line| E[BR Handle RMA action change]
  E -->|onsite| F[Asset RMA On-site Flow]
  E -->|offsite| G[Asset RMA Off-site Flow]
  F --> H[onsite_repair task]
  G --> I[shipment, vendor_rma_decision, receive tasks]
```

## Disposal

User steps to reach each stage: `HAM_stage_ladders.md`, "Disposal". This section is the flow definition as read.

Flow: Hardware Asset Disposal flow. Trigger is real: record create on `sn_hamp_hardware_disposal` with no condition. The same record exists in a snapshot id (`d2a96418...`) with identical trigger. Run as user. Task table: `sn_hamp_hw_asset_disposal_task`; each task gets `hardware_disposal`, `assigned_to` and `sys_domain` from the order.

Steps (v2 tables, read in full):
1. Create Task `verify` ("Verify the assets planned for disposal"), wait.
2. If verify `state=3`:
3. Create Task `schedule` (vendor, vendor order ID, scheduled date, pickup contact), wait.
4. If schedule `state=3`:
5. Create Task `depart` (select verified assets; departed assets cannot be removed; allocations of departing assets are retired and assets leave existing contracts, per the task text), wait.
6. If depart `state=3`:
7. Create Task `confirm` ("Confirmation from vendor"), wait.
8. Create Task `documentation` (attach disposal report and certificates of data destruction; select disposed assets), wait.
9. Get Attachments on Record from the documentation task.
10. For each attachment, Copy Attachment to the `sn_hamp_hardware_disposal` record.
11. Explicit-duration wait, then end.
Else branches at each check: "Disposal order is cancelled" with error-stage markers "Set Draft stage error", "Set Scheduling stage error", "Set Transit stage error".

Other rules read by name: "Cancel flow on disposal order delete", "Cancel planned assets" (before update on the order), "Push shipping info from task to Disposal" (task `depart` closed), "Handle shipment info change - Disposal". Scripts not read.

Subflow "Ham Delete Disposal Records" is a demo clean-up helper called from a global unloader (see master table).

```mermaid
flowchart LR
  A[Disposal order inserted, UI or API] --> B[Flow trigger on sn_hamp_hardware_disposal]
  B --> C[Hardware Asset Disposal flow]
  C --> D[verify task] --> E[schedule task] --> F[depart task] --> G[confirm task] --> H[documentation task]
  H --> I[Attachments copied to disposal order]
```

## Refresh and reclamation

Flows: Hardware Asset Refresh Line Flow, Hardware Asset Reclamation Flow, Hardware Asset Reclamation Line Flow, plus the request-side Hardware Asset Refresh Flow (see Requests) and the subflow "Validate and create hardware asset reclamation line record".

### Refresh line

User steps to reach each stage: `HAM_stage_ladders.md`, "Refresh". This section is the flow definition as read.

Who creates refresh lines (all read by name and filter, scripts not read): HAM business rules "Create Refresh Line when PO is Received" (`alm_hardware`, after), "Create Refresh Line when TOL is Received" (`alm_transfer_order_line`, after, stage received, model is a hardware product model, request_line set), "Create Refresh Line on Consume Task" (`consume_asset_task`, after, `task_name=stage`, state 3). `HAMAssetRefreshUtils.createRefreshLine` inserts the line with `request_item`, `replacement_model`, `replacement_asset` and sets the replacement asset substate to reserved.

Starter: business rule "Trigger Hardware Asset Refresh Line Flow" (`sn_hamp_hw_refresh_line`, after insert) calls `HAMAssetRefreshUtils.triggerRefreshLineFlow` (decision table `980d43a273131010189e2f163cf6a780`, default `sn_hamp.hardware_asset_refresh_line_flow`) and stores `flow_context` on the line. Run as system.

Hardware Asset Refresh Line Flow, in order:
1. If the replacement asset's stockroom has `pick_task_required`: create `sn_itam_common_pick_task` (wait); if closed incomplete (`state=4`), cancel via error marker.
2. Create `prepare` task in `sn_hamp_hw_refresh_line_task` (wait); cancel if `state=4`.
3. Update Record `alm_asset` (replacement asset): `install_status=6`, `substatus=reserved`, `reserved_for` = aged asset's assigned_to.
4. Create `schedule` task (wait); cancel if `state=4`.
5. If schedule `state=3`: update replacement asset `install_status=6`, `substatus=pending_install`.
6. Create `deploy` task (wait); cancel if `state=4`.
7. Get field value: stockroom of the replacement asset.
8. If deploy `state=3`: update replacement asset `install_status=1`, install date, assigned, `assigned_to` and `location` from the aged asset, substatus cleared. If both assets have a CI, Update Multiple Records on `alm_entitlement_asset`: allocations move from the aged asset's CI to the replacement's CI.
9. Create `reclaim` task (no wait). If the line has `is_reclaimed=Y`, set the reclaim task `state=3` automatically.
10. Wait For Condition: reclaim task `active=false`; cancel if `state=4`.
11. If reclaim `state=3`: update the aged asset `install_status=6`, `substatus=pending_disposal`, stockroom = the replacement asset's stockroom, `refresh_request_line` cleared.
12. Explicit-duration wait, then end.
The numeric install_status values are quoted from the flow; their labels were not re-read in this pass (see HAM_Lifecycle_Refresh_Audit.md for choice context).
Other rules by name: "Cancel flow on refresh line delete", "Check Refresh line task completion", "Check if RITM is refreshed", "Sync fields to refresh line task", "Check if asset is excluded".

### Reclamation (asset reclamation request)

User steps to reach each stage: `HAM_stage_ladders.md`, "Reclamation". This section is the flow definition as read.

Starter: business rule "Trigger hardware asset reclamation flow" (HAM scope, table `asset_reclamation_request`, after insert). Decision table `a1abad6b65823010fa9b36b10fce5146`, default `sn_hamp.hardware_asset_reclamation_flow`. It stores the context id in `flow_context` as JSON under the key "Hardware asset reclamation flow". A separate common-scope flow "Asset Reclamation Flow" (sn_itam_common) exists with the same table trigger; it is covered in the sn_itam_common doc, and how the two coexist was not examined (UNVERIFIED).

Hardware Asset Reclamation Flow (legacy format):
1. For each asset that is selected, call subflow "Validate and create hardware asset reclamation line record".
2. End.
The subflow checks the asset is a HAM asset (the "Check if asset is allowed in HAM flows" action type exists on the instance; its use inside this legacy subflow was inferred from structure, UNVERIFIED) and creates a record in `sn_hamp_asset_reclaim_line`.

### Reclamation line

Starter: business rule "Trigger hardware asset reclaim line flow" (`sn_hamp_asset_reclaim_line`, after insert). Decision table `6a1e5f73650a3010fa9b36b10fce5165`, default `sn_hamp.hardware_asset_reclamation_line_flow`. `flow_context` is written to the line.

Hardware Asset Reclamation Line Flow (legacy format, from step comments; nested conditions not read):
1. If reclaim method on the request is "Ship": create a ship task. If "Drop off": drop-off task. If "Pick up": pick-up task. All in `sn_hamp_asset_reclaim_task`.
2. Create a "Receive" task if the asset has been shipped, picked up or dropped off.
3. Create an "Evaluate" task if the asset has been received.
4. Nested logic after these (about 15 further blocks) not decoded.
Related rules by name: "Populate process id", "Clear process id", "Set ARR state to In Progress", "Close asset reclaim request" (stage closed complete or skipped).

```mermaid
flowchart LR
  A[Aged asset received: PO, transfer line or consume task] --> B[BR Create Refresh Line]
  B --> C[sn_hamp_hw_refresh_line inserted]
  C --> D[BR Trigger Refresh Line Flow]
  D --> E[Hardware Asset Refresh Line Flow]
  E --> F[pick, prepare, schedule, deploy, reclaim tasks]
  E --> G[alm_asset and alm_entitlement_asset updated]
  H[asset_reclamation_request inserted] --> I[BR Trigger reclamation flow]
  I --> J[Hardware Asset Reclamation Flow]
  J --> K[Subflow: sn_hamp_asset_reclaim_line created]
  K --> L[BR Trigger reclaim line flow]
  L --> M[Reclamation Line Flow] --> N[ship/drop-off/pick-up, receive, evaluate tasks]
```

## Lease contract flows

User steps to reach each stage: `HAM_stage_ladders.md`, "Lease". This section is the flow definition as read.

Flows: Lease Contract Expiration (contract level), Leased Asset Extension, Leased Asset Buyout, Leased Asset Return (contract-asset level). All run as user. Task table: `sn_hamp_contract_asset_task`, assigned to the contract administrator. Lease contract model sys_id in the triggers: `1881a836c3102000b959fd251eba8fc9`.

Starters:
- Lease Contract Expiration: UI action "Begin lease expiration process" on `ast_contract` (condition `new sn_hamp.HAMContractManagementUtils().canBeginLeaseExpirationProcess(current)`). The method requires: state active and substate not yet expiring, lease model, at least one covered asset, no earlier lease_planning task, not an EAM contract, a contract administrator set. It then sets substate `expiring` and starts the flow through decision table `b514e5fd0f531010967863cda8767ebb` (default `sn_hamp.lease_contract_expiration`), writing `flow_context` to the contract. HAM's demo-data script calls the same method.
- Lease action flows: business rule "LeaseContractExp - Handle lease action" (`clm_m2m_contract_asset`, after update, `lease_action` changes). It first closes any open `lease_planning` task (state 3), then starts the flow for the new action: `return` (decision `6d19e5b10f931010967863cda8767e9d`, default `sn_hamp.leased_asset_return`), `buyout` (`bf0561310f931010967863cda8767e89`, `sn_hamp.leased_asset_buyout`), `extend` (`b1286d710f931010967863cda8767ec2`, `sn_hamp.leased_asset_extension`). The rule's script does not itself check contract state; `isValidLeaseActionChange` exists in the utility, and where it is called was not found (UNVERIFIED).
- A change from `return` to `buyout` or `extend` is made by the collection task handler: it cancels the running flow with `sn_fd.FlowAPI.cancel` and updates `lease_action`, which fires the same business rule and starts the new flow.

Lease Contract Expiration, in order (v2, read in full):
1. Set flow variable `has_tni_entitlement`.
2. Look Up Records `clm_m2m_contract_asset` for this contract, not removed or removal date in the future.
3. For each: "Check if asset is allowed in HAM flows" (exclusion check off). If allowed: if the entitlement variable is true, then if the asset's resource category is opted in, set the contract asset `stage=lease_planning` and create a `lease_planning` task (no wait); otherwise set `stage=cancelled` and set `lease_action` to a script-computed value (not decoded). If the entitlement variable is false, set `stage=lease_planning` and create the planning task.
4. Look up the contract assets again; for each, check allowed (exclusion check on); if the result is true, set `stage=cancelled` and `lease_action` to a script-computed value (not decoded).
5. Look up contract assets removed on or before today; for each set `stage=cancelled`.
6. Wait For Condition on `ast_contract`: `substate != expiring`. Flow ends.
The meaning of the entitlement variable's source was not read (UNVERIFIED).

Leased Asset Extension: (1) Create Task `lease_extension` ("Request leased asset extension"), wait; (2) Create Task `lease_extension_confirmation`, wait; (3) explicit-duration wait. End.
Leased Asset Buyout: (1) `lease_buyout`, wait; (2) `lease_buyout_confirmation`, wait; (3) explicit-duration wait. End.
Leased Asset Return: (1) `lease_collection` task, wait; (2) if closed complete and `leased_asset_collected=Y` (the condition has further OR branches, truncated in this read): `lease_preparation`, `lease_shipment`, `lease_return_confirmation` tasks, each waited; (3) if `lease_settlement=Y`: `lease_return_settlement` task, wait. A procurement rule closes settlement tasks when the PO is received (`closeLeaseReturnSettlementTasks`). End.

```mermaid
flowchart LR
  A[Contract admin clicks Begin lease expiration process] --> B[UI action, HAMContractManagementUtils]
  B -->|substate set to expiring| C[Lease Contract Expiration]
  C --> D[contract asset stage lease_planning + planning task]
  D -->|user sets lease_action| E[BR Handle lease action]
  E -->|extend| F[Leased Asset Extension]
  E -->|buyout| G[Leased Asset Buyout]
  E -->|return| H[Leased Asset Return]
  F --> I[PO task, confirmation task]
  G --> I
  H --> J[collection, preparation, shipment, confirmation, settlement tasks]
```

## Loaner

User steps to reach each stage: `HAM_stage_ladders.md`, "Loaner". This section is the flow definition as read.

Flow: Loaner Asset Request flow (legacy format, run as system). Starter: business rule "Trigger Loaner Asset Request flow" on `sn_hamp_loaner_asset_order` (after insert) calls `HampLoanerUtils.triggerLoanerFlow`; decision table `f9a23e38739310107e88ef66fbf6a7db`, default `sn_hamp.loaner_asset_request_flow`; `flow_context` written back to the order. The one existing run shows source `sys_ws_operation`, so that order was created by a REST/web-service call.

Steps (from structure and comments; wait conditions partly read):
1. Get wait time object from start date and lead time.
2. Wait until the prepare task can be created or the order is cancelled (condition read: `active=false` on the order).
3. If the order is not cancelled: create `prepare` task in `sn_hamp_loaner_asset_task` (wait). If closed complete, asset substatus becomes Pending Installation.
4. Create `deploy` task (wait). If closed complete, asset status becomes In use.
5. Get wait time from return date; wait until 2 days before the return date or `asset_returned=Y`.
6. If not returned: trigger an event that sends a mail to opened-by and requested-for users; get wait time; wait until 1 day before return or `asset_returned=Y`.
7. If still not returned: create `reclaim` task (wait). Comment: "Asset is updated from Business Rule".
8. Error-stage markers for New and Prepare stages. End.
The event name was not read (UNVERIFIED). Related rules by name: "Update state of loaner order", "Update asset status", "Check if asset is excluded", "Restrict EAM assets", "Cancel flow when loaner order deleted", "Email notification on request submit".

```mermaid
flowchart LR
  A[Loaner order inserted] --> B[BR Trigger Loaner Asset Request flow]
  B --> C[Loaner Asset Request flow]
  C --> D[prepare task] --> E[deploy task] --> F{Returned before due?}
  F -->|no| G[Email event, then reclaim task]
  F -->|yes| H[End]
```

## Zero Touch

Flows: Zero touch request (published, catalog-triggered) and Zero Touch Asset Refresh Flow (draft). Helper subflows ZTR Loader, ZTR Loader1 and ZTR Unloader are demo load/unload helpers and are not documented further.

- Zero touch request: starts from catalog item "11-inch iPad Pro Wi-Fi + Cellular". Steps from comments: confirmation task created and closed, shipment task created and closed, "Receive of RITM". Branch conditions not read.
- Zero Touch Asset Refresh Flow: draft, so it cannot have been published to run as a normal flow (draft status read; whether a draft can run was not tested, UNVERIFIED). It has no run history.
- Supporting HAM business rules on `sn_hamp_ztr_task` and `sn_hamp_ztr_request` (read by name): "Creation of shipment records", "Closure of shipment record", "Update asset after closing evaluate task", "Update asset on closing receive task", "Update old asset on closing receive task", "Trigger event for shipment email - ship / pickup", "Closure of Zero Touch Refresh Req Task", "Check if asset part of existing refresh". These fire on the ZTR task tables, not on the flow itself.

```mermaid
flowchart LR
  A[Catalog item iPad Pro 11-inch ordered] --> B[Zero touch request flow]
  B --> C[confirmation task] --> D[shipment task] --> E[receive of RITM]
  D -.-> F[BR: shipment record and email]
```

## What this means for demo data

Findings are tied to what was read. Platform behaviour not read on this instance is marked UNVERIFIED.

- Business-rule-started flows (RMA, RMA lines, refresh lines, reclamation, reclaim lines, loaner, lease action) start only when the starter business rule runs. A build script that inserts or updates through the Table API, GlideRecord or GlideQuery with business rules on will start them. A script that disables business rules or workflow (for example `setWorkflow(false)`, `disableWorkflow()`, import-set loads with rules off, or HAM's own `ModelUtils.updateDisableBR`) will not. HAM's own utilities use `disableWorkflow` and `updateDisableBR` when they write `flow_context`, so those writes do not re-trigger rules.
- Disposal: inserting a row into `sn_hamp_hardware_disposal` starts the flow (real trigger), provided flows are not suppressed for that insert. The planned assets are separate rows in `sn_hamp_m2m_hw_asset_disposal`, which HAM's demo script inserts after the order. Existing disposal runs are WAITING on the first task.
- RMA: insert the `sn_hamp_rma_request` with `flow_context` empty; the assessment tasks are created by the request flow for lines with `stage=assess`. Lines are created by `HAMRMAUtils.createRMALines` in HAM's script. The on-site or off-site flow starts only after an assessment task is closed with asset, stockroom, vendor and `rma_action` set. Setting `rma_action` on a line directly via API also starts a line flow (business rule), but skips the assessment-task side effects (asset moved to In stock / Pending repair, vendor RMA number).
- Refresh lines: inserting a line in `sn_hamp_hw_refresh_line` starts the line flow and then creates tasks and rewrites the replacement and aged assets in `alm_asset`. Lines created through the HAM purchase/transfer/consume rules are the product path; a direct insert is functionally the same trigger, but the flow expects `replacement_asset`, `asset`, and a request item (UNVERIFIED which fields are mandatory).
- Reclamation: inserting `asset_reclamation_request` starts the request flow, which creates `sn_hamp_asset_reclaim_line` rows, whose insert starts the line flow. Inserting reclaim lines directly starts the line flow without the request flow.
- Lease: the Lease Contract Expiration flow starts only from the UI action path or by calling `HAMContractManagementUtils.beginLeaseExpirationProcess`. Setting `substate=expiring` on a lease contract by API does not start it and does not create planning tasks or set `stage=lease_planning`. Updating `clm_m2m_contract_asset.lease_action` does start the extension, buyout or return flow, with no check in the rule script that planning ran first.
- Catalog flows (Stock Order, Standard Hardware Asset Request, Refresh Order, Zero touch request): HAM's script uses `sn_sc.CartJS` checkout. Directly inserting `sc_request` / `sc_req_item` rows would not go through the catalog submit path, so the catalog trigger is not expected to fire (platform behaviour, UNVERIFIED on rlwap2). For Standard Hardware Asset Request the instance showed 0 runs against 16 bound items on 2026-10-22; an order through the catalog does start the flow (walked 2026-11-19, `HAM_stage_ladders.md`, "Standard Hardware Asset Request"), so the 0 was missing run history, not a flow that does not start.
- Idempotency risk: every business-rule insert starts a new async flow context and creates new tasks. Re-running an insert script for the same natural key can create duplicate flow contexts unless the script looks up before inserting. Flows are started asynchronously, so tasks appear shortly after the insert, not inside it.
- Flows with `run_as=user` (RMA, lease, disposal, ZT, stock order) run as the user that triggered them; the effect of using an integration user as the inserting user was not tested (UNVERIFIED).
- Demo helper subflows (Delete RMA, Ham Delete Disposal Records, ZTR Loader/Unloader) are called from global-scope loader and unloader subflows and delete fixed demo records (for example RMA number `RMAO0001001`). Do not run them from a build script.

## Verified by walking the flows on rlwap4 (2026-10-27)

Instance release: Australia patch 5a | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-27

Step-by-step results are in `HAM_stage_ladders.md`; this block lists what it settles in the sections above.

- **RMA request states** (open item): 1 Open, 2 Completed, 3 Cancelled, set by `HAMRMAUtils.setRMARequestState` from the line stages. Line stages seen: `assess`, `repair`, `ship`, `vendor_confirmation`, `receive`, `completed`, `cancelled`. Closing the assessment task writes asset In stock / Pending repair and copies vendor, stockroom and `rma_action` to the line, which starts the on-site or off-site flow, as read.
- **Disposal** ran in the order read (verify, schedule, depart, confirm, documentation). Order stages: `draft`, `scheduled`, `in_transit`, `pending_certificate`, `documentation`, `completed`. Assets are verified, departed and disposed with list actions on the task's planned-assets list; the documentation attachment is copied to the order.
- **Loaner**: created by the catalog record producer, not by inserting; the Prepare task waits for start date minus lead time. The Reclaim form button (stage `deployed` only) opens a dialog (asset returned, functional, stockroom, returned on) and the platform creates and closes the reclaim task.
- **Reclamation** (open item "whether the two flows both run"): one insert on `asset_reclamation_request` started the Hardware, Software and common Asset Reclamation flows (three contexts, `flow_context` JSON on the request). The line flow waited a minute or two on mutex retries before the stage moved.
- **Lease**: the Begin lease expiration process link, planning tasks, and the three action flows ran as read. Extension and buyout create a purchase order that must be Ordered and Received (`lease_po_receive`) before the confirmation task closes. `isValidLeaseActionChange` was not exercised.
- **Catalog flows**: the HAM flow's placeholder approval is skipped by the platform ("Skipping approvals due to invalid rule: ApprovesRejectsAny") and the flow waits on `sourced`. Until 2026-12-02 no catalog item was bound to Standard Hardware Asset Request on the target instance; the demo item Standard Laptop (script 142) now is, and was walked to `complete` (`../use-cases/HAM_standard_laptop.md`). There is no Zero touch request flow here (only the draft Zero Touch Asset Refresh Flow).
- **Demo helper warning**: RMA numbers start at `RMAO0001001` on this instance, the number the "Delete RMA" subflow deletes. Never run the DC Unload helpers here.

## Open items

Answered by the target instance's walks and removed from this list: RMA request state values, whether both reclamation flows run, what sets `sourced` and `received`.


- Decision table contents (11 ids listed above) were not read; the flow each returns on the reference instance, and whether a customised table overrides the defaults, is unknown.
- Legacy-format flows: trigger table and condition text for Reclamation, Reclamation Line, Loaner and the ZT Refresh draft were not decoded. Step inputs and nested conditions for the Reclamation Line, Standard Hardware Asset Request, Hardware Asset Refresh Flow, Zero touch request and ZT Refresh draft were read by comment only. Loaner step conditions were read only partly.
- What sets `refreshed` on a refresh order RITM. (`sourced` and `received`: answered, see "Requests and stock orders".)
- Which code calls `HAMContractManagementUtils.isValidLeaseActionChange`, and the full OR conditions in Leased Asset Return step 2.
- Event name for the loaner reminder email, and notification records.
- Run counts: 0 may mean never run or purged. Retention was not checked, and snapshot-id run keys were not tested.
- The `Update Hardware Asset Management RITM` business rule (`sc_req_item`, before insert/update) was not read; it may set the flags the catalog flows wait on.
- Business rules named but not read: all "Cancel flow on ... delete" rules, "Check if asset is excluded", disposal and loaner state rules.
- ZTR Loader has no caller found; ZT Refresh draft has no starter found.
