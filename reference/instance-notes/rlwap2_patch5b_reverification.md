# Patch 5b re-verification of the HAM findings (2026-11-19)

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_hamp 15.0.0, sn_itam_common 15.0.0, sn_samp 1.0.0 (rlwap2, `sys_store_app`) | Verified: 2026-11-19 (rlwap2, read-only queries; runs on rlwap2 2026-11-18 and 19 and on rlwap4 2026-11-17)

Why this exists: four findings docs carried patch 5a stamps while both lab instances report patch 5b, so the ITAM Demo Builder preflight flagged them as possibly stale. This note lists the evidence each section was checked against on patch 5b, so the stamps in those docs can be read with it. Sections with no evidence here are marked "Not re-verified on patch 5b" in their doc. rlwap4 also reports patch 5b (checked 2026-11-16); its plugin versions were 15.2.0 (sn_hamp) and 15.1.4 (sn_itam_common) when last read and were not read again.

## Driven end to end on patch 5b (ITAM Demo Builder runs, real UI flow)

| Workflow | Instance, date | Run | Records (read back by REST) |
|---|---|---|---|
| Disposal draft to completed, Documentation with certificate | rlwap2, 2026-11-19 | `20261119213232-ad51ee77`, `20261119221059-262e22bc` | `HWDIS0001009`, `HWDIS0001011` completed, certificate attached; `HWDIS0001010` left at Confirmation |
| Disposal draft to Transit | rlwap4, 2026-11-17 | `20261117192310-1a3b9216` | `HWDIS0001006` at Transit |
| RMA on-site repair, off-site repair, replace | rlwap2, 2026-11-18 | `20261118022004-6be3194d` | `RMAL0001103`, `RMAL0001104`, `RMAL0001105` completed |
| Loaner submit, prepare, deploy, reclaim | rlwap2, 2026-11-18 and 19 | `20261118022824-d7a8bb4b`, `20261119222425-f63e293b` | `LAO0001003`, `LAO0001004` completed |
| Reclamation by ship (to pending_received) and drop-off (to closed_complete) | rlwap4, 2026-11-17 | `20261117193424-bd319c9b` | `ARR0001014`, `ARR0001015` |
| Lease: fresh contract, approval, expiration, return, extend, buyout, return with settlement | rlwap2, 2026-11-18 and 19 | `20261118044859-3f75c8d6`, `20261118045740-e8be501e`, `20261119163455-3896109c` | `CNTR0011013` to `CNTR0011016`, settlement `AT0012135`, `PO0012019` |
| Stock order by transfer to in_transit; approval skipped at $1000 or less | rlwap4, 2026-11-17 | `20261117200100-b6495a2f` | `RITM0010016`, `TO0010011` |
| Standard Hardware Asset Request by consume, transfer and purchase, deploy by Close Task | rlwap2, 2026-11-19 | `20261119181257-4a3c6832`, `20261119184105-143eca58`, `20261119185740-17f2fb65`, `20261119191113-95acd38e`, `20261119221740-2e79aa1a` | `RITM0012087`, `RITM0012088`, `RITM0012089`, `RITM0012091`, `RITM0012093`, `RITM0012094`, `RITM0012095`, `RITM0012100`, `RITM0012101`; `PO0012021`, `PO0012022`, `PO0012024` |

Not driven on patch 5b: disposal cancel (any stage), reclamation by pick-up, a ship reclaim past pending_received, the refresh ladder after rung 0 (refresh lines and their tasks), RMA "not repaired, change to off-site", loaner waitlist and approval, rate cards and expense lines, the Adoption Services guided setups, SAM jobs run by UI.

## Read on rlwap2, 2026-11-19 (read-only)

