Instance release: Brazil patch 2 (glide-brazil-08-25-2026__patch2-10-22-2026_11-03-2026_2245) | Plugin versions: not read | Verified: 2026-12-02

# rlwbz1 (Brazil patch 2): first ITAM Demo Builder build, and where the laptop refresh stopped

The first builds on rlwbz1, a new instance with no ITAM demo data, run through the ITAM Demo Builder. Two things were tried. (A) `ham-laptop-refresh` 0.5.0, target waiting for approval: the reference data built after three base-data fixes, but the order step could not run (sections 1 to 4). (B) The AI agent "Help manage hardware asset requests" sourcing a Standard Laptop request: it worked once request approval and the order route were set up (sections 5 to 8). This doc records both, so a later build on a new or Brazil patch 2 instance does not rediscover them.

## What the run produced

| Step | Result |
|---|---|
| Demo hardware models (script 01) | 22 models after the manufacturer fix below; the first attempt created 17 and failed 5 |
| Model costs (script 06) | 22 updated, verify passed |
| Vendor catalog items (script 23) | created for the MacBook Air 13-inch (M4) and Dell Pro 14 |
| Aged laptop (script 128) | one Latitude 7450, In use, assigned to a user, created and verified |
| Refresh order (`ham-refresh-order-ui.mjs`) | **failed:** `catalog item frame not found`. No order was placed |

## 1. A new instance lacks the manufacturers the model script looks up

| What the preflight or script said | Cause on a new instance | What fixed it |
|---|---|---|
| Preflight, vendor catalog items: `core_company: found 0` for the vendor Dell Inc. | The instance had no company named `Dell Inc.` | Created the company |
| Script 01: `manufacturer "Apple" not found` for the five Apple models | `Apple` existed but with **Manufacturer** off; script 01 filters `core_company` on `manufacturer=true` | Set Manufacturer on the existing company |
| Script 01 would fail the same way for `Lenovo`, `Hewlett-Packard`, `Cisco` | The instance had `Hewlett Packard` and `Cisco Systems`, not the exact names script 01 uses, and no Lenovo | Created the three companies |
| Preflight, assigned user: `aaron.price` not on the instance | The recipe default user is a user on the reference instances only | The builder offers "use <a user on this instance>" and rebuilds the preview |

- Script 01 matches manufacturers **by exact name** and requires `manufacturer=true`. Names it uses: `Dell Inc.`, `Apple`, `Lenovo`, `Hewlett-Packard`, `Cisco`.
- The four companies were created with Manufacturer and Vendor on, tagged `source:itam-demo-data` in the company notes. The existing Apple record was changed (one field) and carries no tag.
- The companies were created through the signed-in browser session, not by a repo script, because no building block creates companies. **Script since 2026-12-29:** `scripts/155-base-manufacturers.server.js` finds or creates the five manufacturers by name, turns on Manufacturer and Vendor, and tags new rows, so a fresh instance needs no hand fix. `UNVERIFIED`: it has not run on an instance yet.
- The builder's preflight reported the Dell vendor gap and the user gap before anything ran, but not the manufacturer flags. That surfaced only when script 01 ran.

## 2. The classic catalog item page redirects to a portal

Observed on rlwbz1 (read-only, 2026-12-02), item "Hardware Asset Refresh Order":

- `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=<item>` answers **HTTP 302** to `/catalog?id=sc_cat_item&sys_id=<item>`.
- Adding `v=1` or `sysparm_no_redirect=true` makes no difference. Opening it through `nav_to.do` also ends on the portal page (the classic shell frames the portal).
- `/catalog` is the Service Portal **Legacy Catalog** (`sp_portal`, URL suffix `catalog`). The default portal on the instance is Employee Center (`esc`).
- The item itself is active and has `hide_sp` false, so the redirect is not item configuration.
- No `glide.sc.*` property read (`glide.sc.sp.twostep` is true; the others were builder and category settings) names this redirect. No `sys_properties` row matched `catalog_item_view` or `legacy` with `catalog`. The cause is `UNVERIFIED`.
- **It is not true of every Brazil instance.** The same driver placed this order through the classic frame on a Brazil patch 1 instance on 2026-11-25 (`rlwhtm_brazil_build_notes.md`). Whether the redirect comes from patch 2 or from this instance's configuration is `UNVERIFIED`.

