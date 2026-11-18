# rlwap4 Contract Notes

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-27 (rlwap4; read from `sys_script`, `sys_script_include`, `sys_dictionary`, `sys_ui_action`, `clm_condition_checker`, `sys_properties`, plus the live build of script 08 and a manual activation of CNTR0010001)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

What was learned while building contracts and rate cards (script `08-hardware-contracts.mjs`). Table and flow detail for leases is in `reference/flows/HAM_flows.md`.

## Contract state cannot be written over REST

- `ast_contract.state` and `ast_contract.substate` are `read_only=true` in the dictionary. A PATCH to either returns HTTP 200 and the record comes back unchanged (`sys_mod_count`, `sys_updated_on` included). A write that sets `approver` in the same way works, because `approver` is not read-only.
- State is computed by the condition checks (`clm_condition_check` and `clm_condition_checker`, run by the after rule "Manage Contract Lifecycle"). The `active` check: `state!=cancelled`, `substate=approved`, today inside `starts`..`ends`, `state!=active`. The `expired` check: `ends` before today and `state!=draft`.
- The supported route (verified in the UI on CNTR0010001): set Approver, click **Submit For Review** (UI action; refuses with "Select an approver" if empty; sets `substate=under_review`), the after rule "Create Approval Record" starts the contract approval flow and a `sysapproval_approver` row appears in state `requested`, the approver approves, and the contract goes `active` (substate cleared). Approving as `admin` on Beth Anglin's record was accepted.
- A contract inserted over REST lands as `state=draft`, `substate=awaiting_review` (dictionary defaults).
- Settled 2026-10-27: see "Building contracts server side" below. An INSERT over REST honors `state=expired` but the date and model fields are then dropped, and a PATCH or POST cannot reach `under_review`. A background script (GlideRecord) can.

## What activating a contract does to hardware assets

- Warranty: "Warranty expiration update on Asset" (`sn_itam_common`) calls `ContractRenewalUtils.updateWarrantyExpirationOnAsset`, which only acts on enterprise (EAM) class assets (`sn_eam.EAMUtils.isEnterpriseClassAsset`). `alm_hardware` is not one, so a Warranty contract does not change `warranty_expiration` on hardware. Verified: ITD-HW-000001 stayed 2026-02-07 after CNTR0010001 went active with a 2027-07-31 end.
- Lease: `lease_expiration_date` is copied from the contract `ends` to the covered `alm_asset` rows (seen on ITD-HW-000013 after the build). The `lease_contract` stamp is by the rule "LeaseAssetCovered Update - Handle assets" on `clm_m2m_contract_asset`. Observed 2026-10-27: after the build, the active lease's assets carried the stamp; the completed lease (expired, past dates) stamped 0 of 5 assets and left `lease_expiration_date` empty on them, so past-dated leases do not mark assets as leased.
- Draft contracts are skipped by `FMCostProcessor` (it processes `active` and `expired` only).

- Through the UI (2026-11-17, patch 5b): Submit For Review is button `#submit_for_review` on the draft form; the approval opens at `sysapproval_approver.do?sysparm_query=sys_id=<id>` and `#approve` as admin set `CNTR0010013` active at once. `scripts/126-lease-contract.server.js` stops at the draft so these two steps stay user steps.

## Rate cards and expense lines

- `fm_contract_rate_card` requires `contract` and `start_date`. Dates must sit inside the contract's `starts`..`ends` (rule "Verify rate card's start and end dates"). `amount` is read-only and calculated from `base_cost` by "Calculate Totals with Tax" (equal when sales tax is off; verified on all four rate cards). The rule "Update Contract" then sets the contract's `ratecard`, `payment_amount` and `total_cost`.
- No business rule creates `clm_m2m_rate_card_asset` rows; they are inserted explicitly. Both `added` and `rate_card` and `asset` are mandatory.
- `FMCostProcessor` creates one expense line per covered asset per run for `per_asset` and `on_value` rate cards, with the asset set on the line (through `ExpenseLine.setSourceField('alm_asset')`) and the contract as the source. It advances `next_process` one interval per run. The expense category comes from the contract model (Lease, Warranty, Maintenance and Service Contract each have one; other models are "other").
- The instance does run it: the scheduled job "Process FM Costs" (a `sys_trigger`, `trigger_type` 11, daily at 08:00 UTC) calls `processDateRange("", "", gs.endOfYesterday())`. It makes one period per rate card per day, so history builds up slowly. (An earlier version of this note said nothing ran it. That was wrong: the search for scheduled jobs was cut off at 10 rows, and the job lives in `sys_trigger`, not in a `sysauto` row. The "Process Last Month CI Costs" job is still inactive and the "TEST: Process (all dates)" UI action still needs `glide.cost_mgmt.test_mode`.)
- Rate card `distribute_cost` choices: `per_asset`, `on_value` (with `distribution_value` cost or residual), `per_user`, `to_contract`. `to_contract` and a blank value create a line against the contract only, which does not reach asset TCO.

## Other facts

- Contract approval runs through Flow Designer (`com.sn_itam.enable_flow_designer.contract_approval` = true, default flow `global.contract_approval_flow`, chosen through a decision table).
- Contract models and their sys_ids are hard-coded in several platform rules (Lease `1881a836c3102000b959fd251eba8fc9`, Warranty `a781e836c3102000b959fd251eba8f80`, Maintenance `a581e836c3102000b959fd251eba8fba`, Service `8881e836c3102000b959fd251eba8f29`); the script looks models up by name.
- Audit is not enabled on `ast_contract` (`sys_audit` returned no rows), so field history is not available.
- Default approver for demo records: Beth Anglin (`beth.anglin`), chosen by the user 2026-10-26. Roles she holds include `asset` and `service_fulfiller`, not `contract_manager`.

