// The demo hardware asset set, shared by 02 (assets) and 03 (CI links) so both read one definition.
// Pure data and arithmetic: no instance access, nothing random. Seq numbers are never renumbered
// (reference/instance-notes/source_tag_convention.md). Expected result: manifests/hardware-asset-management.md

export const STOCKROOM = 'Southern California Warehouse';
export const SUPPLY_STOCKROOM = 'San Diego South Warehouse'; // the stock rules restock from here (script 12)

// One run per model, in manifest order. Seq is assigned across runs. ciClass comes from cmdb_model_category.cmdb_ci_class.
const PLAN = [
  { manufacturer: 'Dell Inc.',       model_number: 'LAT-7450',     code: 'LT', ciClass: 'cmdb_ci_computer', n: 8, cost: 1650,  warrantyYears: 3 },
  { manufacturer: 'Dell Inc.',       model_number: 'OPT-7020-MFF', code: 'DT', ciClass: 'cmdb_ci_computer', n: 4, cost: 980,   warrantyYears: 3 },
  { manufacturer: 'Apple',           model_number: 'MBP14-M4',     code: 'LT', ciClass: 'cmdb_ci_computer', n: 6, cost: 2199,  warrantyYears: 3 },
  { manufacturer: 'Lenovo',          model_number: 'T14-G5',       code: 'LT', ciClass: 'cmdb_ci_computer', n: 6, cost: 1580,  warrantyYears: 3 },
  { manufacturer: 'Hewlett-Packard', model_number: 'EB-840-G11',   code: 'LT', ciClass: 'cmdb_ci_computer', n: 6, cost: 1490,  warrantyYears: 3 },
  { manufacturer: 'Dell Inc.',       model_number: 'PE-R760',      code: 'SV', ciClass: 'cmdb_ci_server',   n: 4, cost: 12400, warrantyYears: 5 },
  { manufacturer: 'Cisco',           model_number: 'C9300-48P',    code: 'NW', ciClass: 'cmdb_ci_netgear',  n: 3, cost: 6900,  warrantyYears: 5 },
  { manufacturer: 'Hewlett-Packard', model_number: 'M611DN',       code: 'PR', ciClass: 'cmdb_ci_printer',  n: 3, cost: 720,   warrantyYears: 3 },
  // Stockroom stock (seq 41-70, appended 2026-10-27): every asset in the run is In stock, available, in the named stockroom,
  // with a purchase date relative to the run date (purchasedDaysAgo, then 3 days apart, set at creation only so a re-run never moves it), so the stockroom workspace Inventory insights has demo models to show. Costs match script 06.
  { manufacturer: 'Dell Inc.',       model_number: 'PC14250',      code: 'LT', ciClass: 'cmdb_ci_computer', n: 8, cost: 1400,  warrantyYears: 3, stockroom: STOCKROOM, purchasedDaysAgo: 90 },
  { manufacturer: 'Apple',           model_number: 'MBA13-M4',     code: 'LT', ciClass: 'cmdb_ci_computer', n: 6, cost: 1200,  warrantyYears: 3, stockroom: STOCKROOM, purchasedDaysAgo: 80 },
  { manufacturer: 'Apple',           model_number: 'MACMINI-M4',   code: 'DT', ciClass: 'cmdb_ci_computer', n: 6, cost: 800,   warrantyYears: 3, stockroom: STOCKROOM, purchasedDaysAgo: 70 },
  { manufacturer: 'Dell Inc.',       model_number: 'LAT-7450',     code: 'LT', ciClass: 'cmdb_ci_computer', n: 6, cost: 1650,  warrantyYears: 3, stockroom: STOCKROOM, purchasedDaysAgo: 55 },
  { manufacturer: 'Cisco',           model_number: 'CW9172I',      code: 'NW', ciClass: 'cmdb_ci_netgear',  n: 4, cost: 1100,  warrantyYears: 5, stockroom: STOCKROOM, purchasedDaysAgo: 45 },
  // Supply stockroom stock (seq 71-84, appended 2026-10-27): the units a restock transfer to the warehouse above would move.
  { manufacturer: 'Apple',           model_number: 'MACMINI-M4',   code: 'DT', ciClass: 'cmdb_ci_computer', n: 8, cost: 800,   warrantyYears: 3, stockroom: SUPPLY_STOCKROOM, purchasedDaysAgo: 40 },
  { manufacturer: 'Cisco',           model_number: 'CW9172I',      code: 'NW', ciClass: 'cmdb_ci_netgear',  n: 6, cost: 1100,  warrantyYears: 5, stockroom: SUPPLY_STOCKROOM, purchasedDaysAgo: 35 },
];

// install_status values are the alm_asset choices verified on rlwap4: 1 In use, 6 In stock, 7 Retired.
// substatus dependent values verified: defective -> 6, pending_disposal -> 7. The platform defaults an In stock
// asset to 'available' on insert (seen on the first live run), so that is the expected value, not blank.
const IN_STOCK_SEQS = new Set([10, 20, 30, 40]);
const RETIRED_SEQS = new Set([5, 15, 25, 35]);
const DEFECTIVE_SEQ = 20;

const today = () => new Date().toISOString().slice(0, 10);
const pad6 = (n) => String(n).padStart(6, '0');
const addDays = (iso, d) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };
const addYears = (iso, y) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCFullYear(t.getUTCFullYear() + y); return t.toISOString().slice(0, 10); };

export const sourceFilter = 'commentsSTARTSWITHsource:itam-demo-data';

export function buildAssetSet() {
  const out = [];
  let seq = 0;
  for (const p of PLAN) {
    for (let i = 0; i < p.n; i++) {
      seq++;
      const state = IN_STOCK_SEQS.has(seq) || p.stockroom ? 6 : RETIRED_SEQS.has(seq) ? 7 : 1;
      const purchase_date = p.purchasedDaysAgo != null ? addDays(today(), -p.purchasedDaysAgo + i * 3) : addDays('2023-01-15', seq * 23);
      out.push({
        seq,
        asset_tag: `ITD-HW-${pad6(seq)}`,
        ci_name: `ITD-${p.code}-${pad6(seq)}`,
        serial_number: `ITD${p.code}${pad6(seq)}`,
        manufacturer: p.manufacturer,
        model_number: p.model_number,
        ciClass: p.ciClass,
        isComputer: p.ciClass === 'cmdb_ci_computer',
        stockroomName: p.stockroom ?? null,
        relativeDates: p.purchasedDaysAgo != null,
        install_status: String(state),
        substatus: state === 7 ? 'pending_disposal' : seq === DEFECTIVE_SEQ ? 'defective' : state === 6 ? 'available' : '',
        cost: p.cost,
        purchase_date,
        warranty_expiration: addYears(purchase_date, p.warrantyYears),
      });
    }
  }
  return out;
}
