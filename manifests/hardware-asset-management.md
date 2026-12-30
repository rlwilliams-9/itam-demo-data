# HAM Dataset Manifest

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 (last read on patch 5a, 2026-10-27; NOT re-read on patch 5b, because the admin role cannot read `sys_plugins`, `sys_app` or `v_plugin`) | Verified: 2026-12-07 enterprise inventory (scripts 148-150 live, verify PASS: 586 user titles, 300 assets `ITD-HW-000091`..`000390`); 2026-12-02 Standard Laptop item, model swap and three portal orders (scripts 142-143, UI walk; tagged counts unchanged except +1 `pc_hardware_cat_item`); 2026-11-17 base-data scripts 123-125 added (dry runs only, tagged counts unchanged); 2026-11-16 (rlwap4 counts re-read on patch 5b: all 6 tagged tables match this manifest; build scripts 01-03, 06, 07, 12, 14 and 16 last verified 2026-10-27 on patch 5a; refresh order `RITM0010014` added and verified 2026-11-17 on patch 5b, untagged catalog order, so the tagged counts are unchanged)

Target: rlwap4 (MCP `zboot`). Baseline before any build is in `reference/instance-notes/rlwap4_ham_baseline.md`. Tag convention: `reference/instance-notes/source_tag_convention.md`.

Status key: **Planned** = proposed, no script yet. **Scripted** = script exists, not run. **Built** = run and verify passed (stamp updated).

## Builds

| Script | Build version | Status |
|---|---|---|
| `scripts/01-hardware-models.mjs` | `ham-2026.12.30.1` | Built with 22 models (`ham-2026.10.22.4`, live run + verify PASS 2026-10-23; 14 created, 8 updated). The two older models added 2026-12-30, `LAT-7430` and `OPT-7090-MFF`: built on rlwbz1 2026-12-30, not run on rlwap4. An older build stamp alone no longer counts as a difference |
| `scripts/02-hardware-assets.mjs` | `ham-2026.10.27.4` | Built (live run + verify PASS 2026-10-27: 30 created (seq 41-70, In stock in Southern California Warehouse), 40 updated for the new stamp; re-run is a no-op) |
| `scripts/03-hardware-cis.mjs` | `ham-2026.10.27.4` | Built (live run + verify PASS 2026-10-27: 70 CIs linked to 70 assets; the first run stopped on a transient HTTP 502 at seq 68 and the re-run finished it; re-run is a no-op) |
| `scripts/06-model-costs.mjs` | `ham-2026.12.30.1` | Built for 22 models (`ham-2026.10.26.1`, live run + verify PASS 2026-10-26). Costs of the two older models ($1,969 and $750): built on rlwbz1 2026-12-30, not run on rlwap4 |
| `scripts/07-model-lifecycles.mjs` | `ham-2026.12.30.1` | Built for 22 models (`ham-2026.10.26.2`, live run + verify PASS 2026-10-26; 66 created). 6 rows for the two older models: built on rlwbz1 2026-12-30, not run on rlwap4 |
| `scripts/157` to `scripts/161` (standard demo set) | `std-2026.12.30.1` | Built on rlwbz1 2026-12-30 (one load through the ITAM Demo Builder; not on rlwap4, whose counts below do not include it). What they load: `reference/use-cases/ITAM_standard_demo_set.md` |
| `scripts/162`, `scripts/163` (stocked estate) | `ham-2026.12.30.2`, `ham-2026.12.30.3` | Run on rlwbz1 2026-12-30 (163 as `.2`, before its `MARKER` setting). What they add: `reference/use-cases/HAM_stocked_estate.md` |
| `scripts/164`, `scripts/165` (working estate) | `ham-2026.12.30.3` | Scripted, not run. What they are for: `reference/use-cases/HAM_working_estate.md` |
| `scripts/08-hardware-contracts.mjs` + `scripts/08-activate-contracts.server.js` | `ham-2026.10.26.3` | Built (REST script created the rows and sets the approver; the server-side script ran Submit For Review and the approval for 3 contracts on 2026-10-27, WAR-001 was done by hand in the UI on 2026-10-26; verify PASS 2026-10-27: 4 contracts all active, 4 rate cards, 22 + 22 link rows; rate card processing not started) |
| `scripts/09-expired-contracts.mjs` + `scripts/09-expired-contracts.server.js` | `ham-2026.10.27.1` | Built (live run 2026-10-27 through the server-side script; REST could not set dates on an expired contract; verify PASS: 3 contracts expired with past dates, 3 rate cards, 15 + 15 link rows; rate card processing not started) |
| `scripts/10-contract-expense-lines.server.js` + `scripts/10-contract-expense-lines.mjs` | `ham-2026.10.27.2` | Built (live run 2026-10-27 through the server-side script, REST verify PASS: 321 expense lines from the 7 contract rate cards, all on covered assets, TCO rolled up on all 30; the daily job "Process FM Costs" continues on schedule) |
| `scripts/12-stockroom-models-rules.mjs` + `scripts/12-stock-rules.server.js` | `ham-2026.10.27.4` | Built (live run 2026-10-27; verify PASS: 5 model links (created by the platform when script 02 stocked the assets, not by the script) and 5 stock rules written server side; REST POST on `alm_stock_rule` is blocked, see source tag table) |
| `scripts/13-stockroom-settings.mjs` | `ham-2026.10.27.5` | Built (live run + verify PASS 2026-10-27: edits all 9 existing stockrooms, no rows created; REST PATCH worked) |
| `scripts/14-stockroom-activity.server.js` + `scripts/14-stockroom-activity.mjs` | `ham-2026.10.27.8` | Built (2 audits written server side; REST verify PASS 2026-10-27, which also checks the orders and shipments below against the real flow: no stage ahead of its tasks, shipments linked to assets, dates within a week of today) |
| `scripts/archive/15-cleanup-empty-transfer-orders.server.js` | n/a | Run 2026-10-27 with the user's confirmation: deleted empty headers `TO0010002`-`4` from a failed first attempt |
| `scripts/16-seed-transfer-orders.server.js` + `scripts/ui/transfer-order-ui.mjs` | `ham-2026.10.27.8` | Built 2026-10-27: orders seeded as drafts and requested, then moved on only by closing line tasks in the UI (nothing seeded at a later stage); 3 orders, 10 lines, 3 platform-created shipments |
| `scripts/archive/17-remove-direct-staged-data.server.js` | n/a | Run 2026-10-27 with the user's confirmation: deleted `TO0010006`, `TO0010007` (stages written directly), their lines and open tasks, and shipments `SHP0001001`-`4` (inserted directly) |

