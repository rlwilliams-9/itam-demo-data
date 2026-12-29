# HAM Stage Ladders (what it takes to reach each stage)

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_hamp 15.0.0, sn_itam_common 15.0.0 on one lab instance; 15.2.0 and 15.1.4 when last read on the other | Verified: 2026-11-19 (patch 5b, for the sections listed under "Patch 5b status"; the rest was walked on patch 5a on 2026-10-27 and is marked "Not re-verified on patch 5b")

> **Patch 5b status (2026-11-19).** Driven end to end on patch 5b (2026-11-17 to 19) or re-read on it: Driver rules; Disposal (draft to completed, Documentation with the certificate); RMA (on-site, off-site, replace); Loaner (submit to completed, Reclaim); Reclamation by ship (to `pending_received`) and drop-off (to `closed_complete`); Lease (fresh contract, expiration, extend, buyout, return, settlement); Catalog flows (stock order by transfer to `in_transit`, the approval threshold, refresh order rung 0); both Procurement sections; Standard Hardware Asset Request; Stage names at a glance (re-read from `sys_choice`). **Not re-verified on patch 5b:** the effects of the disposal cancel paths (the Cancel action's condition was re-read), reclamation by pick-up and a ship reclaim past `pending_received`, the Refresh ladder after rung 0, and everything under "Not walked". Evidence (runs, records, reads): `reference/instance-notes/rlwap2_patch5b_reverification.md`.

Purpose: when a build is requested "at stage X", this doc says exactly which records to create and which UI actions to run, in order, to reach X. Nothing is seeded at a stage (CLAUDE.md, "Real flow only"): a record is created as a draft, and the platform's flows move it as tasks are closed. To reach a stage, run the ladder up to the row for that stage and stop.

How to read each ladder: **Step** = what a user does; **Result** = what the platform then shows (read back by REST after each step); **Needs** = fields the step requires, from the task handler or the form's own check (a missing one makes Close fail with a red banner and nothing changes).

Driver: `scripts/ui/ham-flow-ui.mjs` (attaches to the signed-in browser; `inspect`, `act`, `rowaction`, `attach`, `shot`). Seed scripts: `scripts/18-...`, `19-...` (server-side, run as background scripts).


How each flow starts and what its definition does (triggers, steps, generated records): `HAM_flows.md`. This doc is the user steps only.

## How to ask for a build at a stage

Request format: `Build a <workflow> at <stage>, <N> assets, <model / stockroom / user if it matters>, plus anything to leave open.` Example: "Build a disposal order in Transit, 3 Mac minis, Depart task left open."

What happens, in order:

1. The draft is created: by seed script (disposal, RMA, reclamation), by the catalog form (loaner, stock order, refresh order), or by the contract link (lease).
2. The ladder is run one UI step at a time through the drivers in `scripts/ui/`, reading each result back by REST.
3. The run stops after the row that reaches the requested stage. No stage, task, shipment or asset move is ever written directly.

Use the stage names in "Stage names at a glance" at the end of this doc. Prerequisites: the signed-in headed browser with its debug port (`reference/instance-notes/rlwap4_browser_validation.md`) and the Now Assist panel preflight. Flow steps can lag one to three minutes while the flow retries on a mutex; read the stage again before concluding it is stuck.

Cannot be built on rlwap4: Zero touch request (no catalog item or flow), Consume sourcing, disposal cancel at Confirmation or later (see "Not walked"). For a stage not in this doc, walk it in the browser first and add the ladder here.

> **Brazil status (2026-12-29).** Reclamation (all three methods to `closed_complete`), Lease (extend, buyout, return with settlement), Loaner, RMA (on-site, off-site repair, off-site replace), Disposal (to completed) and Repair were driven end to end on rlwbz1 (Brazil patch 2) and match these ladders. Differences: `reference/instance-notes/rlwbz1_brazil_patch2_validation.md`, section 8.

## Driver rules learned (apply to every ladder)

- **The Close Task button has a different id per task table** (same on Australia patch 5b and Brazil patch 2): `#close_task` on disposal and reclamation tasks, `#close_asset_rma_task` on RMA tasks, `#asset_close_task` on loaner, lease, repair, pick and other asset tasks. A wrong id times out after 30 seconds; nothing is saved.

- **Save, then close.** Close-style UI actions read the saved record, not the unsaved form. Set the fields, click Update (`#sysverb_update`), then click the close button. Setting fields and clicking Close in one go fails with "mandatory fields are not filled in" even when the form shows the values.
- **Set fields one at a time** with `g_form.setValue` and a pause (the driver does this). Some fields are filled by client scripts (the RMA task stockroom defaults to the asset's own stockroom; setting a different one was discarded).
- **Dot-walked fields work.** On disposal tasks the vendor, scheduled date and so on live on the order and are set as `hardware_disposal.<field>`.
- **List actions** ("Actions on selected rows...") are driven by ticking the list's select-all box and choosing the entry by label (`rowaction`). The checkbox input sits hidden under a styled label: click the label (`label[for=<checkbox id>]`); checking the input itself can leave it unticked (rlwap2, 2026-11-19).
- **Attachments** go on through the form's paper-clip (`attach`); the flow copies them where it needs them.
- Dates entered in the UI are in the user's time zone (stored UTC): 09:00 Pacific showed as 16:00 in REST.
- Task numbers: read them from the task table after each step, do not predict them.
- **Open records by sys_id, not by number.** Record numbers can repeat on an instance: the reference instance has duplicates in disposal tasks, `sc_task`, `sc_req_item`, `proc_po`, RMA tasks and lines, transfer order line tasks and reclamation candidates, from old base data with a number counter behind it (see the disposal section). Every driver takes `sys_id:<id>` where it takes a number (`ham-flow-ui`, `ham-procurement-ui`, `transfer-order-ui`, `ham-sourcing-ui`, `ham-loaner-ui`), and waits until the form shows that exact record before acting. The ITAM Demo Builder recipes pass sys_id everywhere (2026-11-19).
- **A refused click still "works" in the browser.** A business rule can put the record back and show an error on the form; `ham-flow-ui act` reads those errors and fails.
- **A form can reload itself while it is opened or filled** (an onChange script, a late redirect); Playwright then throws "Frame was detached" or "Execution context was destroyed" (seen 2026-11-20 on the RMA ship task). Nothing is saved before the committing action, so `ham-flow-ui` opens the form again and refills it, up to 3 attempts (`FLOW_UI_ATTEMPTS`). It never retries once the click, list action or upload has started, because that may have been saved: it fails with a clear message, and the engine's `done_if` decides on resume whether the action took.

**Shipments are always platform-made.** Closing the ship-type task in disposal (Schedule/Depart), RMA (Shipment), reclamation (Ship) and lease return (Shipment) each created a `sn_itam_common_shipment` row, linked to the asset and the line, stage In Transit then Delivered when the receiving step closed. Never insert shipments.

## Disposal (`sn_hamp_hardware_disposal`, tasks in `sn_hamp_hw_asset_disposal_task`)

Seed: `scripts/18-disposal-order.server.js`. Insert the order (stockroom, location and assigned_to are mandatory) and then one `sn_hamp_m2m_hw_asset_disposal` row per planned asset. The platform trigger (any insert) starts the flow, which creates the Verify task. Built walk: `HWDIS0001001`, three In-stock Mac minis (`ITD-HW-000075` to `077`).

| # | Order stage reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 0 | Draft | Insert order + planned assets (script) | stockroom, location, assigned_to | Order `draft`; task `verify` (HWDISTASK, state Open) created by the flow; planned assets stage `draft` |
| 1 | Scheduling (`scheduled`) | On the Verify task: select all planned assets, list action **Verify**; then **Close task** | All assets verified (Close with none verified does nothing) | Planned assets stage `verified`; Verify closed; `schedule` task created |
| 2 | Transit (`in_transit`) | On the Schedule task set vendor, vendor order ID, pickup contact, scheduled date (on the order: `hardware_disposal.*`), Update, then **Close task** | none enforced beyond the form | Order gets vendor, vendor order id, scheduled date; `depart` task created |
| 3 | Confirmation (`pending_certificate`) | On the Depart task: select all assets, list action **Depart**; **Close task** | assets departed | Assets leave the stockroom: `install_status` 9, substatus `pending_disposal`, stockroom emptied; `confirm` task created |
| 4 | Documentation (`documentation`) | Close the Vendor Confirmation task (no fields) | none | `documentation` task created; order `certificate_of_disposal` = N |
| 5 | Completed (`completed`) | On the Documentation task: attach the certificate PDF (paper-clip; `ham-flow-ui.mjs attach <task> "scripts/ui/fixtures/Certificate of Disposal.pdf"`, the workshop kit's TruCycle certificate), select all assets, list action **Dispose**, set `hardware_disposal.certificate_of_disposal` to Yes, **Close task** | **an attachment on the Documentation task and certificate Yes, both required** | Assets `install_status` 7 (Retired), substatus `disposed`; the attachment is copied from the task to the order; order `completed`, certificate Y |

**Trap: task numbers repeat, so open task forms by sys_id.** On rlwap2 (2026-11-19), base-data order `HWDIS0001000` (2023) holds `HWDISTASK0001027` to `HWDISTASK0001031`, and the disposal task number counter is behind it, so new tasks get the same numbers. A form opened by number (`ham-flow-ui.mjs ... <number>`) can land on the old, closed task: the Close button is missing, and an Update saves nothing. A count of duplicate numbers found repeats in 12 disposal task groups and in `sc_task`, `sc_req_item`, `proc_po`, RMA tasks and lines, transfer order line tasks and reclamation candidates (old ranges; new records there were past the old numbers on that date). Pass `sys_id:<id>` to `ham-flow-ui.mjs`. The driver also now waits until the form shows that exact record before it acts.

**Trap: Close task on the Documentation task needs an attachment.** The business rule "Check disposal task completion" (before update, on a state change) calls `HampHWDisposalUtils.checkTaskCompletion`. For the `documentation` task it refuses unless the task has an attachment and the order's `certificate_of_disposal` is Yes: "To complete the task, please add disposal report/certificate of data destruction as an attachment and update Certificate of disposal attribute value to Yes." The state is put back to Open and the error shows on the form; the order stays at Documentation. Read on rlwap2 (Australia patch 5b) on 2026-11-19, after a run that set the certificate without an attachment stalled there. The same rule also refuses: Verify with no asset verified; Schedule or Depart with vendor, scheduled date, vendor order ID or pickup contact empty; Depart with verified assets not departed. Vendor Confirmation has no check.

Stage names (sys_choice on the order): Draft, Scheduling, Transit, Confirmation, Documentation, Completed, Cancelled. Task `task_name` values: verify, schedule, depart, confirm, documentation. Task states: 1 Open, 2 Work in progress, 3 Closed complete, 4 Closed incomplete.

To stop at a stage, stop after the row above it; for example "order in Transit" means stop after step 2 (the Depart task is open).

### Disposal cancel paths (walked 2026-10-27, `scripts/29-disposal-cancel-orders.server.js`)

> **Not re-verified on patch 5b:** the cancel effects below were walked on patch 5a. On patch 5b (2026-11-19) only the order Cancel action's condition was re-read: stage `draft`, `scheduled` or `in_transit`, as below.

Two cancel actions exist on the disposal records (read from `sys_ui_action`, then used in the UI):

- **Order Cancel** (form button `#cancel_disposal`, `sn_hamp_hardware_disposal`): shown only while the order stage is `draft`, `scheduled` or `in_transit`. It is not offered at Confirmation, Documentation or Completed.
- **Planned asset Cancel** (list action "Cancel" on the planned assets, `sn_hamp_m2m_hw_asset_disposal`): offered when the planned asset is `draft`, `verified` or `in_transit` (always for `ham_admin`, unless the order is cancelled). Tick one row and pick the action; `ROW_MATCH=<text> ham-flow-ui.mjs rowaction ...` does that.

| Walk | Order | Steps | Result |
|---|---|---|---|
| A: cancel at Draft | `HWDIS0001002` (`ITD-HW-000082`) | Order **Cancel** | Order `cancelled` immediately; planned asset `cancelled`; the open Verify task closed incomplete (state 4, inactive); the asset was never touched, still In stock / `available` |
| B: cancel at Scheduling | `HWDIS0001003` (`ITD-HW-000083`) | Verify (list action, close task), then order **Cancel** | The open Schedule task closed incomplete at once, but the order stayed `scheduled` and the planned asset `verified` for about two minutes (the flow cancels on a retry), then both went to `cancelled` |
| C: cancel at Transit | `HWDIS0001004` (`ITD-HW-000084`, `ITD-HW-000078`) | Verify, Schedule (vendor, vendor order id, date; order to `in_transit`), planned asset **Cancel** on `ITD-HW-000078`, then order **Cancel** | Asset Cancel set only that planned asset to `cancelled`; the order stayed `in_transit` with the Depart task open. Order Cancel closed the Depart task incomplete at once; the order and the remaining verified planned asset (`ITD-HW-000084`) went to `cancelled` about one minute later (flow retry on a mutex, as in B) |

Platform behaviour found (code read: `HampHWDisposalUtils`, rules "Cancel planned assets", "Revert on cancellation or deletion"):

- **Cancelling does not reset the asset's substatus.** Verify moves the asset to substatus `pending_disposal`; cancel only clears the asset's disposal fields (`disposal_order_number`, vendor, vendor order id, disposal date, retired). After B and C the assets (`ITD-HW-000083`, `084`, `078`) were still In stock / `pending_disposal` with no disposal order. Only A, cancelled before any verify, stayed `available`. No script here resets it (substatus is platform-set).
- **The Depart task cannot close while verified assets remain**: the message is "Depart or cancel the remaining N verified planned assets to close the task". Cancelling assets is the way out of that state. On a successful Depart, planned assets still in `draft` become `auto_cancelled`.
- Cancelling an order closes every open task as incomplete (state 4, inactive).
- Stage names for planned assets include `draft`, `verified`, `in_transit`, `pending_certificate`, `completed`, `cancelled`, `auto_cancelled` and `already_disposed`.

## RMA (`sn_hamp_rma_request`, `sn_hamp_rma_request_line`, tasks in `sn_hamp_asset_rma_task`)

Seed: `scripts/19-rma-request.server.js`. Insert the request, then one line per asset (`rma_request`, `asset`, `quantity`), as the record producer does. The request business rule starts the Asset RMA Flow, which creates one **assessment** task per line; the line insert sets the asset's `process_table`/`process_id` and the line stage `assess`. Built walk: `RMAO0001001` with three lines covering the three paths. Do not run the demo "Delete RMA" subflow, it deletes `RMAO0001001`.

Request `state`: 1 Open, 2 Completed, 3 Cancelled (set by the platform from the line stages). Line stages seen: `assess`, `repair`, `ship`, `vendor_confirmation`, `receive`, `completed`, `cancelled`.

| # | Line stage reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 0 | `assess` | Insert request and lines (script) | | Request `open`, state 1; one assessment task per line |
| 1a | `repair` (on-site) | Assessment task: set RMA action = On-site and vendor, Update, **Close Task** | asset, stockroom (defaults to the asset's), vendor, rma_action | Asset becomes In stock / Pending repair in that stockroom; line gets vendor, stockroom, action; `onsite_repair` task created |
| 1b | `ship` (off-site) | Same with RMA action = Off-site | same | `shipment` task created |
| 2a | `completed` (on-site) | Repair task: set vendor RMA number, Repair confirmation = Yes, Update, **Close Task** | vendor_rma_number when repaired; "No" requires an action change to off-site | Asset In stock / Available, process fields cleared; line `completed` |
| 2b | `vendor_confirmation` (off-site) | Shipment task: vendor RMA number, tracking number, ship date, Update, **Close Task** | asset, vendor_rma_number, ship_date | Asset In transit (location cleared); line gets tracking, ship date; `vendor_rma_decision` task created |
| 3 | `receive` | Vendor decision task: Vendor action = Repair or Replace, Update, **Close Task** | vendor_action | `receive` task created, and a second shipment for the return leg (the replacement asset on Replace). It has no tracking number unless Vendor tracking number is filled in |
| 4 | `completed` | Receive task: Asset received = Yes (replace also needs the replacement asset on the Receive tab), Update, **Close Task** | asset_received; replacement_asset for Replace (In stock, Available, no parent) | Repair: asset In stock / Available, back in the stockroom. Replace: asset Retired (`install_status` 7) substatus `vendor_credit`, replacement asset acquisition method `rma_replacement`; line `completed` |
| 5 | Request `completed`, state 2 | Automatic when every line is completed or cancelled | | Request stage `completed` |

Stored values for the task fields (read from `sys_choice` on rlwap4, 2026-11-17; see `../tables/HAM_RMA_and_Disposal.md`): RMA action `onsite` / `offsite`; Repair confirmation `Y` / `N`; Vendor action `repair` / `replace`; Asset received `Y` / `N`.

Request stays state 1 / `open` while any line is open. A request cannot be cancelled once an assessment task is closed on any line (HAMRMAUtils).

## Loaner (`sn_hamp_loaner_asset_order`, tasks in `sn_hamp_loaner_asset_task`)

Seed: `scripts/20-loaner-assets.server.js` flags two stocked assets `asset_function = loaner` (a user edit on the asset form; without a loaner asset in the model and location the request is waitlisted). The order itself is created the way a user does it, by submitting the catalog record producer **Loaner Asset Request** (`sc_cat_item_producer` `255e97b1736610107e88ef66fbf6a7e3`, classic URL `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=<id>`). Its variables are set with `g_form.setValue` in the item's own frame (`location`, `model`, `start_date`, `return_date`, `justification`; `requested_for` defaults to the signed-in user) and **Submit** (`#submit_button`) is clicked. Do not insert into the order table: `start_date`, `return_date` and `lead_time` are read-only there and the producer script sets `state` 0 and the waitlist flag. Built walk: `LAO0001001` (start +3 days, left waiting) and `LAO0001002` (start +2 days, walked to Completed).

The flow waits until `start_date` minus `lead_time` (default 2 days) before it creates the Prepare task. So **the start date decides whether the Prepare task exists now**: start more than lead-time days away leaves the order at stage `new` with no task (the flow is waiting, state 0); start within lead time creates the task at once.

| # | Order stage reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 0a | `new` | Submit the producer (on the Service Portal where the classic form redirects; the driver does this itself) with a start date more than 2 days out | location, model (loaner asset must exist), start, return, justification | Order `new`, state 0, no task yet |
| 0b | `prepare` | Submit with start date within 2 days (for example today + 2) | same | Order `prepare`, state 1, `prepare` task created |
| 1 | `prepare` (asset chosen) | On the Prepare task set `loaner_order.asset` (dot-walked), Update, **Close Task** (`#asset_close_task`) | asset (Close fails with "mandatory fields: Asset") | Asset `pending_install`, `reserved_for` the requester, `process_table` = the order; `deploy` task created; order still `prepare` |
| 2 | `deployed` (state 2) | Close the Deploy task (no fields) | none | Order `deployed`; asset In use (`install_status` 1), assigned to requester, stockroom emptied |
| 3 | `completed` (state 3) | On the order click **Reclaim** (visible only while `deployed`); in the dialog set Asset returned = Yes, Asset functional, Stockroom (type slowly and click the suggestion), Returned on, **OK** | stockroom; returned date must not be in the future (today's date was rejected, yesterday's accepted) | `reclaim` task created and closed by the platform; order `completed`, `asset_returned` Y; asset back In stock / Available in the chosen stockroom, assignment and process cleared |

### Driving the loaner ladder (walked again 2026-11-17 on rlwap4, Australia patch 5b)

Driver: `scripts/ui/ham-loaner-ui.mjs` (`inspect`, `submit`, `reclaim-inspect`, `reclaim`; `DRY_RUN` on by default), plus `scripts/ui/ham-flow-ui.mjs act` for the two tasks. Built walk: `LAO0001003` (start +2 days, return +7) submitted, prepared with `ITD-HW-000064`, deployed and reclaimed to Completed in one sitting. Steps and what was read back:

| # | Step | Driver call | Read back on the target instance |
|---|---|---|---|
| 0b | Submit the producer | `ham-loaner-ui.mjs submit <producer> <location> <model> <start> <return> <justification>` | Info message "Your Loaner Request LAO... for <model> model is successfully submitted." on catalog home (the producer's `redirect_url` is `catalog_home`); order `prepare`, Prepare task created at once. The driver reads the number from that message and prints `ordered: <LAO> <sys_id>` |
| 1 | Prepare task | `ham-flow-ui.mjs act sn_hamp_loaner_asset_task <AT> "#sysverb_update" loaner_order.asset=<asset sys_id>`, then `act ... "#asset_close_task"` | Asset In stock / `pending_install`, `reserved_for` the requester; `deploy` task created |
| 2 | Deploy task | `ham-flow-ui.mjs act sn_hamp_loaner_asset_task <AT> "#asset_close_task"` (the Deploy task's button is also `#asset_close_task`) | Order `deployed`, state 2; asset `install_status` 1, assigned to the requester, stockroom empty |
| 3 | Reclaim | `ham-loaner-ui.mjs reclaim <LAO> <stockroom name> <returned on> functional` | Order `completed`, state 3, `asset_returned` Y, `returned_on` set; a `reclaim` task created and closed by the platform; asset In stock / `available` in the chosen stockroom, assignment, reservation and process cleared |

**Producer variables** (variable set on the item, read on rlwap4): `request_type` (default `for_me`), `requested_for` (sys_user), `location` (cmn_location, mandatory), `model` (cmdb_model, mandatory; qualifier `HampLoanerUtils.getModelsWithLoanerAssets(location)`, so set location first), `start_date` and `return_date` (Date, mandatory, typed in the user's date format), `justification` (multi-line, mandatory), and `lead_time` on the item itself (default 2). Trap: on the first, slow load of the item the form's onLoad can clear `location` and `model` just set (seen once); the driver polls each value until it holds.

**Reclaim dialog:** the Reclaim button is UI action `early_return` (shown while `stage` is `deployed` and no reclaim task exists). It opens the UI page `early_return_loaner_asset` in a GlideModal in the order frame. Controls: `select#assetreturned` (`N` default, `Y`), `select#isassetfunctional` (`''`, `Y`, `N`; OK refuses None), the stockroom reference (hidden `#stockroom`, typed into `#sys_display.stockroom` with the suggestion clicked), `#returned_on` (user date format), `#ok_button`, Cancel. Hidden `#actual_stockroom` holds the asset's last stockroom; choosing another one shows a warning, not an error. The page's processing script rejects a returned date in the future and otherwise calls `HampLoanerUtils.earlyReturnLoanerAsset(order, asset, returned_on, stockroom, functional)`. Returned on = yesterday was accepted again.

`LAO0001001` from the 2026-10-27 walk is no longer at New: the flow created its Prepare task once the start date came within lead time, and it holds `ITD-HW-000065` reserved (read 2026-11-17).

Without the Reclaim button the flow also reclaims on its own: it waits until 2 days before the return date (or `asset_returned` = Y), sends a reminder, then creates the reclaim task. Cancel is available only in `new` and `prepare`.

## Reclamation (`asset_reclamation_request`, lines `sn_hamp_asset_reclaim_line`, tasks `sn_hamp_asset_reclaim_task`)

> Patch 5b: ship (to `pending_received`) and drop-off (to `closed_complete`) were driven on 2026-11-17 and the line stages re-read. **Not re-verified on patch 5b:** pick-up, and a ship reclaim past `pending_received`.

Seed: `scripts/21-reclamation-request.server.js` (one request, two assigned assets) and `scripts/22-shipping-carriers.server.js` (the Ship task's Shipping carrier is mandatory and the target instance had no carriers; UPS and FedEx added as reference data). There is no catalog item for this one; a user creates the request on its form. **`requested_by` is a choice** (`asset_manager`, `manager`, `user`), not a user: the rule "Validate Asset Reclamation Request" aborts the insert (null sys_id, nothing created) if it is wrong. With `requested_by = asset_manager`, `requested_for` and `reclaim_date` and `reclaim_method` (`ship`, `drop_off`, `pick_up`) are required; for `user` and `manager` the assets must be assigned to `requested_for`. Built walk: `ARR0001003` (numbers 1001 and 1002 were burned by the aborted attempts), two assets (`ITD-HW-000011`, `012`), method Ship.

One insert starts three flows (Hardware, Software and common Asset Reclamation Flow, all visible in `sys_flow_context`; `flow_context` on the request holds the three ids as JSON). The hardware request flow creates one line per asset; each line insert starts the Reclamation Line Flow, which creates the first task for the method (ship, drop off or pick up). Request `state`: 1 Open, 2 In progress, 3 Closed.

| # | Line stage reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 0 | `ready` | Insert request (script) | requested_by, requested_for, assets, reclaim_date, reclaim_method | Request state 1; one line per asset (`ready`); one `ship` task per line ("Schedule shipment"); assets untouched |
| 1 | `pending_received` | Ship task: set Stockroom (`return_stockroom`), Shipping carrier, Tracking number, Ship date, Update, **Close Task** | all four (red asterisks) | The platform creates the shipment (`SHP...`, stage In Transit, linked to the asset and the line); `receive` task created; request state 2 |
| 2 | `pending_evaluation` | Receive task: tick Is asset reclaimed, Update, **Close Task** | `is_reclaimed` | Asset: `install_status` 6 (In stock), substatus `pending_repair`, in the return stockroom, `assigned_to` cleared; `evaluate` task created |
| 3 | `closed_complete` | Evaluate task: Evaluation status = `redeployable`, `needs_repair` or `dispose`, Update, **Close Task** | evaluation_status | `redeployable`: asset In stock / Available. `dispose`: In stock / `pending_disposal`. Line `closed_complete` and request state 3 follow |

Timing: after the last task closes the line can sit at `pending_evaluation` for a minute or two while the flow engine retries on a lock ("Failed to get mutex ... scheduling retry"); read the stage again before concluding it is stuck. ### Reclamation by drop-off and by pick-up (walked 2026-10-27, `scripts/28-reclamation-dropoff-pickup.server.js`)

Built: `ARR0001004` (drop_off, `ITD-HW-000013`, line `HARRL0001003`) and `ARR0001005` (pick_up, `ITD-HW-000014`, line `HARRL0001004`). The method only changes the first task; the line then follows the same Receive and Evaluate steps as Ship. **No shipment is created for either method** (checked: `sn_itam_common_shipment` had no new rows), so the stage `pending_received` is reached without one.

| # | Line stage reached | Drop-off (first task `drop_off`, "Schedule drop off") | Pick-up (first task `pick_up`, "Schedule pickup") |
|---|---|---|---|
| 0 | `ready` | task open, no fields filled | task open, no fields filled |
| 1 | `pending_received` | set **Return stockroom** (`return_stockroom`), Update, **Close Task**. Walked with San Diego North - Pickup/Dropoff | set `vendor`, `vendor_order_id`, `scheduled_date`, `pickup_contact` (text) and `return_stockroom`, Update, **Close Task**. Walked with a vendor, `PICKUP-ARR0001005`, 2026-10-28 09:00, Amelia Caputo, San Diego South Warehouse |
| 2 | `pending_evaluation` | Receive task: set **`is_reclaimed`** (a field on the task itself; `asset_reclaim_line.is_reclaimed` is wrong and the Close fails with "The 'Is asset reclaimed?' field needs to be checked"), Update, **Close Task** | same |
| 3 | `closed_complete` | Evaluate task: `evaluation_status` = `redeployable` | `evaluation_status` = `needs_repair` |

Results read back: after Receive the asset is In stock (6), substatus `pending_repair`, in the return stockroom, `assigned_to` cleared (same as Ship). Evaluate `redeployable` set the drop-off asset to In stock / `available`; the pick-up asset stayed `pending_repair` after `needs_repair`. The drop-off request closed (state 3); the pick-up line lagged at `pending_evaluation` for under two minutes after Evaluate closed (flow retry), then went to `closed_complete` and `ARR0001005` to state 3. Final: `ITD-HW-000013` In stock / `available` in San Diego North - Pickup/Dropoff; `ITD-HW-000014` In stock / `pending_repair` in San Diego South Warehouse.

## Repair (`sn_itam_common_repair_order`, lines `sn_itam_common_repair_orderline`, tasks `sn_itam_common_troubleshoot_task`, `sn_itam_common_repair_task`, `sn_itam_common_evaluate_task`)

Walked end to end on rlwbz1 (Brazil patch 2, sn_itam_common 16.0.0, 2026-12-29) with one laptop, as admin. On rlwap4 only rungs 0 and 1 were walked (2026-10-27).

**The asset must qualify first:** In stock, substate Defective or Pending repair, in the stockroom named on the order, no parent asset, not in another process. Otherwise the Assets field does not offer it. A spare laptop can be set to Pending repair on its asset form.

| # | Line stage reached | Step (UI) | Result |
|---|---|---|---|
| 0 | `troubleshoot` | Catalog item **Asset Repair** (record producer): Stockroom, Asset(s), Submit | Order state 1, stage `draft`; one line per asset; one troubleshoot task with **no assignee** |
| 1 | `troubleshoot` | Troubleshoot task: set Assigned to, Update | Starts the repair agent when the assignee can use it (`HAM_AI_agents.md`) |
| 2 | `repair` | Troubleshoot task: result Repairable, issue and work notes, **Close Task**. Or answer the agent in the Otto panel; it closes the task | Order state 2, stage `inprogress`; repair task created with the **same assignee** and issue, which starts the agent again |
| 3 | `evaluate` | Repair task: result Repaired and work notes, **Close Task**. Or answer the agent | Asset substate Pending evaluation; evaluation task created, same assignee, no agent |
| 4 | `completed` | Evaluation task: result, Update; then a work note and **Close Task** together | Line and order `completed`, state 3. To be disposed: asset Pending disposal. Redeployable: asset Available (read from the code, not walked) |

Only the agent route was walked for rungs 2 and 3; closing those two tasks by hand is read from the form messages (result and work notes required).

**Traps**

- **Close Task needs a work note typed in the same action.** A note saved earlier with Update does not count: "Enter the worknotes to close the task".
- Unrepairable or Redeployable at rung 2 skips the repair task (flow read, not walked).
- An open Otto panel covers the form buttons in a narrow window; close it before driving the form.

## Lease (`ast_contract` model Lease, lines `clm_m2m_contract_asset`, tasks `sn_hamp_contract_asset_task`)

Seed: `scripts/126-lease-contract.server.js` makes a fresh Lease contract per build (contract number and covered assets are settings), because a contract that already went through lease planning can never start it again. The October walk used `ITD-CTR-LSE-001` = `CNTR0010004` from `scripts/08-hardware-contracts.mjs`, which is now used up. Nothing to insert: the process is started by a user clicking a **form link** (not a button) and the platform writes everything else. The flow only runs for an `active` Lease-model contract with covered assets, a contract administrator, `substate` not already `expiring`, and no earlier lease planning (the link is hidden otherwise, which is why a contract that already went through it cannot be started again).

**Trap where Contracts Core is installed (seen on rlwbz1, Brazil patch 2, 2026-12-29):** Begin lease expiration process and closing the Extension Confirmation task show a red error, "Read operation on table 'sn_cm_core_contract_request_m2m_contract_repository' from scope 'Hardware Asset Management' was denied". The step still takes effect. Read the record back instead of clicking again.

### Fresh lease contract per build (walked 2026-11-17 on rlwap4, Australia patch 5b)

| # | Step | How | Read back on the target instance |
|---|---|---|---|
| a | Seed the contract as a draft | `126-lease-contract.server.js` (`CONTRACT_NUMBER`, `TAGS`, start and end as day offsets) | `ITD-CTR-LSE-003` = `CNTR0010013`, `draft` / `awaiting_review`, 3 coverage rows (`ITD-HW-000049` to `051`) |
| b | Submit For Review | `ham-flow-ui.mjs act ast_contract <CNTR> "#submit_for_review"` (button id on the draft form) | substate `under_review`; one `sysapproval_approver` row for the approver (Beth Anglin), `requested` |
| c | Approve | `ham-flow-ui.mjs act sysapproval_approver sys_id:<approval> "#approve"` (as admin) | contract `active`, substate cleared; `lease_expiration_date` = `ends`; every covered asset gets `lease_contract`, `lease_expiration_date` and `lease_term_months` |
| d | Begin lease expiration process | `ham-flow-ui.mjs act ast_contract <CNTR> "Begin lease expiration process"` (form link, clicked by text) | substate `expiring`, `flow_context` set; one `lease_planning` task per asset, assigned to the contract administrator; every contract-asset row at `lease_planning` |

Dates: the default lease started 100 days before the run and ends 30 days after it (4 months), because the free demo assets were bought in August 2026 and a lease that began before the asset was bought looks wrong. The platform's check (`HAMContractManagementUtils.canBeginLeaseExpirationProcess`) has no end-date window: active, Lease model, covered assets, not already `expiring`, no earlier `lease_planning` task, not an EAM contract; Begin also needs a contract administrator.

Two levels: the contract (`substate`) and each covered asset (`stage` on the contract-asset row), which then runs its own flow depending on the lease action chosen. Contract `state` stays `active` and `substate` stays `expiring` while any asset is open; the contract was left `expiring` after the walk (the three walked assets completed, two stayed at planning). Once every asset is completed, `substate` is cleared (verified 2026-11-18, see "Extend and buyout through the engine").

| # | Step (UI) | Needs | Result |
|---|---|---|---|
| 0 | Contract form, related link **Begin lease expiration process** (the driver clicks it by link text) | contract admin set | Contract `substate` = `expiring`; every covered asset `stage` = `lease_planning`; one `lease_planning` task per asset ("Plan the leased asset action"), assigned to the contract administrator |
| 1 | Planning task: set **Lease action** (`extend`, `buyout` or `return`), Update, **Close Task** (`#asset_close_task`) | lease_action | The platform closes the planning task and starts the flow for that action (below). Assets left without an action stay at `lease_planning` with an open task |

**Extend** (`stage` path: `lease_extension` > `lease_extension_confirmation` > `completed`)
- Extension task: set `contract_asset.extension_start_date`, `extension_end_date`, `extension_cost`, Update, Close. The platform creates a purchase order (`PO...`, vendor = contract vendor, total = the extension cost, status `requested`) and the confirmation task.
- Confirmation task: set `contract_asset.extension_confirmation` = Y, Update, then Close **only after the PO is Received**: Close fails with "ensure that the purchase order PO... has a state of Received". Open the PO, click **Order**, then **Receive** (the lease receive action, id `lease_po_receive`). Then Close the confirmation task: asset row `stage` = `completed`.

**Buyout** (`lease_buyout` > `lease_buyout_confirmation` > `completed`): same pattern with `contract_asset.buyout_amount`, `buyout_date`, `buyout_confirmation` = Y, and its own PO (amount = buyout amount), Ordered and Received before the confirmation closes.

**Extend and buyout through the engine** (2026-11-18, rlwap2, Australia patch 5b, `ham-lease-expiry` 0.2.2; one extend and one buyout asset on a fresh contract, every step clicked in the classic UI):
- **Finding the PO.** The contract-asset row's `purchase_order` field stays **empty**. The PO is reached through the row's `po_line_item` (`proc_po_item`), then `proc_po_item.purchase_order`, which is what `sn_hamp.HAMLeaseContractExpirationUtils` reads. The PO also carries `contract` = the lease contract, and its short description is "Lease extension for Contract : <vendor contract>" (or the buyout equivalent). One PO per asset action was made here (`PO...17` extend, `PO...18` buyout), status `requested`. To read the PO from the line in one query: `proc_po` with `RLQUERYproc_po_item.purchase_order,>=1^sys_id=<po_line_item>^ENDRLQUERY`.
- **Order and Receive** worked as described: **Order** (`#order`) on the PO, then the lease **Receive** (`#lease_po_receive`) with no dialog. The PO goes to `received`.
- **Extend result.** The platform creates an **extension contract**: a new `ast_contract` with `vendor_contract` = `EXT_<original vendor contract>`, state `draft`, substate `approved`, starting on the extension start date and ending on the extension end date. The extended asset's `lease_contract` moves to it. The original contract-asset row is `completed`.
- **Buyout result.** The asset keeps `lease_contract` = the original contract, its `acquisition_method` becomes `purchase` and its `cost` becomes the buyout amount. The row is `completed`.
- **Contract after the last asset.** When every covered asset was completed, the original contract stayed `active` but its `substate` was **cleared** (no longer `expiring`). So "contract is expiring" holds only while an asset row is still open.
- The common-scope class (`sn_itam_common.AssetCommonLeaseContractExpirationUtils`) uses `cmn_`-prefixed fields (`cmn_extension_confirmation`, `cmn_buyout_date`, `cmn_po_line_item`). The HAM tasks use the HAM class with the unprefixed fields above.

**Return** (`lease_collection` > `lease_preparation` > `lease_shipment` > `lease_return_confirmation` > `completed`)
- Collection: set `leased_asset_collected` = Y and Update (this reveals the Stockroom field), set Stockroom, Close. Without the stockroom Close fails ("mandatory fields: Stockroom").
- Preparation: Close (no fields). Asset becomes In stock / `pending_transfer`.
- Shipment: Shipping carrier, Tracking number (`track_number`), Ship date, Update, Close. Asset becomes `install_status` 9 (Pending disposal state group).
- Return confirmation: set `contract_asset.return_confirmation` = Y and `contract_asset.lease_settlement` = N (Y adds a settlement task and PO), Update, Close: asset row `stage` = `completed`, the asset is Retired (`install_status` 7) with substate `lease_return`.
- **With settlement** (driven end to end 2026-11-19 on rlwap2, Australia patch 5b, `ham-lease-expiry` 0.3.0). On the Return confirmation task set `contract_asset.lease_settlement` = Y and `contract_asset.lease_settlement_amount` (currency) above zero, then Update and Close. Close refuses an amount of zero or less: "Settlement amount should be greater than zero." The asset is Retired / `lease_return` as without settlement. The platform then adds a **Lease Return Settlement** task (`lease_return_settlement`) and a purchase order: status `requested`, total = the settlement amount, short description "Lease settlement for Contract : <vendor contract>". As with extend and buyout, the PO is reached through the row's `po_line_item`.
  1. On the PO, click **Order** (`#order`), then the lease **Receive** (`#lease_po_receive`). The PO goes to `received`.
  2. Receiving the PO **closes the settlement task by itself**. It goes to state 3, with the work note "Task closed due to receiving of purchase order PO...", written by `HAMLeaseContractExpirationUtils.closeLeaseReturnSettlementTasks` through the PO line's `asset_task`. Do not close it by hand: its Close check only asks for the PO to be Received.
  3. The asset row reaches `completed`.

**Task names and values** (read on rlwap4, 2026-11-17, from `sys_choice` and `sys_ui_action`; not yet driven through the UI from these values):

| `sn_hamp_contract_asset_task.task_name` | Label | Path |
|---|---|---|
| `lease_planning` | Planning | all |
| `lease_extension` | Extension | Extend |
| `lease_extension_confirmation` | Extension Confirmation | Extend |
| `lease_buyout` | Buyout | Buyout |
| `lease_buyout_confirmation` | Buyout Confirmation | Buyout |
| `lease_collection` | Collection | Return |
| `lease_preparation` | Preparation | Return |
| `lease_shipment` | Shipment | Return |
| `lease_return_confirmation` | Return Confirmation | Return |
| `lease_return_settlement` | Lease Return Settlement | Return, only when `lease_settlement` = Y |

- The planning task's **Lease action** takes its list from `clm_m2m_contract_asset.lease_action`: `return`, `extend`, `buyout`.
- Task `state`: 1 Open, 2 Work in Progress, 3 Closed Complete.
- The purchase order's lease **Receive** (`lease_po_receive` on `proc_po`, sn_hamp; a second one, `common_lease_po_receive`, is in sn_itam_common) is a server-side action with no client script: clicking it calls `receiveLeasePO` and reloads the PO, with **no dialog**. Confirmed by the engine run of 2026-11-18 on the reference instance: clicking `#lease_po_receive` set the PO to `received`.

Built walk on `ITD-CTR-LSE-001`: `ITD-HW-000013` extended, `014` bought out, `018` returned, `016` and `017` left at planning.

## Catalog flows: Stock Order, Refresh Order (and the family)

The first four steps below were walked first and stopped at Fulfillment; the Procurement sourcing and the refresh line tasks were walked afterwards and are in the next two sections. What is verified up to Fulfillment:

1. Order from the catalog (open the item in the classic catalog view, set variables with `g_form.setValue`, click **Order Now**; for list collector variables such as the refresh order's Assets, click **Run filter**, select the options and click the move arrow, because `setValue` of ids is ignored until the options are loaded; the refresh order has its own driver and rung 0, see "Refresh order: placing it from the catalog" below). The RITM is created at stage `waiting_for_approval`, approval `not requested`, no flow context. Built: `RITM0010007` (Hardware Asset Refresh Order, single model Dell Pro 14, three aged Latitude 7450 assets), `RITM0010008` (Hardware Inventory Stock Order, three MacBook Air 13-inch M4 into Southern California Warehouse).
2. **Request approval: depends on the request total (`sc_request.price`), not on the requester's manager.** The request is approved by the platform's catalog request approval rules (`sysrule_approvals` on `sc_request`), not by a workflow (no `wf_context` on the request).
   - **Total over $1000** (rule "Catalog Request Approval > $1000", condition `price>1000`): the platform creates a **request-level approval** (`sysapproval_approver` on the REQ, state requested) for each member of the group **Catalog Request Approvers > $1000**. Open that record and click **Approve** (`#approve`). The RITM moves to `fulfillment` and the HAM flow starts (RITM `flow_context` set; refresh: Hardware Asset Refresh Flow; stock order: Hardware Stock Order Flow). The approver is the group member whatever the requester's manager is: the requester in every walk had no manager.
   - **Total $1000 or less** (rule "Catalog Request Default Approval", condition `price<=1000`, sets approval `approved`): **no approval record is created and this rung is skipped.** The request `approval` reads `approved` at once, and the RITM goes straight to `fulfillment` with the HAM flow already started (stock order: `flow_context` = Hardware Stock Order Flow) and the catalog task **Source Request Items** already open; the next rung is step 4 (sourcing). Step 1's `waiting_for_approval` is not seen. The RITM `approval` still reads `requested` (cosmetic, step 3).
   - Verified 2026-11-17 on Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026) by REST reads: a Hardware Inventory Stock Order for 1 unit ($800) took the second path; stock and refresh orders of $1400 to $4200, all placed by a requester with no manager, took the first. The order total is the model cost x quantity (stock order) or x number of assets (refresh order), so the quantity decides which path a demo gets.
   - The two rules were created by `glide.maint` and last updated in 2006 and 2007, which reads as platform baseline data, not a target-instance change. **UNVERIFIED** that the rule set and the $1000 threshold are the same on every instance, and that the group's membership (one active user on the target instance) is not a local change: check the rules and the group before relying on either path. The "> $1000" rule also names a single user, who did **not** get an approval row; why is **UNVERIFIED**. Other active rules on `sc_request`: "Catalog Request Approval for Sales" (requested-for department is Sales, its own approver group) and "Catalog Request Start Approval Process". The manager rules "Requestor's Manager Approves" and "Requested for Manager Approves" exist but are inactive. Record numbers and names: `../instance-notes/rlwap4_ham_baseline.md`, "Catalog request approval rules".
   - **Fresh Brazil patch 2 instance (2026-12-02):** the rules, the group and the workflow were all absent and the request never asked for an approval; the rules also only run when `glide.approval_engine.sc_request` is `approval_engine`. What was created and how it was verified: `../instance-notes/rlwbz1_brazil_patch2_first_build.md`, section 5. Check `sysrule_approvals` for these two rules and the group before relying on either path on any new instance.
3. The flow then logs "Skipping approvals due to invalid rule: ApprovesRejectsAny": its own "placeholder" approval is skipped by the platform, so no RITM approver is needed. The RITM `approval` field reads `requested` forever; that is cosmetic. Adding an approver on the RITM and approving it changes nothing for the flow (tested).
4. The flow now waits for `sc_req_item.sourced = true`, then `received = true`, then (refresh) for the items to be refreshed. Nothing in the HAM workspace or the classic RITM form offers a sourcing action. The platform had already created a catalog task **Source Request Items** on the request (parent = REQ, its `request_item` is empty, so a query by RITM misses it); sourcing is done from that task (next section).

**Trap: a model with no cost makes every order $0.** The order price is the model cost x quantity (or x assets). A model created by script 01 has cost 0 until script 06 runs, so its orders are approved at once and never show `waiting_for_approval` (rlwap2, 2026-11-20: three refresh orders at $0, all at `fulfillment`). Run script 06 first, or use a model costing over $1000 per order, when a demo needs the approval stage.

The refresh order's replacement assets are not "eligible for refresh" on the RITM (field `Eligible for refresh` = false for assets younger than the model's lifecycle), and the order was accepted anyway.

### Refresh order: placing it from the catalog (rung 0, walked 2026-11-17 on patch 5b)

Driver: `scripts/ui/ham-refresh-order-ui.mjs` (`inspect`, `order`; DRY_RUN on by default). Call:
`DRY_RUN=0 node scripts/ui/ham-refresh-order-ui.mjs order <cat item sys_id> <replacement model sys_id> <asset sys_id|tag> ...`
On success it prints `request: <REQ> <REQ sys_id>; stage <stage>` and then the stable line `ordered: <RITM number> <RITM sys_id>`. A re-run for an asset already on an open refresh order stops with "is not offered in Assets" (exit 1) and orders nothing (verified).

**Catalog item variables** (Hardware Asset Refresh Order, `sc_cat_item`, flow Hardware Asset Refresh Flow). Direct variables plus four variable sets; the ones a user fills for a single-model refresh are in bold:

| Variable (name) | Type | Set | Notes |
|---|---|---|---|
| **`type_of_refresh`** | Select box (5), mandatory | item | default `single_model`; `multi_model` switches to the Multi model set |
| `sn_hamp_process` | Select box (5) | item | default `sn_hamp_hw_refresh`; not shown to the user |
| `location` | Reference (8) `cmn_location` | item | default is the requester's location; left as is |
| **`replacement_model`** | Reference (8) `cmdb_hardware_product_model` | Single model (one-to-one) | qualifier `HAMAssetRefreshUtils.singleReplacementModelRefQual`: `status=In Production` (or CSDM Operational / In Use when CSDM is active) |
| **`assets`** | List collector (21), list table `alm_hardware` | Single model (one-to-one) | qualifier `HAMAssetRefreshUtils.refreshAssetsfilter`: no open refresh order on the asset (`refresh_request_line` empty or cancelled) |
| `multi_replacement_model`, `asset` | Reference (8) | Multi model (one-to-many, `multi_model_set`) | one row per aged asset; not walked |
| `sn_hamp_model`, `sn_hamp_quantity`, `sn_hamp_quantity_sourced` | Reference / Integer | HAM sourcing set (one-to-many, `sn_hamp_sourcing_set`) | filled by the platform after ordering (`updateRefreshSourcingSet`), not by the user |
| `sn_hamp_hw_asset_process` | Select box (5) | HAM process set | stored as `sn_hamp_hw_refresh` |

**Steps (classic catalog view `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=<item>`):**

1. Leave Type of refresh at Single model. Set Replacement model (`g_form.setValue` of the model sys_id is accepted and reads back with its display value).
2. Assets list collector: the slushbucket selects are `assets_select_0` (Available) and `assets_select_1` (Selected); **Run filter** is `#assets_run`; the add arrow is `#add_to_collection_button`. The collector opens with the condition **Eligible for refresh is true** and nothing loaded.
3. Click **Run filter**. Under the default condition the demo Latitude 7450s are **not offered**: `eligible_for_refresh` is false on them (a field the platform computes from the model lifecycle; do not write it). Delete the condition (its Delete button) and click **Run filter** again: 100 options loaded on rlwap4.
4. Select the aged asset in Available (option text is `<asset tag> - <model display name>`, value the `alm_hardware` sys_id), click the add arrow. `g_form.getValue('assets')` then reads the comma-separated sys_ids.
5. **Order Now** (`#order_now`). The browser goes to `com.glideapp.servicecatalog_checkout_view_v2.do?...&sysparm_sys_id=<REQ sys_id>&sysparm_new_request=true`.

**What the platform produces:** REQ and RITM (RITM stage `waiting_for_approval`, state Open, approval `not requested`, no `flow_context`); `price` = replacement model cost x number of assets; a **request-level approval** when the total is over $1000 (`sysapproval_approver` on the REQ, approver = member of the group Catalog Request Approvers > $1000, state `requested`; at $1000 or less there is none and the RITM goes straight to `fulfillment`, see step 2 above); and on each aged asset `alm_asset.refresh_request_line` = the RITM, set at order time by `HAMAssetRefreshUtils.processRefreshRitm`. The next rung is step 2 of the list above (approve the request approval).

**Finding the order again from its aged asset** (both verified on `RITM0010014`):

- `alm_asset.refresh_request_line` = RITM sys_id. Set while the order is open; it is cleared later for assets the order did not refresh (`processUnrefreshedAssets`) and was found empty on the completed order `RITM0010007`'s aged assets, so use it for open orders only.
- `sc_item_option_mtom` with `sc_item_option.item_option_new.name=assets^sc_item_option.valueLIKE<asset sys_id>` returns `request_item` (the RITM). Durable: the variable value keeps the comma-separated asset sys_ids for the life of the RITM.

**Finding the purchase order from the RITM:** `proc_po_item.request_line` = the RITM sys_id (verified on `POL0010010` / `RITM0010007`); `proc_po_item.purchase_order` is the `proc_po`. The PO line also carries `product_catalog` = the refresh catalog item and `model` = the replacement model.

**Traps:**

- `g_form.setValue('assets', <ids>)` is ignored until the options are loaded; select them in Available and use the add arrow.
- The Available list is capped at the first 100 matching rows (cap value seen on rlwap4; the property behind it is `UNVERIFIED`). An asset outside the first 100 is not offered when the condition is deleted. The driver therefore first narrows the condition to the order's assets (the collector's own filter, `assetsg_filter.setQuery(...)` then `assetsacRequest(null)`, as the condition builder does) and deletes the condition only as a fallback, with a visible Delete button (a hidden template row also has one; clicking the first match timed out on 2026-11-19 and 2026-11-20).
- **Eligible for refresh** is set by the weekly job "SAM - Calculate Asset Refresh Eligibility" (`SAMRefreshEligibityCalculator`): an asset whose model has a `useful_life` becomes eligible once its record's `sys_created_on` is older than that many months. The purchase date is not used, so an asset entered for a demo build is never eligible under the default condition (read 2026-11-20 on patch 5b).
- **Brazil patch 2 redirect (rlwbz1, 2026-12-02):** the classic URL above answered 302 to the Legacy Catalog portal, so the driver stops with `catalog item frame not found`, and the portal's Assets field offers only eligible assets (a build-created asset is never one). No workspace action starts a refresh either. Not seen on Brazil patch 1; cause `UNVERIFIED`. Evidence and options: `../instance-notes/rlwbz1_brazil_patch2_first_build.md`. **Walked 2026-12-02:** make one existing asset eligible by lowering its model's `useful_life` and running the job's Execute Now once (read which assets flip first), then `ham-refresh-order-ui.mjs order` in portal mode (asset tag typed into the Assets field, button **Submit**) reached RITM stage waiting for approval at $1,400 with the group approval open; recipe param `existing_aged_asset_tag`. The same order was then approved, sourced by purchase, ordered and received: the refresh line is created at stage `plan` on Brazil patch 2 (first stage `pick` on patch 5b) with the task "Prepare and stage asset for deployment".
- An asset already on an open refresh order is filtered out by the qualifier, so re-running the driver for the same asset stops at "not offered" instead of creating a duplicate order.
- The checkout page renders the order only on its first load; opened again it reads "Order: Empty". The driver reads the RITM from `sc_req_item.do?sysparm_query=request=<REQ sys_id>` instead.
- For this user the Next Experience shell route redirected to `navpage.do`; the driver opens the classic URL directly.

Built: `RITM0010014` / `REQ0010014` (1 x `ITD-HW-000002`, Latitude 7450 in use by Adela Cervantsz, replaced by Dell Pro 14; ordered as admin; request approval for Eric Schroeder, requested). Seen in the browser: RITM form at Waiting Approval with `ITD-HW-000002` in Selected; the approval form (screenshots `captures/ham-refresh-order-ritm.png`, `ham-refresh-order-approval.png`). The driver's last step (reading the RITM from its form after Order Now) was rewritten after this order and checked against `REQ0010014` read-only, not on a second live order.

Standard Hardware Asset Request and Zero touch request: **on the target instance no catalog item is bound to the Standard Hardware Asset Request flow, and there is no flow named Zero touch request** (only the draft Zero Touch Asset Refresh Flow exists), unlike rlwap2. These two cannot be started from a catalog order here; do not promise builds at any of their stages on this instance.

## Procurement: sourcing a catalog request and receiving the purchase order (walked 2026-10-27)

Driver: `scripts/ui/ham-procurement-ui.mjs` (`source`, `order`, `receive`). Seed: `scripts/23-vendor-catalog-items.server.js`.

Prerequisite (reference data): the **Purchase** button on the Source Request page stays disabled for a model with no `pc_vendor_cat_item` (vendor catalog item). The demo models had none, so script 23 adds one each for MacBook Air 13-inch (M4) (Apple, $1,200) and Dell Pro 14 (Dell Inc., $1,400); a model with no vendor entry can only be sourced by transfer or from stock.

| # | RITM stage / state reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 0 | Fulfillment (see above) | | request approval done | Catalog task `Source Request Items` on the REQ |
| 1 | `awaiting_delivery`, `sourced` = true | Open the task, click **Source Request** (opens `$source_request.do`), click **Purchase** on the model card, open the vendor picker (select2) and take the vendor, choose the destination stockroom if it is blank (refresh: type "Southern", Enter), **Submit** | vendor catalog item for the model | `proc_po` created (`PO...`, status `requested`, total = quantity x vendor price); `quantity_sourced` set. The page also offers **Transfer** (stock in other stockrooms; Dell Pro 14 showed 5) and **Consume** (local stock); only Purchase was walked |
| 2 | PO `ordered` | PO form, **Order** (`#order`) | | PO status `ordered` |
| 3 | `received` = true; stock order RITM `complete`, state 3 (Closed Complete) | PO form, **Receive** (`#receive`) opens "Receive Purchase Order"; click the icon next to Receiving Quantity ("Capture asset tags"), add one row per unit (asset tag, serial number is mandatory; each row locks when filled, insert the next), **Done**, **Submit** | a serial number per unit ("Mandatory field is missing for 3 items" otherwise) | PO `received`; one asset per unit created In stock (`install_status` 6) / Available, acquisition method `purchase`, in the receiving stockroom. Stock order: RITM completes; its flow context stays WAITING on its closing wait |

Built walk: `PO0010009` (3 MacBook Air 13-inch M4, assets `ITD-HW-000085` to `087`, Southern California Warehouse) completed `RITM0010008`. `PO0010010` (3 Dell Pro 14, assets `ITD-HW-000088` to `090`) started the refresh lines.

## Procurement by transfer: sourcing a stock order from another stockroom (walked 2026-10-27)

Drivers: `scripts/ui/ham-stock-order-ui.mjs` (`order`, DRY_RUN on by default), `scripts/ui/ham-procurement-ui.mjs transfer`, `scripts/ui/transfer-order-ui.mjs close|ship`. Prerequisite: distribution channel rows (`scripts/26-distribution-channels.server.js`; see `../tables/HAM_Stockroom_and_Transfer.md`). Built walk: `RITM0010013` (Hardware Inventory Stock Order, 2 x Mac mini (M4) into San Diego South Warehouse) sourced from Southern California Warehouse through `TO0010010`.

| # | Stage reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 1 | RITM `waiting_for_approval` | Order the catalog item (`ham-stock-order-ui.mjs order <item id> model=<sys_id> quantity=2 stockroom=<destination sys_id>`) | the three item variables | request approval for the Catalog Request Approvers > $1000 group when the total is over $1000; at $1000 or less none, and the RITM is already at `fulfillment` (skip row 2) |
| 2 | RITM `fulfillment` | Approve the request approval (`#approve`). Skipped when the request total is $1000 or less: the platform approves the request itself ("Catalog flows" step 2) | | catalog task `Source Request Items` |
| 3 | RITM `awaiting_delivery`, `sourced` = true; `alm_transfer_order` created in `draft` | Task, **Source Request**, **Transfer**, open **Select source stockroom** and take the one offered, **Submit** (`ham-procurement-ui.mjs transfer <SCTASK>`) | distribution channel rows: the dropdown listed exactly one source (Southern California Warehouse, 10 in stock), the channel of the destination. Destination and quantity are filled in by the page | one transfer order line per unit, `request_line` = the RITM, asset chosen by the platform (first in stock and available). The header and the `Ready for fulfillment` line tasks appear on their own. The order stays Draft: no Submit exists on the classic or workspace form |
| 4 | order and lines `requested` | Close **Ready for fulfillment** on each line | | order `requested` (the platform pushes it when the first task closes); `Prepare for shipment` and `Receive` tasks appear |
| 5 | `shipment_preparation` | Close **Prepare for shipment** | | Ship tasks appear |
| 6 | `in_transit` | Ship each line (`transfer-order-ui.mjs ship <task> <tracking>`, same tracking number for both lines) | tracking number, ship date | one `sn_itam_common_shipment`, In Transit, made by the platform |
| 7 | `received` | Close **Receive** | | assets move into the destination stockroom, In stock, substatus `reserved`, reserved for the requester; shipment Delivered |
| 8 | `delivered`; RITM `received` = true | Close **Deliver** on each line (the tasks appear a minute or so after Receive closes; the first query showed none) | | order Delivered. A business rule on the line sets the RITM `received` only when a line reaches `delivered` or `cancelled`, so a stock order sourced by transfer stays waiting until the Deliver tasks are closed |
| 9 | RITM `complete` | none: the Hardware Stock Order Flow completes it after `received` | | RITM `complete`, state 3, about 3 minutes after the last Deliver task closed (the flow retried on a mutex before resuming; read again before concluding it is stuck) |

Notes: the Purchase button was disabled for this model (no vendor catalog item), so only Transfer was possible. With the Distribution channel toggle on, a destination with no inbound rows would have shown no sources.

## Standard Hardware Asset Request: a hardware catalog item sourced from local stock, by transfer or by purchase (walked 2026-11-19 on rlwap2, Australia patch 5b)

The Standard Hardware Asset Request flow (sn_hamp, published) is bound to the plain hardware catalog items (`pc_hardware_cat_item`, 15 active on the reference instance, for example Apple MacBook Pro 15" with model MD322LL/A at $1,099.99). It is a different flow from the Stock Order and Refresh Order above, but the request side (approval by total, the Source Request Items task) is the same. Walked end to end three times, once per sourcing option: local stock (Consume), Transfer and Vendor purchase. The table below is the Consume path; the other two follow it. The item had one optional variable, `user` (reference to `sys_user`), which was left empty, so everything went to the person who ordered it.

Drivers: `scripts/ui/ham-stock-order-ui.mjs order` (prints the request sys_id; on an instance that redirects the classic item view to a portal it orders on the Service Portal instead, see `../instance-notes/rlwbz1_brazil_patch2_first_build.md`, section 6), `ham-flow-ui.mjs act` (approval, consume, pick, and Close Task on the deploy task), `ham-sourcing-ui.mjs <SCTASK> consume|transfer|purchase` (the workspace Sourcing page), `transfer-order-ui.mjs` (line tasks), `ham-procurement-ui.mjs order|receive` (receive with `next` takes the next free `ITD-HW-` tag). The ITAM Demo Builder recipe `ham-standard-hardware-request` runs all three paths with them (2026-11-19, rlwap2, verify 16/16).

RITM `stage` values in order, from the item's `sys_audit`: `waiting_for_approval` > `awaiting_approval` > `fulfilment` > `awaiting_delivery` > `awaiting_pick` > `pick_complete` > `deployment` > `complete`. Note `fulfilment` with one L here (the Stock Order flow showed `fulfillment`).

| # | RITM stage reached | Step (UI) | Needs | What the platform does by itself |
|---|---|---|---|---|
| 0 | `waiting_for_approval`, then `awaiting_approval` and `fulfilment` within a second | Open the item in the catalog view and click **Order Now** (`ham-stock-order-ui.mjs order <cat item sys_id>`) | | REQ and RITM created. The flow context starts at once, and the RITM moves to `fulfilment` while the request still waits for its approval. Total over $1000: group approval on the REQ for **Catalog Request Approvers > $1000**, one `sysapproval_approver` per member (three on the reference instance) |
| 1 | `fulfilment` (unchanged) | Approve the request: open one member's `sysapproval_approver` and click **Approve** (`#approve`). Skipped at $1000 or less, as in "Catalog flows" step 2 | | The other approvals become `No Longer Required`, the group approval and the REQ go to approved, and catalog task **Source Request Items** is created on the REQ (parent = REQ, assignment group Procurement) |
| 2 | `awaiting_delivery`, `sourced` = true | On the task click **Source Request**. **New on the reference instance:** a dialog "You are being redirected to another section of the platform to source this request" (OK, Cancel) opens first. OK opens **Sourcing - SCTASK...** in Hardware Asset Workspace (`/now/hardwareassetworkspace/source_request/<id>`), not the classic `$source_request.do`. The page shows To be sourced, plus cards **Local stock** (Consume), **Transferable stock** (Transfer) and **Vendor purchase**, with "Source through distribution channel" ticked by default. Click **Consume**: a Local order row fills itself (source stockroom, in stock, quantity 1, Reserved for = requester). Then **Submit** | stock of the model in a stockroom the requester's location is served from (the reference instance: Southern California Warehouse, 4 available) | Source task Closed Complete. One asset of the model goes to In stock / **Reserved**, `reserved_for` = requester. **Consume Asset Task** "Confirm assigned asset" (`consume_asset_task`, parent = RITM) is created with that asset filled in |
| 3 | `awaiting_pick`, `received` = true | Consume Asset Task: **Close Task** (`#asset_close_task`); the asset field is already set | | `received` = true. About a minute later an **Asset pick task** "Pick asset from inventory" (`sn_itam_common_pick_task`, parent = RITM) is created with the asset, its stockroom and aisle and space |
| 4 | `pick_complete`, then `deployment` | Pick task: **Close Task** (`#asset_close_task`). Drop off location is optional and was left empty | | Asset In stock / **Pending install**. A catalog task "Please deploy item to the user" is created (parent = RITM) |
| 5 | `complete`; RITM and REQ Closed Complete | Deploy task: **Close Task** (`#close_sc_task`). The walks first used **Deploy Asset**, an sn_eam UI action whose id starts with a digit (click it by its label, not `#id`; no dialog, the RITM form opens), with the same result (see the notes) | | The task closes and the asset goes to **In use**, `assigned_to` = requester, stockroom and `reserved_for` cleared, `install_date` set. RITM `complete`, REQ Closed Complete, and the flow context Complete |

**By transfer** (rows 0 and 1 as above; then):

| # | RITM stage reached | Step (UI) | What the platform does by itself |
|---|---|---|---|
| 2T | `awaiting_delivery`, `sourced` = true | Sourcing page: **Transfer**. A Transfer order row fills itself: the source stockroom (the distribution channel's source with stock, here San Diego South Warehouse, 2 in stock), quantity 1 and the destination (the requester's stockroom, Southern California Warehouse). **Submit** | Source task Closed Complete. One asset in the source stockroom goes to In stock / **Pending transfer**, reserved for the requester. A transfer order line (`request_line` = the RITM) and its **Ready for fulfillment** line task are created. **Trap: the line was added to an existing open transfer order for the same route** (created months earlier for another request, with three Draft lines of its own), not to a new one. So the order's stage reflects the other lines too (it read "Partially Shipped" while this line was received). Read the line's stage, not the order's |
| 3T to 7T | stays `awaiting_delivery` | Close the line tasks in order with `transfer-order-ui.mjs`: **Ready for fulfillment**, **Prepare for shipment**, **Ship** (`ship <task> <tracking>`), **Receive**, **Deliver**. Each next task appears within a minute | As in "Procurement by transfer" above. Ship creates a shipment In Transit. Receive moves the asset to the destination, In stock / Reserved, and creates an **Asset put away task** "Put away assets to granular locations." (no parent). Deliver sets the line `delivered` and the RITM `received` = true |
| 8T to 10T | `awaiting_pick` > `pick_complete` > `deployment` > `complete` | Pick task: **Close Task**, then the deploy task: **Close Task** (or Deploy Asset), as in rows 4 and 5 | No Confirm assigned asset task on this path. The put away task was set to **Closed Incomplete** by the platform when the asset was deployed. The asset ends In use, assigned to the requester |

**By vendor purchase** (rows 0 and 1 as above; then):

| # | RITM stage reached | Step (UI) | What the platform does by itself |
|---|---|---|---|
| 2P | `awaiting_delivery`, `sourced` = true | Sourcing page: the vendor card's button is labelled **purchase** (lower case; find it by role and name). A Purchase order row fills itself: vendor and price from the model's vendor catalog item (Apple, $1,099.99), quantity 1, destination stockroom. **Consolidate PO line with open POs** is unticked by default; leave it, or the line may join an older open PO (compare the transfer trap). **Submit** | Source task Closed Complete. A new **purchase order** (`requested`, total = price x quantity) with one PO line |
| 3P | unchanged | PO form: **Order** (`#order`; `ham-procurement-ui.mjs order <PO>`) | PO `ordered` |
| 4P | `received` = true | PO form: **Receive** (`#receive`) opens the classic **Receive Purchase Order** page (`$po_receive.do`, unchanged from the 2026-10-27 walk): Receiving Stockroom, Receiving Quantity, a **Reserve** toggle (off by default) and the capture icon for asset tags and serial numbers. `ham-procurement-ui.mjs receive <PO> ITD-HW- <serial prefix> <first seq> 1` | PO `received`. A new asset is created with the tag and serial given, acquisition method Purchase, In stock / **Reserved** for the requester (even with the Reserve toggle off), and an Asset put away task |
| 5P to 7P | `awaiting_pick` > `pick_complete` > `deployment` > `complete` | Pick task: **Close Task**, then the deploy task's **Close Task** (or Deploy Asset) | As on the transfer path. The new asset ends In use for the requester and the put away task Closed Incomplete |

**Assets a demo build creates for itself (script 128).** A build that walks an asset (RMA line, disposal order, reclaim, loaner, lease, refresh order, stock order) first enters its own asset with `scripts/128-provision-assets.server.js`, the way an asset manager records an asset on the form: In stock / Available in a stockroom (a loaner also gets asset function `loaner`), or In use assigned to a user. Only that initial state is set, on insert; every later state on these ladders (reserved, pending transfer, pending repair, retired, disposed, lease return) is still the platform's, reached through the UI steps below. This replaces picking demo assets by position, which could land on a retired asset or on network gear for a desktop story. Verified on patch 5b on 2026-11-20 (Demo Builder runs, evidence in `reference/instance-notes/rlwap2_patch5b_reverification.md`): each new asset got its CI from the platform, and the ladders below then ran on it unchanged for RMA on-site to completed and off-site to vendor confirmation, disposal to completed, reclamation by drop-off to pending received, loaner to deployed and to completed (the new loaners were offered, none waitlisted), and lease return to completed from an In-use asset. Also verified the same day: refresh order to awaiting delivery (a new asset is never Eligible for refresh, so the order driver narrows the Assets collector to it) and stock order by transfer to in transit, with the unit entered in an inbound channel stockroom of the destination. On this instance Source Request on the catalog task redirects to the Sourcing page in Hardware Asset Workspace for both. Then RMA off-site replace (with a second build-made asset as the replacement), lease extend and buyout, and reclamation by ship and by pick-up to closed complete. Every path of these ladders has now run on build-made assets.

**No stock for Consume or Transfer (fallback).** The Sourcing page shows **Local stock 0** or **Transferable stock 0** and **disables** the Consume or Transfer button when no unit of the item's exact model is In stock / Available in the requester's stockroom (Consume), or in a stockroom with an inbound distribution channel to it (Transfer). Units that are Reserved, Pending transfer or Pending repair do not count, and neither do other models with the same name (on the reference instance every MD322LL/A was in one of those states by 2026-11-19). Only Vendor purchase stays enabled. Fallback: add one unit to the stockroom first with `scripts/127-stock-top-up.server.js`, which creates one `ITD-HW-` asset of the model, In stock / Available, as an asset manager does on the asset form. Then source as usual. Verified 2026-11-19 on rlwap2: after the top-up put `ITD-HW-000087` in San Diego South Warehouse, the page offered Transfer, and the unit was transferred on a new transfer order, picked and deployed (ITAM Demo Builder recipe `ham-standard-hardware-request` 0.2.0, run `20261119185740-17f2fb65`, verify 11/11). The same for Consume: with no available unit in Southern California Warehouse, the top-up added `ITD-HW-000089` there, the page offered Consume, and the platform reserved and deployed that unit (run `20261119191113-95acd38e`, verify 5/5). `ham-sourcing-ui.mjs` now stops with "no stock for <path>" when the button is disabled.

Notes and gaps:
- The RITM's stage history was the same on all three paths (`fulfilment` > `awaiting_delivery` > `awaiting_pick` > `pick_complete` > `deployment` > `complete`). Only local stock (Consume) adds the **Confirm assigned asset** task between sourcing and `received`.
- Asset tags for purchased demo assets follow the `ITD-HW-` sequence (`source_tag_convention.md`); take the next free number on the instance.
- **Close Task deploys the asset; Deploy Asset is not needed** (tested 2026-11-19 on rlwap2, `RITM0012090`, consume path, stopped at `deployment` by the recipe). Clicking **Close Task** (`#close_sc_task`) on "Please deploy item to the user" had the same result as Deploy Asset within a minute: the asset In use, assigned to the requester, stockroom and `reserved_for` cleared, `install_date` set; the RITM `complete` and Closed Complete, the REQ Closed Complete, the flow context Complete. So the deployment is done by the Standard Hardware Asset Request flow when the task closes. The **Deploy Asset** button on that task belongs to sn_eam (condition `current.parent.parent.sourced`) and also works, but Close Task is the HAM path and has a plain `#id`. The recipe uses Close Task from version 0.1.1.
- The asset's `request_line` stayed empty. The link from asset to request is only through the tasks.
- On the reference instance the Hardware Asset Workspace shell carries a CCaaS phone-simulator iframe. Drivers must find frames by URL and not take `frames()[0]`.
- **rlwap4 (2026-12-02):** the flow is bound to the demo item **Standard Laptop** (script 142) and was walked end to end there twice, by transfer, as an employee ordering on the Service Portal (`../use-cases/HAM_standard_laptop.md`). Differences from the reference instance: the flow context starts when the request is **approved** (the RITM sits at `waiting_for_approval` with no flow until then); **Source Request opens the classic `$source_request.do` page**, not the workspace Sourcing page (drive it with `ham-procurement-ui.mjs transfer sys_id:<SCTASK> "<destination stockroom>"`, not `ham-sourcing-ui.mjs`); an employee request leaves the **destination stockroom** empty and Submit fails with "Unable to complete operation" until one is picked. Closing the Receive line task before Prepare and Ship is accepted: Prepare is set Closed Skipped, no shipment is made, and the asset still arrives (close in ladder order). Pick and deploy were as on the reference instance: the RITM went `awaiting_pick` > `pick_complete` > `deployment` > `complete`, asset In use for the requester.

## Refresh (`sn_hamp_hw_refresh_line`, tasks `sn_hamp_hw_refresh_line_task` and `sn_itam_common_pick_task`)

> **Not re-verified on patch 5b:** this ladder was walked on patch 5a (2026-10-27). Only rung 0 (placing the refresh order from the catalog, "Catalog flows") was walked on patch 5b. Rungs 1 to 3 (plan, schedule, deploy) were re-walked on Brazil patch 2 (rlwbz1, 2026-12-03) with the same steps and button ids; there the line starts at `plan` because the stockroom has no pick task. Rung 0 and 1 (the pick task, closed first, then the line moves to `plan`) were walked there on 2026-12-03 with Pick task required switched on at the receiving stockroom. Rungs 4 and 5 were re-walked there the same day with the same result (replacement In use for the aged asset's user, aged asset In stock / `pending_disposal`, RITM `complete`).

Starts when the refresh order's replacement assets are **received** (step 3 above, via the rule "Create Refresh Line when PO is Received"): one line per received unit, stage `pick`, `replacement_asset` and `request_item` set, aged `asset` empty. Built: `HARL0001001` to `003`, order `RITM0010007` (3 aged Latitude 7450 replaced by 3 Dell Pro 14).

| # | Line stage reached | Step (UI) | Needs | Result |
|---|---|---|---|---|
| 0 | `pick` | PO received (above) | | Receiving stockroom has Pick Task Required: one pick task per line (`sn_itam_common_pick_task`, "Pick asset from inventory"). Without it the line starts at the next row |
| 1 | `plan` | Pick task: **Close Task** (no fields) | | `prepare` task ("Prepare and stage asset for deployment") created |
| 2 | `schedule` | Prepare task: set **Asset** (`refreshing_asset`, the aged asset being replaced), Update, **Close Task** | refreshing_asset | Line `asset` = the aged asset; replacement asset reserved for the aged asset's user; `schedule` task created |
| 3 | `deploy` | Schedule task: set `refresh_line.scheduled_date` (date and time), Update, **Close Task** | scheduled date | Replacement asset `pending_install`; `deploy` task created |
| 4 | `reclaim` | Deploy task: **Close Task** (no fields) | | Replacement asset In use, assigned to the aged asset's user, user's location; `reclaim` task ("Collect aged asset") created |
| 5 | `completed` | Reclaim task: set `refresh_line.is_reclaimed` = Yes, Update, **Close Task** ("To complete the task, update Is reclaimed? value to Yes" otherwise) | is_reclaimed | Aged asset In stock / `pending_disposal` in the replacement's stockroom; line `completed` |

The refresh RITM moves to stage `refresh` after the first line and stays open until every line completes; `HARL0001003` was left at `reclaim` on purpose and finished later the same day: on its Collect aged asset task (`AT0010076`) `refresh_line.is_reclaimed` = `Y` was saved with Update, then **Close Task** (this form's button id is `#asset_close_task`, not `#close_task`). The line went to `completed`, the aged asset `ITD-HW-000004` to In stock / `pending_disposal` in Southern California Warehouse with its user cleared, and `RITM0010007` to `complete` (state 3).

## Stage names at a glance

| Workflow | Table | Stage field values in order |
|---|---|---|
| Disposal order | `sn_hamp_hardware_disposal` | `draft`, `scheduled` (Scheduling), `in_transit`, `pending_certificate` (Confirmation), `documentation`, `completed`, `cancelled` |
| RMA line | `sn_hamp_rma_request_line` | `assess`, `repair` (on-site) or `ship`, `vendor_confirmation`, `receive` (off-site), `completed`, `cancelled` |
| Loaner order | `sn_hamp_loaner_asset_order` | `new`, `prepare`, `deployed`, `completed`, `cancelled` (`waiting_for_approval` and `request_approved` were seen on patch 5a; they are not in `sys_choice` on patch 5b, UNVERIFIED whether the flow still sets them) |
| Reclaim line | `sn_hamp_asset_reclaim_line` | `ready`, `pending_received`, `pending_evaluation`, `closed_complete`, `closed_skipped` |
| Repair order line | `sn_itam_common_repair_orderline` | `troubleshoot`, `repair`, `evaluate`, `completed` (seen on rlwbz1; the code also names `inprogress`). The order itself: `draft`, `inprogress`, `completed` |
| Lease contract asset | `clm_m2m_contract_asset` | `lease_planning`, then per action: `lease_extension`, `lease_extension_confirmation`; `lease_buyout`, `lease_buyout_confirmation`; `lease_collection`, `lease_preparation`, `lease_shipment`, `lease_return_confirmation`, `lease_return_settlement` (when a settlement is due); then `completed` or `cancelled` |
| Requested item, Standard Hardware Asset Request | `sc_req_item` | `waiting_for_approval`, `awaiting_approval`, `fulfilment`, `awaiting_delivery`, `awaiting_pick`, `pick_complete`, `deployment`, `complete` |
| Transfer order | `alm_transfer_order` | see `ITAM_Common_flows.md` and `../tables/HAM_Stockroom_and_Transfer.md` |

## Not walked

- Sourcing by Consume (Purchase and Transfer were walked); refresh lines started from a transfer order line or a consume task. The refresh RITM `RITM0010007` has since completed (`HARL0001003` finished).
- Standard Hardware Asset Request on the target instance (no item bound to the flow there); on the reference instance all three sourcing options were walked 2026-11-19. Zero touch request (no item or flow on the target instance).
- RMA on-site "not repaired, change to off-site", loaner waitlist and approval stages. Disposal cancel at Confirmation or later (no Cancel action is offered there). Walked since the first version of this doc: disposal cancel paths, reclamation drop-off and pick-up, Transfer sourcing, lease extend, buyout and return with settlement (2026-11-18 and 19).
