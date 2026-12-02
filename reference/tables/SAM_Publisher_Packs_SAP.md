# SAM publisher pack for SAP: tables, license types, feeds, optimization

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.sn_samp_sap Active (scope sn_samp_sap 1.0.0), sn_itam_samp 4.1.7 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Read-only on the target instance plus the public Australia docs. Overview: `SAM_Publisher_Packs_Overview.md`. `UNVERIFIED` = not read or not run.

## 1. What the pack adds

Supports NetWeaver 7.4 / SAP_BASIS 740 and later (ECC and S/4HANA). Metric group SAP, metrics (rlwap4): **Named User**, **Engine Measurement**, **Digital Access**, **Full Usage Equivalent** (FUE; picking it forces license type Subscription). Entitlement extras for engines: `rights_per_license_pack`, `number_of_packs`. Software model field `sap_license_metric` (cmdb_software_product_model) names the engine's measure (Employees, contracts, ...); publisher must be set to SAP on the model form.

| License type | How usage is obtained | Computation |
|---|---|---|
| Named users | Users pulled from SAP (`samp_sap_system_user`), each with a named user type (`samp_named_user_type`, 185 content rows; price lists `samp_price_list` 8 content rows; custom types/price lists user-importable) | Reconciliation of users against Named User entitlements per type, rank-ordered; unlicensed, inactive (>90 days), locked, non-dialog users |
| Engines | Automated measurement from SAP (`samp_sap_license_metric_measurement` monthly; `samp_sap_sw_client_access` = "SAP Engine Usage", latest value per client/engine; metrics catalog `samp_sap_license_metric` 1,423 rows from Content Service); calculated engines need an indicator metric; unsupported engines are **self-declared** | Usage vs `rights_per_license_pack x number_of_packs` |
| Digital Access (indirect use) | Documents created per user/client by third-party apps (`samp_sap_digital_access`: client, user name, document type, count, measured by; document multipliers in `samp_sap_document_type`, 9 rows: Material and Financial 0.2, the rest 1) via SAP Passport/Estimation tool | sum(count x multiplier); in workspace "SAP Digital Access Data" |
| Full Usage Equivalent (S/4HANA Cloud) | users by cloud use type (`samp_sap_cloud_use_type`, 4 rows) | Weighting 1 FUE = 0.5 Developer, 1 Advanced, 5 Core, 30 Self-service (doc example: 40 advanced + 75 core + 270 self-service = 40 + 15 + 9 = 64 FUE) |

Optimization (all on demand, jobs active): role-based (map roles to a named user type; `samp_named_user_type_has_role`, `samp_sap_role`), transaction-based (reclamation rules on t-codes; `samp_named_user_type_has_transactions` "SAP User Active Transactions", `samp_sap_transactions`), USMM-based (`samp_sap_usmm_rule`). Publisher optimizations page (`pub-opt-sap`): Inactive users, users without named user assignment, locked licensed users, licensed non-dialog users, unused engines (source `samp_license_metric_result`), users for role-based optimization.

## 2. Tables (all in scope `sn_samp_sap` unless noted; counts on the target instance)

| Table | Label | Rows | Notes |
|---|---|---|---|
| `samp_sap_connection` | SAP Connection | 0 | Connection profile (basic auth or OAuth 2.0); configuration section can enable the activity transform maps (off by default: volume) |
| `samp_sap_client` | SAP Client | 0 | RFC destination/client list (`/NOW/SAMP_RFC`) |
| `samp_sap_system_user` | SAP System User | 0 | Discovered users (`/NOW/M_USER_DATA`); mapped to `sys_user` by `samp_discovered_user` |
| `samp_sap_role` / `samp_sap_user_has_role` | SAP Roles / User Roles | 0 / 0 | `/NOW/M_SAP_ROLES`, `/NOW/M_USER_ROLE` |
| `samp_sap_transactions` / `samp_sap_user_active_transactions` | SAP Transactions / SAP User Active Transactions | 0 / 0 | `/NOW/SAP_TCODES`, `/NOW/M_USR_TCODE` |
| `samp_sap_user_activity` / `samp_sap_web_activity` | activity | 0 / 0 | Monthly, deleted after 90 days; transform maps disabled by default |
| `samp_sap_license_metric_measurement` | SAP License Metric Measurement | 0 | `/NOW/M_ENGINES`; deleted after 1 year |
| `samp_sap_license_metric` | SAP License Metric | 1,423 | Content (job "Download Software Content: SAP License Metrics") |
| `samp_sap_sw_client_access` | SAP Engine Usage | 0 | Child of `samp_sw_client_access` |
| `samp_sap_digital_access`, `samp_sap_digital_access_usage` | Digital Access / Usage (child of client access) | 0 / 0 | `/NOW/DIGITAL_ACC` |
| `samp_sap_usmm_rule` | SAP USMM Rules | 0 | `/NOW/USMM_DATA` |
| `samp_sap_document_type`, `samp_sap_cloud_use_type` | content | 9, 4 | |
| `samp_named_user_type`, `samp_price_list`, `samp_custom_named_user_type`, `samp_custom_price_list`, `imp_samp_sap_custom_nut` | named user types and price lists | 185 / 8 / ? | Custom types: form or spreadsheet import (the import-set table needs scope Software Asset Management Professional for SAP) |

Weekly pull (`/NOW/SAMP_ENGINES_PROG` scheduled in the SAP central system every Thursday; ServiceNow jobs "SAM - Request SAP Data" and "SAM - Import SAP Data"), data lands in staging tables then final tables through transform maps. Needs SAP-side ABAP transports, WSDL service, users/roles/authorizations, OData services, an OAuth system user: **external**, do not run the jobs. Docs say "Demo data is available for the SAP publisher pack"; no SAP data rows exist on the target instance and how that demo data is loaded is `UNVERIFIED`. 46 SAP sample software models exist (base data), no SAP entitlement.

## 3. The user-input path that needs no SAP system (documented self-declaration)

1. Software model for the engine (publisher SAP, product = engine, `sap_license_metric` chosen from `samp_sap_license_metric`).
2. Entitlement on that model: metric group SAP, metric Engine Measurement, rights per pack x packs, Publish.
3. Client access record (`samp_sw_client_access`, `software_model`, `usage` = measured amount, e.g. 200 employees).
4. Next reconciliation (weekly/on-demand) includes it.
This is the only SAP result that does not need the connection. The SAP publisher card and optimization lists stay empty without `samp_sap_system_user`.

## 4. Demo-data levers

| Builder creates | Platform produces |
|---|---|
| Engine software models, entitlements, self-declared client access rows (user-entered) | Engine compliance, true-up cost, "unused engines" |
| (Feed stand-in, `UNVERIFIED` and not done) `samp_sap_system_user`, roles, activity, measurement rows from system context | Named user compliance, optimization lists, FUE and digital-access results |
| Custom named user types / price lists via form or import | Optimization targets |

Usage criteria (docs): SAP pack counts as in use when `samp_sap_system_user` and `samp_sap_sw_client_access` have rows. Whether the pack tables accept system-context writes (they belong to scope `sn_samp_sap`, no explicit create ACL was listed) needs a probe record: listed, not done.
