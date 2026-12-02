# ITAM Common: Rate Cards, Expense Lines and Asset TCO

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4, sn_eam 10.0.0 | Verified: 2026-10-27 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

The cost-management tables (`fm_*`, Financial Management) that turn a contract's rate card into expense lines on assets, and the asset TCO fields those lines roll into. Contracts themselves are in `ITAM_Common_Contracts.md`; the chain is drawn in `../relationships/Contract_Asset_Cost_Chain.md`; the daily job is in `../flows/ITAM_Common_flows.md` and `../relationships/job_to_table_map.md`.

Source: `sys_db_object`, `sys_dictionary`, `sys_choice`, business rules, script includes (`FMCostProcessor`, `FMUtils`, `ExpenseLine`, `ExpenseAllocator`, `AssetCommonTCORollUpUtils`) and the scheduled job read on rlwap4 on 2026-10-26 and 2026-10-27, Stats API counts, and the live build and verification of scripts 08, 09 and 10. Anything not read is `UNVERIFIED`.

## Table map

| Table | Parent | Label | Rows (2026-10-27) |
|---|---|---|---|
| `fm_rate_card` | none (root) | Rate Card | 136 = 129 stock task rate cards + 7 demo contract rate cards |
| `fm_recurring_rate_card` | `fm_rate_card` | Rate Card (adds interval, dates, distribution) | parent of the three below |
| `fm_contract_rate_card` | `fm_recurring_rate_card` | Contract Rate Card | 7 (all demo) |
| `fm_ci_rate_card_cost` | `fm_recurring_rate_card` | Rate Card Cost | 0 |
| `fm_distribution_cost` | `fm_recurring_rate_card` | Distribution Cost | 0 |
| `fm_task_rate_card` | `fm_rate_card` | Task Rate Card | 129 (stock) |
| `fm_labor_rate_card`, `fm_ci_rate_card` | `fm_rate_card` | Labor, CI Rate Card | 0, 0 |
| `clm_m2m_rate_card_asset` | none | Assets a rate card covers | 37 (all demo; 15 orphans were created and deleted on 2026-10-27, see Known issues) |
| `clm_m2m_rate_card_user` | none | Users a rate card covers | 0 |
| `fm_ci_rate_card_cmdb_ci_m2m` | none | CI Rate Cards (CIs under a CI rate card) | not counted |
| `fm_expense_line` | none | Expense Line | 3,846 = 3,525 stock + 321 demo contract lines |
| `fm_expense_allocation_rule`, `fm_expense_allocation` | none | Allocation rules and results | 2, 0 |
| `sn_itam_common_m2m_asset_expense` | none | Parent-asset roll-up links (`asset`, `expense_line`, both mandatory and read-only) | 0 |

## fm_rate_card family: key fields

`M` mandatory, `R` read-only in the dictionary. `fm_rate_card`: `name` (string 40), `number` (R), `short_description` (80), `description` (string 4000, the demo tag goes here), `active`, `base_cost` (currency), `amount` (currency, R, labelled Total cost), `tax_rate`, `tax_cost` (R), `sales_tax`, `cost_center`, `summary_type`, `order`, `condition` and `table` (used by CI rate cards), `last_processed` (R).

`amount` is calculated from `base_cost` by the rule "Calculate Totals with Tax" (before insert, or when `base_cost`, `sales_tax` or `tax_rate` change). With sales tax off it equals `base_cost` (verified on all seven rate cards). Set `base_cost`; do not rely on writing `amount`.

`fm_recurring_rate_card` adds:

| Field | Notes |
|---|---|
| `interval` | `daily`, `weekly`, `weekly2` (every 2 weeks), `monthly`, `monthly2` (every 2 months), `quarterly`, `semiannual`, `yearly` |
| `recurring` | boolean. If false the processor sets `next_process` to empty after the first run |
| `start_date` (M), `end_date` | `end_date` defaults to the contract end if empty |
| `next_process` | date the next period is due; starts at `start_date` |
| `distribute_cost` | `per_asset`, `on_value`, `per_user`, `to_contract` (choices on `fm_contract_rate_card`) |
| `distribution_value` | `cost` or `residual` (used by `on_value`) |

