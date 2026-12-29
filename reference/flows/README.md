# Flow Reference Index

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.0.0, sn_itam_common 15.0.0, sn_itam_aia 4.1.0, sn_eam 10.0.0, sn_eam_now_assist 1.0.1, sn_itam_samp 4.1.5, sn_samp 1.0.0, sn_sam_playbook 7.0.1 | Verified: 2026-10-22 (rlwap2)

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

How Flow Designer flows start and what they produce for HAM, SAM, EAM and the shared ITAM Common layer. Table structure is in `../tables/`, scheduled jobs in `../instance-notes/`; this folder covers event-driven behaviour only.

Why a separate folder: flows are product behaviour (start condition, steps, outcome), which fits neither table docs (structure), relationship docs (links) nor instance notes (quirks and job inventories). One doc per product, same prefix convention as `../tables/`.

## Docs

| Doc | Scope | Flows read |
|---|---|---|
| `HAM_flows.md` | `sn_hamp` | 17 flows, 6 subflows |
| `SAM_flows.md` | `sn_samp`, `sn_itam_samp`, `sn_sam_playbook` | 4 flows, 10 subflows (reclamation walked on rlwap4) |
| `SAM_Now_Assist.md` | `sn_now_assist_sam`, `sn_ml_contract` | Every SAM skill and agentic workflow run on rlwap4 (2026-11-30): stage ladder per feature, the code rules behind each refusal (30-day usage, 20% candidates), contract extraction, import normalization (blocked by the Prime tier), what is not showable |
| `SAM_SGC_connectors.md` | `sn_sccm_integrate`, `sn_tanium_*` | How SCCM and Tanium connectors write installs (RTE), one SCCM device run on rlwap4 (2026-10-28) |
| `SAM_guided_setups.md` | Adoption Services guided setups for SAM | Where they are, how they behave, every task of the Windows Server, SQL Server, Adobe Cloud and Microsoft 365 setups; read-only UI walk on rlwap4 (2026-10-29) |
| `SAM_stage_ladders.md` | SAM | Per-workflow steps to reach each stage (reconciliation, reclamation; EOL and playbooks unverified) |
| `SAM_Oracle_stage_ladder.md` | SAM | Oracle Database (Per Processor) from host and instance CIs to a computed position, verified rungs, traps, rungs still to walk |
| `SAM_software_request_check.md` | SAM (custom configuration, script 144) | Existing software check on a software catalog request: same title blocked, previous version/edition or same-category software needs a justification, server re-check in the RITM work notes; four requesters walked on the portal (2026-12-02, rlwap4) |
| `SAM_cloud_license_type.md` | SAM | Who stamps `cloud_license_type` on installs (SAM - Stamp Cloud Installs), which tags feed it per product, and why a manual tag does not make Oracle Database BYOL (rules read 2026-11-16, not yet tested on rlwap4) |
| `EAM_flows.md` | `sn_eam`, `sn_eam_now_assist`, plus `sn_ent` helper classification | 22 flows, 7 subflows, 15 helper subflows |
| `HAM_stage_ladders.md` | Walked end to end on rlwap4 (2026-10-27): disposal, RMA, loaner, reclamation, lease, plus the catalog flows as far as they go. Repair, disposal, RMA, loaner, reclamation and lease walked end to end on rlwbz1 (Brazil patch 2, 2026-12-29) | For each workflow, the UI steps, required fields and platform results that reach each stage |
| `HAM_AI_agents.md` | `sn_now_assist_ham`, `sn_itam_aia` | 2 HAM use cases, 6 agents, 3 triggers read; the repair use case run live twice |
| `ITAM_Common_flows.md` | `sn_itam_common`, `sn_itam_aia` | 29 flows and subflows (10 are loader helpers); plus the contract approval path, the daily cost-processing jobs and the transfer order flows and stage handler, read and exercised on rlwap4 on 2026-10-27 |

Not analysed: 13 `sn_sam_saas_int` subflows (third-party integration spoke, not SAM logic). About 30 demo load/unload helper subflows are classified, not analysed.

## Cross-product findings

Taken from the four docs; each doc marks what it did not read as `UNVERIFIED`.

