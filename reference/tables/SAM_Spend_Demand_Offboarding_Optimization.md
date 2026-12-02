Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18, sn_now_assist_sam 10.4.0 | Verified: 2026-10-28 (rlwap4, read-only)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Spend Detection, Demand, Offboarding and Publisher/Cluster Optimization

Public docs read: `software-spend-detection`, `request-spend-detection`, `import-spend-transactions`, `software-spend-transaction-fields`, `installed-with-spend-detection`, `classify-normalize-software-spend-transactions`, `soft-asset-demand`, `create-demand-req`, `itasset-offboarding`, `create-catalog-req-offboardingsam`, `close-an-asset-reclamation-request`, `t_RequSoftwareAssetMgmt`, `virtual-agent-software-request-auto-allocation`, `cost-based-microsoft-cluster-licensing`, `apply-preferred-licensing-assignments-microsoft-clusters`, `windows-cluster-optimization`, `understand-sam-cluster`, `view-360-sam-cluster`, `usmm-optimization`, `sam_riskmgmt`. What exists on the target instance was checked with `sys_db_object`, `sys_plugins`, `sys_store_app`, `sysauto` and counts.

## 1. Software Spend Detection: not installed on rlwap4

| Fact | Evidence |
|---|---|
| Tables from the docs do not exist: `sam_spend_transaction`, `sam_spend_transaction_import`, `imp_sam_spend_transaction`, `sam_sw_overlap_configuration`, `sam_sw_overlap_summary` | `GlideAggregate.isValid()` false for all five |
| Plugin `com.sn_sam_spend` not active; scheduled job "SAM - Label Spend Transactions" does not exist | `sys_plugins`, `sysauto` lookup |
| The Otto for SAM app (`sn_now_assist_sam` 10.4.0) and `sn_ai_sam_advanced` / `sn_ai_sam_prime` are active, so the AI classification skills would be available once spend detection exists | `sys_store_app` |
| Docs: from Australia patch 6 the Core UI spend pages are gone; it lives in the workspace under License operations > Software spend detection. Plugin is activated by ServiceNow (request via Now Support) and carries its own demo data | `software-spend-detection`, `request-spend-detection` |

How it works when present (docs): a user imports an Excel template (vendor name, description, amount, GL account) in Transaction imports (`sam_spend_transaction_import`, staging `imp_sam_spend_transaction`), or creates a transaction by hand. Job "SAM - Label Spend Transactions" classifies each row (`is_software`) and normalizes `publisher` and `product` against the content library by the AI skills or the ML pipeline; `is_managed` is true when a software model exists for the product, otherwise the spend is "unmanaged". Roles: `sam_user` imports; `sam_admin` opts in to Content Service sharing. Overlapping Software dashboard uses `sam_sw_overlap_*`.

Demo-data levers: a builder cannot create these tables; the plugin must be activated by ServiceNow first. After that, a builder would produce the spreadsheet rows (input) and the platform produces classification, normalization and managed/unmanaged flags. `samp_aggregated_saas_spend` (SaaS spend and usage, scope `sn_sam_saas_int`) exists with 0 rows and is filled by SaaS integrations, not by spend detection. UNVERIFIED: whether spend detection could be seeded without the plugin (no).

## 2. Demand (rationalize SaaS and SSO applications): not available

- Docs: from the Overlapping usage view, Application feature usage tab, **Create demand** writes `samp_demand` (and `samp_demand_requirement` with actions Discontinue after expiration, Migrate to approved product, Discontinue immediately, Reclaim licenses, No action). Needs plugin PPM Standard `com.snc.financial_planning_pmo`, and `sam_admin`/`sam_user` need `it_demand_user`.
- The target instance: `samp_demand` and `samp_demand_requirement` do not exist; `com.snc.financial_planning_pmo` is not listed active; `samp_saas_feature_usage` has 0 rows (the feature usage the view depends on).
- Demo-data levers: PPM plugin activation plus SaaS feature usage (integration-fed) are prerequisites; not buildable from this repo as it stands.

## 3. Offboarding / employee separation (software side of asset reclamation)

Docs flow: a user submits the catalog producer **Reclaim Asset** (`sc_cat_item_producer`, scope `sn_itam_common`, active on the target instance) with requested for, employee separation, assets, reclaim date, reclaim method (pick up, drop off, ship) and legal hold. That creates an `asset_reclamation_request` (extends `task`, number ARRnnnnnnn) and reclamation lines. For software, a line of type `device_reclamation` is created per returned device that has installs, plus a `user_reclamation` line for the person; `sam_user` closes the tasks, then the line closes. The HAM side is `HAM_RMA_and_Disposal.md` and `reference/flows/HAM_flows.md`.

