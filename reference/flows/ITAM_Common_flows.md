# ITAM Common Flows (sn_itam_common, sn_itam_aia)

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_itam_common 15.0.0, sn_itam_aia 4.1.0 | Verified: 2026-10-22 (rlwap2)

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

## How to read this

- Everything below was read from rlwap2 (read-only) on 2026-10-22: flow structure tables, trigger inputs, business rules, script includes, decision tables, scheduled jobs and `sys_flow_context`. `UNVERIFIED` marks anything inferred, not read, or not found.
- Scope: 29 flows and subflows (12 flows and 13 subflows in `sn_itam_common`, 1 flow and 3 subflows in `sn_itam_aia`). 28 are published; `EAM Zurich Feature Unload` is `draft`.
- Flow structure lives in two table generations. Newer flows use `sys_hub_action_instance_v2`, `sys_hub_flow_logic_instance_v2`, `sys_hub_trigger_instance_v2`. Older flows (Contract Renewal Flow, Contract Renewal Tasks Flow, Common Leased Asset Buyout/Extension/Return, Review record list, and the one-step helper subflows) use `sys_hub_action_instance`, `sys_hub_flow_logic`, `sys_hub_trigger_instance`. The v1 tables keep action inputs in a form that was not decoded, so the older flows are documented from action types, action comments, logic comments, trigger variables and the flow label cache. Branch conditions of those flows are `UNVERIFIED` unless stated.
- Several flow ids in the trigger export that are not in the flow list are `sys_hub_flow_snapshot` rows (published copies) of the same flows. They carry the same trigger table and condition and are treated as duplicates, not separate flows.
- "Runs on instance" is the count of `sys_flow_context` rows whose `name` equals the flow name. Old contexts may have been purged (retention `UNVERIFIED`), so 0 means "none present", not "never ran".
- HAM and SAM flows are out of scope. HAM and EAM starters that start a Common flow are included in the starter map.

## Trigger model

Counts are over the 29 in-scope records.

| How it starts | Count | Which | Notes |
|---|---|---|---|
| Record trigger with a real condition (fires on any insert) | 1 | Asset Donation Flow | Trigger `record_create` on `sn_itam_common_donation_order`, condition `^EQ` (no filter). No starter script exists; an insert by any path that runs flow triggers starts it. |
| Script-started shell: record trigger with `sys_idISEMPTY` | 10 | Asset Reclamation Flow, Asset Repair Flow, Assets onboarding flow, Lenovo Asset Warranty Flow, Contract Renewal Flow, Contract Renewal Tasks Flow, Common Lease Contract Expiration, Common Leased Asset Buyout, Extension, Return | `sys_idISEMPTY` can never match a stored row, so inserting or updating rows never starts these. A script calls `sn_fd.FlowAPI.startFlow(<scope.internal_name>, inputs)` and passes the record. Trigger comments say "Do not change the trigger condition. The flow will be triggered from script". |
| Demo-specific record condition | 1 | Asset Performance KPI DemoHub | `record_create_or_update` on `sn_ent_facility_asset`, `asset_tag=HVAC10002^install_statusVALCHANGES`. |
| Document-intelligence task trigger | 1 | DocIntel Extract Values Flow - Purchase order extraction - Purchase order creation (`sn_itam_aia`) | `record_update` on `sys_di_task`, `statusCHANGESTODone^source_table=sn_itam_ham_doc_extraction^task_definition=26ce6a773b1cba107100879aa4e45a68`, strategy `every`. |
| Called as subflow, scripted caller found | 4 | Asset Service Import, Update offline TCO reports, Update offline TCO report source, Create transfer order lines for requested item | `FlowAPI.startSubflow` or `executeSubflow` from a business rule, scheduled job or script include. |
| Called as subflow, no caller found | 12 | Update filter on schedule, Review record list, Create PO document automation plan, PO Document Automation Plan, and the 8 loader subflows | Zero rows in `sys_hub_sub_flow_instance(_v2)` pointing at them, and no business rule, script include or in-scope scheduled job names them. UI actions, UX actions, UI pages and REST operations were not exhaustively searched (`UNVERIFIED`). |

Trigger rows were also checked for the Common lease flows. They are `record_update` triggers on `clm_m2m_contract_asset` / `ast_contract` with `sys_idISEMPTY` and use the `cmn_` fields (see Lease section). The earlier export rows with `lease_actionCHANGESTO...` and `substate=expiring` belong to the HAM flows' snapshots, not to Common.

## Starter map

How a record or event becomes a flow run. Decision tables (`sys_decision`) pick the flow name at start time; on the reference instance every Common decision table read has only a default answer pointing at the Common flow, except where noted.

