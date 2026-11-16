// 46-sam-properties: turns on the two SAM system properties that gate product behaviour a complete SAM demo needs.
//   com.snc.samp.generate.calculated.lifecycles  weekly job "SAM - Create Calculated Software Lifecycles" creates lifecycle dates for
//                                                products the content library has no end dates for (Adobe), so they reach the EOL views.
//   com.snc.samp.ire.datasource.integration      lets third-party (IRE) install feeds trigger the SAM scheduled jobs, the normal way
//                                                installs reach SAM from a discovery tool.
// Real flow: this is the Administration > Properties form (sys_properties.value); nothing the platform computes is written.
// Idempotent: a property already true is skipped. Run order: any time after 33.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/46-sam-properties.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Expected result: reference/tables/SAM_Overview_and_Administration.md (properties table)

import { DRY_RUN, counts, query, update, confirmInstance, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'sam-2026.10.28.1';
const PROPERTIES = [
  'com.snc.samp.generate.calculated.lifecycles',
  'com.snc.samp.ire.datasource.integration',
];

async function apply() {
  for (const name of PROPERTIES) {
    const rows = await query('sys_properties', `name=${name}`, ['sys_id', 'value'], 2);
    if (rows.length !== 1) { counts.failed++; console.log(`FAIL  ${name}: ${rows.length} rows found`); continue; }
    if (rows[0].value === 'true') { counts.skipped++; console.log(`skip  ${name}: already true`); continue; }
    if (DRY_RUN) { counts.updated++; console.log(`would set ${name}: ${rows[0].value} -> true`); continue; }
    await update('sys_properties', rows[0].sys_id, { value: 'true' });
    counts.updated++;
    console.log(`set   ${name}: ${rows[0].value} -> true (${BUILD_VERSION})`);
  }
}

async function verify() {
  if (DRY_RUN) return 'not run (dry run)';
  let ok = true;
  for (const name of PROPERTIES) {
    const rows = await query('sys_properties', `name=${name}`, ['value'], 2);
    const good = rows.length === 1 && rows[0].value === 'true';
    if (!good) ok = false;
    console.log(`${good ? 'OK  ' : 'FAIL'}  ${name} = ${rows[0]?.value}`);
  }
  return ok ? 'PASS' : 'FAIL (see above)';
}

await confirmInstance();
await apply();
printSummary(await verify());
