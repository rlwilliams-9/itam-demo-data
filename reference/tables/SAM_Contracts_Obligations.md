Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 | Verified: 2026-10-29

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM contracts, obligations and renewals

Cluster B. Mostly docs-derived; the target instance reads limited to table presence and counts. Existing contract doc: `ITAM_Common_Contracts.md` and `reference/instance-notes/rlwap4_contract_notes.md` (not repeated).

## What exists on the target instance (read 2026-10-28)

| Item | Result |
|---|---|
| `ast_contract` | 119 rows, all class `ast_contract` (no software-contract child class) |
| `ast_contract_instance` | table exists (contract-to-asset link) |
| `itam_contract_import` | table exists (referenced by `samp_entitlement_import.contract_import`) |
| `sn_contract_renewal_request`, `_request_line`, `_task` | tables exist (renewal flow; not read) |
| Obligation tables `sn_cm_obligation_obligation`, `sn_cm_obligation_task`, `ast_contract_model` | **do not exist** on the target instance (GlideRecord reports invalid). The Contract Management obligation and AI contract plugins (`sn_cm_obligation`, `sn_cm_gen_ai` roles) are not installed or not on this release path, so the obligation and contract-repository agentic features cannot run here. Role presence not read (UNVERIFIED) |
| Entitlement to contract | `alm_license` has `lease_contract`, `cmn_lease_contract` (both `ast_contract`) plus `samp_m2m_ast_contract_import`; docs describe a "Contracts" related list on the entitlement |

## Features (docs)

| Feature | What a user does | Records it produces |
|---|---|---|
| Software contracts list | Workspace > License operations > Contracts > Software contracts; New needs `sam_admin`; contract model must be Software License (also Subscription, Maintenance count for renewals) | `ast_contract` |
| Extract entitlements from contract (Now Assist, "Contract entitlement data extraction" skill, on by default) | open an Active software contract, Import contract document, pick publisher, upload PDF/JPG/PNG (max 4 MB, 10 image pages or 25 PDF pages), review DocIntel table of predictions, create | `alm_license` rows (via the import staging `samp_entitlement_import`), attachment on contract |
| Manage contract repository agentic workflow | upload signed contract, Initiate contract extraction; AI agent extracts metadata, computes reminder date (end date, auto-renewal clause, notice period or default notice period), extracts obligations; Playbook tab for review | contract fields updated, reminders, extracted obligation drafts |
| Review extracted obligations | Playbook > Review obligations: Edit, Approve (creates an obligation record), Reject (deactivates for good) | `sn_cm_obligation_obligation` |
| Obligations and tasks | on an Active contract create an obligation; recurring tasks auto-created from its schedule; ad hoc tasks one-off (role `sn_cm_obligation.obligation_fulfiller`) | obligation task records (table not on the target instance) |
| Renewals calendar | Workspace > Renewals calendar (needs `sn_sam_workspace`, roles `sam_user`/`sam_admin`). Read from `sn_sam_workspace.RenewalsCalendarUtils` on rlwap4 (2026-10-29). **Contracts** are read through `clm_m2m_contract_asset`: the row's asset must be class `alm_license`; contract model Subscription, Software License or Maintenance; `contract.active=true` (plain boolean, default true); `ends` set and inside the look-ahead window; and (state active or expired with EMPTY substate) or (substate `renewal_rejected`/`awaiting_review` with `process=renewal`). One bar per contract, from `ends` minus the window to `ends`, cost = `total_cost`. **Entitlements** (`alm_license`) with no coverage row at all: types full/perpetual_maintenance/perpetual_software_assurance by `maintenance_expiration_date`, subscription by `end_date`, between today and the window end; none when a contract-model filter is applied. Capped at 1000 records. | read-only view over `clm_m2m_contract_asset`, `ast_contract`, `alm_license` |
| Expiring maintenance and subscriptions | Workspace overview card/list | read-only over `alm_license` with `end_date` |

## Demo-data levers

