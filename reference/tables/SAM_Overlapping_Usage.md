# SAM Overlapping Usage: how the data gets in

Instance release: Australia patch 5a | Plugin versions: sn_sam_saas_int 17.6.0, sn_samp 1.0.0 | Verified: 2026-11-06 (rlwap4: read-only REST, one real Okta sign-in plus the SSO job and a reconciliation run in the UI, and a screenshot of the live page supplied by the user)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Scope: analysis only. No data was built. Corrects the earlier note that the overlap tables were missing: `sam_sw_overlap_*` do not exist on the target instance, but the page does not use them.

## What the page is

Software Asset Workspace > Overlapping usage (`/now/softwareasset/overlapping-usage`), two tabs: **Overlapping application** and **Application feature usage**. Both routes belong to scope `sn_sam_saas_int`:

| Route type | `sys_ux_app_route` sys_id |
|---|---|
| `overlapping-usage` | `bd54bc7991012110fa9bf0d2e3706931` |
| `overlapping-application` | `9ceba4c277922110dec832b0fd5a995f` |

Seen on rlwap4 2026-11-03: Top 10 overlapping application categories (Project Management 2, Document Creation 1, E-Signature 1, Internal Communications 1; all type SaaS), a bar chart of count and of spend, and a grouped table (application, type, number of subscriptions, number of spend transactions, total spend).

## Data path (verified)

```mermaid
flowchart LR
  A[alm_license User Subscription<br/>or samp_sw_subscription rows] --> B[Reconciliation<br/>samp_license_metric_result]
  B --> C[SAMSaasAggregationUtil.aggregateSaasSubscriptions]
  C --> D[samp_aggregated_saas_spend<br/>type = saas]
  E[samp_saas_feature_usage<br/>events per subscription] --> F[aggregateEvents]
  F --> D
  D --> G[Overlapping application tab]
  E --> H[Application feature usage tab]
```

`sn_sam_saas_int.SAMSaasAggregationUtil.aggregateSaasSubscriptions(reconResult)` (read from the script include) writes one `samp_aggregated_saas_spend` row per product:

- Reads `samp_license_metric_result` for one reconciliation result, filtered to `product.subscription_software=true` and license metric sys_id `48c5d8d293200300544814f1b47ffb45` (User Subscription), summing `total_spend` and `rights_consumed`, grouped by product.
- `subscription_count` = summed `rights_consumed` + count of `samp_sw_subscription` rows for that product with no `license_metric_result`.
- `spend_amount` = summed `total_spend`. `type` = `saas`. Update if a row exists for product + type, else insert.
- If the product has `ignore_installs` true, also fills `overall_usage` and `usage_breakdown` from `samp_saas_feature_usage` (see below).
- `saasSpendDeleteUtil(version)` deletes aggregate rows (optionally by `reporting_version`).

Target-instance state: 5 rows, all `type` saas. One row (spend 3609.863, 12 subscriptions) is the Adobe Acrobat User Subscription license (script 61, created 2026-10-29 18:15). The other four (spend 2707.40 / 601.64 / 264 / 210; counts 2 / 3 / 4 / 8) were created 2026-10-29 22:11 and updated 2026-11-02 10:00 by the platform, matching the four Okta SaaS licenses (script 67). No row of ours is written directly: `sys_created_by` is `system` and the demo path is license + allocation + reconciliation.

**To get a product on the page:** a license with metric User Subscription on a product flagged `subscription_software` + allocations or `samp_sw_subscription` rows + a reconciliation run. The aggregate follows; do not insert aggregate rows.

## Application feature usage tab

Reads `samp_saas_feature_usage` (label "SaaS Feature Usage Details"). The aggregator uses `subscription` (to `samp_sw_subscription`), `event_name`, `event_id` (`LOGIN` counts as "Logged in") and `last_activity`. It groups by `subscription.user.department` for team usage and keeps the top 5 events. The aggregate columns `overall_usage` and `usage_breakdown` are filled only for products with `ignore_installs` true (DocuSign, Smartsheet, Slack, Asana on the target instance; Acrobat is false) and only change when feature rows exist.

