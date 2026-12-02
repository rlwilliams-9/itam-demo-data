Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18, sn_now_assist_sam 10.4.0 | Verified: 2026-10-28 (rlwap4, read-only plus on-demand platform job classes); 2026-10-29 (mandatory flags, field comparison)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Reclamation (Removal Candidates), Usage and Optimization Inputs

Scope: how a removal candidate comes to exist, what it needs, what each state means and what drives it, how potential savings is computed, and the usage feed. Flow internals (approvals, subflows) are in `reference/flows/SAM_flows.md`; the walked ladder is in `reference/flows/SAM_stage_ladders.md`. Public docs read: `c_SAMOptimization`, `reclaiming-software-sam`, `sw-reclamation-rules`, `t_AddAReclamationRule`, `t_AddAReclCandidate`, `view-sw-usage-workspace`, `sccm-software-usage`. Field lists are from `sys_dictionary` on the target instance (own fields only; `task` fields are inherited by the candidate).

## Table map

| Table | Label | Parent | Scope | Target-instance rows | Populated by |
|---|---|---|---|---|---|
| `samp_sw_reclamation_rule` | Reclamation Rule | none | sn_samp | 1 | User (Reclamation Rules form). Script 34. SaaS integrations auto-create rules (not here) |
| `samp_m2m_rule_product` | rule to product | none | sn_samp | 4 | User (Software Products related list). Adding a suite parent auto-adds components |
| `samp_sw_usage` | Software Usage | none | sn_samp | 86 | Integrations and the platform class `SAMPSoftwareUsageDataSourceIntegration` (script 38). Also a manual form (docs) |
| `cmdb_sam_sw_usage` | Software Usage (discovery metering) | none | global | 86 | Discovery metering feed; ACL-denied over REST. Reclamation does NOT read it (script 35 rows stay `is_normalized` false) |
| `samp_sw_reclamation_candidate` | Removal Candidate | `task` | sn_samp | 21 | Job "SAM - Identifying New Reclamation Candidates" (monthly), user form, remediation actions, restricted-software flag |
| `samp_m2m_candidate_install` | candidate to install | none | sn_samp | 21 | Platform: BR `Create install m2m record` (after insert, installed software) |
| `samp_reclaim_entity_analysis` | per-product usage and candidate snapshot | none | sn_samp | 4 (Photoshop, Acrobat, Visio, Project; none for Office) | Platform job "SAM - Collect Reclamation Entity Data" (daily) via `sn_now_assist_sam.SamReclamationEntityDataUtil` |
| `samp_reclaim_rule_suggestion` | suggested rule per product | none | sn_now_assist_sam | 6 | Platform job "SAM - Generate Reclamation Rule Suggestions" (daily) via `sn_now_assist_sam.SAMReclamationRuleSuggestionJob`. REST read returned 0 rows (ACL); a system-context read returned 6 |
| `samp_override_license_cost` | per-model unit cost override | none | sn_samp | 7 | Platform, created with reconciliation / software models. `license_cost` 0 means "no override" (savings falls back to the reconciliation average price) |

## samp_sw_reclamation_rule

Key fields: `name`; `applies_to` (choice: Installed Software, Subscription Software, Engineering App License, SAP Named User, DB options, Oracle CI); `reclamation_type` (choice: `total_usage_time` default, `last_used_date`, peak concurrent usage, active transaction codes); `create_reclamation_candidate` (boolean, default true; false = usage still pulled but no candidates); `include_usage`; `include_no_activity` (installs with no usage rows also qualify); `notify_user`; `days_before_reclamation` (integer; wait before auto-revoke after notifying); `assignment_group` (ref `sys_user_group`; copied to each candidate); `aggregate_usage_by` (last month .. last six months) and `total_hours_used` for total-usage rules; `last_used_before` (string, one month .. one year) and `last_activity_threshold` (choice, days) for last-used rules; `install_condition` / `subscription_condition` (conditions); SAP and subscription specials (`named_user_type`, `minimum_transactions_required`, `num_subscribed_products`); `source`, `custom_properties`.

The target instance: `ITD - Reclaim installs unused for 90 days`: Installed Software, `last_used_date`, `last_activity_threshold` 90, `last_used_before` `one`, notify true, 14 days, group Software. The candidate job flagged exactly the installs whose last use is older than 90 days (21), so `last_activity_threshold` is what governs on this instance; why `last_used_before` also holds a value is UNVERIFIED.

## samp_sw_usage (the reclamation input)

