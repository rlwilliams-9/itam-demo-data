# rlwap4 Plugin and Release Inventory

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: see table below | Verified: 2026-10-22 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Target instance for the clean build. MCP instance name `zboot`, URL `https://rlwap4.service-now.com`, OAuth client credentials (credentials are in the MCP configuration, not recorded here).

Read from `sys_store_app` (active, scope prefixes `sn_hamp`, `sn_itam`, `sn_eam`, `sn_ent`, `sn_samp`, `sn_sam`, `sn_asset`, `sn_hwnorm`) and `glide.buildname` / `glide.war`. The `sys_plugins` table was not read; legacy `com.snc.*` plugins are UNVERIFIED.

## SAM edition and related properties (verified 2026-10-26)

Read from `sys_scope` and `sys_properties` on rlwap4 (`sys_store_app` returned 403 this time, so versions came from `sys_scope`; they match the table below).

- SAM Pro is installed: `sn_samp` 1.0.0 (Software Asset Management Professional) and `sn_itam_samp` 4.1.7 (Software Asset Management). Demo data that uses `samp_*` tables is supported here.
- Not installed: any `sn_cm*` contract scope other than the CMDB scopes, and no `sn_cm_gen_ai` roles. The SAM contract repository workflow is not available on rlwap4.
- `glide.asset.procurement.sourcing.local_stock_transfer` = `false`. It exists in the `glide.asset.*` family and is likely tied to the order of local stock, transfer and purchase sourcing in procurement flows; its effect is `UNVERIFIED`.
- Role names: `rlwap4_roles.md`. IRE and asset-CI properties: `reference/tables/CMDB_cmdb_ci_and_Classes.md`.

## Difference from rlwap2

rlwap2 is `patch5w42-10-09-2026`; rlwap4 is `patch5aw42-10-08-2026`. Docs stamped for rlwap2 may be stale here.

| App | rlwap4 | rlwap2 (see `rlwap2_plugin_inventory.md`) |
|---|---|---|
| `sn_hamp` | 15.2.0 | 15.0.0 |
| `sn_itam_common` | 15.1.4 | 15.0.0 |
| `sn_itam_aia` | 4.7.0 | 4.1.0 |
| `sn_itam_samp` | 4.1.7 | 4.1.5 |
| `sn_eam_now_assist` | 1.1.2 | 1.0.1 |
| `sn_eam` | 10.0.0 | 10.0.0 |
| `sn_sam_playbook` | 7.0.1 | 7.0.1 |
| `sn_samp` | 1.0.0 | 1.0.0 |

## All matching apps on rlwap4

| Product | Apps |
|---|---|
| HAM | `sn_hamp` 15.2.0, `sn_hamp_admin_exp` 1.0.0, `sn_hwnorm` 1.0.0 |
| SAM | `sn_samp` 1.0.0, `sn_samp_master` 1.0.0, `sn_samp_master_ws` 1.0.0, `sn_samp_workbench` 1.0.0, `sn_itam_samp` 4.1.7, `sn_sam_playbook` 7.0.1, `sn_sam_workspace` 11.0.18, `sn_sam_saas` 12.0.12, `sn_sam_saas_int` 17.6.0, `sn_sam_sf_crm_intg` 2.0.6, `sn_sam_workday` 1.0.14, `sn_samp_adobe` 1.0.0, `sn_samp_citrix` 1.0.0, `sn_samp_ibm` 1.0.0, `sn_samp_ibm_lic` 6.0.7, `sn_samp_sap` 1.0.0, `sn_samp_vmware` 1.0.0 |
| EAM | `sn_eam` 10.0.0, `sn_eam_now_assist` 1.1.2, `sn_eamhc` 1.1.2, `sn_ent` 2.16.1 |
| ITAM Common | `sn_itam_common` 15.1.4, `sn_itam_aia` 4.7.0, `sn_itam_workspace` 8.0.2, `sn_itam_mobile` 11.0.0, `sn_itam_card` 2.2.6, `sn_itam_comm_hub` 1.1.0, `sn_itam_contlookup` 4.1.1, `sn_itam_health_chk` 3.0.5, `sn_itam_recomm` 1.0.0, `sn_entitlement` 6.4.3, `sn_asset_audits` 1.0.0, `sn_asset_ship` 1.0.0 |

## Release check 2026-11-16 (read-only)

- Release: `sys_properties` `glide.buildtag.last` = `glide-australia-02-11-2026__patch5bw46-11-07-2026`, `glide.war` = `glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042.zip`. The instance is on **Australia patch 5b**. Earlier stamps in this repo say patch 5a, so docs stamped patch 5a are flagged as possibly stale.
- Plugin versions could not be re-read with the admin OAuth user. `sys_plugins` returns HTTP 403, `sys_store_app` returns HTTP 403, and `sys_app` and `v_plugin` return no rows for the plugin scopes. The versions in this file are from patch 5a (2026-10-22) and are not confirmed for patch 5b.
- To re-read plugin versions, a user with read access to `sys_plugins` is needed. The role that grants it is `UNVERIFIED`.