Effect: `scripts/ui/ham-refresh-order-ui.mjs` finds the page by the URL of the classic frame (`itemFrame`), reads the list collector by its classic ids and clears its default condition. On a redirected instance the frame does not exist, so the driver stops with `catalog item frame not found (page is .../catalog?id=sc_cat_item&sys_id=...)`.

## 3. The portal form cannot offer a demo asset

The portal page (`/catalog?id=sc_cat_item&sys_id=<item>`) renders the same item with these fields (ids as seen):

| Field | Portal control | Notes |
|---|---|---|
| Type of refresh (`type_of_refresh`) | choice, default Single model | |
| Location (`location`) | reference | optional |
| Replacement model (`replacement_model`) | reference, select2 (`#s2id_sp_formfield_replacement_model`) | Searches the model's **display name from its start**: `Dell Inc. Dell Pro` finds the Dell Pro models; the model number (`PC14250`) and `Dell Pro` alone find nothing. Setting it works. |
| Assets (`assets`) | **multi-select reference** (`#s2id_sp_formfield_assets`) | No "Lookup using list" control and no filter editor |
| Submit | button | A popup (Otto introduction, **Got it**) covers the form on first load |

- The Assets field applies the item's qualifier, which lists only assets with `eligible_for_refresh` true. A search for the demo laptop's tag returns "No matches found".
- `eligible_for_refresh` is computed, never written. The weekly job **SAM - Calculate Asset Refresh Eligibility** (`SAMRefreshEligibityCalculator`) sets it true where the asset's `sys_created_on` is older than the model's `useful_life` in months (36 for the demo Latitude 7450; the purchase date and install date are not used). Read in full on this instance; the same as `HAM_stage_ladders.md`, "Refresh order: placing it from the catalog".
- A demo asset created in the build is minutes old, so it can never qualify. Zero assets on the instance were eligible when read.
- The classic collector let the driver delete its default condition and load the asset anyway. The portal gives no such route, so **an order for a build-created asset cannot be placed from the portal**.
- Running the eligibility job would not help (the asset is too new) and would set the flag on every older asset on the instance. It was not run.

## 4. No other user route starts a refresh

Checked read-only on the target (2026-12-02):

- **Hardware Asset Workspace, asset record page:** the More actions menu holds Create attestation, Delete Asset Only and Delete. The record tabs (Details, Contracts, Asset Warranties, RMA, Fixed Assets, Device Allocations, Assets, Expense Lines, Inventory availability, AssetLifecycle, Asset TCO, Asset task time summary, Attachment) hold no refresh action. The workspace's top-level pages are Hardware asset overview, Asset analytics, Inventory, Asset estate, Model management, Procurement, Contract management, Success portal and Asset operations (their contents were not read).
- **UI actions on `alm_hardware`, `alm_asset` and `sn_hamp_hw_refresh_line`:** none starts a refresh. The only refresh-named one on these tables is Cancel on a refresh line.
- **Refresh tables:** `sn_hamp_hw_refresh_line`, `sn_hamp_hw_refresh_line_task`, `sn_hamp_ztr_refresh_model`. Refresh lines are created by platform business rules (`HAM_flows.md`, "Refresh line"), not by a user.
- **Zero Touch Asset Refresh Flow:** an unpublished draft (`HAM_flows.md`).
- Inserting a refresh order or line directly would be a shortcut that the real-flow rule forbids. It was not done.

## 5. Catalog request approval has no path on a fresh instance

Observed on rlwbz1 (2026-12-02). A $1,400 Standard Laptop request (`sc_request.approval` Not Yet Requested) never asked anyone to approve and no flow started. What rlwbz1 lacked:

| Check | rlwbz1 | Brazil patch 1 instance (same day) |
|---|---|---|
| Workflows (`wf_workflow`, `wf_context`) | table exists, **0 rows**, no context on any request | "Service Catalog Request" workflow runs; its activity "Catalog Request Approvers" creates the group approval |
| Group "Catalog Request Approvers > $1000" | absent | present with members |
| Approval rules on `sc_request` (`sysrule_approvals`) | none | none (approvals come from the workflow) |
| Approval policies (`sn_iap_approval_policy`) | none | not read |
| `glide.approval_engine.sc_request` | **no row** | not read |

What fixed it on rlwbz1 (all four were needed, each added by a user with the same fields as on the reference instances):

1. **The group** "Catalog Request Approvers > $1000" with one active user as member (the user the >$1000 rule names).
2. **Rule "Catalog Request Approval > $1000"** (`sysrule_approvals`, table `sc_request`, order 100, condition `price>1000^approval=not requested^EQ`, set state `requested`, run before, the group and the user as approvers, script `current.approval = "requested";`).
3. **Rule "Catalog Request Default Approval"** (table `sc_request`, order 999, condition `price<=1000^approval!=approved^EQ`, set state `approved`, run before, no approver, script that writes a journal entry "Request automatically approved for total price <= $1000").
4. **The system property `glide.approval_engine.sc_request` = `approval_engine`.** A business rule on `sysrule_approvals` ("Warn if approval engines not configured") says the rule "will not run because Approval Engines are not configured on table" unless the engine for the table is `approval_engine`. With rules 2 and 3 in place but the property absent, an order placed afterwards stayed at Not Yet Requested; the next order, placed right after the property was created, got a request approval for the member within seconds. The reference instance also holds `off` for this property yet its rules run, so the property is the missing piece on this instance, not the whole explanation (`UNVERIFIED` why).

- **Script since 2026-12-29:** `scripts/156-catalog-request-approval.server.js` adds the four items above where they are missing, and nothing on an instance that has the "Service Catalog Request" workflow. `UNVERIFIED`: it has not run on an instance yet, and the default rule's comment script follows the wording recorded here, not a copy of the original.
- Setting the property is an instance-wide system setting: it applies to every catalog request. To revert, delete the one row (it did not exist before). Created rows are tagged `source:itam-demo-data` in their description.
- A request placed **before** the property was set is never re-evaluated: it stays at Not Yet Requested and has to be removed.
- **Every approver has to approve** (2026-12-30). After the standard demo set added Beth Anglin to the group, REQ0010009 ($1,400) asked Beth Anglin and Fred Luddy, one `sysapproval_approver` row each. With one approved, `sc_request.approval` stayed `requested`, the item stayed at `waiting_for_approval`, and there was no `sys_flow_context`. When the second was approved, `approval` became `approved`, the item went to `fulfilment`, and the flow and its Source Request Items task followed within a second. "Start FlowDesigner Flow" on `sc_req_item` fires on stage `request_approved`, which comes from the request's `approval` alone.
- **`request_state` is not the approval.** Its value `in_process` is shown as "Approved". Setting it by hand started nothing (same request).
- On a Brazil patch 1 instance the same request is approved by the OOB workflow, so the three setup items above are specific to an instance without that workflow. Whether other Brazil patch 2 instances lack the workflow is `UNVERIFIED`.

## 6. The recipe's order drivers cannot order on this release; the portal driver can