| `scripts/18-disposal-order.server.js` | `ham-2026.10.27.9` | Built 2026-10-27: one disposal order (`HWDIS0001001`, three Mac minis) created as a draft and walked to Completed through the UI; see `reference/flows/HAM_stage_ladders.md` |
| `scripts/19-rma-request.server.js` | `ham-2026.10.27.9` | Built 2026-10-27: one RMA request (`RMAO0001001`, three lines) walked to Completed (on-site repair, off-site repair, off-site replace) |
| `scripts/20-loaner-assets.server.js` + catalog submits | `ham-2026.10.27.9` | Built 2026-10-27: two Latitude 7450 assets flagged `loaner`; two loaner orders submitted through the record producer (`LAO0001001` left waiting, since moved by the flow to Prepare with `065` reserved; `LAO0001002` walked to Completed). 2026-11-17 on patch 5b: `LAO0001003` submitted, prepared with `064`, deployed and reclaimed to Completed with `scripts/ui/ham-loaner-ui.mjs`; `064` back In stock / Available. Script 20 now takes `TAGS` and `DRY_RUN` settings (stamp `ham-2026.11.17.1`); not re-run, both assets were already flagged |
| `scripts/21-reclamation-request.server.js` + `scripts/22-shipping-carriers.server.js` | `ham-2026.10.27.9` | Built 2026-10-27: one reclamation request (`ARR0001003`, two assets) walked to closed; carriers UPS and FedEx added as reference data |
| Lease walk (no script; UI only on `ITD-CTR-LSE-001`) | n/a | 2026-10-27: expiration begun, three of five assets walked to completed (extend, buyout, return), two left at planning |
| `scripts/126-lease-contract.server.js` + UI | `ham-2026.11.17.2` | Built 2026-11-17 on patch 5b: `ITD-CTR-LSE-003` (`CNTR0010013`, Apple, 4-month lease 2026-08-09 to 2026-12-17) over `ITD-HW-000049` to `051`; submitted for review and approved in the UI, lease expiration begun (planning tasks `AT0010113` to `115` open). Verify PASS (1 contract, 3 coverage rows) |
| `scripts/23-vendor-catalog-items.server.js` + catalog and procurement walks (UI) | `ham-2026.10.27.9` | 2026-10-27: vendor catalog items for MBA13-M4 and PC14250; `RITM0010008` (stock order) completed through `PO0010009`; `RITM0010007` (refresh order) sourced through `PO0010010` and two of three refresh lines completed (`HARL0001003` left at reclaim); assets `ITD-HW-000085` to `090` created by the receipts |

Records created by these walks (orders, tasks, platform-created shipments for the disposal (tracking number = the vendor order ID), both RMA ships, both reclamation ships and the lease return, purchase orders `PO0010007`, `PO0010008`, requests, approvals) are platform-made and are not counted in the table below. They are left in place by the user's instruction. Assets they touched: `ITD-HW-000075` to `077` Retired (disposed), `054` Retired (vendor credit), `071` replacement, `064` and `065` flagged loaner, `011` In stock, `012` Pending disposal, `018` Retired (lease return).

| Repair walk and AI agent runs (UI only) | n/a | 2026-10-27: Asset Repair producer submitted for `ITD-HW-000020` (`AO0010004`, troubleshoot task `AT0010079` assigned to Beth Anglin); two AI execution plans created by the platform when the task was assigned (see `reference/flows/HAM_AI_agents.md`) |

| `scripts/archive/24-delete-ritm0010009.server.js` + impersonated order | n/a | 2026-10-27, with the user's confirmation: `RITM0010009` (ordered as admin, wrong requested-for) deleted with its request, task and approval; `RITM0010010` (2 x Apple MacBook Pro 15", requested for Dwain Cuttitta, approved, in Fulfillment) ordered through impersonation as the seed for the sourcing agent |

