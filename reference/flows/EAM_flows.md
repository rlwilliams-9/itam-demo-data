# EAM Flows (sn_eam, sn_eam_now_assist)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0, sn_eam_now_assist 1.0.1 | Verified: 2026-10-22 (rlwap2)

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

## How to read this

- Everything here was read from rlwap2 with read-only queries on 2026-10-22: flow structure tables (`sys_hub_trigger_instance`, `sys_hub_action_instance`, `sys_hub_flow_logic` and their `_v2` twins), business rules, script includes, UI actions, catalog items, `sys_decision`, `sn_aia_*`, and `sys_flow_context`.
- Step lists come from action type names, logic names (If, For Each, Wait for a duration of time and so on), order numbers, and the designer `comment` text on each step. The gzip step inputs (`values`) were NOT decoded, so exact field values, wait conditions and branch conditions are not known. Where a statement depends on them it is marked `UNVERIFIED`. Task names are taken from the sn_eam script include handlers, not from the flow inputs.
- Trigger table names for script-started flows come from the sn_eam script includes and business rules. The trigger instances themselves have empty `trigger_inputs`, so trigger conditions are only known for the five flows that have a v2 trigger row (see Trigger model).
- Flow Designer here stores old flows in v1 tables and newer flows in `_v2` tables. A prior pass that read only `_v2` missed most EAM triggers. Several flows exist twice (a `sys_hub_flow` row and a `sys_hub_flow_snapshot` row with the same name). The snapshot ids are the "other versions" seen in `triggers_compact.json`. They are duplicates, not extra flows.
- Anything inferred rather than read is labelled `UNVERIFIED`.

## Trigger model

All 22 flows in scope (20 sn_eam, 2 sn_eam_now_assist) are published. All 7 sn_eam subflows are published.

| How it starts | Flows | Count | Evidence |
|---|---|---|---|
| Service catalog trigger, bound by `sc_cat_item.flow_designer_flow` | Standard Enterprise Asset Request, Enterprise Asset Stock Order Flow, Enterprise Work Order Parts Request Flow, Enterprise Asset Refresh Flow | 4 | Trigger type `service_catalog`; catalog items listed below |
| Script-started. Trigger row is `record_create` or `record_update` but the designer comment says "triggered from script"; a business rule or UI action calls `sn_eam.EAMUtils.triggerFlowAsyncronously` (a wrapper over `sn_fd.FlowAPI.startFlow`), usually after choosing the flow through a decision table | Enterprise move flow, Enterprise Asset Reclamation Line Flow, Enterprise Asset Refresh Line Flow, Enterprise Asset Loaner Request flow, Enterprise Asset Disposal Flow, Enterprise Asset Resale Flow, Enterprise Asset RMA Flow, RMA On-site Flow, RMA Off-site Flow, 5 recall remediation flows (on-site, off-site, replace, retire, notation) | 14 | Business rules and script includes below |
| Script-started, starter not found | Enterprise Recall Flow | 1 | Comment "triggered from a script"; helper `EAMRecallUtils.triggerRecallFlow` exists but no caller was found (Open items) |
| Real record trigger with a demo-specific condition | Automate Enterprise RMA Order Line Task (`record_create` on `sn_eam_rma_order_line`, condition `asset.asset_tag=TFI10002`) | 1 | v2 trigger row |
| Now Assist trigger configuration (`sn_aia_trigger_configuration`) on a record created or updated | Asset repair task flow, Asset troubleshoot task flow | 2 | `sn_aia_trigger_configuration` rows |
| Subflow started by script (`sn_fd.FlowAPI.startSubflow`) | EAM Bulk Import, EAM Classification Import, Enterprise local order | 3 | `EAMImportJobUtils`, `EAMSourcingAutomationAPI.triggerLocalorder` |
| Subflow called from an sn_ent loader subflow | Automate EAM Alectri Disposal, Delete EAM RMA/Disp Yokohama | 2 | `sys_hub_sub_flow_instance_v2` |
| Subflow with no caller found | Ready for work, Update list of affected assets activity | 2 | No flow, business rule or script include reference found |

Trigger conditions read from v2 trigger rows (the only ones available):

| Flow | Trigger | Table | Condition |
|---|---|---|---|
| Enterprise move flow | record_create | sn_eam_m2m_asset_move | `sys_idISEMPTY` (never true for a stored record, so the record trigger cannot fire on its own) |
| Enterprise Asset Reclamation Line Flow | record_create | sn_eam_reclaim_line | `sys_idISEMPTY`; comment: "triggered from a business rule on the Enterprise Asset Reclamation Line table" |
| Enterprise Asset Refresh Line Flow | record_create | sn_eam_refresh_line | `sys_idISEMPTY`; comment: "triggered from the script" |
| Automate Enterprise RMA Order Line Task | record_create | sn_eam_rma_order_line | `asset.asset_tag=TFI10002` (can fire on its own) |
| Standard Enterprise Asset Request | service_catalog | n/a | n/a |

`sys_idISEMPTY` is the convention for "start only from script": the trigger exists so the flow can be called with a `current` record input, but the condition never matches a saved record.

Catalog items bound to flows (`sc_cat_item.flow_designer_flow`):

- Standard Enterprise Asset Request: every `sn_eam_enterprise_cat_item` row (at least 50 active; the query cap is 50, so the real count is not known).
- Enterprise Asset Stock Order Flow: "Enterprise Inventory Stock Order".
- Enterprise Work Order Parts Request Flow: "Work Order Parts Request".
- Enterprise Asset Refresh Flow: "Enterprise Asset Refresh Order".

Record producers in sn_eam (create order records whose business rules then start flows): "Enterprise Asset Loaner Request" (sn_eam_loaner_asset_order), "Resale Order Request" (sn_eam_resale_order), "Enterprise RMA Order" (sn_eam_rma_order).

Decision tables: every script-started flow is chosen through a `sys_decision` table (15 read: RMA, RMA On-site, RMA Off-site, Recall, Recall On-site, Off-site, Replace, Retire, Notation, Disposal, Resale, Loaner, Move, Refresh Line, Reclamation Line; plus decision `0f628742...` for the local order subflow). The script passes a default flow internal name. What each decision table actually returns was not read, so an instance could route to a different flow than the default (`UNVERIFIED`).