- `ham-stock-order-ui.mjs` (used by `ham-standard-hardware-request` and the stock order recipe) fails with `catalog item frame not found` for the same reason as the refresh driver (section 2): it looks for the classic catalog frame.
  - **Fixed in the driver:** when the classic frame is missing and the item page was redirected to a portal catalog page, `ham-stock-order-ui.mjs` now orders on the Service Portal (`/sp?id=sc_cat_item&sys_id=<item>`) and prints the same `request: <sys_id>` line, so the recipes need no change. Dry run on this instance (2026-12-02): opens the Standard Laptop page and stops before Order Now. **Live run (2026-12-02, builder run of `ham-standard-hardware-request` to `sourcing`, findings `main` with the fix):** the driver printed the redirect notice, ordered the Standard Laptop ($1,400) as the signed-in admin and printed `request: <sys_id>`; the recipe picked it up with no manual marking, and the run completed (2 created, 0 failed, verify 5/5). The classic path after the change is `UNVERIFIED` (no classic instance was signed in). Variables are set through the form's `g_form`, which the portal keeps in an Angular scope (found by scanning the page's scopes for an object with `setValue` and `getValue`); a plain input or choice list is the fallback, and the driver stops if a value does not read back. Dry run with the stock order's three variables (model and stockroom sys_ids, quantity) on this instance: all three read back; the live order with variables is `UNVERIFIED` until the stock order recipe has run.
- `scripts/ui/sp-catalog-order-ui.mjs <item sys_id> <label> --order` orders the same item through the Service Portal (`/sp?id=sc_cat_item&sys_id=<item>`) and prints `ordered: <REQ number> <REQ sys_id>`. It worked on this instance for the Standard Laptop ($1,400), as the signed-in admin, in under a minute.
- **Continuing a builder run after ordering by hand:** in the builder's "Mark done by hand" form the captured `request id` must be the request's **sys_id**, not its number. With the number the next steps search `request=<number>`, never match, and wait out their timeout. The sys_id is the second value the portal driver prints.
- **Recipe wait that cannot pass here:** the `ordered` rung of `ham-standard-hardware-request` waits for the item to reach `fulfilment` before the approval step. On this instance the item stays at `waiting_for_approval` until the request is approved (the flow starts at approval, as on rlwap4), so the wait times out after 180 s and retries. Clicking the approval with `ham-flow-ui.mjs act ...` while it waits lets the run finish. The builder recipe 0.2.3 now accepts `fulfilment` or `waiting_for_approval` at that wait and in its ordered-stage check, so the run goes on to its approval step. Verified live on this instance (2026-12-02, run of 0.2.3 with the portal order fallback): ordered, approved by the recipe's own step and the Source Request Items task found, with no hand-clicked approval; 3 created, 1 updated, 0 failed, verify 5/5.
- The approval was then clicked with `scripts/ui/ham-flow-ui.mjs act sysapproval_approver sys_id:<id> "#approve"`, the same call the recipe makes, and the run completed (verify 5/5).

## 7. Standard Laptop on a fresh instance

- Script 142 copies the catalog and category from the stock plain "Standard Laptop" item. A new instance has none, so the script now falls back to the HAM item "Hardware Inventory Stock Order" and deactivates nothing. Run through the builder as block `ham-standard-laptop-item` on this instance: item created, verify PASS (6/6).
- The item takes the Dell Pro 14 demo model and its cost ($1,400), so the group approval in section 5 applies.

## 8. AI agent "Help manage hardware asset requests" sourcing a request (rlwbz1, 2026-12-02)

Preconditions that were set up (the agent found nothing without them, as on the reference instance):

| Precondition | How it was met |
|---|---|
| The workflow, its three agents and the Otto panel exist and are active | Present on the instance (sourcing agent, transfer order creation agent, purchase order creation agent); the sourcing trigger "Source hardware requested item" is inactive and was not needed |
| A hardware request at Fulfilment, approved, with the "Source Request Items" task open | Sections 5 to 7: `ham-standard-hardware-request` to stage `sourcing`, consume path |
| An available unit of the item's model in the requester's stockroom | Script 127 (dry run first) put one Dell Pro 14 In stock / Available in the stockroom whose address is the requester's location; the platform made its CI |
| The stockroom's **Auto-consume** on | Set on that stockroom only (Auto-transfer and Auto-purchase stay off) |
| The requester's location served by the stockroom | The signed-in admin had no location; it was set to the stockroom's own address (a stockroom serves a requester at its own address, so no service location was added) |

