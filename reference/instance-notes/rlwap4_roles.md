# rlwap4 ITAM Roles

Instance release: Australia patch 5a (per `rlwap4_plugin_inventory.md`; release string not re-read on 2026-10-26) | Plugin versions: see `rlwap4_plugin_inventory.md` | Verified: 2026-10-26 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Source: `sys_user_role` on rlwap4 (read-only, via MCP instance `zboot`), filtered by name for `sn_hamp`, `sn_itam`, `sam`, `aia`, `asset`, `inventory`, `cmdb_admin`, `sn_cm_gen_ai`, `sn_eam`, `sn_ent`. 55 rows matched. Only role names and owning scope were read. What each role is allowed to do (ACLs, role containment) is `UNVERIFIED`.

## Global roles

| Role | Product |
|---|---|
| `asset` | ITAM (shared base role) |
| `inventory_admin`, `inventory_user` | HAM inventory |
| `sam`, `sam_admin`, `sam_user`, `sam_integrator`, `sam_developer` | SAM |

## Scoped roles

| Scope | Roles |
|---|---|
| `sn_hamp` | `sn_hamp.ham_user`, `sn_hamp.ham_system_admin`, `sn_hamp.ham_asn_admin` |
| `sn_itam_common` | `sn_itam_common.asset_exec`, `asset_integration_admin`, `asset_audit_admin`, `asset_audit_user`, `personal_stockroom_audit_admin`, `personal_stockroom_audit_user` |
| `sn_eam` | `sn_eam.enterprise_admin`, `enterprise_asset_manager`, `enterprise_asset_editor`, `enterprise_asset_creator`, `enterprise_asset_technician`, `enterprise_mobile_user`, `asset_manager`, `asset_technician` |
| `sn_eamhc` | `sn_eamhc.medical_asset_manager`, `medical_asset_technician` |
| `sn_itam_aia` | `sn_itam_aia.asset_aia_admin` |
| `sn_itam_recomm` | `sn_itam_recomm.asset_recommendation_admin`, `recommendations_read` |
| `sn_aia` | `sn_aia.admin`, `viewer`, `integration`, `worker_manager`, `feature_config_editor` |
| `sn_ent` | `classification_manager`, `classification_reader`, plus many `*_model_viewer` roles (insurance, loan, deposit, card, investment, line of credit) |
| `sn_samp_ibm_lic` | `sn_samp_ibm_lic.sam_ibm_data_integrator` |
| `sn_sam_saas_int` | `sn_sam_saas_int.playbook_task_admin` |

## Checked and not present

These role names appear in JARVIS material (see `jarvis_mastery_gaps.md`) or were looked for and do not exist on rlwap4: `asset_admin`, `sam_manager`, `software_asset_user`, `cmdb_admin`, `sn.aia_admin`, `sn_hamp.hardware_asset_manager`, `sn_hamp.asset_request_user`, any `sn_cm_gen_ai.*`, and the JARVIS HAM role names `asset_manager`, `stockroom_manager`, `ham_admin`.

## UNVERIFIED

- Which role gates activation of the EAM agentic workflows (candidates: `sn_aia.admin`, `sn_itam_aia.asset_aia_admin`).
- Roles the HAM agents check in code (read 2026-10-27, see `../flows/HAM_AI_agents.md`): `inventory_user` (repair router, HAM asset) or `sn_eam.asset_technician` (EAM asset), `procurement_user` (sourcing plan tools), `now_assist_panel_user` (the panel). Beth Anglin holds `inventory_user`, `procurement_user`, `now_assist_panel_user` and `asset`; the `admin` user holds none of the HAM roles.
- Role containment (which roles include `asset`, `sam_user`) and ACLs per role.
- Roles for the other ITAM scopes not filtered here (`sn_sam_*`, `sn_asset_*`).
