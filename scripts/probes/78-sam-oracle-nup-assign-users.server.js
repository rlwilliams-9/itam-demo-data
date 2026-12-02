// 78-sam-oracle-nup-assign-users (server side): PROBE C step 2. Assigns a user to probe client access rows on the "Users" tab
// (samp_sw_client_access_breakdown_user: client_access + user + user_type + source), as an admin does on the Client Access form.
// Input fields only; counts and result links are left to reconciliation. LIMIT rows are done, lowest names first, so the test can start with 1.
// Idempotent: natural key (client_access, user). Users are taken in name order from USERS (existing demo users).
// Background script via MCP SN-Execute-Background-Script. Output: syslog, messageSTARTSWITHSAMORANUP78.
// DRY_RUN defaults to true. Set false only on rlwap4 and only when the user has said so.

var DRY_RUN = true;
var LIMIT = 1;
var USER_TYPE = 'user_cal';
var SOURCE = 'itam-demo-data;build:sam-oracle-probe-2026.11.06.2';
var USERS = ['abel.tuter'];   // user_name values; extend (or switch to a query) when LIMIT grows

function log(m) { gs.info('SAMORANUP78 ' + m); }

(function run() {
  var created = 0, skipped = 0, i = 0;
  var ca = new GlideRecord('samp_sw_client_access');
  ca.addQuery('name', 'STARTSWITH', 'ORA-NUP-USER-'); ca.orderBy('name'); ca.setLimit(LIMIT); ca.query();
  while (ca.next()) {
    var u = new GlideRecord('sys_user');
    if (!USERS[i] || !u.get('user_name', USERS[i])) { log('FAIL no user for row ' + ca.getValue('name')); i++; continue; }
    i++;
    var ex = new GlideRecord('samp_sw_client_access_breakdown_user');
    ex.addQuery('client_access', ca.getUniqueValue()); ex.addQuery('user', u.getUniqueValue()); ex.setLimit(1); ex.query();
    if (ex.next()) { skipped++; continue; }
    created++;
    if (DRY_RUN) { log('would assign ' + u.getValue('user_name') + ' to ' + ca.getValue('name')); continue; }
    var b = new GlideRecord('samp_sw_client_access_breakdown_user');
    b.initialize();
    b.setValue('client_access', ca.getUniqueValue());
    b.setValue('user', u.getUniqueValue());
    b.setValue('user_type', USER_TYPE);
    b.setValue('source', SOURCE);
    if (!b.insert()) { log('FAIL insert ' + ca.getValue('name')); created--; }
  }
  var v = new GlideAggregate('samp_sw_client_access_breakdown_user');
  v.addQuery('source', 'STARTSWITH', 'itam-demo-data;build:sam-oracle-probe');
  v.addAggregate('COUNT'); v.query();
  log((DRY_RUN ? 'DRY ' : 'LIVE ') + 'created=' + created + ' skipped=' + skipped + ' verify: tagged breakdown rows=' + (v.next() ? v.getAggregate('COUNT') : '0') + ' expected(after live)=' + LIMIT);
})();