- A builder can create `ast_contract` rows (and link `lease_contract` on licenses) with the repo's contract scripts; the Renewals calendar then shows entitlements with `end_date` inside 90 days that have NO contract, and contracts expiring in 90 days with the right substate. Nothing else here is platform computed.
- Obligations, the AI contract workflows and extraction cannot be demonstrated on the target instance until the Contract Management/AI plugins are added; the entitlement-from-contract skill may still be available through Otto (UNVERIFIED, not probed; no records may be created ad hoc).
- A contract covering only hardware never reaches the calendar; it needs a coverage row on a license. Script 63 builds three Adobe contracts that do (`ITD-CTR-SAM-SWL-001`, `-MNT-001`, `-SUB-001`, build `sam-2026.10.29.1`). Observed 2026-10-29: all three active with empty substate, and the calendar's own contract filter returns them over REST. Seen on screen 2026-10-29 (Software Asset Workspace > Renewals calendar, `/now/softwareasset/renewal-calendar`, `captures/renewal-calendar-initial.png`, `renewal-calendar-list.png`): at the 90-day setting the timeline shows 4 bars, the 3 Adobe contracts (each labelled only by publisher, "Adobe Systems", total cost $0.00, bar from `ends` minus 90 days to `ends`) and the Windows Server Datacenter entitlement ($24,640.00, 2026-09-27 to 2026-12-27). Window buttons: 60, 90, 120, 150 days. Other controls: Renewal type (All contracts and all entitlements), Renewal period, Filter by Publisher, calendar/list toggle; list view has Contract (grouped by contract number, 3 records) and Entitlement tabs. Clicking a bar opens an Item details side panel with an open-in-new-tab button and an Additional actions menu (menu contents not read).
- As of 2026-10-29 the rebuilt licenses carry `end_date` / `maintenance_expiration_date` (Windows Server Datacenter 2026-12-27 has no contract, so it is an entitlement-path row).

## Calendar read on screen after the renewal walk (2026-10-29, `captures/cal-*.png`)

