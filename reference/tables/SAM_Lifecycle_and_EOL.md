Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18 | Verified: 2026-10-28 (rlwap4, read-only)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Product Lifecycles and End of Life (EOL) Requests

Public docs read: `calculated-lifecycles`, `create-lifecycle-averages-workspace`, `create-lifecycle-averages-classic`, `lifecycle-management-dashboard`, `manage-eol-risk`, `software-eol-request`, `complete-eol-workflow-request`, `create-lifecyclereporting-guidedexperience`, `guidedplaybook-sw-lifecycle-reports`. Walked ladder and flow steps: `reference/flows/SAM_stage_ladders.md` section 3 and `reference/flows/SAM_flows.md` (EOL family). This doc is the data model and the gating.

## Table map

| Table | Label | Parent | Scope | Target-instance rows | Populated by |
|---|---|---|---|---|---|
| `sam_sw_product_lifecycle` | Software Product Lifecycle | none | global | 2,092,808 | Content Library download (vendor dates and approximations). Content-owned; custom and calculated rows go to the child below |
| `sam_custom_sw_product_lifecycle` | Custom Software Product Lifecycle | `sam_sw_product_lifecycle` | global | 0 | User (New on either table) or the calculated-lifecycle job |
| `sam_sw_product_lifecycle_report` | Software Lifecycle Report | none | global | 5 | Platform job "SAM - Generate Software Lifecycle Report" (weekly) for every normalized product version that has installs |
| `samp_sw_lifecycle_averages` | Software lifecycle averages | none | global | 1 (base `Global industry lifecycle average`: EOL 72, EOS 48, EOES 60 months, created 2021) | User (Software lifecycle averages) |
| `software_lifecycle_code` | Software Lifecycle Code | none | global | not counted | Content (approximation codes) |
| `sam_sw_active_add_on_lifecycles` | Publisher Add-On Lifecycles | none | sn_itam_samp | 0 | User (specify publisher add-on lifecycles) |
| `sam_custom_sw_product_lifecycles_staging` | Custom Software Lifecycle Staging | none | sn_itam_samp | not counted | Job "SAM - Populate Custom Lifecycle Staging Records" |
| `sam_sw_lifecycle_playbook` | Software Lifecycle Playbook | none | sn_itam_samp | 0 | User (Add lifecycle data playbook on the dashboard) |
| `samp_sw_eol_request` | Software EOL Request | `task` | sn_itam_samp | 1 | User action **Manage EOL risk** on a lifecycle report row (platform class `SampEOLUtil.createRequest`) |
| `samp_sw_eol_task` | Software EOL Task | `task` | sn_itam_samp | 12 | Platform: the "Software End of Life Flow" creates the trees |
| `samp_m2m_sw_eol_req_install` | EOL request to install | none | sn_itam_samp | 16 | Platform: async BR "Trigger Workflow" snapshots the installs |

## sam_sw_product_lifecycle_report (what the lifecycle dashboard reads)

Key fields: `norm_product` (ref `samp_sw_product`), `manufacturer` (ref `core_company`), `norm_version`, `norm_full_version`, `norm_edition`, `product_type` (the target instance `licensable`), `install_count` (integer), `software_models` (list of models), `current_lifecycle_phase` and `current_lifecycle_phase_start_date`, `upcoming_lifecycle_phase` and `upcoming_lifecycle_phase_start_date`, date columns per phase `ga_start_date`, `eos_start_date`, `eoes_start_date`, `eol_start_date`, `pre_release_start_date`, `upgrade_start_date`, a reference to the source lifecycle row per phase (`ga_lifecycle`, `eos_lifecycle`, `eoes_lifecycle`, `eol_lifecycle`, `pre_release_lifecycle`, `upgrade_lifecycle`) and `is_*_inherited` flags, `owners`, `display_name`, `rank`. Installs link back through the install's `lifecycle report` reference (docs).

