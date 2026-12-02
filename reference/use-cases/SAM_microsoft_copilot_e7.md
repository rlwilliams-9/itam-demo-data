Instance release: Australia patch 5b | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.x, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.x | Verified: 2026-12-01 (assigning a candidate moves it Attention Required -> Ready; recipe run 4 PASS 10/10, run 20261201004154-bf57a0b5; recipe run 2 Consolidate candidates build `sam-m365-2026.11.30.5`; probes P1-P3 build `sam-m365-2026.11.30.1`; mocked feed P4-P6 build `sam-m365-2026.11.30.2`; all passed on the target instance)

# SAM use case: Microsoft 365 Copilot seat sprawl and the E7 decision at the EA anniversary

**Status: DESIGN, probes P1-P6 passed (2026-11-30); next step is a builder recipe.** The plan for a demo story and the probes that must pass before it becomes a builder recipe. Steps covered by P1-P3 are verified (results below); the rest is `UNVERIFIED`. **No Microsoft tenant will be available**: the per-user feed (Tier 2) has to be mocked to look real, see "Tier 2 without a tenant" below. Licensing background: `../tables/SAM_Microsoft_Copilot_E7_Licensing.md`.


> **Where Microsoft 365 is covered.** Microsoft's licensing model (Copilot, E7, Agent 365, SA): `../tables/SAM_Microsoft_Copilot_E7_Licensing.md`. How the M365 feed fills the tables and makes recommendations: `../tables/SAM_M365_Feed_and_Recommendations.md`. Profile, Graph permissions, job order and license types: `../tables/SAM_SaaS_Microsoft365_Adobe_and_Integrations.md`. Table fields: `../tables/SAM_SaaS_Data_Model.md`. The demo story and its build: this doc.
## The story

A 2,000-user company on a Microsoft Enterprise Agreement. Most users are on Microsoft 365 E3, the security-heavy teams on E5. Over the year the business bought Microsoft 365 Copilot as a 30-per-user add-on, a pilot of 100 that grew to 400 seats as departments asked for it. A few power users were moved to the new Microsoft 365 E7 suite, and the security team bought Agent 365 for its agent owners. The EA anniversary is 45 days away: the true-up order is due, Microsoft's account team is proposing E7 for everyone on E5, and some E5 seats are From SA licences bought years ago.

The SAM manager opens the Software Asset Workspace on the Microsoft publisher and answers, with platform data:

1. **Seat sprawl.** Copilot: 400 owned, 430 assigned (30 unlicensed, true-up exposure), of which 110 have no Copilot activity in 30 days (reclaim before the true-up).
2. **Paying twice.** 20 users on E7 still hold a standalone Copilot seat (Overlapping candidates: E7 already includes Copilot).
3. **The E7 case, user by user.** 60 users hold E5 + Copilot + Agent 365: at 60 + 30 + 15 = 105 they cost more than E7 at 99 (Consolidate candidates: assign E7, reclaim the parts). Users on E5 + Copilot alone cost 90, so E7 only pays if they need Agent 365 or Entra Suite.
4. **E7 without the Copilot habit.** E7 users with no Copilot activity are candidates to drop back to E5 (Downgrade, after the SAM admin adds an E7-to-E5 downgrade rule).
5. **Renewal and SA.** The EA contract and its entitlements end on the anniversary; the From SA E5 licences keep their discount only if renewed as From SA, so moving those users to E7 loses it.

## What it needs, in two tiers

### Tier 1: entitlement, contract and renewal side (no Microsoft tenant)

Records a user creates, through the UI drivers:

| Record | How (real flow) | Values |
|---|---|---|
| Software models: Microsoft 365 Enterprise E5, Microsoft 365 Enterprise E7, Microsoft 365 Copilot, Agent 365, (Entra Suite) | Software model form, product and edition from the content library | Probe P1 |
| Contract: Microsoft Enterprise Agreement | Contract form, as the renewal-contracts pattern (`scripts/63-sam-renewal-contracts.*`) | ends in 45 days (EA anniversary) |
| Entitlements, metric `User Subscription`, type Subscription | `scripts/ui/sam-create-entitlement-ui.mjs` | E5 600 at 60; Copilot 400 at 30; E7 50 at 99; Agent 365 80 at 15; end date = anniversary |
| From SA entitlement | Same driver, type From SA, linked to a Perpetual + SA Office / CAL base | E5 From SA 200; probe P2 |

