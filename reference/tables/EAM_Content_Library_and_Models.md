# EAM Content Library and Models: `sn_eam_cd_*`, `sn_eam_model_lifecycle`, import tables

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0, sn_eamfam, sn_eamhc, sn_ai_eam_adv, sn_eam_now_assist | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: read-only `sys_db_object` / `sys_dictionary` queries and `GlideAggregate` COUNT on rlwap2, 2026-10-22. Anything not read from the instance is marked `UNVERIFIED`. `cd` is read here as "content distribution" or content library (`UNVERIFIED` expansion); the tables hold versioned vendor content.

Scale note: unlike HAM (1.3M model rows), the EAM content library is small, tens to hundreds of rows.

## Content library (`sn_eam_cd_*`)

All are base tables (no super class) in scope `sn_eam`, except the three `custom` tables, which extend their standard counterpart.

```mermaid
graph TD
  MT[sn_eam_cd_model_type 10] --> PM[sn_eam_cd_product_model 36]
  MF[sn_eam_cd_manufacturer 16] --> PM
  PM --> ML[sn_eam_cd_model_library 26]
  ML --> LD[sn_eam_cd_lifecycle_definition 26]
  ML --> NM[sn_eam_cd_normalization_map 65]
  MF --> CO[core_company]
  LD --> MLC[sn_eam_model_lifecycle 1,632]
  CMT[sn_eam_cd_custom_model_type 0] -.extends.-> MT
  CPM[sn_eam_cd_custom_product_model 0] -.extends.-> PM
  CML[sn_eam_cd_custom_model_library 0] -.extends.-> ML
  CMF[sn_eam_cd_custom_manufacturer 0] -.extends.-> MF
```

| Table | Label | Rows |
|---|---|---|
| sn_eam_cd_model_type | Enterprise Model Type | 10 |
| sn_eam_cd_manufacturer | Enterprise Manufacturer | 16 |
| sn_eam_cd_product_model | Enterprise Product Model | 36 |
| sn_eam_cd_model_library | Enterprise Model Library | 26 |
| sn_eam_cd_lifecycle_definition | Enterprise Lifecycle Definition | 26 |
| sn_eam_cd_normalization_map | Enterprise Normalization Map | 65 |
| sn_eam_cd_custom_model_type / _product_model / _model_library / _manufacturer | Custom variants | 0 each |
| sn_eam_manage_cd_library | Manage Enterprise Library | 2 |

### Key fields

Every content table also carries `active` (boolean) and `content_version` (string). `sn_eam_cd_model_library` also has `stage_*` shadow fields (read-only copies used for staged content updates).

| Table | Field | Type | Reference | Mandatory |
|---|---|---|---|---|
| sn_eam_cd_model_type | `name` | string | | **Yes** |
| sn_eam_cd_model_type | `unspsc_commodity_id`, `description` | string | | No |
| sn_eam_cd_manufacturer | `name` | string | | **Yes** |
| sn_eam_cd_manufacturer | `company` | reference | `core_company` | **Yes** |
| sn_eam_cd_manufacturer | `webpage` (url), `description` | | | No |
| sn_eam_cd_product_model | `name` | string | | **Yes** |
| sn_eam_cd_product_model | `cd_model_type` | reference | `sn_eam_cd_model_type` | **Yes** |
| sn_eam_cd_product_model | `cd_manufacturer` | reference | `sn_eam_cd_manufacturer` | **Yes** |
| sn_eam_cd_model_library | `cd_model_name` | reference | `sn_eam_cd_product_model` | **Yes** |
| sn_eam_cd_model_library | `model_number` | string | | **Yes** |
| sn_eam_cd_model_library | `description` | string | | No |
| sn_eam_cd_lifecycle_definition | `cd_model_number` | reference | `sn_eam_cd_model_library` | **Yes** |
| sn_eam_cd_lifecycle_definition | `start_date` | date | | **Yes** |
| sn_eam_cd_lifecycle_definition | `end_date` | date | | No |
| sn_eam_cd_lifecycle_definition | `lifecycle_phase` | string | | No |
| sn_eam_cd_normalization_map | `hash` | string | | **Yes** |
| sn_eam_cd_normalization_map | `cd_model_number` | reference | `sn_eam_cd_model_library` | No |
| sn_eam_cd_normalization_map | `cd_model_name` | reference | `sn_eam_cd_product_model` | No |

How populated: `UNVERIFIED`. `sn_eam_content_audit` (extends `asset_content_audit`) is the audit table for content loads; it had no rows in the sweep (not listed as non-empty).

## Model lifecycle and normalization

| Table | Parent | Rows | Purpose |
|---|---|---|---|
| sn_eam_model_lifecycle | `cmdb_model_lifecycle` | 1,632 | Lifecycle phases per CMDB model (EAM flavour of the shared `cmdb_model_lifecycle`) |
| sn_eam_model_normalization | none | 435 | Hash-based matching of customer models to content (`enterprise_model` -> `sn_ent_model`) |

`sn_eam_model_lifecycle` own fields: `content_lifecycle_definition` (reference to `sn_eam_cd_lifecycle_definition`), `content_active_status` (string), `reported_flag` (boolean), `exclude_content_service_flag` (boolean). All optional. Inherited fields from `cmdb_model_lifecycle` not read (`UNVERIFIED`).

