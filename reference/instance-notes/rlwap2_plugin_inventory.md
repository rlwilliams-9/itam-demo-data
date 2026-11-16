# rlwap2 ITAM Plugin and App Inventory

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: as listed | Verified: 2026-10-21

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Instance: `rlwap2.service-now.com` (Australia Patch 2 DemoHub). Source: `sys_scope` and `v_plugin`.

## Hardware (HAM)

| Scope | Name | Version |
|---|---|---|
| sn_hamp | Hardware Asset Management | 15.0.0 |
| sn_hwnorm | Hardware Model Normalization | 1.0.0 |

## Shared ITAM

| Scope | Name | Version |
|---|---|---|
| sn_itam_common | Asset Management Common | 15.0.0 |
| sn_itam_workspace | Asset Management Workspace | 8.0.2 |
| sn_itam_recomm | Asset Management Workspace - Recommendations | 1.0.0 |
| sn_itam_contlookup | Content library portal | 4.1.1 |
| sn_itam_comm_hub | ITAM common hub | 1.1.0 |
| sn_itam_health_chk | ITAM Health Check application | 3.0.5 |
| sn_itam_aia | AI Agents for ITAM | 4.1.0 |
| sn_itam_card | sn-itam-card | 2.2.6 |
| sn_itam_mobile | IT Asset Management Mobile | 11.0.0 |

## Software (SAM)

| Scope | Name | Version |
|---|---|---|
| sn_itam_samp | Software Asset Management | 4.1.5 |
| sn_samp | Software Asset Management Professional | 1.0.0 |
| sn_sam_workspace | Software Asset Workspace | 11.0.15 |
| sn_sam_playbook | SAM Guided Experiences | 7.0.1 |
| sn_sam_spend | SAM - Spend Detection | 1.0.0 |
| sn_sam_ml_norm | SAM - Machine Learning Normalization | 1.0.0 |
| sn_samp_change | Change Management - License Change Projections | 1.0.0 |
| sn_samp_workbench | SAM UI Components | 1.0.0 |
| sn_samp_adobe / citrix / ibm / sap / vmware | Publisher packs | 1.0.0 |
| sn_samp_ibm_lic | IBM License Compliance for SAM | 6.0.7 |
| sn_samp_eng_app | SAM Pro for Engineering Applications | 1.0.3 |
| sn_samp_master, sn_samp_master_ws | Activate-all SAM Pro plugin bundles | 1.0.0 |
| sn_sam_saas | SaaS License Management Foundation | 12.0.11 |
| sn_sam_saas_int | SaaS License Management | 17.0.4 |

## Enterprise Asset Management (EAM)

Verified 2026-10-22 from `sys_scope` (read-only).

| Scope | Name | Version |
|---|---|---|
| sn_eam | ServiceNow Enterprise Asset Management | 10.0.0 |
| sn_eamfam | Enterprise Asset Management for Facilities | 1.0.0 |
| sn_eamhc | Enterprise Asset Management for Healthcare | 1.1.1 |
| sn_ai_eam_adv | Enterprise Asset Management Advanced | 1.0.0 |
| sn_eam_now_assist | ServiceNow Otto for Enterprise Asset Management | 1.0.1 |

Table docs for these are planned in `reference/tables/README.md`.

## Platform plugins (`v_plugin`)

Asset Management (`com.snc.asset_management`), My Assets, Fixed Asset, CMDB (`com.snc.cmdb`) plus CSDM, Enterprise Edition, Data Manager, Service Modeling, Application Service, PA Premium for SAM (`com.snc.pa.premium.sam`), Microsoft SCCM Spoke for IntegrationHub.

## Cloud

- Only `sn_cmp` (Cloud Provisioning and Governance, 1.0.0) and `sn_cmp_terraform` (1.9.1) are present. **No `sn_ccm` scope was found; Cloud Cost Management is not confirmed on this instance.**

## Access notes

- `sys_store_app` returns 403 for the API user; use `sys_scope` and `v_plugin` instead.
- `sys_app` returned no rows for these scopes.
