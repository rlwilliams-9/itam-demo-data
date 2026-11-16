// 109-sam-oracle-probe-insert-path (server side): TRACK 1 insert path. A NEW host with no Oracle allocation yet, an Enterprise instance on it,
//   and the Partitioning option row with its feature-usage fields (Probe D3 pattern), so the database and the option both belong to a host that
//   holds no allocation. Question: after the option exists, does allocating the Enterprise Per Processor database to this host (a device
//   allocation INSERT, which the form accepts for a new device) cause the platform to auto-allocate the Partitioning option license?
//   Raw discovery inputs only through the IRE (data source ServiceNow, relation Runs on::Runs with the instance as parent). Everything else is
//   left to the platform: Connections (install), Deduplicate, the model stamp, Reconciliation, and the device allocation (UI driver
//   scripts/ui/sam-allocate-license-ui.mjs, a separate step).
// Idempotent: host and instance are looked up by name; if both exist the script skips.
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORAPROBE109.
// DRY_RUN defaults to true (reads only).

var DRY_RUN = true;
var BUILD_VERSION = 'sam-oracle-probe-2026.11.12.3';
var TAG = 'source:itam-demo-data;build:' + BUILD_VERSION;
var DATA_SOURCE = 'ServiceNow';
var HOST = { name: 'ITD-ORA-LNX06', cls: 'cmdb_ci_linux_server', serial: 'ITDORAPROBE06', cpu_count: 1, cpu_core_count: 4, cpu_core_thread: 2,
  cpu_name: 'Intel(R) Xeon(R) Gold 6426Y', cpu_manufacturer: 'Intel', cpu_speed: 2500, ram: 32768, os: 'Red Hat Enterprise Linux', virtual: false };
var INST = { name: 'ORCLPRB6', cls: 'cmdb_ci_db_ora_instance', sid: 'ORCLPRB6', edition: 'Enterprise', version: '19.0.0.0', tcp_port: 1521 };
var OPTION = 'Partitioning';

function log(m) { gs.info('SAMORAPROBE109 ' + m); }
function find(table, name) { var gr = new GlideRecord(table); gr.addQuery('name', name); gr.setLimit(1); gr.query(); return gr.next() ? gr : null; }
function daysAgo(n) { var d = new GlideDateTime(); d.addDaysUTC(-n); return d.getValue(); }

(function run() {
  var h = find('cmdb_ci_linux_server', HOST.name), i = find('cmdb_ci_db_ora_instance', INST.name);
  log('mode=' + (DRY_RUN ? 'DRY' : 'LIVE') + ' build=' + BUILD_VERSION + ' host exists=' + !!h + ' instance exists=' + !!i);
  if (h && i) { log('skip: host and instance exist'); return; }
  var payload = {
    items: [
      { className: HOST.cls, values: { name: HOST.name, serial_number: HOST.serial, cpu_count: HOST.cpu_count, cpu_core_count: HOST.cpu_core_count,
        cpu_core_thread: HOST.cpu_core_thread, cpu_name: HOST.cpu_name, cpu_manufacturer: HOST.cpu_manufacturer, cpu_speed: HOST.cpu_speed,
        ram: HOST.ram, os: HOST.os, virtual: HOST.virtual, comments: TAG } },
      { className: INST.cls, values: { name: INST.name, sid: INST.sid, edition: INST.edition, version: INST.version, tcp_port: INST.tcp_port, comments: TAG },
        related: [{ className: 'samp_oracle_options', values: { option: OPTION, currently_used: 'TRUE', version: INST.version, detected_usage: 1,
          first_usage: daysAgo(60), last_usage: daysAgo(0), last_sample: daysAgo(0), total_samples: 10, sample_interval: 86400 } }] }
    ],
    relations: [{ parent: 1, child: 0, type: 'Runs on::Runs' }]   // instance parent, host child (trap 1 in the ladder)
  };
  log('payload ' + JSON.stringify(payload));
  if (DRY_RUN) { log('would send to IRE with data source ' + DATA_SOURCE + ': host 1 create, instance 1 create, option row 1 create, relation 1 create'); return; }
  var res = sn_cmdb.IdentificationEngine.createOrUpdateCI(DATA_SOURCE, JSON.stringify(payload));
  log('IRE hasError=' + (res.indexOf('"hasError":false') > -1 ? 'false' : 'TRUE') + ' ' + res.slice(0, 400));
  var h2 = find('cmdb_ci_linux_server', HOST.name), i2 = find('cmdb_ci_db_ora_instance', INST.name);
  log('after: host=' + (h2 ? h2.getValue('sys_id') : 'MISSING') + ' instance=' + (i2 ? i2.getValue('sys_id') + ' edition=' + i2.getValue('edition') : 'MISSING'));
})();