Evidence on the target instance (new, resolves part of open item 1 and 9 in `SAM_flows.md`):

| Table | Rows | Key facts |
|---|---|---|
| `asset_reclamation_request` | 3 (ARR0001003 ship, ARR0001004 drop off, ARR0001005 pick up; created by `system`; state 3) | Built by the HAM scripts 21 and 28 |
| `samp_asset_reclaim_line` | 4 (SARRL0001001-4) | Own fields: `number`, `type` (choice, here `device_reclamation`), `state` (here `completed`), `asset_reclaim_request` (ref), `user` (ref `sys_user`), `device` (ref `cmdb_ci_hardware`), `flow_context` (ref `sys_flow_context`), `comments`. Created by the platform when the HAM reclamation request ran; devices ITD-DT-000011/12 (Allyson Gillispie), ITD-LT-000013 (Alyssa Biasotti), ITD-LT-000014 (Amelia Caputo) |
| `sys_flow_context` "Software asset reclamation line flow" | 2 per line batch, state COMPLETE, source "Business Rule: Trigger software asset reclaim line flow" | The flow runs and completes on the target instance (the reference instance only showed WAITING contexts). Flow steps still unread |

All four devices show no installs now. Whether they had installs before the reclamation (so the flow removed them) or none at all was not established (UNVERIFIED). No `user_reclamation` line exists, and no software reclamation task was observed.

Demo-data levers: submit the **Reclaim Asset** producer (or the HAM reclamation path already scripted) for a user whose devices carry installs; the platform creates the lines and runs the line flow. To show software lines with open tasks, a device with installs and the request left unclosed; this was not exercised.

## 4. Software requests and auto allocation

Docs describe Virtual Agent topics for software requests with automatic allocation (`virtual-agent-software-request-auto-allocation`). Not exercised. On the target instance the catalog has `Non-standard software request` (global, flow "Service Catalog item request"); the only SAM Now Assist trigger, "Help manage software requests trigger" on `sc_req_item`, is inactive (`SAM_stage_ladders.md` section 4). Allocation rows (`alm_licenses_assigned`) are 0.

## 5. Publisher and cluster optimization

| Feature | Tables | The target instance | Needs |
|---|---|---|---|
| Microsoft cost-based licensing optimization (per core and per core with CAL: SQL Server, BizTalk, Windows Server, Core Infrastructure Server, System Center) | `samp_ms_optimization_report` (fields incl. `device_reference`, `host_cores`, `vm_cores`, `current_license_cost`, `recommended_license_cost`, `conservative_license_cost`, `potential_savings`, `realized_savings`, `recommended_license_consumption_layer`, `reconciliation_result`), `samp_ms_optimization_internal` (JSON workings), preferred assignments `samp_device_license_assignment` | 0, 0 | Microsoft installs on hosts/VMs in hypervisor clusters with core data, entitlements, a reconciliation. Output is platform-computed. Per-cluster view: SAM Cluster 360 |
| Windows Server cluster optimization | `samp_license_optimization_summary` (potential savings by optimizing licenses); property `com.snc.samp.windowserver.license.threshold` 4.59 (set) | 0 | Windows Server data; covered in `SAM_Windows_Server_Licensing.md` |
| Clusters | `cmdb_ci_cluster` 5, `cmdb_ci_win_cluster` 4, `cmdb_ci_vcenter_cluster` 1 | present (other builds) | |
| SAP USMM | SAP tables (`samp_sap_system_user`, `samp_sap_client`), rule `applies_to` SAP Named User, `minimum_transactions_required`; candidate fields `named_user_type`, `optimized_named_user_type` | not built | SAP plugin data via USMM import |
| Oracle database options, IBM ILMT | `db_options` candidates, `ilmt_v2_*` | not built | Oracle/IBM data |
| M365 / Adobe Creative Cloud reclamation | `samp_sw_subscription`, `samp_subscription_usage`, `samp_m365_apps_usage_report`, `samp_sw_o365_usage_report` | all 0 | Integration credentials (not allowed to run: failing/credential-bound jobs) |
| Risk management (GRC) | none of its own | n/a | Docs only (`sam_riskmgmt`): feeds CIS controls to GRC |

