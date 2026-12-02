// 144-sam-software-request-check: configuration for a software catalog request check. While an employee fills in a software catalog
// item, the form checks what the person it is for already holds and answers in one of four tiers:
//   same     the same software model (licence allocated to the user or to a device assigned to them, a discovered install, or an
//            open request): Submit is blocked.
//   version  another software model of the same product (a previous version or another edition): warn, justification mandatory.
//   similar  a product with the same content library main category (samp_sw_product.main_category, e.g. Diagramming): warn,
//            justification mandatory.
//   none     nothing found: submit as normal.
// When the request item is created, a business rule re-runs the check on the server and writes the result and the justification
// to the RITM work notes, so approvers and fulfillers see it even if the form check was bypassed. Nothing the platform computes is
// written; the request then follows the item's own flow (Microsoft Visio: Software Procurement Flow).
// Design decisions (user, 2026-12-02): tiered behaviour; similarity = content library main category. Doc: reference/flows/SAM_software_request_check.md.
//
// Writes (configuration a catalog admin would add in the UI; REST here, idempotent by name + tag, re-run updates scripts in place):
//   sys_script_include ITAMSoftwareRequestCheck (global, client callable)        tag in description
//   item_option_new_set "Software entitlement check" (software_entitlement_check) tag in description
//   4 item_option_new on that set                                                found through the tagged set
//   3 catalog_script_client on that set (onLoad, onChange requested for, onSubmit) tag in description
//   sys_script "ITAM software request check note" (sc_req_item, async insert)    tag in description
//   io_set_item links to the items in ITEMS (5 since 2026-12-02 .4)              found through the tagged set
//
//   node scripts/144-sam-software-request-check.mjs                 dry run (default)
//   DRY_RUN=0 ITAM_TARGET_HOST=<host> node scripts/144-sam-software-request-check.mjs
import { DRY_RUN, counts, query, insert, update, confirmInstance, printSummary, sourceTag } from './lib/servicenow.mjs';
import { ITEMS as ITEMS_146 } from './146-sam-software-cat-items.mjs';

const BUILD_VERSION = 'sam-2026.12.02.3'; // .3: persistent field messages (same: error, version/similar: info)
const TAG = sourceTag(BUILD_VERSION);
const TAGQ = 'descriptionSTARTSWITHsource:itam-demo-data';
const SET_NAME = 'software_entitlement_check';
// pc_software_cat_item names: script 141 (Microsoft Visio) and script 146 (Adobe Acrobat, Microsoft Project, Adobe Photoshop, Lucidchart).
// The set works on any item whose model is a software model with a SAM product (stock models without a product only match "same").
const ITEMS = ['Microsoft Visio', ...ITEMS_146.map((i) => i.name)];

