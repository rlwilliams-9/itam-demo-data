# Source Tag Convention

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-22 (rlwap4; tag round-trip checked on `cmdb_hardware_product_model` only); base-data exception section added 2026-11-17 on patch 5b (scripts 123-125 dry runs, nothing written)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Connection and write-safety rules: `Connecting_to_an_instance.md`. Every record a script in `scripts/` creates carries the same source tag, so demo data can be found, audited and cleaned up, and is never confused with the platform sample data or real data. rlwap4 has no source tag on any existing row (see `rlwap4_ham_baseline.md`).

## The tag

```
source:itam-demo-data;build:<BUILD_VERSION>
```

- `source:itam-demo-data` is constant. It is the part every query and cleanup filter uses.
- `build:<BUILD_VERSION>` is the script's single version stamp constant (CLAUDE.md "one version stamp per build"), for example `ham-2026.10.22.1`. It records which build wrote the row. It is never used to find rows.
- The tag uses `:` not `=` on purpose. Verified 2026-10-22: `description` on `cmdb_hardware_product_model` is an HTML field and stored `=` as `&#61;`, which broke the filter. `:` and `;` store unchanged: the filter `STARTSWITHsource:itam-demo-data` matched all 8 rows after the correction run.
- Find all demo rows on a table: `<tag field>STARTSWITHsource:itam-demo-data`.
- Where a field already holds user-facing text, the tag goes at the start of the field value only if the field is not shown in list or card views; otherwise use another field from the table below.

## Why a text tag in an existing field

No dedicated column exists, and adding one (`u_source` on `alm_asset`, `cmdb_model`, `cmdb_ci`) is a schema change that needs an update set and would differ between instances. Checked on rlwap4 2026-10-22: `alm_asset` has `comments` (string, 4000) and no source or `u_` field; `cmdb_ci` has `comments` and `discovery_source` (40) but no `u_` field. The text tag is invisible in list views. For the two fields people do see, asset tag and CI name, the naming convention below makes demo rows recognisable at a glance. Models and other reference rows get no visible prefix (their names are what a workshop shows). Model names may be normalized or un-normalized, as the scenario needs; the tag in `description` is the only marker on a model.

If a dedicated field is wanted later, change this doc and the scripts together; do not run both conventions at once.

## Tag field per table