Key fields: `configuration_item` (ref `cmdb_ci`), `norm_product` (ref `samp_sw_product`), `norm_publisher` (ref `samp_sw_publisher`), `user` (ref `sys_user`), `usage_type` (choice, target-instance value `desktop`), `reclamation_type` (choice, `last_used_date` or total usage), `last_used_time` (datetime; the field a last-used rule reads), `total_usage_time` / `total_minutes_used` / `usage_count` / `ts_usage_count` (integers, total-usage rules), `year` (string) and `month_used` (integer) for monthly rows, `discovery_source` (the target instance `ServiceNow`), `primary_key` (platform hash), `user_principal_name`.

- Written by: SCCM scheduled imports (monthly, previous month; only for products named in a rule whose `reclamation_type` matches the import), IBM ILMT, third-party integrations, the manual form, or `SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI` (used by script 38). Rows created that way carry `sys_created_by` system and fill `primary_key`; `year`/`month_used` stay empty for last-used rows.
- Duplicate guard (docs): one row per CI, user, product, publisher, month and year.
- The docs say the table tracks usage at product level, not version or edition.
- Only usage for products attached to a rule is meaningful to candidate creation; usage for other products (Office here) can exist without effect.
- Correction to the first (rlwap2) version of this reference, merged here on 2026-10-29: "SAM - Update Software Usage" is the VMware license-key usage job, not the feeder of this table.

## samp_sw_reclamation_candidate (extends task)

Own fields (verified list): `software_install` (ref `cmdb_sam_sw_install`), `user` (ref `sys_user`), `user_id`, `user_principal_name`, `discovered_user`, `product` (ref `samp_sw_product`), `publisher` (ref `core_company`), `software_model` (ref `cmdb_software_product_model`), `reclamation_rule` (ref rule), `justification` (choice: `low_usage` default, unallocated, unlicensed, blacklisted/restricted, consolidate_subscription, dual_license, employee_separation, ...), `applies_to` (choice), `potential_savings` (currency), `notify_user`, `days_before_reclamation`, `bulk_reclamation`, `recon_level` (choice; target-instance value `cluster`), `reclamation_error`, `source`, `custom_properties`; subscription fields (`user_subscription`, `subscription_to_retain`, `optimized_subscription`); SAP fields (`named_user_type`, `optimized_named_user_type`, `other_matching_named_user_types`, `sap_system_user`, `sap_client`); Oracle `db_options`. From `task`: `number` (RCCnnnnnnn), `state`, `active`, `assignment_group`, `assigned_to`, `description`, `close_notes`.

### How candidates come to exist

| Route | What must exist | Result |
|---|---|---|
| Job "SAM - Identifying New Reclamation Candidates" (monthly; class `sn_samp.SamIdentifyingNewReclamationCandidates`, body protected) | An active rule with `create_reclamation_candidate` true and products; installs for those products (with an owner user); `samp_sw_usage` rows for the CIs; ideally a completed reconciliation first (docs: so savings are right) | One candidate per qualifying install, state 11, `justification` low_usage, `bulk_reclamation` set by the job. The target instance: 21 stale installs produced 21 candidates (8 from the form route, 13 from the job); the job skipped installs already covered (no duplicates) |
| User form (Removal Candidates > New) | User, install, justification, rule, assignment group with members | State 11 set by the platform (script 36) |
| Remediation actions on unlicensed/unallocated installs, restricted software flag | Software model marked restricted / unlicensed installs | Candidates with those justifications; restricted ones go straight to Awaiting Revocation (docs) |
| SaaS jobs (Office 365, Adobe, Oracle) | Integrations with credentials | Not applicable on the target instance |

A candidate on an install is blocked if an `samp_m2m_candidate_install` row already exists for that install (BR `Prevent duplicate reclamation candidate`: "Removal Candidate for X already exists"). That is why a re-run of the job or the form cannot double up.

### State model (choice values) and what drives each

| State | Value | Written by |
|---|---|---|
| Attention Required | 10 | BR `Set state attn req if invalid insert` when `SAMPReclamationUtil.checkCandidateRequireAttentionObj` fails (no install, notify_user without user, days not > 0, group missing or empty, ...). Message goes to `reclamation_error`. BR `Set state ready when qualify` moves 10 to 11 once fixed |
| Ready | 11 | Platform on insert when valid |
| Awaiting User | 12 | UI action **Reclaim** (only shown at 10 or 11) when `notify_user` true; starts Software Reclamation Flow |
| Awaiting Approval | 13 | Flow, after the candidate user approves (keep) |
| Awaiting Revocation | 14 | Flow, after the user rejects or the wait of `days_before_reclamation` expires; also Reclaim with `notify_user` false |
| Closed Complete | 15 | UI action **Close Complete** (`recc_close_complete`, visible only at 14; script is `state=15; update()`), or job "SAM - Updating Existing Reclamation Candidates" (weekly) when the install no longer exists |
| Closed Skipped | 16 | **Close Skipped** button (any active candidate) or the weekly job for non-14 candidates whose install is gone |
| Closed Canceled | 17 | Flow, when a group approver approves keep |
| Error | 18 | Revocation script failure; **Resume Reclaim** button re-runs |