Start: AI Agent Studio > Agentic solutions > Agentic workflows tab > "Help manage hardware asset requests" > **Run test** > Single test, scenario text `Help source RITM0010002` > **Run single test**. Navigation notes: the All menu filter must be cleared before typing (stray text gives "No Results"); the list's search is an AI filter that takes several seconds; opening the workflow gives the map with Run test at the top right.

Result (read back from the platform):

- Execution plan Completed (created by the signed-in admin, objective "Help source RITM0010002"). Tool runs in order: Fetch the details of the requested item, Generate auto source plan for the requested hardware item, Auto consume the assets for the requested hardware items, Validate the sourcing status of requested item. About 90 seconds end to end. The chat ends with "I have created consume asset task/tasks" and "I've sourced the requested quantity".
- The request item moved to Awaiting Delivery with `sourced` true and `quantity_sourced` 1; "Source Request Items" is Closed Complete; the stocked unit is In stock / Reserved for the requester. The platform made all of it; nothing was written by the build.
- The same chain as the Australia patch 5a run in `HAM_AI_agents.md`. The workspace trace shows an ACL warning for 9 agents and 3 workflows; it did not stop the run.

## 9. Stock order recipe (`ham-stock-order-transfer` 0.3.1) on this instance (2026-12-02)

Run to stage `complete`: one Mac mini (M4) from Southern California Warehouse to San Diego South Warehouse. Completed, verify 5/5. Read back from the platform: the requested item Closed Complete with `sourced` true and quantity 1; transfer order and line created by the platform from the source stockroom to the destination; the unit now In stock / Reserved in the destination for the requester. The $800 request was approved by the platform's own rule, so the approval step was skipped. Four things had to change first, each found by the run:

| Where it stopped | Cause on this instance | Change |
|---|---|---|
| Preflight, `source_stockroom` | A fresh instance has no distribution channels; the check looked for one that the building block creates, but only the `channel` check named the block as provider | Recipe 0.3.1: `source_stockroom` names `ham-distribution-channels` as provider |
| Block `ham-distribution-channels` (script 26) | The plan names the nine demo stockrooms of the reference instance; this instance has four, and an absent stockroom was logged FAIL (5 rows created, 8 failed) | Script 26 reports a row naming an absent stockroom as a skip and verifies only rows that can exist; create and update failures stay FAIL. Rerun: 0 failed, 5 present |
| Order step | The portal fallback of `ham-stock-order-ui.mjs` could not set reference variables | The driver sets variables through the form's `g_form` (found in an Angular scope); live run: model, quantity and stockroom read back and the order was placed |
| Sourcing step (`ham-sourcing-ui.mjs`) | Source Request opens the **classic** `$source_request.do` page here (as on the other build instance), not the workspace Sourcing page the driver expects | The driver detects the classic page and hands over to `ham-procurement-ui.mjs` (transfer, or purchase); consume has no driver there. Live run: "sources offered: In Stock | 1 in stock", then sourced by transfer |

- The transfer line tasks (Ready for fulfillment, Prepare for shipment, Ship with tracking, Receive, Deliver) were closed by `transfer-order-ui.mjs close|ship` and needed no change.
- Distribution channels that exist after the run: the central warehouse supplying the destination, plus the other rows the plan could create for the three other stockrooms. Eight planned rows name stockrooms this instance does not have and were skipped.
- **Consume on the classic Source Request page** (2026-12-30): `ham-procurement-ui.mjs consume`, and `ham-sourcing-ui.mjs ... consume` hands over to it. Read on REQ0010009 (Standard Laptop, requester at 815 E Street): the page shows Local Stock 4, Transferable Stock 10 and Vendor Purchase 1. Consume adds one Local Order row and fills it by itself: San Diego South Warehouse, quantity 1, reserved for the requester. Submit ran on 2026-12-31: the item was sourced, a Consume Asset Task (Confirm assigned asset) was made, and closing it set the item received.
- **Transfer for an employee's request on this page** (read 2026-12-30, not submitted): the destination is filled in (San Diego South Warehouse) and the one source offered is Southern California Warehouse, so no destination has to be passed here. On rlwap4 it was empty (`rlwap4_browser_validation.md`).
- Purchase through the hand-over ran in section 10.