const SI_SCRIPT = String.raw`var ITAMSoftwareRequestCheck = Class.create();
ITAMSoftwareRequestCheck.prototype = Object.extendsObject(global.AbstractAjaxProcessor, {
    // Client entry point (GlideAjax): sysparm_user, sysparm_item. Returns JSON {tier, message, matches[]}.
    getCheck: function () {
        return JSON.stringify(this.check(this.getParameter('sysparm_user'), this.getParameter('sysparm_item'), ''));
    },

    // tier: same > version > similar > none (or error). excludeRitm: the request item being checked (server note), not counted as open.
    check: function (userId, itemId, excludeRitm) {
        var out = { tier: 'none', message: '', matches: [] };
        var rank = { none: 0, similar: 1, version: 2, same: 3 };
        if (!userId || !itemId) { out.tier = 'error'; out.message = 'The existing software check could not run (no user or item).'; return out; }
        var item = new GlideRecord('sc_cat_item');
        if (!item.get(itemId) || !item.getValue('model')) { out.message = 'This item has no software model, so no existing software check was run.'; return out; }
        var req = new GlideRecord('cmdb_software_product_model');
        if (!req.get(item.getValue('model'))) { out.message = 'This item is not linked to a software model, so no existing software check was run.'; return out; }
        var reqModel = req.getUniqueValue(), reqProduct = req.getValue('product');
        var reqName = req.getDisplayValue(), reqCat = this._category(reqProduct);
        var self = this;

        function consider(modelId, productId, title, source) {
            if (!productId && modelId) productId = self._modelProduct(modelId);
            var tier = 'none';
            if (modelId && modelId == reqModel) tier = 'same';
            else if (productId && productId == reqProduct) tier = 'version';
            else if (reqCat.id && productId && self._category(productId).id == reqCat.id) tier = 'similar';
            if (tier == 'none') return;
            out.matches.push({ tier: tier, title: title, source: source });
            if (rank[tier] > rank[out.tier]) out.tier = tier;
        }

        var u = new GlideRecord('alm_entitlement_user');
        u.addQuery('assigned_to', userId);
        u.query();
        while (u.next()) {
            var um = u.licensed_by.software_model + '';
            consider(um, '', u.licensed_by.software_model.getDisplayValue(), 'licence allocated to you');
        }
        var d = new GlideRecord('alm_entitlement_asset');
        d.addQuery('allocated_to.assigned_to', userId);
        d.query();
        while (d.next()) {
            consider(d.licensed_by.software_model + '', '', d.licensed_by.software_model.getDisplayValue(), 'licence allocated to your device ' + d.allocated_to.getDisplayValue());
        }
        var i = new GlideRecord('cmdb_sam_sw_install');
        i.addActiveQuery();
        var q = i.addQuery('installed_on.assigned_to', userId);
        q.addOrCondition('assigned_to', userId);
        i.query();
        while (i.next()) {
            consider(i.getValue('software_model'), i.getValue('norm_product'), i.getValue('display_name') + (i.getValue('version') ? ' ' + i.getValue('version') : ''), 'installed on ' + i.installed_on.getDisplayValue());
        }
        var r = new GlideRecord('sc_req_item');
        r.addActiveQuery();
        r.addQuery('requested_for', userId);
        r.addQuery('cat_item.model.sys_class_name', 'cmdb_software_product_model');
        if (excludeRitm) r.addQuery('sys_id', '!=', excludeRitm);
        r.query();
        while (r.next()) {
            consider(r.cat_item.model + '', '', r.cat_item.getDisplayValue(), 'open request ' + r.getValue('number'));
        }

        var best = [];
        for (var k = 0; k < out.matches.length; k++) if (out.matches[k].tier == out.tier) best.push(out.matches[k].title + ' (' + out.matches[k].source + ')');
        var found = best.join('; ');
        if (out.tier == 'same') out.message = 'You already have ' + reqName + ': ' + found + '. It cannot be requested again. Contact the service desk if it is not working.';
        else if (out.tier == 'version') out.message = 'You already have another version or edition of ' + req.product.getDisplayValue() + ': ' + found + '. Tell us why you need ' + reqName + ' as well.';
        else if (out.tier == 'similar') out.message = 'You already have ' + found + ', which is also ' + reqCat.name + ' software. Tell us why you need ' + reqName + ' as well.';
        else out.message = 'No licence, install or open request for ' + reqName + ' or similar ' + (reqCat.name || '') + ' software was found for this person.';
        return out;
    },

    _modelProduct: function (modelId) {
        var m = new GlideRecord('cmdb_software_product_model');
        return m.get(modelId) ? m.getValue('product') : '';
    },

    _cache: {},
    _category: function (productId) {
        if (!productId) return { id: '', name: '' };
        if (this._cache[productId]) return this._cache[productId];
        var p = new GlideRecord('samp_sw_product'), c = { id: '', name: '' };
        if (p.get(productId) && p.getValue('main_category')) c = { id: p.getValue('main_category'), name: p.main_category.getDisplayValue() };
        this._cache[productId] = c;
        return c;
    },

    type: 'ITAMSoftwareRequestCheck'
});`;

const RUN_CHECK = String.raw`
    g_form.setDisplay('sw_check_result', false);
    g_form.setReadOnly('sw_check_detail', true);
    g_form.setValue('sw_check_result', 'pending');
    g_form.setValue('sw_check_detail', 'Checking the software you already have...');
    var ga = new GlideAjax('global.ITAMSoftwareRequestCheck');
    ga.addParam('sysparm_name', 'getCheck');
    ga.addParam('sysparm_user', user);
    ga.addParam('sysparm_item', g_form.getUniqueValue());
    ga.getXMLAnswer(function (answer) {
        var r;
        try { r = JSON.parse(answer); } catch (e) { r = { tier: 'error', message: 'The existing software check could not run. You can still submit; the fulfiller will check.' }; }
        g_form.clearMessages();
        g_form.hideFieldMsg('sw_check_detail', true);
        g_form.setValue('sw_check_result', r.tier);
        g_form.setValue('sw_check_detail', r.message);
        if (r.tier == 'same') {
            g_form.setMandatory('sw_justification', false);
            g_form.setDisplay('sw_justification', false);
            g_form.showFieldMsg('sw_check_detail', 'You already have this software, so this request cannot be submitted.', 'error');
            g_form.addErrorMessage(r.message);
        } else if (r.tier == 'version' || r.tier == 'similar') {
            g_form.setDisplay('sw_justification', true);
            g_form.setMandatory('sw_justification', true);
            g_form.showFieldMsg('sw_check_detail', 'You already have related software. Add a justification to continue.', 'info');
            g_form.addInfoMessage(r.message);
        } else {
            g_form.setMandatory('sw_justification', false);
            g_form.setDisplay('sw_justification', false);
        }
    });`;