| Table | Tag field | Status |
|---|---|---|
| `cmdb_hardware_product_model` | `description` | Chosen. HTML field (`translated_html`): escapes `=`, hence the `:` tag. Verified 2026-10-22 |
| `alm_hardware` | `comments` | Chosen. Verified 2026-10-22: written and read back unchanged on 40 assets (asset tags `ITD-HW-` also kept). Field exists on `alm_asset` (string, 4000). UNVERIFIED how it shows on the form | Assets a build creates for itself (script 128) add `;purpose:provision <run id>.<item key>#<n>;` after the tag; the trailing `;` keeps `#1` from matching `#10`, and the recipes find their assets with `commentsLIKEpurpose:provision <key>#`. The stocked estate (script 162, run on rlwbz1 2026-12-30) adds `;purpose:estate-use <user name>#<slot>;` or `;purpose:estate-stock <room>.<model>.<substate>#<n>;`, its natural key. A computer of the estate that a story uses gets the `purpose:provision` marker as well, added at the end by script 164 (not run yet).
| `cmdb_ci` and children | `comments` | Chosen; verified 2026-10-22 on 40 CIs. The platform makes a CI with blank comments: script 163 tags the ones of the stocked estate. Field exists on `cmdb_ci`. Do not use `discovery_source`: it feeds reconciliation (UNVERIFIED how) |
| `cmdb_hardware_model_lifecycle` | `description` | Chosen 2026-10-26; verified on the live run (66 rows read back unchanged). Plain string (inherited from `cmdb_model_lifecycle`), shown on the form. Value is the tag plus `;basis:<where the date came from>`. Natural key: model + `lifecycle_type=internal` + `lifecycle_phase`. Publisher rows (`lifecycle_type=publisher`, written by the HAM lifecycle job) are never touched. |
| `ast_contract` | `description` | Chosen 2026-10-26 (scripts 08 and 09). Verified 2026-10-27: written by REST and by a server-side script and read back unchanged on 7 contracts (plain `string`, max 4000, shown on the form). Value is the tag plus `;purpose:<why>`. Natural key: `vendor_contract` (Contract number, mandatory), prefix `ITD-CTR-`, which is also the visible marker. `state`, `substate`, and (while not draft) `starts`, `ends`, `contract_model` cannot be written over REST: see `rlwap4_contract_notes.md` |
| `fm_contract_rate_card` | `description` | Chosen 2026-10-26 (script 08, 09). Verified 2026-10-27: read back unchanged on 7 rate cards (inherited from `fm_rate_card`: `string`, max 4000). Natural key: `name` (max 40), prefix `ITD-RC-`. A POST for a contract that is not draft or active returns HTTP 403 |
| `clm_m2m_contract_asset`, `clm_m2m_rate_card_asset` | none | No free-text field. Found and cleaned up through the tagged parent (`contract.vendor_contract` or `rate_card.name` with the `ITD-` prefixes). Natural key: parent + asset |
| `fm_expense_line` | none | Not written by a script: the platform's cost processor (`FMCostProcessor`, daily job "Process FM Costs" and script 10) creates the lines. No tag field; find them by `rate_card.name` prefix `ITD-RC-` (source `ast_contract`). Auto-created lines for asset creation (category `configuration`) also exist on the demo assets and are not ours |
| `sysapproval_approver` | `comments` | Script 08 (server side) sets the comment on the approval it approves, to the tag plus `;approved by the build script`. Find by `document_id` of a tagged contract |
| `alm_m2m_stockroom_model`, `alm_stock_rule` | none | No free-text field. Found through the tagged model plus the stockroom (Southern California Warehouse). Natural key: stockroom + model. Verified 2026-10-27: the platform creates the m2m row itself when an asset is stocked; a POST to `alm_stock_rule` over REST returns HTTP 403, so rules are written by `12-stock-rules.server.js`. A `vendor` rule is aborted by the business rule "Managed Stockroom for Vendor" unless the stockroom has a manager with an email; the build uses `restocking_option` = stockroom with a parent stockroom |
| `alm_transfer_order`, `alm_transfer_order_line`, `sn_itam_common_shipment`, `sn_hamp_asset_audit` | none (text markers) | Scripts 14 and 16. No tag field on the order header, the shipment (its `carrier_status_detail` is free text but the platform creates shipments, so nothing is written there any more) or the audit. Lines carry tracking number `ITD-TRK-<key>` (written at insert, confirmed when the Ship task is closed); the platform-created shipment carries the same tracking number; orders are found through their lines. Audits: `type` starts with `ITD demo`. A tag written to a line's `return_reason` is dropped by the platform. Verified 2026-10-27 |
| `cmdb_sam_sw_install` | `instance_key` (marker only) | Chosen 2026-10-27 (script 30). The table has no free-text or comments field. Value is the constant `source:itam-demo-data` with no build stamp, because `instance_key` is part of the install's identity and must not change between builds (the build stamp is in the script and the manifest). Natural key: `installed_on` + `display_name` + `version`. Do not set `serial_number` on an install: the platform's "Build Primary Key" rule then uses it as the primary key, which would bucket every install into one discovery model. UNVERIFIED until the probe run reads it back |
| `cmdb_software_product_model` (SAM) | `description` | Chosen 2026-10-27 (script 31). Created by the platform class `AutomaticSMRCreation`, which leaves `description` empty; the script then writes the tag. Natural key: `name` + `product` + tag |
| `alm_license` | `comments` | Chosen 2026-10-27 (script 32). Inherited from `alm_asset`. Natural key: `software_model` + tag |
| `samp_sw_reclamation_rule`, `samp_m2m_rule_product` | none (name prefix) | Script 34, 2026-10-27. The rule has a `source` string field of unverified meaning, so it is not used. Marker: rule name starts `ITD - `; natural key rule name; link rows found through the tagged rule |
| `samp_sw_reclamation_candidate` | `description` | Script 36, 2026-10-27. Task field, plain text. Value is the tag. Natural key: `software_install` |
| `samp_sw_usage` | none | Script 38, 2026-10-28. No free-text field; rows are written by the platform integration class from tagged installs. Found through `configuration_item` = host of a tagged install and `norm_product`. Natural key: the platform's primary key (md5 of host, user, product) |
| `pc_hardware_cat_item`, `pc_software_cat_item` | `meta` | Scripts 141, 142, 146 (2026-11-30, 2026-12-02). Search keywords field, not shown on the item page. Natural key: item name + tag |
| `sc_cat_item` (stock items) | none | Script 142 sets the stock "Standard Laptop" `active=false`; its original state (active) is recorded in the HAM manifest so it can be restored |
| `sys_script_include`, `item_option_new_set`, `catalog_script_client`, `sys_script` | `description` | Script 144 (2026-12-02). Value is the tag plus `;purpose:<why>`. Natural keys: api name; set internal name; client script name (max 40 characters); business rule name + table |
| `item_option_new`, `io_set_item` | none | Found through the tagged variable set (`variable_set`); natural key set + variable name, set + item |
| `cmdb_software_product_model` created through the UI | `description` | Script 145 tags the models the form created (Visio 2016 Standard, Lucidchart), as script 31 does |
| `alm_entitlement_user`, `alm_entitlement_asset` | none | No free-text field. Found through the tagged entitlement (`licensed_by.comments`) |
| `sys_user` (`title` only) | none (base data) | Script 148 (2026-12-07, live run, 586 rows written). Base users, no tag field: only empty titles (and a leftover `itam-demo-data` marker title) are written, so every changed row had no real title before. The change is listed in syslog (`TITLES SET <user_name> '<old>' -> '<new>'`). Scope is active people, not system or service accounts (filter in the script header) |
| `core_company` | `notes` | Script 155 (run on rlwbz1 2026-12-30, where it had nothing to add). Only companies the script creates are tagged; an existing company that only gets its Manufacturer or Vendor flag turned on is base data and gets no tag. Natural key: name |
| `sys_user_group`, `sysrule_approvals`, `sys_properties` | `description` | Script 156 (written 2026-12-29, not run yet). Value is the tag plus `;purpose:<why>`. Natural keys: group name; rule name + table; property name |
| `sys_user_grmember` | none | No free-text field. Found through the tagged group (script 156) |
| `sys_user` (standard set) | none (`employee_number` prefix `ITD-P-`) | Script 158 (run on rlwbz1 2026-12-30). People it adds carry an employee number starting `ITD-P-`. Base people it changes get no marker: every change is a syslog line with the old value (`STDPEOP CHANGED ...`). Natural key: `user_name` |
| `cmn_department` | `description` | Script 158 (run on rlwbz1 2026-12-30), only on a department it adds; its groups use `sys_user_group.description`. Natural key: name |
| `sys_user_has_role` | none | Script 158 (run on rlwbz1 2026-12-30): two people, listed in the script. Natural key: user + role |
| `cmn_location`, `sn_itam_common_shipping_carrier` | none | Script 157 (run on rlwbz1 2026-12-30; carriers also script 22). Natural key: name |
| `alm_stockroom` | `description` | Script 159 (run on rlwbz1 2026-12-30), only on a stockroom it adds. Natural key: name |
| `sn_itam_common_m2m_stockroom_channel` | none | Scripts 26 and 159. Natural key: base stockroom + channel stockroom + inbound |
| `pc_vendor_cat_item` | none (`product_id` ends `-VC`) | Scripts 23 and 160. Natural key: model + vendor |
| Other tables | not decided | Add a row here, after reading the table, before the first script that writes it |

