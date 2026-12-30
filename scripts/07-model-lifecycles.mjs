// 07-model-lifecycles: writes Internal lifecycle rows (General availability, End of support, End of life) for the demo
// hardware models, on cmdb_hardware_model_lifecycle.
// Run order: after 01 (models exist) and after 05 (so library links are in place).
//
//   SN_INSTANCE_URL=... SN_CLIENT_ID=... SN_CLIENT_SECRET=... node scripts/07-model-lifecycles.mjs
//   add DRY_RUN=0 and ITAM_TARGET_HOST=<host> to write
//
// Date order of preference, per model and phase:
//   1. The Content Library (sn_hamp_lifecycle_definition) row for the model's normalized_model, when it has a date.
//   2. A rule from the vendor policy (see RULES), anchored on the library end-of-sale date if there is one,
//      otherwise on the GA date.
//   3. GA dates the library lacks come from GA_DATES: 'web' = found in a web search 2026-10-26, 'estimate' = invented
//      for the demo (not checked against the vendor).
// Each row's description carries the tag and the basis, e.g. source:itam-demo-data;build:...;basis:library.
// Publisher rows written by the HAM lifecycle job are never touched; Internal rows sit beside them.
// Only the three phases asked for are written; end_of_sale is used as an anchor but not stored.
// Tag field and natural key: reference/instance-notes/source_tag_convention.md
// Expected result: manifests/hardware-asset-management.md

import { DRY_RUN, counts, query, insert, update, confirmInstance, sourceTag, printSummary } from './lib/servicenow.mjs';

const BUILD_VERSION = 'ham-2026.12.30.1';
const MODEL_TABLE = 'cmdb_hardware_product_model';
const TABLE = 'cmdb_hardware_model_lifecycle';
const LIB_TABLE = 'sn_hamp_lifecycle_definition';
const TAG = sourceTag(BUILD_VERSION);
const TAG_FILTER = 'descriptionSTARTSWITHsource:itam-demo-data';
const PHASES = ['availability', 'end_of_support', 'end_of_life'];
// risk per phase follows the library's own rows (availability low, end of support high, end of life very high)
const RISK = { availability: 'low', end_of_support: 'high', end_of_life: 'very_high' };

// Vendor policy as read 2026-10-26 (see the lifecycle research notes in the manifest). Months.
//   saleMonths: GA -> end of sale. supportMonths: end of sale -> end of support. eolMonths: end of sale -> end of life.
const RULES = {
  pc:      { saleMonths: 24, supportMonths: 60, eolMonths: 72 },  // Dell, HP, Lenovo business PCs: about 5 years from sale, no published schedule
  apple:   { saleMonths: 18, supportMonths: 60, eolMonths: 84 },  // Apple: vintage 5 years, obsolete 7 years after sale ends
  server:  { saleMonths: 48, supportMonths: 36, eolMonths: 48 },  // Dell PowerEdge: about 7 years from GA to end of support
  cisco:   { saleMonths: 72, supportMonths: 60, eolMonths: 60 },  // Cisco: last day of support is 5 years after end of sale
  printer: { saleMonths: 36, supportMonths: 60, eolMonths: 72 },
};

