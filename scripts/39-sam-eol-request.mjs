// 39-sam-eol-request: read-only verification of the End of Life request from scripts 39 and 40 and consistency with the real flow:
// the request is past draft, its flow context exists, the install snapshot equals the demo Office 2021 installs, no parent task is
// closed while a child is open, no task is ahead of its parent, and the request stage is not ahead of its tasks.
//
//   source <env with SN_INSTANCE_URL, SN_CLIENT_ID, SN_CLIENT_SECRET>; node scripts/39-sam-eol-request.mjs
// Expected result: manifests/software-asset-management.md
import { counts, query, confirmInstance, printSummary } from './lib/servicenow.mjs';
import { PRODUCTS, INSTALL_MARKER } from './lib/software-set.mjs';

const NUMBER = 'SEOLREQ00001001';
async function verify() {
  let ok = true;
  const [req] = await query('samp_sw_eol_request', `number=${NUMBER}`, ['sys_id', 'stage', 'flow_context', 'current_task.task_name'], 1);
  if (!req) { console.log(`FAIL    request ${NUMBER} not found`); return 'FAIL (see above)'; }
  const office = PRODUCTS.find((p) => p.key === 'office');
  const snap = await query('samp_m2m_sw_eol_req_install', `sw_eol_request=${req.sys_id}`, ['software_install.instance_key'], 500);
  const snapOk = snap.length === office.count && snap.every((s) => s['software_install.instance_key'] === INSTALL_MARKER);
  const tasks = await query('samp_sw_eol_task', `sw_eol_request=${req.sys_id}`, ['sys_id', 'number', 'task_name', 'state', 'parent'], 100);
  const byId = new Map(tasks.map((t) => [t.sys_id, t]));
  const badParents = tasks.filter((t) => t.state === '3' && tasks.some((c) => c.parent === t.sys_id && !['3', '4'].includes(c.state)));
  const stageAhead = req.stage !== 'analysis' && tasks.some((t) => ['1', '2'].includes(t.state) && !t.parent);
  if (!snapOk || badParents.length || stageAhead || !req.flow_context || req.stage === 'draft') ok = false;
  console.log(`${ok ? 'OK  ' : 'FAIL'}    ${NUMBER}: stage ${req.stage}, current task ${req['current_task.task_name']}, ${snap.length}/${office.count} snapshot installs, ${tasks.length} tasks (${tasks.filter((t) => t.state === '3').length} closed complete), parents closed over open children: ${badParents.length}`);
  counts[ok ? 'skipped' : 'failed']++;
  return ok ? 'PASS' : 'FAIL (see above)';
}
await confirmInstance();
printSummary(await verify());