Run_as: all flows are `run_as = user` except Automate Enterprise RMA Order Line Task, Automate EAM Alectri Disposal and Delete EAM RMA/Disp Yokohama (`system`).

## Master table

Runs = rows in `sys_flow_context` for the flow id (all states). Contexts counted: 111 in total, all in state WAITING. Flows not listed with a count have 0 rows. Rows for Disposal, Resale, RMA and Reclamation Line may include contexts of earlier flow versions only if they share the same flow id; snapshot ids were not counted.

| Flow | Type, status | Trigger (type, table, condition) | What actually starts it | Outcome | Runs |
|---|---|---|---|---|---|
| Standard Enterprise Asset Request | flow, published | service_catalog | Ordering any `sn_eam_enterprise_cat_item` | Placeholder approval, wait for sourcing, stage assets to Pending install, pick tasks, deployment and onboarding task, waits | 0 |
| Enterprise Asset Stock Order Flow | flow, published | service_catalog | Ordering "Enterprise Inventory Stock Order" | Placeholder approval, wait sourced, wait received, wait, end; no tasks | 40 (WAITING; source `sc_req_item`) |
| Enterprise Work Order Parts Request Flow | flow, published | service_catalog | Ordering "Work Order Parts Request" (cart built by `EAMSourcingAutomationAPI.createCatalogRequest` from a workspace) | Updates part requirement records, waits for sourcing, creates pick tasks and pick-up asset task, marks parts sourced | 0 |
| Enterprise Asset Loaner Request flow | flow, published | record_create (table and condition UNVERIFIED); comment "triggered by script" | BR "Trigger Enterprise loaner Order" on `sn_eam_loaner_asset_order` after insert | Prepare task, deploy task, reminder notification, reclaim task | 0 |
| Enterprise move flow | flow, published | record_create, sn_eam_m2m_asset_move, `sys_idISEMPTY` | BR "Trigger move flow" after insert on `sn_eam_m2m_asset_move` | Prepare task, then local move or ship and receive tasks | 0 |
| Enterprise Asset RMA Flow | flow, published | record_create (table UNVERIFIED); comment "triggered from script" | BR "Trigger enterprise RMA order flow" on `sn_eam_rma_order` after insert, only when `flow_context` is empty | Looks up order lines, one assessment task per line, waits | 18 (WAITING; source job "EAM - Load demo data") |
| Enterprise Asset RMA On-site Flow | flow, published | record_update (comment "triggered from script") | BR "Handle RMA action change" on `sn_eam_rma_order_line` after update of `rma_action` | One repair confirmation task and wait | 0 |
| Enterprise Asset RMA Off-site Flow | flow, published | record_update (comment "triggered from script") | Same BR, when `rma_action` is off-site | Shipment task, vendor RMA decision task, receive task | 0 |
| Automate Enterprise RMA Order Line Task | flow, published | record_create, sn_eam_rma_order_line, `asset.asset_tag=TFI10002` | Real record trigger | Waits, then looks up and updates three records (auto-progresses RMA tasks) | 0 |
| Enterprise Recall Flow | flow, published | record_create (comment "triggered from a script") | Not found | Get impacted assets, per asset create record and assess task, waits | 0 |
| Enterprise Asset Recall On-site Repair Flow | flow, published | record_update (comment "triggered from script") | UI action "Begin recall process" or assess task completion, via `triggerFlowOnRecallRemediationActionChange` | Prepare confirmation task, repair confirmation task | 0 |
| Enterprise Asset Recall Off-site Repair Flow | flow, published | record_update (comment "triggered from script") | Same helper; also prepare or repair task completion with off-site chosen | Prepare confirmation task, repair confirmation task | 0 |
| Enterprise recall replace remediation flow | flow, published | record_create | Same helper, `remediation_action = replace` | Prepare, receive new asset, replace and ship old tasks | 0 |
| Enterprise recall retire remediation flow | flow, published | record_create | Same helper, `remediation_action = retire` | Prepare and retire tasks | 0 |
| Enterprise recall notation remediation flow | flow, published | record_create | Same helper, `remediation_action = notation` | One notation task | 0 |
| Enterprise Asset Disposal Flow | flow, published | record_create (comment "triggered by script") | BR "Trigger asset disposal flow" on `sn_eam_disposal_order` after insert | Verify, schedule pickup, departure, vendor confirmation, documentation tasks; attachments copied | 22 (WAITING; source job "EAM - Load demo data") |
| Enterprise Asset Resale Flow | flow, published | record_create (comment "triggered by script") | BR "Trigger asset resale flow" on `sn_eam_resale_order` after insert | Same shape as disposal for resale | 10 (WAITING; same job) |
| Enterprise Asset Refresh Flow | flow, published | service_catalog | Ordering "Enterprise Asset Refresh Order" | Updates sourcing variables, approval, waits for sourcing, receipt and refresh of lines | 0 |
| Enterprise Asset Refresh Line Flow | flow, published | record_create, sn_eam_refresh_line, `sys_idISEMPTY` | BR "Trigger EAM Asset Refresh Line Flow" on `sn_eam_refresh_line` after insert | Pick, prepare, schedule, deploy, reclaim tasks; replacement asset state changes | 0 |
| Enterprise Asset Reclamation Line Flow | flow, published | record_create, sn_eam_reclaim_line, `sys_idISEMPTY` | BR "Trigger EAM asset reclaim line flow" on `sn_eam_reclaim_line` after insert | Ship, drop off or pick up task, receive task, evaluate task | 21 (WAITING; source BR) |
| Asset repair task - Use case: Help repair enterprise assets | flow, published (sn_eam_now_assist) | record_create_or_update; table and condition in trigger configuration "Resolve enterprise repair task" | Assignment of a repair task | One step: AIA Trigger Use Case | 0 |
| Asset troubleshoot task - Use case: Help repair enterprise assets | flow, published (sn_eam_now_assist) | record_create_or_update; trigger configuration "Resolve enterprise troubleshooting task" | Assignment of a troubleshooting task | One step: AIA Trigger Use Case | 0 |
| EAM Bulk Import | subflow, published | n/a | BR "Start import flow" on `sn_eam_bulk_import` (`EAMImportJobUtils.triggerImportFlow`) | Staged import in stages, status set to completed | 0 |
| EAM Classification Import | subflow, published | n/a | BR "Start classification import flow" on `sn_eam_classification_import` | Upload, transform classification codes, update record | 0 |
| Enterprise local order | subflow, published | n/a | `EAMSourcingAutomationAPI.triggerLocalorder` (sourcing from a local stockroom) | Confirm task, record updates | 0 |
| Automate EAM Alectri Disposal | subflow, published, run_as system | n/a | Called by sn_ent subflow CRM_FSM_03_EAM+FSM_BT_load | Demo data loader for disposal records | 0 |
| Delete EAM RMA/Disp Yokohama | subflow, published, run_as system | n/a | Called by sn_ent subflow CRM_FSM_03_EAM+FSM_BT_unload | Looks up and deletes RMA and disposal records | 0 |
| Ready for work | subflow, published | n/a | Not found (`UNVERIFIED`) | Create Flow Data, wait for condition, update record | 0 |
| Update list of affected assets activity | subflow, published | n/a | Not found (`UNVERIFIED`) | One step: Create Flow Data | 0 |

