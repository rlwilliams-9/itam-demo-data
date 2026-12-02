# JARVIS Mastery Gaps (ITAM)

Instance release: Australia (JARVIS mastery set `australia/09-enterprise-asset-mgmt`, doc-derived; release string of rlwap4 not re-read this session, see `rlwap4_plugin_inventory.md`) | Plugin versions: see "Checked on rlwap4" | Verified: partly. Section "Checked on rlwap4" was read from rlwap4 on 2026-10-26; the rest of the note is still `UNVERIFIED`

> **Possibly stale (checked 2026-11-16):** this stamp does not name a patch. Treat as possibly stale until re-verified.

## Checked on rlwap4 (2026-10-26, read-only)

Read through the `zboot` MCP instance (confirmed `https://rlwap4.service-now.com` before reading). Queried `sys_user_role`, `sys_properties`, `sys_dictionary`, `sys_db_object`, `sys_scope`, `cmdb_health_config`. No writes.

| Item | Result on rlwap4 |
|---|---|
| `itam_aia_log` fields | Confirmed: `aia_feature` string, `number` string, `source` document_id, `source_table` string, `user` reference to `sys_user`; plus standard `sys_*` columns. Nothing is mandatory. |
| `sam_admin`, `sam_user` | Exist (global). Also present: `sam`, `sam_integrator`, `sam_developer`. `sam_manager` and `software_asset_user` were not found. |
| HAM roles | Real roles are `sn_hamp.ham_user`, `sn_hamp.ham_system_admin`, `sn_hamp.ham_asn_admin`, plus global `asset`, `inventory_admin`, `inventory_user`. JARVIS's `asset_admin`, `sn_hamp.hardware_asset_manager`, `sn_hamp.asset_request_user` and the STD list (`asset_manager`, `stockroom_manager`, `ham_admin`) were not found. |
| Other roles | `sn_itam_common.asset_exec`, `asset_audit_admin/user`, `asset_integration_admin`, `personal_stockroom_audit_admin/user`; `sn_eam.enterprise_admin`, `enterprise_asset_manager/editor/creator/technician`, `asset_manager`, `asset_technician`, `enterprise_mobile_user`; `sn_itam_aia.asset_aia_admin`; `sn_itam_recomm.asset_recommendation_admin`, `recommendations_read`; `sn_aia.admin`, `viewer`, `integration`, `worker_manager`, `feature_config_editor`. |
| `sn.aia_admin` | Not found. The nearest roles are `sn_aia.admin` and `sn_itam_aia.asset_aia_admin`; which one gates the EAM agentic workflows is still unread. |
| `cmdb_admin` | Not found as a role name on rlwap4. |
| `sn_cm_gen_ai.*` roles | Not found (only `sn_uxc_gen_ai.sn_aia_sla_explain` matched). No `sn_cm*` scope matched except CMDB scopes. The SAM contract repository workflow is not present on rlwap4. |
| SAM edition | Pro is installed: `sn_samp` 1.0.0 (SAM Professional) and `sn_itam_samp` 4.1.7 (Software Asset Management). |
| Other scope versions | `sn_hamp` 15.2.0, `sn_itam_common` 15.1.4, `sn_eam` 10.0.0, `sn_ent` 2.16.1, `sn_itam_aia` 4.7.0. |
| Dynamic IRE | `glide.identification_engine.dynamic_ire_enabled` = `true`; `dynamic_ire.auto_compare` = `false`. Table `cmdb_ire_output_comparison_item` exists. So Dynamic IRE is on and affects how hardware CIs dedupe. |
| Other IRE properties | `skip_duplicates` = true (threshold 5); `multisource_enabled` = false; `multisource_cmdb_ci_enabled` = true. JARVIS's `glide.cmdb.ire.*` names were not found. |
| `glide.asset.*` properties | Only two exist: `glide.asset.create_ci_with_ire` = `true` (assets create their CI through IRE) and `glide.asset.procurement.sourcing.local_stock_transfer` = `false`. JARVIS's `glide.asset.auto_create_ci`, `auto_update_ci`, `enable_ci_sync` were not found. |
| `glide.ham.*`, `sam.*`, `sampro.*`, `eam.*` properties | None found. |
| CMDB Health tables | `cmdb_health_result`, `cmdb_health_metric`, `cmdb_health_config` exist. `cmdb_health_config` has 0 rows, so the 60-day stale rule is not confirmed. |
| Tables JARVIS names that do not exist | Not in `sys_db_object`: `eam_work_order`, `cmdb_hardware`, `samp_publisher`, `samp_software_model`, `samp_m_license_position`, `samp_license_allocation`, `sam_sw_reclaim_candidate`, `samp_sw_removal_candidate`, `cmdb_sam_sw_suite_mbr`, `samp_sw_install`, `alm_asset_reservation`, `alm_asset_attestation`, `alm_stockroom_model`, `cmdb_data_source`. This confirms the repo over JARVIS for each. |
| Not checked | `sys_store_app` returned 403 (used `sys_scope` instead). IRE API signature and payload, CMDB Health stale rule, EAM workflow role gate, and the practice items (useful life, PO linkage, Oracle factors, reclamation thresholds) are not instance facts and were not tested. |

