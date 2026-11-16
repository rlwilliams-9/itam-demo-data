// 41-sam-winserver-hosts (server side): the host/VM estate the Microsoft Windows Server reconciliation needs, in two scenarios.
//   SCENARIO 'default': one physical Windows host (cmdb_ci_win_server, virtual=false) and four Windows VMs linked to it. No cluster.
//     This is the path of the DEFAULT adapter (samp_va_dbview_details order 10000).
//   SCENARIO 'vmware': a vCenter, one cluster, three ESX hosts and six VMs (cmdb_ci_vmware_instance). Shows VM mobility: licensing is
//     evaluated across the cluster, not per host. This is the VMware adapter (order 100).
// Run order: first Windows Server script, after 40. Next (not written yet): software models (via the platform class, as script 31),
// Windows Server licenses with Per Core metrics (as script 32), reconciliation (as script 33).
// Spec of the model: reference/tables/SAM_Windows_Server_Licensing.md sections 3 and 4.
//
// Real flow: the CIs, the `Virtualizes` / `Members` relations and the raw Windows Server installs are the inputs a discovery run
// writes (CI inputs). Nothing computed is written: no discovery model, normalized product, software model, license position or
// infrastructure report row. The platform derives those when the install rules fire and when reconciliation runs.
// Why server side: installs (cmdb_sam_sw_install) deny every write to users (see script 30); CIs and relations are written here too so
// one run builds one scenario, in system context like the discovery feed they stand in for.
//
// Background script via the MCP SN-Execute-Background-Script tool. Output: syslog, messageSTARTSWITHSAMWSHOST.
// DRY_RUN defaults to true (reads only; logs what would be created, updated or skipped). Set it to false to write, only on rlwap4 and
// only when the user has said so. SCENARIOS selects which scenario(s) to run. Re-running is safe: every record is found by name
// (CIs), parent+child+type (relations) or host+display name+version+marker (installs) and skipped.
//
// Expected result: manifests/software-asset-management.md (section Windows Server)

var DRY_RUN = true;
var SCENARIOS = ['default', 'vmware'];
var BUILD_VERSION = 'sam-2026.10.28.1';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var SOURCE_PREFIX = 'source:itam-demo-data';
var MARKER = 'source:itam-demo-data';
var REL_VIRTUALIZES = 'd93304fb0a0a0b78006081a72ef08444'; // Virtualized by::Virtualizes (parent VM, child host)
var REL_MEMBERS = '55c913d3c0a8010e012d1563182d6050';     // Members::Member of (parent cluster, child host)
var OS_VERSION = '10.0.20348'; // Windows Server 2022