A script must not write a table that is not in this table.

## Naming: asset tag and CI name

Prefix `ITD` (ITAM demo) on both. Existing rlwap4 asset tags are `P1000xxx` (894 rows, no duplicates, read 2026-10-22), so `ITD-` cannot collide. Existing CI names are model names (`PowerEdge T610`), not hostnames.

| Field | Pattern | Example |
|---|---|---|
| `alm_asset.asset_tag` | `ITD-HW-<seq6>` | `ITD-HW-000001` |
| `cmdb_ci.name` | `ITD-<type>-<seq6>` | `ITD-LT-000001` |

- `<seq6>` is a zero-padded sequence assigned in manifest order. An asset and its CI share the same number, so `ITD-HW-000001` links to `ITD-LT-000001`. The sequence is never reused or renumbered, even if a row is deleted.
- `<type>`: `LT` laptop, `DT` desktop, `SV` server, `NW` network gear, `PR` printer. Add a code here before a script uses it.
- Other asset families get their own middle code when built (`ITD-SW-` for software, for example), added here first.
- The name is a recognition aid and a lookup help only. The text tag stays the authoritative marker, because a person can rename a CI or retag an asset.
- Filters: `asset_tagSTARTSWITHITD-` and `nameSTARTSWITHITD-`.
- Verified 2026-10-22: rlwap4 keeps the `asset_tag` written on insert.

