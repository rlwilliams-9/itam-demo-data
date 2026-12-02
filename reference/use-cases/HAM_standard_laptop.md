Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026, last read 2026-11-16; `glide.buildname` is not readable over REST) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 (read on patch 5a) | Verified: 2026-12-02 (rlwap4)

# HAM use case: "Standard Laptop", one catalog item whose model the ITAM team changes every year

Employees always order **Standard Laptop**. The catalog item points at one hardware model (the current standard). Once a year the ITAM team points it at the new standard model; the item name, its place in the catalog and the employee's experience do not change, but what gets sourced, its price and the "Current standard" text follow the new model.

## Narrative for the ITAM Demo Builder planner

```text
Employee laptop requests through a single "Standard Laptop" catalog item. The employee never picks a model:
IT Asset Management decides each year which laptop is the standard and points the item at it.

Show an employee in San Diego ordering Standard Laptop on the Service Portal while the standard is the
Dell Pro 14 ($1,400, so the request needs the Catalog Request Approvers > $1000 group approval). The order
is sourced by transfer from Southern California Warehouse to San Diego South Warehouse and deployed.

Then IT changes the standard to the MacBook Air 13-inch (M4). The same employee-facing item now shows
"Current standard: Apple MacBook Air 13 (M4)" at $1,200, and the next order is sourced and deployed as a
MacBook Air. Keep one order that was placed before the change and not yet sourced, to show the trap: it is
now sourced as the new model.
```

## What it builds

| Step | How (real flow) | Script / driver |
|---|---|---|
| 1. The catalog item | `pc_hardware_cat_item` "Standard Laptop": Model = Dell Pro 14, price = model cost, flow **Standard Hardware Asset Request** (`sn_hamp`), catalog and category copied from the stock item. The stock plain `sc_cat_item` "Standard Laptop" is set inactive (decision 2026-12-02: replace it) | `scripts/142-ham-standard-laptop-cat-item.mjs` |
| 2. The yearly change | Item Model, Price, Vendor and the "Current standard" text set to the new model (the edit an admin makes on the item form) | `scripts/143-ham-standard-laptop-swap-model.mjs` (`MODEL=<model number>`) |
| 3. Employee orders | Impersonate the employee, open the item on the Service Portal (`/sp?id=sc_cat_item&sys_id=<item>`), **Order Now**, then **Checkout** in the Order Confirmation dialog | `scripts/ui/ham-impersonate-ui.mjs start "<name>"`, `scripts/ui/sp-catalog-order-ui.mjs <item> <label> --order` |
| 4. Request approval | Over $1000: one `sysapproval_approver` on the REQ for each member of Catalog Request Approvers > $1000; **Approve** | `scripts/ui/ham-flow-ui.mjs act sysapproval_approver sys_id:<id> "#approve"` |
| 5. Sourcing | Catalog task **Source Request Items** > **Source Request**. On the target instance this opens the classic `$source_request.do` page (the reference instance redirects to the Hardware Asset Workspace Sourcing page). **Transfer**, source stockroom, **destination stockroom** (see traps), **Submit** | `scripts/ui/ham-procurement-ui.mjs transfer sys_id:<SCTASK> "<destination stockroom>"` |
| 6. Transfer line tasks | Close in this order: Ready for fulfillment, Prepare for shipment, Ship (tracking number, ship date), Receive, Deliver | `scripts/ui/transfer-order-ui.mjs close|ship sys_id:<task>` |
| 7. Pick and deploy | Asset pick task **Close Task** (`#asset_close_task`), then "Please deploy item to the user" **Close Task** (`#close_sc_task`) | `scripts/ui/ham-flow-ui.mjs act ...` |