// cpu_count = processors (sockets), cpu_core_count = cores per processor on cmdb_ci_computer (meaning UNVERIFIED: labels did not resolve in the 2026-10-28 dry run).
// VMware VM CIs (cmdb_ci_vmware_instance) have no cpu_count/cpu_core_count/ram/virtual fields, only `memory`; `vcpu` below is documentation only.
// Where the VMware adapter reads VM cores from is UNVERIFIED; the first live run of this scenario answers it (check samp_ms_infra_lic_report).
// `rel` lists the parent -> child relations; `installs` the Windows Server edition discovered on that CI.
var SETS = {
  'default': {
    cis: [
      { name: 'ITD-WSD-HOST01', cls: 'cmdb_ci_win_server', virtual: false, cpu_count: 2, cpu_core_count: 12, ram: 131072, edition: 'Standard' },
      { name: 'ITD-WSD-VM01', cls: 'cmdb_ci_win_server', virtual: true, cpu_count: 1, cpu_core_count: 4, ram: 16384, edition: 'Standard', host: 'ITD-WSD-HOST01' },
      { name: 'ITD-WSD-VM02', cls: 'cmdb_ci_win_server', virtual: true, cpu_count: 1, cpu_core_count: 4, ram: 16384, edition: 'Standard', host: 'ITD-WSD-HOST01' },
      { name: 'ITD-WSD-VM03', cls: 'cmdb_ci_win_server', virtual: true, cpu_count: 1, cpu_core_count: 8, ram: 32768, edition: 'Standard', host: 'ITD-WSD-HOST01' },
      { name: 'ITD-WSD-VM04', cls: 'cmdb_ci_win_server', virtual: true, cpu_count: 1, cpu_core_count: 8, ram: 32768, edition: 'Standard', host: 'ITD-WSD-HOST01' }
    ]
  },
  'vmware': {
    cis: [
      { name: 'ITD-WSV-VCENTER01', cls: 'cmdb_ci_vcenter' },
      { name: 'ITD-WSV-CLUSTER01', cls: 'cmdb_ci_vcenter_cluster' },
      { name: 'ITD-WSV-ESX01', cls: 'cmdb_ci_esx_server', cpu_count: 2, cpu_core_count: 16, ram: 262144, cluster: 'ITD-WSV-CLUSTER01' },
      { name: 'ITD-WSV-ESX02', cls: 'cmdb_ci_esx_server', cpu_count: 2, cpu_core_count: 16, ram: 262144, cluster: 'ITD-WSV-CLUSTER01' },
      { name: 'ITD-WSV-ESX03', cls: 'cmdb_ci_esx_server', cpu_count: 2, cpu_core_count: 16, ram: 262144, cluster: 'ITD-WSV-CLUSTER01' },
      { name: 'ITD-WSV-VM01', cls: 'cmdb_ci_vmware_instance', vcpu: 8, memory: 32768, edition: 'Datacenter', host: 'ITD-WSV-ESX01' },
      { name: 'ITD-WSV-VM02', cls: 'cmdb_ci_vmware_instance', vcpu: 8, memory: 32768, edition: 'Datacenter', host: 'ITD-WSV-ESX01' },
      { name: 'ITD-WSV-VM03', cls: 'cmdb_ci_vmware_instance', vcpu: 4, memory: 16384, edition: 'Datacenter', host: 'ITD-WSV-ESX02' },
      { name: 'ITD-WSV-VM04', cls: 'cmdb_ci_vmware_instance', vcpu: 4, memory: 16384, edition: 'Datacenter', host: 'ITD-WSV-ESX02' },
      { name: 'ITD-WSV-VM05', cls: 'cmdb_ci_vmware_instance', vcpu: 8, memory: 32768, edition: 'Datacenter', host: 'ITD-WSV-ESX03' },
      { name: 'ITD-WSV-VM06', cls: 'cmdb_ci_vmware_instance', vcpu: 4, memory: 16384, edition: 'Datacenter', host: 'ITD-WSV-ESX03' }
    ]
  }
};

var counts = { created: 0, updated: 0, skipped: 0, failed: 0 };
function log(m) { gs.info('SAMWSHOST ' + m); }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getDate().getValue(); }

var ids = {}; // name -> sys_id, for CIs found or (in a live run) created

function findCi(ci) {
  var g = new GlideRecord('cmdb_ci');
  g.addQuery('name', ci.name); g.setLimit(1); g.query();
  return g.next() ? g : null;
}

function ensureCi(ci) {
  var ex = findCi(ci);
  if (ex) {
    if ((ex.getValue('comments') || '').indexOf(SOURCE_PREFIX) !== 0) { counts.failed++; log('FAIL ' + ci.name + ': a CI with this name exists without the source tag (not demo data, left alone)'); return false; }
    if (ex.getValue('environment') !== 'Production') { log((DRY_RUN ? 'WOULD SET ' : 'SET ') + 'environment Production on ' + ci.name); if (!DRY_RUN) { ex.setValue('environment', 'Production'); ex.update(); } counts.updated++; }
    ids[ci.name] = ex.getUniqueValue(); counts.skipped++; log('SKIP CI ' + ci.name + ': already present (' + ex.getValue('sys_class_name') + ')'); return true;
  }
  var cores = ci.cpu_count ? ' ' + ci.cpu_count + 'x' + ci.cpu_core_count + ' cores, ' + (ci.ram / 1024) + ' GB' : (ci.memory ? ' ' + (ci.memory / 1024) + ' GB, vCPU ' + ci.vcpu + ' (not stored: no field)' : '');
  log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'CI ' + ci.name + ' [' + ci.cls + ']' + cores);
  if (DRY_RUN) { ids[ci.name] = 'dry:' + ci.name; counts.created++; return true; }
  try {
    var g = new GlideRecord(ci.cls); g.initialize();
    g.setValue('name', ci.name); g.setValue('comments', TAG); g.setValue('install_status', '1');
    g.setValue('environment', 'Production'); // Windows Server licenses are consumed in production environments only (guided setup step, 2026-10-28)
    if (ci.cpu_count) { g.setValue('cpu_count', ci.cpu_count); g.setValue('cpu_core_count', ci.cpu_core_count); g.setValue('ram', ci.ram); }
    if (ci.memory) g.setValue('memory', ci.memory); // cmdb_ci_vm_instance has memory only; no vCPU field (dry run 2026-10-28)
    if (ci.cls === 'cmdb_ci_win_server') { g.setValue('virtual', ci.virtual); g.setValue('os', 'Windows Server 2022'); g.setValue('os_version', OS_VERSION); }
    ids[ci.name] = g.insert(); counts.created++; return !!ids[ci.name];
  } catch (e) { counts.failed++; log('FAIL CI ' + ci.name + ': ' + e); return false; }
}