## Natural keys

Tags mark ownership; they are not the lookup key. Scripts look up by a stable natural key (CLAUDE.md), so re-running never duplicates:

| Table | Natural key |
|---|---|
| `cmdb_hardware_product_model` | `manufacturer` + `model_number` (name is not unique; the base-system data has same-name models) |
| `alm_hardware` | `serial_number`; the asset tag follows the naming section above |
| `cmdb_ci` children | the CI name from the naming section above |

A row found by natural key **without** the tag is not demo data. The script skips it and reports it; it never adopts or edits it. The one exception is the base-data fixes below.

## Exception: base-data fixes (scripts 123, 124, 125; added 2026-11-17)

Scripts `123-base-cpu-ram.server.js`, `124-base-os-by-make.server.js` and `125-base-host-env-owner.server.js` edit **untagged** CIs on purpose, to bring base data up to the realistic values in `reference/tables/CMDB_Base_Data_Realism.md`. The exception is narrow:

- **What may be written:** only plain, user-editable CI fields, fill-only unless stated: CPU and RAM fields (123), `os` and `os_version` (124; corrective only for a real Mac showing Windows), `environment` and `assigned_to` (125). No deletes, no computed fields (`install_status`, `state`, `stage`, `substatus` and similar), no platform-made tables. No inserts, with one exception (2026-12-30): with `ADD_CHOICES = true` script 124 adds the operating system choices its rows need to `sys_choice`, logged as `BDOS ADDED <BUILD_VERSION> ... sys_choice <sys_id>`.
- **Bulk update, confirmed per run:** each live run (`DRY_RUN = false`) needs the user's explicit confirmation for that run, after they have read the dry-run plan. A confirmation does not carry over to a later run or another instance. rlwap2 is reference-only and is never written.
- **The rows stay untagged.** The scripts do not add the source tag to base rows: a tag would make them look like demo data, and a demo cleanup (tag filter) would then pick them up.
- **`SCOPE`:** each script has `var SCOPE = 'base';` (`'base'`, `'demo'` or `'all'`). `'demo'` and `'all'` apply the same fill-only rules to tagged rows.

### Finding a changed base row afterwards (audit)

1. **Syslog, the primary record.** A live run logs one line per changed CI: `<PREFIX> SET <BUILD_VERSION> <name> [<class>] <sys_id> <field changes, with the old value where there was one>`. Prefixes: `BDCPU` (123), `BDOS` (124), `BDHOST` (125). Query `syslog` with `messageSTARTSWITHBDCPU SET base-` (or the full build stamp, for example `base-2026.11.17.1`). The start line of each run logs `DRY_RUN`, `SCOPE` and the user it ran as. Syslog is rotated by the instance's table cleanup, so copy the lines out if they must be kept.
2. **`sys_updated_on` and `sys_updated_by`.** The changed CIs carry the run time and the running user (the admin on Scripts - Background, `system` through the MCP tool). Combine with the syslog time window; on its own this is not proof, because any later edit moves it.
3. **Field history (`sys_audit`).** Where the CI table is audited, the field change with its old value is in the record's history. Whether `cmdb_ci` and its children are audited on a given instance is `UNVERIFIED` (not read on rlwap4).

## Cleanup

Deletes need explicit user confirmation even with `DRY_RUN=0`. A cleanup lists the rows matching the tag filter, grouped by table and `build:`, and waits for the user to confirm the counts.