| `scripts/archive/25-enable-ham-sourcing-trigger.server.js` + UI | `ham-2026.10.27.9` | 2026-10-27 at the user's request: HAM sourcing trigger switched on; Now Assist panel deployment activated (Assistant Designer, no script); `RITM0010011` (Mabel Weeden, 1 x MacBook Pro 15") ordered, approved and assigned to Beth Anglin to test the trigger; Agent Studio manual test run for `RITM0010010` |
| `scripts/26-distribution-channels.server.js` | `ham-2026.10.27.10` | 2026-10-27 at the user's request: Southern California Warehouse set as the central warehouse; 13 inbound distribution channel rows written (3 Warehouse-type stockrooms from Southern California Warehouse rank 1; 5 San Diego Pickup/Dropoff stockrooms from San Diego South Warehouse rank 1 and Southern California Warehouse rank 2). The platform added 13 `outbound` mirror rows itself. Verify: 13 of 13 present |
| `scripts/ui/ham-stock-order-ui.mjs` + `ham-procurement-ui.mjs transfer` + `transfer-order-ui.mjs` (UI) | `ham-2026.10.27.10` | 2026-10-27 at the user's request: `RITM0010013` (Hardware Inventory Stock Order, 2 x Mac mini (M4) into San Diego South Warehouse) approved and sourced by transfer from Southern California Warehouse; the platform created `TO0010010` (lines `TOL0010019`, `TOL0010020`, assets `ITD-HW-000071`, `ITD-HW-000057`) and one shipment (tracking `ITD-TRK-OUT-MACMINI-TO10`); every line task closed in the UI to Delivered. Ladder in `reference/flows/HAM_stage_ladders.md` |
| `scripts/archive/27-disable-ham-sourcing-trigger.server.js`, `scripts/28-reclamation-dropoff-pickup.server.js` + UI | `ham-2026.10.27.12` | 2026-10-27 at the user's request: HAM sourcing trigger "Source hardware requested item" switched off (undoes script 25); two reclamation requests walked to closed through the UI: `ARR0001004` (drop off, `ITD-HW-000013`, line `HARRL0001003`) and `ARR0001005` (pick up, `ITD-HW-000014`, line `HARRL0001004`); refresh line `HARL0001003` finished (`RITM0010007` complete) |
| `scripts/29-disposal-cancel-orders.server.js` + UI | `ham-2026.10.27.13` | 2026-10-27 at the user's request: three disposal orders walked to cancelled through the UI: `HWDIS0001002` (cancelled at Draft, `ITD-HW-000082`), `HWDIS0001003` (at Scheduling, `ITD-HW-000083`), `HWDIS0001004` (at Transit; planned asset `ITD-HW-000078` cancelled first, then the order, `ITD-HW-000084`). Assets `083`, `084` and `078` remain In stock / `pending_disposal` (the platform does not reset substatus on cancel; not changed by script) |
| `scripts/ui/ham-refresh-order-ui.mjs` (UI) | n/a (catalog order through the UI; the platform creates every record, no source tag) | 2026-11-17 at the user's request, on patch 5b: `RITM0010014` / `REQ0010014` (Hardware Asset Refresh Order, single model, 1 x `ITD-HW-000002` Latitude 7450 in use by Adela Cervantsz, replacement Dell Pro 14, price 1,400) ordered as admin; RITM at `waiting_for_approval`, request approval for Eric Schroeder `requested`; the platform set `ITD-HW-000002.refresh_request_line` to the RITM. Left there on purpose as the seed for the laptop-refresh recipe. Rung 0 in `reference/flows/HAM_stage_ladders.md` |
| `scripts/ui/ham-stock-order-ui.mjs`, `ham-sourcing-ui.mjs`, `ham-procurement-ui.mjs`, `transfer-order-ui.mjs`, `ham-flow-ui.mjs` (UI; by hand, then the ITAM Demo Builder recipe `ham-standard-hardware-request` 0.1.0, run `20261119181257-4a3c6832`) | n/a (catalog orders through the UI; the platform creates every record, no source tag) | 2026-11-19 at the user's request, **on rlwap2, not rlwap4** (Australia patch 5b): Standard Hardware Asset Request orders of Apple MacBook Pro 15" walked to complete, as admin for admin. By hand: `RITM0012085` (consume, asset `AT49302`), `RITM0012084` (transfer, `AT99302`, line `TOL0011035` on the older open `TO0011015`), `RITM0012086` (purchase, `PO0012020`, new asset **`ITD-HW-000085`**, serial `ITDMB0085`). Recipe run, verify 16/16: `RITM0012087` (consume), `RITM0012088` (transfer, `TOL0011036`), `RITM0012089` (purchase, `PO0012021`, new asset **`ITD-HW-000086`**). All six assets are In use, assigned to System Administrator. The rlwap2 tags `ITD-HW-000085` and `086` are different assets from the rlwap4 ones of the same tag. Then run `20261119182652-bb970f56` (consume, to `deployment`, verify 5/5) and Close Task on its deploy task: `RITM0012090` complete, `AT49301` In use for System Administrator. Recipe 0.1.1: `RITM0012091` (consume, `AT49300`). Run `20261119184611-97d152f8` stopped at sourcing: no transferable stock, so `RITM0012092` is left approved with `SCTASK0012087` open. Recipe 0.2.0 run `20261119185740-17f2fb65` (verify 11/11): script 127 (build `ham-shr-2026.11.19.17f2fb`) added **`ITD-HW-000087`** to San Diego South Warehouse, then `RITM0012093` transferred it (`TOL0011037`, new order `TO0011018`) and deployed it; `RITM0012094` purchased **`ITD-HW-000088`** (`PO0012022`). Both are In use for System Administrator. Run `20261119191113-95acd38e` (consume, verify 5/5): script 127 added **`ITD-HW-000089`** to Southern California Warehouse, then `RITM0012095` consumed and deployed it. Run `20261119193406-a4ebf315` (consume, built from the ITAM Demo Builder's build-by-numbers form, verify 5/5): script 127 added **`ITD-HW-000090`** to Southern California Warehouse, then `RITM0012096` consumed and deployed it |
| `scripts/142-ham-standard-laptop-cat-item.mjs` | `ham-2026.12.02.1` | Built 2026-12-02 (live run, verify PASS 6/6; re-run skips): `pc_hardware_cat_item` "Standard Laptop" (tag in `meta`), flow Standard Hardware Asset Request, model Dell Pro 14 at first. Stock `sc_cat_item` "Standard Laptop" (`04b7e94b4f7b4200086eeed18110c7fd`, was **active**, Lenovo Carbon X1 text, $1,100, flow Service Catalog item request) set inactive: reactivate it to undo |
| `scripts/143-ham-standard-laptop-swap-model.mjs` | `ham-2026.12.02.2` | Built 2026-12-02 (`MODEL=MBA13-M4`, verify PASS): Standard Laptop now points at **MacBook Air 13" (M4)**, $1,200 |
| `scripts/148-base-user-titles.server.js` | `base-2026.12.07.1` | Built 2026-12-07 at the user's request (bulk update confirmed): 586 active people given a department title (were empty), 1 leftover `itam-demo-data` marker title cleared on a non-person account, 38 people with a real title kept, 38 system/service accounts left out. Verify PASS (0 people without a title, 0 marker titles). Base data, no tag: audit trail in syslog `TITLES SET` |
| `scripts/149-ham-enterprise-in-use.server.js` | `ham-2026.12.07.1` | Built 2026-12-07 (live, verify PASS): 200 In-use assets `ITD-HW-000091`..`000290` for all 142 active US users (a laptop each; a Mac mini or OptiPlex desktop for Development, IT, Product Management, Finance). CIs `ITD-LT-`/`ITD-DT-<seq6>`, tagged. 20 are past the 36-month useful life. Old base-data assets those users hold were left alone |
| `scripts/150-ham-enterprise-in-stock.server.js` | `ham-2026.12.07.2` | Built 2026-12-07 (live, verify PASS): 100 In-stock assets `ITD-HW-000291`..`000390` over all 9 California stockrooms; substates as entered: 80 Available, 8 Defective, 7 Pending repair, 5 Pending disposal (none changed by the platform) |
| Standard Laptop walk (UI: `ham-impersonate-ui.mjs`, `sp-catalog-order-ui.mjs`, `ham-flow-ui.mjs`, `ham-procurement-ui.mjs transfer`, `transfer-order-ui.mjs`) | n/a (orders through the portal as Dwain Cuttitta; the platform creates every record, no source tag) | 2026-12-02 at the user's request: `RITM0010021` (Dell Pro 14, transfer `TOL0010022`, `ITD-HW-000047`, **complete**; Receive closed before Prepare/Ship, so no shipment), `RITM0010022` (Dell Pro 14 price, approved, **left at fulfilment unsourced**: in-flight trap evidence, its Source Request page now offers MacBook Air), `RITM0010023` (MacBook Air after the swap, transfer `TOL0010023`, `ITD-HW-000086`, shipment tracking `ITD-TRK-STDLAPTOP-C` Delivered, **complete**). Both assets In use, assigned to Dwain Cuttitta. See `reference/use-cases/HAM_standard_laptop.md` |