`fm_contract_rate_card` adds `contract` (reference `ast_contract`, M and R) and `allocation` (`contract` or `asset`; not used by the processor, left unset). Rules: the rate card's dates must lie inside the contract's `starts`..`ends` and `start_date` must be before `end_date`; `next_process` is raised to `start_date` if earlier; changing `end_date` rewrites `removed` on the rate card's asset and user rows; the rule "Update Contract" sets the contract's `ratecard`, `payment_amount`, `total_cost` and `tax_*` from the active rate cards. A POST for a contract that is not draft or active returned HTTP 403 (an expired contract).

`clm_m2m_rate_card_asset`: `rate_card` (reference `fm_rate_card`, M), `asset` (reference `alm_asset`, M), `added` (M), `removed`. No rule creates these rows; they must be inserted. `clm_m2m_rate_card_user`: `rate_card`, `user` (M), `added` (M), `removed`.

## fm_expense_line: key fields

| Field | Type / target | Notes |
|---|---|---|
| `number` | string 40 | `EXP` plus digits |
| `date` | glide_date | The period date for rate card lines (`next_process`) |
| `month` | string 40 | `yyyy-mm` |
| `amount` | currency | |
| `source_table`, `source_id` | table_name, document_id | What incurred the cost: the contract (`ast_contract`) for rate card lines; the CI or asset class for lines created with an asset |
| `asset` | reference `alm_asset` | The asset the cost belongs to. This is what the TCO roll-up reads |
| `ci`, `task`, `contract`, `user`, `cost_center`, `fixed_asset` | references | Other cost targets |
| `rate_card` | reference `fm_rate_card` | The rate card that produced the line (empty for lines created with an asset) |
| `cmn_expense_category` | choice | `configuration`, `purchase_asset`, `purchase_part`, `resold_value`, `contract_warranty`, `contract_maintenance`, `contract_service`, `contract_lease`, `contract_other`, `labor_general`, `labor_maintenance`, `labor_repair`, `shipment`, `software`, `utilities` |
| `category`, `summary_type` | string | `summary_type` choices: `run_business`, `grow_business`, `transform_business` |
| `type` | string | `recurring` or `one-time` |
| `state` | string | `pending` then `processed` (set by the daily allocation job) |
| `process_date` | glide_date_time | When the allocation job processed it |
| `parent`, `base_expense`, `inherited` | reference, reference, boolean | Derived lines (CI parents, task splits) |
| `short_description` | string 80 | For rate cards: rate card description plus the contract name |

Stock lines (3,525): by source class the bulk are `alm_consumable` 1,790, `cmdb_ci_computer` 838, AI digital assets 718, `alm_license` 77, printers and servers and network gear the rest; by category `purchase_part` 1,772, `purchase_asset` 1,562, blank 151, `configuration` 40. None has a rate card. Lines created when a demo asset is inserted are category `configuration`, source the CI class, amount equal to the asset cost (for example 1,650 on a Latitude 7450).

## How a rate card becomes expense lines

`FMCostProcessor.processDateRange(sysClass, record, startDate)` (global script include):

1. Select active `fm_recurring_rate_card` rows (optionally one class, optionally one record) where `next_process <= startDate` or `last_processed` is empty.
2. For a contract rate card, take the contract only if its state is `active` or `expired`, `next_process` is in the past (today counts), and `next_process` is before `end_date` (or `end_date` is empty).
3. By `distribute_cost`: `per_asset` splits the amount evenly across `clm_m2m_rate_card_asset` rows where `added <= next_process` and `removed` is empty or after `next_process`; `on_value` splits by the assets' `cost` or `residual` (the first asset takes the rounding remainder); `per_user` splits across the user rows and creates lines with `user` set and no asset; anything else creates one line against the contract.
4. Each line is made with `ExpenseLine`: `source_table`/`source_id` the contract, `rate_card` set, `date` = `next_process`, `type` recurring, `state` pending, and for asset splits `asset` set through `setSourceField('alm_asset')`.
5. `next_process` moves forward one interval, `last_processed` is stamped (the rule "Update Contract Lifetime Cost" then recomputes `ast_contract.lifetime_cost`).

One call produces one period per rate card. The instance runs it itself: the scheduled job "Process FM Costs" (a `sys_trigger`, daily 08:00 UTC) calls `processDateRange("", "", gs.endOfYesterday())`. So history for a rate card with a start date in the past builds up one period per day unless it is caught up by repeated calls (script 10). A caught-up rate card produces nothing more. The monthly "Process Last Month CI Costs" and "Process Last Month Distribution Costs" jobs are inactive; the "TEST: Process (all dates)" UI action needs `glide.cost_mgmt.test_mode=true` (unset).