## Demo-data levers (summary)

Builder-creatable with this repo's methods: reclamation rule, installs, usage, entitlements (see `SAM_Reclamation_and_Usage.md`), EOL requests, Reclaim Asset requests. Blocked until someone with the right authority acts: spend detection (plugin activation by ServiceNow), demand (PPM plugin). Blocked on credentials or external data: SaaS/Adobe/M365, SAP, Oracle, IBM. Needs host/core data first: Microsoft cluster and Windows Server optimization.

## UNVERIFIED

- Steps of the "Software asset reclamation line flow" and "Software asset reclamation flow". Partly resolved 2026-11-05 (REST read of `sys_hub_flow`): both are published, active, scope `sn_samp`, each with a trigger "Created". Related flows in `sn_samp`: "Software Reclamation Flow" with sub-flows "Group approval", "User approval", "User group approval wait timer", "Reclaim install subscription" and "Error time out flow". Step rows for the two "Software asset reclamation" flows are in the v1 flow tables (not v2); see `reference/flows/SAM_flows.md` ("The two Software asset reclamation flows", re-checked 2026-11-05 with label-cache evidence). The "Software Reclamation Flow" family is decoded there.
- Whether `user_reclamation` lines are created only for employee separation requests. Read 2026-11-05 (REST): `samp_asset_reclaim_line.type` has two choices, `device_reclamation` and `user_reclamation`; `asset_reclamation_request` has the boolean `employee_separation` (plus `requested_for`, `assets`, `reclaim_method`, `reclaim_date`, `legal_hold_required`). On the target instance there are 3 requests (ARR0001003, 04, 05, all `employee_separation` false) and 4 lines, all `device_reclamation`, state completed. No `user_reclamation` line exists, so the link to separation is consistent but NOT demonstrated. Needs a request with `employee_separation` true (UI).
- Whether the software line tasks exist and who gets them. Read 2026-11-05 (REST): `samp_asset_reclaim_task` (extends task) has 0 rows on the target instance, so none have been created by the 4 completed device lines. Task fields: `asset_reclaim_line`, `task_name` (choices: Revoke user license allocations, Revoke device license allocations, Remove software installs, Revoke user subscriptions, Revoke SSO access, Revoke SAP access, Revoke Citrix access, Receive, evaluate and update asset), `type` (Auto reclamation, Manual reclamation). Assignee still unknown. Needs a user_reclamation line (UI).
- Tried 2026-11-05 through the classic form `asset_reclamation_request.do` as admin (requested by HR then Asset Manager, Employee separation on, requested for Elisa Gracely, her MacBook P1000592, Drop off, date set, work notes tag): three submits were rejected with "Invalid insert" and nothing was created (no request, no lines). The form held every value (checked through `g_form`), the asset-assigned-to-requester check passes over REST, no other before-insert rule on the table or its parent references the separation flag, and the system log had no error. Cause `UNVERIFIED`. The HAM seed (script 21) inserts a request server side with Asset Manager and works, so the form path or the separation flag is the difference. Driver kept: `scripts/ui/sam-create-separation-request-ui.mjs`. The `user_reclamation` line and the software task assignee therefore remain unobserved.
- Business rules on this family (read 2026-11-05): `Trigger software asset reclamation flow` (sn_samp, after insert on `asset_reclamation_request`), `Trigger software asset reclaim line flow` (sn_samp, after insert on `samp_asset_reclaim_line`), `Close asset reclaim request` (after line state changes to completed, failed or canceled), `Set ARR state to In Progress` (before line state leaves new), plus the global/common `Validate Asset Reclamation Request`, `Validate Assets On Reclaim`, `Cancel flow context on delete` and the HAM/Common trigger rules.
- Trigger and prerequisites of `samp_ms_optimization_report` rows beyond the docs. Partly resolved 2026-11-05 (REST read): the target instance has one row, created by `system` at 2026-11-02 10:00:10, inside the window in which the same reconciliation wrote its `samp_product_result` rows (10:00:08 to 10:00:14), so it is produced as part of a reconciliation run, not by a business rule on the table (none exists: `sys_script` has no rule on `samp_ms_optimization_report`) and not by a `samp_job_log` job (the only log rows in that window are "SAM - Collect Product Prompt Data" 10:00:16 and "SAM - SSO Okta download applications" 10:04:43). Which step of the reconciliation writes it, and whether a rerun adds a second row, is `UNVERIFIED` (needs a reconciliation run, a live action).
