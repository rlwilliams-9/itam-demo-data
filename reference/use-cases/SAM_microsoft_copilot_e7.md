Instance release: Australia patch 5b | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.x, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.x | Verified: 2026-11-30 (design only: content read on the target instance, nothing built, no step below has run)

# SAM use case: Microsoft 365 Copilot seat sprawl and the E7 decision at the EA anniversary

**Status: DESIGN.** This is the plan for a demo story and the probes that must pass before it becomes a builder recipe. Every build step is `UNVERIFIED` until a probe says otherwise. Licensing background: `../tables/SAM_Microsoft_Copilot_E7_Licensing.md`.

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