function ensureRel(parent, child, type, label) {
  var p = ids[parent], c = ids[child];
  var ex = new GlideRecord('cmdb_rel_ci');
  if (p && c && p.indexOf('dry:') !== 0 && c.indexOf('dry:') !== 0) {
    ex.addQuery('parent', p); ex.addQuery('child', c); ex.addQuery('type', type); ex.setLimit(1); ex.query();
    if (ex.next()) { counts.skipped++; log('SKIP REL ' + label + ': ' + parent + ' -> ' + child + ' already present'); return; }
  }
  log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'REL ' + label + ': parent ' + parent + ', child ' + child);
  if (DRY_RUN) { counts.created++; return; }
  try { var g = new GlideRecord('cmdb_rel_ci'); g.initialize(); g.setValue('parent', p); g.setValue('child', c); g.setValue('type', type); g.insert(); counts.created++; }
  catch (e) { counts.failed++; log('FAIL REL ' + parent + ' -> ' + child + ': ' + e); }
}

function ensureInstall(ci, i) {
  var display = 'Microsoft Windows Server 2022 ' + ci.edition;
  var host = ids[ci.name];
  var ex = new GlideRecord('cmdb_sam_sw_install');
  if (host && host.indexOf('dry:') !== 0) {
    ex.addQuery('installed_on', host); ex.addQuery('display_name', display); ex.addQuery('version', OS_VERSION); ex.addQuery('instance_key', MARKER); ex.setLimit(1); ex.query();
    if (ex.next()) { counts.skipped++; log('SKIP INSTALL ' + display + ' on ' + ci.name + ': already present'); return; }
  }
  log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'INSTALL ' + display + ' on ' + ci.name);
  if (DRY_RUN) { counts.created++; return; }
  try {
    var g = new GlideRecord('cmdb_sam_sw_install'); g.initialize();
    var vals = { installed_on: host, display_name: display, publisher: 'Microsoft Corporation', version: OS_VERSION,
      install_date: daysAgo(120 + i * 9) + ' 09:00:00', last_scanned: daysAgo(1 + (i % 3)), last_used: daysAgo(1),
      discovery_source: 'ServiceNow', instance_key: MARKER, active: true };
    // Do NOT write `edition`: the platform derives norm_edition from the display name. Writing it changed the primary key and split the installs
    // onto new, unnormalized discovery models ('... Standard Standard', status missed) on 2026-10-28.
    for (var k in vals) g.setValue(k, vals[k]);
    g.insert(); counts.created++;
  } catch (e) { counts.failed++; log('FAIL INSTALL on ' + ci.name + ': ' + e); }
}

function fieldLabels() {
  var g = new GlideRecord('cmdb_ci_computer');
  ['cpu_count', 'cpu_core_count', 'cpu_core_thread', 'virtual'].forEach(function (f) {
    var e = g.getElement(f); log('FIELD cmdb_ci_computer.' + f + ' label="' + (e ? e.getLabel() : '?') + '"' + (e ? ' type=' + e.getED().getInternalType() : ''));
  });
}

(function () {
  log('start ' + BUILD_VERSION + ' DRY_RUN=' + DRY_RUN + ' SCENARIOS=' + SCENARIOS.join(','));
  fieldLabels();
  SCENARIOS.forEach(function (s) {
    var set = SETS[s]; log('--- scenario ' + s + ' (' + set.cis.length + ' CIs)');
    set.cis.forEach(function (ci) { ensureCi(ci); });
    set.cis.forEach(function (ci) {
      if (ci.host) ensureRel(ci.name, ci.host, REL_VIRTUALIZES, 'Virtualized by');
      if (ci.cluster) ensureRel(ci.cluster, ci.name, REL_MEMBERS, 'Members');
    });
    var n = 0; set.cis.forEach(function (ci) { if (ci.edition) ensureInstall(ci, n++); });
  });
  log('summary: created ' + counts.created + ' / updated ' + counts.updated + ' / skipped ' + counts.skipped + ' / failed ' + counts.failed);
})();