Stage ladder of the request item on the target instance (same as the reference instance's Standard Hardware Asset Request ladder, `../flows/HAM_stage_ladders.md`): `waiting_for_approval` > (approve) `fulfilment` (flow context starts here on the target instance, not at order time) > (source) `awaiting_delivery` > (Receive closed) `awaiting_pick` > (pick closed) `pick_complete` > `deployment` > (deploy closed) `complete`, RITM and REQ Closed Complete, asset In use and assigned to the requester.

## Built on rlwap4 (2026-12-02)

Requester Dwain Cuttitta (location 815 E Street, San Diego, served by San Diego South Warehouse; Dell Pro 14 and MacBook Air stock in Southern California Warehouse, reachable by distribution channel).

| Request | Ordered while the item was | Result |
|---|---|---|
| `RITM0010021` / `REQ0010021` | Dell Pro 14, $1,400 | Approved, sourced by transfer (`TOL0010022`, asset `ITD-HW-000047` Dell Pro 14), delivered, picked, deployed: **complete**, asset In use for Dwain. Its Receive task was closed before Prepare and Ship (trap 4): no shipment |
| `RITM0010022` / `REQ0010022` | Dell Pro 14, $1,400 | Approved, **left at `fulfilment`, not sourced**, as the in-flight trap evidence (trap 1) |
| `RITM0010023` / `REQ0010023` | MacBook Air 13" (M4), $1,200 (after the swap) | Approved, sourced by transfer (`TOL0010023`, asset `ITD-HW-000086` MacBook Air), every line task in order, shipment Delivered (tracking `ITD-TRK-STDLAPTOP-C`), picked, deployed: **complete** |

Item state at the end: Standard Laptop points at **MacBook Air 13" (M4)**, $1,200.

## Traps

1. **Requests already placed follow the new model (verified).** The RITM stores the catalog item, not the model, and the Source Request page reads the item's current model. `RITM0010022` was ordered at $1,400 for a Dell Pro 14; after the swap its Source Request page offered **Transferable Stock 8** (the MacBook Air count) instead of 5 (Dell Pro 14). Its price stays $1,400. Before a swap, source (or cancel) the open Standard Laptop requests, or accept that they become the new model. A variable that records the model at order time would only inform the fulfiller; the Source Request page would still use the item's model (`UNVERIFIED` whether any HAM setting changes that).
2. **Destination stockroom is empty for an employee request.** A stock order carries its stockroom variable, so the transfer destination is filled in; an employee request has none, and Submit fails with "Unable to complete operation, review errors below". Pick the stockroom whose service locations include the requester's location (`sn_itam_common_m2m_stockroom_location`; San Diego South Warehouse for 815 E Street). The driver takes it as its third argument.
3. **Employees order on the Service Portal, not in the classic catalog view.** A user without roles is redirected to `/sp`, so `ham-stock-order-ui.mjs` (classic view) creates nothing for them. The portal shows a one-time "Say hello to ServiceNow Otto" modal that hides Order Now, and hardware items open an **Order Confirmation** dialog that needs **Checkout** (the software item did not). `sp-catalog-order-ui.mjs` handles both.
4. **Closing Receive before Prepare and Ship is accepted and skips the shipment.** The platform set Prepare for shipment to Closed Skipped (state 7), left Ship open but state 7, moved the asset into the destination (In stock, Pending install, reserved for the requester), set the line `delivered` and the RITM `received`, and created no shipment. Close the line tasks in ladder order (a driver loop must sort the open tasks; the query order is not the ladder order).
5. **Price and approval follow the model.** Dell Pro 14 ($1,400) needs the > $1000 group approval; MacBook Air ($1,200) still does. A standard model at $1,000 or less is approved by the platform at once and the RITM goes straight to `fulfilment` (`../flows/HAM_stage_ladders.md`, "Catalog flows" step 2).
6. **Approve click on a slow form.** The first Approve click on `RITM0010021`'s approval did not save (the form was still loading); a second click did. Read the request approval back before moving on.
7. **Stock decides the sourcing options.** Consume needs the model In stock / Available in a stockroom that serves the requester's location; Transfer needs a distribution channel into that stockroom; Purchase needs a vendor catalog item for the model (`scripts/23-vendor-catalog-items.server.js`: Dell Pro 14 and MacBook Air 13 have one). A model with none of these can only be sourced after stock is added (`scripts/127-stock-top-up.server.js`).
8. **A new instance may have no stock "Standard Laptop" to copy (seen on Brazil patch 2, 2026-12-02).** Script 142 takes the catalog and category from that stock item by its id. Where it does not exist, the script places the new item in the catalog and category of the HAM item "Hardware Inventory Stock Order" and deactivates nothing. The manufacturers and the Dell Pro 14 model must exist first (script 01; see `../instance-notes/rlwbz1_brazil_patch2_first_build.md`). Run on the target instance after this change: `UNVERIFIED`.

## Re-running the story

Set the item back to the starting model first (`MODEL=PC14250 ... 143`), then order, approve and source as above. Each run adds requests and moves stock; check stock of both models in Southern California Warehouse (`alm_hardware` In stock / available) before a demo.