Corrections to claims further down this note: the `sn.aia_admin`, `cmdb_admin`, `sam_manager`, `software_asset_user`, `sn_cm_gen_ai.*`, `asset_admin` and `sn_hamp.hardware_asset_manager` role names do not exist on rlwap4; `glide.asset.*` is not wholly invented (two properties are real, but not the ones JARVIS names).

Promoted into the main docs on 2026-10-26: roles to `rlwap4_roles.md`; `itam_aia_log` to `reference/tables/ITAM_Common_Orders_and_Tasks.md`; IRE, Dynamic IRE and `glide.asset.*` properties to `reference/tables/CMDB_cmdb_ci_and_Classes.md`; SAM Pro and missing contract scope to `rlwap4_plugin_inventory.md`.

Everything else below is `UNVERIFIED`. The source is the JARVIS install at `~/Downloads/jarvis-mac-11.7.5/lib/servicenow-architect-agent/` (mastery docs `ham-standard`, `ham-pro`, `sam-foundation`, `sam-pro`, `itam-foundation`, `enterprise-asset-management`, `identification-reconciliation-engine`, `cmdb-health-dashboard`, plus five `references/*-agent.md` files). Nothing was run against an instance and no JARVIS tool was invoked; files were only read.

## Verdict

The repo is well ahead of the JARVIS material. Few facts are net-new, and most JARVIS table, field, property, plugin and API names disagree with what the repo verified on rlwap2/rlwap4. Use this note as a to-verify list, never as a source for build scripts. The review also found that the JARVIS files contradict each other in places (HAM roles, SAM install tables, IRE API signature).

## Candidate gaps (verify, then move into the named doc)

| Item | Belongs in | How to verify (read-only) |
|---|---|---|
| Role inventory is missing; `CLAUDE.md` points at one. JARVIS names: `asset`, `asset_admin`, `inventory_admin`, `inventory_user`, `sam_admin`, `sam_user`, `sn_hamp.hardware_asset_manager`, `sn_hamp.asset_request_user`, `cmdb_admin`, `sn.aia_admin`, `sn_cm_gen_ai.*`. The two HAM lists in JARVIS disagree. | new `rlwap4_roles.md` | `sys_user_role` where name LIKE `sn_hamp`, `sn_itam`, `sam`, `asset`, `aia` |
| `sn.aia_admin` is needed to activate or duplicate the EAM agentic workflows (request and repair); sourcing order is local stock, then transfer order, then PO. | `reference/flows/EAM_flows.md` | role exists; workflow definitions |
| `itam_aia_log` fields: `aia_feature`, `number`, `source`, `source_table`, `user`. Flow-created rows carry no source tag, so they are a cleanup target. | `ITAM_Common_Orders_and_Tasks.md` | `sys_dictionary` for `itam_aia_log` |
| SAM edition: target is Pro (`sn_samp`, `sn_itam_samp`); Foundation-only instances will not render `samp_*` demo data. Not stated in the repo. | `rlwap4_plugin_inventory.md` | `sys_store_app`, `sys_plugins` |
| Direct Table API / GlideRecord writes to `cmdb_ci` bypass IRE (dedup, reconciliation). IRE payload shape `{items:[{className, values}], source}`; unregistered source is rejected. JARVIS's API signature is unreliable (two files disagree). | `CMDB_cmdb_ci_and_Classes.md`, `CMDB_Asset_Reconciliation_Data_Quality.md` | test one record; read the IRE API docs on the instance |
| Dynamic IRE (Australia) for `cmdb_ci_hardware` descendants; comparison rows in `cmdb_ire_output_comparison_item`; property `glide.identification_engine.dynamic_ire_enabled`. | `CMDB_cmdb_ci_and_Classes.md` | `sys_properties`, `sys_db_object` |
| IRE identifiers: serial number for hardware, MAC for network devices, UUID for VMs; VMs need a host (`Runs on::Runs`). Name-only matching causes false merges. | `CMDB_cmdb_ci_and_Classes.md` | identification rules on the instance |
| CMDB Health: tables `cmdb_health_*`; default 60-day stale rule on `cmdb_ci`. Demo CIs without relationships or `assignment_group` will score as orphan or incomplete. | `CMDB_cmdb_ci_and_Classes.md` build notes | `sys_db_object`, health config rows |
| Create assets through the child class (`alm_hardware`, `alm_license`), not `alm_asset`. | `HAM_alm_hardware_Table_Reference.md` | already how scripts 02 and 03 behave; just document |
| Contract repository workflow (SAM): plugin `sn_cm_gen_ai`; required Contract model and Contract number; Playbook and Obligations tabs. Repo has no SAM contract coverage. Low priority unless the demo shows contracts. | `../tables/SAM_Contracts_Obligations.md` (added 2026-10-29) | `sys_store_app` for `sn_cm_gen_ai` |
| Oracle metric rules: core factor 0.5 for Intel x86; NUP minimum 25 per processor. | `SAM_License_Metrics.md` | metric rows next to `per processor for oracle` |
| Reclamation seed ideas: 60 days (terminated users), 90 (end user), 180 (datacenter); at least 90 days of usage history for AI usage models. These are practice, not platform defaults. | `SAM_Reclamation_and_Usage.md` | `samp_sw_reclamation_rule` rows |
| HAM realism ideas: per-class `useful_life` (laptop 36-48, desktop 48-60, server and network 60-84 months; manifest sets 36 on all 22 models); PO linkage on assets (`po_number`, `vendor`, `order_date`, `delivery_date`; baseline has 0 `purchase_line` links); drive some disposals through `pending_disposal`, then `pending_certificate`, then `disposed`. | `manifests/hardware-asset-management.md` (open decisions), `HAM_RMA_and_Disposal.md` | design choice, not a platform fact |
| Extra stockroom type names (Regional Stockroom, IT Closet, Virtual). Only Warehouse and Central Warehouse exist. | `HAM_Stockroom_and_Transfer.md` | `alm_stockroom_type` rows |
| HAM Pro subscription unit ratios by category (Servers 1:1, End User Computing 4:1, Networking 5:1, Mobile 10:1, Monitors 15:1, Printers 10:1, Storage 3:1). Pricing likely stale. | note only | licensing docs |
| EAM Australia class list includes Payment Card and Multimedia; repo has no Payment Card table. | `EAM_Asset_Classes.md` | `sys_db_object` for `sn_ent_*` |
| Demo story seeds for a future SAM manifest: Windows Server 2022 per-core (500 licenses vs 485 installs), Adobe CC suite (250 named users), M365 E5 to E3 downgrade, SSO-discovered SaaS. | future `manifests/` SAM file | design choice |
| Samsung SDS Zero Touch Mobility is the mobile integration that would explain `enrollment_*`, `onboarding_status`, `imei` on `alm_hardware`. | `HAM_alm_hardware_Table_Reference.md` | field descriptions |