- `sys_hub_flow` in scope `sn_hamp`: 23 active records, 17 flows and 6 subflows, all published except Zero Touch Asset Refresh Flow (draft). Names as in `reference/flows/HAM_flows.md`.
- Starter business rules active, with the tables and timing in `HAM_flows.md`: Trigger RMA request flow, Handle RMA action change (also on `sn_eam_rma_order_line`), Trigger hardware asset reclamation flow, Trigger hardware asset reclaim line flow, Trigger Hardware Asset Refresh Line Flow, Trigger Loaner Asset Request flow, Check disposal task completion (before, `sn_hamp_hw_asset_disposal_task`).
- UI actions: disposal **Cancel** (`cancel_disposal`) condition is stage `draft`, `scheduled` or `in_transit`; loaner **Reclaim** (`early_return`) condition is stage `deployed` and no reclaim task; **Begin lease expiration process** condition `HAMContractManagementUtils.canBeginLeaseExpirationProcess(current)`; contract **Submit For Review** (`ast_contract`) needs role `contract_manager` (admin passes) and a draft that is not approved or under review.
- Contracts: `ast_contract.state` and `substate` are `read_only=true`; rules Manage Contract Lifecycle, Create Approval Record, Warranty expiration update on Asset, Calculate Totals with Tax (contract and rate card tables), Update Contract, Update Contract Lifetime Cost, Verify rate card's start and end dates, LeaseAssetCovered Update - Handle assets, Expense roll up for Asset TCO are active; `com.sn_itam.enable_flow_designer.contract_approval` is `true`; `sys_trigger` "Process FM Costs" is `trigger_type` 11 (next 2026-11-20 09:00 UTC); rate card `distribute_cost` choices are `per_user`, `per_asset`, `on_value`, `to_contract`; the four hard-coded contract model sys_ids resolve to Lease, Warranty, Maintenance and Service Contract.
- Stage choices (`sys_choice`, active, English): disposal `draft`, `scheduled`, `in_transit`, `pending_certificate`, `documentation`, `completed`, `cancelled`; RMA line `assess`, `repair`, `ship`, `vendor_confirmation`, `receive`, `completed`, `cancelled`; loaner `new`, `prepare`, `deployed`, `completed`, `cancelled` (no `waiting_for_approval` or `request_approved` entries); reclaim line `ready`, `pending_received`, `pending_evaluation`, `closed_complete`, `closed_skipped`; lease contract asset `stage` adds `lease_return_settlement` to the values in the doc. `sc_req_item.stage` lists only `waiting_for_approval`, `fulfillment`, `delivery`; the Standard Hardware Asset Request stages (`fulfilment`, `awaiting_delivery` and on) are flow stage values, confirmed by the runs above.
- The Hardware Asset Workspace record page `/now/hardwareassetworkspace/record/sn_hamp_hardware_disposal/<sys_id>` opened `HWDIS0001011` (tabs Details, Planned Assets, Hardware Disposal Tasks, Disposed Assets, Shipment lines).
- Record numbers repeat in 13 of the 19 HAM tables checked (disposal orders and tasks, `sc_req_item`, `sc_task`, `sc_request`, `proc_po`, RMA requests, lines and tasks, transfer order line tasks, reclamation requests, reclamation candidates). The number counter (`sys_number_counter`) is below existing numbers in the table's own format for disposal orders (3 numbers above it), transfer orders, transfer lines and transfer line tasks (2 each), loaner orders (4) and reclamation candidates (500 or more; the next number, `RCC0000557`, already exists). The RMA, reclaim, loaner and contract asset task tables have no counter of their own (they take `AT` numbers). Read with the ITAM Demo Builder data-health check "repeated-record-numbers".

## Builds that create their own assets (script 128), 2026-11-20

Demo Builder runs on rlwap2 (story 1 again), each build first entering its assets with `scripts/128-provision-assets.server.js`. All verify steps passed (60 of 60).