`sn_eam_model_normalization` own fields: `enterprise_model` (reference `sn_ent_model`), `normalized_hash1` to `normalized_hash4` (string), `normalized_combination` (string), `normalized_rule` (document_id), `normalized_rule_table` (short_table_name). All optional.

## Enterprise models (`sn_ent_*_model`)

Model tables are the `cmdb_model` side of EAM assets. `sn_ent_model` ("Enterprise good model") extends `cmdb_model`; most industry models extend `sn_ent_model`.

| Table | Parent | Rows |
|---|---|---|
| sn_ent_model | cmdb_model | 350 |
| sn_ent_industrial_model | sn_ent_model | 186 |
| sn_ent_facility_model | sn_ent_model | 60 |
| sn_ent_medical_model | sn_ent_model | 24 |
| sn_ent_medical_device_model | sn_ent_medical_model | 19 |
| sn_ent_construction_model | sn_ent_model | 18 |
| sn_ent_firmware_model | cmdb_sw_component_model | 16 |
| sn_ent_wearable_model | sn_ent_model | 15 |
| sn_ent_tactical_model, sn_ent_transportation_model | sn_ent_model | 12 each |
| sn_ent_retail_model | sn_ent_model | 8 |
| sn_ent_discov_firmware_model | cmdb_discov_sw_component_model | 48 |
| sn_ent_cable_model | sn_ent_model | 1 |

Parent counts include children. The direct `sn_ent_model` children listed above (industrial, facility, medical, construction, wearable, tactical, transportation, retail, cable) total 336, so about 14 of the 350 rows are on `sn_ent_model` itself or in an unlisted subclass (`UNVERIFIED` which). Firmware models sit under other `cmdb_*` parents and are not part of the 350.

Empty model tables (0 rows): network family (`sn_ent_nw_*`, `sn_ent_network_topology_model`, `sn_ent_topology_model`), financial and insurance service models (`sn_ent_*_account_model`, `*_ins_policy_model`, etc.), `sn_ent_grant_model`, `sn_ent_permit_model`, `sn_ent_strand_model`, drug/medication/vaccination models, `sn_ent_system_smart_card_model`, `sn_ent_payment_card_model`, `sn_ent_mm_prod_equip_model`.

Classification: `sn_ent_model_classification` 843, `sn_ent_model_classification_source` 3, `sn_ent_model_classification_type` (0). Field detail not read (`UNVERIFIED`).

AI-related `sn_ent_*` tables (scope `sn_cmdb_foundation`, listed for completeness, not EAM content): `sn_ent_ai_tool` 2,168, `sn_ent_ai_input_output` 2,413, `sn_ent_ai_system_subcomponent_m2m` 2,674, `sn_ent_ai_model_lineage` (0).

## Import tables

| Table | Parent | Rows | Notes |
|---|---|---|---|
| sn_eam_bulk_import | none | 6 | One record per file import run |
| sn_eam_classification_import | none | 0 | Classification file import run |
| sn_eam_asset_import_row | sys_import_set_row | 0 | Asset staging |
| sn_eam_model_import_row | sys_import_set_row | 0 | Model staging |
| sn_eam_mc_import_row | sys_import_set_row | 0 | Model component staging |
| sn_eam_classification_import_row | sys_import_set_row | 0 | Classification staging |

`sn_eam_bulk_import` key fields: `name` (string, **mandatory**), `file` (file_attachment, **mandatory**), `mode` (choice, **mandatory**; choices not read), `status` (choice), `message` (string), `model_import_set` / `asset_import_set` / `mc_import_set` (reference `sys_import_set`), and per-stage counters `{model,asset,mc}_{rows,inserts,updates,skipped,ignored,errors}` (integer). `sn_eam_classification_import` mirrors this with `classification_*` counters and `classification_import_set`.

The 6 existing bulk imports are the only evidence of how EAM data was loaded; whether the 13,166 enterprise assets came through this route is `UNVERIFIED` (staging tables are empty, which suggests rows are purged after import or data was loaded another way).

## Configuration tables

- `sn_eam_model_asset_configuration` (56 rows): `model_category` (reference `cmdb_model_category`, **mandatory**), `workspace` (reference `sn_itam_common_asset_workspace`), `name`, `active`, `include_in_tab`, `include_in_dialog`. Controls which model categories appear in EAM workspace tabs and dialogs.
- `sn_eam_configuration` (3 rows): `name` (**mandatory**), `value`, `description`. Name/value property pairs.
- `sn_eam_enterprise_cat_item` (112 rows, extends `pc_product_cat_item`): catalog items for EAM.
- `sn_eam_workspace_to_dashboard_mapping` (22), `sn_eam_user` (140), `sn_eam_custom_roles_to_class_mapping` (0). Field detail not read (`UNVERIFIED`).

## Related

`EAM_Asset_Classes.md`, `EAM_Tasks_and_Orders.md`, `EAM_Maintenance_and_Condition.md`. HAM equivalent for comparison: `HAM_Hardware_Model_Normalization.md`.
