Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18 | Verified: 2026-10-28 (sources, dedup, exclusion, rlwap4 reads); 2026-10-29 (field reference compared with the rlwap4 dictionary)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM discovery sources, install records, de-duplication and exclusion

Sources: c_SAMDiscovery, c_DiscoveryModels, sam-software-discovery, third-party-discovery-sam, configure-third-party-discovery, sam-file-based-discovery, sccm-*, configure-sccm-sam, sam-agentclientcollector, deduplicat*, delete-disco-entries-sam, exclude-software-assets-cis, view-install-usage, swmodel-swinstall-rel, software-installation-fields; rlwap4 reads 2026-10-28. Field lists for `cmdb_sam_sw_install` and the discovery model are in the last section of this page (merged from the former `SAM_Installs_and_Discovery.md` on 2026-10-29); how installs were written on rlwap4 is in `rlwap4_sam_baseline.md`.

## Where installs come from

| Source | Mechanism | Notes |
|---|---|---|
| ServiceNow Discovery (patterns) | Patterns write to `cmdb_sam_sw_install`; business rule gets or creates the discovery model | Base patterns for Citrix XenApp/XenDesktop, VMware vCenter, SQL Server, Exchange, Oracle DB |
| Microsoft SCCM | Legacy plugins 2012 v2 / 2016 (deprecated; use SG Connector for SCCM) | Usage plugins import monthly into `samp_sw_usage` via scheduled imports (SAMP Usage Import etc.); only products with a reclamation rule, and `Reclamation type` must match the import. CSD (`sn_csd`, active on rlwap4) does uninstall |
| Third-party via IRE | **Tested 2026-10-28 (script 47): `cmdb_sam_sw_install` cannot be sent as an IRE item** (error `IDENTIFICATION_RULE_MISSING`, "Non-CMDB CI class is not allowed as top level item"; relations to it also rejected, and relation type `Installed on::Installs` does not exist in `cmdb_rel_type`). The CI item was abandoned with it; nothing was written. How a payload carries installs is UNVERIFIED (candidate: software CI class `cmdb_ci_spkg` / `cmdb_software_instance`, then the migration action). Documented shape: CI payload with software installs sent to the IRE REST API (include `sys_class_name` so CI is not reclassified); property `com.snc.samp.ire.datasource.integration` must be true (false on rlwap4); role `sam_developer` | Same publisher+display name+version from several sources overwrites; differing values create another row. Domain of caller is stamped |
| Agent Client Collector | Agent inventory and usage on endpoints | Store app, UNVERIFIED on rlwap4 |
| File Signature Normalization | `com.snc.file_signature_normalization`: file sets matched to content in CDS, unmatched go to `cmdb_unidentified_file_set` (sam_admin can add a custom file rule). Discovery models from this path are NOT auto-normalized and are skipped by scheduled normalization; duplicates arrive inactive | Role `file_normalization_admin`; tables `samp_file_set` not found by that name on rlwap4 |
| "SAM - Software Asset Connections" job | Creates installs from CIs whose class is in `cmdb_sam_sw_name_mapping` (7 rows: Oracle DB, MySQL, MSSQL, WebLogic, GlassFish, Exchange) | Daily |
| Migration | `cmdb_software_instance` -> `cmdb_sam_sw_install` script after install | Classic Administration action |
| Builder stand-in | Background script as system writing raw values (REST insert is blanked by ACLs) | `rlwap4_sam_baseline.md` |

Rlwap4 state 2026-10-28: `cmdb_sam_sw_install` 97 rows (all `discovery_source` ServiceNow, all `active`), `cmdb_sam_sw_discovery_model` 10.

## Install -> discovery model -> software model

Primary key (built by a before-insert business rule): publisher + display name + version (serial number if set; avoid it). Lookup is exact first, then rounds down to major version (8.0.4 -> 8.0). Software models match discovery models by normalized publisher+product and version/edition conditions; weekly job stamps `model`; reconciliation then sets `software_model`, results and flags on installs. A manual `model` with `automatched` false is preserved. If a matching model has an install condition it is ignored in favour of a plain model.

## Duplicates

- Same publisher, product, version, edition seen by several sources create several installs, initially `active` false for the losers. Job **SAM - Deduplicate Install Table** (daily) leaves one active (`deduplicated`, `primary_install` self-reference). Default winner for IBM: ILMT/BigFix installs over Discovery/ASP; flip with property `com.snc.samp.ibm.use_samp_ibm_licensing`. Workspace has Deduplication rules under License operations > Administration (table name UNVERIFIED; `samp_sw_dedup_rule` does not exist).
- File-based duplicates (same CI, different source) are inactive until the duplicate is removed.

## Removing and excluding installs

- Uninstalled software is not removed automatically: delete rows with the Table API (role `sam_developer`), per CI or publisher.
- **Exclude devices:** add boolean field (e.g. `u_exclude_from_sam`) to `cmdb_ci_hardware`, name it in property `com.snc.samp.exclude_device_flag` (empty on rlwap4), job "SAM - Adjust Installs for excluded CIs" excludes or restores their installs. Clear the property to bring everything back.
- Retired-server cleanup runs as a job (see `rlwap2_sam_job_summaries.md`).