| Recipe | Run | Records | New asset and where the flow left it |
|---|---|---|---|
| ham-standard-hardware-request 0.2.2 | 20261120220735-681afde7 | RITM0012105, 0106, 0107 | (no script 128; stock top-up 127 as before) |
| ham-loaner 0.3.0 | 20261120221207-43b5d46a | LAO0001007, LAO0001008 | ITD-HW-000100 In use (deployed); ITD-HW-000101 In stock / Available (reclaimed) |
| ham-lease-expiry 0.4.0 | 20261120221541-975c4262 | CNTR0011018 | ITD-HW-000102 MacBook Pro 14, entered In use, Retired / lease_return |
| ham-rma 0.3.0 | 20261120221915-0abf47d8 | RMAO0001108, RMAO0001109 | ITD-HW-000103 back In stock / Available (on-site completed); ITD-HW-000104 In transit (off-site, vendor confirmation) |
| ham-disposal-order 0.3.0 | 20261120222234-5dafd42b | HWDIS0001013 | ITD-HW-000105 OptiPlex Micro 7020, Retired / disposed |
| ham-asset-reclamation 0.2.0 | 20261120222553-e301c436 | ARR0001016 | ITD-HW-000106 still In use, assigned (drop-off, pending received) |

Each asset has a CI made by the platform. Comments carry `purpose:provision <run id>.<item key>#1;`.

Later the same day:

| Recipe | Run | Records | Result |
|---|---|---|---|
| ham-laptop-refresh 0.4.0 | 20261120225039-b0dc4174 (resumed three times) | RITM0012108, 0109, 0110; PO0012027 | aged ITD-HW-000107 to 000109 ordered; order C sourced by purchase on the workspace Sourcing page; verify 14/15 (stage_waiting: the total is $1000 or less, approved at once) |
| ham-stock-order-transfer 0.3.0 | 20261120230726-6ba09b34 | RITM0012112, TOL0011042 | unit ITD-HW-000111 entered in San Diego South - Pickup/Dropoff, transferred to in transit; verify 5/5 |

Instance facts read on the way: San Diego South Warehouse's inbound channel stockrooms on rlwap2 are San Diego South - Pickup/Dropoff and San Diego North - Pickup/Dropoff (not Southern California Warehouse). The stopped run 20261120230244-7071fb64 left RITM0012111 at fulfillment, unsourced, and ITD-HW-000110 In stock in Southern California Warehouse.

Remaining paths, the same day:

| Recipe | Run | Records | Result |
|---|---|---|---|
| ham-rma 0.3.0, off-site replace | 20261120231208-60cf18de | RMAO0001110 | returned ITD-HW-000112, replacement ITD-HW-000117 (both script 128); verify 9/9 after one resume ('Frame was detached' on the ship task) |
| ham-lease-expiry 0.4.0, extend and buyout | 20261120231341-fe4b1673 | CNTR0011019, PO0012028, PO0012029 | ITD-HW-000113, 000114 (In use when leased); verify 13/13 |
| ham-asset-reclamation 0.2.0, ship and pick-up | 20261120231815-3beb4dfd | ARR0001017, ARR0001018 | ITD-HW-000115, 000116 to closed complete; verify 10/10 |

## SAM Per Core positions on rlwap2, 2026-11-23 (read-only)

Read to size Per Core rights for the ITAM Demo Builder recipe `sam-publisher-position` 1.2.0. Nothing was written.

| Model | Metric | Latest result | Owned | Consumed | Available | Unlicensed installs | True-up |
|---|---|---|---|---|---|---|---|
| Microsoft SQL Server 2019 Enterprise | per core for microsoft | RR0001073 (2026-11-23) | 1050 | 1652 | -602 | 151 | 57372.75 |
| Microsoft SQL Server 2017 Enterprise | per core for microsoft | latest read (2026-06-15) | 8000 | 1501 | 6499 | 0 | 0 |