| Table / event | Condition | Starter (type, name, scope) | What it does | Flow started |
|---|---|---|---|---|
| `sn_itam_common_repair_orderline` | after insert, no filter | Business rule `Trigger Repair Flow` (order 100), `sn_itam_common` | `RepairOrderUtil.triggerRepairFlow(current)`: decision table `Asset Repair Flow`, input `asset_repair_order`; `startFlow` with `current` and `table_name`; writes `flow_context` on the line | Asset Repair Flow (`sn_itam_common.asset_repair_flow`) |
| `asset_reclamation_request` | after insert, no filter | Business rule `Trigger asset reclamation flow` (order 300), `sn_itam_common` | Decision table `Asset Reclamation Flow` (single unconditional result: Asset Reclamation Flow); `startFlow`; writes JSON `flow_context` key `Asset reclamation flow` | Asset Reclamation Flow (`sn_itam_common.asset_reclamation_flow`) |
| `asset_reclamation_request` | after insert, no filter | Business rule `Trigger hardware asset reclamation flow` (order 100), `sn_hamp` | Same pattern with decision table `Hardware Asset Reclamation Flow`, default `sn_hamp.hardware_asset_reclamation_flow` | HAM flow (not a Common flow). Both rules run on every insert (see Reclamation section). |
| `sn_itam_common_asset_onboarding_order` | after insert or update, filter `stageVALCHANGES`; script runs only if `com.sn_eam` is active and (insert with `stage != draft`, or update `draft` to `review`) | Business rule `Trigger asset onboarding flow` (order 10), `sn_itam_common` | `AssetOnboardingCommonUtils.triggerOnboardingFlow`: skips if a child task (`parent` = order) already exists; decision table `Assets onboarding flow`; `sn_eam.EAMUtils.triggerFlowAsyncronously`; sets `flow_context` on the order | Assets onboarding flow (`sn_itam_common.assets_onboarding_flow`) |
| `sn_contract_renewal_request` | after insert, `flow_contextISEMPTY` | Business rule `Trigger contract renewal request flow`, `sn_itam_common` | `ContractRenewalUtils.triggerContractRenewalRequestFlow`; decision table `Contract Renewal Flow`; writes `flow_context` with workflows disabled | Contract Renewal Flow |
| `sn_contract_renewal_request_line` | after insert, `flow_contextISEMPTY` | Business rule `Trigger contract renewal task flow`, `sn_itam_common` | `ContractRenewalUtils.triggerContractRenewalTaskFlow`; decision table `Contract Renewal Tasks Flow` | Contract Renewal Tasks Flow |
| Weekly schedule | job `Download Asset Warranty Information - Lenovo` (`sysauto_script`, weekly) | Scheduled job, `sn_itam_common` | `AssetWarrantyUtils.triggerLenovoAssetWarrantyFlow()`: `startFlow('sn_itam_common.lenovo_asset_warranty_flow')` with no inputs | Lenovo Asset Warranty Flow |
| `sn_eam_contract_asset_task` | before update, `state` changes to 3 and `task_name=planning` | Business rule `Lease Expiration - Handle lease action`, `sn_eam` | Reads the task `lease_action`; calls `AssetCommonLeaseContractExpirationUtils.closePlanningTask` and `triggerFlowOnLeaseActionChange`; decision tables per action (return, buyout, extend), default result is the matching Common flow | Common Leased Asset Return / Buyout / Extension |
| `sn_eam_contract_asset_task` | before update, `state` changes to 3 | Business rule `Handle Contract Asset Task state change` (order 9999), `sn_eam` | `AssetCommonLeaseContractExpirationUtils.handleTaskCompletion`: validates task closure; on an action change to buyout or extend it cancels the running flow context and restarts via `triggerFlowOnLeaseActionChange` | Common Leased Asset Buyout / Extension (restart) |
| `ast_contract` (script path) | contract `state=active`, not already `cmn_expiring`, lease model, has assets, administrator set | Script include `AssetCommonContractManagementUtils.beginLeaseExpirationProcess`, `sn_itam_common` | Sets `substate=cmn_expiring`, then `_triggerLeaseContractExpirationFlow`: decision table `Common Lease Contract Expiration Flow`, `startFlow` with `current` and `table_name`, writes `cmn_flow_context` | Common Lease Contract Expiration. **Caller of this method not found** (no UI action, business rule or job). |
| `clm_m2m_contract_asset` `lease_action` change | before and after update | Business rules `LeaseContractExp - Validate lease action` and `LeaseContractExp - Handle lease action`, `sn_hamp` | Use `HAMLeaseContractExpirationUtils`, start HAM lease flows | HAM flows (not Common). |
| `ast_contract` form | UI action `Begin lease expiration process`, condition `HAMContractManagementUtils.canBeginLeaseExpirationProcess`, `sn_hamp` | UI action | HAM path (sets `substate=expiring`) | Starts HAM Lease Contract Expiration (not Common). It is the only lease-begin UI action found on `ast_contract`. |
| `sn_itam_common_asset_service_import` | after insert or update, `statusCHANGESTOpending` | Business rule `Start asset service import flow`, `sn_itam_common` | `AssetServiceImportJobRunner.triggerAssetServiceImportFlow`: `startSubflow(AssetImportConstants.ASSET_SERVICE_IMPORT_FLOW_NAME, {import_record})`. Constant value not read. | Asset Service Import (assumed; `UNVERIFIED` constant) |
| `sn_itam_common_tco_report_source` | after insert or update, `tco_report.real_time=false^conditionVALCHANGES` | Business rule `Get and save offline TCO report data`, `sn_itam_common` | `startSubflow(AssetCommonTCOReportUtils.UPDATE_OFFLINE_REPORT_SOURCE_FLOW_NAME, {report_source_id})` | Update offline TCO report source |
| Daily schedule | job `ITAM Common - Update Offline TCO Reports` | Scheduled job, `sn_itam_common` | `startSubflow(AssetCommonTCOReportUtils.UPDATE_OFFLINE_REPORTS_FLOW_NAME)` | Update offline TCO reports |
| AI Agent tool code | requested item processing | Script include `ITAMAIACommonUtils`, `sn_itam_aia` | `FlowAPI.executeSubflow('sn_itam_aia.create_transfer_order_lines_for_requested_item', input)` (synchronous) | Create transfer order lines for requested item |
| `sys_di_task` | update, status changes to Done, `source_table=sn_itam_ham_doc_extraction`, task definition `26ce6a77...` | Flow trigger itself (no script) | Direct record trigger | DocIntel Extract Values Flow |
| `sn_ent_facility_asset` | asset tag `HVAC10002` and `install_status` changes | Flow trigger itself | Direct record trigger | Asset Performance KPI DemoHub |
| `sn_itam_common_donation_order` | insert | Flow trigger itself | Direct record trigger | Asset Donation Flow |

No starter was found for: Update filter on schedule, Review record list, Create PO document automation plan, PO Document Automation Plan, the 8 loader subflows, or the Common Lease Contract Expiration begin step. Business-rule search covered scopes `sn_itam_common`, `sn_hamp`, `sn_eam`, `sn_itam_aia` for scripts containing "flow"/"subflow"; scheduled jobs and script includes were searched for the internal names.

## Master table

