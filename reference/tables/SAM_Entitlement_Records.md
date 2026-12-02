Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM entitlement records: alm_license, allocations, rules, import, maintenance

Cluster B. Extends `alm_license_Table_Reference.md` (field-by-field list, partly UNVERIFIED) and `SAM_Entitlement_Allocations.md`. Dictionary reads on rlwap4 2026-10-28 plus Australia docs (software-entitlement-fields, license-types-impact-reconciliation, agreement-types, software-license-maintenance, unltd-allocations-rights, downgrade-rights, group allocations, consumption rules, import topics).

## Entitlement = alm_license (class Software Entitlement, parent alm_asset)

Business rules active on `alm_license` (read from `sys_script`, order in brackets) show what the platform computes, so a builder does not set these:

| Rule | Effect |
|---|---|
| Sync Model and Software Model [3] | `model` (cmdb_model) follows `software_model`; set only `software_model` |
| Verify and set active rights [9000], Set unlimited purchased rights | `rights` (Active rights) = `purchased_rights` (0 when Retired; unlimited handled) |
| Calculate Allocations Available [9100] | `allocations_available` = `rights` - sum(allocation quantity) |
| Set yearly cost | `license_yearly_cost` |
| Create License Cost Record [after] / Delete License Cost Record | creates/removes `samp_override_license_cost` for software model + metric (cost 0) |
| Create Metric Attributes / Remove metric attributes | `samp_sw_metric_attribute` rows for the model/metric (e.g. `max_install_per_right`) |
| Populate downgrade rights [after, 120] | copies content downgrade rights to `samp_downgrade_model` (0 rows on the target instance) |
| Validate maintenance fields, Set Maintenance Flag on Insert, Update Maint Flag on Related License | `maintenance` (Active maintenance) follows start/end date and linked maintenance entitlements |
| Update install status | `install_status` follows dates for subscriptions (docs); the first state is Build until published, then In use (1) |
| Verify pack columns for Microsoft & SAP | `purchased_rights` = `rights_per_license_pack` x `number_of_packs` for Per Core |
| Verify unlimited license type and metric, Validate unrestricted consumption, Validate Step up License Metric, Validate license metric change (removes user/device allocations if metric changes) | guards; they abort or clear rather than compute |
| Insert into Planned entitlements, Update usage summary for SaaS software | feed other features (UNVERIFIED) |

Verified on our 5 licenses plus the Windows Server rows: REST insert sets `install_date` (to a relative past date), `license_duration` "1", `agreement_type` "generic", `data_source` "manual", `product_type` "full", `metric_group` (Common, filled from the model/metric), `install_status` 1, `allocations_available` = rights. `comments` carries the source tag (no tag field). `license_metric_result` is stamped by reconciliation.

### What a builder must set (mandatory) and what matters for the numbers

| Field | Role in the position |
|---|---|
| `software_model` * | the matching key to installs (via the model on the discovery model) |
| `license_metric` * (+ `metric_group`) | decides how installs/users/devices become rights (see `SAM_License_Metric_Consumption.md`) |
| `purchased_rights` * | rights owned (x pack math for Microsoft Per Core) |
| `product_type` * (label License type) | `full` here; choices from docs: Perpetual, Perpetual + Software Assurance, Software Assurance, Subscription, Step-up, Subscription Step-up, Add-on, From SA, Maintenance, Perpetual + Maintenance, Upgrade. Choice values on the target instance beyond `full` not read (UNVERIFIED) |
| `unit_cost` / `cost` | feeds `avg_price`, `total_spend`, true-up and over-licence dollars |
| `install_status` | only In use (1) counts |
| `start_date`/`end_date` | required for Subscription/SA/maintenance types; end of a SA entitlement clears maintenance and retires it; subscription state follows dates |
| `unlimited_license`, `unrestricted_consumption`, `reserve_entitlement`, `pre_allocated` | flags changing how reconciliation treats it |
| `maintenance`, `maintenance_expiration_date`, `parent` | links maintenance to the base entitlement |
| `agreement_type` | Enterprise-type agreements are reported Compliant despite unlicensed installs (Microsoft EA/Enrollment/Subscription; ELA/ETLA; SCE; Oracle/IBM ULA) |
| `publisher_part_number` (PPN) | picks content defaults; if no software model exists the form creates one |

