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
//   NAME_PREFIX       CI name prefix, 4-24 of A-Z 0-9 -. CIs are <prefix>-HOST01.., <prefix>-VM0101.. (host 01, VM 01), and for
//                     ADAPTER vmware <prefix>-VC01 and <prefix>-CL01.
//   ADAPTER           'default' (hosts are physical cmdb_ci_win_server, no cluster: the DEFAULT virtualization adapter) or
//                     'vmware' (hosts are cmdb_ci_esx_server, members of one cmdb_ci_vcenter_cluster under one cmdb_ci_vcenter).
//   HOSTS             number of hosts (1-6). HOST_CPUS processors (1-4) x HOST_CORES cores per processor (2-64) each.
//   VMS_PER_HOST      VMs on each host (0-30), cmdb_ci_win_server with virtual true, 1 processor x VM_CORES cores (1-32).
//   VM_PRODUCTS       installs on every VM: list of 'display name|version' (publisher Microsoft), for example
//                     ['Microsoft Windows Server 2025 Standard|10.0.26100'].
//   HOST_PRODUCTS     installs on every host itself (default adapter: the host's own Windows Server). [] for none.
//   DRY_RUN           true lists what it would create and writes nothing.
// Do NOT write the install's edition: the platform derives it from the display name (script 41 finding, 2026-10-28).
// Runs as: an admin on System Definition > Scripts - Background (global scope). ES5 only.
// Output: syslog, message STARTSWITH ESTATE: one line per record (CREATE / SKIP / WOULD CREATE / FAIL), a verify line, a summary.
// real-flow: initial-values install_status on insert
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
  if (ADAPTER !== 'default' && ADAPTER !== 'vmware') problems.push("ADAPTER must be 'default' or 'vmware'");
  function inRange(v, lo, hi, name) { if (!(v >= lo && v <= hi && Math.floor(v) === v)) problems.push(name + ' must be a whole number ' + lo + '-' + hi); }
  inRange(HOSTS, 1, 6, 'HOSTS'); inRange(HOST_CPUS, 1, 4, 'HOST_CPUS'); inRange(HOST_CORES, 2, 64, 'HOST_CORES');
  inRange(VMS_PER_HOST, 0, 30, 'VMS_PER_HOST'); inRange(VM_CORES, 1, 32, 'VM_CORES');
  function parseProducts(list, name) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i]).split('|');
      if (p.length !== 2 || !/^Microsoft /.test(p[0]) || !p[1]) problems.push(name + ' entry "' + list[i] + '" must be "Microsoft <product>|<version>"');
      else out.push({ display: p[0], version: p[1] });
    }
    return out;
  }
  var vmProducts = parseProducts(VM_PRODUCTS, 'VM_PRODUCTS');
  var hostProducts = parseProducts(HOST_PRODUCTS, 'HOST_PRODUCTS');
  function relType(name) { var t = new GlideRecord('cmdb_rel_type'); t.addQuery('name', name); t.setLimit(1); t.query(); return t.next() ? t.getUniqueValue() : ''; }
  var REL_VIRT = relType('Virtualized by::Virtualizes'); // parent VM, child host
  var REL_MEMBERS = relType('Members::Member of');      // parent cluster, child host
  if (!REL_VIRT) problems.push('relationship type Virtualized by::Virtualizes not found');
  if (ADAPTER === 'vmware' && !REL_MEMBERS) problems.push('relationship type Members::Member of not found');
  if (problems.length) { counts.failed += problems.length; for (var p = 0; p < problems.length; p++) log('FAIL ' + problems[p]); summary('NOT RUN'); return; }

  // ---- plan -------------------------------------------------------------------------------------------------------------------
  var cis = [];
  if (ADAPTER === 'vmware') {
    cis.push({ name: NAME_PREFIX + '-VC01', cls: 'cmdb_ci_vcenter' });
    cis.push({ name: NAME_PREFIX + '-CL01', cls: 'cmdb_ci_vcenter_cluster' });
  }
  for (var h = 1; h <= HOSTS; h++) {
    var host = NAME_PREFIX + '-HOST' + pad(h);
    cis.push({ name: host, cls: ADAPTER === 'vmware' ? 'cmdb_ci_esx_server' : 'cmdb_ci_win_server', virtual: false, cpus: HOST_CPUS, cores: HOST_CORES,
      ram: 262144, cluster: ADAPTER === 'vmware' ? NAME_PREFIX + '-CL01' : '', products: ADAPTER === 'vmware' ? [] : hostProducts });
    for (var v = 1; v <= VMS_PER_HOST; v++) {
      cis.push({ name: NAME_PREFIX + '-VM' + pad(h) + pad(v), cls: 'cmdb_ci_win_server', virtual: true, cpus: 1, cores: VM_CORES, ram: 16384, host: host, products: vmProducts });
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
      if (ci.cpus) { g.setValue('cpu_count', ci.cpus); g.setValue('cpu_core_count', ci.cores); g.setValue('cpu_core_thread', 1); g.setValue('ram', ci.ram); }
      if (ci.cls === 'cmdb_ci_win_server') { g.setValue('virtual', ci.virtual); g.setValue('os', 'Windows 2025 Standard'); }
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
    log((DRY_RUN ? 'WOULD CREATE ' : 'CREATE ') + 'INSTALL ' + prod.display + ' ' + prod.version + ' on ' + ci.name);
    if (DRY_RUN) { counts.created++; return; }
    try {
      var g = new GlideRecord('cmdb_sam_sw_install'); g.initialize();
      var vals = { installed_on: on, display_name: prod.display, publisher: 'Microsoft', version: prod.version,
        install_date: daysAgo(90 + (i % 40) * 7) + ' 09:00:00', last_scanned: daysAgo(1 + (i % 3)), last_used: daysAgo(1),
        discovery_source: 'ServiceNow', instance_key: IKEY, active: true };
      for (var k in vals) g.setValue(k, vals[k]);
      if (g.insert()) counts.created++; else { counts.failed++; log('FAIL INSTALL on ' + ci.name + ': insert returned no sys_id'); }
    } catch (e) { counts.failed++; log('FAIL INSTALL on ' + ci.name + ': ' + e); }
  }

  for (var a = 0; a < cis.length; a++) ensureCi(cis[a]);
  for (var b = 0; b < cis.length; b++) {
    if (cis[b].host) ensureRel(cis[b].name, cis[b].host, REL_VIRT, 'Virtualized by');
    if (cis[b].cluster) ensureRel(cis[b].cluster, cis[b].name, REL_MEMBERS, 'Members');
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
  if (ADAPTER === 'vmware') log('cluster: ' + NAME_PREFIX + '-CL01 ' + (ids[NAME_PREFIX + '-CL01'] || ''));
  summary(ok ? 'PASS' : 'FAIL');
})();