The three sn_ent-scoped disposal and RMA helpers above are the only sn_eam subflows that other flows call. No sn_eam flow calls another subflow: `sys_hub_sub_flow_instance` and `_v2` have no rows whose parent flow is in sn_eam.

## Requests, stock and loaner orders

### Standard Enterprise Asset Request

Description on the flow: "standard flow for enterprise asset catalog items to be requested, sourced and deployed". Starts when an `sn_eam_enterprise_cat_item` is ordered.

1. Ask For Approval: "Placeholder approval task for requested item".
2. Wait For Condition: "Wait for item to be sourced".
3. Update Record, then Set Flow Variables.
4. Do the following until (loop): Wait For Condition, Update Record, Look Up Record, Set Flow Variables. The loop condition is `UNVERIFIED`.
5. Action "Move RITM Assets to pending install": "Move assets to pending install".
6. Action "Get pick assets for standard enterprise request": "Get all assets that need to be picked".
7. If any asset needs to be picked: For Each asset, Create Task ("Creating pick task"); then Wait For Condition ("Waiting for the all the asset to be picked").
8. Action "Stage enterprise assets": "Create deployment and onboarding task". The action description says it sets the substatus of the request item's assets to Pending install.
9. Look Up Records, then For Each with a Wait For Condition inside (what is waited on is `UNVERIFIED`).
10. Wait for a duration of time, then Update Record (final update, likely closing the request item, `UNVERIFIED`).

Ends after step 10. Approval is a placeholder: no approver rule was read.

### Enterprise Asset Stock Order Flow

1. Ask For Approval: "Placeholder approval task for requested item".
2. Wait For Condition: "Wait for item to be sourced".
3. Wait For Condition: "Wait for items to be received".
4. Wait for a duration of time: "Wait before completion". Ends.

No tasks and no record writes. 40 contexts are WAITING with source `sc_req_item`, first created 2025-09-26.

### Enterprise Work Order Parts Request Flow

Starts from catalog item "Work Order Parts Request". `EAMSourcingAutomationAPI.createCatalogRequest` adds the item to a cart with variables `part_requirement`, `model`, `eam_sourcing=true`, `sn_eam_process=sn_eam_work_order`, then checks out.

1. Wait For Condition.
2. Update Part Requirement Record (`sm_part_requirement`).
3. Update Record twice, then Set Flow Variables.
4. Do the following until: Wait For Condition, Update Record, Look Up Record, Set Flow Variables.
5. Get pick assets for standard enterprise request.
6. If any need picking: For Each, Create Task ("Creating pick task"); Wait For Condition ("Waiting for the all the asset to be picked").
7. Create PickUp Asset Task (`sn_eam_pick_up_asset_task`, task name `pickup` per `createPickUPtask`).
8. Look Up Records, For Each with Wait For Condition.
9. Update Part Requirement Record, Update Record. Ends.

### Enterprise Asset Loaner Request flow

Starts when a row is inserted into `sn_eam_loaner_asset_order` (record producer or direct). BR "Trigger Enterprise loaner Order" calls `EAMLoanerUtils.triggerLoanerFlow`, which asks decision table `1ec0ae48...` (default `sn_eam.enterprise_asset_loaner_request_flow`), starts the flow with `current` and `table_name`, and writes the returned context id to the order's `flow_context`.

1. Get Duration Object from start date and lead time.
2. Wait For Condition: "Wait till the prepare task to be created or order is cancelled".
3. If the order is not cancelled: Create Task "prepare" and wait till complete.
4. If the prepare task is closed complete: asset substatus becomes Pending install (`updateAssetOnPrepareCompletion`). Otherwise wait, "Set Prepare stage error".
5. Create Task "deploy" and wait till complete. If complete, asset becomes In use (`updateAssetOnDeployCompletion`), assigned to the requester unless the order is for a third party.
6. If the asset is not returned: Get Duration Object from return date; Wait for 2 days before the return date or until returned; If still not returned, send enterprise loaner mail notification (action "Send enterprise loaner mail notification", triggers an event to opened by and requested for user); wait for 1 day before the return date or until returned; If still not returned, Create Task "reclaim". The comment says the asset is updated by a business rule when the reclaim task completes (`updateAssetOnReturn` exists).
7. Error branches: Wait for a duration of time, "Set New stage error" and "Set Prepare stage error". Ends.

```mermaid
flowchart LR
  A[Catalog request or insert] --> B[sn_eam_loaner_asset_order]
  B --> C[BR Trigger Enterprise loaner Order]
  C --> D[Decision table 1ec0ae48]
  D --> E[Loaner Request flow]
  E --> F[prepare task]
  E --> G[deploy task]
  E --> H[notification, reclaim task]
```

```mermaid
flowchart LR
  A[Order catalog item] --> B[sc_req_item]
  B --> C[Std Request or Stock Order or WO Parts flow]
  C --> D[approval placeholder, waits]
  C --> E[pick task, deployment and onboarding task]
```

## Move