**State on the target instance (read 2026-11-06 19:12):** 1 row, created by the real flow below. Slack's aggregate row: `overall_usage` 12.5% (1 login of 8 subscriptions), `usage_breakdown` = `{"usage":"{\"Logged in\":1}","team_usage":"{\"Sales\":1}"}`. DocuSign, Smartsheet and Asana stay at 0.0% with `{}` maps.

### Who writes `samp_saas_feature_usage` (verified)

Table fields: `subscription` (reference to `samp_sw_subscription`; `samp_sso_subscription` extends it), `event_id` (string), `event_name` (reference to `samp_saas_event_mapping`, optional), `last_activity` (date). One row per subscription + event; later events only move `last_activity` forward. The only inserts are in script include `sn_sam_saas_int.SaasAction` (no transform map, no business rule on the table):

| Method | Called by | Writes |
|---|---|---|
| `updateSSOLogin(ssoApp, lastActivityMap)` | `SAMSSOIntegration.updateLastLoginTimes`, last line, run by the job "SAM - SSO Okta update connected applications" (Okta and Azure AD SSO profiles) | One row per user, `event_id` = `LOGIN` only, on that user's `samp_sso_subscription` |
| `updateEventActivity(...)` | Flow Designer action "Update Event Activity" (`6ef9cff7b8e52910f8773f00c1ecd214`) | One row per user per event in an activity map (direct-integration flows such as GitHub and Calendly "Update User Activity" subflows) |
| `updateLoginEvent(profile, eventName)` | Flow action "Update Login Event Activity" (`4eb5e1eb872fb5107abc85d80cbb354f`) | Copies `last_activity` of every subscription on the profile into a login event row |

`event_name` comes from `samp_saas_event_mapping` (active, matching `event_id` and the integration `profile_type`; stock content, e.g. `LOGIN` = "Logged in"). `SamSaasEventMappingUpdateHandler.postProcessing` only back-fills `event_name` on existing rows. `SAMSaasEventPurgeUtil` ("SAM - Clean up feature usage table", weekly, active) deletes rows with `last_activity` older than one year and re-aggregates those products. The Okta "Download Subscriptions" subflow does not call the event actions.

### How to get rows with Okta (verified end to end 2026-11-06)

`updateSSOLogin` receives a `lastActivityMap` that `updateLastLoginTimes` fills **only from Okta System Log entries** (`eventType eq "user.authentication.sso"`, `target.id` = the app, since the last sync time, 60 days at most). Setting `samp_sso_subscription.last_activity` directly (script 68) never creates feature rows. The chain that does:

1. A user assigned to the app launches its tile from the Okta dashboard. Slack on this tenant is a SWA app: Okta logs "User single sign on to app" (target Slack) and stores the app credentials the person types; **no vendor account is needed**, and the vendor page may be closed.
2. Run "SAM - SSO Okta update connected applications" with Execute Now in the UI (`scripts/ui/sam-run-sso-job-ui.mjs`; job log `completed`). Result: that user's `samp_sso_subscription.last_activity` = today, the app's `custom_properties.last_event_sync_time` = today, and one `LOGIN` feature row with the stock "Logged in" mapping. Apps with no log events are untouched.
3. Run reconciliation (done by the user in the UI, RR0001024). The aggregator then writes `overall_usage` (rows with activity divided by `subscription_count`) and the usage and team maps (team = `subscription.user.department`, here Sales for Allan Schwandt).

Do not insert feature rows by script. Okta feeds `LOGIN` only, so the tab can show "Logged in" by team; other event types need a direct integration that supplies an activity map. Each additional person who launches the tile adds a row. A direct `last_activity` write does not clear a reclamation candidate, and a fresh login only affects a candidate for a user who had one (Allan had none).

### What the workspace shows (screenshot, 2026-11-06)