From 2026-11-20 the Demo Builder's HAM recipes (RMA, disposal, reclamation, loaner, lease, laptop refresh, stock order) create the assets each build walks with script 128 (`ITD-HW-` tags, `comments` marker `purpose:provision <run id>.<item key>#<n>;`) instead of taking demo assets from this set by position, so builds no longer consume the set. First builds with script 128 on 2026-11-20 created seven assets, `ITD-HW-000100` to `000106` (two loaners, a leased MacBook Pro 14, two RMA laptops, an OptiPlex disposed, a reclaimed laptop); the evidence is in `reference/instance-notes/rlwap2_patch5b_reverification.md`. They are build data and are not counted in the demo set above.

Scripts 02 and 03 read the asset set from `scripts/lib/hardware-set.mjs`. Script 06 updates the models from 01 and leaves their description tag and build stamp as 01 wrote them.

## Record counts per table

Counts are for source-tagged rows added by the scripts, on top of the baseline.

| Table | Baseline (rlwap4) | Added by build | Script | Status |
|---|---|---|---|---|
| `cmdb_hardware_product_model` | 80 | 22 | 01 | Built |
| `alm_hardware` | 902 | 84 (40 + 30 stock assets seq 41-70 + 14 supply-stockroom assets seq 71-84) | 02 | Built |
| `cmdb_ci` children | 855 computers | 84 | 03 | Built |
| `cmdb_hardware_model_lifecycle` (Internal rows) | 9 Publisher rows on demo models (written by the HAM job, untouched) | 66 | 07 | Built |
| `alm_stockroom` | 9 | 0 (reuse existing) | | Built (reused) |
| `alm_m2m_stockroom_model` | 28 | 5 (Southern California Warehouse x Dell Pro 14, MacBook Air 13, Mac mini, Latitude 7450, CW9172I) | 12 | Built |
| `alm_stock_rule` | 6 | 5 (same stockroom and models; restock from San Diego South Warehouse; Mac mini and CW9172I below threshold) | 12 | Built |
| `ast_contract` | 111 (stock, untagged) | 7: `ITD-CTR-WAR-001`, `-MNT-001`, `-MNT-002`, `-LSE-001` (active); `-WAR-002`, `-MNT-003`, `-LSE-002` (expired, past dates) | 08, 09 | Built |
| `clm_m2m_contract_asset` | stock rows, untagged | 37 (22 from 08, 15 from 09) | 08, 09 | Built |
| `fm_contract_rate_card` | 0 | 7 (`ITD-RC-` plus the same keys) | 08, 09 | Built |
| `clm_m2m_rate_card_asset` | 0 | 37 (22 + 15). 15 orphan rows (empty rate card) from a defect in the first REST run of 09 were deleted on 2026-10-27 by `scripts/archive/11-cleanup-orphan-rate-card-assets.server.js` (confirmed by the user; verify PASS) | 08, 09, 11 | Built |
| `fm_expense_line` (source `ast_contract`, rate card `ITD-RC-`) | 0 | 321 (33 + 8 + 40 + 160 + 28 + 12 + 40) | 10 | Built |
| `sn_itam_common_m2m_stockroom_channel` | 0 | 26 (13 inbound written by script 26, 13 outbound mirrors created by the platform) | 26 | Built |