## 10. Laptop refresh recipe (`ham-laptop-refresh` 0.6.0) on this instance (2026-12-02)

Reached stage `waiting_for_approval`: run completed, verify 5/5, and the platform read back independently: the requested item at stage Waiting for approval, price $1,400, request approval Requested, one approval record open for the approver group, and the aged asset's `refresh_request_line` pointing at the item. Nothing was approved or moved further; stages after waiting for approval are `UNVERIFIED` on this instance.

What it took, in order:

1. **Make an asset eligible through the platform's own job.** The Assets field offers only `eligible_for_refresh = true` assets, and the weekly job sets that from `sys_created_on` older than `useful_life` months (`useful_life` 0 counts as set; the job's query is "not null"). Read first: the instance held 3 hardware assets, all created that day, so setting the demo laptop model's `useful_life` to 0 would flip exactly one asset. With that OK from the user: model `useful_life` 36 to 0, run the job once with its **Execute Now** button (`ham-flow-ui.mjs act sysauto_script sys_id:<job> "#execute"`), read back one asset true and the other two false, then `useful_life` restored to 36. The flag is never cleared by the job, so it stays. The flag itself was never written. Trap: the job is instance-wide and flips every older asset of every model with a `useful_life`; read which assets would flip before running it. The order's Assets field does not need the model to stay at 0.
2. **Portal mode in `scripts/ui/ham-refresh-order-ui.mjs`.** When the classic item view redirects to a portal page, `order` opens `/sp?id=sc_cat_item&sys_id=<item>`, dismisses the Otto popup, sets Type of refresh and Replacement model through the form's `g_form` (found in an Angular scope), types the asset tag into the Assets select2 (a sys_id is looked up for its tag) and requires an offered match, reads Assets back, clicks the button, and reads the new RITM from its form. It prints the classic mode's `ordered: <RITM> <sys_id>` line. On this item the submit button is **Submit**, not Order Now; the driver accepts either. When the asset is not offered it stops naming the eligibility job.
3. **Recipe param `existing_aged_asset_tag`** (0.6.0). A build-created aged laptop is minutes old and can never be offered here, so with this param set the recipe skips script 128 and replaces the named existing eligible asset (use one order). Without it the recipe behaves as before.

Observed: Order was placed as the signed-in admin; no Checkout dialog opened; the run took about 1 minute from order to verify. Builder parameters used: `{"existing_aged_asset_tag":"ITD-HW-000001","assigned_to":"admin","orders":[{"key":"order-a","target_stage":"waiting_for_approval"}]}`.

## Open items for the refresh recipe on a redirected instance