## Building contracts server side (verified 2026-10-27)

- REST cannot create a past-dated contract. A POST with `state=expired` comes back expired, but `starts`, `ends` and `contract_model` are dropped because their write ACLs require `state=draft`, and a POST to `fm_contract_rate_card` for that contract then returns HTTP 403. Result: an expired contract with no model or dates.
- A background script can. GlideRecord is not subject to those ACLs or to the read-only flag on `state`. Order that worked (`scripts/09-expired-contracts.server.js`): fill the fields on a draft, set `state=expired`, then add coverage, the rate card (`fm_contract_rate_card`) and the rate card assets. Setting `state=expired` by GlideRecord on a contract with no coverage fires no warranty side effects.
- A background script can also run the approval path (`scripts/08-activate-contracts.server.js`): set `approver`, set `substate=under_review`, wait for the `sysapproval_approver` row (it appeared within a few seconds, synchronously), set it to `approved`, and the contract goes `active`. Three contracts took about 4 seconds in total. No UI step needed.
- The MCP `SN-Execute-Background-Script` tool runs through a self-deleting `sys_trigger` and returns no output. Read results from `syslog` with `messageSTARTSWITH<prefix>` (here `EXPCTR` and `ACTCTR`). Syslog timestamps are UTC, 7 hours ahead of the scheduled time the tool prints. `minutesAgoStart` filters matched nothing; an absolute `sys_created_on>=` string worked.
- A background script that fails to parse logs nothing at all, not even its first line. Cause found here: `short` used as a property name. The instance script engine treats `short` (and the other ES3 future reserved words, such as `long`, `float`, `int`, `final`, `static`) as reserved. Use another name and avoid ES6 (`const`, arrow functions, template literals).
- A past-dated contract cannot be made active (the active check needs today inside `starts`..`ends`) and a draft never expires, so a past-dated contract is always produced by setting `state=expired` server side.
- Past-dated contracts keep their rate card; `FMCostProcessor` takes `active` and `expired`.
- Both `ast_contract` and `fm_contract_rate_card` take the source tag in `description`; it round-trips unchanged (plain string).

## Expense lines from contract rate cards (verified 2026-10-27)

- Catch-up: `scripts/10-contract-expense-lines.server.js` ran `FMCostProcessor.processDateRange('fm_contract_rate_card', rateCard, gs.endOfToday())` repeatedly per rate card until `next_process` stopped moving (a call per period plus one to detect the end). 310 lines were created in about 20 seconds; 11 already existed from the daily job's run at 08:00 UTC the same day (WAR-001, one period). Total 321 = 33 + 8 + 40 + 160 + 28 + 12 + 40, matching an independent recount.
- Each line: one per covered asset per period, `date` = the period date, `asset` set to the covered hardware asset, `source_table=ast_contract`, `source_id` = the contract, `rate_card` set, `state` `pending` then `processed` after the daily allocation job (08:30 UTC). Lines of one period add up to the rate card amount (`on_value` with equal asset costs split evenly).
- Expense category comes from the contract model: `contract_warranty`, `contract_maintenance`, `contract_lease` (service contracts `contract_service`, anything else `contract_other`, from the rule's code).
- TCO: the rule "Expense roll up for Asset TCO" sums every expense line on the asset into `alm_asset.cmn_asset_tco`, through a delayed job per line. All 30 covered assets matched their line sums within a minute. Example: ITD-HW-000001 = 1,650 (configuration line from asset creation) + 864 (4 yearly warranty fees of 216, WAR-002) + 54 (3 monthly fees of 18, WAR-001) = 2,568.
- `ast_contract.lifetime_cost` is maintained by the rule "Update Contract Lifetime Cost" and lagged behind the lines on four contracts after the catch-up (MNT-001 346 vs 1,384; MNT-002 3,420 vs 3,800; LSE-001 10,850 vs 11,200; LSE-002 5,250 vs 6,000). The lines and asset TCO are correct; the contract field catches up when the processor next updates the rate card. UNVERIFIED why it lags (probably several updates in one transaction).
- Going forward the daily job continues on schedule: after the catch-up nothing is due until 2026-11-01 (WAR-001, MNT-002) and 2026-11-15 (LSE-001). MNT-001 and the three expired contracts have no more periods.
- Re-run safety: a caught-up rate card has `next_process` beyond today or beyond its end date, so the processor makes nothing more. Do not clear `next_process` or `last_processed` by hand.

## Defects found in the builds (2026-10-27)

- Script 09's first REST run inserted 15 `clm_m2m_rate_card_asset` rows with an empty `rate_card`: when the rate card POST failed (HTTP 403, contract already expired) the script carried on with a null parent. Fixed in scripts 08 and 09 (no child is written when the parent insert fails or is missing). The user confirmed the delete and the 15 rows were removed on 2026-10-27 by `scripts/11-cleanup-orphan-rate-card-assets.server.js` (guarded: exactly 15 empty-parent rows, all on demo assets). `clm_m2m_rate_card_asset` now holds 37 rows, all with a rate card.
- Job times: the `sys_trigger` next-action times are UTC: Contract Compliance Checks 07:00, Process FM Costs 08:00, Process Expense Allocation 08:30. The `sysauto` row for the allocation job shows run time 09:30 in its own time zone.
- The first search for scheduled jobs was capped at 10 rows and missed "Process FM Costs", which lives in `sys_trigger` with no `sysauto` row. Search `sys_trigger` as well as `sysauto` when looking for jobs.