const CLIENT_SCRIPTS = [
  { name: 'ITAM sw check - onLoad', type: 'onLoad', script: `function onLoad() {\n    var user = g_form.getValue('sw_requested_for') || g_user.userID;${RUN_CHECK}\n}` },
  { name: 'ITAM sw check - requested for', type: 'onChange', variable: 'sw_requested_for', script: `function onChange(control, oldValue, newValue, isLoading) {\n    if (isLoading || !newValue) return;\n    var user = newValue;${RUN_CHECK}\n}` },
  { name: 'ITAM sw check - onSubmit', type: 'onSubmit', script: String.raw`function onSubmit() {
    var t = g_form.getValue('sw_check_result');
    if (t == 'pending') { g_form.addErrorMessage('Still checking the software you already have. Try again in a moment.'); return false; }
    if (t == 'same') { g_form.clearMessages(); g_form.addErrorMessage(g_form.getValue('sw_check_detail')); g_form.showFieldMsg('sw_check_detail', 'You already have this software, so this request cannot be submitted.', 'error'); return false; }
    return true;
}` },
];

const VARIABLES = [
  { name: 'sw_requested_for', question_text: 'Requested for', type: '31', order: '100', mandatory: 'true', default_value: 'javascript:gs.getUserID()', reference: 'sys_user' },
  { name: 'sw_check_detail', question_text: 'Existing software check', type: '2', order: '200', mandatory: 'false', read_only: 'true' },
  { name: 'sw_justification', question_text: 'Why do you need this software?', type: '2', order: '300', mandatory: 'false' },
  { name: 'sw_check_result', question_text: 'Check result', type: '6', order: '400', mandatory: 'false', read_only: 'true' },
];

const BR_SCRIPT = String.raw`(function executeRule(current, previous) {
    var link = new GlideRecord('io_set_item');
    link.addQuery('sc_cat_item', current.getValue('cat_item'));
    link.addQuery('variable_set.internal_name', 'software_entitlement_check');
    link.setLimit(1);
    link.query();
    if (!link.hasNext()) return;
    var res = new global.ITAMSoftwareRequestCheck().check(current.getValue('requested_for'), current.getValue('cat_item'), current.getUniqueValue());
    var note = 'Existing software check at submission: ' + res.tier.toUpperCase() + '\n' + res.message;
    var formTier = current.variables.sw_check_result + '';
    if (formTier && formTier != res.tier) note += '\nThe form check showed "' + formTier + '".';
    var just = current.variables.sw_justification + '';
    if (just) note += '\nRequester justification: ' + just;
    var ritm = new GlideRecord('sc_req_item');
    if (ritm.get(current.getUniqueValue())) { ritm.work_notes = note; ritm.update(); }
})(current, previous);`;

async function upsert(table, keyQuery, fields, label) {
  const rows = await query(table, keyQuery, ['sys_id', ...Object.keys(fields)], 2);
  if (rows.length > 1) throw new Error(`${label}: ${rows.length} rows match ${keyQuery}`);
  const row = rows[0];
  if (row) {
    const diff = Object.keys(fields).filter((k) => String(row[k] ?? '') !== String(fields[k]));
    if (!diff.length) { console.log(`SKIP    ${label}`); counts.skipped++; return row.sys_id; }
    if (DRY_RUN) { console.log(`WOULD   update ${label} (${diff.join(', ')})`); counts.updated++; return row.sys_id; }
    await update(table, row.sys_id, fields);
    console.log(`UPDATED ${label} (${diff.join(', ')})`); counts.updated++;
    return row.sys_id;
  }
  if (DRY_RUN) { console.log(`WOULD   create ${label}`); counts.created++; return `dry:${label}`; }
  const made = await insert(table, fields);
  console.log(`CREATED ${label} (${made.sys_id})`); counts.created++;
  return made.sys_id;
}