- **Approval and sourcing walked (2026-12-02, run of 0.6.0 with target awaiting delivery on the same order):** the recipe skipped the order (already placed), clicked Approve on the group approval as the signed-in admin, the item moved to Fulfillment, and `ham-sourcing-ui.mjs ... purchase` detected the classic Source Request page and handed over to the procurement driver, which sourced by vendor purchase. Verify 5/5; read back from the platform: item stage Awaiting delivery, `sourced` true, request approval Approved, one purchase order in status Requested. This is the first live run of the purchase hand-over on this release. Trap: when editing the builder's Advanced parameters box, set the value so the page registers it, and read the preview (it must list the sourcing step and a purchase order); a run started from stale parameters silently repeats the earlier stage and writes nothing.
- **Order purchase order and receive walked (2026-12-02/03, run of 0.6.1 with target received on the same order):** `ham-procurement-ui.mjs order` took the purchase order to Ordered, `receive` (next free tag, serial prefix, Done, Submit) took it to Received. Read back from the platform: purchase order status Received; requested item `received` true; a replacement asset In stock (Dell Pro 14, tag `ITD-HW-` next sequence) and one refresh line. **The line's first stage is `plan` on Brazil patch 2, not `pick`** (Australia patch 5b), with one open line task "Prepare and stage asset for deployment". The recipe's verify expected `pick` and reported a mismatch; 0.6.2 accepts plan or pick. Source tag written on the received asset (comments only): verify passed. Stages after plan: see the next bullet; reclaim and completed were not run (`UNVERIFIED`).
- **Refresh line walked through plan, schedule and deploy (2026-12-03, by hand with `ham-flow-ui.mjs act`, not yet a recipe step):** the receiving stockroom had no Pick Task Required, so the line began at `plan` with only the `prepare` task. (1) Prepare task: `refreshing_asset` = the aged asset, Update (`#sysverb_update`), Close Task (`#asset_close_task`) gave line stage `schedule`, line `asset` = the aged asset, and the `schedule` task. (2) Schedule task: `refresh_line.scheduled_date` set to a date three days ahead, Update, Close Task gave line stage `deploy` and the `deploy` task (the date is stored in UTC, so 09:00 typed shows as 17:00). (3) Deploy task: Close Task gave line stage `reclaim` and the `reclaim` task ("Collect aged asset"). Read back: the replacement asset is In use and assigned to the aged asset's user; the aged asset is still In use with that user; the requested item stays at stage `refresh`. Same ladder and button ids as `HAM_stage_ladders.md` "Refresh"; nothing differed on Brazil patch 2 except the starting stage. The same calls are now recipe rungs (see the next bullet).
- **Reclaim and completed walked (2026-12-03, by hand):** on the "Collect aged asset" task, `refresh_line.is_reclaimed` = Y, Update (`#sysverb_update`), Close Task (`#asset_close_task`). Read back: line stage `completed`, task closed complete; the aged asset is In stock / `pending_disposal`, its user cleared, in the stockroom that served the order; the replacement stays In use for that user; the requested item stage `complete`, state Closed Complete. The whole refresh ladder (order to completed) is now walked on Brazil patch 2.
- **Recipe run end to end (2026-12-03, `ham-laptop-refresh` 0.7.0, target `completed`):** run completed, 0 failed, verify 7/7, and the platform read back: refresh line `HARL0001002` completed; its four tasks closed; request item `RITM0010007` complete; replacement asset In use for the user; aged asset In stock / `pending_disposal`, user cleared. New rungs `plan`, `schedule`, `deploy` and `completed` ran through the engine. Order of work: a first run (no existing asset named) created the aged laptop and stopped at the empty-parameter bug below; the new laptop was made Eligible through the platform job (model `useful_life` to 0, job once from Execute Now, only that laptop flipped, `useful_life` restored to 36); a second run named it with `existing_aged_asset_tag` and went from order to completed unattended except the user's approval click. Fixed along the way: an unset `existing_aged_asset_tag` rendered as "no value" and stopped the step (0.7.1: default is a single dash meaning none). Eligibility is still the one thing a recipe cannot do inside a run (the weekly job must run after the aged laptop exists): a build for a fresh aged laptop on a portal-redirected release needs this two-pass sequence. Recipe 0.8.0 adds a first step in the `plan` rung that closes the line's Pick task and skips when there is none. **Run live (2026-12-03, `ham-laptop-refresh` 0.8.0, run 20261203032600-e4df1770, target `completed`, verify 7/7):** with Pick task required switched on at the receiving stockroom, the line `HARL0001003` started at stage `pick` with one pick task "Pick asset from inventory" (`sn_itam_common_pick_task`, task_name `sn_itam_common_pick`); the recipe found it, closed it with Close Task (`#asset_close_task`), and the line went on to `plan` and the `prepare` task, then schedule, deploy, reclaim and completed as before. The pick task carries both `asset_orderline` (the line, with `asset_orderline_table` = `sn_hamp_hw_refresh_line`) and `asset` (the replacement asset), and the stockroom of the receipt. How to switch the flag on: the field is not on the default stockroom form; open it through the form view `physical_asset_workspace` (`alm_stockroom.do?sys_id=<id>&sysparm_view=physical_asset_workspace`) and Update; it was set for the test and set back to false afterwards (read back). Auto-consume was already on at that stockroom and was not touched. Second empty-value bug fixed in 0.8.1: an unset `existing_aged_asset_tag` made the step that decides whether to create a laptop end empty and stop the run; naming a laptop was never affected.
- Resuming a run past a stage: the waits for Fulfillment and Awaiting delivery used to require that exact stage and stalled on an order already beyond it (0.6.0). 0.6.1 accepts a later stage as well.
- The recipe supports one order per existing eligible asset; several orders need several eligible assets (each needs the job run when its model is lowered, or older assets).
- Why this instance redirects the classic item page stays `UNVERIFIED`.