## Reconciliation view of installs (view-install-usage)

Workspace License operations > Products with installs > product > License usage shows a four-level node map: product -> version/edition nodes -> licensing status (licensed, unlicensed, requires action, ignored) -> installation groups with the licenses used; header shows reconciliation number and time. Needs a completed reconciliation, so it is empty before one runs. Role named in the doc `sam_manager` (UNVERIFIED role).

## samp_m2m_candidate_install (label Software Installations): CORRECTION

Docs call it a migration target. On rlwap4 it holds 21 rows, one per removal candidate install: `reclamation_candidate` (ref `samp_sw_reclamation_candidate`, mandatory, read-only), `software_install` (ref `cmdb_sam_sw_install`), `installed_on` (ref `cmdb_ci`), `product` (`samp_sw_product`), `publisher` (`core_company`), `software_model`, read-only `display_name`. Platform-written by the reclamation jobs ("SAM - Updating Existing Reclamation Candidates" re-attaches matching installs). Do not seed.

## Install ACL and input boundary (recap)

`cmdb_sam_sw_install` create and `*` write are `nobody`; discovery/integration contexts run as system. Only `edition` (sam_admin) and `omit_from_suites` (sam) have field write ACLs. See baseline note for the working stand-in and the rule that only raw values are input.

## Demo-data levers

- **Create:** CIs (`cmdb_ci_computer` etc. with `assigned_to`, optionally the exclude flag), raw installs on them (publisher, display name, version, install date, last scanned), usage rows if reclamation is shown, name-mapping is already seeded.
- **Platform produces:** discovery models, normalization, `norm_*` on installs, `assigned_to` (daily job), dedup flags, `software_model`, `is_reconciled`, `unlicensed_install`, node maps.
- **Must exist for the feature to show something:** installs with recognisable vendor strings; for the node map, entitlements + model + a reconciliation run; for dedup, two installs of the same key with different `discovery_source` (UNVERIFIED how the dedup job orders them); for File Signature screens, file sets (not seeded).
- Enable `ire.datasource.integration` only if a demo needs IRE-sourced scheduled jobs (property change is a write; list it for the lead).

## Field reference (from the former SAM_Installs_and_Discovery.md)

First written from rlwap2 on 2026-10-22 as own fields from `sys_dictionary`; compared with the rlwap4 dictionary on 2026-10-29. Where this section and the sections above differ, the sections above (read on rlwap4) win; in particular, install fields are written as raw values only, never `norm_*`, `software_model` or result fields.

### Tables

| Table | Label | Parent | Scope | Rows |
|---|---|---|---|---|
| `cmdb_sam_sw_install` | Software Installation | none (root) | global | 99 |
| `cmdb_sam_sw_discovery_model` | Software Discovery Model | none (root) | global | 14 |
| `cmdb_sam_sw_name_mapping` | Software Installation Name Mapping | none (root) | global | 7 |

No field is mandatory at dictionary level on any of the three (verified).

### cmdb_sam_sw_install

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `installed_on` | reference | `cmdb_ci` | No | The CI hosting the install. |
| `discovery_model` | reference | `cmdb_sam_sw_discovery_model` | No | Raw discovered name/version bucket; normalization hangs off this. |
| `display_name` | string | | No | Sample rows: package names (e.g. `gnome-software`). |
| `discovery_source` | string | | No | Sample rows: `ServiceNow`. |
| `publisher`, `version`, `edition`, `prod_id`, `serial_number` | string | | No | Raw discovered values (`edition` is the "Edition override"). |
| `install_date`, `last_used`, `last_scanned` | date/time | | No | |
| `norm_product` | reference | `samp_sw_product` | No | Normalized product. Empty on the 3 sampled rows. |
| `norm_publisher` | reference | `core_company` | No | Normalized publisher. |
| `software_model` | reference | `cmdb_software_product_model` | No, read-only | "Minimum viable software model"; set by SAM, not by hand. Empty on sampled rows. |
| `software_model_source`, `software_model_result` | string / reference `samp_software_model_result` | | read-only | Result links. |
| `product_result`, `license_metric_result` | reference `samp_product_result`, `samp_license_metric_result` | | read-only | Written by reconciliation. |
| `entitlement` | reference | `alm_entitlement` | No | Allocation to an entitlement. |
| `assigned_to` | reference | `sys_user` | read-only | Set by job "Set assigned_to on Licensable Install Records". |
| `active`, `is_reconciled`, `is_allocated`, `is_classified`, `allocation_needed`, `unlicensed_install`, `deduplicated` | boolean | | read-only | State flags maintained by SAM jobs. Sample rows: `active=true`, `is_reconciled=false`. |
| `reconciliation_state` | integer | | read-only | |
| `primary_install` | reference | `cmdb_sam_sw_install` | No | Self-reference (duplicates / primary). |
| `inferred_suite`, `inferred_suite_product`, `inferred_suite_level`, `omit_from_suites` | reference `cmdb_software_product_model` / `samp_sw_product` / integer / boolean | | No | Suite inference. |
| `cloud_provider`, `cloud_host_type`, `cloud_service_type`, `cloud_license_type` | string | | read-only except license type | Cloud stamping. |
| `instance_key`, `primary_key` | string | | No | Natural-key candidates for idempotency (UNVERIFIED how SAM populates them). |
| `discovery_source` + `sys_class_name` | | | | Class `cmdb_sam_sw_install` on sampled rows; subclasses UNVERIFIED. |