## Where JARVIS is wrong (do not copy)

Repo values are instance-verified; these JARVIS values would break a script.

- **Asset-to-CI link:** JARVIS uses `configuration_item`. Real fields are `alm_asset.ci` and `cmdb_ci.asset`; `configuration_item` exists only on `cmdb_rel_asset_ci`.
- **`install_status`:** JARVIS gives string values (`in_stock`, `in_use`) and scrambled integers. Real asset values are integers: 1 In use, 2 On order, 3 In maintenance, 6 In stock, 7 Retired, 8 Missing, 9 In transit, 10 Consumed, 11 Build. Real CI values include 6 In stock and 100 Absent. Hardware CIs also use `hardware_status` and `hardware_substatus`.
- **States:** `disposed` and `pre_allocated` are substates, not states. `end_of_life` is not a substatus.
- **HAM fields and tables:**
  - Retirement dates are `retirement_date` (scheduled) and `retired` (actual), not `retired_date`.
  - Assignment date is `assigned`.
  - Stock rules use `threshold`, `order_size`, `restocking_option`.
  - The stockroom-model table is `alm_m2m_stockroom_model`.
  - The attestation table is `sn_itam_common_asset_attestation`.
  - Transfer orders put model and quantity on `alm_transfer_order_line`.
- **CI creation:** a business rule creates a CI on every asset insert, not only at "Deployed".
- **SAM entitlements:** mandatory fields are `purchased_rights` and `product_type`, not `rights`, `license_type` or `cost` in cents.
- **SAM tables that do not exist** (from JARVIS): `samp_software_model`, `samp_publisher`, `samp_m_license_position`, `samp_license_allocation`, `sam_sw_reclaim_candidate`, `samp_sw_removal_candidate`, `cmdb_sam_sw_suite_mbr`. Real tables: `cmdb_software_product_model`, `samp_sw_publisher`, `samp_license_metric_result`, `alm_entitlement`, `samp_sw_reclamation_candidate`.
- **EAM tables:** `eam_work_order`, `eam_maintenance_plan` and `cmdb_hardware` are not in the repo's table docs; EAM uses `sn_eam_*`, `sn_ent_*`, `wm_order`.
- **Properties and APIs:** treat every `glide.asset.*`, `glide.ham.*`, `sam.*`, `sampro.*`, `eam.*` property and every `sn_sam.*` script API in JARVIS as invented until read from `sys_properties` or a script include.
- **Plugin IDs:** JARVIS uses `com.snc.ham.pro`, `com.snc.samp.*`. Verified scopes are `sn_hamp`, `sn_itam_common`, `sn_samp`, `sn_itam_samp`, `sn_sam_saas`, `sn_eam`, `sn_ent`.

## Not worth bringing in

Marketing and pricing, rollout and training advice, UI click-paths, ROI figures, generic compliance taxonomy, JARVIS `GlideRecord` samples (they use non-existent fields) and MCP tool-call patterns (these would bypass the `scripts/`-only write rule).
