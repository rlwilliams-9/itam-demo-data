Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_sam_saas_int 17.6.0, sn_sam_saas 12.0.12, sn_samp_adobe 1.0.0, com.snc.samp.microsoft active, sn_now_assist_sam 10.4.0 | Verified: 2026-10-28 (rlwap4 read-only; public Australia docs)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM: Microsoft 365, Adobe, CrowdStrike, SSO, licensing subscription and other SaaS pieces

Companion to `SAM_SaaS_Data_Model.md` (tables and fields). This file is the per-vendor behaviour and the state found on rlwap4.

> **Where Microsoft 365 is covered.** Microsoft's licensing model (Copilot, E7, Agent 365, SA): `SAM_Microsoft_Copilot_E7_Licensing.md`. How the M365 feed fills the tables and makes recommendations: `SAM_M365_Feed_and_Recommendations.md`. Profile, Graph permissions, job order and license types: `SAM_SaaS_Microsoft365_Adobe_and_Integrations.md`. Table fields: `SAM_SaaS_Data_Model.md`. The demo story and its build: `../use-cases/SAM_microsoft_copilot_e7.md`.

## State on the target instance (read 2026-10-28)

> **Changed since this read** (from `../../manifests/software-asset-management.md` and `SAM_SaaS_Data_Model.md`): two integration profiles now exist, the Okta SSO profile "Okta - ITAM Demo" (2026-10-29) and the Microsoft 365 profile "ITAM Demo - Microsoft 365 (mock feed)" (2026-11-30, placeholder connection, fed by a stand-in for Microsoft Graph, script 134). The Okta Spoke is installed (4.8.3, read 2026-11-05). Subscription, discovered-user and SSO rows now exist from those builds. The table below is the state before them.

| Item | Found |
|---|---|
| `samp_sw_subscription_profile` (integration profiles) | **0**. No M365, Adobe, CrowdStrike, SSO or any other profile exists, so no connection is configured and nothing is credential-bound to fail. |
| `samp_sw_subscription`, `samp_discovered_user`, `samp_m365_apps_usage_report`, `samp_subscription_usage_summary`, `samp_sso_*`, `samp_user_resolution_rule` | all 0 |
| `sys_alias` (connection and credential aliases) | 103, of which SaaS-related: `Adobe OAuth` (scope sn_sam_saas_int, template alias only). No Microsoft 365 or Okta alias for SAM. |
| Store apps present | `sn_sam_saas_int` 17.6.0, `sn_sam_saas` 12.0.12, `sn_samp_adobe`, `sn_now_assist_sam` 10.4.0, `sn_ai_sam_advanced`, `sn_ai_sam_prime`, `sn_sam_workday`, `sn_sam_sf_crm_intg`, `sn_ai_msft_integ`, `sn_ex_online_spke`, `sn_msteams_ahv2`, `sn_azure_openai`. Plugins `com.sn_samp_adobe`, `com.snc.samp.microsoft` active. |
| Store apps absent | Microsoft Entra ID Spoke, Okta Spoke (needed for SSO tiles and for M365 license auto-removal), any Anglepoint app, Cloud Cost Management (`sn_clin_billing` not checked). |
| Role `sam_integrator` | no user holds it directly (needed for AI user resolution and troubleshooting skills; `sam_admin` contains it per `rlwap4_sam_baseline.md`). |
| SaaS scheduled jobs | `SAM - Import M365 User Subscriptions` (weekly), `SAM - Collect Microsoft 365 Usage` (daily), `SAM - Create New Reclamation Candidates for Office 365 Integration` (weekly), `SAM - Microsoft 365 Daily Job` (daily, `sysauto_pa`), `SAM - Import Adobe User Subscriptions` (weekly), `SAM - Optimize Adobe Subscriptions` (monthly), `SAM - Collect Microsoft Purchased Subscription Details` (on demand), `SAM - SSO User Resolution` (weekly), `SAM - Subscription Maintenance` (daily, Global; creates the replacement entitlement when a reserve entitlement passes its end date), `SAM Saas Integration Data Collection` (PA, monthly), content downloads (Subscription Integrations, Subscription Product Definition, SaaS Event Mapping). All active. Import and usage jobs log `completed` in `samp_job_log` while doing nothing because no profile exists. The "failing" status noted in the 2026-10-27 baseline refers to jobs with credentials; on the target instance they are harmless no-ops (not executed by this pass). |

