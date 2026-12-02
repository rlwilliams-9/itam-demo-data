# CMDB Table Reference: Models

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: `sys_db_object` and `sys_dictionary` on the reference instance (read-only, 2026-10-22). Counts from `rlwap2_population_state.md`. Only key fields are listed; `cmdb_software_product_model` has about 60 fields of its own.

## Hierarchy

```mermaid
flowchart TD
  cmdb_model --> cmdb_hardware_product_model
  cmdb_model --> cmdb_software_product_model
```

| Table | Label | Parent | Rows |
|---|---|---|---|
| `cmdb_model` | Product Model | none | 13,897 |
| `cmdb_hardware_product_model` | Hardware Model | `cmdb_model` | 385 |
| `cmdb_software_product_model` | Software Model | `cmdb_model` | 1,411 |

The 13,897 rows in `cmdb_model` include other child classes (not enumerated here, UNVERIFIED). Hardware plus software models account for 1,796.

## `cmdb_model` (Product Model)

Referenced by `cmdb_ci.model_id` and `alm_asset.model`.

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | No |
| `display_name` | string | | No |
| `manufacturer` | reference | `core_company` | No |
| `model_number` | string | | No |
| `cmdb_model_category` (label "Model categories") | glide_list | `cmdb_model_category` | No |
| `cmdb_ci_class` | string | | No |
| `product_type` | string | | No |
| `type` | string | | No |
| `status` | string | | No |
| `description`, `short_description` | translated_html / string | | No |
| `cost` | price | | No |
| `product_catalog_item` | reference | `sc_cat_item` | No |
| `bundle`, `bundle_assets` | boolean | | No |
| `asset_tracking_strategy` | string | | No |
| `asset_tracking_unit` | reference | `cmdb_model_unit` | No |
| `power_consumption` | integer (watts) | | No |
| `rack_units` | integer (U) | | No |

No field on `cmdb_model` is dictionary-mandatory. Model Category (`alm_asset.model_category`) is mandatory on the asset side, see the `alm_license` doc. How populated: manual, import, or the HAM content library normalization (see below).

## `cmdb_hardware_product_model` (Hardware Model)

Parent: `cmdb_model`. Fields below are those defined on this table; the rest are inherited.

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `normalized_status` | string | | No |
| `normalized_status_summary` | string | | No |
| `normalized_date` | glide_date_time | | No |
| `normalized_model` | reference | `sn_hamp_hw_product_model` | No |
| `normalized_product` | reference | `sn_hamp_hw_product` | No |
| `normalized_company` | reference | `core_company` | No |
| `normalized_device_type` | reference | `sn_hamp_hw_device_type` | No |
| `normalized_combination` | string | | No |
| `normalized_hash1` to `normalized_hash4` | string | | No |
| `normalized_rule` / `normalized_rule_table` | document_id / short_table_name | | No |
| `norm_license_opt_in` | choice | | No |
| `exclude_content_service_flag` | boolean | | No |
| `useful_life` | integer (months) | | No |
| `socket_count` | integer | | No |
| `risk_score` | string | | No |
| `hazardous_materials`, `reported_flag` | boolean | | No |

Normalization behaviour, statuses and the match logic are documented in `HAM_Hardware_Model_Normalization.md`; this doc does not repeat them.

## `cmdb_software_product_model` (Software Model)

Parent: `cmdb_model`. Used by SAM; `alm_license.software_model` references it.

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `product` | reference | `samp_sw_product` | **Yes** |
| `title` | string | | No |
| `version`, `major_version`, `minor_version`, `build_version`, `review_version` | string | | No |
| `edition` | string | | No |
| `platform` | string | | No |
| `language` | reference | `samp_language` | No |
| `software_category` | string | | No |
| `sw_product_type` | string | | No |
| `license_type` | reference | `cmdb_sw_license_calculation` | No |
| `discovery_map` | reference | `samp_sw_entitlement_definition` | No |
| `install_condition` | conditions | | No |
| `subscription_condition` | conditions | | No |
| `install_count` | integer | | No |
| `end_of_life_date`, `ga_release_date` | glide_date | | No |
| `next_version` | reference | `cmdb_software_product_model` | No |
| `track` | boolean | | No |
| `blacklisted` (label "Restricted software") | boolean | | No |
| `license_under_management` | boolean | | No |
| `missing_entitlements`, `missing_downgrade_rights` | boolean | | No |
| `application_model` | reference | `cmdb_application_product_model` | No |
| `created_source` | string | | No |

How populated: SAM content library matching (`discovery_map`, `samp_sw_product`) or created from discovered installs; the exact job path is in `reference/relationships/job_to_table_map.md` (not re-read here, UNVERIFIED). The mandatory `product` reference means a build must resolve a `samp_sw_product` row first (2.3M-row content table is loaded per population state).

## See also
- `HAM_Hardware_Model_Normalization.md`
- CMDB_cmdb_ci_and_Classes.md (`model_id`)
- `alm_license_Table_Reference.md` (`software_model`)