Target-instance rows (2026-10-28), all platform-computed from the content library plus our installs:

| Product (display) | Current phase | GA | EOS | EOES | EOL | Installs |
|---|---|---|---|---|---|---|
| Microsoft Office Professional Plus 2021 | end_of_life since 2026-10-13 | 2021-10-05 | 2026-10-13 | empty | 2026-10-13 | 16 |
| Microsoft Visio Professional 2021 | end_of_life since 2026-10-13 | 2021-09-16 | 2026-10-13 | 2026-10-13 | 2026-10-13 | 6 |
| Microsoft Project Professional 2021 | end_of_life since 2026-10-13 | 2022-03-08 | 2026-10-13 | 2026-10-13 | 2026-10-13 | 4 |
| Adobe Systems Photoshop CC 2025 | availability since 2024-10-01 | 2024-10-01 | empty | empty | empty | 20 |
| Adobe Systems Acrobat | empty | empty | empty | empty | empty | 40 |

Notes: the three Microsoft 2021 products show EOL on 2026-10-13 even though the real dates are later; those are the content library's values on this release (approximation `com.snc.samp.use_lifecycle_approximation` is true), not entered by us. Adobe has no end dates, so nothing about Adobe reaches the "EOL in next 18 months" view without calculated or custom lifecycles.

## Calculated and custom lifecycles (how to get dates for products the content lacks)

- Calculated: job "SAM - Create Calculated Software Lifecycles" (weekly, `SamCalculatedLifecycleWrapper(...).process()`) finds report rows that have a GA date but lack EOS/EOES/EOL and creates `sam_custom_sw_product_lifecycle` rows using `samp_sw_lifecycle_averages` (type: custom industry average, product, or publisher; fields `average_end_of_life_period`, `average_end_of_support_period`, `average_end_of_extended_support_period` in months, `active`, `product`, `publisher`). Needs the Professional master plugin (`com.sn_samp_master` active here).
- **The gate was off on the target instance and was set to `true` on 2026-10-28 (script 46, user approved).** With it false the job does nothing; the first weekly run has not been observed yet (UNVERIFIED).
- If the property were enabled, the existing global average (72 months EOL after GA) would put Photoshop CC 2025 EOL around 2030-10; a product or publisher average with a smaller value would bring it inside 18 months. This is arithmetic from the docs, UNVERIFIED on the instance.
- Custom lifecycles: a user writes phase dates directly (New on `sam_sw_product_lifecycle` or `sam_custom_sw_product_lifecycle`); they win over content in the next report generation, and calculated rows are deleted at the next content update if custom ones exist.
- The report job only aggregates products with non-zero installs, so lifecycle data for a product with no installs never appears on the dashboard.

## samp_sw_eol_request (extends task)

Own fields: `product` (ref `samp_sw_product`), `version`, `full_version`, `edition`, `version_type`, `stage` (workflow-type choice: draft, open, analysis, action_initiated, completed, cancelled), `seol_action_initiated` (integer, 0 = pending, 1 remove, 2 upgrade, 3 purchase support, 4 move to Azure, 5 accept risk), `seol_justification` (string, filled by `SampEOLUtil.getJustification`, e.g. "Current phase is End of life..."), `current_task` (ref `samp_sw_eol_task`), `flow_context` (ref `sys_flow_context`). Inherited: `number` (SEOLREQnnnnnnn), `state`, `short_description`, assignment fields.

Own fields on `samp_sw_eol_task`: `task_name` (e.g. `assess_architecture_impact`), `sw_eol_request`, `seol_action`, `seol_notes`, `create_po` (Auto create PO, purchase branch). Task states: 1 Open, 2 Work in progress, 3 Closed Complete, 4 Closed Incomplete.

### What the EOL flow needs (evidence)

