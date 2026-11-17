// The demo software install set, shared by the SAM scripts so they read one definition.
// Pure data and arithmetic: no instance access, nothing random. Expected result: manifests/software-asset-management.md
//
// Each product is what a discovery feed would report (raw publisher, display name, version). Nothing here names a
// normalized product, model or license position: the platform derives those (reference/flows/SAM_flows.md,
// reference/instance-notes/rlwap4_sam_baseline.md).

// Host groups. 'itd-computers' = tagged HAM CIs (script 03) that are In use and assigned to a person.
// 'itd-servers' = tagged HAM servers. 'base-mac' = existing base-data Mac computers (asset tags below, picked once on
// 2026-10-27 as every 7th In-use assigned Mac, so a later change to the base data does not move the set), or the
// fallback rule (BASE_MAC_FALLBACK) on an instance where none of those tags exists.
export const BASE_MAC_TAGS = [
  'P1000240', 'P1000396', 'P1000403', 'P1000410', 'P1000417', 'P1000477', 'P1000484', 'P1000491', 'P1000498', 'P1000505',
  'P1000512', 'P1000519', 'P1000526', 'P1000533', 'P1000540', 'P1000547', 'P1000554', 'P1000561', 'P1000568', 'P1000575',
  'P1000582', 'P1000589', 'P1000596', 'P1000603', 'P1000610', 'P1000617', 'P1000624', 'P1000631', 'P1000638', 'P1000645',
  'P1000652', 'P1000659', 'P1000666', 'P1000673', 'P1000680', 'P1000687', 'P1000694', 'P1000701', 'P1000708', 'P1000715',
  'P1000722', 'P1000729', 'P1000736', 'P1000743', 'P1000750', 'P1000757', 'P1000764', 'P1000771', 'P1000778', 'P1000785',
  'P1000792', 'P1000799', 'P1000806', 'P1000813', 'P1000820', 'P1000827', 'P1000834', 'P1000841', 'P1000848', 'P1000855',
];

// Host rule for 'base-mac'. 'tags' = BASE_MAC_TAGS above, used whenever at least one of them is found (rlwap4: all 60).
// 'fallback' = used only when none is found (an instance without the rlwap4 base data): In-use, assigned cmdb_ci_computer
// rows that are not demo CIs (comments not starting with the source tag), the tiers in order, each by name then sys_id,
// up to `limit` hosts. In fallback mode a product's hosts that already have its tagged install come first, so re-runs stay
// on the same hosts. Keep in step with FALLBACK_TIERS and fallbackHosts() in scripts/30-sam-installs.server.js.
export const BASE_MAC_FALLBACK = {
  limit: BASE_MAC_TAGS.length,
  excludeCommentsPrefix: 'source:itam-demo-data',
  order: ['name', 'sys_id'],
  tiers: [
    { why: 'apple', query: 'install_status=1^assigned_toISNOTEMPTY^sys_class_name=cmdb_ci_computer^manufacturer.nameSTARTSWITHApple^ORmodel_id.manufacturer.nameSTARTSWITHApple' },
    { why: 'other', query: 'install_status=1^assigned_toISNOTEMPTY^sys_class_name=cmdb_ci_computer' },
  ],
};

// Marker in cmdb_sam_sw_install.instance_key (the table has no free-text tag field). Constant on purpose: it is part of
// the install's identity, so it must not change with the build stamp.
export const INSTALL_MARKER = 'source:itam-demo-data';

// staleFrom: hosts with index >= staleFrom (in host order) were last used staleDays ago or more; the rest within 30 days.
export const PRODUCTS = [
  { key: 'office',  hostGroup: 'itd-computers', count: 16, publisher: 'Microsoft Corporation', display_name: 'Microsoft Office Professional Plus 2021', version: '16.0.14332.20255', staleFrom: 99, staleDays: 0 },
  { key: 'visio',   hostGroup: 'itd-computers', count: 6,  publisher: 'Microsoft Corporation', display_name: 'Microsoft Visio Professional 2021',        version: '16.0.14332.20255', staleFrom: 4,  staleDays: 150 },
  { key: 'project', hostGroup: 'itd-computers', count: 4,  publisher: 'Microsoft Corporation', display_name: 'Microsoft Project Professional 2021',      version: '16.0.14332.20255', staleFrom: 3,  staleDays: 130 },
  { key: 'acrobat', hostGroup: 'base-mac',      count: 40, publisher: 'Adobe Inc.',            display_name: 'Adobe Acrobat Pro DC',                     version: '24.002.20736',     staleFrom: 28, staleDays: 120 },
  { key: 'photoshop', hostGroup: 'base-mac',    count: 20, publisher: 'Adobe Inc.',            display_name: 'Adobe Photoshop 2025',                     version: '26.0.0',           staleFrom: 14, staleDays: 100 },
];

const today = () => new Date().toISOString().slice(0, 10);
export const daysAgo = (n) => { const t = new Date(`${today()}T00:00:00Z`); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };

// One planned install per (product, host index). Dates are offsets from the run date, set at creation only.
export function planFor(product, hostCount = product.count) {
  const out = [];
  for (let i = 0; i < Math.min(hostCount, product.count); i++) {
    const stale = i >= product.staleFrom;
    out.push({
      key: product.key, hostIndex: i,
      install_date: `${daysAgo(60 + ((i * 17) % 300))} 09:00:00`,
      last_scanned: daysAgo(1 + (i % 3)),
      last_used: daysAgo(stale ? product.staleDays + ((i * 7) % 40) : 1 + ((i * 3) % 28)),
    });
  }
  return out;
}