## Software license types and their effect (docs)

Perpetual (no maintenance benefits, link a maintenance/SA entitlement to get them), Perpetual + SA (Microsoft: new-version rights, license mobility, unlimited virtualization), Perpetual + Maintenance (other publishers), Subscription (compliance driven by subscription records for SaaS; also Windows/SQL subscriptions), Upgrade / Step-up (link through the Upgraded Entitlements tab = `samp_upgraded_entitlement`; unlinked step-ups double count), Software Assurance and Maintenance entitlements are NOT reconciled unless linked to a base perpetual entitlement (`parent`; maintenance cost then joins the total cost).

Agreement types per pack (docs): Common/Custom Generic or ELA; Microsoft Generic, Enterprise Agreement, Enterprise Enrollment, Enterprise Subscription, Microsoft Products and Services, Open License, Open Value, Open Value Subscription, Select Enrollment, Select License, Select Plus; Adobe ETLA, CLP, TLP, VIP; IBM ELA, IPLA, ICA, IULA; Oracle ULA; VMware ELA; Citrix Generic.

## Allocation tables (corrected and extended)

Naming trap stays: `alm_entitlement` = allocation row, `alm_license` = entitlement. On the target instance now 8,538 rows (user 1,790, asset 6,748): 8,536 are 2012 sample data against the 77 sample `SW0000nn` licenses; the 2 new ones are `alm_entitlement_asset` rows created by `admin` on 2026-10-28 16:16 allocating 32 rights each of Windows Server Datacenter to `ITD-WSV-ESX01` and `ITD-WSV-ESX02` (the Windows Server cluster build). `alm_licenses_assigned` 0, `alm_entitlement_group` 0, `samp_upgraded_entitlement` 0, `samp_sw_license_key` 0.

Business rules on `alm_entitlement`: Mandate allocated_to or assigned_to, Quantity not negative, Ensure entitlements do not exceed rights, Prevent duplicate allocations, Verify Entitlement (Allocated/Assigned), Set Is allocated, Calc Entitlement Allocations Available (updates the license). On `alm_entitlement_asset`: "No allocation for per proc on VM", "Validate MS Per Core & Per Core w/ CAL". On `alm_entitlement_user`: "Abort delete if group is filled".

| Table | Fields added | Notes |
|---|---|---|
| `alm_entitlement_group` (Group Allocation) | `group` (sys_user_group), `license_metric`, `software_model`, `allocations`, `group_members`, `status`, `entitlement_condition`, `active` | creates one `alm_entitlement_user` per member (`alm_entitlement_user.group` set); weekly job "SAM- Sync group allocations" keeps members in sync; partially allocated status when rights run out |
| `samp_m2m_entitlements`, `samp_m2m_related_entitlement` (`related_entitlement`, `rights`) | relate source/target or related entitlements (suites, copied allocations) | `samp_m2m_entitlements.job_result` -> `samp_job_log`; 0 rows |
| `samp_sw_ent_consumption_rule` | `software_entitlement`, `consumption_rule`, `license_pool` | links consumption rules to an entitlement (Entitlement Consumption Rules related list) |
| `samp_consumption_rule` | `display_name`, company, department, cost_center, region, country, `*_children` flags | restricts which entities consume an entitlement; evaluated on `installed_on` (device metrics) or `assigned_to` (user metrics) of the install |
| `samp_override_license_cost` | `software_model`, `license_metric(_name)`, `license_cost`, `maintenance_cost`, `license_maintenance_cost`, `lower_limit`/`upper_limit` (Oracle Employee price tiers), `active` | cost basis for true-up; 7 rows, all 0 on the target instance, so true-up uses `unit_cost` average (accurate-trueup-cost doc: "if no license cost is specified the average entitlement cost is used") |
| `samp_default_entitlement_cost` | `product`, `edition`, `license_metric`, `software_assurance`, `cost` | content default price (UNVERIFIED use) |
| `samp_unreconciled_entitlement` | `entitlement`, `model`, `license_metric`, `rights`, `cost` | entitlements reconciliation could not match (0 rows) |