Enterprise move flow (description: "Enterprise move flow"). Starts when a line is inserted in `sn_eam_m2m_asset_move`. BR "Trigger move flow" calls `EAMMoveOrderUtil.triggerRepairFlow`, which asks decision table `7bd80bb4...` (default `sn_eam.enterprise_move_flow`), starts the flow, then writes `flow_context` on the line.

1. Create Task (move task on `sn_eam_move_task`).
2. If/Else If branches on the line (conditions `UNVERIFIED`; the task has a Move action choice of Local Move or Ship): one branch creates a second task, another creates a second task and then a third inside a nested If. Task names defined in `EAMMoveOrderUtil` are prepare, local_move, ship and receive, so the shape matches prepare, then local move, or ship then receive.
3. Last Else If contains a Wait for a duration of time (error stage pattern). Ends.

`EAMMoveOrderUtil.handleTaskCompletion` updates the asset when each task completes: local_move sets asset location to the move's `to_location` and the line status to completed; ship sets the asset In transit with substatus Reserved and stores carrier, ship date and tracking on the line; receive restores install status, assignment and location from `asset_initial_state`. Which business rule calls it was not read.

```mermaid
flowchart LR
  A[Move line inserted] --> B[BR Trigger move flow]
  B --> C[Decision table 7bd80bb4]
  C --> D[Enterprise move flow]
  D --> E[move tasks prepare, local_move or ship, receive]
  E --> F[asset location and status updated]
```

## RMA

Order path: record producer "Enterprise RMA Order" runs `EAMRMAUtils.createRMALines`, which inserts one `sn_eam_rma_order_line` per selected asset (quantity 1, stockroom from asset) and sets the order state. BR "Trigger enterprise RMA order flow" (after insert on `sn_eam_rma_order`, filter `flow_context` is empty) calls `triggerRMAOrderFlow`, which picks the flow from decision table `8e4c6d5d...` (default `sn_eam.enterprise_asset_rma_flow`) and writes the context id to the order and all its lines.

### Enterprise Asset RMA Flow

1. Look Up Records: the order's lines.
2. For Each line: Create Task (RMA assessment task; task name `assessment` in `EAMRMAUtils`).
3. Wait For Condition (what is awaited is `UNVERIFIED`).
4. If branches, then a final If with Wait for a duration of time "Set Open stage to Error". Ends.

When the assessment task closes, `AssessmentTaskHandler` requires asset, stockroom and `rma_action` (plus vendor and vendor RMA number unless the action is reject). It sets the asset to In stock, substatus Pending repair, and writes vendor, vendor RMA number, stockroom and `rma_action` to the line; reject completes the line.

Changing `rma_action` on a line fires BR "Handle RMA action change" (after update, `rma_action` changes), which calls `triggerFlowOnRMAActionChange`. It picks the on-site or off-site flow through decision tables `7add25dd...` and `d04de99d...` and writes the new context id on the line.

### Enterprise Asset RMA On-site Flow

1. Create Task "repair confirmation task" and wait until complete (task name `onsite_repair`).
2. If complete: end. Else: Wait for a duration of time, "Set repair stage error".

On completion `RepairTaskHandler`: vendor action repair returns the asset to In stock, Available and clears the process fields; offsite cancels this flow context with `FlowAPI.cancel` and sets `rma_action` to off-site, which starts the off-site flow; reject cancels the flow and completes the line.

### Enterprise Asset RMA Off-site Flow

1. Create Task "shipment task" and wait (shipment sets the asset In transit and clears location).
2. If shipped: Create Task "vendor RMA decision task" and wait.
3. If decision made: Create Task "receive task" and wait. `ReceiveTaskHandler` handles reject, repair and replace (replace retires the asset with substatus Vendor credit and marks the replacement asset `acquisition_method = rma_replacement`).
4. Else branches: Wait for a duration of time, "Set Ship stage error". Ends.

### Automate Enterprise RMA Order Line Task (demo automation)

Trigger: record_create on `sn_eam_rma_order_line`, condition `asset.asset_tag=TFI10002`, run as system.

1. Wait for a duration of time.
2. Look Up Record, Update Record (first task).
3. Wait, Look Up Record, Update Record (second).
4. Wait, Look Up Record, Update Record (third).

Reading: it auto-advances three records of an RMA line after short waits. Which tasks, which fields and the wait lengths are `UNVERIFIED` (inputs not decoded). There are 0 runs on the instance. The asset with tag TFI10002 does not exist on the reference instance: `alm_asset` has no row with that tag, and no tag starts with `TFI`. See "What this means for demo data".

Differences from HAM (from the trigger rows and code read): HAM's RMA flows trigger on `sn_hamp_rma_request` create and `sn_hamp_rma_request_line` update with `sys_idISEMPTY` and "triggered from script". EAM does the same by comment but starts flows only through `sn_eam.EAMUtils`, selects them through decision tables, and writes the context id back onto the order and lines. The EAM Automate RMA flow has no HAM counterpart in the files read.

```mermaid
flowchart LR
  A[Record producer Enterprise RMA Order] --> B[sn_eam_rma_order and lines]
  B --> C[BR Trigger enterprise RMA order flow]
  C --> D[RMA Flow: assessment task per line]
  D -->|rma_action set| E[BR Handle RMA action change]
  E --> F[On-site flow: repair task]
  E --> G[Off-site flow: shipment, vendor decision, receive]
  H[Line for asset TFI10002] -.-> I[Automate RMA Order Line Task]
```

## Recall and remediation

Tables: `sn_eam_recall_order`, `sn_eam_recall_m2m_order_asset` (lines, field `flow_context`), `sn_eam_recall_task`.

Path read in code:

1. A recall order is inserted. BR "Create recalled assets" (after insert) runs `updateRecalledAssetAndCreateTask`: finds impacted assets by serial numbers, models or VINs (states In stock, In maintenance, In use, In transit allowed) and inserts one m2m line per asset with `remediation_action` (repair maps to on_site_repair) and stage prepare (notation for notation orders). The line insert does not start a flow (the call is commented out).
2. UI action "Begin recall process" on `sn_eam_recall_order` (visible when state is 6, client-side) calls `createTaskAndTriggerRemediationFlow`. For each m2m line it calls `triggerFlowOnRecallRemediationActionChange`, which asks the decision table for that action (defaults below), starts the flow with `current` and `table_name`, and stores the context id on the line. It then sets the order state to 2.
3. Assess task completion (`AssessmentTaskHandler`) stores the initial state and the chosen remediation on the line and triggers the flow for the chosen action.