BR `Updates on state change to complete` (on 15 or 17) clears the applies-to reference (`software_install`), which is why a closed candidate shows no install. `active` becomes false on 15/16/17.

New finding: **Close Complete is a user button at state 14.** It is the real-flow way to produce a Closed Complete candidate (and therefore actual savings) without waiting for the install to disappear. It does not uninstall anything by itself (the revocation script is what calls CSD). This was read, not executed (no candidate was moved in this pass).

### Potential savings (how it is computed)

For installed software the savings are not typed by the user. BRs `Populate install related fields` (insert) and the weekly `UpdateReclamationCandidates.updatePotentialSavings` / `updateInstalledSoftwareRCPotentialSavings` set it:

1. Find the candidate's installs (`samp_m2m_candidate_install`); take the **minimum `license_metric_result.avg_price`** across them (`license_metric_result` on the install is written by reconciliation).
2. If a row in `samp_override_license_cost` (per software model and metric) has a non-zero `license_cost` (or `license_maintenance_cost` for maintenance licenses) it replaces the average price. Platform-created override rows have cost 0 (no override).
3. Per-device metrics: `potential_savings = price`. Other metrics: `floor(installs / attribute value) * price`. 0 if the install has no reconciliation result.
4. BR `Ensure potential savings is not negative` aborts negative values. SaaS, SAP and engineering-app candidates use other formulas (subscription cost less target cost; SAP named-user delta; rights times price).

Target-instance evidence: candidate savings equal the license unit cost of the matching entitlement: Acrobat 239, Photoshop 263, Visio 589, Project 619 (`alm_license` unit costs, script 32). Sum of active candidates = 6,004 (19 Ready + 1 Awaiting Revocation), matching the KPI `potential_savings` after the KPI class was run on 2026-10-28. **Consequence: no entitlement cost or no reconciliation means 0 savings.**

## samp_reclaim_entity_analysis and samp_reclaim_rule_suggestion

- Entity analysis, one row per product: `total_install_devices`, `install_devices_with_usage`, `install_devices_with_rec_candidates`, `total_potential_savings`, `last_usage_pulled_on`, `rec_candidates_applies_to`. Target-instance after the 2026-10-28 run: Photoshop 20/20/6/1,578; Acrobat 40/40/10/2,390; Visio 6/6/2/1,178; Project 4/4/1/619. Office has no row (not in a rule).
- Rule suggestion, one row per product from the latest `samp_product_result`: `spend`, `true_up_cost`, `utilization_percent`, `spend_percentile`, `has_process`, `reclamation_rule_created` (true when a rule already covers the product), `latest`. The target instance: Photoshop spend 6,575 util 80; Acrobat 7,170 util 133.33 true-up 2,390; Visio 3,534; Project 3,095; Office 5,268 util 133.33 true-up 1,756 with `reclamation_rule_created` false; Windows Server 2,916. These feed the Now Assist "Create software reclamation rule" workflow (`now-assist-sam-create-software-reclamation-rule-workflow`).
- Both were filled by running the job classes directly (the `gs.executeNow` path fails with a NullPointerException on `this.fJob` for these jobs; see Demo-data levers).

## Offboarding (employee separation) link

Software lines hang off the HAM/ITAM asset reclamation request; see `SAM_Spend_Demand_Offboarding_Optimization.md`.

## Demo-data levers

Builder creates (inputs): a reclamation rule with products (script 34); installs (server side, script 30); usage rows through the platform class (script 38); entitlements with unit costs (script 32); a group with members and users who own the installs (candidate `user` comes from the install owner).
Platform produces: discovery models, normalization, reconciliation results and `avg_price`, the candidates themselves (state 11), the `samp_m2m_candidate_install` rows, savings, entity analysis, rule suggestions, approvals and state changes in the flow.
For the feature to show something: rule + products, installs with owners, `samp_sw_usage` older than the threshold, a completed reconciliation, entitlements with cost. Products with usage but no rule (Office) produce nothing.
To show Closed Complete and actual savings: walk a candidate Reclaim, user rejects (14), then **Close Complete** (15) in the UI (not yet done on the target instance).
Job caveat: `gs.executeNow` on "SAM - Collect Reclamation Entity Data", "SAM - Generate Reclamation Rule Suggestions", "Asset Management - Populate KPI aggregate table", "SAM - Update value builder usage" and "SAM - Value builder content handler" threw `NullPointerException: ... GlideJob.isUpgradeSafe() because this.fJob is null` when launched from a background script; calling the job's class directly worked (`SamReclamationEntityDataUtil().process()`, `SAMReclamationRuleSuggestionJob().process()`, `sn_itam_common.AssetKPIAggregateUtil().process()`, `sn_sam_workspace.SampValueBuilderUsage().process()`, `SampValueBuilderContentHandler().startJob()`). These skip the `samp_job_log` row the job script would have written.

