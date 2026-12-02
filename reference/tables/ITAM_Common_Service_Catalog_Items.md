Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026, last read 2026-11-16; `glide.buildname` is not readable over REST) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 (read on patch 5a) | Verified: 2026-12-02 (rlwap4; dictionary and `sys_db_object` reads, two items built and ordered)

# ITAM Common: catalog items for hardware and software requests

How a catalog item has to be set up so an employee can order a laptop or a software title and HAM / SAM can fulfil it. Use cases built on it: `../use-cases/HAM_standard_laptop.md` (one item, model changed yearly) and `../flows/SAM_software_request_check.md` (existing software check on a software item).

## Classes

| Table | Parent | Own fields | Used for |
|---|---|---|---|
| `sc_cat_item` | (catalog base) | `model` (ref `cmdb_model`), `vendor` (ref `core_company`), `price` (price), `flow_designer_flow` (ref `sys_hub_flow`), `workflow` (ref `wf_workflow`, legacy), `sc_catalogs` (glide_list `sc_catalog`), `category` (ref `sc_category`), `meta` (string, search keywords, not shown on the item page), `no_cart`, `no_order_now`, `use_sc_layout` | Generic items. The `model` field exists on the base table but the form only shows it on the product classes |
| `pc_product_cat_item` | `sc_cat_item` | `vendor_catalog_item` (ref `pc_vendor_cat_item`), `product_id`, `upc`, `features`, `specs`, `auto_created` | Product catalog base |
| `pc_hardware_cat_item` | `pc_product_cat_item` | none | Hardware items. `model` = a `cmdb_hardware_product_model` |
| `pc_software_cat_item` | `pc_product_cat_item` | none | Software items. `model` = a `cmdb_software_product_model` |

Active items on rlwap4 (2026-12-02): 76 `sc_cat_item`, 24 `pc_hardware_cat_item`, 11 `pc_software_cat_item`, 87 record producers, plus content items, order guides and standard change producers.

## What makes an item fulfillable by HAM or SAM

- **Hardware:** class `pc_hardware_cat_item`, `model` set, `flow_designer_flow` = **Standard Hardware Asset Request** (`sn_hamp`, published; on the target instance also a local copy "Procurement Process Flow - Hardware" bound to Apple MacBook Pro 15"). The Source Request page sources the item's **current** `model` (stock in serving stockrooms, transfer by distribution channel, purchase from the model's `pc_vendor_cat_item`). A plain `sc_cat_item` (the stock "Standard Laptop", "Developer Laptop (Mac)", "Sales Laptop" on rlwap4) has no model on its form and runs "Service Catalog item request", so HAM cannot source it.
- **Software:** class `pc_software_cat_item`, `model` = a software model with entitlements, `flow_designer_flow` = **Software Procurement Flow** (global). The Now Assist "Help manage software requests" workflow only accepts a RITM whose `cat_item.model` is a software model with unused rights (`../flows/SAM_Now_Assist.md` 3.3). Most stock software items on the target instance have no model (Snagit, VMware Fusion, Visio Pro for Office 365, Project Pro for Office 365, OmniGraffle Professional, Adobe Creative Cloud).
- The RITM stores `cat_item`, not the model. Anything that reads the model later (sourcing, the SAM agent) reads the item's model at that moment.

## Creating an item (real flow)

A catalog admin creates the item in Service Catalog > Maintain Items (or the product catalog modules). Scripts in this repo create the same record by REST, copying catalog and category from a stock item, and tag it in `meta` (`../instance-notes/source_tag_convention.md`):

| Script | Item |
|---|---|
| `scripts/141-sam-now-assist-software-cat-item.mjs` | Microsoft Visio (`pc_software_cat_item`, demo Visio model, Software Procurement Flow) |
| `scripts/142-ham-standard-laptop-cat-item.mjs` | Standard Laptop (`pc_hardware_cat_item`, Standard Hardware Asset Request); deactivates the stock "Standard Laptop" |
| `scripts/143-ham-standard-laptop-swap-model.mjs` | Points Standard Laptop at another model (model, price, vendor, text) |
| `scripts/146-sam-software-cat-items.mjs` | Adobe Acrobat, Microsoft Project, Adobe Photoshop, Lucidchart (`pc_software_cat_item` on demo SAM models with a product, Software Procurement Flow) |

The business rule "HAM - Validation over ZTR" (`sc_cat_item`, before insert/update when the flow changes) did not object to binding Standard Hardware Asset Request on insert (2026-12-02).

## Variable sets and catalog client scripts

- `item_option_new_set` (fields `title`, `internal_name`, `type` `one_to_one`, `description`, `order`), linked to items through `io_set_item` (`sc_cat_item`, `variable_set`, `order`). Variables (`item_option_new`) point at the set through `variable_set`.
- Variable types used: 31 Requested For (sets the request and RITM requested for on the portal; default `javascript:gs.getUserID()`), 2 Multi-line text, 6 Single-line text.
- `catalog_script_client`: `applies_to` `set` + `variable_set` (or `item` + `cat_item`), `type` onLoad / onChange / onSubmit, `ui_type` 10 (All: desktop, portal, mobile), `applies_catalog` true. An onChange script names its variable in `cat_variable` as `IO:<item_option_new sys_id>`.
- **Traps:** a REST write of `cat_variable` is dropped silently (set it server side); `name` is 40 characters (longer names are cut); a client script on a set runs on every item that carries the set.

## Ordering as an employee

- Users without roles are sent to the **Service Portal** (`/sp?id=sc_cat_item&sys_id=<item>`). The classic catalog view (`com.glideapp.servicecatalog_cat_item_view.do`) is only reachable for users with roles; `scripts/ui/ham-stock-order-ui.mjs` uses it and creates nothing for an employee.
- The portal shows a one-time "Say hello to ServiceNow Otto" modal that hides Order Now ("Got it" closes it).
- Hardware items on the target instance open an **Order Confirmation** dialog after Order Now (Request for, Delivery Information, Special instructions) and need **Checkout**; the Visio software item submitted at once. Which item setting decides this is `UNVERIFIED`.
- Driver: `scripts/ui/sp-catalog-order-ui.mjs <item> <label> [--order] [--justify "<text>"]` (impersonate first with `ham-impersonate-ui.mjs`).
- Request approval depends on the request total: over $1000 the "Catalog Request Approvers > $1000" group approves; $1000 or less the platform approves at once (`../flows/HAM_stage_ladders.md`, "Catalog flows").