| Remediation | Default flow internal name |
|---|---|
| on_site_repair | enterprise_asset_recall_onsite_repair_flow |
| off_site_repair | enterprise_asset_recall_offsite_repair_flow |
| replace | enterprise_recall_replace_remediation_flow |
| retire | enterprise_recall_retire_remediation_flow |
| notation | enterprise_recall_notation_remediation_flow |

### Enterprise Recall Flow

Description: "triggered when a new recall order record is created". Trigger comment: "Do not change trigger condition it will be triggered from a script".

1. Get Impacted Assets (custom action).
2. For Each asset: Create Record (`UNVERIFIED` which table), Create Task "Create Assess Task".
3. Wait For Condition.
4. Two If blocks with a Wait for a duration of time in the second. Ends.

Who starts it was not found. `EAMRecallUtils.triggerRecallFlow` (decision table `73bad7e0...`, default `sn_eam.enterprise_recall_flow`) has no caller in any business rule, UI action or sn_eam script include read. 0 runs.

### Remediation flows

- On-site repair: Create Task "prepare confirmation task" and wait; If complete, Create Task "repair confirmation task" and wait; Else Wait, "Set repair stage error".
- Off-site repair: same two tasks. Business rule "Manage shipment for recall task" creates and closes shipment records for tasks named shipment and receive on off-site lines, but this flow has only two Create Task steps, so how those tasks are created is `UNVERIFIED`.
- Replace: Create Task "prepare confirmation", a Create Task "receive task to receive new Asset", and two more Create Task steps in nested Ifs (handlers exist for replace and ship_old). Several Wait steps for error stages.
- Retire: Create Task prepare, then Create Task in an If (handler `retire` sets the asset Retired, substatus Pending disposal).
- Notation: one Create Task (handler `notation` appends the recall instruction to `recall_remediation_instruction` on the asset).

Task handlers (BR "Handle Recall Task completion", before update, state changes to 3) rewrite the asset: prepare sets In maintenance or In stock with Pending repair and stamps `sn_itam_common_process_id` with the recall order; receive restores the saved initial state; shipment sets In transit, Defective, clears location.

Differences from HAM: HAM has no recall flows in the files read. The recall family is EAM-specific.

```mermaid
flowchart LR
  A[Recall order inserted] --> B[BR Create recalled assets]
  B --> C[m2m lines per impacted asset]
  C --> D[UI action Begin recall process]
  D --> E[Decision table per remediation]
  E --> F[On-site, off-site, replace, retire, notation flow]
  F --> G[recall tasks and asset updates]
  X[Enterprise Recall Flow] -.starter not found.-> C
```

## Disposal and resale

### Enterprise Asset Disposal Flow

Table `sn_eam_disposal_order`. BR "Trigger asset disposal flow" (after insert) calls `EAMDisposalUtils.triggerDisposalFlow`: decision table `a35a0ce8...`, default `sn_eam.enterprise_asset_disposal_flow`, `triggerFlowAsyncronously`. Unlike loaner, move and RMA it does not write a context id back to the order.

1. Create Task "Verify Asset" (`verify`).
2. If verify is closed complete: Create Task "Schedule Pickup" (`schedule`).
3. If schedule is closed complete: Create Task "Asset Departure" (`depart`).
4. If departure is closed incomplete: "Disposal order is cancelled" (Else branch).
5. Create Task "Vendor Confirmation" (`confirm`), then Create Task "Disposal Documentation" (`documentation`).
6. Get Attachments on Record from the documentation task; For Each attachment, Copy Attachment "to hardware disposal request".
7. Error branches: Wait for a duration of time, "Set Draft stage error" and "Set Scheduling stage error" and "Set Transit stage error". Ends.

Task completion rules (`EAMDisposalUtils.checkTaskCompletion`): verify needs at least one verified asset and none left in draft; schedule needs scheduled date and vendor; depart also needs vendor order id and pickup contact; documentation needs an attachment and certificate of disposal set to Yes, then creates expense lines. Departure sets assets In transit with substatus Pending disposal. BR "Cancel Disposal order flow" (after delete) cancels flow contexts whose `source_record` equals the deleted order's sys_id.

### Enterprise Asset Resale Flow

Table `sn_eam_resale_order`. Record producer "Resale Order Request" runs `addResaleAssets`. BR "Trigger asset resale flow" (after insert) calls `EAMResaleUtils.triggerResaleFlow`: decision table `8414ef80...`, default `sn_eam.enterprise_asset_resale_flow`.

1. Create Task "Verify assets".
2. If complete: Create Task "Schedule pickup".
3. If complete: Create Task "Asset departure".
4. If complete: Create Task "Vendor confirmation".
5. If complete: Create Task "Resale documentation"; Get Attachments on Record; For Each, Copy Attachment "to resale order request".
6. Error branches: waits "Set Draft stage error", "Set Scheduling stage error", "Set Transit stage error". Ends.

Documentation completion creates expense lines ("selling the asset in resold flow"). BR "Cancel resale flow after delete" cancels by `source_record`.

Differences from HAM: HAM's disposal flow is a plain `record_create` trigger on `sn_hamp_hardware_disposal` (condition `^EQ`, comment "Trigger flow when hardware disposal record is created"), so it fires on any insert. EAM's disposal and resale triggers are `record_create` rows too, but the comment says "triggered by script" and the start goes through `sn_eam.EAMUtils` and a decision table. The EAM Disposal flow has a copy-attachment step labelled "hardware disposal request", which reads like text inherited from HAM.

```mermaid
flowchart LR
  A[Disposal or resale order inserted] --> B[BR Trigger asset disposal or resale flow]
  B --> C[Decision table]
  C --> D[Disposal or Resale flow]
  D --> E[verify, schedule, depart, confirm, documentation tasks]
  E --> F[assets In transit, then retired or sold; expense lines; attachments copied]
```

## Refresh and reclamation