Allocation behaviour verified/documented:
- Per Named User / Per Named Device **require** allocations (`allocations_needed`); other metrics do not. Without allocations everything shows as `not_allocated_in_use`.
- Allocation quantity for a host/VM in core metrics = core count (more cores than the machine marks surplus Allocated not in use).
- Allocations lock the license assignment so later reconciliations repeat it ("Create Allocations" remediation).
- Unlimited licenses: no purchased/active/available rights shown, never non-compliant, only for Per User, Per Device, Per Named User/Device, User Subscription, Named User Plus, Per Processor; separate metric result rows.
- Group allocations apply to user-based metrics only.
- `alm_licenses_assigned` is the catalog assignment trail (`request_no`, `catalog_task`); not read by reconciliation.

## Import paths (docs; none exercised on rlwap4)

- Bulk entitlement import: Workspace "Create entitlement" > Import from Excel (or classic Software Asset > Entitlement Import). Tables: `samp_bulk_import` (the import header; `Completed / Completed with errors / Failed`), `samp_import_file`, `samp_entitlement_import` (one row per spreadsheet row: `row_id`, error fields `error_type`, `error_status` Needs review, `error_fields`, `reason`; resolved fields `software_model`, `alm_license`, `contract`, `publisher_part_number_reference`, `entitlement_definition`, predicted manufacturer/product), `samp_import_custom_column`, `samp_m2m_alm_license_import`, `samp_m2m_ast_contract_import`. Template columns match field labels; missing PPN with valid publisher+product creates a software model (source `entitlement_import`); Contract number column links `ast_contract` (errors if absent, with a create-contract fix). Maintenance/SA rows land in Build state on a "Relate entitlements" tab until linked to a base entitlement; SA without base entitlement errors.
- Microsoft MLS import: MLS file via the same import screen (Microsoft License Statement), creating perpetual + SA rows.
- Record software rights forms (`Record-software-rights-non-microsoft`, `import-software-rights-form`): the same `alm_license` record through different forms.
- Guided setup: `sam_playbook_entitlement_setup` (0 rows) is the playbook record that creates an entitlement (`alm_license.playbook_entitlement_setup`).
- Contract extraction (Now Assist skill) creates entitlements from an uploaded contract; see `SAM_Contracts_Obligations.md`.
- Related AI/content: `samp_sw_part_number_suggestion`, `samp_software_model_suggestion`.

## Downgrade rights

Content-driven. Weekly job "Download software content: Downgrade Rights" fills `samp_dmap_downgrade_model`; job "SAM- Create downgrades/upgrades for a software entitlement" propagates to `samp_sw_downgrade_model` (model-level, parent_model/model, `active`, `content_active`, `source`) and `samp_downgrade_model` (entitlement-level, `license`, `model`, `order`, dates). Cannot be deleted, only deactivated; duplicates blocked; not supported for User Subscription, SAP Engine/Named User, SaaS Consumption, and Floating/Token/Network metrics. On the target instance `samp_downgrade_model` has 0 rows but the Windows Server Datacenter metric result carries `downgrade_rights` listing three Windows Server models (the position row too), so reconciliation reads model-level `samp_sw_downgrade_model`/content directly (UNVERIFIED which table).

## Demo-data levers

- Create: `alm_license` rows (software model first). Optional: `alm_entitlement_user`/`_asset` allocations (REST create worked for `admin` on asset allocations), `alm_entitlement_group`, consumption rules + links, maintenance entitlements with `parent`, upgraded-entitlement links.
- Platform produces: rights, allocations_available, override cost rows, metric attributes, downgrade rights, yearly cost, maintenance flag, state.
- Must exist for the feature to show something: Per Named User/Device demos need allocations; maintenance and SA demos need the base entitlement linked; subscription demos need start/end dates; renewal calendar needs `end_date` within 90 days (see `SAM_Contracts_Obligations.md`).
- Only entitlements In use count; Retired sets active rights to 0.

## Per Core entitlements: how many rights to buy (patch 5b, 2026-11-23)