## Microsoft 365

- **Integration profile**: `profile_type` `microsoft_office_365`. Created in the workspace; BRs build an OAuth app and REST message. Required Microsoft permissions: download subscriptions `User.Read.All`, `LicenseAssignment.Read.All` (role Application developer); usage `Reports.Read.All` (adds Power BI activity via a service principal, see `enable-service-principal-authentication-microsoft`); reclaim `User.Read.All`, `GroupMember.ReadWrite.All`, `LicenseAssignment.ReadWrite.All`. Government plans: change REST endpoints from `.com` to `.us`.
- **Job order** (docs `m365-scheduled-jobs`): 1 Import M365 User Subscriptions -> `samp_sw_subscription` (also runs `SampSubscriptionUtil.countAllSubscriptionsInstalls`); 2 Collect Microsoft 365 Usage -> `samp_sw_usage` and `samp_m365_apps_usage_report` (Exchange, Teams, SharePoint, OneDrive, Power BI, Office apps via Graph; SCCM/ACC-V/Jamf supply desktop Office usage; Copilot, Visio Online, Planner, Project come only from a manually uploaded admin-centre report, role `sam_admin`); 3 Create New Reclamation Candidates; 4 Microsoft 365 Daily Job (PA charts).
- **What a Microsoft subscription row is**: one row per user per license SKU (`subscription_identifier` = Microsoft SKU part number such as `SPE_E3`, `ENTERPRISEPACK`, `VISIOCLIENT`). `software_model` comes from `samp_sw_subscription_product_definition.external_id` (732 Microsoft 365 definitions). `inferred_suite*` is set only by the Microsoft integration. `last_activity` for Microsoft 365 products comes from `samp_sw_usage` plus `samp_m365_apps_usage_report`.
- **Entitlements**: entitlement import template with metric group `Microsoft` and metric `User Subscription` (doc `imp-m365-ent`). License types (doc): Full USL, From SA USL, Add-on USL, Step-up, Reserve. Reserve entitlement (`alm_license.reserve_entitlement` true, `source_entitlement`, `monthly unit cost`) is created from a source entitlement's related link "Create Reserve Entitlement" (`create-o365-reserve`); the monthly unit cost drives true-up and savings; reconciliation must be re-run.
- **Downgrade**: `saas_downgrade_configuration` (16) and conditions (18) drive Downgrade candidates (see data model). Preferred-licensing clusters and cost-based licensing are separate Microsoft features (not part of this cluster).
- **Auto-removal**: eligible candidates (low usage of single services, suites with SAM Manager approval, overlapping) trigger license removal in the Microsoft admin centre through the Entra ID Spoke; the Reclamation flow closes automatically on success. Spoke absent on rlwap4.
- **Related reports**: Office 365 and Adobe Cloud dashboard (classic only, hidden when the workspace plugin is activated after upgrade to Australia), SaaS overview dashboard (workspace), `samp_m365_apps_usage_report`.

## Adobe

- **Profile**: `profile_type` `adobe_subscription`; Adobe Creative Cloud for Enterprise only (Teams, Education, Individual plans cannot integrate). OAuth Server-to-Server credential; connection alias `Adobe OAuth` exists. Requires `com.sn_samp_adobe` (active).
- **Jobs**: Import Adobe User Subscriptions (weekly; writes `samp_sw_subscription`), Optimize Adobe Subscriptions (monthly; `SamOptimizeAdobeUserSubscriptions`, requires both `sn_sam_saas_int` and `com.sn_samp_adobe`). Adobe has 124 product definitions; single-app SKUs carry `ADOBESINGLEAPP_` and use `assigned_software` / `assigned_software_identifier` instead of `software_model`.
- **Reclamation**: base rules created with the profile; thresholds 15/30/90/180 days; default of 3 single apps for the All Apps consolidation (candidate justification `consolidate_subscription`, or `dual_license`). BR "Email to reclaim adobe subscription" fires at state 14 for those two justifications. Adobe dashboards (classic): active subscriptions with no active installs; Adobe install optimization using SCCM metering. Suite inference rules follow the property "Use component licenses to optimize compliance when suite licenses run out".