CI count note: the platform's "Create CI on insert" rule (verified, `AssetandCI.createCI`) creates one CI per asset when script 02 inserts it, named after the model. Script 03 adopts those CIs, renames them `ITD-<type>-<seq6>`, tags them and creates a CI only if an asset has none. So 40 CIs total, not 80. Confirmed on the live run: the rule fired for all 40 assets, and script 03 found exactly one CI per asset. After the build `alm_hardware` has 942 rows and `cmdb_ci_computer` 889 (the 34 added are 30 computers plus 4 servers, a child class).

## Named entities

### Hardware models (script 01)

Lookup key: manufacturer + model number. Manufacturer and category are resolved by name at run time.

| Manufacturer | Model | Model number | Category |
|---|---|---|---|
| Dell Inc. | Latitude 7450 | LAT-7450 | Computer |
| Dell Inc. | OptiPlex Micro 7020 | OPT-7020-MFF | Computer |
| Apple | MacBook Pro 14-inch (M4) | MBP14-M4 | Computer |
| Lenovo | ThinkPad T14 Gen 5 | T14-G5 | Computer |
| Hewlett-Packard | EliteBook 840 G11 | EB-840-G11 | Computer |
| Dell Inc. | PowerEdge R760 | PE-R760 | Server |
| Cisco | Catalyst 9300-48P | C9300-48P | Network Gear |
| Hewlett-Packard | LaserJet Enterprise M611dn | M611DN | Printer |
| Dell Inc. | Dell Pro 14 | PC14250 | Computer |
| Dell Inc. | Dell Pro 16 | PC16250 | Computer |
| Dell Inc. | Dell Pro Precision 5 14S | PW514260 | Computer |
| Apple | MacBook Air 13-inch (M4) | MBA13-M4 | Computer |
| Apple | MacBook Air 15-inch (M4) | MBA15-M4 | Computer |
| Apple | MacBook Pro 16-inch (M4) | MBP16-M4 | Computer |
| Apple | Mac mini (M4) | MACMINI-M4 | Computer |
| Cisco | Catalyst 9300X-48HX | C9300X-48HX | Network Gear |
| Cisco | Catalyst 9300X-48TX | C9300X-48TX | Network Gear |
| Cisco | C9350-48HX Smart Switch | C9350-48HX | Network Gear |
| Cisco | C9350-48P Smart Switch | C9350-48P | Network Gear |
| Cisco | Catalyst 9610R Chassis | C9610R | Network Gear |
| Cisco | CW9172I Wi-Fi 7 Access Point | CW9172I | Network Gear |
| Cisco | Secure Firewall 4215 | FPR4215-NGFW-K9 | Network Gear |
| Dell Inc. | Latitude 7430 (2022; not on rlwap4 yet) | LAT-7430 | Computer |
| Dell Inc. | OptiPlex 7090 Micro (2021; not on rlwap4 yet) | OPT-7090-MFF | Computer |

All models have `useful_life` = 36 (months). The 14 added in `.4` come from manufacturer pages checked 2026-10-22 (Dell Pro codes from dell.com listings; Apple identifiers and Cisco SKUs from apple.com and cisco.com), with the vendor identifier in the description. Model numbers are invented short codes, not vendor part numbers (Cisco SKUs and the Dell model codes are used as-is). All eight manufacturers already exist on rlwap4 as `core_company` rows with `manufacturer=true` (checked 2026-10-22). Existing models on rlwap4 are 2012-era base-system data; the script found no existing row for any of the eight before creating them.