Per Core rights cannot be sized from the install count. Reconciliation computes the cores a product consumes from the devices it is installed on (core counts and the publisher's minimums, held as content in `samp_sw_default_metric_attribute`, which `admin` could not read over REST, HTTP 403) and writes them on the product's metric result.

Stage ladder to a Per Core position the platform computes:

1. **Prerequisite:** the product already has a Per Core entitlement and a completed reconciliation, so `samp_license_metric_result` has a row for its model with `license_metric.name` = Per Core. Read `rights_consumed` (cores needed) and `rights_owned` from the latest row (`ORDERBYDESCsys_created_on`).
2. **Over-licensed:** buy `max(consumed - owned, 0) + surplus`, rounded **up** to whole license packs.
3. **Under-licensed:** buy `consumed - owned - shortfall`, rounded **down** to whole packs. If that is under one pack, the product is already short by more than the shortfall, and no purchase gives that position.
4. Create each entitlement on the Software Asset Workspace form with Rights per license pack and Number of packs (`scripts/ui/sam-create-entitlement-ui.mjs ... --pack <rights per pack>`; `--pack 0` means no packs), Publish, then run reconciliation.

Verified:

- **Per Core consumption needs no allocation on VMs.** Microsoft SQL Server Per Core entitlements on installs that sit only on virtual Windows servers (no host relation, no allocation) read both over-licensed (rights available > 0) and under-licensed (unlicensed installs, true-up cost) results. Evidence: `../instance-notes/rlwap2_patch5b_reverification.md` (Per Core section).
- **Windows Server Per Core is a host metric.** It was verified with allocations to physical ESX hosts (the "Reconciliation after the rebuild" bullet in `SAM_Software_Assurance.md`). A Windows Server estate made only of VMs with no host gives no Per Core story.

Traps:

- **Pack sizes:** SQL Server cores are sold in packs of 2 and Windows Server cores in packs of 16. The form rejects rights that are not a whole number of packs.
- **The metric picker is a contains search.** Typing "Per Core" lists "Per Core (with CAL)" first, and taking the first match buys the wrong metric: the entitlement then creates its own metric result and leaves the Per Core position alone (2026-11-23). The driver now picks the exact option and checks the field before Save.
- **A second metric on the same model splits the installs.** After a Per Core (with CAL) entitlement was added beside a Per Core one, the next reconciliation counted about 147 of 151 SQL Server installs against Per Core (with CAL) (590 owned, 11528 consumed, true-up 150,375,624) and only the rest against Per Core (1050 owned, 1047 consumed). Never add a second metric to a demo product by accident.
- **Several metric results per model:** a model can have results for several metrics (SQL Server 2016 has Per Core, Per Instance and CALs), so filter metric results by `license_metric.name`.
- **Verified 2026-11-23:** the workspace form takes SQL Server packs of 2 (3 x 2 and 295 x 2, published In use on `per core for microsoft`).
- **The position does not move by exactly the rights added.** The next reconciliation wrote **one Per Core metric result per entitlement group**, not one per product: the existing entitlements in one row and the new entitlement in another. Each row reports its own owned, consumed, available, unlicensed and true-up figures. Total consumption also rose (one product from 1652 to 1926 cores, another from 1501 to 1669). So a Per Core build gives the direction (rights to spare; unlicensed installs with a true-up), not an exact surplus or shortfall. Read results by model and metric **and** expect several rows. Why the rows split (unit cost, purchase or another grouping) and why consumption rises is `UNVERIFIED`.
- **Demo story built on this:** `../use-cases/SAM_per_core_sql_server.md`.
- **Reconciliation must start after the entitlements.** A build that accepts any reconciliation created after the build began can pick one that started before its entitlements existed, and report positions without them.

## UNVERIFIED

Choice list of `product_type`/`license_duration` on patch 5a (RESOLVED 2026-11-05, `sys_choice` read: `product_type` = full, subscription, upgrade, perpetual_maintenance, perpetual_software_assurance, maintenance, software_assurance, step_up, subscription_step_up, add_on, from_sa; `license_duration` = 1 Perpetual, 2 Subscription, 3 Contractual); full effect of `reserve_entitlement`/`pre_allocated`; copy-allocations action table (RESOLVED 2026-11-05 in the workspace: the **Copy allocations** button on a license's User Allocations tab opens `/now/softwareasset/copyallocations/samp_m2m_entitlements/<target license sys_id>/params/extra-params/alm_entitlement_user`, a form on table `samp_m2m_entitlements` (label Entitlement Allocation; fields `source_entitlement` mandatory reference to `alm_license`, `target_entitlement` = the open license, `job_result` reference to `samp_job_log`), with tabs Details (Source entitlement picker) and Source allocations; the table has 0 rows on the target instance, so the copy runs as a job logged in `samp_job_log`; submitting was not tried; device licenses presumably pass `alm_entitlement_asset` in the same route, UNVERIFIED); whether PPN-based create works for demo models without content (content library is loaded: 4.9M product definitions on the target instance).

## Entitlement probe results (script 54, rlwap4, 2026-10-28)

Verified by creating tagged probe licenses (`comments` ends `probe:<id>`) on sample software models and reading back what the platform computed. Use this section as the recipe when asked "create an entitlement".

### What to ask for

Product (software model) and publisher; license type; metric; rights; unit cost; start and end dates (needed for SA, maintenance, subscription); agreement type (default Generic); whether rights should be pre-allocated to named users or devices.

### Rules that decide what can be built (rule "Validate maintenance fields", read from `sys_script`)

| License type (`product_type`) | Publisher | Start date | End date | Result on the target instance |
|---|---|---|---|---|
| `full` Perpetual | any | no | no | OK; `license_duration` 1; maintenance false |
| `perpetual_software_assurance`, `software_assurance`, `step_up`, `subscription_step_up`, `add_on`, `from_sa` | Microsoft ONLY | required (SA/step-up also need end) | required for SA/step-up | Perpetual + SA built on a Microsoft model: OK, `maintenance` true. On a non-Microsoft model the write is aborted and REST returns HTTP 403 (not a useful error) |
| `perpetual_maintenance`, `maintenance`, `upgrade` | NON-Microsoft ONLY | required for perpetual_maintenance and maintenance | required for both | Maintenance built on Oracle JDK: OK |
| `subscription` | any | required | not required | Built on JBoss: OK, `license_duration` 2, `maintenance` true |

A 403 on an `alm_license` insert or update that changes `product_type` means this rule aborted: check publisher vs type and the dates before suspecting roles.

### Computed by the platform (never write)

`rights` = purchased rights, `allocations_available` = rights minus allocated quantity (a user allocation of 1 took the Perpetual + SA license from 10 to 9), display name (from the software model), install status follows dates. `maintenance` is set true on SA and subscription entitlements.

### What the builder must write

`cost` is NOT derived from `unit_cost` on a REST insert: with only `unit_cost` written, `cost` stayed 0 (the workspace form computes it client-side; UI-built Subscription cost came out 481.3151 for 6 x 80 over 2026-08-01..2027-08-01, i.e. platform-adjusted by dates, i.e. platform-adjusted by dates; RESOLVED 2026-11-05: Total cost = rights x unit cost x (days from start to end, both included) / 365, so 6 x 80 over 2026-08-01..2027-08-01 (366 days) = 480 x 366/365 = 481.3151, and Adobe Acrobat subscription 20 x 180 over 2026-09-29..2027-09-29 = 3,609.863 as shown in the workspace). Write `cost` = rights x unit cost as script 32 does. The computed Total cost has up to 4 decimals; whether the screen shows them or rounds to the penny is the property `glide.currency_price.use_all_fraction_digits` (`ITAM_Common_Currency_Display.md`). Also write `metric_group` (Common group `6e2a2198...`), `model_category` (Software License `35bf2d43...`), `install_status` 1, `data_source` manual, `agreement_type` generic.

### Maintenance linked to a base entitlement

Creating a Maintenance license with `parent` = the perpetual license did NOT set `maintenance` on the base (it stayed false, expiration blank). The "Update Maint Flag on Related License" rule works from `samp_m2m_related_entitlement`, and the forms use the Related Entitlements list. UNVERIFIED: adding that row (UI) flips the base flag; not yet tried.

### Metric decides user or device allocation

`samp_sw_license_metric.entitlement_type`: `user` (Named User, Concurrent User, User CAL) allocates to users (`alm_entitlement_user`: `licensed_by`, `allocated_to`, `quantity`); `workstation` (Per Core, Per Processor, Device CAL) allocates to devices (`alm_entitlement_asset`, `allocated_to` = CI). Per User and Per Device themselves have a blank type here and consume rights from installs by reconciliation. A user allocation inserted by REST fired the rules and updated `allocations_available`. Per Named User / Per Named Device additionally check that each user/device holds the right allocation quantity ("Allocations needed" in the result). 172 metrics exist in 13 groups (Common, Microsoft, Adobe, IBM, Oracle, SAP, VMware, Citrix, Red Hat, CrowdStrike, Subscription, Consumption, Custom); names repeat across groups, so look metrics up by name AND group.

### Probe records left on the instance (tagged, remove only with confirmation)

P1 Microsoft Windows Server Enterprise (Perpetual + SA, Per User, 10 rights, 1 allocated to Beth Anglin), P2 JBoss (Subscription, Per Device, 20), P3 Oracle JDK (Perpetual, Per Device, 8), P3m JDK Maintenance (parent P3), P1x InDesign (diagnostic: Perpetual with dates, relabelled `probe:P1x-...`). Reconciliation was not run for them.

### Follow-up probe (script 55 and the workspace UI, 2026-10-28): the items listed above as UNVERIFIED

Verified:

| Item | Result |
|---|---|
| Related Entitlements (`samp_m2m_related_entitlement`) | `software_entitlement` = the MAINTENANCE/SA license, `related_entitlement` = the BASE license (easy to reverse). Setting it flipped the base's `maintenance` to true. Rights may not exceed the base's ACTIVE rights nor the maintenance purchased rights, products/editions/metrics must match, two perpetual licenses cannot be related. A violation returns HTTP 403 |
| Upgrade (non-Microsoft, `upgrade` type) | `samp_upgraded_entitlement` (`licensed_by` = the upgrade license, `upgrade_from` = base, `num_rights`) worked and the base's rights fell by `num_rights` (8 to 5). Needs enough `allocations_available` on the base |
| Step-up (Microsoft) | Same table. The base must have `maintenance` true (SA) and the same metric as the step-up, and be Perpetual, Perpetual + SA or Step-up. The maintenance flag is set only when the base is INSERTED as an SA type (patching a plain Perpetual to SA left it false). With a valid base, base rights fell 6 to 2 for a step-up of 4 |
| Group allocation (`alm_entitlement_group`) | Insert with `group`, `license_metric`, `software_model`, `allocations` (per member). An async rule created one `alm_entitlement_user` per active member (user in `assigned_to`, not `allocated_to`; `group` set; quantity = allocations) and `allocations_available` fell by members x allocations (9 to 7 for a 2-member group). The group row shows status "Fully allocated" |
| Workspace UI creation | Software asset overview > Create entitlement > Guided walkthrough, Excel import, or "Fill out the details in a standard form". The standard form starts in State **Build**; entitlements in Build are ignored by reconciliation until the Publish button sets **In use**. See below |

### Real flow for creating an entitlement: UI, not REST

The standard form (driver `scripts/ui/sam-create-entitlement-ui.mjs`) differs from a REST insert in what the platform does for the user: Total cost computed in the form (rights x unit cost; a REST insert only has the cost you write, 0 if none), metric group chosen from the model's publisher (Adobe model gave the Adobe group, not Common), `install_date` stamped at Publish, state Build then In use. CORRECTION (2026-10-28 later): REST-built licenses DO also get an `fm_expense_line` (amount = their cost, so 0 for a REST row with no cost); the earlier statement that REST creates none was wrong. Fields on the form: publisher part number, asset tag, software model*, agreement type, metric group, license type*, license metric*, unlimited license, purchased rights*, unit cost; tabs Contracts, Device Allocations, Entitlement Consumption Rules, Downgrade Rights, Expense Lines, License Keys, Entitlement History, Upgrade History. No comments field: tag the record afterwards.

Therefore scripts 32 and 54/55 (REST inserts at In use) are shortcuts relative to the standing real-flow rule: acceptable for probes and for the relation tables with no UI step tried yet, but new demo entitlements should be created with the UI driver. Whether to rebuild the 5 demo licenses of script 32 through the UI is the user's call (it needs deletes).

### Allocation targets are chosen, not asked

`scripts/lib/allocation-targets.mjs` picks existing records so a request never needs to name a user or device: users who use a device with the software (then users with any SAM-installed device, then active users with a department), devices that have the software installed (then computers with SAM installs, then operational computers), and the smallest active group with 2+ members for group allocations. Order is by name, so picks are stable on re-run. Device allocations go through `scripts/ui/sam-allocate-license-ui.mjs`; user allocations go through `scripts/ui/sam-allocate-user-license-ui.mjs` (verified: allocation created, Allocations available 7 to 6). The earlier REST probe wrote `allocated_to`, but the real User Allocations form takes **Assigned to**; group-created rows also use `assigned_to`, so always use `assigned_to`.

### Workspace form details learned by driving it (2026-10-28, driver tested)

- The Software model picker searches the model's DISPLAY name ("RedHat Inc JBoss Enterprise Application Platform 7.1"), not the model name ("JBoss"). A typed value never chosen from the list leaves "Please select a value from the list" and Save fails.
- The License type list depends on the model's publisher (same rule as the business rule). Microsoft: Perpetual, Perpetual + Software Assurance, Software Assurance, Step-up, Subscription Step-up, Add-on, From SA, Subscription. Others: Perpetual, Subscription, Upgrade, Perpetual + Maintenance, Maintenance. Choosing a model clears the type, so pick the model first.
- Metric group follows the model's publisher (Oracle model: group Oracle), and the License metric list is limited to that group: "Per Device" was not offered for an Oracle model, "Per Processor" was. So the metric must come from the publisher's group; ask for the metric but validate it against the model.
- Subscription adds Subscription period (default Annually) and Start/End date, all required; Maintenance adds Start/End date, required (stricter than the business rule, which does not require an end date for Subscription). UI-built Subscription published OK: `subscription_period` annually, `maintenance` true, `license_duration` stayed 1 (REST path set 2).
- **From SA** (Microsoft, verified 2026-11-30 on Microsoft 365 E5, metric User Subscription): Start/End date and Subscription period are required and the period starts **empty** (the driver passes `--period Annually`); no base perpetual + SA entitlement is asked for. Its rights pool with the model's Subscription rights in one reconciliation row. User allocations on a User Subscription entitlement count as consumption ("allocated not in use"). See `../use-cases/SAM_microsoft_copilot_e7.md`.
- Date fields are `now-date-time` components: programmatic fill is not registered; real keystrokes plus Enter are.
- Tab on the license form follows the metric: user metrics show "User Allocations (n)", device metrics "Device Allocations". An "Assigned condition / Set conditions" section exists for rule-based allocation (not tried).

### Probe cleanup (script 56, 2026-10-28, user confirmed)

All probe data removed: 12 licenses (P1, P1x, P2, P3, P3m, V2base, V2baseSA, V2step, V3upg, UI1 and two driver test licenses), the group allocation and its member rows, the user allocations, 2 upgrade links, the related-entitlement link pair (deleting one removed its mirror; the second delete returned 404, harmless). Platform delete rules removed the cost records and expense lines. Demo licenses (7) untouched, rights and available allocations unchanged. The recipes above stay valid; re-run scripts 54/55 to recreate the probe set.

### Demo licenses rebuilt through the UI (2026-10-28)

The 7 demo licenses were deleted and recreated through the workspace form by `scripts/57-sam-licenses-ui.mjs` (drivers: create, link related entitlement, allocate device, run reconciliation). Extra form facts learned: the workspace closes with "Max Tab Reached" after a handful of open record tabs (drivers use the tab-bar menu "Close Other Tabs" first); Microsoft Per Core uses license packs (see `SAM_Software_Assurance.md`); a base with a linked SA locks its model/type/metric/rights fields; REST over `samp_m2m_related_entitlement` returns 403 when rights exceed the base's active rights. Microsoft-only license types (Perpetual + SA, Software Assurance) were submitted through the form and published successfully.
