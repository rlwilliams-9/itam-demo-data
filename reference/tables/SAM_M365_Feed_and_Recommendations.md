# SAM Microsoft 365: usage feed, charts and optimization recommendations

Instance release: Australia patch 5a | Plugin versions: sn_sam_saas_int (version UNVERIFIED), sn_samp 1.0.0 | Verified: 2026-11-03 (rlwap4, read-only REST of tables, jobs and script includes). Analysis only, no data built.

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Source of everything below: script include `sn_sam_saas_int.SampO365Admin` (about 105 KB) and the jobs that call it. No Microsoft tenant is connected to the target instance, so every M365 table is empty.


> **Where Microsoft 365 is covered.** Microsoft's licensing model (Copilot, E7, Agent 365, SA): `SAM_Microsoft_Copilot_E7_Licensing.md`. How the M365 feed fills the tables and makes recommendations: `SAM_M365_Feed_and_Recommendations.md`. Profile, Graph permissions, job order and license types: `SAM_SaaS_Microsoft365_Adobe_and_Integrations.md`. Table fields: `SAM_SaaS_Data_Model.md`. The demo story and its build: `../use-cases/SAM_microsoft_copilot_e7.md`.
## 1. Where the data comes from

```mermaid
flowchart TD
  P[Integration profile<br/>samp_sw_subscription_profile<br/>profile_type microsoft_office_365<br/>custom_properties validate_connection success] --> J1
  J1[Job: SAM - Import M365 User Subscriptions<br/>weekly] --> S[samp_sw_subscription<br/>one row per user + SKU]
  P --> J2[Job: SAM - Collect Microsoft 365 Usage<br/>daily; needs download_activity = 1]
  J2 --> U1[samp_sw_usage<br/>per user + product last_used_time]
  J2 --> U2[samp_m365_apps_usage_report<br/>per user, Yes/No per app and platform]
  J2 --> U3[saas_sw_storage_usage<br/>OneDrive, mailbox]
  J2 --> LA[samp_sw_subscription.last_activity]
  P --> J3[Job: SAM - Collect Microsoft Purchased Subscription Details<br/>on demand] --> PS[samp_purchased_subscription_details<br/>purchased vs assigned rights per SKU]
  S --> J4[Job: SAM - Create New Reclamation Candidates for Office 365 Integration<br/>weekly] --> RC[samp_sw_reclamation_candidate<br/>low_usage / downgrade / dual_license / consolidate_subscription]
  LA --> J4
  U2 --> J4
```

Both the collect job and the candidate job run once per profile returned by `getUsageProfileGr()` / `getProfileGr()`: `profile_type = microsoft_office_365` and `custom_properties` containing `"validate_connection":"success"` (the collect job also needs `download_activity = 1`). All the hard-coded constants (product sys_ids, justification values) are in the script's header; the useful ones are below.

| Job | sys_id (sysauto_script) | Schedule | Active |
|---|---|---|---|
| SAM - Import M365 User Subscriptions | `b2081222eb203110a50ea51ef1522820` | weekly | yes |
| SAM - Collect Microsoft 365 Usage | `3e081222eb203110a50ea51ef152281f` | daily | yes |
| SAM - Collect Microsoft Purchased Subscription Details | `7e081222eb203110a50ea51ef1522820` | on demand | yes |
| SAM - Create New Reclamation Candidates for Office 365 Integration | `72081222eb203110a50ea51ef152281f` | weekly | yes |

All four log to `samp_job_log` and fail with a log line if `sn_sam_saas_int` is inactive.

## 2. How each table is filled (from the script)

