// 01-hardware-models: creates the demo hardware product models (cmdb_hardware_product_model).
// Run order: first. Hardware assets (02+) reference these models.
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/01-hardware-models.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Tag field and natural key: reference/instance-notes/source_tag_convention.md
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'ham-2026.12.30.1';
const TABLE = 'cmdb_hardware_product_model';
const TAG = sourceTag(BUILD_VERSION);
const USEFUL_LIFE_MONTHS = 36; // cmdb_hardware_product_model.useful_life, in months
const TAG_FILTER = 'descriptionSTARTSWITHsource:itam-demo-data';
// build .1 wrote 'source=...' and the HTML field stored it escaped; recognised so those rows are updated, not skipped
const LEGACY_TAG_PREFIX = 'source&#61;itam-demo-data';

// manufacturer and category are looked up by name at run time; no sys_ids are hard-coded.
const MODELS = [
  { manufacturer: 'Dell Inc.',        name: 'Latitude 7450',               model_number: 'LAT-7450',     category: 'Computer',    short_description: 'Dell Latitude 7450 14-inch business laptop' },
  { manufacturer: 'Dell Inc.',        name: 'OptiPlex Micro 7020',         model_number: 'OPT-7020-MFF', category: 'Computer',    short_description: 'Dell OptiPlex Micro 7020 small form factor desktop' },
  { manufacturer: 'Apple',            name: 'MacBook Pro 14-inch (M4)',    model_number: 'MBP14-M4',     category: 'Computer',    short_description: 'Apple MacBook Pro 14-inch laptop, M4' },
  { manufacturer: 'Lenovo',           name: 'ThinkPad T14 Gen 5',          model_number: 'T14-G5',       category: 'Computer',    short_description: 'Lenovo ThinkPad T14 Gen 5 14-inch business laptop' },
  { manufacturer: 'Hewlett-Packard',  name: 'EliteBook 840 G11',           model_number: 'EB-840-G11',   category: 'Computer',    short_description: 'HP EliteBook 840 G11 14-inch business laptop' },
  { manufacturer: 'Dell Inc.',        name: 'PowerEdge R760',              model_number: 'PE-R760',      category: 'Server',      short_description: 'Dell PowerEdge R760 2U rack server' },
  { manufacturer: 'Cisco',            name: 'Catalyst 9300-48P',           model_number: 'C9300-48P',    category: 'Network Gear', short_description: 'Cisco Catalyst 9300 48-port PoE+ access switch' },
  { manufacturer: 'Hewlett-Packard',  name: 'LaserJet Enterprise M611dn',  model_number: 'M611DN',       category: 'Printer',     short_description: 'HP LaserJet Enterprise M611dn monochrome printer' },
  // Added in .4 from manufacturer pages checked 2026-10-22. Model numbers are short codes; vendor identifiers are in the descriptions.
  { manufacturer: 'Dell Inc.',        name: 'Dell Pro 14',                 model_number: 'PC14250',      category: 'Computer',    short_description: 'Dell Pro 14 business laptop, Intel Core Ultra (model PC14250)' },
  { manufacturer: 'Dell Inc.',        name: 'Dell Pro 16',                 model_number: 'PC16250',      category: 'Computer',    short_description: 'Dell Pro 16 business laptop (model PC16250)' },
  { manufacturer: 'Dell Inc.',        name: 'Dell Pro Precision 5 14S',    model_number: 'PW514260',     category: 'Computer',    short_description: 'Dell Pro Precision 5 Series 14S mobile workstation (model PW514260)' },
  { manufacturer: 'Apple',            name: 'MacBook Air 13-inch (M4)',    model_number: 'MBA13-M4',     category: 'Computer',    short_description: 'Apple MacBook Air 13-inch laptop, M4, 2025 (identifier Mac16,12)' },
  { manufacturer: 'Apple',            name: 'MacBook Air 15-inch (M4)',    model_number: 'MBA15-M4',     category: 'Computer',    short_description: 'Apple MacBook Air 15-inch laptop, M4, 2025 (identifier Mac16,13)' },
  { manufacturer: 'Apple',            name: 'MacBook Pro 16-inch (M4)',    model_number: 'MBP16-M4',     category: 'Computer',    short_description: 'Apple MacBook Pro 16-inch laptop, M4 Pro/Max, 2024 (identifiers Mac16,5 and Mac16,7)' },
  { manufacturer: 'Apple',            name: 'Mac mini (M4)',               model_number: 'MACMINI-M4',   category: 'Computer',    short_description: 'Apple Mac mini desktop, M4/M4 Pro, 2024 (identifiers Mac16,10 and Mac16,11)' },
  { manufacturer: 'Cisco',            name: 'Catalyst 9300X-48HX',         model_number: 'C9300X-48HX',  category: 'Network Gear', short_description: 'Cisco Catalyst 9300X 48-port 10G multigigabit UPOE+ access switch' },
  { manufacturer: 'Cisco',            name: 'Catalyst 9300X-48TX',         model_number: 'C9300X-48TX',  category: 'Network Gear', short_description: 'Cisco Catalyst 9300X 48-port 10G multigigabit data access switch' },
  { manufacturer: 'Cisco',            name: 'C9350-48HX Smart Switch',     model_number: 'C9350-48HX',   category: 'Network Gear', short_description: 'Cisco C9350 Series 48-port multigigabit UPOE+ smart switch' },
  { manufacturer: 'Cisco',            name: 'C9350-48P Smart Switch',      model_number: 'C9350-48P',    category: 'Network Gear', short_description: 'Cisco C9350 Series 48-port 1G PoE+ smart switch' },
  { manufacturer: 'Cisco',            name: 'Catalyst 9610R Chassis',      model_number: 'C9610R',       category: 'Network Gear', short_description: 'Cisco Catalyst 9610 Series 10-slot modular core/aggregation chassis' },
  { manufacturer: 'Cisco',            name: 'CW9172I Wi-Fi 7 Access Point', model_number: 'CW9172I',     category: 'Network Gear', short_description: 'Cisco CW9172I Wi-Fi 7 tri-radio indoor access point' },
  { manufacturer: 'Cisco',            name: 'Secure Firewall 4215',        model_number: 'FPR4215-NGFW-K9', category: 'Network Gear', short_description: 'Cisco Secure Firewall 4215 next-generation firewall, 65 Gbps' },
  // Added 2026-12-30 for the standard demo set: older models, so a refresh and a disposal start from a device that is really old.
  { manufacturer: 'Dell Inc.',        name: 'Latitude 7430',               model_number: 'LAT-7430',     category: 'Computer',    short_description: 'Dell Latitude 7430 14-inch business laptop, 2022' },
  { manufacturer: 'Dell Inc.',        name: 'OptiPlex 7090 Micro',         model_number: 'OPT-7090-MFF', category: 'Computer',    short_description: 'Dell OptiPlex 7090 Micro small form factor desktop, 2021' },
];

