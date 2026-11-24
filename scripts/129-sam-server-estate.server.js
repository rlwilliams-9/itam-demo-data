// 129-sam-server-estate (server side): the server estate a Microsoft server licensing demo needs, fresh for one build: physical
// hosts, the VMs they run, the "Virtualized by" links between them, an optional vCenter cluster, and the discovered installs
// (Windows Server, SQL Server) on each machine. Generalises script 41 (two fixed scenarios) so each build gets its own servers,
// sized for its story (for example one host with enough Windows Server Standard VMs that Datacenter becomes the cheaper edition).
//
// Real flow: CIs, relations and raw installs are what a discovery run writes (CI inputs). Nothing computed is written: no
// discovery model, normalized product, software model, license position or Microsoft report row. The platform derives those when
// its install rules fire and when reconciliation runs. Why server side: installs (cmdb_sam_sw_install) deny every write to users
// (script 30); the CIs and relations are written here too so one run builds one estate, in system context like the discovery feed
// they stand in for (reference/tables/SAM_Publisher_Packs_Overview.md, finding 1). Insert only: existing records are never changed.
//
// Settings (top-level vars, so a caller can set them):
//   ESTATE_KEY        natural key, for example '<run id>.estate'. Every CI gets purpose:estate <ESTATE_KEY>; in comments and every
//                     install gets instance_key itd-estate:<ESTATE_KEY>; a re-run with the same key creates nothing new.
//   NAME_PREFIX       CI name prefix, 4-24 of A-Z 0-9 -. CIs are <prefix>-HOST01.., <prefix>-VM0101.. (host 01, VM 01), for
//                     ADAPTER vmware <prefix>-VC01 and <prefix>-CL01, for nutanix <prefix>-CL01 and <prefix>-VMI0101.. .
//   ADAPTER           'default': hosts are physical cmdb_ci_win_server, VMs Virtualized by the host, no cluster (the DEFAULT
//                     virtualization adapter; verified 2026-11-23 for Windows Server). 'nutanix': the shape Discovery records
//                     and the Microsoft optimization reads on rlwap2 (copied from its Cluster16, 2026-11-23): a
//                     cmdb_ci_nutanix_cluster that Members its cmdb_ci_nutanix_host hosts; per VM a cmdb_ci_nutanix_vm_instance
//                     (cpus, state on) Registered on its host and Hosted on the cluster, and a guest cmdb_ci_win_server (virtual
//                     true, the cores, the installs) that Instantiates and is Virtualized by the VM instance. 'vmware': ESX
//                     hosts in a cmdb_ci_vcenter_cluster with the guest Virtualized by the ESX host directly; reconciliation
//                     skipped those installs on rlwap2 (2026-11-23, no software model, no optimization row), so do not use it.
//   HOSTS             number of hosts (1-6). HOST_CPUS processors (1-4) x HOST_CORES cores per processor (2-64) each.
//   VMS_PER_HOST      VMs on each host (0-30), cmdb_ci_win_server with virtual true, 1 processor x VM_CORES cores (1-32).
//   VM_PRODUCTS       installs on every VM: list of 'display name|version', 'display name|version|edition' or
//                     'display name|version|edition|pattern' (publisher Microsoft), for example
//                     ['Microsoft Windows Server 2022 Standard|2022'] or ['Microsoft SQL Server 2019 Enterprise|2019|Enterprise|pattern'].
//                     'pattern' sets created_by_application_pattern true, as the SQL Server Discovery pattern does on the installs it
//                     makes: rlwap2's reconciled SQL Server installs carry it (software_model_source calculator), and installs made
//                     without it were not given a software model by reconciliation (three builds, 2026-11-23).
//   HOST_PRODUCTS     installs on every host itself (default adapter: the host's own Windows Server). [] for none.
//   DRY_RUN           true lists what it would create and writes nothing.
// Edition: leave it out for Windows Server (the platform derives it from the display name; writing it split the installs onto
// new discovery models, script 41 finding 2026-10-28). Give it for SQL Server, as SQL discovery records it: rlwap2's reconciled
// SQL Server 2019 Enterprise installs sit on discovery model '...2019 Enterprise.2019.Enterprise'; 2014 Enterprise installs made
// without it got their own discovery model and reconciliation wrote no result for them (2026-11-23).
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only.
// Output: syslog, message STARTSWITH ESTATE: one line per record (CREATE / SKIP / WOULD CREATE / FAIL), a verify line, a summary.
// real-flow: initial-values install_status,state on insert
var DRY_RUN = true;
var BUILD_VERSION = 'sam-2026.11.23.1';
var ESTATE_KEY = 'manual';
var NAME_PREFIX = 'ITD-SRV-MANUAL';
var ADAPTER = 'default';
var HOSTS = 1;
var HOST_CPUS = 2;
var HOST_CORES = 16;
var VMS_PER_HOST = 14;
var VM_CORES = 4;
var VM_PRODUCTS = ['Microsoft Windows Server 2025 Standard|10.0.26100'];
var HOST_PRODUCTS = ['Microsoft Windows Server 2025 Standard|10.0.26100'];