Overlapping usage page, cards grouped by category (Internal Communications (1), Project Management (2) and others). Each card has spend, "Overall usage", "Subscriptions", a "View reclamation candidates" button, two usage panels and a spend trend chart.
- **Slack:** Overall usage 12.5%, Subscriptions 8, a panel "Users with login activity" = 1 with "Data from September 30", and a bar chart of one user for the department Sales ("Departments with least usage"). This is the `LOGIN` row rendered (login-only layout).
- **DocuSign, Smartsheet, Asana:** Overall usage 0.0%, both usage panels read "No data available" (no feature rows).
- Card spend figures (Slack $1,052.88, DocuSign $601.64, Smartsheet $541.48, Asana $661.81) differ from `samp_aggregated_saas_spend.spend_amount` (210, 601.64, 2707.40, 264). The card values come from the Platform Analytics spend indicator (`SampSaasIntegrationUtilities.getCurrentTrendData`, code read; panel-to-field mapping not traced further), not from `spend_amount`. The trend charts rise from zero because the indicator has few data points.


## Create demand

`sn_sam_saas_int.SampSaasIntCreateDemand` writes `samp_demand` / `samp_demand_requirement`. Needs PPM Standard and `it_demand_user`. UNVERIFIED on rlwap4.

## Application category (verified 2026-11-05)

The chart groups by "Main category". Source: `samp_sw_product.main_category` (reference to `samp_sw_product_category`, 4 categories on the target instance). Mapping: Acrobat = Document Creation, DocuSign = E-Signature, Slack = Internal Communications, Smartsheet and Asana = Project Management. "Overlap" is simply 2+ aggregate rows sharing a category, so only Project Management shows 2 today. `ignore_installs` is true on DocuSign, Smartsheet, Slack, Asana (false on Acrobat), so those four get `overall_usage` filled (0.0%) and need `samp_saas_feature_usage` rows to show feature usage. Platform ships demo-data utilities (`SAMSaasIntegrationDemoData`, `SAMSaasDemoDataUtil`) that seed entitlements, stale/active subscriptions and PA jobs for stock SaaS models (G Suite, Zoom, Box, Dropbox, DocuSign, Salesforce, etc.); they do not write feature usage or aggregate rows. The aggregate table also has `report_configuration` (reference to the non-existent `sam_sw_overlap_configuration`), unused by the page.

## Related tables found in scope sn_sam_saas_int (counts as of 2026-11-06 unless noted)

| Table | Rows | Note |
|---|---|---|
| `samp_aggregated_saas_spend` | 5 | Overlapping application source |
| `samp_saas_feature_usage` | 1 | Application feature usage source (one Okta `LOGIN` row, see above) |
| `samp_subscription_usage` | has rows (2026-11-03) | Per-user subscription counts, written by admin 2026-11-03 12:00 (not by us); writer not traced |
| `samp_m365_apps_usage_report` | 0 | Microsoft 365 apps usage; see the M365 doc once written |
| `saas_downgrade_configuration` | 3 or more | Stock M365 downgrade rules (E3 to F3, E3 to Exchange Online Plan 2, A5 to A3 students) |
| `samp_sw_downgrade_model` | 4 | Platform created 2026-10-28 |
| `samp_sw_o365_usage_report`, `samp_sw_o365_profile` | 0, 0 | Office 365 feed, empty |

## Open items (not investigated; nothing else on this page is unverified)

- **Create demand:** needs PPM Standard (`com.snc.financial_planning_pmo`) and `it_demand_user`; whether it works on the target instance has not been tried.
- **`samp_subscription_usage`:** which job writes it (admin, 2026-11-03 12:00) has not been traced.
- **Card spend source:** the card figures come from the PA spend indicator by code reading; the exact panel-to-field mapping and why the values differ from `spend_amount` has not been traced.
- **Other feature events:** richer events than `LOGIN` need a direct integration (GitHub, Calendly, M365); none is connected on rlwap4. M365 tables (`samp_m365_apps_usage_report`, `samp_sw_o365_usage_report`, `samp_sw_o365_profile`) are empty.