| Table | Written by | Key fields | Target-instance rows |
|---|---|---|---|
| `samp_sw_subscription` | `createSubscriptionRecord` (Graph users + licenses) | `subscription_profile`, `external_user_id`, `subscription_identifier` (SKU part number such as `SPE_E3`), `user_principal_name`, `subscription_integration` (Microsoft 365 = `a23dcd4071621010fa9bbbb665f49f2d`), `software_model` / `licensable_software_model`, `external_created`, `last_activity`, `custom_properties.skuId` | 0 for M365 |
| `samp_sw_usage` | `upsertUsage(upn, publisher, product, lastUsedTime, usageType)`; primary key = MD5 of `upn@product`; publisher Microsoft `28dcccc20b3022002d6c650d37673ab2`; `reclamation_type` = `last_used_date`; `usage_type` desktop / web / mobile / cumulative | see `SAM_Reclamation_and_Usage.md` |
| `samp_m365_apps_usage_report` | `createAppUsageRecords` from the "Microsoft 365 apps user detail" CSV; the table is wiped each run | `user_principal_name`, `report_refresh_date`, `last_activation_date`, `last_activity_date`, `report_period`, plus one boolean per app and platform (columns named such as `outlook_windows`, `word_mac`; the writer takes every boolean column of the table whose CSV value is Yes or No) | 0 |
| `saas_sw_storage_usage` | `createStorageUsageRecords` | `user_principal_name`, `storage_used`, `storage_allocated`, `is_deleted`, `subscription_profile`, `product` (OneDrive `4d209c060b3022002d6c650d37673aea`, Exchange `fd22b218dbf58300fa001aac0b961994`) | not read |
| `samp_purchased_subscription_details` | `collectPurchasedSubsDetails` | per SKU: purchased rights, assigned rights, profile | 0 |
| `samp_sw_o365_usage_report`, `samp_sw_o365_profile` | not referenced by the current script; the profile used is `samp_sw_subscription_profile` | | 0 (profile table also 0) |

Per-user last activity from the Active User Detail report feeds six products through `createUsageRecords`: OneDrive, Exchange, SharePoint, Skype for Business, Yammer, Teams (`*_last_activity_date` columns). Platform columns `windows`, `mac`, `ios`, `android`, `windows_10_mobile` from the activations CSV are written onto `samp_sw_subscription`.

### Manual CSV upload path (no tenant needed)

`captureManualReportUsageActivity` reads CSV **attachments on the subscription profile record** and maps them to a product by file name. Supported products: Visio Online (`251109cadb09c300b30d79fdae9619f7`), Project Online (`746045cadb09c300b30d79fdae96192d`), Microsoft 365 Copilot (`01431cdec3c03150cf91a8777a0131c4`). Each row needs `user_principal_name` (containing `@`) and `last_activity_date`; the file name carries a sync date (sample in the script: `ProjectActivityUserDetail6_15_20249_26_51 AM.csv`). The recommendations for these three products only run when the profile's `<Type>SyncDate` custom property is within 7 days. This is the one documented route that works without a live Graph connection. UNVERIFIED: how the file name is parsed (not read), and that the UI offers this on a profile form.

## 3. Optimization recommendations (samp_sw_reclamation_candidate)

Justification values: `low_usage`, `downgrade`, `dual_license` (the Overlapping type), `consolidate_subscription`. Created by `generateReclamationCandidatesO365` → `optimizeO365Subscriptions`, which loops active subscriptions that have a user, per profile, grouped by user principal name.

Preconditions the script checks (read from code):