What it shows without a tenant: the renewals calendar and contract, spend per product, entitlement terms, and the SA / From SA relationship. It does **not** show assigned seats, usage or candidates, because Microsoft 365 consumption comes only from subscription rows.

### Tier 2: per-user consumption and candidates (needs a connected Microsoft tenant)

The real flow (`../tables/SAM_M365_Feed_and_Recommendations.md`):

1. A Microsoft 365 tenant with licences assigned to users: E3, E5, Microsoft 365 Copilot, Microsoft 365 E7, Agent 365. A developer tenant gives E5 only; Copilot, E7 and Agent 365 need a Microsoft partner demo tenant or trials (`UNVERIFIED` which offers them).
2. Entra app registration (`User.Read.All`, `LicenseAssignment.Read.All`, `Reports.Read.All`); the user signs in and enters the secret in the integration profile; Connect.
3. Jobs: Import M365 User Subscriptions (one `samp_sw_subscription` row per user per SKU, `subscription_identifier` = SKU part number), Collect Microsoft 365 Usage, Collect Purchased Subscription Details.
4. Copilot activity: the manual CSV path (a Copilot activity report attached to the profile, `user_principal_name` + `last_activity_date`), since Graph does not supply it to the collect job.
5. Reclamation rules for Microsoft 365 Copilot (low usage), and a downgrade configuration E7 to E5 added by the SAM admin.
6. Reconciliation, then the weekly candidate job.

Tenant users must resolve to `sys_user` by UPN, and usage-report anonymization must be off in the Microsoft 365 admin centre.

## Probes before a recipe (in order)

| # | Question | Pass means |
|---|---|---|
| P1 | Can a user create the E5, E7, Copilot and Agent 365 software models on the form, and do `cmdb_m2m_suite_model` rows for E7 (E5, Copilot, Agent 365, Entra Suite as children) appear from the content suite definition? | Models exist and E7 has its four suite children at model level; without them there are no Overlapping or Consolidate candidates |
| P2 | Does the workspace entitlement form accept `User Subscription` with types Subscription and From SA for these models, and what does From SA require (a linked perpetual + SA base)? | Driver creates and publishes each; requirements recorded in `SAM_Entitlement_Records.md` |
| P3 | Without subscription rows, what does reconciliation show for a `User Subscription` entitlement, and does allocating it to users (`scripts/ui/sam-allocate-user-license-ui.mjs`) count as consumption? | Recorded either way; if allocations count, Tier 1 can show an owned-vs-assigned position without a tenant |
| P4 | No tenant (decision 2026-11-30): can a mocked Graph feed run through the platform's own import code? | Subscriptions, discovered users and purchased details written by `SampO365Admin` from Graph-shaped data |
| P5 | Copilot CSV attachment: file name format, whether the profile form offers it, and whether low-usage candidates follow | A Copilot low-usage candidate from a CSV |
| P6 | With subscriptions: do E7 + Copilot give an Overlapping candidate and E5 + Copilot + Agent 365 a Consolidate-to-E7 candidate, with savings? | Candidates of both justifications with the E7 price |

## Probe results (2026-11-30, build `sam-m365-2026.11.30.1`)

### P1: software models and the E7 suite: PASS

Script `scripts/130-sam-m365-models.mjs` (driver `scripts/ui/sam-create-software-model-ui.mjs`): five models created on the software model form, each with manufacturer Microsoft, its content product and its discovery map (E5 `DMAP0067559`, Copilot `DMAP0203669`, Agent 365 `DMAP0300192`, Entra Suite `DMAP0295854`, E7 `DMAP0300739`), E7 last.

- The form's after-insert rule **"Create pre-built suite components"** builds `cmdb_m2m_suite_model` from the content suite definition. E7 got its four components (E5, Copilot, Agent 365, Entra Suite, all Optional) because they existed first.
- **Cascade trap:** creating the **E5** model made the platform create **124 more Microsoft models** within seconds (`created_source` "Software Model Suites" 97, "Downgrade Rights" 27: Office 365 E5, Windows Enterprise E5, Exchange, Intune, Defender, Purview, down to old Windows versions) and 130 suite rows. This is platform behaviour, not a script write; those models carry no source tag. Expect it on any instance where E5 has no model yet, and do not count them as demo data.
- The insert takes long enough that the driver used to give up before the saved record appeared; it now waits for the saved sys_id, and script 130 looks the model up by discovery map (natural key) whatever the driver prints.