After the insert, the rules on `fm_expense_line` run: category from the source ("Populate expense category on exp line": contract model decides `contract_warranty`, `contract_maintenance`, `contract_service`, `contract_lease` or `contract_other`; a purchased asset gives `purchase_asset`; a child part `purchase_part`; a CI `configuration`); "Set Asset value from task or CI"; and "Expense roll up for Asset TCO". The daily "Process Expense Allocation" job (08:30 UTC) moves lines from `pending` to `processed`; no allocation rule matched the demo contract lines (`fm_expense_allocation` has 0 rows).

## Asset and model TCO fields

| Table | Field | Type | Notes |
|---|---|---|---|
| `alm_asset` | `cmn_asset_tco` | currency, R | Sum of `amount` of every `fm_expense_line` with this `asset`, plus lines linked through `sn_itam_common_m2m_asset_expense`. Set by `AssetCommonTCORollUpUtils.queryAndpopulateAssetTCO` |
| `alm_asset` | `cmn_asset_tco_benchmark_status` | string | `not_reached`, `approaching`, `reached`, from the model benchmark and the property `sn_itam_common.asset_tco_benchmark_threshold_percentage` (75) |
| `cmdb_model` | `cmn_asset_tco_benchmark_cost`, `cmn_asset_tco_benchmark_threshold` | price | Set on the demo hardware models by script 06 |
| `cmdb_model` | `cmn_average_assets_tco` | currency, R | Set by a monthly job (`Update Average Assets TCO for Models`) |

The roll-up runs only for hardware and enterprise (EAM) class assets, as a delayed job (10 seconds) per inserted or changed line. Observed: all 30 covered demo assets matched their line sums within a minute of 321 lines being created. On the target instance 48 of 942 `alm_hardware` rows have a non-zero TCO (which 48 is UNVERIFIED; the 30 contract-covered demo assets are among them).

## Demo data

| Item | Stock | Demo | Script |
|---|---|---|---|
| `fm_contract_rate_card` | 0 | 7: `ITD-RC-WAR-001` (monthly), `-MNT-001` (quarterly), `-MNT-002` (monthly, on_value by cost), `-LSE-001` (monthly), `-WAR-002` (yearly), `-MNT-003` (quarterly), `-LSE-002` (quarterly) | 08, 09 |
| `clm_m2m_rate_card_asset` | none attributable | 37 (22 + 15), one per covered asset per rate card | 08, 09 |
| `fm_expense_line` from rate cards | 0 | 321 = 33 + 8 + 40 + 160 + 28 + 12 + 40; 310 `pending`, 11 `processed` at verification | 10 (and the daily job for the first 11) |

The expected line counts follow from periods x assets per rate card. Totals per rate card: 594, 1,384, 3,800, 11,200, 6,048, 540, 6,000.

## Known issues and UNVERIFIED

- 15 orphan rows in `clm_m2m_rate_card_asset` with an empty `rate_card`, created 2026-10-27 14:43:53 UTC by a defect in the first REST run of script 09 (it inserted links after the rate card POST failed with 403). They had no effect on the processor. Scripts 08 and 09 now never write a link with an empty parent, and the 15 rows were deleted on 2026-10-27 by `scripts/archive/11-cleanup-orphan-rate-card-assets.server.js` after the user confirmed (it refuses to delete unless exactly 15 empty-parent rows on demo assets exist; verify left 0 empty-parent rows and 37 real ones).
- `ast_contract.lifetime_cost` lagged behind the lines on four contracts after the catch-up (MNT-001 346 vs 1,384; MNT-002 3,420 vs 3,800; LSE-001 10,850 vs 11,200; LSE-002 5,250 vs 6,000). The lines and asset TCO were correct. Cause UNVERIFIED.
- Not exercised: `per_user` and `to_contract` distribution, `residual` value, `fm_ci_rate_card_cost`, `fm_distribution_cost`, multi-currency, and the allocation rules (`fm_expense_allocation_rule` has 2 rows, not read).
- Which rule creates the `configuration` line when a demo asset is inserted was not read. Observed on the demo assets: source class is the CI class, amount equals the asset cost (1,650 on a Latitude 7450), dated the day the asset was created, `rate_card` empty.