(function () {
  var counts = { created: 0, skipped: 0, failed: 0 };
  function log(m) { gs.info('ESTATE ' + m); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function summary(verify) {
    log('summary: ' + (DRY_RUN ? 'would update 0 / would create ' + counts.created : 'created ' + counts.created) + ' / skipped ' + counts.skipped +
      ' / failed ' + counts.failed + ' | verify: ' + verify);
  }
  var MARK = 'purpose:estate ' + ESTATE_KEY + ';';
  var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION + ';' + MARK;
  var IKEY = 'itd-estate:' + ESTATE_KEY;
  log('start dry_run=' + DRY_RUN + ' build=' + BUILD_VERSION + ' key=' + ESTATE_KEY + ' prefix=' + NAME_PREFIX + ' adapter=' + ADAPTER +
    ' hosts=' + HOSTS + ' (' + HOST_CPUS + 'x' + HOST_CORES + ') vms/host=' + VMS_PER_HOST + ' (' + VM_CORES + ' cores)');

  // ---- settings ---------------------------------------------------------------------------------------------------------------
  var problems = [];
  if (!/^[A-Z0-9-]{4,24}$/.test(NAME_PREFIX)) problems.push('NAME_PREFIX must be 4-24 of A-Z, 0-9 and -');
  if (ADAPTER !== 'default' && ADAPTER !== 'vmware' && ADAPTER !== 'nutanix') problems.push("ADAPTER must be 'default', 'nutanix' or 'vmware'");
  function inRange(v, lo, hi, name) { if (!(v >= lo && v <= hi && Math.floor(v) === v)) problems.push(name + ' must be a whole number ' + lo + '-' + hi); }
  inRange(HOSTS, 1, 6, 'HOSTS'); inRange(HOST_CPUS, 1, 4, 'HOST_CPUS'); inRange(HOST_CORES, 2, 64, 'HOST_CORES');
  inRange(VMS_PER_HOST, 0, 30, 'VMS_PER_HOST'); inRange(VM_CORES, 1, 32, 'VM_CORES');
  function parseProducts(list, name) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i]).split('|');
      if (p.length < 2 || p.length > 4 || !/^Microsoft /.test(p[0]) || !p[1] || (p[3] && p[3] !== 'pattern')) problems.push(name + ' entry "' + list[i] + '" must be "Microsoft <product>|<version>[|<edition>[|pattern]]"');
      else out.push({ display: p[0], version: p[1], edition: p[2] || '', pattern: p[3] === 'pattern' });
    }
    return out;
  }
  var vmProducts = parseProducts(VM_PRODUCTS, 'VM_PRODUCTS');
  var hostProducts = parseProducts(HOST_PRODUCTS, 'HOST_PRODUCTS');
  function relType(name) { var t = new GlideRecord('cmdb_rel_type'); t.addQuery('name', name); t.setLimit(1); t.query(); return t.next() ? t.getUniqueValue() : ''; }
  var REL = {};
  ['Virtualized by::Virtualizes', 'Members::Member of', 'Registered on::Has registered', 'Hosted on::Hosts', 'Instantiates::Instantiated by'].forEach(function (n) {
    REL[n] = relType(n); if (!REL[n]) problems.push('relationship type ' + n + ' not found');
  });
  if (problems.length) { counts.failed += problems.length; for (var p = 0; p < problems.length; p++) log('FAIL ' + problems[p]); summary('NOT RUN'); return; }

  // ---- plan -------------------------------------------------------------------------------------------------------------------
  // Each CI lists its relations as [parent name, child name, relationship type name].
  var cis = [];
  var CL = NAME_PREFIX + '-CL01';
  if (ADAPTER === 'vmware') { cis.push({ name: NAME_PREFIX + '-VC01', cls: 'cmdb_ci_vcenter' }); cis.push({ name: CL, cls: 'cmdb_ci_vcenter_cluster' }); }
  if (ADAPTER === 'nutanix') cis.push({ name: CL, cls: 'cmdb_ci_nutanix_cluster' });
  for (var h = 1; h <= HOSTS; h++) {
    var host = NAME_PREFIX + '-HOST' + pad(h);
    var hostCls = ADAPTER === 'vmware' ? 'cmdb_ci_esx_server' : ADAPTER === 'nutanix' ? 'cmdb_ci_nutanix_host' : 'cmdb_ci_win_server';
    cis.push({ name: host, cls: hostCls, virtual: false, cpus: HOST_CPUS, cores: HOST_CORES, threads: ADAPTER === 'nutanix' ? 2 : 1, ram: 262144,
      rels: ADAPTER === 'default' ? [] : [[CL, host, 'Members::Member of']], products: ADAPTER === 'default' ? hostProducts : [] });
    for (var v = 1; v <= VMS_PER_HOST; v++) {
      var vm = NAME_PREFIX + '-VM' + pad(h) + pad(v);
      if (ADAPTER === 'nutanix') {
        var vmi = NAME_PREFIX + '-VMI' + pad(h) + pad(v);
        cis.push({ name: vmi, cls: 'cmdb_ci_nutanix_vm_instance', vcpus: VM_CORES, rels: [[vmi, host, 'Registered on::Has registered'], [vmi, CL, 'Hosted on::Hosts']] });
        cis.push({ name: vm, cls: 'cmdb_ci_win_server', virtual: true, cpus: 1, cores: VM_CORES, threads: 1, ram: 16384, host: host,
          rels: [[vm, vmi, 'Instantiates::Instantiated by'], [vm, vmi, 'Virtualized by::Virtualizes']], products: vmProducts });
      } else {
        cis.push({ name: vm, cls: 'cmdb_ci_win_server', virtual: true, cpus: 1, cores: VM_CORES, threads: 1, ram: 16384, host: host,
          rels: [[vm, host, 'Virtualized by::Virtualizes']], products: vmProducts });
      }
    }
  }

  // ---- write ------------------------------------------------------------------------------------------------------------------
  var ids = {};
  function ensureCi(ci) {
    var ex = new GlideRecord('cmdb_ci'); ex.addQuery('name', ci.name); ex.setLimit(1); ex.query();
    if (ex.next()) {
      if ((ex.getValue('comments') || '').indexOf(MARK) < 0) { counts.failed++; log('FAIL ' + ci.name + ': a CI with this name exists that this estate did not make (left alone)'); return; }
      ids[ci.name] = ex.getUniqueValue(); counts.skipped++; log('SKIP CI ' + ci.name); return;
    }
    log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'CI ' + ci.name + ' [' + ci.cls + ']' + (ci.cpus ? ' ' + ci.cpus + 'x' + ci.cores + ' cores' + (ci.virtual ? ' (VM on ' + ci.host + ')' : '') : ''));
    if (DRY_RUN) { ids[ci.name] = 'dry:' + ci.name; counts.created++; return; }
    try {
      var g = new GlideRecord(ci.cls); g.initialize();
      g.setValue('name', ci.name); g.setValue('comments', TAG); g.setValue('install_status', '1');
      g.setValue('environment', 'Production'); // Windows Server licenses are consumed in production only (guided setup step)
      if (ci.cpus) { g.setValue('cpu_count', ci.cpus); g.setValue('cpu_core_count', ci.cores); g.setValue('cpu_core_thread', ci.threads || 1); g.setValue('ram', ci.ram); }
      if (ci.vcpus) { g.setValue('cpus', ci.vcpus); g.setValue('state', 'on'); } // VM instance: vCPUs and power state, as Discovery records them
      if (ci.cls === 'cmdb_ci_win_server') g.setValue('virtual', ci.virtual);
      ids[ci.name] = g.insert(); counts.created++;
      if (!ids[ci.name]) { counts.created--; counts.failed++; log('FAIL CI ' + ci.name + ': insert returned no sys_id'); }
    } catch (e) { counts.failed++; log('FAIL CI ' + ci.name + ': ' + e); }
  }
  function ensureRel(parent, child, type, label) {
    var p = ids[parent], c = ids[child];
    if (!p || !c) { counts.failed++; log('FAIL REL ' + label + ' ' + parent + ' -> ' + child + ': a CI is missing'); return; }
    if (p.indexOf('dry:') !== 0 && c.indexOf('dry:') !== 0) {
      var ex = new GlideRecord('cmdb_rel_ci'); ex.addQuery('parent', p); ex.addQuery('child', c); ex.addQuery('type', type); ex.setLimit(1); ex.query();
      if (ex.next()) { counts.skipped++; log('SKIP REL ' + label + ' ' + parent + ' -> ' + child); return; }
    }
    log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'REL ' + label + ': ' + parent + ' -> ' + child);
    if (DRY_RUN) { counts.created++; return; }
    try { var g = new GlideRecord('cmdb_rel_ci'); g.initialize(); g.setValue('parent', p); g.setValue('child', c); g.setValue('type', type); g.insert(); counts.created++; }
    catch (e) { counts.failed++; log('FAIL REL ' + parent + ' -> ' + child + ': ' + e); }
  }
  function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getDate().getValue(); }
  function ensureInstall(ci, prod, i) {
    var on = ids[ci.name];
    if (!on) { counts.failed++; log('FAIL INSTALL ' + prod.display + ' on ' + ci.name + ': the CI is missing'); return; }
    if (on.indexOf('dry:') !== 0) {
      var ex = new GlideRecord('cmdb_sam_sw_install'); ex.addQuery('installed_on', on); ex.addQuery('display_name', prod.display); ex.addQuery('instance_key', IKEY); ex.setLimit(1); ex.query();
      if (ex.next()) { counts.skipped++; log('SKIP INSTALL ' + prod.display + ' on ' + ci.name); return; }
    }
    log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'INSTALL ' + prod.display + ' ' + prod.version + (prod.edition ? ' (' + prod.edition + ')' : '') + (prod.pattern ? ' [application pattern]' : '') + ' on ' + ci.name);
    if (DRY_RUN) { counts.created++; return; }
    try {
      var g = new GlideRecord('cmdb_sam_sw_install'); g.initialize();
      var vals = { installed_on: on, display_name: prod.display, publisher: 'Microsoft', version: prod.version,
        install_date: daysAgo(90 + (i % 40) * 7) + ' 09:00:00', last_scanned: daysAgo(1 + (i % 3)), last_used: daysAgo(1),
        discovery_source: 'ServiceNow', instance_key: IKEY, active: true };
      if (prod.edition) vals.edition = prod.edition;
      if (prod.pattern) vals.created_by_application_pattern = true;
      for (var k in vals) g.setValue(k, vals[k]);
      if (g.insert()) counts.created++; else { counts.failed++; log('FAIL INSTALL on ' + ci.name + ': insert returned no sys_id'); }
    } catch (e) { counts.failed++; log('FAIL INSTALL on ' + ci.name + ': ' + e); }
  }

  for (var a = 0; a < cis.length; a++) ensureCi(cis[a]);
  for (var b = 0; b < cis.length; b++) {
    var rels = cis[b].rels || [];
    for (var r = 0; r < rels.length; r++) ensureRel(rels[r][0], rels[r][1], REL[rels[r][2]], rels[r][2].split('::')[0]);
  }
  var n = 0;
  for (var c = 0; c < cis.length; c++) for (var q = 0; q < (cis[c].products || []).length; q++) ensureInstall(cis[c], cis[c].products[q], n++);

  // ---- verify (read-only) -----------------------------------------------------------------------------------------------------
  var wantCis = cis.length, wantInstalls = n;
  if (DRY_RUN) { log('verify: dry run, would make ' + wantCis + ' CIs and ' + wantInstalls + ' installs'); summary('DRY RUN'); return; }
  var gc = new GlideAggregate('cmdb_ci'); gc.addQuery('comments', 'CONTAINS', MARK); gc.addAggregate('COUNT'); gc.query();
  var haveCis = gc.next() ? parseInt(gc.getAggregate('COUNT'), 10) : 0;
  var gi = new GlideAggregate('cmdb_sam_sw_install'); gi.addQuery('instance_key', IKEY); gi.addAggregate('COUNT'); gi.query();
  var haveInstalls = gi.next() ? parseInt(gi.getAggregate('COUNT'), 10) : 0;
  var ok = haveCis === wantCis && haveInstalls === wantInstalls && counts.failed === 0;
  log('verify: CIs ' + haveCis + '/' + wantCis + ', installs ' + haveInstalls + '/' + wantInstalls + (ok ? '' : ' MISMATCH'));
  for (var h2 = 1; h2 <= HOSTS; h2++) log('host: ' + NAME_PREFIX + '-HOST' + pad(h2) + ' ' + (ids[NAME_PREFIX + '-HOST' + pad(h2)] || ''));
  if (ADAPTER !== 'default') log('cluster: ' + CL + ' ' + (ids[CL] || ''));
  summary(ok ? 'PASS' : 'FAIL');
})();