- **Renewed contracts drop off.** After `ITD-CTR-SAM-MNT-001` (`CNTR0010010`) was renewed it carries substate `renewed`, so it no longer shows: 90-day timeline 3 bars (Datacenter entitlement, SUB-001, SWL-001), list view Contract tab 2 contracts. The 60-day window shows 2 bars (Datacenter, SUB-001); 90, 120 and 150 days show 3. The renewal contract `ITD-CTR-SAM-MNT-002` (`CNTR0010012`) is draft/approved, so it is not listed either.
- **Controls.** Renewal type: All contracts / All entitlements / All contracts and all entitlements. Renewal period: All / Upcoming. "Filter by" regroups the rows: Publisher, Product, Contract model, Cost center (the default grouping is Cost Center, and every row falls under "(empty)"). Window buttons 60/90/120/150 days.
- **Item details panel (click a bar).** Entitlement bar: an editable entitlement form (State, Substate, product and license details) with a Save button; its "More Actions" menu holds only **Delete**. Contract bar: contract form with **Renew**, **Cancel Contract** and **Save** buttons; "More Actions" holds **Build Terms and Conditions** and **Delete**. None of these was used. The Renew button is the real renewal path (the walk in `reference/flows/ITAM_Common_flows.md`).
- **Labels and cost.** A contract bar is labelled by its vendor ("Adobe Systems"), not its name, and carries `total_cost`. Adding a Contract Rate Card on the contract form (yearly, `base_cost`) makes the platform set `total_cost` (base plus the contract's 7.75% sales tax: 5,975 gives 6,438.06) and `ratecard` true, and the bar then shows that figure. Entitlement bars carry a cost the platform computes from the license's cost fields (Slack 261.78, Asana 236.88).
- **Entitlement bars.** Editing `end_date` on a subscription entitlement with no coverage row (form, Update) puts it on the calendar when the date falls inside the window (verified 2026-10-29: Slack +60 days, Asana +100 days, shown at 150 days).
- **Which entitlements can appear.** Before the 2026-10-29 finish only Windows Server Datacenter (maintenance end 2026-12-27) had a date inside 150 days; the rest ended 2027-09-29 (SaaS subscriptions) or 2028-09-22 / 2029-04-10 (Software Assurance terms). Slack and Asana end dates were then moved in the form, see the bullets above. Office, Visio, Project and Windows Server Standard stay out of every window.

## How the Renewals calendar works: code read (rlwap4, 2026-11-06)

Read from `sn_sam_workspace.RenewalsCalendarUtils`, `sn_itam_common.ContractRenewalUtils`, `global.ContractManagementUtils`, `ConditionChecks`, the `ast_contract` business rules and the `clm_condition_check` / `clm_condition_checker` rows. Reads only; nothing written. Source for the bars section above.

**It is a live read-only view.** Each page load queries the tables and builds the bars. Nothing is cached, no job feeds it, and nothing on the calendar writes data. Window buttons 60/90/120/150 set `expireInDays`; the bar starts at `end date` minus the window.

**Two independent paths, no overlap.** A license with any `clm_m2m_contract_asset` row never gets its own entitlement bar; the contract bar replaces it. Contract bars: one per contract, label = sorted publisher names of its licenses, cost = `total_cost`, filtered by the encoded query `(state=active OR state=expired) AND substate empty`, or `substate IN (renewal_rejected, awaiting_review) AND process=renewal`. Period "Upcoming" uses `ends >= today`; "All" uses `ends >= today - window` (expired-not-renewed still shows). Entitlement bars: `product_type` full / perpetual_maintenance / perpetual_software_assurance use `maintenance_expiration_date`; `subscription` uses `end_date`; the date must be today to today plus the window (past dates never show); cost = `alm_license.cost`. Contract model filter returns no entitlements. Cap 1000 records.

**Cause and effect**

| Action | Effect on the calendar |
|---|---|
| Change a date into or out of the window | Bar appears or disappears on next load. Changing a contract's `ends` also moves `removed` on its coverage rows (rule "Updates After Contract Dates Change") |
| Add a rate card to a contract | Rule "Calculate Totals with Tax" recomputes `total_cost`; the bar cost changes |
| Add a coverage row to a license | Entitlement bar disappears, contract bar takes over |
| Click Renew (UI action, scope `sn_itam_common`) | Needs `ends` set, state active or expired with empty substate (or renewal_rejected / awaiting_review in a renewal), a model valid for the renewal flow (SAM: `canUseNewRenewalFlowForSAMP`), and property `sn_itam_common.sn_contract_enable_renewal_flow` = true (true on the target instance). `createRenewRequest` inserts `sn_contract_renewal_request` (and a line), sets the contract `process_table`/`process_id` and **substate `renewal_in_process`**: the bar vanishes immediately |
| Renewal tasks closed | `ContractRenewalUtils.getTaskHandler` runs one handler per task (contract selection, build renewal, terms and conditions, hardware/software assets, rate cards, renewal PO or manual PO, approval, confirmation). Build renewal makes the draft renewal contract |
| Renewal contract draft to active | Rule "Validate contract updates" aborts the update until the renewal request stage is completed (PO received) for a contract created by the renewal process. When allowed, "Handle contract state updates" runs `processRenewalActivation`: old contract **state expired, substate renewed**, old coverage rows get `removed` = renewal `starts`, old active rate cards deactivated |
| Renewal contract cancelled or deleted | Rule "Renewal contract cancellation/delete" runs `updateOriginalContract`: clears the old contract's `renewed` substate (bar returns). "Cancel Contract" UI action (role `contract_manager`, only while the contract is under a renewal request) cancels the process and child renewal contracts |
| Daily job "Contract Compliance Checks" (`sys_trigger`, next run 2026-11-07 08:00 instance time) | Runs `ConditionChecks.checkAll`: sets `state` expired when `ends` is before today (state not draft/cancelled/expired), sets `state` active when substate is approved / renewal_approved / extension_approved and dates fit, sets substate `renewal_active` / `extension_active`, and sets the `expiration` bucket (Within 30 / 60 / 90 days, Expired) that fires event `contract.expiration`. Batching on, batch size 5000. The calendar does not read the `expiration` bucket, only dates, state and substate |
| Saving a contract with changed dates, or an approved substate | Rule "Manage Contract Lifecycle" runs the same checks for that one record at once, and `renewContract` / `extendContract` when substate ends `_active` |

Consequences for a demo: a bar disappears the moment Renew is clicked (substate `renewal_in_process`), not when the renewal completes; an original contract left at state active with substate `renewed` is hidden until the renewal contract is cancelled; once `ends` passes, the daily job flips state to expired, and a contract with empty substate stays visible under "All" until it is renewed.

Properties on the target instance: `sn_itam_common.sn_contract_enable_renewal_flow` true, `contract_compliance_check_job.batching` true, `.batchSize` 5000, `.enable_override` true.

## UNVERIFIED

The `sn_contract_renewal_*` flows: step content is already documented in `reference/flows/ITAM_Common_flows.md` ("Contract renewal"; read from the older v1 flow tables, branch logic still `UNVERIFIED` there). RESOLVED 2026-11-05 (REST read): flows "Contract Renewal Flow" and "Contract Renewal Tasks Flow" exist, published and active, in scope `sn_itam_common` (Asset Management Common 15.1.4), each with a trigger named "Created"; tables are `sn_contract_renewal_request`, `sn_contract_renewal_request_line`, `sn_contract_renewal_task`. RESOLVED 2026-11-05 (`v_plugin` read): no `sn_cm_*` prefix. The contract plugin is `com.snc.contract_management` 1.0.0 (active), with `com.snc.contract_management.form_layouts` 1.0.0 and `com.snc.sla.contract2` 2.1.0 (SLM contract integration), all active.

Still UNVERIFIED (2026-11-06): which notifications are bound to event `contract.expiration` and whether they are active; whether any job other than the daily "Contract Compliance Checks" trigger touches contract state (the trigger's script was not read); the "Set Renewal dates" rule fills `renewal_date`/`renewal_end_date` for the legacy Renew dialog only (not read in the SAM flow).