### Enterprise Asset Refresh Flow (request level)

Starts from catalog item "Enterprise Asset Refresh Order". `EAMAssetRefreshUtils.createSingleModelRefreshRequest` can build the same request through `sn_sc.CartJS` with `sn_eam_process = sn_eam_refresh`.

1. Action "update Enterprise Sourcing set Variable": "Update sourcing variables".
2. Ask For Approval: "Placeholder approval task for requested item".
3. Wait For Condition: "Wait for item to be sourced".
4. Wait For Condition: "Wait for items to be received".
5. Wait For Condition: "Wait for items to be refreshed". `EAMAssetRefreshUtils.checkIfRITMRefreshed` closes the request item (state 3 complete, or 4 when no line completed) once completed plus cancelled lines equal the ordered quantity, so this wait is released by that code.
6. Wait for a duration of time, "Wait before completion". Then an If ("Unreachable code to include Request Cancelled stage") with a wait. Ends.

Refresh lines are created by sourcing code (`createRefreshLine` inserts `sn_eam_refresh_line` with request item, replacement model and replacement asset, and sets the replacement asset substatus to reserved).

### Enterprise Asset Refresh Line Flow

Trigger: `record_create` on `sn_eam_refresh_line`, `sys_idISEMPTY`. BR "Trigger EAM Asset Refresh Line Flow" (after insert) calls `triggerRefreshLineFlow` (decision `eabd7580...`, default `sn_eam.enterprise_asset_refresh_line_flow`) and writes `flow_context` onto the line.

1. If (pick needed, `UNVERIFIED`): Create Task (pick), with a nested If and wait.
2. Create Task "Prepare asset", If prepare closed incomplete: wait and cancel ("Flow gets cancelled if Prepare asset task is closed incomplete").
3. Update Record: replacement asset to In stock, substatus Reserved, reserved for.
4. Create Task "Schedule refresh"; cancel if closed incomplete.
5. If: Update Record: replacement asset In stock, substatus Pending install.
6. Create Task "Deploy new asset". If complete: Update Record "replacement asset In use, install date, assigned, assigned to, location"; if applicable, Update Multiple Records "Migrate device allocations from aged asset to replacement asset".
7. Action "Get field value": get the stockroom of the replacement asset.
8. Create Task "Reclaim aged asset". If the asset is already reclaimed, auto-complete the task (Update Record "state of Reclaim aged asset ... closed complete"). Wait For Condition: "Wait for Active on Reclaim aged asset task to be false". Cancel if closed incomplete.
9. If: Update Record "aged asset ... In stock, substate pending disposal and stockroom" and a second Update Record. Wait for a duration. Ends.

### Enterprise Asset Reclamation Line Flow

Trigger: `record_create` on `sn_eam_reclaim_line`, `sys_idISEMPTY`. BR "Trigger EAM asset reclaim line flow" (after insert) uses decision table `eda0bd5d...`, default `sn_eam.asset_reclamation_line_flow`, and writes `flow_context`. Contexts have source table `sys_script` with source record that BR.

1. If reclaim method on the Asset Reclamation Request is "Ship": Create Task "Ship".
2. Else If "Drop off": Create Task "Drop off" and Send Notification.
3. Else If "Pick up": Create Task "Pick up".
4. Set Flow Variables between branches.
5. If the asset has been shipped, picked up or dropped off: Create Task "Receive".
6. If the asset has been received: Create Task "Evaluate".
7. Error branches with Wait for a duration of time. Ends.

Differences from HAM: HAM has "Trigger hardware asset reclaim line flow" on `sn_hamp_asset_reclaim_line` and "Trigger software asset reclaim line flow" on `samp_asset_reclaim_line`, the same BR pattern as EAM's `sn_eam_reclaim_line`. HAM's refresh line flow has the same `sys_idISEMPTY` trigger on `sn_hamp_hw_refresh_line`. The EAM refresh line flow adds asset-type specific handling (OT flag via `EAMOTUtils`, in the script include) that was not compared further.

```mermaid
flowchart LR
  A[Refresh order catalog item] --> B[Refresh Flow: approval and waits]
  B --> C[sn_eam_refresh_line inserted]
  C --> D[BR and decision table]
  D --> E[Refresh Line Flow: pick, prepare, schedule, deploy, reclaim tasks]
  F[sn_eam_reclaim_line inserted] --> G[BR and decision table]
  G --> H[Reclamation Line Flow: ship, drop off or pick up, receive, evaluate]
```

## Imports

### EAM Bulk Import (subflow)

