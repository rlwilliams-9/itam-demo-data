// 137-currency-display-two-decimals: make the platform show currency and price fields to the nearest penny.
// See reference/tables/ITAM_Common_Currency_Display.md.
//
// Sets the system property glide.currency_price.use_all_fraction_digits to false, so currency fields display (and accept)
// the currency's default fraction digits (2 for USD) instead of all 4 stored digits. Display only: no stored cost changes.
// This is an instance-wide setting change. The UI equivalent is System Properties (sys_properties.list) > the property >
// Value false > Update; the script makes the same single field update by REST. It creates no records, so there is nothing
// to source-tag; it never creates the property (no record means the platform default, false, already applies).
//
//   node scripts/137-currency-display-two-decimals.mjs                default: reads and prints the plan, writes nothing
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/137-currency-display-two-decimals.mjs
//   node scripts/137-currency-display-two-decimals.mjs --revert       plan to set it back to true (still needs DRY_RUN=0)

import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'currency-display-2026.11.30.1';
const PROPERTY = 'glide.currency_price.use_all_fraction_digits';
const WANT = process.argv.includes('--revert') ? 'true' : 'false';

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION} | ${PROPERTY} wanted: ${WANT}`);
  const rows = await query('sys_properties', `name=${PROPERTY}`, ['sys_id', 'value'], 2);
  const row = rows[0];

  if (!row) {
    console.log(`SKIP    ${PROPERTY} has no record: the platform default (false, two decimals) applies.`);
    counts.skipped++;
  } else if (row.value === WANT) {
    console.log(`SKIP    ${PROPERTY} is already ${WANT}.`);
    counts.skipped++;
  } else if (DRY_RUN) {
    console.log(`WOULD   set ${PROPERTY} from ${row.value} to ${WANT} (instance-wide display of every currency/price field).`);
    counts.updated++;
  } else {
    try {
      await update('sys_properties', row.sys_id, { value: WANT });
      console.log(`UPDATED ${PROPERTY}: ${row.value} -> ${WANT}`);
      counts.updated++;
    } catch (e) {
      console.log(`FAILED  ${PROPERTY}: ${e.message}`);
      counts.failed++;
    }
  }

  // Verify (read-only): the property reads back as wanted (no record counts as false).
  const after = (await query('sys_properties', `name=${PROPERTY}`, ['value'], 1))[0]?.value ?? 'false';
  const ok = after === WANT || (DRY_RUN && counts.failed === 0);
  printSummary(DRY_RUN ? `DRY RUN (current value ${after}; wanted ${WANT})` : ok ? `PASS (${PROPERTY}=${after})` : `FAIL (${PROPERTY}=${after}, wanted ${WANT})`);
  if (!ok) process.exitCode = 1;
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