| Flow | Type (status) | Trigger | What actually starts it | Outcome | Runs on instance |
|---|---|---|---|---|---|
| Asset Reclamation Flow | flow (published) | `record_create` on `asset_reclamation_request`, `sys_idISEMPTY` | BR `Trigger asset reclamation flow` after insert (HAM BR also fires) | For each asset in the request, checks whether it is an enterprise asset and creates `sn_eam_reclaim_line` rows. No tasks or approvals. | 0 |
| Asset Repair Flow | flow (published) | `record_create` on `sn_itam_common_repair_orderline`, `sys_idISEMPTY` | BR `Trigger Repair Flow` after insert | Troubleshoot task, then repair task, then evaluate task, each awaited; stops on cancel, incomplete or non-repairable. | 2 (WAITING, started 2025-09-23 and 2025-09-25 from source table `sys_ws_operation`) |
| Asset Donation Flow | flow (published) | `record_create` on `sn_itam_common_donation_order`, no filter | Direct trigger on insert | Optional approval, then three tasks (prepare and schedule, depart, confirm) on `sn_itam_common_donation_task`. | 0 |
| Assets onboarding flow | flow (published) | `record_create` on `sn_itam_common_asset_onboarding_order`, `sys_idISEMPTY` | BR `Trigger asset onboarding flow` | One multi-asset onboarding task on `sn_eam_enterprise_asset_onboarding_task`; mirrors its state onto the order. | 0 |
| Lenovo Asset Warranty Flow | flow (published) | `record_create` on `sn_itam_common_asset_warranty`, `sys_idISEMPTY` | Weekly job `Download Asset Warranty Information - Lenovo` | Fetches Lenovo warranty data for Lenovo hardware assets and processes it; logs success or failure to the asset job log. | 2 (COMPLETE, 2026-10-11 and 2026-10-18, source `sysauto_script`) |
| Common Lease Contract Expiration | flow (published) | `record_update` on `ast_contract`, `state=active^substate=cmn_expiring^contract_model=<Lease>^sys_idISEMPTY` | `AssetCommonContractManagementUtils.beginLeaseExpirationProcess` (caller not found) | Sets each covered asset to stage `lease_planning` and creates a planning task per asset; cancels lines already removed; waits until the contract leaves `cmn_expiring`. | 0 |
| Common Leased Asset Buyout | flow (published) | `record_update` on `clm_m2m_contract_asset`, `cmn_lease_actionCHANGESTObuyout^contract.state=active^contract.substate=cmn_expiring^contract.contract_model=<Lease>^sys_idISEMPTY` | EAM BR `Lease Expiration - Handle lease action` | Buyout task, wait, buyout confirmation task, wait, wait for a duration. | 0 |
| Common Leased Asset Extension | flow (published) | as above with `cmn_lease_actionCHANGESTOextend` | same BR | Extension task, wait, extension confirmation task, wait, wait for a duration. | 0 |
| Common Leased Asset Return | flow (published) | as above with `cmn_lease_action=return` | same BR | Return collection, preparation, shipment and confirmation tasks, each awaited; settlement task if the asset-covered settlement is Y. | 0 |
| Contract Renewal Flow | flow (published) | `record_create` on `sn_contract_renewal_request`, `sys_idISEMPTY` | BR `Trigger contract renewal request flow` | Plans a renewal: contract selection task, renewal request line, approval task and approval, then PO creation or a manual-PO task, or rejection handling. | 0 |
| Contract Renewal Tasks Flow | flow (published) | `record_create` on `sn_contract_renewal_request_line`, `sys_idISEMPTY` | BR `Trigger contract renewal task flow` | Sequence of renewal tasks (build, assets, software entitlements, terms, rate cards, confirmation) with cancel branches; updates the request line. | 0 |
| Asset Performance KPI DemoHub | flow (published) | `record_create_or_update` on `sn_ent_facility_asset`, `asset_tag=HVAC10002^install_statusVALCHANGES`, strategy `unique_changes` | Direct trigger; asset `HVAC10002` does not exist on the reference instance | One script action that tries to run a performance-analytics collector. See KPI section: it targets an id that is not a PA collector here. | 0 |
| Asset Service Import | subflow (published) | called | BR `Start asset service import flow` | Runs the asset service import upload job, waits, runs the transform job, waits, sets the import record `status=completed`. | 0 |
| Review record list | subflow (published) | called | No caller found | Creates a flow-data record and waits on a condition; internal name `create_asset_covered_m2m_record`. Inputs and output not decoded (v1). | 0 |
| Update filter on schedule | subflow (published) | called | No caller found | Creates a `sys_flow_data` record, waits for it, then writes `filter` on the `sn_itam_common_attestation_schedule` record. | 0 |
| DocIntel Extract Values Flow - Purchase order extraction - Purchase order creation | flow (published, `sn_itam_aia`) | `record_update` on `sys_di_task`, `statusCHANGESTODone`, source table `sn_itam_ham_doc_extraction`, task definition `26ce6a77...` | Direct trigger when a PO-extraction document task completes | Reads extracted fields, creates `proc_po` and one `proc_po_item` per line, sets currency, writes `itam_aia_log` rows, marks the staging record `target_record_created`. | 0 |
| Create PO document automation plan | subflow (published, `sn_itam_aia`) | called | No caller found | Creates a DocIntel PO-extraction task for a document-extraction record and waits until the PO exists. | 0 |
| PO Document Automation Plan | subflow (published, `sn_itam_aia`) | called | No caller found | Checks that a document is a PO (QnA task), then generates a summary task; otherwise marks the record `invalid_document`. | 0 |
| Create transfer order lines for requested item | subflow (published, `sn_itam_aia`) | called | `ITAMAIACommonUtils` via `executeSubflow` | Creates one `alm_transfer_order_line` per input line and returns the new sys_ids. | 0 |

## Reclamation

Event: a row is inserted into `asset_reclamation_request`. Starters: two after-insert business rules (Common order 300, HAM order 100) both start a flow; each stores its context id in `flow_context`. Decision table result for Common is Asset Reclamation Flow. Which assets each flow handles is `UNVERIFIED` (the Common flow filters to enterprise assets, which implies a split with the HAM flow, but the HAM flow was not read).