async function main() {
  await confirmInstance();
  console.log(`Build: ${BUILD_VERSION}`);
  await upsert('sys_script_include', `api_name=global.ITAMSoftwareRequestCheck^${TAGQ}`, {
    name: 'ITAMSoftwareRequestCheck', api_name: 'global.ITAMSoftwareRequestCheck', client_callable: 'true', active: 'true', access: 'public',
    script: SI_SCRIPT, description: `${TAG};purpose:software catalog existing-software check (same / version / similar)`,
  }, 'script include ITAMSoftwareRequestCheck');

  const setId = await upsert('item_option_new_set', `internal_name=${SET_NAME}^${TAGQ}`, {
    title: 'Software entitlement check', name: 'Software entitlement check', internal_name: SET_NAME, type: 'one_to_one', order: '100', display_title: 'false',
    description: `${TAG};purpose:checks the requester's existing software before a software request`,
  }, 'variable set Software entitlement check');

  const varIds = {};
  for (const v of VARIABLES) {
    varIds[v.name] = await upsert('item_option_new', `variable_set=${setId}^name=${v.name}`, { ...v, variable_set: setId, active: 'true' }, `variable ${v.name}`);
  }
  for (const c of CLIENT_SCRIPTS) {
    await upsert('catalog_script_client', `name=${c.name}^${TAGQ}`, {
      // cat_variable (the onChange variable, "IO:<variable sys_id>") is dropped by a REST write (verified 2026-12-02): it is set by
      // 144-sam-software-request-check.server.js, and verify() checks it.
      name: c.name, type: c.type, applies_to: 'set', variable_set: setId,
      ui_type: '10', applies_catalog: 'true', applies_req_item: 'false', applies_sc_task: 'false', active: 'true', script: c.script,
      description: `${TAG};purpose:software request existing-software check`,
    }, `client script ${c.name}`);
  }
  await upsert('sys_script', `name=ITAM software request check note^collection=sc_req_item^${TAGQ}`, {
    name: 'ITAM software request check note', collection: 'sc_req_item', when: 'async_always', action_insert: 'true', action_update: 'false', active: 'true',
    order: '200', script: BR_SCRIPT, description: `${TAG};purpose:writes the existing software check result to the RITM work notes`,
  }, 'business rule ITAM software request check note');

  for (const name of ITEMS) {
    const items = await query('pc_software_cat_item', `name=${name}^active=true^metaSTARTSWITHsource:itam-demo-data`, ['sys_id'], 2);
    if (items.length !== 1) throw new Error(`expected 1 tagged active item "${name}", found ${items.length}`);
    await upsert('io_set_item', `sc_cat_item=${items[0].sys_id}^variable_set=${setId}`, { sc_cat_item: items[0].sys_id, variable_set: setId, order: '100' }, `set on item ${name}`);
  }
  return verify();
}

async function verify() {
  const [set] = await query('item_option_new_set', `internal_name=${SET_NAME}^${TAGQ}`, ['sys_id'], 2);
  if (DRY_RUN && !set) return 'NOT CREATED (dry run)';
  const si = await query('sys_script_include', `api_name=global.ITAMSoftwareRequestCheck^active=true^client_callable=true^${TAGQ}`, ['sys_id'], 2);
  const vars = await query('item_option_new', `variable_set=${set.sys_id}^active=true`, ['name'], 10);
  const cs = await query('catalog_script_client', `variable_set=${set.sys_id}^active=true^${TAGQ}`, ['type', 'cat_variable'], 10);
  const [rf] = await query('item_option_new', `variable_set=${set.sys_id}^name=sw_requested_for`, ['sys_id'], 1);
  const bound = cs.some((c) => c.type === 'onChange' && c.cat_variable === `IO:${rf?.sys_id}`);
  const br = await query('sys_script', `name=ITAM software request check note^active=true^${TAGQ}`, ['sys_id'], 2);
  const links = await query('io_set_item', `variable_set=${set.sys_id}`, ['sc_cat_item.name'], 10);
  const checks = [
    ['script include client callable', si.length === 1],
    [`variables ${vars.length}/${VARIABLES.length}`, vars.length === VARIABLES.length],
    [`client scripts ${cs.length}/${CLIENT_SCRIPTS.length}`, cs.length === CLIENT_SCRIPTS.length],
    ['onChange bound to sw_requested_for (run the .server.js if not)', bound],
    ['business rule', br.length === 1],
    [`set on ${ITEMS.join(', ')}`, ITEMS.every((n) => links.some((l) => l['sc_cat_item.name'] === n))],
  ];
  checks.forEach(([k, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'}    ${k}`));
  return checks.every(([, ok]) => ok) ? 'PASS' : 'FAIL';
}

main().then(printSummary).catch((e) => { console.error(e.message); counts.failed++; printSummary('FAIL'); process.exitCode = 1; });