1. A `samp_m2m_rule_product` + `samp_sw_reclamation_rule` pair for each product in `RECLAMATION_RULES_PRODUCT_SYSIDS`, with `create_reclamation_candidate` true. **The target instance has no M365 reclamation rules** (the 5 rules there are Slack, Smartsheet, DocuSign, Asana and the install rule).
2. The subscription row has a user, is active, and has `licensable_software_model` set (resolved from `subscription_identifier`).
3. Low usage: `last_activity` older than the rule's `last_activity_threshold` days; the rule's `subscription_condition` is applied if present. For Visio, Project, Copilot also needs a profile sync date within 7 days. For Power BI also needs `powerBIAPIStatus` = success on the profile and the rule older than the threshold.
4. Downgrade: only for Office 365 or Microsoft 365 products, and only if no low-usage candidate was made for the same subscription. Uses `saas_downgrade_configuration` (stock rows such as E3 to F3, E3 to Exchange Online Plan 2, A5 to A3 for students: `source_identifier` is the SKU, `destination_identifier` the target SKU) with `saas_downgrade_config_condition`, and desktop-app usage from `samp_m365_apps_usage_report` and OneDrive/mailbox storage (`checkforDesktopUsage`, `checkforOneDriveOrMailboxUsage`, `checkforCumulativeUsage`). The E3-to-E1 case looks at Access and Publisher desktop usage; the M365 apps case looks at Excel, PowerPoint, Outlook, Word, OneNote.
5. Overlapping (`dual_license`) and Consolidate: built from the software model parent/child tree in `cmdb_m2m_suite_model` (`suite_parent` / `suite_child`). A user holding two subscriptions where one suite already includes the other gives a dual-license candidate (keep one, reclaim the other); a user holding several children of a suite gets a consolidate candidate (assign the suite model, reclaim the children). Skipped if the subscription is already in any open candidate (any justification), or in a candidate of the same justification in state 16 Closed Skipped (permanent: Close Skipped means "do not recommend this again"; read 2026-11-30 in `subsInAnyRCHeader`, `subsInM2MReclaimForAnyRc`, `validatesimilarRCIfContainsSubscription`, and seen on rlwap4, see `../use-cases/SAM_microsoft_copilot_e7.md`).
6. Candidate parts: header in `samp_sw_reclamation_candidate`, `samp_sw_rc_m2m_subscription` (Subscription To Reclaim), `samp_sw_rc_assgn_m2m_subscrptn` (Subscription To Assign), cost from `getCostOfSubscription`, assignment group Software (`9ee15afd677222007d59cbb35685efec`). Potential savings are written by the script.

### How to have each type available later (design, not built)

| Type | Minimum records the feed must produce |
|---|---|
| low_usage | active M365 subscription for a user + rule for that product + stale `last_activity` |
| downgrade | Microsoft 365 / Office 365 subscription on a SKU that has a `saas_downgrade_configuration` row (E3 is stocked) + `samp_m365_apps_usage_report` row for the user showing no desktop use of the apps the higher SKU adds |
| dual_license | one user with two subscriptions where one software model is a suite parent of the other (`cmdb_m2m_suite_model`) |
| consolidate | one user with several child-model subscriptions of the same suite |

**Decided and verified 2026-11-30 (no tenant will be available):** option 2 with a stand-in for the Graph REST client and the platform's own `SampO365Admin` import and usage steps, plus option 1 for Copilot activity. Method, results and traps: `../use-cases/SAM_microsoft_copilot_e7.md`, "Probe results P4-P6"; scripts 133 and 134. Original note: how to get rows in without a tenant. The real-flow rule says to prefer the platform's own path. Candidates, in order of faithfulness: (1) the manual CSV attachment path above for Visio, Project and Copilot; (2) a server-side script that calls the platform's own writers (`SampO365Admin.createAppUsageRecords`, `upsertUsage`, `createSubscriptionRecord` with a prepared user/license payload) as scripts 30 and 38 do for installs and usage; (3) a mocked REST message for the Graph calls (heavier). All three are UNVERIFIED on this instance.

## 4. Charts (UNVERIFIED)

The workspace has a **Microsoft** tab (seen in the user's screenshot, next to Overlapping usage and Reports). Which charts it holds and which tables they read was not traced. Likely sources, from the tables above: `samp_purchased_subscription_details` (purchased vs assigned), `samp_m365_apps_usage_report` (app usage), `saas_sw_storage_usage` (OneDrive, mailbox), and the candidates for savings. Trace the tab (UI page and its data resources) before claiming a chart-to-table map.

## 5. Gaps to settle with the user

- Profile requirements: a `samp_sw_subscription_profile` with `profile_type = microsoft_office_365`, a `rest_message` pointing at a REST message record (the collect job throws if none), `custom_properties` containing `validate_connection: success`, and `download_activity = 1`. A profile with those values and no tenant will pass the job filters but the Graph REST calls will fail. UNVERIFIED whether the profile form lets a user set `validate_connection` by hand.
- Whether the M365 products (Microsoft 365, Office 365, Copilot, Visio Online, Project Online, Power BI) and their licensable software models exist on rlwap4. The product sys_ids are in the script; read them.
- Which `samp_m2m_rule_product` rows the platform expects to exist after the integration is connected. On other SaaS apps the platform created the rules at Connect (see `SAM_SaaS_Data_Model.md`), so the same is likely here. UNVERIFIED.