Ordered steps (Asset Reclamation Flow, v2 tables):
1. For Each `asset` in `Created_1.current.assets` (the request's asset list).
2. Action `Check if asset is enterprise asset` (script action, body not read).
3. If the result is true, Create Record in `sn_eam_reclaim_line` with `asset` and `asset_reclaim_request` set to the request.
4. Loop ends and the flow ends. No wait, approval, notification or task in this flow.

Downstream (not Common): BR `Trigger EAM asset reclaim line flow` (`sn_eam`, after insert on `sn_eam_reclaim_line`) starts `Enterprise Asset Reclamation Line Flow`. At least 20 such contexts exist in state WAITING from 2025-09-25 (started from that BR). No Common `Asset Reclamation Flow` context is present.

```mermaid
flowchart LR
  E["Insert asset_reclamation_request"] --> B1["BR Trigger asset reclamation flow (common, 300)"]
  E --> B2["BR Trigger hardware asset reclamation flow (hamp, 100)"]
  B1 --> F["Asset Reclamation Flow"]
  B2 --> H["HAM reclamation flow"]
  F --> L["Create sn_eam_reclaim_line per enterprise asset"]
  L --> B3["BR Trigger EAM asset reclaim line flow (eam)"]
  B3 --> EL["Enterprise Asset Reclamation Line Flow"]
```

## Repair

Event: a row is inserted into `sn_itam_common_repair_orderline` (not the parent `sn_itam_common_repair_order`). Starter: BR `Trigger Repair Flow` (after insert, unconditional) calls `RepairOrderUtil.triggerRepairFlow`. Decision table `Asset Repair Flow` has only a default result: Asset Repair Flow.

Ordered steps (v2 tables):
1. Create Task on `sn_itam_common_troubleshoot_task` (`task_name=sn_itam_common_troubleshoot`, copies stockroom, asset, due date from the line, `asset_orderline` = line). The flow waits for the task.
2. If the troubleshoot task `state=3` (closed complete): if `troubleshoot_result=repairable`:
   1. Create Task on `sn_itam_common_repair_task` (copies assignment group, assigned to, failure code, issue from the troubleshoot task). Waits.
   2. If the repair task `state=3` and `repair_result=repaired`: Create Task on `sn_itam_common_evaluate_task` (copies assignment, failure and resolution codes). Waits. After evaluate `state=3` the flow ends.
   3. If the repair task `state=4` (closed incomplete), the flow ends.
   4. Any other troubleshoot result ends the flow.
3. Else if the troubleshoot task `state=4`, the flow ends.
4. A separate branch ends the flow when the line `stage=cancelled`.

Asset status changes (for example unrepairable leads to substatus `pending_disposal`) are coded in `RepairOrderUtil.updateAssetRecord`; which rule calls it was not read (`UNVERIFIED`). No approvals or notifications in the flow.

```mermaid
flowchart LR
  E["Insert sn_itam_common_repair_orderline"] --> B["BR Trigger Repair Flow"]
  B --> F["Asset Repair Flow"]
  F --> T1["troubleshoot_task (wait)"]
  T1 -->|"repairable"| T2["repair_task (wait)"]
  T2 -->|"repaired"| T3["evaluate_task (wait)"]
  T1 -->|"other or cancelled"| X["end"]
```

## Donation

Event: a row is inserted into `sn_itam_common_donation_order` (extends `task`). There is no business-rule starter; the flow trigger has no filter. Run-as is `user`.

Ordered steps (v2 tables):
1. Set flow variable `has_role` by script: true when the order creator (`sys_created_by`) holds role `asset`.
2. Update Record on the order: `flow_context` set by script.
3. If `has_role` is false (requester is not an asset manager): Ask For Approval on the order (`approval` field, history to `approval_history`, rule ApprovesRejectsAll, 1 day).
   1. Approved: Create Task `prepare_and_schedule` on `sn_itam_common_donation_task`; wait; if closed complete Create Task `depart`; wait; if closed complete Create Task `confirm`; wait; flow ends.
   2. Rejected: flow ends. Otherwise branches end.
4. Else if `has_role` is true: the same three tasks without the approval step.

Tasks carry `asset_donation_order`, `assigned_to` and `sys_domain` from the order. BR `Push shipping info from task to Donation` (`sn_itam_common_donation_task` after update, `task_name=depart^state=3`) copies shipping data to the order; it does not start a flow. "Wait for a duration" logic nodes sit at the branch ends; their duration values are empty in the decoded inputs (`UNVERIFIED` effect).

```mermaid
flowchart LR
  E["Insert sn_itam_common_donation_order"] --> F["Asset Donation Flow"]
  F --> R{"creator has role asset?"}
  R -->|"no"| A["Approval on order"]
  A -->|"approved"| T1["task prepare_and_schedule"]
  R -->|"yes"| T1
  T1 --> T2["task depart"] --> T3["task confirm"]
  A -->|"rejected"| X["end"]
```

## Onboarding

Event: an onboarding order (`sn_itam_common_asset_onboarding_order`, extends `sn_itam_common_asset_order`) is inserted with `stage` not `draft`, or updated from `draft` to `review`. Starter: BR `Trigger asset onboarding flow` (needs plugin `com.sn_eam`, active on the reference instance). It does nothing if a child task already exists for the order.

Ordered steps (v2 tables):
1. Create Task on `sn_eam_enterprise_asset_onboarding_task` (`task_name=multi_asset_onboarding`, copies manufacturer, model, model number, category, `is_new_model`); no wait on creation.
2. Wait For Condition: task `state` in 2, 3, 4, 7.
3. If `state=2` (work in progress): Update Record on the order `state=2`.
4. Wait For Condition: task `state` in 3, 4, 7.
5. Task `state=3`: order `state=3`. `state=4`: order `state=4`. `state=7`: order `state=7`. Flow ends.

BR `Trigger asset onboarding flow` also sets `flow_context` on the order. Playbook cancellation of in-flight onboarding is handled in `AssetOnboardingCommonUtils` (playbook scopes `sn_itam_common.asset_onboarding_process`, `multi_asset_onboarding`), outside the flow.

```mermaid
flowchart LR
  E["Insert order stage not draft, or draft to review"] --> B["BR Trigger asset onboarding flow"]
  B --> F["Assets onboarding flow"]
  F --> T["sn_eam_enterprise_asset_onboarding_task"]
  T -->|"state 2,3,4,7"| U["order.state mirrors task.state"]
```

## Warranty

Event: weekly job `Download Asset Warranty Information - Lenovo`. Starter: `AssetWarrantyUtils.triggerLenovoAssetWarrantyFlow`. Contexts: 2 COMPLETE (2026-10-11 17:30, 2026-10-18 17:30). Inserting `sn_itam_common_asset_warranty` rows does not start the flow.

Ordered steps (v2 tables):
1. Try block.
   1. Action `Get Lenovo Assets` (calls `AssetWarrantyUtils.getLenovoAssets` -> `sn_hamp` HAM warranty utility).
   2. For Each Lenovo asset: call the Lenovo warranty action (serial number list, API version `v2.5`; action type record not found, name `UNVERIFIED`), then `Process Warranty Information` (script: `processLenovoWarrantyInfo`).
   3. Action `Asset Job Log update` (status completed, "Lenovo Asset Warranty Flow completed successfully").
2. Catch block: `Asset Job Log update` (status failed, message from the error).

Tables written by `processLenovoWarrantyInfo` were not read (`UNVERIFIED`; the job summary lists `sn_itam_common_asset_warranty` with 6 rows). Needs Lenovo connectivity and credentials.

```mermaid
flowchart LR
  J["Weekly job Download Asset Warranty Information - Lenovo"] --> U["AssetWarrantyUtils.triggerLenovoAssetWarrantyFlow"]
  U --> F["Lenovo Asset Warranty Flow"]
  F --> G["Get Lenovo Assets"] --> L["For each: Lenovo warranty API"] --> P["Process Warranty Information"]
  P --> LOG["Asset Job Log update"]
```

## Lease contract expiry, buyout, extension, return

Relationship to the HAM flows: the Common flows are parallel copies keyed on different fields. HAM uses `substate=expiring` and `lease_action`; Common uses `substate=cmn_expiring` and `cmn_lease_action`. Both use the Lease contract model id `1881a836c3102000b959fd251eba8fc9`. Starters are separate: the HAM UI action and HAM BRs start HAM flows; the Common flows start from `AssetCommonContractManagementUtils` (expiration) and from the EAM planning-task BR (buyout, extension, return). The Common path serves enterprise (`sn_ent_asset`) assets: `canBeginLeaseExpirationProcess` rejects contracts with non-enterprise assets when EAM is active. Which side runs for a given contract on the reference instance is decided by the data: HAM starter is wired and visible (UI action); the Common expiration caller was not found; the EAM BR that starts the three Common action flows exists and is active. No Common or HAM lease flow context exists.

Common Lease Contract Expiration (v2), started when `beginLeaseExpirationProcess` sets `substate=cmn_expiring`:
1. Look Up Records on `clm_m2m_contract_asset` where `contract` = the contract and not removed (or removal in the future), max 1000.
2. For each: Update Record `stage=lease_planning`; run `Create Asset Planning Task` (script: `createContractAssetPlanningTask(asset_class, contract, asset covered)`; target task table not read, `UNVERIFIED`).
3. Look Up Records for lines removed on or before today; For each: Update Record `stage=cancelled`.
4. Wait For Condition: contract `substate != cmn_expiring` (no timeout). The flow ends then.

Common Leased Asset Buyout / Extension / Return (v1 tables; steps from action types and the label cache, branch conditions `UNVERIFIED`):
- Buyout: Create Buyout Task, wait; Create Buyout Confirmation Task, wait; wait for a duration.
- Extension: Create Extension Task, wait; Create Extension Confirmation Task, wait; wait for a duration.
- Return: Create Return Collection Task, wait; Get Task Values for Return Collection Task (reads `action_change` and `asset_collected`); Create Return Preparation Task, wait; Create Return Shipment Task, wait; Create Return Confirmation Task, wait; if the asset-covered settlement (`cmn_lease_settlement`) is Y, Create Return Settlement Task, wait.
- All tasks are referenced as `asset_task`; EAM task rows are `sn_eam_contract_asset_task` (`task_name` planning, collection, preparation, shipment, return_confirmation, return_settlement, buyout, buyout_confirmation, extension, extension_confirmation per `TASK_TO_ASSET_STATE_MAP`). Task closure BR `Handle Contract Asset Task state change` validates and can restart the flow on a changed action. Notifications and approvals: none seen.

```mermaid
flowchart LR
  A["Script: beginLeaseExpirationProcess (caller not found)"] --> X["substate = cmn_expiring"] --> F1["Common Lease Contract Expiration"]
  F1 --> PT["planning task per asset (stage lease_planning)"]
  PT -->|"task closed, lease_action set"| B["EAM BR Lease Expiration - Handle lease action"]
  B --> R["Common Leased Asset Return"]
  B --> BO["Common Leased Asset Buyout"]
  B --> EX["Common Leased Asset Extension"]
```

## Contract renewal

Event: a renewal request (`sn_contract_renewal_request`) is inserted with empty `flow_context`. Starter BR `Trigger contract renewal request flow`; decision table `Contract Renewal Flow` (default: Contract Renewal Flow). The request-flow creates request lines (`sn_contract_renewal_request_line`), and each inserted line (empty `flow_context`) starts Contract Renewal Tasks Flow through BR `Trigger contract renewal task flow`. Property `sn_itam_common.sn_contract_enable_renewal_flow=true` is set on the reference instance; whether the starter methods check it was not read. Neither flow had contexts on the reference instance; both were run end to end on the target instance (below).

### Effect on the Renewals calendar (read 2026-11-06, rlwap4)

Renew sets the original contract to substate `renewal_in_process` at once, which hides it from the Renewals calendar. Activating the renewal contract (blocked until the request is completed and the PO received) sets the original to state expired, substate `renewed`; cancelling the renewal contract clears `renewed`. Code, rules and the daily "Contract Compliance Checks" job: `reference/tables/SAM_Contracts_Obligations.md`, section "How the Renewals calendar works".

### Run on rlwap4 (2026-10-29)

Instance release: Australia patch 5a | Plugin versions: sn_itam_common 15.1.4 | Verified: 2026-10-29 (rlwap4)

Walked in the UI as `admin` (headed browser on port 9222, user signed in) on `ITD-CTR-SAM-MNT-001` (`CNTR0010010`, Maintenance, active, ends 2026-12-13). Nothing was inserted or written by script. The contract number in the UI is `vendor_contract`; `number` is `CNTR00100xx` (a query on `number` for `ITD-CTR-...` finds nothing).

| Step | User action | What the platform did |
|---|---|---|
| 1 | Contract form, **Renew** button (`renew_contract`, `sn_itam_common` UI action; visible when `ContractRenewalUtils.isRenewAllowed` and no active request). Confirm dialog "This action will trigger contract renewal workflow" | Created request `CMR0001001` (stage `renewal_in_progress`), started Contract Renewal Flow, inserted line `CMRL0001001` (stage `renewal_information`) which started Contract Renewal Tasks Flow. Original contract substate became `renewal_in_process` |
| 2 | `AT0010095` Build renewal ("Fill in contract renewal information"): set contract number, name, start, end, administrator, approver (`contract_approver` = Beth Anglin), Update, Close Task (`#asset_close_task`) | Created the renewal contract `ITD-CTR-SAM-MNT-002` (`CNTR0010012`, draft) and filled `renewal_contract` on the line and later tasks |
| 3 | `AT0010096` Assets selection (hardware and enterprise assets): nothing to pick, Close Task | Next task created |
| 4 | `AT0010097` Software assets selection: the Acrobat entitlement was already listed under Planned Entitlements on the renewal contract (carried over by the platform); Close Task | Next task created |
| 5 | `AT0010098` Terms and conditions ("if required"): none, Close Task | Next task created |
| 6 | `AT0010099` Rate cards: none (the contract has no rate card), Close Task | Next task created |
| 7 | `AT0010100` Renewal confirmation: set `renewal_confirmation` = Yes, Update, Close Task | Request stage `awaiting_approval`; Tasks Flow ended; Renewal Flow created `AT0010101` |
| 8 | `AT0010101` Renewal approval ("Contract verification and approval"; `renewal_approver` already Beth Anglin): Close Task | Created `sysapproval_approver` row for Beth Anglin (source `sn_contract_renewal_request`, state requested) |
| 9 | Approve the approval row (button `#approve`). Done as `admin`, not as Beth: the impersonation step failed and the approve step ran anyway | Row `approved`; renewal contract substate `approved`; request stage `manual_purchase_order`; created `AT0010102` Manual purchase order |
| 10 | Created PO `PO0010012` on the new-PO form (`proc_po`, vendor Adobe Systems, ship to the same stockroom as the existing POs, `contract` = the renewal contract; Ship to is mandatory). Then closed `AT0010102` | Request stage `completed`; both flow contexts `COMPLETE`; original contract substate `renewed` |

Findings:
- Procurement is not active on the target instance, so the flow takes the "request user to manually create PO" branch (stage `manual_purchase_order`); no PO is created by the flow. With procurement active it would call `Create PO for contract` instead (`UNVERIFIED`, not run).
- The first and last states: original contract stays `active` with substate `renewed`; the renewal contract stays `draft` with substate `approved` and starts the day after the original ends. It does not activate by itself. `purchase_order` on the renewal contract stayed empty; the PO links the other way through `proc_po.contract`.
- The renewal contract's `contract_ends` did not stick when set in the same Update as `contract_starts` (set it in a second Update).
- Tasks are `sn_contract_renewal_task` (child of `task`, numbers `AT00100xx`); query them through `task` with `sys_class_name=sn_contract_renewal_task`. `task_name` values in order: `build_renewal`, `hardware_assets_selection`, `software_assets_selection`, `terms_and_conditions`, `rate_cards`, `renewal_confirmation`, `renewal_approval`, `manual_purchase_order`. Every task closes with `#asset_close_task`.
- Each close can take 10 to 25 seconds before the next task appears.
- Not run: the reject path and the cancel branches.

Contract Renewal Flow, action order from the v1 tables (14 actions; labels from the flow label cache; branch logic `UNVERIFIED`):
1. Look Up Records (contracts of the request via `sn_m2m_renewal_contract`).
2. Create Task `sn_contract_renewal_task`: "Create contract selection task and wait till it is complete" (order 5).
3. Create Record `sn_contract_renewal_request_line` (order 12), then Wait For Condition (13).
4. Create Task: "Create renewal approval task and wait till it is complete" (14).
5. Look Up Record on the request line (16) to read the contract approver; Ask For Approval (17).
6. Approved: `Update Approval History on Contracts` (18, script), `Contract Renewal Approved` (20, script), `Purchase Order creation allowed` (21, returns count and asset ids). If procurement is active: `Create PO for contract` (23, script) and Create Task "renewal purchase order task" (24); otherwise Create Task "request user to manually create PO" (31). Flow variables: `Is procurement active`, `Process request`.
7. Rejected: `Contract Renewal Approval Rejected` (38, script: sets draft renewal contracts to substate `renewal rejected`, clears the originals' process fields).
8. Cancel branches ("Renewal approval task is cancelled", "Renewal purchase order task is cancelled") and wait-for-duration nodes end the flow.

Contract Renewal Tasks Flow (v1; trigger table `sn_contract_renewal_request_line`): flow variables `Is EAM installed`, `Is HAMP installed`, `Is SAMP installed`, `Is cost management installed`, `HW asset selection status`, `SW entitlement selection status`. Tasks on `sn_contract_renewal_task`, each created and awaited: build renewal task (1), assets selection (5), software entitlement selection (12), terms and conditions (20), rate cards (23), renewal confirmation (30), plus cancel branches for each ("... task is cancelled", including a "Renewal information task"). Updates to the request line (`sn_contract_renewal_request_line`) follow task results. Which plugins gate which task is `UNVERIFIED`.

Related contract scripts (not flows): `ContractRenewalUtils` sets contract `substate` values `renewal_in_process`, `renewed`, `rejected`, `approved`; `sn_fd.FlowAPI.cancel` is called when a request is cancelled.

```mermaid
flowchart LR
  E["Insert sn_contract_renewal_request"] --> B1["BR Trigger contract renewal request flow"]
  B1 --> F1["Contract Renewal Flow"]
  F1 --> L["Create sn_contract_renewal_request_line"]
  L --> B2["BR Trigger contract renewal task flow"]
  B2 --> F2["Contract Renewal Tasks Flow"]
  F1 --> AP["approval, then PO creation or rejection"]
  F2 --> TK["sn_contract_renewal_task per step"]
```

## Contract approval, activation and daily cost processing (read on rlwap4, 2026-10-27)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-27 (rlwap4). Everything else in this doc was read on rlwap2; this section was read on rlwap4 and exercised by the contract builds (scripts 08 to 10).

### Contract approval (rule-started, then condition checks)

- Starter: the global after rule "Create Approval Record" on `ast_contract`, when `substate` changes to `under_review`. The "Submit For Review" UI action (condition: `contract_manager` role, state draft, substate not approved or under review, `ContractManagementUtils.isSubmitForReviewAllowed`) sets that substate; it refuses with "Select an approver to review this contract" if `approver` is empty.
- The rule calls `ContractManagementUtils.updateTermsAndConditions`, then runs the approval. Property `com.sn_itam.enable_flow_designer.contract_approval` is `true` on the target instance, so it starts a Flow Designer flow in the foreground: the flow named by decision table `ae8c2be97f2bde10b8791b46ec86657b` (input `contract_record`), default `global.contract_approval_flow`. If the property were `false` it would start the legacy workflow "Contract Approval".
- Observed output: a `sysapproval_approver` row (state `requested`, `approver` = the contract's approver, `document_id` = the contract, `source_table` `ast_contract`) within seconds. Approving it (by hand in the UI as admin, and by a background script) made the contract `active` and cleared the substate. Three contracts took about four seconds end to end in the script.
- Activation itself is not a flow step: when the approval sets the substate to approved, the rule "Manage Contract Lifecycle" runs the condition checks (`clm_condition_checker`) and they set `state=active` when today is inside `starts`..`ends` (and `expired` when `ends` has passed). Rules that fire on the state change then run (for example "Warranty expiration update on Asset", EAM assets only).
- Not read: the flow's own steps, its approval rule, and which flow the decision table returns (default assumed). `UNVERIFIED`.
- Over REST none of this can be driven: `state` and `substate` are read-only and writes are discarded. It was driven by a background script (`scripts/08-activate-contracts.server.js`).

### Scheduled jobs for contract cost (not flows)

| Job | Where | When | What it does |
|---|---|---|---|
| Process FM Costs | `sys_trigger` (trigger type 11), no `sysauto` row | daily 08:00 UTC | `FMCostProcessor.processDateRange("", "", gs.endOfYesterday())`: one period per due rate card (contract, CI, distribution), one expense line per covered asset, then `next_process` moves forward one interval |
| Process Expense Allocation | `sysauto_script` | daily 08:30 UTC | runs `ExpenseAllocator` over `pending` expense lines and marks them `processed`; creates allocations only where an allocation rule matches (2 rules exist, no allocations on the demo lines) |
| Contract Compliance Checks | `sys_trigger` | daily 07:00 UTC | Not read (`UNVERIFIED`); presumably `ConditionChecks.checkAll`, which would refresh `state` and `expiration` on contracts |
| Process Last Month CI Costs, Process Last Month Distribution Costs | `sysauto_script` | monthly | inactive |

Effect on a build: a rate card with a start date in the past receives one period per day from the job, starting the morning after the contract is active or expired. The first run on rlwap4 (08:00 UTC on 2026-10-27) had already produced 11 lines for the one contract that was active then. Script 10 catches rate cards up in one go; the job then finds nothing due until the next interval. The expense lines then roll into asset TCO (see `../tables/ITAM_Common_Rate_Cards_and_Expenses.md`).

## Performance KPI

`Asset Performance KPI DemoHub` runs when a `sn_ent_facility_asset` row with `asset_tag=HVAC10002` is created or its `install_status` changes (strategy `unique_changes`). It has one action, `Asset performance KPI DH`, a script step (error handling set to continue) that does `new GlideRecord('sysauto_pa').get('692f41d0ffe822103233ffffffffff93')` and then `SncTriggerSynchronizer.executeNow(...)`. Verified: that sys_id exists only as a `sysauto_script` job named `Calculate asset performance KPIs` (weekly, runs `AssetPerformanceHelper.updateAssetPerformanceRecords`); it is not in `sysauto_pa`. So on the reference instance the `get` returns false and the step does nothing (inference from those two reads). Also no `alm_asset` row has an asset tag starting `HVAC`; `EAM Zurich Feature Load` creates `HVAC10001` (not `HVAC10002`), status 6, substatus `pending_repair`, with a repair order and line. The intended demo is "change the HVAC asset status and watch KPIs refresh".

```mermaid
flowchart LR
  E["Create or change install_status of HVAC10002 (facility asset)"] --> F["Asset Performance KPI DemoHub"]
  F --> S["script: GlideRecord sysauto_pa get(id)"] --> N["no match on rlwap2, no effect"]
```

## Document intelligence PO creation

Reacts to: `sys_di_task` with task definition `26ce6a773b1cba107100879aa4e45a68` (active, scope `sn_itam_aia`; display name not returned), `source_table=sn_itam_ham_doc_extraction`, status changed to Done. `sn_itam_ham_doc_extraction` (scope `sn_now_assist_ham`) extends `sn_itam_common_doc_extraction`. The same definition id is the `doc_extraction_usecase` in `Create PO document automation plan`. The plan subflows pick the extraction table by input `workspace`: `ham` gives `sn_itam_ham_doc_extraction`, `eam` gives `sn_itam_eam_doc_extraction` (table not found on rlwap2, so that route is `UNVERIFIED`), otherwise `sn_itam_common_doc_extraction`. No AI Agent or skill record is named in the actions; the actions are Document Intelligence actions (`DocIntel - Create a Document Task`, `Process a Document Task`, `Retrieve Field Values`) and the custom action `Extract PO Details from DocIntel`. No `sys_di_task` rows exist for the definition, and no flow context.

DocIntel Extract Values Flow (v2 tables):
1. Look Up Record in `sn_itam_common_doc_extraction` where `extraction_doc_task` = the updated task.
2. If its `stage != target_record_created` (guards against a second PO):
   1. `DocIntel - Retrieve Field Values` for the task.
   2. `Extract PO Details from DocIntel`: outputs vendor, ship_to, short_description, terms, purchase_order_number, currency, line_items.
   3. Create Record `proc_po` (vendor, ship_to, short_description, terms, purchase_order_number).
   4. For each line item: Create Record `proc_po_item` (purchase_order, ordered_quantity, part_number, short_description, model, vendor); script action `Set currency for create PO using attachment` (writes `cost` as currency;cost on the line, `cost_currency`); Create Record `itam_aia_log` (`aia_feature=purchase_order_document_extraction`, source = the line).
   5. Create Record `itam_aia_log` for the PO.
   6. Update Record on the staging row: `stage=target_record_created`, `target_table=proc_po`, `target_id`=the PO.
3. BR `Copy attachment to target record` (`sn_itam_aia`, after update on the staging table, stage changes to `target_record_created`) copies the document to the PO.

Create PO document automation plan (subflow): sets use case and extraction table; Create Flow Data (definition `04808edf...`, no wait); creates the DocIntel document task with the attachment ids; processes it; sets the staging row `stage=fields_extracted` and `extraction_doc_task`; looks up the `sys_di_task`; waits for `is_processed=true`; waits for the staging row `stage=target_record_created`; waits for the flow data record.

PO Document Automation Plan (subflow): Create Flow Data; staging `stage=processing_document`; create and process a QnA task; wait until processed; retrieve values; script decides `is_po_doc` from the first answer containing "yes". If PO: `stage=document_verified`, create and process a Summary task, wait, retrieve values, `stage=summary_generated` with `summary`. Else: `stage=invalid_document` and set the flow data record `state=CANCELLED`.

Create transfer order lines for requested item (subflow, from `ITAMAIACommonUtils`): For Each input line, Create Record `alm_transfer_order_line` (from/to stockroom, model, quantity_requested, `request_line`, asset set by script); collects the new sys_ids and returns them as `transfer_order_line_sysids`.

```mermaid
flowchart LR
  U["User uploads PO document (staging row)"] --> P["Create PO document automation plan (subflow, caller not found)"]
  P --> D["sys_di_task PO-extraction use case"]
  D -->|"status Done"| F["DocIntel Extract Values Flow"]
  F --> PO["proc_po + proc_po_item + itam_aia_log"]
  F --> S["staging stage = target_record_created"]
```

## Loader and helper subflows

Counts are from decoded action instances (v2 and v1). "Called by a product flow" is no for all: no row in `sys_hub_sub_flow_instance(_v2)` names any of them, and no business rule or script include calls the loaders.

| Name | Status | What it loads or unloads (from action types) | Called by a product flow | Other caller |
|---|---|---|---|---|
| Donation & Pallet Load | published | 20 Create Record actions: 1 `sn_itam_common_donation_order`, 16 `alm_hardware`, 1 `alm_pallet`, 2 `sn_itam_common_m2m_ast_donation` (stage `prepared`); also Look Up and Update on `sysapproval_approver` (sets the approval row to approved by user "Asset Manager"); 2 waits; Try/Catch with Log | No | None found (manual) |
| Donation & Pallet Unload | published | 2 Look Up Record (`sn_itam_common_donation_order`, `alm_pallet`), 2 Delete Record | No | None found |
| Donation and Pallet Loader | published | v1 table: single Log action only; not a working loader as read | No | None found |
| Donation and Pallet Unloader | published | v1 table: 2 Look Up Record and 2 Delete Record (tables not decoded) | No | None found |
| EAM Zurich Feature Load | published | 3 Create Record: `sn_ent_facility_asset` (`HVAC10001`, HVAC category, status 6, `pending_repair`, "EAM Stockroom East"), `sn_itam_common_repair_order`, `sn_itam_common_repair_orderline` (fires BR `Trigger Repair Flow`) | No | None found |
| EAM Zurich Feature Unload | draft | 8 Look Up Records + 8 Delete Record: repair orders assigned to one user, UPS asset groups and group m2m, HVAC condition assessments (coolant checks), schedule policy and schedule, assessment lines | No | None found |
| Load Asset Repair For HAM AI | published | 3 Create Record: `alm_hardware` (tag `PT810002`, Apple Macbook Pro), `sn_itam_common_repair_order`, `sn_itam_common_repair_orderline` (fires BR `Trigger Repair Flow`) | No | None found |
| Unload Repair HAM AI | published | 2 Look Up Records (`alm_hardware`, `sn_itam_common_repair_order`) and 2 Delete Record | No | None found |
| Update offline TCO reports | published | v1: one custom action `Update offline TCO reports` | No | Scheduled job `ITAM Common - Update Offline TCO Reports` (daily); 14 COMPLETE contexts 2026-10-09 to 2026-10-22 |
| Update offline TCO report source | published | v1: one custom action `Update offline TCO report source` | No | BR `Get and save offline TCO report data` |

## Transfer order flows (read and exercised on rlwap4, 2026-10-27)

Instance release: Australia patch 5a | Verified: 2026-10-27. Flow step internals were not decoded (`UNVERIFIED`); what follows is observed behaviour.

- Four published, active flows are involved: "Transfer Order", "Transfer Order Line" and "Transfer Order Line SMCore" (all global scope) and "Create transfer order lines for requested item" (catalog side, in the ITAM AI scope). The first three are started by business rules on `alm_transfer_order` and `alm_transfer_order_line`: every `sys_flow_context` row for them has `source_table` = `sys_script`. A script insert of a header and lines therefore starts them; they sit in WAITING until the line tasks are worked.
- The platform class `TransferOrderStageHandler` moves stages. `pushStageFromTO(order, 'requested')` moves a draft order and its lines to requested (what the Request action does; the classic form shows no button for an existing draft). `pushStageFromTOL(line, action)` moves the order when the lines reach a stage (`partially_shipped`, `fully_shipped`, `received`, `delivered`). Closed line tasks (state 3 closed complete, 7 closed skipped) are what let the order stage advance.
- Tasks: the default template (`alm_template_task`, model category `Default`) has five tasks, one per stage: Select asset for fulfillment (requested), Prepare asset for shipment, Ship asset, Receive asset, Deliver asset to requester. The instance creates line tasks named Ready for fulfillment, Prepare for shipment, Ship and Receive (Ship appears when Prepare is closed; Receive was seen Closed Skipped on an order whose stage had been pushed ahead; the cause was not confirmed).
- What closing each task does (done in the UI, 2026-10-27): Ready for fulfillment sets the line to requested; Prepare for shipment sets shipment_preparation; Ship (tracking number and ship date entered first) sets in_transit and makes the platform create a shipment, one per tracking number, linked to the assets; Receive moves the asset into the receiving stockroom, available, and delivers the shipment with a receive date.
- Writing `stage` directly (GlideRecord) is accepted and still starts the flows, but it leaves the earlier tasks open and creates no shipment. Calling `pushStageFromTO(order, 'shipment_preparation')` directly has the same flaw: the line shows Shipment Preparation while its Ready for fulfillment and Prepare tasks are Open. Closing the first task afterwards pulled the line back to Requested. Demo data must close tasks, not set stages. Tried and removed on the target instance the same day.
- Nothing generated a transfer order from a stock rule below threshold within the checks made after setting Auto-transfer and Auto-purchase on all stockrooms (`UNVERIFIED` over a longer period).

## What this means for demo data

Only conclusions supported by the reads above.

- **Repair:** inserting into `sn_itam_common_repair_orderline` by any path that runs business rules starts Asset Repair Flow and creates a troubleshoot task. Inserting only the parent `sn_itam_common_repair_order` starts nothing. Task completion then needs a user or script to close each task (`state=3`).
- **Reclamation:** inserting `asset_reclamation_request` fires the Common and the HAM business rules. The Common flow creates `sn_eam_reclaim_line` rows only for assets in the request's `assets` list that pass the enterprise-asset check, so `assets` must be set at insert time. Each created line starts an EAM line flow.
- **Onboarding:** insert the order with `stage` other than `draft` (or move `draft` to `review`) and with no child task. If a build script pre-creates the child task, the flow is skipped.
- **Donation:** inserting an order starts the flow with no starter script. With no creator role `asset`, an approval is requested first. The flow runs as the `user` of the trigger, and `has_role` reads `sys_created_by`; whether the build account holds role `asset` is `UNVERIFIED`.
- **Warranty:** inserting `sn_itam_common_asset_warranty` rows does nothing. The flow runs only from the weekly job and calls Lenovo.
- **Lease:** setting `cmn_lease_action` or `substate=cmn_expiring` does not start a Common flow, because the trigger conditions contain `sys_idISEMPTY`. Common action flows start only when an EAM planning task (`sn_eam_contract_asset_task`, `task_name=planning`) closes (`state=3`) with a `lease_action`; the Common expiration flow needs `beginLeaseExpirationProcess`, whose caller is unknown. HAM lease data goes through the HAM path.
- **Renewal:** inserting a renewal request (empty `flow_context`) starts Contract Renewal Flow, which itself inserts request lines that start Contract Renewal Tasks Flow. Hand-inserting request lines as well may start extra Tasks flows (`UNVERIFIED`).
- **KPI:** no effect on the reference instance (asset missing and target job id is not a PA collector). Run the `Calculate asset performance KPIs` job (script job, weekly) to refresh KPI rows.
- **Document intelligence:** the PO flow needs a `sys_di_task` for the PO use case with `source_table=sn_itam_ham_doc_extraction` moving to Done and a real DocIntel result; forcing the status via API would start the flow and create a real `proc_po` if extraction output exists (outcome without a result `UNVERIFIED`).
- **Loaders:** the demo load subflows are run on demand (manual). Running `Donation & Pallet Load`, `EAM Zurich Feature Load` or `Load Asset Repair For HAM AI` creates records that fire the donation trigger or the repair rule.
- **Suppressing side effects:** a build script that must not start these flows needs a write path that skips business rules and flow triggers; which API option does that on this release was not checked (`UNVERIFIED`).
- All `flow_context` fields on orders hold flow context ids written by the starters. Do not copy them from one record to another.
- Source tag convention (`source=itam-demo-data`) is not carried by flow-created tasks and logs (`itam_aia_log`, tasks, lines); cleanup must also delete these (`UNVERIFIED` which fields are free for a tag).

## Open items

1. Caller of `AssetCommonContractManagementUtils.beginLeaseExpirationProcess` (Common lease expiry start): no UI action, business rule or job found; UX/workspace declarative actions and REST operations not searched.
2. Callers of Update filter on schedule, Review record list, Create PO document automation plan, PO Document Automation Plan and the loader subflows are not found. They may be run from Flow Designer, UX actions or REST.
3. The v1-table flows (Renewal, Renewal Tasks, Common Buyout/Extension/Return, Review record list, one-step helpers) have undecoded inputs. Branch conditions, task tables, wait conditions and durations remain `UNVERIFIED`; trigger conditions were read from variable values.
4. Decision table rows were read as default answers only; any extra decision rows or `default_answer` flag meaning (the lease expiration default row shows `default_answer=false`) is not confirmed.
5. Both reclamation business rules fire on each insert; how HAM and Common flows split the assets was not read.
6. Lenovo warranty API action type (id `4809c0f7c7f03110cc12784c95c26008`) not found in action type tables; tables written by `processLenovoWarrantyInfo` not read.
7. Script bodies not read: `Check if asset is enterprise asset`, `Create PO for contract`, `Purchase Order creation allowed`, `Asset performance KPI DH` beyond the PA collector call, `Start Asset Service Import job`, `Update offline TCO reports` actions, `RepairOrderUtil.updateAssetRecord` callers.
8. DocIntel: task definition display names not returned; no AI Agent or skill record linked in the flow actions; `sn_itam_eam_doc_extraction` not found.
9. Three `Contract Renewal Data` loader/reset subflows live in scope `sn_spend_pipeline` (out of scope) and may feed the renewal flows' demo data.
10. Run counts rely on `sys_flow_context` retention; the 20+ `Enterprise Asset Reclamation Line Flow` contexts suggest reclamation ran historically while no Common flow context remains.
