# rlwap4 HAM Baseline (existing hardware data)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-22 (rlwap4)

> **Historic snapshot (2026-10-22, patch 5a).** The state before the demo builds; the instance will not match it again. Current demo counts and named entities are in `../../manifests/`. Re-read the instance for current platform facts.

What is already in the HAM tables on rlwap4 before any build, and what in `reference/tables/HAM_*.md` was re-checked. Read-only `GlideAggregate`, `sys_choice` and `sys_dictionary` reads, 2026-10-22.

## Re-check of rlwap2-stamped HAM docs

| Item | rlwap2 doc | rlwap4 | Result |
|---|---|---|---|
| `alm_hardware` own columns | 18 | 18 | Same |
| `alm_hardware` mandatory fields | `model_category`, `model`, `quantity` (inherited) | Not re-read | UNVERIFIED on rlwap4 |
| `alm_asset` column count | 144 elements | 131 | Different counting method (this run excluded collection types and rows with an empty element). Not reconciled; UNVERIFIED |
| `install_status` choices (`alm_asset`) | UNVERIFIED | 1 In use, 2 On order, 3 In maintenance, 6 In stock, 7 Retired, 8 Missing, 9 In transit, 10 Consumed, 11 Build | Now verified. `alm_hardware` defines no choices of its own; it inherits these |
| `substatus` choices (`alm_asset`) | UNVERIFIED | 28 distinct values, listed below | Now verified (list has repeats, likely dependent choices per state) |
| `asset_function`, `onboarding_status` | UNVERIFIED | No choice rows on `alm_hardware` | Still UNVERIFIED (may be defined on `alm_asset`, not read) |

`substatus` values: pending_fulfillment, disposed, available, lost, stolen, pending_retirement, sold, reserved, defective, end_of_support, donated, pending_repair, vendor_credit, pending_install, pending_donation, in_repair, pending_disposal, is_shutdown, pre_allocated, pending_transfer, lease_return, pending_evaluation, pending_resale, obsolete, rma, buy_out, recalled, on_hold, legal_hold, quarantine, pending_return, pending_certificate, test.

HAM operational tables found on rlwap4 (own column counts): `sn_hamp_rma_request` 12, `sn_hamp_rma_request_line` 30, `sn_hamp_asset_rma_task` 18, `sn_hamp_loaner_asset_order` 19, `sn_hamp_loaner_asset_task` 3, `sn_hamp_hardware_disposal` 22. The refresh, audit and reclaim tables were not matched by this query; their names were not re-checked.

## Existing `alm_hardware` data (902 rows)

| Measure | Count |
|---|---|
| In use (state 1) | 819 |
| In stock (state 6) | 83 |
| With a stockroom | 83 (all and only the In stock rows) |
| With a CI | 894 |
| With asset tag | 894 (no duplicates) |
| With serial number | 746 |
| With assigned user | 765 |
| With location | 901 |
| With cost | 902 |
| With purchase line | 0 |
| With substatus | 83 |
| Duplicate serial numbers | 3 values |
| Distinct models | 69 |

- **Asset-to-CI link is reciprocal.** All 894 linked hardware rows point to a CI whose `asset` field points back. CI classes: `cmdb_ci_computer` 810, `cmdb_ci_printer` 28, `cmdb_ci_server` 19, `cmdb_ci_win_server` 8, `cmdb_ci_unix_server` 7, `cmdb_ci_netgear` 5, `cmdb_ci_rack` 5, `cmdb_ci_linux_server` 4, `cmdb_ci_msd` 3, `cmdb_ci_aix_server` 2, `cmdb_ci_peripheral` 2, `cmdb_ci_web_server` 1. The other 8 hardware rows have no CI and no asset tag (these match the 8 hardware rows created by `system`; link assumed, UNVERIFIED).
- **Model categories:** Computer 818, Printer 28, Server 19, Windows Server 8, UNIX Server 7, Network Gear 5, Rack 5, Linux Server 4, Storage Device 3, AIX Server 2, Computer Peripheral 2, Web Server 1.
- **Creation:** `admin` 894, `system` 8. Dates range 2018-05-14 to 2026-05-16, with a batch on 2025-11-15 and 2025-11-23 (asset tags `P1000xxx`).
- **No source tag.** No field marks any of this as demo-build data (see CLAUDE.md source-tag rule). The 2025-11 batch and the base-system sample records cannot be separated by `sys_created_by`.
- **Lifecycle (corrected 2026-10-22):** an earlier read reported 902 of 902 populated. That was wrong: the field name used (`lifecycle_stage`) does not exist, so the filter was ignored. The real CSDM fields `life_cycle_stage` and `life_cycle_stage_status` are empty on all 902 `alm_hardware` rows and all 855 `cmdb_ci_computer` rows.