1. **Most product flows never fire on data.** Their trigger is a record create or update with condition `sys_idISEMPTY`, which cannot match a saved record. They are started by code: business rules and UI actions call `HAMUtils.triggerFlowAsyncronously` (HAM) or `EAMUtils.triggerFlowAsyncronously` (EAM), which start the flow through `sn_fd.FlowAPI.startFlow`. A decision table picks the flow name. Decision table contents were not fully read.
2. **Catalog flows start from catalog items.** HAM has 4 catalog-bound flows (16 hardware items start Standard Hardware Asset Request); EAM has 4. Whether a direct `sc_req_item` insert starts them is `UNVERIFIED` in both docs.
3. **Real data triggers are rare:** HAM Disposal (any insert on `sn_hamp_hardware_disposal`), SAM Software Reclamation (candidate in state 12 or 14), Common Donation, and the document-intelligence PO flow (`sys_di_task` set to Done).
4. **Lease flows are started by a business rule and a UI action, not by the trigger text.** Setting `substate=expiring` through the API does not start Lease Contract Expiration. HAM and Common use different fields (`expiring`/`lease_action` vs `cmn_expiring`/`cmn_lease_action`).
5. **Reclamation starts two flows per insert:** the Common business rule (order 300) and the HAM one (order 100) both fire. Details in `ITAM_Common_flows.md`.
6. **Run history is almost empty.** All 111 EAM flow contexts and the 19 HAM Stock Order contexts are WAITING. The EAM disposal, resale and RMA contexts came from the inactive "EAM - Load demo data" job. Retention was not checked, so zero runs may mean purged history.
7. **Demo-specific conditions that cannot fire here:** EAM "Automate Enterprise RMA Order Line Task" (asset tag `TFI10002`) and Common "Asset Performance KPI DemoHub" (asset tag `HVAC10002`). Neither asset exists on rlwap2.
8. **Group-approval state 17 is intended, not a defect (test run on rlwap4, 2026-10-27):** user approve plus group approve keeps the software (candidate Closed Canceled); reject or timeout reclaims. See `SAM_flows.md` "Run results on rlwap4".
9. **Contract approval is rule-started, and contract state is computed.** `state` and `substate` on `ast_contract` are read-only over REST (writes are discarded); Submit For Review starts the approval and the condition checks set the state. Contract cost is turned into expense lines by the daily "Process FM Costs" job, one period per day. Both read and exercised on rlwap4 on 2026-10-27; see the contract section of `ITAM_Common_flows.md`.
10. **Transfer orders move by task completion, not by setting a stage.** The stage field is read-only workflow; the flows start from business rules, line tasks are closed in the UI, the Ship task makes the platform create the shipment, and Receive moves the asset. Writing stages directly leaves open tasks behind the stage. Verified on rlwap4 on 2026-10-27; see the transfer order section of `ITAM_Common_flows.md` and `../tables/HAM_Stockroom_and_Transfer.md`.

11. **HAM workflows were walked on rlwap4 to completion where possible** (2026-10-27), see `HAM_stage_ladders.md`. Findings that change earlier statements: RMA request `state` is 1 open, 2 completed, 3 cancelled (read from `HAMRMAUtils`); a reclamation insert starts three flows (Hardware, Software, common) and the `requested_by` field is a choice, not a user; the loaner order is created by its record producer and its Prepare task appears only when `start_date` minus `lead_time` has been reached; extension and buyout confirmation tasks cannot close until the platform-created purchase order is Received; Close-style UI actions read the saved record, so fields are saved with Update before Close.
12. **Catalog flows are moved by Procurement.** Hardware Stock Order and Hardware Asset Refresh Order reach Fulfillment after the request approval and wait on `sourced`; the Source Request page on the platform-made catalog task sets it (it needs a vendor catalog item for the model), then Order and Receive on the purchase order set `received`, create the assets and, for a refresh order, the refresh lines. Standard Hardware Asset Request and Zero touch request have no bound catalog item or flow on rlwap4.

13. **HAM agentic workflows start from record changes or the Now Assist panel** (`HAM_AI_agents.md`). Assigning a troubleshoot or repair task to a user starts the "Help repair hardware assets" use case within seconds (trigger "Resolve troubleshooting task" / "Resolve repair task"); on the target instance the first agent step returned "Task is not assigned" although the task was assigned, so no run got past routing. The sourcing trigger is inactive, and nothing had ever run on the instance before 2026-10-27.

## Method caveat

Flow Designer stores older flows in v1 tables (`sys_hub_trigger_instance`, `sys_hub_action_instance`, `sys_hub_flow_logic`) and newer ones in `_v2` tables. The first trigger pass read only `_v2` and missed most starters. Step inputs are gzip-compressed JSON; where an agent did not decode them, wait and branch conditions are `UNVERIFIED`. Trigger rows also exist for older versions of the same flow, so a flow can show duplicate triggers.

## Still open

- Decision table contents (HAM lists 11 IDs) were read as defaults only.
- Starters not found: Enterprise Recall Flow, Common lease expiration start, callers of the loader subflows.
- The two lowercase SAM "Software asset reclamation (line) flow" flows have no readable steps.
- Step-level conditions for flows stored in v1 tables.