Started by BR "Start import flow" on `sn_eam_bulk_import` (the rule's filter condition is `statusCHANGESTOpending`), through `sn_fd.FlowAPI.startSubflow(EAMImportConstants.IMPORT_FLOW_NAME, {import_record})`.

1. Start EAM Import Job: "Upload file to staging tables". Wait For Condition.
2. Start EAM Import Job: "Transform model and model components". Wait.
3. Start EAM Import Job: "Transform assets". Wait.
4. Two more Start EAM Import Job plus Wait pairs (comments empty; their purpose is `UNVERIFIED`).
5. Update Record: "Set import status to completed". The nesting suggests the later stages run only when earlier ones succeed (branch conditions `UNVERIFIED`).

### EAM Classification Import (subflow)

Started by BR "Start classification import flow" on `sn_eam_classification_import` (filter `statusCHANGESTOpending`).

1. Start EAM Classification Import Job: "Upload file to staging table". Wait For Condition: "File upload either failed or successful".
2. Start EAM Classification Import Job: "Transform classification codes". Wait.
3. Update Record (status). Ends.

### Enterprise local order (subflow)

Started by `EAMSourcingAutomationAPI.triggerLocalorder` when sourcing a request item from a local stockroom, if the request item is an EAM item (variables `eam_sourcing`, `sn_eam_process`, or catalog class `sn_eam_enterprise_cat_item`). The flow name comes from decision table `0f628742...` (default `sn_eam.enterprise_local_order_subflow`). Inputs: requested item, reserved for, stockroom, asset, quantity, `isconsumable`.

1. Create Task "Create Enterprise Confirm Task" (`sn_eam_confirm_asset_task`).
2. Update Record (three, in branches; consumable versus asset handling is `UNVERIFIED`).

### Other sn_eam subflows

- Ready for work: Create Flow Data, Wait For Condition, Update Record. No caller found.
- Update list of affected assets activity: Create Flow Data only. No caller found.
- Automate EAM Alectri Disposal: about 20 Look Up and Update steps, Create Record x2, Import XML, Copy Attachment, Delete Record, Log. It is a demo data builder, called by CRM_FSM_03_EAM+FSM_BT_load.
- Delete EAM RMA/Disp Yokohama: Look Up Records and Delete Record, twice (one pair per table; tables `UNVERIFIED`). Called by CRM_FSM_03_EAM+FSM_BT_unload.

```mermaid
flowchart LR
  A[sn_eam_bulk_import status set to pending] --> B[BR Start import flow]
  B --> C[EAM Bulk Import subflow]
  C --> D[staging, model transform, asset transform, status completed]
  E[sn_eam_classification_import pending] --> F[BR] --> G[Classification Import subflow]
```

## Work order parts

Covered in "Requests, stock and loaner orders" (Enterprise Work Order Parts Request Flow). The subflow "Enterprise local order" is the other piece of the sourcing path.

```mermaid
flowchart LR
  A[Workspace: source parts for work order] --> B[EAMSourcingAutomationAPI.createCatalogRequest]
  B --> C[Cart checkout: Work Order Parts Request]
  C --> D[WO Parts flow]
  D --> E[pick task, pick-up asset task, part requirement flags]
```

## Now Assist

Scope `sn_eam_now_assist`. Two flows, each a single step (action "AIA Trigger Use Case", order 1). The use case is "Help repair enterprise assets" (`sn_aia_usecase`, execution mode `copilot`), whose team has three AI agents: Repair asset AI agent, Evaluate asset AI agent, Asset next best action AI agent. The use case plan reads: "The Asset next best action AI Agent knows how to process a task. Let the agent guide the flow." The use case's own applicability script returns false.

| Flow | Trigger configuration | Target table | Condition | Objective |
|---|---|---|---|---|
| Asset repair task flow | "Resolve enterprise repair task" (active, strategy `every`, run as `assigned_to`) | `sn_itam_common_repair_task` | `assigned_toVALCHANGES^assigned_toISNOTEMPTY^asset.sys_class_nameINjavascript:new sn_eam.EAMAssetAndModelClassesFilter().getEAMAssetClasses()^stateNOT IN3,4,7` OR the same with `asset.model.sys_class_name=cmdb_hardware_product_model^asset.ot_entity=true^stateNOT IN3,4,7` | "Help me resolve enterprise repair task ${number}" |
| Asset troubleshoot task flow | "Resolve enterprise troubleshooting task" (active, `every`, run as `assigned_to`) | `sn_itam_common_troubleshoot_task` | Same first branch; second branch uses `stateIN3,4,7` (state filter reversed against the repair task's) | "Help me resolve enterprise troubleshooting task ${number}" |

The flow trigger is `record_create_or_update` with no inputs read; the real filtering is the trigger configuration condition above. The reversed state filter in the second branch of the troubleshoot condition is as read; whether it is intended is `UNVERIFIED`.

Write-back, from the agent descriptions only (the agent tool definitions were not read): the Repair agent "automatically updates and completes the repair task upon confirmation"; the Evaluate agent "automatically completes the Troubleshooting task upon confirmation"; both use the Web Search tool. No summary, work note or recommendation write was read (`UNVERIFIED`). 0 flow contexts exist for either flow.

```mermaid
flowchart LR
  A[Repair or troubleshoot task assigned] --> B[sn_aia_trigger_configuration condition]
  B --> C[Now Assist flow: AIA Trigger Use Case]
  C --> D[Help repair enterprise assets team]
  D --> E[agent proposes steps, completes task on user confirmation]
```

## sn_ent helper subflows

All 15 are demo data loaders and unloaders. Table or area is inferred from the subflow name and the action types read, not from the step inputs. The three Alectri loaders are named for the Alectri demo dataset. None is called by a product flow: every caller read is a global flow, an sn_wsd_case flow, or another sn_ent subflow.

| Subflow | Purpose (from name and action types) | Action types read | Called by | Called by a product flow? |
|---|---|---|---|---|
| CRM_FSM_03_EAM+FSM_BT_load | Loads EAM and FSM business-template data, then runs the Alectri disposal builder | Create Record x13, Update Record | Global flows "EAM Loader - Alectri", "EAM Load - Alectri" | No |
| CRM_FSM_03_EAM+FSM_BT_unload | Removes that data | Look Up Records, Delete Record, plus calls Delete EAM RMA/Disp Yokohama and Disposal unload | Global flow "EAM Unload - Alectri" | No |
| AC - W - Stage eam fsm facilities data expanded model and asset classses scope | Stages EAM, FSM and facilities model and asset class data | Look Up, Create, Update, Delete Record | CRM_FSM_03_EAM+FSM_BT_load | No |
| Disposal unload | Removes disposal records. The unload subflow references a snapshot copy in scope sn_eam rather than this row | Look Up Records x2, Delete Record x2 | CRM_FSM_03_EAM+FSM_BT_unload (snapshot copy) | No |
| EAM Unload 1 - Alectri | Unload step for the Alectri EAM dataset | not read | Global flow "EAM Unload - Alectri" | No |
| EAM Asset Load | Loads EAM assets from XML | Import XML x6, Create, Look Up, Update Record | sn_wsd_case flow "BT - Workplace and Asset Management_load" | No |
| EAM Asset Unload | Removes them | Look Up Records, Delete Record | sn_wsd_case flow "BT - Workplace and Asset Management_unload" | No |
| DC EAM Asset Load | Data center EAM asset load | Create Record (more rows not read) | Global flow "DC Load" | No |
| DC EAM Asset Unload | Data center EAM asset unload | not read | Global flow "DC Unload" | No |
| HAM X Features Load | HAM feature data load (description "asset pick") | not read | Global flow "HAM Alectri Loader" | No |
| HAM X Features Unload | HAM feature data unload | not read | Global flow "HAM Alectri Unloader" | No |
| OTAM Loader | OT asset management load | not read | Global flow "OT Asset Management Load" | No |
| OTAM Load | OT asset management load (second copy) | not read | No caller found (`UNVERIFIED`) | UNVERIFIED |
| OTAM Unload | OT asset management unload | not read | Global flow "OT Asset Management Unloader" | No |
| OTAM Unloader | OT asset management unload (second copy) | not read | No caller found (`UNVERIFIED`) | UNVERIFIED |

Caller scope for the sn_wsd_case flows is as read from `sys_hub_sub_flow_instance_v2`. Whether the global caller flows are themselves called from product flows was not checked.

## What this means for demo data

Supported by what was read:

1. Order and line records start flows through after-insert business rules, not through the flows' own record triggers. If a build script inserts a row into `sn_eam_disposal_order`, `sn_eam_resale_order`, `sn_eam_loaner_asset_order`, `sn_eam_m2m_asset_move`, `sn_eam_reclaim_line` or `sn_eam_refresh_line`, the matching BR starts the flow, provided business rules run for that insert. `sn_eam_rma_order` also starts its flow, but only when `flow_context` is empty on insert. Business rules normally run on Table API and GlideRecord inserts; inserts that suppress them (`setWorkflow(false)`, `disableWorkflow()`) would not (platform behaviour, `UNVERIFIED` on this instance).
2. Every flow that starts creates tasks and then waits. All 111 contexts on the instance are WAITING, the oldest from 2025-09-25 and 2025-09-26. Flows that start from a script insert will pile up WAITING contexts until the tasks are closed. Nothing closes them automatically except the TFI10002 flow.
3. RMA on-site and off-site flows start only when `rma_action` changes on an existing `sn_eam_rma_order_line`. Setting `rma_action` in the initial insert will not start them (the BR is update-only, `rma_actionVALCHANGES`).
4. Recall: inserting `sn_eam_recall_order` creates `sn_eam_recall_m2m_order_asset` lines and starts nothing. Remediation flows start only through `EAMRecallUtils.createTaskAndTriggerRemediationFlow` (the "Begin recall process" UI action) or through assess task completion. A build script that inserts recall orders and lines will show records without flow activity.
5. Catalog flows (Standard Enterprise Asset Request, Stock Order, Work Order Parts, Refresh) start from catalog ordering. The 40 existing Stock Order contexts have source `sc_req_item`. A direct insert into `sc_req_item` was not tested, so whether it starts the flow is `UNVERIFIED`; ordering through the cart (`sn_sc.CartJS`, as `EAMAssetRefreshUtils` and `EAMSourcingAutomationAPI` do) is the path the product code uses.
6. The shipped demo data on this instance came from the scheduled job "EAM - Load demo data" (sn_eam, now inactive), which runs `EAMDemoData().loadDemoDataFromEAM()`. The existing Disposal (22), Resale (10) and RMA (18) contexts were created on 2025-09-25 with that job's record as `source_record`; Reclamation Line (21) contexts have the "Trigger EAM asset reclaim line flow" business rule as source. So the flows ran from business rules during that load, not from catalog orders.
7. Deleting a disposal or resale order cancels contexts whose `source_record` equals the order id (the two "Cancel ... flow" business rules). The existing contexts have the job or business rule as `source_record`, so by that comparison they would not be cancelled when their orders are deleted. This is an inference from the rule code and observed `source_record` values; no delete was tested.
8. TFI10002: the Automate Enterprise RMA Order Line Task flow fires only on creation of an `sn_eam_rma_order_line` whose asset has tag `TFI10002`. No such asset exists on the reference instance (no `alm_asset` row with that tag, none starting with `TFI`), so the flow cannot fire now and has 0 runs. To use it, create an asset with tag TFI10002 and then create an RMA order line for it. What the tag stood for in the original dataset is not discoverable here. The flow runs as system and progresses RMA tasks after waits, which suits a scripted demo with a single named asset.
9. The three `sys_idISEMPTY` triggers (move, reclamation line, refresh line) mean a script that inserts a record cannot start these flows through the record trigger. They run only because the BR calls `FlowAPI.startFlow`.
10. Flow inputs are `current` (the record) and `table_name`. A build script that starts a flow itself must pass those. The better route is to insert the record and let the BR do it, which also sets `flow_context`.

Not supported or untested (`UNVERIFIED`): whether the Recall Flow can start at all, whether any decision table returns a non-default flow on this instance, and what the waits in each flow release on.

## Open items

- Starter of Enterprise Recall Flow: `EAMRecallUtils.triggerRecallFlow` has no caller in any sys_script, sys_ui_action or sn_eam script include searched.
- Callers of subflows "Ready for work" and "Update list of affected assets activity", and of sn_ent "OTAM Load" and "OTAM Unloader": none found.
- Step inputs (`values`) were not decoded for any flow: wait conditions, branch conditions, task names inside flows, tables of Create Record and Look Up steps, the three updates in the TFI10002 flow, and the sn_ent loader tables are all `UNVERIFIED`.
- Trigger tables and conditions for the 17 v1-trigger flows are not in the rows (empty `trigger_inputs`); tables above come from code.
- Decision table answers (which flow each returns) were not read, nor whether any is customised.
- Off-site recall flow has two Create Task steps but the shipment business rule expects shipment and receive tasks; how those are created is unclear.
- Who calls `EAMMoveOrderUtil.handleTaskCompletion` and how move lines are created (UI, API) was not read.
- Which business rule or flow closes the loaner, disposal, resale and reclamation waiting contexts after tasks close was not traced. All 111 contexts are WAITING after 13 months.
- Now Assist agent tools and write-back actions were not read.
- Action types of 8 sn_ent subflows (EAM Unload 1, DC EAM Asset Unload, HAM X Features, OTAM x4) were not read, and DC EAM Asset Load only partly (the 50-row cap truncated the query).
- Whether global caller flows of the sn_ent loaders are themselves started by a product flow was not checked.
- `sc_cat_item` rows bound to Standard Enterprise Asset Request exceed the 50-row query cap; exact count unknown.
- The "Disposal unload" row in sn_ent is called by the CRM unload subflow through an older snapshot that sits in scope sn_eam; the current sn_ent row's caller is not confirmed.