// manufacturer + model_number is the natural key (same as 01). GA basis: 'web' or 'estimate'.
const GA_DATES = [
  { manufacturer: 'Dell Inc.',       model_number: 'LAT-7450',        rule: 'pc',      ga: '2024-02-01', basis: 'estimate' },
  { manufacturer: 'Dell Inc.',       model_number: 'OPT-7020-MFF',    rule: 'pc',      ga: '2024-07-01', basis: 'web' },       // reseller listing, not Dell
  { manufacturer: 'Apple',           model_number: 'MBP14-M4',        rule: 'apple',   ga: '2024-11-08', basis: 'web' },
  { manufacturer: 'Lenovo',          model_number: 'T14-G5',          rule: 'pc',      ga: '2024-04-22', basis: 'web' },       // Lenovo US webshop
  { manufacturer: 'Hewlett-Packard', model_number: 'EB-840-G11',      rule: 'pc',      ga: '2024-04-01', basis: 'estimate' },
  { manufacturer: 'Dell Inc.',       model_number: 'PE-R760',         rule: 'server',  ga: '2023-02-01', basis: 'web' },       // "available from February 2023"
  { manufacturer: 'Cisco',           model_number: 'C9300-48P',       rule: 'cisco',   ga: '2017-06-20', basis: 'library' },
  { manufacturer: 'Hewlett-Packard', model_number: 'M611DN',          rule: 'printer', ga: '2019-10-01', basis: 'estimate' },
  { manufacturer: 'Dell Inc.',       model_number: 'PC14250',         rule: 'pc',      ga: '2025-05-20', basis: 'estimate' },
  { manufacturer: 'Dell Inc.',       model_number: 'PC16250',         rule: 'pc',      ga: '2025-05-20', basis: 'estimate' },
  { manufacturer: 'Dell Inc.',       model_number: 'PW514260',        rule: 'pc',      ga: '2026-02-01', basis: 'estimate' },
  { manufacturer: 'Apple',           model_number: 'MBA13-M4',        rule: 'apple',   ga: '2025-03-12', basis: 'library' },
  { manufacturer: 'Apple',           model_number: 'MBA15-M4',        rule: 'apple',   ga: '2025-03-12', basis: 'library' },
  { manufacturer: 'Apple',           model_number: 'MBP16-M4',        rule: 'apple',   ga: '2024-11-08', basis: 'web' },
  { manufacturer: 'Apple',           model_number: 'MACMINI-M4',      rule: 'apple',   ga: '2024-11-08', basis: 'web' },
  { manufacturer: 'Cisco',           model_number: 'C9300X-48HX',     rule: 'cisco',   ga: '2022-08-01', basis: 'estimate' },
  { manufacturer: 'Cisco',           model_number: 'C9300X-48TX',     rule: 'cisco',   ga: '2022-08-01', basis: 'estimate' },
  { manufacturer: 'Cisco',           model_number: 'C9350-48HX',      rule: 'cisco',   ga: '2024-10-01', basis: 'estimate' },
  { manufacturer: 'Cisco',           model_number: 'C9350-48P',       rule: 'cisco',   ga: '2024-10-01', basis: 'estimate' },
  { manufacturer: 'Cisco',           model_number: 'C9610R',          rule: 'cisco',   ga: '2024-09-01', basis: 'estimate' },
  { manufacturer: 'Cisco',           model_number: 'CW9172I',         rule: 'cisco',   ga: '2024-06-01', basis: 'estimate' },
  { manufacturer: 'Cisco',           model_number: 'FPR4215-NGFW-K9', rule: 'cisco',   ga: '2024-04-01', basis: 'estimate' },
  { manufacturer: 'Dell Inc.',       model_number: 'LAT-7430',        rule: 'pc',      ga: '2022-04-01', basis: 'web' },       // announced for spring 2022; the day is an estimate
  { manufacturer: 'Dell Inc.',       model_number: 'OPT-7090-MFF',    rule: 'pc',      ga: '2021-05-11', basis: 'web' },       // announced May 2021; reseller and press pages, not Dell
];

const key = (m, n) => `${m}|${n}`;
const addMonths = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };

// Reads the models and the library, and returns one planned row per model and phase. Read-only.
async function plan() {
  const models = await query(MODEL_TABLE, 'descriptionSTARTSWITHsource:itam-demo-data',
    ['sys_id', 'model_number', 'manufacturer.name', 'normalized_model']);
  const byKey = new Map(models.map((m) => [key(m['manufacturer.name'], m.model_number), m]));
  const out = [];
  const problems = [];

  for (const g of GA_DATES) {
    const label = `${g.manufacturer} ${g.model_number}`;
    const model = byKey.get(key(g.manufacturer, g.model_number));
    if (!model) { problems.push(`${label}: no tagged model found (run 01 first)`); continue; }

    // library dates, only phases with a start date on an active row
    const lib = {};
    if (model.normalized_model) {
      const rows = await query(LIB_TABLE, `hw_product_model=${model.normalized_model}^active=true`, ['lifecycle_phase', 'start_date']);
      for (const r of rows) if (r.start_date) lib[r.lifecycle_phase] = r.start_date;
    }

    const rule = RULES[g.rule];
    const ga = lib.availability ?? g.ga;
    const gaBasis = lib.availability ? 'library' : g.basis;
    const saleEnd = lib.end_of_sale ?? addMonths(ga, rule.saleMonths);
    const saleBasis = lib.end_of_sale ? 'library end of sale' : 'GA date';
    const dates = {
      availability: { date: ga, basis: gaBasis },
      end_of_support: lib.end_of_support ? { date: lib.end_of_support, basis: 'library' } : { date: addMonths(saleEnd, rule.supportMonths), basis: `rule from ${saleBasis}` },
      end_of_life: lib.end_of_life ? { date: lib.end_of_life, basis: 'library' } : { date: addMonths(saleEnd, rule.eolMonths), basis: `rule from ${saleBasis}` },
    };
    for (const phase of PHASES) {
      out.push({ label, model: model.sys_id, phase, start_date: dates[phase].date, basis: dates[phase].basis, risk: RISK[phase] });
    }
  }
  return { rows: out, problems };
}

