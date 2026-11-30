Instance release: Australia patch 5b | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.x, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.x | Verified: 2026-11-30 (probes P1-P3 run on the target instance, build `sam-m365-2026.11.30.1`; P4-P6 not run)

# SAM use case: Microsoft 365 Copilot seat sprawl and the E7 decision at the EA anniversary

**Status: DESIGN, probes P1-P3 passed (2026-11-30).** The plan for a demo story and the probes that must pass before it becomes a builder recipe. Steps covered by P1-P3 are verified (results below); the rest is `UNVERIFIED`. **No Microsoft tenant will be available**: the per-user feed (Tier 2) has to be mocked to look real, see "Tier 2 without a tenant" below. Licensing background: `../tables/SAM_Microsoft_Copilot_E7_Licensing.md`.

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
| P4 | Tenant: which demo tenant carries Copilot, E7 and Agent 365 assignments | The user chooses and provides it (sign-in and secret stay with the user) |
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

Mocked rows carry the source tag and are labelled "mocked feed" in the manifest. The mocking method is confirmed with the user before the first feed row is written.

## Draft narrative for the ITAM Demo Builder planner

Use once a recipe exists (working id `sam-m365-copilot-e7`).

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

- **"Add-on" means two things.** Microsoft calls Copilot an add-on; SAM's licence type Add-on means cloud rights on a perpetual licence with SA. Record Copilot as type Subscription.
- **No E7 downgrade in content.** The stock downgrade ladder stops at E5 to E3; an E7-to-E5 rule must be added as SAM admin configuration.
- **"E7 without M365 Copilot" has no suite children** in content, so it does not produce suite-based candidates.
- **Consumption needs subscription rows.** Entitlements alone give no Microsoft 365 seat position (P3 may soften this); inserting `samp_sw_subscription` rows by REST would bypass the integration and is not allowed.
- **Consumption billing is out of scope.** Copilot Studio credits, Foundry and Cowork usage are cloud spend, not seats; say so in the demo rather than staging them as entitlements.
- **Prices move.** List prices changed on 2026-07-01 and CSP promotions end 2026-12-31; keep unit costs as recipe settings.

## Related

- Licensing model, SA impact and content found: `../tables/SAM_Microsoft_Copilot_E7_Licensing.md`.
- Feed, candidate logic and the CSV path: `../tables/SAM_M365_Feed_and_Recommendations.md`; integration requirements: `../tables/SAM_SaaS_Microsoft365_Adobe_and_Integrations.md`.
- Software Assurance mechanics in SAM: `../tables/SAM_Software_Assurance.md`.
