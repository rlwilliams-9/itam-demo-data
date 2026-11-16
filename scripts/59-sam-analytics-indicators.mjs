// 59-sam-analytics-indicators: READ-ONLY. Lists every Performance Analytics indicator collected by the SAM PA jobs, with the
// source table and condition taken from the indicator description (the platform writes "... using the table: <t> with the
// following conditions: ..." there), so the analytics tabs can be traced to tables. Writes nothing; DRY_RUN is irrelevant.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/59-sam-analytics-indicators.mjs [out.md]
//
// Result: reference/tables/SAM_Analytics_and_Dashboards.md ("Indicators and source tables")

import { writeFileSync } from 'node:fs';
import { query, confirmInstance } from './lib/servicenow.mjs';

const JOBS = {
  '91789cca43c84210fa2bcb9098b8f203': 'SAM - Software Estate Weekly Job',
  'ffc55a94dbfb22003fc57bfdae9619d9': 'SAM - Daily Job',
  '24e64a6d534103008235258beec58708': 'SAM - Data Collection',
  '682d9640ffd132101819ffffffffff70': 'CMDB success advisor data collection for SAM',
};
const FREQ = { 10: 'daily', 20: 'weekly', 30: 'monthly', 40: 'quarterly', 50: 'yearly' };

await confirmInstance();
const links = await query('pa_job_indicators', `jobIN${Object.keys(JOBS).join(',')}`, ['job', 'indicator'], 1000);
const byInd = new Map();
for (const l of links) {
  if (!byInd.has(l.indicator)) byInd.set(l.indicator, new Set());
  byInd.get(l.indicator).add(JOBS[l.job]);
}
const ids = [...byInd.keys()];
const rows = [];
for (let i = 0; i < ids.length; i += 40) {
  rows.push(...await query('pa_indicators', `sys_idIN${ids.slice(i, i + 40).join(',')}`,
    ['sys_id', 'name', 'description', 'frequency', 'active', 'scores_modified_at', 'sys_scope'], 100));
}
const out = rows.map((r) => {
  const d = (r.description || '').replace(/\n/g, ' ');
  const t = /using the table:\s*([a-z0-9_]+)/i.exec(d)?.[1] ?? '?';
  const c = /following conditions:\s*(.*)$/i.exec(d)?.[1]?.trim() || '';
  const kind = /count distinct/i.test(d) ? 'count distinct' : /\bsum\b/i.test(d) ? 'sum' : /is the count/i.test(d) ? 'count' : '?';
  return { name: r.name, jobs: [...byInd.get(r.sys_id)].join('; '), freq: FREQ[r.frequency] ?? r.frequency, table: t, kind, cond: c, last: r.scores_modified_at };
}).sort((a, b) => a.table.localeCompare(b.table) || a.name.localeCompare(b.name));

const md = ['| Indicator | Job | Freq | Table | Agg | Condition | Scores last modified |', '|---|---|---|---|---|---|---|',
  ...out.map((o) => `| ${o.name} | ${o.jobs} | ${o.freq} | ${o.table} | ${o.kind} | ${o.cond} | ${o.last} |`)].join('\n');
console.log(`links ${links.length}, indicators ${ids.length}, read ${rows.length}`);
const unknown = out.filter((o) => o.table === '?').length;
console.log(`table unknown for ${unknown}`);
if (process.argv[2]) writeFileSync(process.argv[2], md + '\n');
else console.log(md);
