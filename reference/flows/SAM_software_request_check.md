Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026, last read 2026-11-16; `glide.buildname` is not readable over REST) | Plugin versions: sn_itam_samp 4.1.5, sn_samp 1.0.0 (plugin inventory) | Verified: 2026-12-02 (rlwap4; five items since build sam-2026.12.02.4)

# SAM: existing software check on a software catalog request

While an employee fills in a software catalog item, the form checks what the person the request is for already has, and answers in one of four tiers. The platform has **no out-of-box check** like this on the target instance (no script include, catalog client script or flow step found that compares the requester's allocations or installs with the item, 2026-12-02). This is custom configuration (script 144) built only from SAM's own data.

## Tiers

| Tier | Meaning | What the requester sees | Submit |
|---|---|---|---|
| `same` | They already hold the **same software model** as the item's `model` | Error message and a red field message under "Existing software check": "You already have this software, so this request cannot be submitted." | **Blocked** (onSubmit returns false) |
| `version` | They hold **another software model of the same product** (`cmdb_software_product_model.product` matches): a previous version or another edition | Info message naming what they have; "Why do you need this software?" appears and is mandatory | Allowed with justification |
| `similar` | They hold a product in the **same content library main category** (`samp_sw_product.main_category`, e.g. Visio, Lucidchart, Draw.io, SmartDraw, OmniGraffle are all "Diagramming") | As for `version` | Allowed with justification |
| `none` | Nothing found | "No licence, install or open request for <model> or similar <category> software was found" | Allowed |

Decision (user, 2026-12-02): tiered behaviour; similarity = content library main category (no curated list).

## What counts as "already has" (sources read, in this order)

1. **User allocations**: `alm_entitlement_user.assigned_to` = the person; model = `licensed_by.software_model`.
2. **Device allocations**: `alm_entitlement_asset.allocated_to.assigned_to` = the person (a licence allocated to their computer).
3. **Discovered installs**: active `cmdb_sam_sw_install` where `installed_on.assigned_to` or `assigned_to` is the person; model = `software_model`, product = `norm_product`.
4. **Open requests**: active `sc_req_item` requested for the person whose `cat_item.model` is a software model (the RITM being created is excluded on the server re-check).

The highest tier found wins (`same` > `version` > `similar`). Category comes from the product's `main_category` only, not the `categories` list.

## Components (script `scripts/144-sam-software-request-check.mjs` + `.server.js`)

| Record | Table | Purpose |
|---|---|---|
| `ITAMSoftwareRequestCheck` (global, client callable) | `sys_script_include` | `check(user, catItem, excludeRitm)` returns `{tier, message, matches}`; `getCheck` is the GlideAjax entry |
| "Software entitlement check" (`software_entitlement_check`) | `item_option_new_set` | Reusable: add it to any software item whose `model` is a software model |
| `sw_requested_for` (Requested For, default current user), `sw_check_detail` (read-only), `sw_justification`, `sw_check_result` (hidden) | `item_option_new` | The check's inputs and outputs; they show on the RITM's variables |
| onLoad, onChange of `sw_requested_for`, onSubmit | `catalog_script_client` (applies to the set, UI type All) | Run the check, show or hide the justification, block `same` |
| "ITAM software request check note" (async, insert) | `sys_script` on `sc_req_item` | Re-runs the check on the server and writes the tier, message, the form's tier if different, and the justification to the RITM **work notes** |
| links to five items | `io_set_item` | Microsoft Visio (script 141) and Adobe Acrobat, Microsoft Project, Adobe Photoshop, Lucidchart (script 146); all `pc_software_cat_item` on demo SAM models, Software Procurement Flow |

The request then follows the item's own flow (Microsoft Visio: Software Procurement Flow; fulfilment can use the Now Assist "Help manage software requests" workflow, `SAM_Now_Assist.md` 3.3).

## Items with the check (2026-12-02)

| Item | Model (demo, has a SAM product) | Main category | Price | Free rights |
|---|---|---|---|---|
| Microsoft Visio (script 141) | Microsoft Visio | Diagramming | $250 | 10 |
| Adobe Acrobat (script 146) | Adobe Systems Acrobat | Document Creation | $239 | 38 |
| Microsoft Project (script 146) | Microsoft Project | Project Management | $155 | 10 |
| Adobe Photoshop (script 146) | Adobe Systems Photoshop | Photo Editing | $263 | 27 |
| Lucidchart (script 146) | Lucid Software Lucidchart | Diagramming | $120 | 0 (a request goes to purchase) |

The stock software items are left without the check (user decision 2026-12-02): Access, Acrobat, Adobe Acrobat Pro and QuickTime Pro have stock models with **no SAM product**, so only "same model" could match; Snagit, VMware Fusion, Visio Pro for Office 365, Project Pro for Office 365, OmniGraffle Professional and Adobe Creative Cloud have no model at all. To add the check to another item: give it a demo software model with a product, add its name to script 146 (or 141's pattern) and re-run 144.

Answers each item can show today (server run over the 20 users with an `ITD` computer, 2026-12-02):

| Item | same | version | similar | none |
|---|---|---|---|---|
| Microsoft Visio | 9 | Angelique Schermerhorn (Visio 2016 Standard) | Angelo Ferentz before his own Visio request (now same, see trap 9) | 11 |
| Lucidchart | 2 (Adela Cervantsz, Angelo Ferentz) | none | 7, every Visio holder (e.g. Alissa Mountjoy) | 11 |
| Microsoft Project | 4 (e.g. Allan Schwantd) | Armando Papik (Project 2016 Standard, script 147) | Athena Fontanilla (Smartsheet) | 14 |
| Adobe Acrobat | 9 (e.g. Alissa Mountjoy) | Antony Thierauf (Acrobat 2017 Standard) | Armando Kolm (Microsoft Word) | 9 |
| Adobe Photoshop | none: no one holds Photoshop itself (not built) | Audra Cantu (Photoshop CS6) | Barbara Hindley (Adobe Lightroom) | 18 |

Walked on the portal (no order unless stated): Lucidchart as Alissa Mountjoy = **similar** (her Visio Professional 2021 install); Adobe Acrobat as Alissa Mountjoy = **same** (Acrobat user allocation and install), Order Now blocked, no request. Script 147 added the version and similar requesters for Acrobat, Project and Photoshop (table below); the server run gave each the intended answer, and on the portal Photoshop as Audra Cantu = **version** and Microsoft Project as Athena Fontanilla = **similar** (no order placed).

| Item | Tier | Requester | Holds (through the UI, script 147) |
|---|---|---|---|
| Adobe Acrobat | version | Antony Thierauf | Adobe Systems Acrobat 2017 Standard (new model: edition is Standard, version is 2017), Per Device, on ITD-LT-000022 |
| Adobe Acrobat | similar | Armando Kolm | Microsoft Word (existing platform model, Document Creation), Per Device, on ITD-LT-000023 |
| Microsoft Project | version | Armando Papik | Microsoft Project 2016 Standard (new model), Per Device, on ITD-LT-000024 |
| Microsoft Project | similar | Athena Fontanilla | Smartsheet (existing platform model, Project Management), 1 of 25 rights of the existing tagged User Subscription |
| Adobe Photoshop | version | Audra Cantu | Adobe Systems Photoshop CS6 (new model: version is CS6), Per Device, on ITD-LT-000027 |
| Adobe Photoshop | similar | Barbara Hindley | Adobe Systems Lightroom (new model, Photo Editing), User Subscription |

These six held nothing in Document Creation, Project Management, Photo Editing or Diagramming when picked; check that again before reusing them for another item.

## Stage ladder (one request)

| # | Step (UI) | Result |
|---|---|---|
| 0 | Employee opens the item on the Service Portal (`/sp?id=sc_cat_item&sys_id=<item>`) | onLoad calls the check for Requested for (default: themself); "Existing software check" shows the answer within a second or two |
| 1 | (Optional) change Requested for | The check runs again for that person |
| 2a | `same`: Order Now | Nothing is submitted; the error stays on the form |
| 2b | `version` / `similar`: type the justification, Order Now | REQ and RITM created; the business rule adds the work note "Existing software check at submission: VERSION / ... / Requester justification: ..." |
| 2c | `none`: Order Now | REQ and RITM created; work note "... NONE ..." |

## Demo requesters (script `scripts/145-sam-software-check-personas.mjs`)

| Tier | Requester | What they hold | Walked 2026-12-02 |
|---|---|---|---|
| same | Avery Parbol | Microsoft Visio allocated to laptop ITD-LT-000028, plus open request `RITM0010017` (both from the Now Assist run, 2026-11-30) | Order Now blocked; no request created |
| version | Angelique Schermerhorn | **Microsoft Visio 2016 Standard** (model created in the UI: product Visio, edition is Standard, version is 2016), Per Device perpetual, 1 right, allocated to laptop ITD-LT-000016 | `RITM0010019` / `REQ0010019`, work note VERSION with justification |
| similar | Angelo Ferentz | **Lucid Software Lucidchart** (model created in the UI), User Subscription, allocated to him | `RITM0010020` / `REQ0010020`, work note SIMILAR with justification |
| none | Aileen Mottern | Nothing in Diagramming | `RITM0010018` / `REQ0010018`, work note NONE |

Drivers: `scripts/ui/ham-impersonate-ui.mjs start|end`, `scripts/ui/sp-catalog-order-ui.mjs <item> <label> [--order] [--justify "<text>"]` (screenshots `captures/swchk-*.png`).

## Traps

1. **Many demo users already have Visio installed.** Script 30 installed Microsoft Visio Professional 2021 on many demo laptops, so those users are `same` through their installs. The first persona picks (Abel Tuter, Adela Cervantsz, taken from `allocation-targets.mjs pickUsers`, which prefers users WITH a Visio install) came out `same`. Pick `version`, `similar` and `none` requesters by reading installs and allocations of the product's whole category first.
2. **A user allocation's Assigned to cannot be changed.** The allocation form takes the new user, Save reports success, and the record keeps the old user (`sys_mod_count` 0). A device allocation's Allocated to does change. To move a user allocation, add one for the new user (raise the entitlement's rights if needed) or delete the old one (needs confirmation). Adela Cervantsz therefore keeps a Lucidchart allocation; the Lucidchart entitlement has 2 rights.
3. **`catalog_script_client.cat_variable` is dropped by a REST write** (no error, field stays empty), so the onChange script would never fire. A GlideRecord write keeps it: `144-sam-software-request-check.server.js` sets `IO:<variable sys_id>`, and the `.mjs` verify checks it.
4. **`sys_script.when` "async"** is the deprecated choice; the current "async" is the value `async_always`. **`catalog_script_client.name` is 40 characters**; longer names are cut, which breaks a lookup by name.
5. **The form check runs in the browser.** It can be bypassed (another channel, a script); the server re-check note is what approvers and fulfillers should rely on. It does not cancel anything: a `same` request created another way stays open with a SAME note.
6. **The category is broad for some products.** "Document Creation" holds both Microsoft Word and Adobe Acrobat, so a Word user requesting Acrobat gets `similar`. Suites are not expanded: a Microsoft 365 suite allocation does not count as holding its components (`inferred_suite` is not read). Both are `UNVERIFIED` against what a customer would want; adjust in the script include.
7. **Service Portal messages fade.** `addErrorMessage` / `addInfoMessage` banners do not stay on screen; the field messages under "Existing software check" do (added in build `sam-2026.12.02.3`).
8. **Classic catalog view vs portal.** Employees without roles are sent to `/sp`; `g_form.getUniqueValue()` there returns the catalog item's sys_id, which the check uses. The classic catalog view was not walked (`UNVERIFIED`).
9. **The requester's own open request counts.** After Angelo Ferentz ordered Visio (`RITM0010020`, open in fulfilment), the check for him on Visio is `same` ("open request RITM0010020"), no longer `similar`. Close or cancel demo requests to reset a requester.
10. **The pc_software_cat_item price is not taken from the model.** Script 146 sets it from the entitlement's cost per right so every order is $1,000 or less and the platform approves it at once.