- The SQL Server 2019 Enterprise installs sampled sit on `cmdb_ci_win_server` VMs (`virtual` true, for example 1 x 8 cores, 5 x 1, 2 x 4) with no allocation.
- All 18 Windows Server 2019 Standard installs are on 2-vCPU VMs with no host, so a Windows Server Per Core (host metric) position is not reachable on rlwap2 without host CIs.
- rlwap2 has seven "Per Core" metrics in `samp_sw_license_metric`: values `per core`, `per core for microsoft`, `per core for redhat`, `per core with cal for microsoft`, `per physical core for microsoft`, `per virtual core for microsoft`, and one with an empty value.
- `samp_sw_default_metric_attribute` returned HTTP 403 to `admin` over REST.
- **First live Per Core build** (ITAM Demo Builder run 20261123204333-184d10a8, recipe 1.2.0): sizing gave 6 rights (3 packs of 2) for SQL Server 2017 Enterprise and 590 (295 packs) for SQL Server 2019 Enterprise, as planned. Both entitlements were published on **Per Core (with CAL)** (`per core with cal for microsoft`), because the driver took the picker's first match. RR0001074 then read: 2019 Enterprise Per Core (with CAL) 590 owned / 11528 consumed / 147 unlicensed / true-up 150,375,624, and Per Core 1050 / 1047 / 0 unlicensed. 2017 Enterprise Per Core (with CAL) 6 owned / 0 consumed, and Per Core unchanged (8000 / 1501). Both entitlements carry the source tag `build:sam-position-2026.11.23.184d10`.
- **Clean-up and re-run:** both Per Core (with CAL) entitlements were deleted through the builder's Undo (2 deletes, user-approved), and RR0001075 restored the figures (2019 Enterprise Per Core 1050 / 1652 / 151 unlicensed; 2017 Enterprise 8000 / 1501). Re-run 20261123205746-21975b81 (recipe 1.2.1) created 6 rights (3 x 2) for 2017 Enterprise and 590 (295 x 2) for 2019 Enterprise on `per core for microsoft`, tagged `build:sam-position-2026.11.23.21975b`. Its verify passed against RR0001075, which had started before the entitlements existed, so it was not a real check. RR0001076 (Execute Now after both were published) read two Per Core rows per model. 2019 Enterprise: existing 1050 owned / 1347 consumed / 94 unlicensed / true-up 27511.51, and new 590 / 579 / 11 available. 2017 Enterprise: existing 8000 / 1669 / 6331 available, and new 6 / 0 / 6 available. That state is left as the demo.
- **Planner build** (run 20261123212742-3cc20b8b, recipe 1.2.2, from the use-case narrative): created and updated nothing (7 skipped), reused RR0001076, and passed all 10 checks. On RR0001076's split rows the recipe would now size SQL Server 2019 Enterprise at 286 rights; nothing was bought, because the tagged entitlement exists.

## Microsoft server licensing builds (2026-11-23)

ITAM Demo Builder recipes `sam-windows-server-edition` and `sam-sql-server-sa`, with findings repo script 129.

- **Windows Server 2025 attempt** (run 20261123220957-1bc17fcf, recipe 0.1.0). Script 129 made `ITD-WS-C17FCF-HOST01`, 14 VMs and 15 installs ("Microsoft Windows Server 2025 Standard", version 10.0.26100, publisher Microsoft). The Windows Server 2025 Standard and Datacenter software models were created on the model form (content definitions DMAP0287393 and DMAP0287392). The discovery model `Microsoft.Microsoft Windows Server 2025 Standard.10.0.26100` was normalized as `missed`. The run waited, then was stopped with a builder restart. It left the servers, installs and two models, all tagged, and no licences.
- **Windows Server 2022 build** (run 20261123224948-35eec91f, recipe 0.2.0).
  - Servers: `ITD-WS-EEC91F-HOST01` (2 x 16 cores) and 14 VMs (4 cores each).
  - Discovery model: the installs joined the normalized `Microsoft.Microsoft Windows Server 2022 Standard.2022`, already mapped to the 2022 Standard model.
  - Licences:
    - Standard: 32 cores, Perpetual (`product_type` full), at 74, allocated 32 to the host.
    - Datacenter: 16 cores, Perpetual + SA, at 423, start 2024-01-08, end 2027-01-07, `maintenance` true, `maintenance_expiration_date` empty.
  - RR0001077: all 8 checks passed. The host's optimization row read current Standard (32 cores) at 2,368 and recommended Datacenter (32 cores) at the physical layer at 1,212.80, saving 1,155.20.