### Assets and CIs (scripts 02, 03)

40 assets, `ITD-HW-000001`..`000040`, serial `ITD<type><seq6>`, CI `ITD-<type>-<seq6>`. Seq runs across models in this order:

| Seq | Model | Count |
|---|---|---|
| 1-8 | Latitude 7450 | 8 |
| 9-12 | OptiPlex Micro 7020 | 4 |
| 13-18 | MacBook Pro 14-inch (M4) | 6 |
| 19-24 | ThinkPad T14 Gen 5 | 6 |
| 25-30 | EliteBook 840 G11 | 6 |
| 31-34 | PowerEdge R760 | 4 |
| 35-37 | Catalyst 9300-48P | 3 |
| 38-40 | LaserJet Enterprise M611dn | 3 |

States: In use 32 (laptops and desktops get an assigned user; servers, switches and printers do not), In stock 4 (seq 10, 20, 30, 40; stockroom set; substatus `available`, which the platform sets on insert, except seq 20 `defective`), Retired 4 (seq 5, 15, 25, 35; substatus `pending_disposal`). Users are the first 60 active users with a location and department, ordered by user name, picked by seq. Purchase date is 2023-01-15 plus 23 days per seq; warranty is 3 years (5 for servers and switches). Cost is per model (1650, 980, 2199, 1580, 1490, 12400, 6900, 720).

### Stockroom stock (scripts 02, 03, 12)

Seq 41-70, all In stock and `available` in Southern California Warehouse, purchase dates 2026-08 to 2026-09:

| Seq | Model | Count | Stock rule (threshold / order size) |
|---|---|---|---|
| 41-48 | Dell Pro 14 (PC14250) | 8 | 5 / 10 |
| 49-54 | MacBook Air 13-inch (M4) | 6 | 3 / 6 |
| 55-60 | Mac mini (M4) | 6 | 8 / 10, below threshold |
| 61-66 | Latitude 7450 | 6 | 4 / 8 |
| 67-70 | CW9172I Wi-Fi 7 Access Point | 4 | 5 / 8, below threshold |

Rules restock from San Diego South Warehouse (`restocking_option` = stockroom), not a vendor: the platform rule "Managed Stockroom for Vendor" aborts a vendor rule unless the stockroom has a manager with an email, and Southern California Warehouse has none. After the daily job "Populate model and stockroom data" was run once (2026-10-27) `sn_asset_model_and_stockroom` showed supply 8, 6, 6, 6, 4 for these models, demand 0. No transfer orders were generated by the rules or the stock.

Purchase dates for seq 41-70 are relative to the run date (`purchasedDaysAgo` in `lib/hardware-set.mjs`, 90 to 45 days back, 3 days apart within a run), set at creation only; a re-run never moves them. The 30 rows built on 2026-10-27 were created with the same offsets from that day.

### Stockroom settings (script 13)

Edits to the 9 existing stockrooms, at the user's request (not demo rows, no source tag). Every stockroom now has Pick task required (the "Warehouse tasks required" setting), Auto-consume, Auto-transfer and Auto-purchase true, and a manager with an email: Beth Anglin on the seven that had none, Aileen Mottern kept on San Francisco and Santa Monica. Before: all four flags false on all 9. Purpose, as stated by the user: Auto-consume, Auto-transfer and Auto-purchase let the agentic workflow "Help manage hardware requests" pull from the stockroom (not checked on the instance; UNVERIFIED). After the change no transfer orders or purchase orders were created within the check window; whether auto-transfer acts on below-threshold rules later (Mac mini, CW9172I) is UNVERIFIED.

### Supply stockroom stock (script 02, seq 71-84)