## UNVERIFIED

- Body of `SamIdentifyingNewReclamationCandidates` (protected): exact criteria beyond the observed result; whether `include_no_activity` or `last_used_before` changes the outcome here.
- Which fields the `recon_level` value `cluster` on every candidate reflects.
- RESOLVED 2026-11-05 (REST read of `sys_dictionary`): `samp_m2m_candidate_install` fields are `reclamation_candidate` (reference to `samp_sw_reclamation_candidate`, mandatory), `software_install` (`cmdb_sam_sw_install`), `installed_on` (`cmdb_ci`), `software_model` (`cmdb_software_product_model`), `product` (`samp_sw_product`), `publisher` (`core_company`), `display_name` (string), plus system fields. Body of `SamIdentifyingNewReclamationCandidates` stays UNVERIFIED: it is `sys_policy` protected, so the script is not readable by REST.
- Whether Close Complete at 14 touches the install when CSD has a provider. Partly resolved 2026-11-05 (`RCC0000022`, Visio, clicked as admin in the UI): it does not. The candidate went to 15 and inactive, its install link was cleared, the install stayed active and untouched, no `reclamation_error`. Whether a CSD provider exists for the install's discovery source is still unread, so "with a provider" is untested.

## Merged from the former SAM_Subscriptions_and_Usage.md (2026-10-29)

That page was written from the reference instance on 2026-10-22. Its content is covered above and in `SAM_SaaS_Data_Model.md` (subscription, discovered user, subscription usage); the facts below are the ones it held that this page did not, each re-read on rlwap4 on 2026-10-29.

- **Mandatory fields (dictionary level, the target instance):** `samp_sw_usage`: `configuration_item`, `norm_product`, `usage_type`, `year`, `month_used`, `last_used_time` (types: `year` string, `month_used` integer, `usage_type` choice, `last_used_time` date/time). `samp_sw_reclamation_candidate`: `optimized_named_user_type` only (mandatory in the dictionary even for non-SAP candidates; RESOLVED 2026-11-05 in the classic form of RCC0000016, an Acrobat candidate in state 11: the field "Optimized named user type" is hidden together with "Named user type" and "Other matching named user types", and `g_form.isMandatory` is false, so a UI policy hides it and drops the requirement for non-SAP candidates; all 21 candidates read over REST have it empty. Capture: `captures/candidate-form.png`). `samp_sw_reclamation_rule`: `name`, `assignment_group`, `minimum_transactions_required`, `total_hours_used`. `samp_sw_subscription`: `discovered_user` (see correction in `SAM_SaaS_Data_Model.md`).
- **Usage writes:** `samp_sw_usage` denies every write by ACL, REST included; write from a server-side script (script 38 does it through the platform class). Years and months are only filled for monthly rows; last-used rows leave them empty (see the usage section above), although the dictionary marks both mandatory.
- **Fields the reference instance's version listed that the target instance does not have:** `right_to_reclaim` (was listed mandatory on the candidate) and `eng_app_license` are not in the target instance's dictionary (checked 2026-10-29); the engineering-application tables (`samp_eng_app_*`) do not exist on the target instance either.
- **Extra fields on the target instance:** candidate `custom_properties`; usage `primary_key` (platform hash, filled by the platform class); `reclamation_type` on usage is a choice, not a string.
- **Reference-instance counts for comparison (2026-10-22):** subscriptions 16,105, subscription usage 8,554, usage 264, removal candidates 3,355, discovered users 1,585. The target instance on 2026-10-29: 0, 0, 86, 21, 0.
- **Feeder jobs named on the reference instance** (unchanged, not re-read): subscription import jobs for Microsoft 365 and Adobe (weekly, the Adobe import failed in the 14-day sample), "SAM - Collect Microsoft 365 Usage" (daily), "SAM - Identifying New Reclamation Candidates" (monthly), "Updating Existing" (weekly), Office 365 candidates (weekly), Oracle jobs. Adobe and Microsoft jobs need external connections and do nothing here (see `SAM_SaaS_Data_Model.md`).
- Related tables counted on rlwap4 2026-10-29: `samp_reclaim_entity_analysis` 4, `samp_reclaim_rule_suggestion` 6, `samp_aggregated_saas_spend` 0, `samp_named_user_type` 185 (mandatory fields `name`, `value`, `rank`, `price_list`), `samp_sso_subscription` (extends `samp_sw_subscription`, 0 rows).