const describe = (p) => `${TAG};basis:${p.basis}`;
const basisOf = (description) => /;basis:(.*)$/s.exec(description)?.[1] ?? '';
const FIELDS = ['sys_id', 'model', 'lifecycle_phase', 'start_date', 'risk', 'description', 'lifecycle_type'];

async function build(rows, problems) {
  for (const p of problems) { counts.failed++; console.log(`FAIL    ${p}`); }
  const existing = await query(TABLE, `lifecycle_type=internal`, FIELDS);
  const byKey = new Map(existing.map((r) => [`${r.model}|${r.lifecycle_phase}`, r]));

  for (const p of rows) {
    const label = `${p.label} ${p.phase} ${p.start_date} (${p.basis})`;
    const fields = {
      model: p.model, lifecycle_type: 'internal', lifecycle_phase: p.phase, start_date: p.start_date,
      risk: p.risk, active: true, description: describe(p),
    };
    const found = byKey.get(`${p.model}|${p.phase}`);
    if (!found) {
      console.log(`${DRY_RUN ? 'WOULD CREATE' : 'CREATE'}  ${label}`);
      if (!DRY_RUN) {
        try { await insert(TABLE, fields); counts.created++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.created++;
    } else if (!found.description.startsWith('source:itam-demo-data')) {
      counts.skipped++;
      console.log(`SKIP    ${label}: an Internal row exists without the source tag (not demo data, left alone)`);
    } else if (found.start_date !== p.start_date || found.risk !== p.risk || basisOf(found.description) !== p.basis) {
      // An older build stamp alone is no reason to write: the stamp records the build that last changed the row.
      console.log(`${DRY_RUN ? 'WOULD UPDATE' : 'UPDATE'}  ${label}: was ${found.start_date || 'no date'}, risk ${found.risk || 'none'} (${basisOf(found.description) || 'no basis'})`);
      if (!DRY_RUN) {
        // `active` is left out: these rows are found whether or not they are active, and the Demo Builder's bridge refuses that field.
        const { active, ...changes } = fields;
        try { await update(TABLE, found.sys_id, changes); counts.updated++; } catch (e) { counts.failed++; console.log(`FAIL    ${label}: ${e.message}`); }
      } else counts.updated++;
    } else {
      counts.skipped++;
      console.log(`SKIP    ${label}: already current`);
    }
  }
}

// Read-only. Compares the tagged rows on the instance to the plan, and flags duplicates.
async function verify(rows) {
  const have = await query(TABLE, `lifecycle_type=internal^${TAG_FILTER}`, FIELDS);
  const map = new Map();
  const dupes = [];
  for (const r of have) {
    const k = `${r.model}|${r.lifecycle_phase}`;
    if (map.has(k)) dupes.push(k); else map.set(k, r);
  }
  const problems = [];
  for (const p of rows) {
    const r = map.get(`${p.model}|${p.phase}`);
    if (!r) problems.push(`missing: ${p.label} ${p.phase}`);
    else if (r.start_date !== p.start_date) problems.push(`${p.label} ${p.phase}: date ${r.start_date} (want ${p.start_date})`);
    else if (r.risk !== p.risk) problems.push(`${p.label} ${p.phase}: risk ${r.risk} (want ${p.risk})`);
  }
  const extra = have.length - rows.length + dupes.length;
  console.log(`\nVerify: ${have.length} tagged Internal rows on ${TABLE}, manifest expects ${rows.length}`);
  problems.forEach((p) => console.log(`  ${p}`));
  if (dupes.length) console.log(`  duplicates: ${dupes.join(', ')}`);
  if (extra > 0) console.log(`  ${extra} tagged row(s) not in the plan`);
  if (!problems.length && !dupes.length && extra <= 0) return DRY_RUN ? 'PASS (already built; nothing to do)' : 'PASS';
  return DRY_RUN ? `NOT YET BUILT (dry run; ${problems.length} to fix)` : 'FAIL';
}

try {
  await confirmInstance();
  const { rows, problems } = await plan();
  await build(rows, problems);
  const result = await verify(rows);
  printSummary(result);
  process.exitCode = counts.failed || result === 'FAIL' ? 1 : 0;
} catch (e) {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
}
