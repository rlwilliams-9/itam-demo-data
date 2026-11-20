// 69-unique-ci-names (server side): gives every hardware CI that shares its name with another CI of the same class a unique name,
// "<old generic name> - <serial number>" (for example "MacBook Pro 15\" - C02XY1234"), so a CI can be told apart in lists and pickers.
//
// Class rule (scope): only CIs whose class is cmdb_ci_hardware or a class that extends it (any depth), that have a linked asset,
// a name, and a name not starting "ITD-". Equivalent check query: table cmdb_ci_hardware,
// assetISNOTEMPTY^nameISNOTEMPTY^nameNOT LIKEITD-, grouped by sys_class_name and name.
//   In scope: computers and servers (all cmdb_ci_computer / cmdb_ci_server children), network gear, printers, UPS, storage (msd),
//   and the OT device classes (cmdb_ci_ot, cmdb_ci_ot_field_device, cmdb_ci_ot_control, cmdb_ci_ot_control_module,
//   cmdb_ci_ot_supervisory), which extend cmdb_ci_hardware.
//   Out of scope, although they can carry an asset: AI digital-asset CIs (cmdb_ci_function_ai and its children such as
//   cmdb_ci_ai_model_deployment, cmdb_ci_function_mcp; they extend cmdb_ci_vm_object), applications, services, databases,
//   racks, cmdb_ci_peripheral, cmdb_ci_ot_system_service (a service class), and software packages.
// The query runs on cmdb_ci_hardware; each row's class is also checked against the cmdb_ci_hardware extension list
// (TableUtils.getTableExtensions) and skipped if it is not in it. Rows the demo build named (ITD- prefix) are already unique.
// Only the CI name is written; the asset, serial and model are not touched. No inserts, no deletes.
// Background script, global scope, run through the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHUNIQNAME.
//
// Natural key: CI sys_id. Idempotent: once renamed a CI is no longer in a duplicate group, so a re-run finds nothing.
// Suffix: serial number; if missing or already used in the group, the asset tag; last resort, the last 6 characters of the sys_id.
// Bulk update: needs the user's explicit confirmation before DRY_RUN is set to false. ES5 only.
//
// DRY_RUN defaults to true: it only reads and logs. Set it to false to rename.

var DRY_RUN = true;
var BUILD_VERSION = 'ham-2026.11.17.1';
var ROOT_CLASS = 'cmdb_ci_hardware';
var counts = { updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('UNIQNAME ' + m); }

function hardwareClasses() {
  var set = {};
  set[ROOT_CLASS] = true;
  var ext = new TableUtils(ROOT_CLASS).getTableExtensions();
  for (var i = 0; i < ext.size(); i++) set[String(ext.get(i))] = true;
  return set;
}
var HW = hardwareClasses();

function groups() {
  var byKey = {};
  var outside = 0;
  var gr = new GlideRecord(ROOT_CLASS);
  gr.addNotNullQuery('asset');
  gr.addNotNullQuery('name');
  gr.addQuery('name', 'NOT LIKE', 'ITD-%');
  gr.query();
  while (gr.next()) {
    var cls = gr.getValue('sys_class_name');
    if (!HW[cls]) { outside++; continue; }
    var k = cls + '|' + gr.getValue('name');
    if (!byKey[k]) byKey[k] = [];
    byKey[k].push({ id: gr.getUniqueValue(), serial: gr.getValue('serial_number') || '', tag: gr.asset.asset_tag.toString(), name: gr.getValue('name') });
  }
  if (outside) log('note ' + outside + ' rows returned by ' + ROOT_CLASS + ' with a class outside its extension list were ignored');
  return byKey;
}

function nameTaken(name, cls) {
  var t = new GlideRecord(cls);
  t.addQuery('name', name);
  t.setLimit(1);
  t.query();
  return t.hasNext();
}

log('start DRY_RUN=' + DRY_RUN + ' build ' + BUILD_VERSION + ' scope ' + ROOT_CLASS + ' and children');
var byKey = groups();
var dupGroups = 0;
for (var key in byKey) {
  var rows = byKey[key];
  if (rows.length < 2) continue;
  dupGroups++;
  var cls = key.split('|')[0];
  var used = {};
  var done = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var suffix = r.serial;
    if (!suffix || used[suffix]) suffix = r.tag;
    if (!suffix || used[suffix]) suffix = r.id.substring(r.id.length - 6);
    used[suffix] = true;
    var newName = r.name + ' - ' + suffix;
    if (nameTaken(newName, cls)) { counts.skipped++; log('SKIP ' + r.id + ': "' + newName + '" already exists'); continue; }
    if (DRY_RUN) { counts.updated++; done++; if (done <= 3) log('WOULD RENAME [' + cls + '] "' + r.name + '" -> "' + newName + '"'); continue; }
    var ci = new GlideRecord(cls);
    if (!ci.get(r.id)) { counts.failed++; log('FAIL ' + r.id + ': not found'); continue; }
    ci.setValue('name', newName);
    if (ci.update()) { counts.updated++; done++; } else { counts.failed++; log('FAIL ' + r.id + ': ' + ci.getLastErrorMessage()); }
  }
  log('GROUP [' + cls + '] "' + rows[0].name + '": ' + rows.length + ' CIs, ' + done + ' ' + (DRY_RUN ? 'to rename' : 'renamed'));
}
log('summary groups ' + dupGroups + ' / ' + (DRY_RUN ? 'would update ' : 'updated ') + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);

// Verify (read-only): no hardware CI (cmdb_ci_hardware or a child) with an asset may still share a name with another of its class.
var left = 0;
var after = groups();
for (var k2 in after) { if (after[k2].length > 1) left++; }
log('verify duplicate hardware name groups remaining: ' + left + (DRY_RUN ? ' (dry run, expected unchanged)' : left === 0 ? ' PASS' : ' FAIL'));