## Reference data under the hardware

- `cmdb_hardware_product_model` 80 (74 with a manufacturer); `cmdb_model_category` 341.
- Stockrooms: 9. Types: Warehouse 7, Central Warehouse 1, empty 1. Only two have a manager (both Aileen Mottern: Santa Monica, San Francisco). Names: San Diego South Warehouse, San Diego Border - Pickup/Dropoff, San Diego North Central - Pickup/Dropoff, Southern California Warehouse (Central Warehouse), San Diego South Central - Pickup/Dropoff, Santa Monica Warehouse, San Diego South - Pickup/Dropoff, San Francisco Warehouse, San Diego North - Pickup/Dropoff.
- Transfer orders: 6 (Delivered 3, Shipment Preparation 2, Draft 1).

## Catalog request approval rules (read 2026-11-17, Australia patch 5b)

Read-only REST reads of `sysrule_approvals`, `sysapproval_approver`, `sc_request`, `sys_user_grmember`. Explains "Catalog flows" step 2 in `../flows/HAM_stage_ladders.md`.

| Rule (`sysrule_approvals`, table `sc_request`) | Active | Condition | Approver | Effect |
|---|---|---|---|---|
| Catalog Request Approval > $1000 (`221bb5a3c611228401581448eda853b4`) | yes | `price>1000^approval=not requested` | group Catalog Request Approvers > $1000 (`220f8e71c61122840197e57c33464f70`, one member: Eric Schroeder); user Fred Luddy also set on the rule | sets approval `requested` |
| Catalog Request Default Approval (`946b5d04c611227801523de07c01838d`) | yes | `price<=1000^approval!=approved` | none | sets approval `approved` |
| Catalog Request Approval for Sales (`221d501cc611228400b1e8770957814c`) | yes | requested-for department = Sales | group Catalog Request Approvers for Sales | sets approval `requested` |
| Catalog Request Start Approval Process (`e44867e5c0a8010a002a7abcbd192a04`) | yes | `approval!=approved^approval=rejected` | none | sets `requested` |
| Requestor's Manager Approves, Requested for Manager Approves, Add Approvers | no | | | |

Requests seen, all opened and requested for `admin` (no manager):

| Request | Price | Request approval rows | Result |
|---|---|---|---|
| `REQ0010007` | 4200 | Eric Schroeder, approved | approved after the approval |
| `REQ0010008` | 3600 | Eric Schroeder, approved | approved after the approval |
| `REQ0010013` | 1600 | Eric Schroeder, approved | approved after the approval |
| `REQ0010014` | 1400 | Eric Schroeder, requested | waiting |
| `REQ0010015` | 800 | none | approved at once; `RITM0010015` (Hardware Inventory Stock Order, quantity 1) at `fulfillment`, `flow_context` Hardware Stock Order Flow, `SCTASK0010010` (Source Request Items) open, RITM approval `requested` |

No `wf_context` on `REQ0010015`, and no journal entry on it. Fred Luddy, named on the > $1000 rule, has no approval row on any of these requests.

## Open questions

- Whether the 8 rows without CI or asset tag are the `system`-created ones.
- What the 3 duplicate serial numbers are.
- Mandatory fields and `asset_function` / `onboarding_status` choices on this release.
- Whether the HAM content-library normalization (5.3M product models) matches any of the 69 models in use.