- **Windows Server 2022 build from the planner** (run 20261125162111-8f546340, recipe 0.2.0 defaults, planned from the use-case narrative, 2026-11-25).
  - Host `ITD-WS-546340-HOST01` and 14 VMs; Standard 32 cores allocated to the host; Datacenter 16 cores Perpetual + SA, 2024-01-10 to 2027-01-09, `maintenance_expiration_date` empty.
  - RR0001085: all 8 checks passed, with the same optimization row as the first build: current Standard (32 cores) at 2,368, recommended Datacenter (32 cores) at 1,212.80, saving 1,155.20, 14 VMs.
  - Datacenter 2022 licences already on the instance: 8000 cores at 16.86, 300 Perpetual + SA at 599. With the build's 16 at 423, they give the weighted average of 37.90 per core used for the Datacenter price.
- **SQL Server SA builds** (recipe `sam-sql-server-sa`; all left in place, tagged by estate key). Each build had 3 hosts, 12 VMs, and 2 licences: Perpetual for the VMs' cores, and Perpetual + SA, 8 cores, ending 2027-01-07.

  | Run | Recipe | Layout | Cluster | Reconciliation | Result |
  |---|---|---|---|---|---|
  | 20261123230349-a0a06017 | 0.1.1 | VMware, SQL 2014, no edition | ITD-SQ-A06017-CL01 | RR0001078 | no result for the 2014 Enterprise model |
  | 20261123232858-53761f81 | 0.2.0 | VMware, SQL 2019, edition Enterprise | ITD-SQ-761F81-CL01 | RR0001079 | installs on the reconciled discovery model, but no software model and no cluster row |
  | 20261123235459-10dc069e | 0.3.0 | Nutanix, copied from Cluster16 | ITD-SQ-DC069E-CL01 | RR0001080 | same as the 2019 VMware run |

  Compared with a reconciled install on Cluster16_HOST1_Computer1, the only differences are `created_by_application_pattern` and `software_model_source`.
- **SQL Server SA build, verified** (run 20261124204955-373f79ef, recipe 0.4.0, 2026-11-24).
  - Servers and installs: Nutanix cluster ITD-SQ-3F79EF-CL01, 3 hosts, 12 guests; SQL Server 2019 Enterprise installs with `created_by_application_pattern` true.
  - Licences: 48 cores Perpetual at 7,562, and 8 cores Perpetual + SA at 9,452 (2024-01-09 to 2027-01-08, `maintenance_expiration_date` empty).
  - RR0001082, all 6 checks passed. Installs on the 2019 Enterprise model. The cluster's optimization row: current consumption empty, current cost 4,699.47 = recommended cost; recommended "Enterprise Licenses with SA (48 cores licenses)" at the virtual layer; savings 0.
  - The first two attempts of the licence step timed out: the workspace form's Product Details section was collapsed for this user. The driver now expands it.
- **SQL Server SA build from the planner, verified** (run 20261125065457-cf7f53e6, recipe 0.4.0 defaults, planned from the use-case narrative, 2026-11-25).
  - Nutanix cluster ITD-SQ-7F53E6-CL01; licences 48 cores Perpetual and 8 cores Perpetual + SA (2024-01-10 to 2027-01-09, `maintenance_expiration_date` empty).
  - RR0001083, all 6 checks passed. The cluster's optimization row: current "Microsoft SQL Server 2019 Enterprise Licenses (96 cores licenses)" at 1,174,001.92 (the hosts' physical cores); recommended "... Enterprise Licenses with SA (48 cores licenses)" at the virtual layer at 4,699.47; savings 1,169,302.45; 12 VMs.
  - The same reconciliation rewrote the row for the earlier cluster ITD-SQ-3F79EF-CL01 with identical values, so its saving is no longer 0. Why RR0001082 left current consumption empty for that cluster is `UNVERIFIED` (possibly the first reconciliation after its installs got their software model).

