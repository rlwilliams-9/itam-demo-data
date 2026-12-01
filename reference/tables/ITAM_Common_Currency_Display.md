# Currency display: rounding cost to the nearest penny

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw48-11-20-2026_11-23-2026_1606) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18 (from the SAM docs, not re-read) | Verified: 2026-11-30 (REST reads only; screen check after the property change is `UNVERIFIED`)

Purpose: tell a demo builder why cost fields can show more than two decimals (for example `59,562.7397` on a Microsoft 365 E7 entitlement) and how to make the platform show them to the nearest penny. Applies to HAM, SAM and EAM: every `currency` and `price` field behaves the same way.

## Answer in one line

Set the system property **`glide.currency_price.use_all_fraction_digits` to `false`**. Currency and price fields then display and accept the currency's default number of fraction digits (2 for USD, EUR, GBP), so the platform rounds the shown value to the nearest penny. Do not round by writing the cost fields yourself.

## Why the extra digits appear

1. Currency fields store up to **4 decimal places**. The platform computes many of them with division, so they rarely land on a whole cent:
   - `alm_license.cost` (Total cost) for a subscription = rights x unit cost x (days from start to end, both included) / 365. Microsoft 365 E7, 50 x 1,188 over a 366-day term = 59,562.739726..., stored as `59562.7397`.
   - `samp_license_metric_result.avg_price`, `total_spend`, `over_licensed_amount`, `true_up_cost`, `potential_savings` are derived from those costs, so they carry 4 decimals too (for the same E7 build: `avg_price 1191.2548`, `over_licensed_amount 20251.3315`; Copilot `true_up_cost 11551.5616`).
   - Hardware costs, contract costs (`monthly_cost`, `yearly_cost`, `cost_per_unit`) and rate-card expense splits can do the same whenever a division is involved.
2. What the screen shows is decided by **`glide.currency_price.use_all_fraction_digits`** (type boolean, global scope). Its description on the instance: "Allow entering/using the maximum allowed fraction digits in the platform for currency/price fields instead of the default for the currency (typically 2)."
   - `true`: all stored digits are shown (up to 4): `$59,562.7397`.
   - `false`: the currency's default digits are shown (2 for USD): `$59,562.74`.
3. Seen on two instances on 2026-11-30: the build target had `true` (record created 2016 with the instance's base image, never changed), the reference instance had `false`. So a demo instance can come either way; check it before every build.

## Steps: make the platform round to the nearest penny

Preflight, read-only:

1. Read the property: `sys_properties` where `name=glide.currency_price.use_all_fraction_digits`, field `value`.
2. `false` (or no record, which means the platform default `false`): nothing to do.
3. `true`: change it (next section) before the demo, with the instance owner's agreement, because it is an instance-wide setting.

Change, as a user would:

1. Sign in as an admin, type `sys_properties.list` in the filter navigator.
2. Filter Name = `glide.currency_price.use_all_fraction_digits`, open the record.
3. Set Value to `false`, Update. No cache flush or restart was needed for other properties; whether open forms need a reload to pick it up is `UNVERIFIED` (reload them).

Scripted, same change: `scripts/137-currency-display-two-decimals.mjs` (dry run by default; `DRY_RUN=0` updates only this property; idempotent; verify reads it back).

Verify on screen:

1. Open a cost field that has more than two stored decimals (a subscription entitlement's Total cost in the SAM workspace, or the License Position report's over-licensed and true-up amounts).
2. It must show two decimals, rounded half up at the third (59,562.7397 shows as 59,562.74).

## What the change does and does not do

- **Display and entry only.** The stored value keeps its 4 decimals (`alm_license.cost` stays `59562.7397`; REST reads still return it). Totals the platform computes later (reconciliation, savings) still use the stored values. So a column of rounded figures can differ from its rounded total by a cent; this is normal currency rounding, not a data error.
- **Entry is limited too.** With `false`, a user cannot type more than 2 decimals into a USD currency field. Demo unit costs are whole numbers or cents, so no build in this repo is affected.
- **Instance-wide.** Every currency and price field on every application changes. Tell the instance owner; on a shared instance someone may rely on 4-decimal unit prices (for example per-unit cloud rates).
- **Not covered (`UNVERIFIED`):** whether every Next Experience workspace component (SAM workspace cards, Asset Workspace tiles, Performance Analytics scores) honours the property. Check each screen the demo shows. A report or dashboard that aggregates currency may apply its own format.

## Traps

- **Do not round by writing the cost fields.** `alm_license.cost`, `samp_license_metric_result.*` and the reclamation savings are computed by the platform (form logic, reconciliation, candidate jobs). Writing a rounded value breaks the real-flow rule and is overwritten on the next reconciliation anyway.
- **Do not round the inputs to hide it.** A whole-number unit cost still gives fractions of a cent once the term is not exactly 365 days, so `unit_cost` changes do not solve it; only the display property does.
- **REST and scripts see 4 decimals whatever the property says.** A verify step that compares a script's expected cost with the stored value must compare with 4-decimal precision (or round both to 2) rather than expect the on-screen figure.
- **`glide.i18n.single_currency`** (and its `.code`) decide which currency code is shown, not how many decimals. Leave them alone for this.

## Related

- `SAM_Entitlement_Records.md`: how Total cost is computed from rights, unit cost and dates.
- `SAM_Reconciliation_Position_Chain.md`: the derived cost fields on a license metric result.
- `../use-cases/SAM_microsoft_copilot_e7.md`: the build where the 4-decimal costs were first reported.
- Instance-specific value and history: `../instance-notes/rlwap4_population_state.md` (section "Currency display").