## Left on the instance

Tagged (source tag in notes or description): the four companies, the 22 models with costs, the vendor catalog items, one aged laptop assigned to a user (now Eligible for refresh true and on refresh order RITM0010006, received, with refresh line HARL0001001 at plan), the Standard Laptop catalog item, the approval group and its two rules, the system property `glide.approval_engine.sc_request`, one stock unit top-up and the request it was sourced for. Untagged changes: the Apple company's Manufacturer flag; the admin user's Location; Auto-consume on one stockroom. The first request, placed before the approval engine property existed, stayed at Not Yet Requested; it and its single item were deleted on 2026-12-02 at the user's request (no tasks, approvals or flow contexts were attached). Three later requests remain: one sourced by the AI agent and two at `sourcing`. The stock order run added: one Mac mini unit in the source stockroom, its request item (complete), a transfer order and line, and rows in the distribution channel table. One refresh order exists (RITM0010006, received; its purchase order PO0010001 received; refresh line HARL0001001 at plan; one new In-stock Dell Pro 14 asset). The earlier failed laptop refresh run stays marked failed at its order step.

## Base-data fixes from the builder's check step (2026-12-30, approved by the user)

| Script | Run | Change |
|---|---|---|
| `155-base-manufacturers.server.js` | `20261230150826-45452ce2` | Vendor turned on for the company Apple (the hand fix in section 1 had set Manufacturer only). 4 other manufacturers already right |
| `124-base-os-by-make.server.js`, `ADD_CHOICES = true`, `SCOPE = 'base'` | `20261230152640-00f53e77` | 2 choices added to `cmdb_ci_computer.os`: Windows 11 Enterprise (`785c2ce893ad1f549cfffc082603d621`) and macOS Golden Gate 27 (`a95cace893ad1f549cfffc082603d62d`). `os` and `os_version` filled on 13 computers: 12 Dell laptops (Windows 11 Enterprise) and the Mac mini ITDSTK000003 (macOS Golden Gate 27) |

- The 13 computers count as base data for the script: their CIs do not carry the source tag in `comments`.
- 3 retired computers still have no OS, on purpose: script 124 leaves retired CIs alone.
- Which update set took the two choices was not read.
- After both runs all 16 checks of the builder were clean, with no queued flows.

## Findings of the first Working estate run (2026-12-31)

- **No pick task when the stockroom does not require one.** Both warehouses have Pick task required off. After Consume the request item went from received straight to `deployment`, with the task "Please deploy item to the user"; it never stopped at `awaiting_pick`.
- **The platform chooses the loaner.** A loaner order whose preparation starts today gets an available loaner at once (`HampLoanerOrderAssetAllocations`, called when the order is inserted). The Prepare form then refused another asset ("Invalid update, Match not found"). A laptop returned minutes earlier can be handed out again.
- **RMA request without tasks.** The Asset RMA Flow reads the request's lines once, right after the request is inserted. RMAO0001003 got no assessment task and its flow stayed Waiting, which fits a flow that ran before the line insert. The first request of the same run was fine. `scripts/19-rma-request.server.js` now checks for the tasks; its restart of the flow is `UNVERIFIED`.