// What differs from the plan, as "field old -> new" for the log. A row that only carries an older build stamp is left as it is: the stamp
// records the build that last changed the row.
const differences = (found, m, cat) => [
  ['name', found.name, m.name],
  ['short description', found.short_description, m.short_description],
  ['category', found['cmdb_model_category.name'], m.category, found.cmdb_model_category !== cat],
  ['useful life', found.useful_life, String(USEFUL_LIFE_MONTHS)],
  ['source tag', 'old form', 'current form', found.description.startsWith(LEGACY_TAG_PREFIX)],
].filter(([, was, want, differs]) => differs ?? was !== want).map(([field, was, want]) => `${field} "${was}" -> "${want}"`);

const byName = async (table, names, extra = '') => {
  const rows = await query(table, `nameIN${[...new Set(names)].join(',')}${extra}`, ['sys_id', 'name']);
  return new Map(rows.map((r) => [r.name, r.sys_id]));
};

async function build() {
  const manufacturers = await byName('core_company', MODELS.map((m) => m.manufacturer), '^manufacturer=true');
  const categories = await byName('cmdb_model_category', MODELS.map((m) => m.category));

  for (const m of MODELS) {
    const label = `${m.manufacturer} ${m.name} (${m.model_number})`;
    const mfr = manufacturers.get(m.manufacturer);
    const cat = categories.get(m.category);
    if (!mfr || !cat) {
      counts.failed++;
      console.log(`FAIL    ${label}: ${!mfr ? `manufacturer "${m.manufacturer}" not found` : `category "${m.category}" not found`}`);
      continue;
    }

    const [found] = await query(TABLE, `manufacturer=${mfr}^model_number=${m.model_number}`,
      ['sys_id', 'name', 'short_description', 'description', 'cmdb_model_category', 'cmdb_model_category.name', 'useful_life']);
    const diff = found ? differences(found, m, cat) : [];

    const fields = {
      name: m.name,
      manufacturer: mfr,
      model_number: m.model_number,
      cmdb_model_category: cat,
      short_description: m.short_description,
      description: TAG,
      useful_life: USEFUL_LIFE_MONTHS,
    };

    if (!found) {
      console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label}`);
      if (!DRY_RUN) {
        try { await insert(TABLE, fields); counts.created++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.created++;
    } else if (!found.description.startsWith('source:itam-demo-data') && !found.description.startsWith(LEGACY_TAG_PREFIX)) {
      counts.skipped++;
      console.log(`SKIP    ${label}: exists without the source tag (not demo data, left alone)`);
    } else if (diff.length) {
      console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${label}: ${diff.join('; ')}`);
      if (!DRY_RUN) {
        try { await update(TABLE, found.sys_id, fields); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.updated++;
    } else {
      counts.skipped++;
      console.log(`SKIP    ${label}: already current`);
    }
  }
}

// Read-only. Compares tagged rows on the instance to the manifest (MODELS).
async function verify() {
  const rows = await query(TABLE, TAG_FILTER, ['name', 'model_number', 'manufacturer.name', 'description']);
  const have = new Set(rows.map((r) => `${r['manufacturer.name']}|${r.model_number}`));
  const want = new Set(MODELS.map((m) => `${m.manufacturer}|${m.model_number}`));
  const missing = [...want].filter((k) => !have.has(k));
  const extra = [...have].filter((k) => !want.has(k));
  const otherBuild = rows.filter((r) => !r.description.includes(`build:${BUILD_VERSION}`)).length;
  console.log(`\nVerify: ${rows.length} tagged rows on ${TABLE}, manifest expects ${MODELS.length}`);
  if (missing.length) console.log(`  missing: ${missing.join(', ')}`);
  if (extra.length) console.log(`  not in manifest: ${extra.join(', ')}`);
  if (otherBuild) console.log(`  ${otherBuild} row(s) carry an earlier build stamp (nothing about them has changed since)`);
  if (!missing.length && !extra.length) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${missing.length} missing, ${extra.length} extra)` : 'FAIL';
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
