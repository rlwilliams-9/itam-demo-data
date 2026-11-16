// 03-hardware-cis: links each demo hardware asset to a CI named ITD-<type>-<seq6> and tags it.
// Run order: after 02. Inserting an asset makes the platform create a CI named after the model (rule
// "Create CI on insert"); this script adopts that CI, renames and tags it. It creates a CI only for an asset
// that has none. A CI is adopted only through the link from a tagged asset, never by name or serial alone.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/03-hardware-cis.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag field and natural key: reference/instance-notes/source_tag_convention.md
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';
import { buildAssetSet, sourceFilter } from './lib/hardware-set.mjs';

const BUILD_VERSION = 'ham-2026.10.27.4';
const TAG = sourceTag(BUILD_VERSION);
const SOURCE_PREFIX = 'source:itam-demo-data';
const ASSETS = buildAssetSet();
const CI_READ = ['sys_id', 'name', 'asset', 'comments', 'serial_number', 'model_id', 'install_status', 'sys_class_name'];

async function build() {
  const assets = new Map((await query('alm_hardware', sourceFilter,
    ['sys_id', 'serial_number', 'ci', 'model', 'location', 'assigned_to', 'install_status'], 2000)).map((r) => [r.serial_number, r]));

  for (const a of ASSETS) {
    const label = `${a.ci_name} (${a.asset_tag})`;
    const asset = assets.get(a.serial_number);
    if (!asset) {
      // A dry run before 02 has been run for real cannot see the assets; that is expected, not a failure.
      if (DRY_RUN) { counts.skipped++; console.log(`SKIP    ${label}: asset not built yet (run 02 first)`); }
      else { counts.failed++; console.log(`FAIL    ${label}: tagged asset ${a.serial_number} not found (run 02 first)`); }
      continue;
    }

    const fields = { name: a.ci_name, asset: asset.sys_id, serial_number: a.serial_number, model_id: asset.model, comments: TAG, install_status: asset.install_status };
    let found;
    if (asset.ci) {
      [found] = await query('cmdb_ci', `sys_id=${asset.ci}`, CI_READ);
      if (found && found.asset !== asset.sys_id) {
        counts.failed++;
        console.log(`FAIL    ${label}: CI ${found.name} is linked from the asset but points to a different asset`);
        continue;
      }
    } else {
      [found] = await query('cmdb_ci', `name=${a.ci_name}`, CI_READ);
      if (found && !found.comments.startsWith(SOURCE_PREFIX)) {
        counts.skipped++;
        console.log(`SKIP    ${label}: a CI with this name exists without the source tag (not demo data, left alone)`);
        continue;
      }
    }

    if (!found) {
      console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label} [${a.ciClass}] and link to asset`);
      if (!DRY_RUN) {
        try {
          const ci = await insert(a.ciClass, { ...fields, location: asset.location, ...(a.isComputer && asset.assigned_to ? { assigned_to: asset.assigned_to } : {}) });
          await update('alm_hardware', asset.sys_id, { ci: ci.sys_id });
          counts.created++;
        } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.created++;
    } else if (['name', 'asset', 'serial_number', 'model_id', 'comments', 'install_status'].some((k) => found[k] !== fields[k])) {
      console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${label}: ${found.name} -> ${a.ci_name}`);
      if (!DRY_RUN) {
        try {
          await update('cmdb_ci', found.sys_id, fields);
          if (asset.ci !== found.sys_id) await update('alm_hardware', asset.sys_id, { ci: found.sys_id });
          counts.updated++;
        } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.updated++;
    } else {
      counts.skipped++;
      console.log(`SKIP    ${label}: already current`);
    }
  }
}

// Read-only. Checks every tagged asset has exactly one CI, linked both ways, named and tagged as the manifest says.
async function verify() {
  const assets = await query('alm_hardware', sourceFilter, ['sys_id', 'serial_number', 'ci'], 2000);
  const ids = assets.map((r) => r.sys_id);
  const cis = ids.length ? await query('cmdb_ci', `assetIN${ids.join(',')}`, ['sys_id', 'name', 'asset', 'comments', 'sys_class_name'], 2000) : [];
  const ciByAsset = new Map();
  for (const c of cis) ciByAsset.set(c.asset, [...(ciByAsset.get(c.asset) ?? []), c]);

  const problems = [];
  for (const a of ASSETS) {
    const asset = assets.find((r) => r.serial_number === a.serial_number);
    const list = asset ? ciByAsset.get(asset.sys_id) ?? [] : [];
    if (!asset) problems.push(`${a.asset_tag}: asset missing`);
    else if (list.length !== 1) problems.push(`${a.asset_tag}: ${list.length} CIs point to the asset`);
    else if (asset.ci !== list[0].sys_id) problems.push(`${a.asset_tag}: asset.ci does not point back to its CI`);
    else if (list[0].name !== a.ci_name) problems.push(`${a.asset_tag}: CI named ${list[0].name}, want ${a.ci_name}`);
    else if (!list[0].comments.startsWith(SOURCE_PREFIX)) problems.push(`${a.asset_tag}: CI not tagged`);
    else if (list[0].sys_class_name !== a.ciClass) problems.push(`${a.asset_tag}: CI class ${list[0].sys_class_name}, want ${a.ciClass}`);
    else if (!list[0].comments.includes(`build:${BUILD_VERSION}`)) problems.push(`${a.asset_tag}: CI carries a different build stamp`);
  }
  console.log(`\nVerify: ${cis.length} CIs linked to ${assets.length} tagged assets, manifest expects ${ASSETS.length} of each`);
  problems.forEach((p) => console.log(`  ${p}`));
  if (!problems.length) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${problems.length} not as expected)` : 'FAIL';
}

try {
  await confirmInstance();
  await build();
  const result = await verify();
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