### P2: User Subscription entitlements on the workspace form: PASS

Script `scripts/131-sam-m365-entitlements.mjs` (driver `scripts/ui/sam-create-entitlement-ui.mjs`), metric User Subscription, term start 320 days before the run, end 45 days after (EA anniversary), subscription period Annually:

| Key | Model | Type | Rights | Unit cost (year) | Total cost on the record |
|---|---|---|---|---|---|
| e5 | Microsoft 365 Enterprise E5 | Subscription | 600 | 720 | 433,183.56 |
| copilot | Microsoft 365 Copilot | Subscription | 400 | 360 | 144,394.52 |
| e7 | Microsoft 365 Enterprise E7 | Subscription | 50 | 1,188 | 59,562.74 |
| agent365 | Agent 365 | Subscription | 80 | 180 | 14,439.45 |
| e5_from_sa | Microsoft 365 Enterprise E5 | From SA | 200 | 540 | 108,295.89 |

All published (In use), `maintenance` true. Total cost = rights x unit cost x 366/365 (the term's days, both ends included).

- **From SA needs no base licence on the form.** No perpetual + SA entitlement or link was asked for; the only extra mandatory field is **Subscription period**, which the form leaves empty for From SA (it defaults to Annually for Subscription). The driver takes `--period Annually`. Whether reconciliation or a health scan later expects a linked SA base is `UNVERIFIED`.
- The first driver run of a session can stop before Save (the workspace's first load is slow); script 131 retries once and adopts an untagged record of the same model, type and end date instead of creating a second one.

### P3: reconciliation without subscriptions, and user allocations: PASS (allocations count)

Script `scripts/132-sam-m365-allocations-recon.mjs` (drivers `sam-execute-job-ui.mjs`, `sam-allocate-user-license-ui.mjs`).

| Model (User Subscription) | Before allocations (RR0001134) | After 23 allocations (RR0001135) |
|---|---|---|
| Microsoft 365 Enterprise E5 | owned 800, consumed 0, over-licensed 541,479.45 | owned 800, consumed 7 (allocated not in use 7), available 793, over 536,741.51 |
| Microsoft 365 Copilot | owned 400, consumed 0 | owned 400, consumed 10 (allocated not in use 10), available 390 |
| Microsoft 365 Enterprise E7 | owned 50, consumed 0 | owned 50, consumed 3, available 47 |
| Agent 365 | owned 80, consumed 0 | owned 80, consumed 3, available 77 |

Allocation patterns (users picked by `scripts/lib/allocation-targets.mjs`): 3 users E7 + Copilot, 3 users E5 + Copilot + Agent 365, 4 users E5 + Copilot.

Findings:
1. **Subscription and From SA rights of one model are pooled**: E5 owns 800 (600 + 200) in one metric row.
2. **User allocations count as consumption**, reported as **"allocated not in use"** (in use needs subscription or usage evidence). So without a tenant the platform can show owned vs assigned seats, spare seats and their over-licensed cost.
3. **Allocations do not trigger suite logic.** The 3 E7 users also consume a Copilot right (Copilot consumed 10, not 7): E7 does not absorb the Copilot allocation, and no Overlapping or Consolidate candidate appears. Suite inference and the Microsoft 365 candidates run on subscriptions (`samp_sw_subscription`), not allocations.
4. No unlicensed position and no true-up can be shown from allocations alone unless allocations exceed rights (not tried; the allocation form may refuse more than the available rights, `UNVERIFIED`).

### What this means for the story

| Demo moment | Without a feed (allocations) | Needs subscription rows |
|---|---|---|
| Owned vs assigned seats, spare seats, spend, renewal date | yes | |
| Assigned but not used | yes ("allocated not in use") | per-user last activity needs usage rows |
| Copilot true-up (assigned > owned) | `UNVERIFIED` | yes |
| Paying twice (E7 + Copilot), cheaper on E7 (E5 + Copilot + Agent 365) | no | yes (Overlapping / Consolidate candidates) |
| E7 users not using Copilot (downgrade) | no | yes, plus an E7-to-E5 downgrade configuration |

## Tier 2 without a tenant (decision 2026-11-30)

No Microsoft tenant will be available, so the per-user subscription and usage feed is mocked to look real. Order of preference, closest to the platform's own path first, each to be probed before use:
1. Call the platform's own writer (`sn_sam_saas_int.SampO365Admin`: `createSubscriptionRecord`, `upsertUsage`, `createAppUsageRecords`) with Graph-shaped user, licence and report payloads, from a background script, against a Microsoft 365 integration profile created in the workspace.
2. The Copilot activity CSV attachment on that profile for Copilot last activity.
3. Then run the platform's own jobs (reconciliation, Create New Reclamation Candidates for Office 365 Integration) so positions, candidates and savings are computed by the platform.

Mocked rows carry the source tag and are labelled "mocked feed" in the manifest. Method chosen and proven 2026-11-30: options 1 and 2 above, see "Probe results P4-P6" below.

## Probe results P4-P6: the mocked feed (2026-11-30, build `sam-m365-2026.11.30.2`)

### Method (MOCK FEED, no tenant)

1. **Profile** (`scripts/133-sam-m365-profile.mjs`, driver `scripts/ui/sam-create-m365-profile-ui.mjs`): a Microsoft 365 integration profile "ITAM Demo - Microsoft 365 (mock feed)" created on the workspace form (Direct integration profiles > New > Microsoft 365). Required fields: Display name, Client Id, Tenant name or Id, Client secret; all four get **placeholder values that are not credentials** (client id all zeros, tenant `itam-demo-mock.onmicrosoft.com`). The form's rules create the OAuth app and REST message. Reclaim subscriptions is left **off**. Status stays Draft (no connection can validate).
2. **Feed** (`scripts/134-sam-m365-mock-feed.server.js`, background script): the only thing mocked is Microsoft Graph. A stand-in object with the method names of `SampO365RestClient` (`getUsersPrincipalNameByPages`, `getUsersLicenses`, `getPurchasedSubsDetails`, `getUserActivity`, ...) returns Graph-shaped JSON (users with `assignedPlans`, per-user `licenseDetails` with `skuPartNumber`, `subscribedSkus`) and attaches report CSVs to the profile as the real client does. The script then calls the same `SampO365Admin` steps as `importSubscriptionForProfile` and `collectO365Usage`, in the same order. One direct write: the profile's mocked connection state (`custom_properties.validate_connection` = success, `mock_feed` = build, `download_activity` on), without which every Microsoft 365 job skips the profile.
3. **Copilot activity** uses the platform's manual-report path: a CSV attached to the profile named like the admin-centre export, `CopilotActivityUserDetail<M>_<D>_<YYYY> 9_00_00 AM.csv` (the month comes from the digits after `Detail`), columns including `User Principal Name` and `Last Activity Date`. `captureManualReportUsageActivity` writes `samp_sw_usage` and sets the profile's `CopilotSyncDate`; Copilot low-usage candidates are only made while that date is within 7 days.
4. **Platform jobs from the UI** (Execute Now): reconciliation (RR0001136), then "SAM - Create New Reclamation Candidates for Office 365 Integration".

### What the platform produced

| Output | Result |
|---|---|
| `samp_sw_subscription` | 23 active (E5 7, Copilot 10, E7 3, Agent 365 3), every row with software model and user (UPN = `sys_user.email`) |
| `samp_discovered_user` | 10 (source `microsoft_office_365`) |
| `samp_purchased_subscription_details` | per SKU purchased / assigned: E5 600/7, Copilot 400/10, E7 50/3, Agent 365 80/3 |
| `samp_sw_reclamation_rule` | 10 Microsoft rules created by `maybecreateReclamationRules` (Copilot, Microsoft 365, Office 365, Teams, Exchange, SharePoint, OneDrive, Visio, Project, Power BI; 30 days) |
| Copilot `last_activity` | from the CSV, on all 9 users with a date |
| Reconciliation | all consumption now **allocated in use** (subscription evidence), e.g. Copilot 10 of 400, E7 3 of 50 |
| Candidates | **3 Overlapping** (E7 users: reclaim the standalone Copilot, saving 360 each), **3 Consolidate** (E5 + Copilot + Agent 365 users: reclaim E5 676 + Copilot 360 + Agent 365 180, assign **Microsoft 365 Enterprise E7** at 1,191.25, saving 24.75 each), **1 Low Usage** (Copilot unused 64 days, saving 360.99) |

Seen in the Software Asset Workspace: RCC0000058 shows Consolidate Subscriptions, Attention Required, "Subscriptions to reclaim (3)" (capture `m365-consolidate-RCC0000058.png`).

### Findings and traps

- **From SA lowers the E7 saving, on screen.** The Consolidate candidate prices E5 at the average of the model's entitlements (600 Subscription at 720 and 200 From SA at 540 give 676), so moving an E5 + Copilot + Agent 365 user to E7 saves only 24.75 a year here; with no From SA it would be about 72 (720 + 360 + 180 - 1,188). This is the From SA renewal trap of `../tables/SAM_Microsoft_Copilot_E7_Licensing.md` section 1.5, computed by the platform.
- **Never-used Copilot is not flagged.** A Copilot subscription with no activity row (user never used it) got no Low Usage candidate; one last used 64 days ago did. To show "assigned but never used", give the user an old last activity date, or check the rule's subscription condition (cause `UNVERIFIED`).
- **Software Managers needs a member, and the candidate needs an assignee.** With no members the candidate form warns "Assignment group has no members" and the candidate stays 10 Attention Required. Adding a member alone does not change the candidate. Setting Assigned to (a member of the group, for example a SAM manager) makes the platform move it 10 -> 11 Ready on save (verified 2026-12-01 on five Consolidate candidates). Then it can be walked (Reclaim, approvals).
- **Do not turn Reclaim subscriptions on** for the mock profile: a reclaim would call Microsoft Graph to remove a licence and fail.
- **Allocations and subscriptions both exist** for the 10 users (P3 allocations were kept); positions count each user once as allocated in use.
- **No E7-to-E5 downgrade** candidate: no downgrade configuration exists for E7 (not added in this probe).

## Recipe run 2026-11-30 (Demo Builder `sam-m365-copilot-e7` 0.1.0, run 20261130194131-e16f69ea, reconciliation RR0001137)

Defaults (500 people). All 9 recipe checks passed. Feed: 955 active subscriptions (E5 470, Copilot 430, E7 30, Agent 365 25), 110 idle Copilot users, no duplicates. The first attempt hit a builder bug (Run script click waited 30 s for navigation, the engine retried and ran the feed three times in parallel; end state consistent; fixed in builder PR 53) and was resumed.

| Position (User Subscription) | Owned | Consumed | Unlicensed |
|---|---|---|---|
| E5 | 800 | 470 | 0 |
| Copilot | 400 | 407 | 7 |
| E7 | 50 | 58 | 13 |
| Agent 365 | 80 | 3 | 0 |

New candidates: 110 Low Usage (Copilot), 35 Overlapping, **0 Consolidate**.

**Trap: suite inference turns E5 + Copilot + Agent 365 into an inferred E7.** For users whose subscriptions are not allocated, reconciliation inferred the E7 suite from their Copilot and Agent 365 subscriptions (`samp_sw_subscription.inferred_suite` = E7 on both, `unlicensed_subscription` true once E7 rights ran out); their E5 subscription kept no suite. They then consume E7 rights (E7 58 consumed against 30 real E7 users) instead of Copilot and Agent 365, and the Office 365 candidate job raises an **Overlapping** candidate to reclaim **E5** (676) rather than a Consolidate-to-E7 candidate. The 10 probe users did not hit this because their subscriptions were allocated (P3): an allocated subscription (`is_allocated` true) was not suite-inferred. The E7 suite rows are all Optional with `inference_mandatory` false. Which inference threshold applies is `UNVERIFIED`.

Consequences for the story: the Copilot true-up shrinks (7 instead of 30) and an E7 shortfall appears (13), because the platform already counts those users as E7. To show Consolidate-to-E7 candidates, allocate the E5, Copilot and Agent 365 entitlements to those users first (as P3 did), or tell the story from the inferred-E7 view.

## Recipe run 2 (2026-11-30, `sam-m365-copilot-e7` 0.2.x, build `sam-m365-2026.11.30.5`, reconciliation RR0001138)

0.2 adds script 136, which allocates E5, Copilot and Agent 365 to every user that the mocked tenant gives all three (5 by default), before reconciliation. The run itself was stopped by the builder: the `no_inferred_e7` check ran after every step and fired on stale inference flags from the previous reconciliation (fixed in 0.2.1: end-of-run check). The candidate job was then run by hand (Execute Now).

| Position (User Subscription) | Owned | Consumed | Unlicensed |
|---|---|---|---|
| E5 | 800 | 470 | 0 |
| Copilot | 400 | 432 | 32 (true-up 11,551.56) |
| E7 | 50 | 33 | 0 |
| Agent 365 | 80 | 8 | 0 |

No subscription is inferred as E7 any more. (E7 and Agent 365 include 3 probe allocations each from script 132.)

**Trap: an open candidate blocks a new one.** The first Execute Now made **0** Consolidate candidates: each of the 5 users still had an open Overlapping "reclaim E5" candidate from run 1, and the job skips a subscription that is in any open candidate. The 25 run-1 "reclaim E5" Overlapping candidates were closed with **Close Skipped** on the candidate form (`#recc_close_skipped`, `scripts/ui/ham-flow-ui.mjs act`; state 16, inactive; the driver printed an error after each click, but every candidate closed). The next Execute Now made **5 Consolidate Subscriptions candidates** (RCC0000956, 959, 963, 989, 1001: Latisha Bahls, Leif Bachta, Lucius Bagnoli, Melvin Auteri, Neil Backus), each reclaiming E5 676 + Copilot 360 + Agent 365 180 and assigning E7 at 1,191.25 (saving 24.75), plus 7 Low Usage candidates for the users whose Overlapping candidates were closed. While the job runs it creates and then deletes candidates (syslog "invalid record reference ... could have been deleted"; numbers jump), so wait until the count stops changing before you read it.

On a clean instance (no earlier run) this trap does not arise.

**Trap: Close Skipped means "never recommend this again" for the same justification.** Read in `sn_sam_saas_int.SampO365Admin` (`subsInAnyRCHeader`, `subsInM2MReclaimForAnyRc`, `validatesimilarRCIfContainsSubscription`). The job skips a subscription when it sits in (a) any **active** candidate, of any justification, or (b) a candidate in **state 16 Closed Skipped** of the **same** justification, permanently. Other closed states (15 Closed Complete, 17 Closed Canceled) do not block. So closing the 25 Overlapping candidates unblocked the Consolidate candidates (different justification). Closing the 5 Consolidate candidates RCC0000956, 959, 963, 989 and 1001 with Close Skipped (2026-11-30, before recipe run 3) blocked Consolidate for those 15 subscriptions for good. Run 3 (`20261201002555-ce7d0421`, 0.2.1) then made no candidate at all and failed its `consolidate` check (9/10). The feed keeps the same subscription records per user and SKU, so re-feeding does not clear it. To show Consolidate again, use other users (subscriptions that never had a Closed Skipped Consolidate candidate) or a fresh instance. Never use Close Skipped to "reset" a candidate you want back.

Seen in the workspace: RCC0000956, Consolidate Subscriptions, "Subscriptions to reclaim (3)", "Subscriptions to assign (1)", banner "Assignment group has no members" (capture `m365-consolidate-RCC0000956.png`). Every candidate stays Attention Required until Software Managers has a member and the candidate is assigned to one (then it moves to Ready by itself).

## Recipe run 4 (2026-11-30, `sam-m365-copilot-e7` 0.2.2, run 20261201004154-bf57a0b5, reconciliation RR0001140): PASS 10/10

Settings: `e5_copilot_agent_users` 10, `e5_copilot_users` 410 (total still 500). The feed fills its groups in order, so the 5 users after the run-2 group (Bette Barcelona, Georgette Bandyk, Jessie Barkle, Reyna Bangle, Socorro Balandran) gained an Agent 365 subscription; the run-2 group stays blocked by its Closed Skipped Consolidate candidates. Script 136 allocated the 15 new rights. Result: **5 Consolidate Subscriptions candidates** (RCC0001437, 1517, 1542, 1642, 1667; assign E7, saving 24.75 each) and 2 Low Usage. Position: E5 800 / 470; Copilot 400 / 432 (32 unlicensed, true-up 11,551.56); E7 50 / 33; Agent 365 80 / 13. 940 active subscriptions; nothing inferred as E7.

**Trap: the allocation can save minutes after the form returns.** On a busy instance, 3 attempts of the allocate step each failed one allocation that then appeared 1-5 minutes later (Jessie Barkle's Copilot 70 s after the last attempt). Script 136 now reads each allocation back for up to 4 minutes (build `sam-m365-2026.12.01.1`); the run was resumed and completed.

## Draft narrative for the ITAM Demo Builder planner

For the ITAM Demo Builder recipe `sam-m365-copilot-e7` (0.1.0, 2026-11-30). Its defaults give the tenant of this story: 500 people (E7 + Copilot 10, E7 20, E5 + Copilot + Agent 365 25, E5 + Copilot 395 with 110 idle, E5 50), so Copilot shows 430 assigned against 400 owned.

```text
Microsoft 365 Copilot and E7 review ahead of an Enterprise Agreement anniversary in 45 days.

The organisation licenses Microsoft 365 per user. It owns 600 Microsoft 365 E5 subscriptions at 60,
200 E5 From SA subscriptions, 400 Microsoft 365 Copilot add-on seats at 30, 50 Microsoft 365 E7 seats
at 99 and 80 Agent 365 seats at 15, all on the Microsoft EA that renews in 45 days.

Show the Copilot position (owned, assigned, active), users paying twice for Copilot because they are
on E7 and still hold a standalone Copilot seat, users on E5 + Copilot + Agent 365 who would be cheaper
on E7, and E7 users who do not use Copilot. Run reconciliation so the platform computes the positions
and the recommendations.
```

## Draft recipe shape

- Settings: `e5_seats`, `e5_from_sa_seats`, `copilot_seats`, `e7_seats`, `agent365_seats`, unit costs (defaults 60, 30, 99, 15), `anniversary_days` (45), `with_from_sa` (bool).
- Steps: models (P1) → contract → entitlements (driver, one per product) → From SA with its base (P2) → [tenant tier: profile connected by the user, import job, CSV, rules] → reconciliation (`scripts/ui/sam-execute-job-ui.mjs`) → candidate job.
- Verify: entitlement counts and metric per product; contract end date = anniversary; reconciliation newer than the last entitlement; tenant tier only: Copilot position, at least one Overlapping and one Consolidate candidate naming E7.

## Traps known now

- **Costs show 4 decimals** (Total cost 59,562.7397, over-licensed 20,251.3315) on an instance where `glide.currency_price.use_all_fraction_digits` is true. The platform computes them from rights x unit cost x days / 365; show them to the penny by setting the property to false (`../tables/ITAM_Common_Currency_Display.md`, script 137), never by writing rounded costs.

- **"Add-on" means two things.** Microsoft calls Copilot an add-on; SAM's licence type Add-on means cloud rights on a perpetual licence with SA. Record Copilot as type Subscription.
- **No E7 downgrade in content.** The stock downgrade ladder stops at E5 to E3; an E7-to-E5 rule must be added as SAM admin configuration.
- **"E7 without M365 Copilot" has no suite children** in content, so it does not produce suite-based candidates.
- **Consumption needs subscription rows.** Entitlements alone give no Microsoft 365 seat position (P3 may soften this); inserting `samp_sw_subscription` rows by REST would bypass the integration and is not allowed.
- **Consumption billing is out of scope.** Copilot Studio credits, Foundry and Cowork usage are cloud spend, not seats; say so in the demo rather than staging them as entitlements.
- **Open and skipped candidates block new ones.** The Office 365 candidate job skips a subscription in any open candidate, and in any Closed Skipped (state 16) candidate of the same justification, permanently. Close Skipped clears the way only for a different justification; it is never a reset.
- **Prices move.** List prices changed on 2026-07-01 and CSP promotions end 2026-12-31; keep unit costs as recipe settings.

## Related

- Licensing model, SA impact and content found: `../tables/SAM_Microsoft_Copilot_E7_Licensing.md`.
- Feed, candidate logic and the CSV path: `../tables/SAM_M365_Feed_and_Recommendations.md`; integration requirements: `../tables/SAM_SaaS_Microsoft365_Adobe_and_Integrations.md`.
- Software Assurance mechanics in SAM: `../tables/SAM_Software_Assurance.md`.