| Need | Evidence |
|---|---|
| A lifecycle report row whose current phase is End of Support, End of Extended Support or End of Life, or that reaches one within 18 months, with `install_count` > 0, no existing draft request, and additional installs not yet covered | `SampEOLUtil.shouldDisplayManageEOL` (read 2026-10-28) is the condition of the **Manage EOL risk** button on the report row |
| "SAM - Generate Software Lifecycle Report" not stuck | A hung `samp_job_log` row (in progress) makes `SampEOLUtil.isLifecycleJobRunning` cancel requests; cleared by script 37 |
| Role to act | Create/modify: `sam_admin` or itil; close tasks: `sam_user` or the assigned itil user (`canCloseTask`) |
| Assignment groups with email for notifications | Not set on the target instance: tasks have no group and no assignee; nothing assigns them |
| Procurement for the purchase branch | `com.snc.procurement` active (docs: needed for the PO) |
| Change management for remove/upgrade/Azure | A change request with the affected CIs is created by the flow (not yet reached) |

Target-instance state: `SEOLREQ00001001` (Office 2021, stage analysis, `seol_action_initiated` 0), 12 tasks: architecture tree (1 parent + 6 children, all Closed Complete) and security tree (1 parent + 4 children, all Open). Request `current_task` is the security parent.

## Demo-data levers

Builder creates: installs for products that have lifecycle content (done), optionally lifecycle averages or custom lifecycles for products without dates (and enabling the calculated-lifecycle property is an owner decision), the EOL request through the UI action or `SampEOLUtil.createRequest` (script 39), task closures through the UI (or `SampEOLUtil.closeTaskFromAction`, script 40), `sam_sw_lifecycle_playbook` via the dashboard action.
Platform produces: the lifecycle report rows (weekly job; run on demand after installs change), request tree, install snapshot, change request or PO on the later branches.
To make the lifecycle dashboard non-empty: installs of products with content dates (done: three EOL products), and for the "upcoming in 18 months" chart, a product with an EOS/EOL date inside the next 18 months (none now). For "Lifecycle data completeness" the playbook list must have at least one open playbook (0 now). For "EOL workflow stages/actions" at least one request (1, stage analysis, action Pending).
Next rungs of the ladder (decide strategy, Change, purchase) are not walked; leave for the UI.

## UNVERIFIED

- RESOLVED 2026-11-05 (REST read of `sys_dictionary`): `sam_custom_sw_product_lifecycle` adds only `exclude_from_content_service` (boolean) and `reported` (boolean) to what it inherits from its parent.
- RESOLVED 2026-11-05 (read of job `SAM - Create Calculated Software Lifecycles`, weekly, active, and script includes `SamCalculatedLifecycleWrapper`, `SAMCalculateLifecycles`): the job needs BOTH. `insertAndProcessData` returns at once unless property `com.snc.samp.generate.calculated.lifecycles` is `true` (it is `true` on the target instance; `com.snc.samp.use_lifecycle_approximation` is also `true`). It then reads `sam_sw_product_lifecycle` (not the `_report` table) for active rows with `lifecycle_phase` = `availability` (GA), empty `norm_full_version` and a `start_date`. For each, it takes the average support periods from `samp_sw_lifecycle_averages` (order: product, publisher, custom industry average, global industry average) and creates `sam_custom_sw_product_lifecycle` rows (`source` `sn_calculated`, type `internal`) for EOS, EOL and EOES only when that phase has no row yet and the date order is valid (GA < EOS < EOES < EOL). Existing ServiceNow or internal rows for a phase are skipped (or their calculated copy deleted). `setUp` deletes all `sn_calculated` rows first, so each run rebuilds them.
- RESOLVED 2026-11-05 (script include `sn_itam_samp.SampEOLUtil` read): `supportedPhases` = `end_of_support` (`eos_start_date`), `end_of_extended_support` (`eoes_start_date`), `end_of_life` (`eol_start_date`). `isReachingEOL` flags a phase starting within the next 18 months; `shouldDisplayManageEOL` also needs `install_count` > 0, no draft request and uninstalled-from-request installs left.