## CrowdStrike

Consumption integration, not per user. `crowdstrike_subscription` (1 product definition, `download_consumption`). The `CrowdStrike product workload mapping` form (license metric `Reserved Hourly Average Sensor` or `Sensor Subscription`, both present on the target instance, metric group CrowdStrike) maps a workload type (`containers`, `servers_without_containers`, `chrome_os`, ...) to a software model; the usage breakdown shows on License usage > Publishers > CrowdStrike. Output goes to `sam_saas_consumption_summary`. The workload-mapping table name was not located (UNVERIFIED); no profile exists.

## SSO (Entra ID, Okta)

See section 7 of `SAM_SaaS_Data_Model.md`. Console route: Configuration Console > Software integrations > SSO (roles `sam_admin` and `sn_ia_config.ia_user`); tile actions Get started / Resume / Review. Workspace views: SSO apps, groups, users, and "Create client access" for an application. Spokes required and absent here.

## Other items in the brief

| Item | Finding |
|---|---|
| Overlapping usage (`app-ration`) | Needs SaaS Integrations store app; reads `samp_aggregated_saas_spend` and `samp_saas_event_mapping`; demand creation needs `it_demand_user`. 0 rows today. |
| SaaS detection (`shadow-saas-analytics`) | Needs SaaS app 17.4+ and Agent Client Collector Visibility Content 1.9+; lists products with managed/unmanaged status (software model exists or not). Not checked on rlwap4. |
| Downgrade and storage usage | Section 2 of data model; `software-storage-usage` fields (`saas_sw_storage_usage`). |
| Managed IT resource types | Subscription unit ratio: Server 1:1, End-user device 1:4, SaaS subscription user 1:15, plus PaaS and IaaS storage (ratios beyond these not read). This is the SAM Enterprise **licensing** of the product, not customer data. `sam-subscription` explains the same. |
| Cloud cost simulator, Azure BYOL realized savings | Need Cloud Insights (`sn_clin_billing`), HAM, Cloud Migration Assessment, Cloud Cost Management store apps; role `sam_manager` for the simulator. Not installed or not verified on rlwap4; out of scope for SaaS data. |
| Contract Management Pro integration | Needs `sn_cm_obligation` and `sn_cm_gen_ai`; the target instance has contract-management tables in other agents' clusters (`sn_cm_obligation_*` tables were reported invalid in a count on 2026-10-28, so the plugin is probably absent; UNVERIFIED). |
| Anglepoint docs | They describe the IBM Authorized SAM Provider integration (IBM License Compliance app plus Anglepoint IBM Licensing app), not SaaS. Belongs to the IBM cluster. |
| Visual Studio licences, product install condition | On-prem Microsoft licensing; not SaaS. `create-product-install-condition` applies at product level during reconciliation. |

## Demo-data levers (summary)

1. SaaS content (51 integrations, 6,083 definitions, 535 events, downgrade ladders) is already on the instance; build none of it.
2. The only user-created SaaS inputs are: entitlements with `User Subscription` metric, subscription rows (an integration profile plus feed; with no Microsoft tenant, the mocked feed of script 134), users, usage (`samp_sw_usage`, `samp_m365_apps_usage_report` by UPN), and a subscription reclamation rule.
3. Everything on the dashboards after that is platform output: discovered users, usage summary, reconciliation results, candidates, savings.
4. SSO, CrowdStrike, Entra auto-removal and AI user resolution each need an app, role or credential not present; document rather than demo, or confirm the user wants those installed.