### cmdb_sam_sw_discovery_model

Unique raw (publisher, product, version) record that installs point to. Own fields, all non-mandatory:

| Field | Type | Reference | Notes |
|---|---|---|---|
| `display_name`, `primary_display_name`, `publisher`, `version`, `prod_id` | string | | Raw discovered values; mostly read-only. |
| `norm_publisher` | reference | `core_company` | Normalized publisher. |
| `norm_product` | reference | `samp_sw_product` | Normalized product. |
| `norm_version`, `norm_full_version`, `norm_edition`, `norm_platform` | string | | Normalized attributes. |
| `norm_language` | reference | `samp_language` | |
| `model` | reference | `cmdb_software_product_model` | Software model this discovery model maps to. |
| `software_package` | reference | `samp_sw_package` | Matched content package (read-only). |
| `norm_type` | string | | How it was normalized (values UNVERIFIED). |
| `status` | string | | Normalization status (read-only; values UNVERIFIED; "manually normalized" referenced by jobs). |
| `normalization_rule` / `rule_table` | document_id / short_table_name | | Rule that matched (read-only). |
| `suggested_normalization_rule` / `suggested_rule_table` | document_id / short_table_name | | Suggestions. |
| `automatched`, `approved`, `reported`, `low_confidence` | boolean | | |
| `ml_norm_status`, `ml_model_version`, `ml_prediction_values` | string / simple_name_values | | ML normalization output on rlwap2. **Not in the rlwap4 dictionary (checked 2026-10-29).** |
| `install_count` | integer | | Read-only; refreshed by normalization job. |
| `exclude_from_content_service` | boolean | | Keeps a row out of Premium Content Upload. |
| `product_hash`, `version_hash` | string | | Read-only hashes. |
| `lifecycle_report` | reference | `sam_sw_product_lifecycle_report` | |

### cmdb_sam_sw_name_mapping

Own fields: `class_name`, `publisher`, `product` (all strings, non-mandatory). Each row names a CMDB class whose records become installs. Rows seen: Oracle Database Server (`cmdb_ci_db_ora_instance`, `cmdb_ci_cloud_database`), MySQL Server (`cmdb_ci_db_mysql_instance`), GlassFish (`cmdb_ci_appl_glassfish`), WebLogic (`cmdb_ci_app_server_weblogic`), Microsoft SQL Server (`cmdb_ci_db_mssql_instance`), Exchange Server (`cmdb_ci_exchange_mailbox`).

### How the first version said these tables are populated

| Table | Filled by scheduled job | Build script must create |
|---|---|---|
| `cmdb_sam_sw_install` | SAM - Software Asset Connections (daily) creates installs only from classes in `cmdb_sam_sw_name_mapping`; Citrix install job; discovery. Deduplicate job and retired-server/excluded-CI jobs delete or flag. | Yes, for demo installs on package-style software. Set `installed_on` and a discovery model. |
| `cmdb_sam_sw_discovery_model` | Normalization jobs update `norm_*`, `status`, `install_count`. Monthly job **deletes** models with no install (unless manually normalized). | Yes, create with the install; do not leave a model without installs. |
| `cmdb_sam_sw_name_mapping` | Content/seed data. | No. |


See also: `SAM_Content_Library.md` (matching), `SAM_Entitlement_Allocations.md`, `SAM_Reconciliation_Position_Chain.md`.

Superseded by the sections above: installs are written server-side as raw values (REST drops the fields, ACL), and `norm_*`, `software_model` and the flags come from the platform. Job names in the table above were not re-read on rlwap4.

### Differences found on rlwap4 (2026-10-29)

- Not in the rlwap4 dictionary: `cmdb_sam_sw_discovery_model.ml_norm_status`, `ml_model_version`, `ml_prediction_values` (listed on rlwap2; the row is marked in the discovery-model field table above).
- Install fields on rlwap4 not listed in the install table: `install_location`, `uninstall_string`, `normalized_display_name`, `lifecycle`, `revision`, `foreground`, `background`, `inference_calculated`, `cloud_license_type_source`, `sccm_timestamp`, `sccm_group_id`, `created_by_application_pattern`. Discovery-model fields not listed: `discovery_source`, `revision`, `normalize_date`, `primary_key`.
- No field is mandatory at dictionary level on any of the three tables (confirmed on rlwap4).