San Diego South Warehouse (the source of the stock rules' restocking): 8 Mac mini (M4) `ITD-HW-000071`-`78` and 6 CW9172I `ITD-HW-000079`-`84`, In stock, available, purchase dates 40 and 35 days before the build. Script 02 now leaves assets reserved by a transfer order line (substatus `pending_transfer`) alone, because resetting them would undo the transfer.

### Stockroom activity (scripts 14, 16, UI driver)

The rule: nothing is seeded at a stage, and no shipment is inserted. Orders are seeded as drafts, requested with the platform's stage handler, and moved on by closing their line tasks (Close Task in the UI). All dates are relative to the build.

| Order | Route | Lines | Where it is after the build | Shipment (platform-created) |
|---|---|---|---|---|
| `TO0010005` | Southern California Warehouse to San Diego North P/D | 3 Dell Pro 14 (`ITD-HW-000041`-`43`) | Fully shipped | `SHP0001006` in transit, outbound, tracking `ITD-TRK-OUT-DELLPRO14` |
| `TO0010008` | San Diego South Warehouse to Southern California Warehouse | 4 Mac mini (`ITD-HW-000071`-`74`) | Received: assets now in the warehouse, available | `SHP0001007` delivered with a receive date, inbound |
| `TO0010009` | San Diego South Warehouse to Southern California Warehouse | 3 CW9172I (`ITD-HW-000079`-`81`) | Fully shipped | `SHP0001005` in transit |
| Audits | Southern California Warehouse | `ITD demo cycle count` (+1 day), `ITD demo annual audit` (+3 days) | New | n/a |

Also on the instance: `TO0010001`, a platform draft that predates the builds (untouched).

What the real flow does (verified 2026-10-27, in the UI): the stage field is read-only and the line menu has no Ship action; each line has the tasks Ready for fulfillment, Prepare for shipment, Ship and Receive. Closing a task moves the line to that task's stage, and the order follows its lines (Partially shipped, then Fully shipped). Closing Ship (tracking number, ship date) makes the platform create a shipment, linked to the assets in `sn_itam_common_m2m_shipment_asset`, one per tracking number, with `shipment_quantity` = lines. Closing Receive moves each asset into the receiving stockroom, makes it available, and delivers the shipment with a receive date. The Inbound lane needs that receive date, so inbound shows only after receipt. Direct stage writes start the same flows but leave tasks open behind the stage, which this build avoids; script 14 verifies it.

Effects: Mac mini in the warehouse went from 6 to 10 (threshold 8, so no longer low stock) after the real receipt. Seen in the Hardware Asset Workspace (`/now/hardwareassetworkspace`): the Task timeline shows `SHP0001006` Outbound and `SHP0001007` Inbound on the build day, `TO0010005` and `ASTAUD0001001` on the next day; Stock rules gauges show Good stock for Mac mini and Latitude and Low stock at the threshold for Dell Pro 14. Screenshots in `captures/` (`scw-*`, `sdsw-*`, `ws-*`).

Caveats: the requested date of `TO0010005` is one day ahead of the build (script option `off`), so the timeline plots it tomorrow. A draft cannot be requested from the classic form (Submit exists only on the new-record form), so script 16 calls `TransferOrderStageHandler.pushStageFromTO(order, 'requested')` for that one transition.

### Model costs and TCO benchmark (script 06)

Rough demo estimates, not market prices. Benchmark = cost x 1.8 (`cmn_asset_tco_benchmark_cost` on `cmdb_model`). The first eight costs match the asset costs in `lib/hardware-set.mjs`.

| Model number | Cost | Benchmark | | Model number | Cost | Benchmark |
|---|---|---|---|---|---|---|
| LAT-7450 | 1650 | 2970 | | MACMINI-M4 | 800 | 1440 |
| OPT-7020-MFF | 980 | 1764 | | C9300X-48HX | 12000 | 21600 |
| MBP14-M4 | 2199 | 3958 | | C9300X-48TX | 9000 | 16200 |
| T14-G5 | 1580 | 2844 | | C9350-48HX | 10000 | 18000 |
| EB-840-G11 | 1490 | 2682 | | C9350-48P | 5000 | 9000 |
| PE-R760 | 12400 | 22320 | | C9610R | 30000 | 54000 |
| C9300-48P | 6900 | 12420 | | CW9172I | 1100 | 1980 |
| M611DN | 720 | 1296 | | FPR4215-NGFW-K9 | 25000 | 45000 |
| PC14250 | 1400 | 2520 | | PC16250 | 1600 | 2880 |
| PW514260 | 2400 | 4320 | | MBA13-M4 | 1200 | 2160 |
| MBA15-M4 | 1400 | 2520 | | MBP16-M4 | 3000 | 5400 |

Threshold: the instance property `sn_itam_common.asset_tco_benchmark_threshold_percentage` is 75 and is not changed. Asset status stays `not_reached` until expenses raise asset TCO above purchase cost; contract-based expenses are a later step. UNVERIFIED: whether the monthly job `ITAM Common - Update Average Assets TCO for Models` overwrites the benchmark values.

### Model lifecycles (script 07)

22 models x 3 phases (General availability = `availability`, End of support, End of life), `lifecycle_type=internal`, `source=internal`, risk low / high / very high per phase, Phase end date blank. `end_of_sale` is used as an anchor but not stored. Each row's `description` is the source tag plus `basis:`.

Date order: Content Library date for the model's linked library entry, else a vendor-policy rule, with GA dates the library lacks from web results or invented estimates.

| Basis | Rows |
|---|---|
| `library` (C9300-48P all three phases; MBA13-M4 and MBA15-M4 GA) | 5 |
| GA `web` (OptiPlex Micro 7020 and PowerEdge R760 unconfirmed or month-only; T14 Gen 5, MacBook Pro 14, MacBook Pro 16 and Mac mini from web results) | 6 |
| GA `estimate` (invented, not checked with the vendor) | 13 |
| End of support and end of life `rule from GA date` or `rule from library end of sale` | 42 |

Rules (months): PCs sale 24, support +60, life +72; Apple sale 18, support +60 (vintage), life +84 (obsolete); servers sale 48, support +36, life +48; Cisco sale 72, support +60 (policy: 5 years after end of sale), life = support; printers sale 36, support +60, life +72. Offsets are from end of sale. Sources and caveats: vendor policy read 2026-10-26 (Cisco end-of-life policy, Apple vintage and obsolete list; Dell publishes no schedule, HP and Lenovo found nothing).

Per-model GA dates are in `GA_DATES` in the script. Only near-term end of support: LaserJet M611dn 2027-10-01. Publisher rows (C9300-48P, MBA13-M4, MBA15-M4) sit beside the Internal ones. UNVERIFIED: whether the weekly "HAM - Hardware Lifecycles" job leaves Internal rows alone; `current_lifecycle_phase` was false on all 66 rows right after the run.

### Users

None created; existing rlwap4 users and stockrooms are reused. From script 148 (2026-12-07) every active person has a job title that fits their department (pools in the script), which scripts 151 and 152 use to pick software consumers.

### Enterprise inventory (scripts 149, 150, 2026-12-07)

Story: a US workforce on current hardware, with stock to fulfil from. Find the rows with `commentsLIKEpurpose:ent-inuse` (In use) and `commentsLIKEpurpose:ent-stock` (In stock).

| Set | Tags | Count | Contents |
|---|---|---|---|
| In use (149) | `ITD-HW-000091`..`000290` | 200 | 142 laptops, one per active US user, by department: Development MacBook Pro 14/16 or Dell Pro Precision 5 14S; IT Latitude 7450, ThinkPad T14 Gen 5, Dell Pro Precision; Sales MacBook Air 13/15, Dell Pro 14, EliteBook 840 G11; Customer Support Dell Pro 14/16, Latitude 7450; Product Management MacBook Air 15, MacBook Pro 14; Finance EliteBook; HR MacBook Air 13, Dell Pro 14. Plus 58 desktops (30 Mac mini, 28 OptiPlex Micro 7020) for Development, IT, Product Management, Finance. Purchase dates 30-1229 days ago; 20 past the 36-month life (refresh candidates). Warranty 3 years from purchase |
| In stock (150) | `ITD-HW-000291`..`000390` | 100 | Southern California Warehouse 40, San Diego South Warehouse 20, San Francisco Warehouse 15, Santa Monica Warehouse 15, each of the 5 San Diego pickup/drop-off rooms 2. Available 80 (bought 15-195 days ago), Defective 8 and Pending repair 7 (200-620 days), Pending disposal 5 (Latitude 7450 x3, ThinkPad T14 x2, 1150-1310 days). Models: Dell Pro 14/16, MacBook Air 13/15, MacBook Pro 14/16, Latitude 7450, ThinkPad T14, EliteBook 840, Dell Pro Precision, OptiPlex, Mac mini, Catalyst 9300X-48HX, C9350-48HX, CW9172I |

After the build (read 2026-12-07): `alm_hardware` In use 1,062, In stock 229, Retired 9, In transit 7; tagged demo hardware In use 224, In stock 144. CI classes of the 300 new CIs: Computer 290, Network Gear 10.

## Base data fixes (scripts 123-125, build `base-2026.11.17.1`, 2026-11-17, dry runs only)

These scripts change **untagged base CIs**, not the demo dataset, so the record counts in this manifest do not change. Rules and target values: `reference/tables/CMDB_Base_Data_Realism.md`; the source-tag exception and the audit trail: `reference/instance-notes/source_tag_convention.md`. Each live run is a bulk update on base data and needs the user's confirmation; none has been run.

| Script | What it fixes | rlwap4 dry-run plan (`SCOPE='base'`) |
|---|---|---|
| `123-base-cpu-ram.server.js` | CPU and RAM on servers and install hosts, fill-only | 83 CIs: 40 servers, 43 install hosts (40 Intel MacBooks, 3 Dell Pro 14); failed 0 |
| `124-base-os-by-make.server.js` | Blank OS by class/make; real Macs showing Windows; wrong-manufacturer rows reported | 2 fills, 2 reported (an ASUS with make Apple, a storage switch), 0 Macs showing Windows; failed 0 |
| `125-base-host-env-owner.server.js` | `environment` and `assigned_to` on install hosts, fill-only | 43 hosts / 65 installs get environment Production; 0 owner gaps; failed 0 |

## New-instance setup (scripts 155, 156, build `base-2026.12.29.1`, written 2026-12-29, not run yet)

For an instance that lacks what the builds look up (first seen on Brazil patch 2). They add setup records, not demo assets, so the counts in this manifest do not change. Both are idempotent and write only what is missing.

| Script | What it adds | Scope of the change |
|---|---|---|
| `155-base-manufacturers.server.js` | Dell Inc., Apple, Lenovo, Hewlett-Packard, Cisco as manufacturer and vendor (up to 5 companies created or flagged) | Companies only |
| `156-catalog-request-approval.server.js` | Approver group with one member, two approval rules, property `glide.approval_engine.sc_request` (up to 5 records). Nothing where the "Service Catalog Request" workflow exists | **Every catalog request on the instance** |

## Open decisions

- Size and mix of the asset set and the states shown were chosen by Claude as defaults (40 assets; In use, In stock, Retired; no On order, In maintenance or Missing). Change `lib/hardware-set.mjs` and bump both build versions to alter them.
- New CIs were chosen over reusing existing ones, so the demo set is separable and cleanable.
- Whether the new models should also be matched to the HAM content library (`HAM_Hardware_Model_Normalization.md`).
- (Resolved) `comments` tag and `ITD-HW-` asset tags read back unchanged on the live run. Whether the CI sync copies the tag onto the auto-created CI is still unknown; script 03 sets it either way.
