Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.7, sn_samp 1.0.0 | Verified: 2026-10-29 (rlwap4: structure, mandatory flags and counts re-read; first written from rlwap2 on 2026-10-22)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Content Library

Instance the target instance (re-read 2026-10-29; first written from the reference instance on 2026-10-22), read-only. Row counts are the target instance and drift as other builds run. This is vendor content downloaded by `cds_client_schedule` jobs (20 download jobs in `sn_samp`, applied by "SAM - Apply latest content changes"). Do not insert, update or delete; a demo build matches against it.

## Tables

| Table | Label | Rows |
|---|---|---|
| `samp_sw_publisher` | Software publisher | 168,601 |
| `samp_sw_product` | Software Product | 580,526 |
| `samp_sw_package` | Software Package | 6,661,787 |
| `samp_sw_product_definition` | Software Product Definition | 4,894,808 |
| `samp_product_map` | Product Map | 16,649,584 |
| `samp_package_map` | Package Map | 30,370,260 |

All six are root tables, global scope. Related content on the target instance: `samp_sw_entitlement_definition` 133,945; `samp_wide_net_map` 125,774; `sam_sw_product_lifecycle` 2,092,808. `samp_file_map` (361,177 rows on the reference instance) does not exist on the target instance (no `sys_db_object` row).

Do not run unfiltered queries or aggregates on these; always filter by name or key and set a limit.

## Key fields

### samp_sw_publisher
`name` (string), `manufacturer` (reference `core_company`, **mandatory**), `sw_publisher_id`, `active`, `use_when_reporting`, `webpage`, `description`, `content_version`, `stage_name`, `stage_description`. The link to `core_company` is how a normalized publisher becomes a company record.

### samp_sw_product
`prod_name` (string), `publisher` (reference `samp_sw_publisher`), `sw_product_id`, `sw_publisher_id`, `product_type`, `main_category` / `categories` (ref `samp_sw_product_category`), `function_type` (ref `samp_sw_product_classification`), `subscription_software`, `ignore_installs`, `use_when_reporting`, `reclamation_rule` (ref `samp_sw_reclamation_rule`), `active`, `content_version`. `stage_*` copies hold staged content. No mandatory fields.

### samp_sw_package
`sw_product` (reference `samp_sw_product`), `sw_product_id`, `sw_package_id`, `version`, `main_version`, `sub_ver_1` / `_2` / `_3`, `generic_version`, `edition`, `platform`, `language` (ref `samp_language`), `variation`, `sp_sr`, `sp_sr_only`, `active`, `content_version`.

### samp_sw_product_definition (the PPN / SKU row)
`publisher_part_number` (string), `product_type`, `license_metric` (reference `samp_sw_license_metric`), `entitlement_definition` (reference `samp_sw_entitlement_definition`), `entitlement_definition_id`, `rights_per_license_pack`, `active`, `content_version`, `stage_*` copies. Its link to a product or software model is not an own field; UNVERIFIED how it resolves (likely via the entitlement definition). `alm_license.publisher_part_number` references this table.

### samp_product_map and samp_package_map
Match tables from raw discovered data to content: `samp_product_map` has `product` (ref `samp_sw_product`), `sw_product_id`, `product_hash`; `samp_package_map` has `sw_package` (ref `samp_sw_package`), `sw_package_id`, `version_hash`. Both: `active`, `content_version`. The hash fields encode the discovered publisher/product/version key (hash algorithm UNVERIFIED).

## How a demo build matches against it

1. **Pick names already in content.** Look up the publisher by `samp_sw_publisher.name`, then the product by `prod_name` + `publisher`, then a package by `version`/`edition`. If found, create the install's discovery model with the same publisher/product/version strings the content uses.
2. **Normalization does the link.** "SAM - Normalize discovery models using content library rules" (daily) fills `cmdb_sam_sw_discovery_model.norm_publisher`, `norm_product`, `software_package` and `normalization_rule`; ML normalization (daily, property `com.snc.samp.enable.ml_normalization=true`) covers misses. A build normally sets raw values only, then verifies `norm_*` after a job run. Writing `norm_*` directly is possible (fields are writable) but then `status` handling is UNVERIFIED.
3. **Entitlements.** Look up `samp_sw_product_definition` by `publisher_part_number` and put it on `alm_license.publisher_part_number`; per `alm_license_Table_Reference.md` this auto-fills software model, type, metric group and metric (behaviour not re-tested here). Otherwise set `software_model` and `license_metric` (lookup in `SAM_License_Metrics.md`) explicitly.
4. **Software model.** `cmdb_software_product_model` (146 rows on the target instance) is customer-side, not content; `alm_license.software_model` and install `software_model` point at it.
5. **Unmatched names.** Rows with no content match are pushed to the content service by "SAM - Software Asset Management Premium Content Upload" (daily; sends data off-instance). Use `cmdb_sam_sw_discovery_model.exclude_from_content_service` for fictional demo software.
6. **Custom content.** Customer-defined publishers and products live in `samp_custom_sw_publisher` / `samp_custom_sw_product` (verified on rlwap4 2026-10-29: both exist, extend `samp_sw_publisher` and `samp_sw_product`, 0 rows). Use these, not the content tables, for invented products.

## How populated

| Table | Scheduled job | Build script must create |
|---|---|---|
| All six | `cds_client_schedule` download jobs (on demand, staggered daily by "SAM - Set client pull schedules"); applied by "SAM - Apply latest content changes". Offline: "SAM - Content File Manager". | None. Read only. |

## Restamp notes (rlwap4, 2026-10-29)

- Field lists re-read from `sys_dictionary`: all fields named above exist with the same types and references. Only mandatory field is still `samp_sw_publisher.manufacturer` (plus `samp_wide_net_map` `wide_net_pattern` and `product_hash`, not covered above).
- Fields not listed above that exist on the target instance: `samp_sw_product.description`, `samp_sw_package.sub_ver_2` and `sub_ver_3` (the doc lists `sub_ver_1` / `_2` / `_3`), and `stage_*` copies on `samp_sw_product` (`stage_prod_name`, `stage_publisher`, `stage_product_type`, `stage_categories`, `stage_main_category`, `stage_function_type`, `stage_description`, `stage_ignore_installs`, `stage_subscription_software`) and `samp_sw_product_definition` (`stage_license_metric`, `stage_entitlement_definition`, `stage_product_type`).
- Content is larger on the target instance than the reference instance (a newer content download); a build must still match by name, never by counts.
- The scheduled-job names and the normalization steps were not re-read in this pass; they stay as first written (rlwap2). On the target instance the platform class `AutomaticSMRCreation` and the workspace were used instead; see `../instance-notes/rlwap4_sam_baseline.md`.
