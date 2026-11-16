# EAM Asset Classes: `sn_ent_asset`, linear assets, `alm_facility`, `sn_asset_cmn_group`

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0, sn_eamfam, sn_eamhc, sn_ai_eam_adv, sn_eam_now_assist | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: read-only `sys_db_object` / `sys_dictionary` queries and `GlideAggregate` COUNT on rlwap2, 2026-10-22. Counts were taken per table; a parent table's count includes its child-class rows. Anything not read from the instance is marked `UNVERIFIED`. Collection method per `../instance-notes/rlwap2_population_state.md` (Collection method).

## Hierarchy (verified `super_class`)

```mermaid
graph TD
  A[alm_asset] --> E[sn_ent_asset 13,166]
  A --> F[alm_facility 1]
  A --> G[sn_asset_cmn_group 48]
  E --> CON[sn_ent_construction_asset 1,935]
  E --> IND[sn_ent_industrial_asset 2,100]
  E --> TRA[sn_ent_transportation_asset 618]
  E --> RET[sn_ent_retail_asset 925]
  E --> WEA[sn_ent_wearable_asset 200]
  E --> TAC[sn_ent_tactical_asset 1,597]
  E --> MED[sn_ent_medical_asset 3,355]
  E --> FAC[sn_ent_facility_asset 1,657]
  E --> MM[sn_ent_mm_prod_equip_asset 0]
  E --> SC[sn_ent_system_smart_card_asset 0]
  E --> LIN[sn_eam_linear_asset 759]
  LIN --> SEG[sn_eam_linear_segment 554]
  G -. m2m .- M[sn_asset_cmn_group_m2m 28]
  M -. asset .-> A
```

`sn_ent_asset` extends `alm_asset` directly (confirmed). Its direct subclasses all carry the `sn_ent_` prefix except `sn_eam_linear_asset` (scope `sn_eam`). Subclass counts sum to 13,146; `sn_ent_asset` reports 13,166, so about 20 rows are either directly on `sn_ent_asset` or in a subclass not listed above (`UNVERIFIED` which).

`alm_facility` (scope `global`) and `sn_asset_cmn_group` (scope `sn_itam_common`) also extend `alm_asset` directly. Facility is a separate class from `sn_ent_facility_asset`; both exist and both hold rows (1 vs 1,657).

## Row counts

| Table | Parent | Scope | Rows |
|---|---|---|---|
| sn_ent_asset | alm_asset | sn_ent | 13,166 |
| sn_ent_medical_asset | sn_ent_asset | sn_ent | 3,355 |
| sn_ent_industrial_asset | sn_ent_asset | sn_ent | 2,100 |
| sn_ent_construction_asset | sn_ent_asset | sn_ent | 1,935 |
| sn_ent_facility_asset | sn_ent_asset | sn_ent | 1,657 |
| sn_ent_tactical_asset | sn_ent_asset | sn_ent | 1,597 |
| sn_ent_retail_asset | sn_ent_asset | sn_ent | 925 |
| sn_eam_linear_asset | sn_ent_asset | sn_eam | 759 |
| sn_ent_transportation_asset | sn_ent_asset | sn_ent | 618 |
| sn_eam_linear_segment | sn_eam_linear_asset | sn_eam | 554 |
| sn_ent_wearable_asset | sn_ent_asset | sn_ent | 200 |
| sn_ent_mm_prod_equip_asset | sn_ent_asset | sn_ent | 0 |
| sn_ent_system_smart_card_asset | sn_ent_asset | sn_ent | 0 |
| sn_eam_linear_asset_type | sys_metadata | sn_eam | 6 |
| sn_eam_linear_m2m_linear | none | sn_eam | 10 |
| sn_eam_linear_m2m_discrete | none | sn_eam | 13 |
| alm_facility | alm_asset | global | 1 |
| sn_asset_cmn_group | alm_asset | sn_itam_common | 48 |
| sn_asset_cmn_group_m2m | none | sn_itam_common | 28 |

Note: 759 linear assets include the 554 segments, leaving 205 non-segment linear assets (arithmetic, not separately queried).

## `sn_ent_asset` (Enterprise asset)

Parent: `alm_asset`. Own fields only (everything else is inherited from `alm_asset`; see `alm_license_Table_Reference.md` for the inherited set, noting that doc is possibly stale).

| Field | Label | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|---|
| `asset_type` | Asset type | choice | | No | Choice list not read (`UNVERIFIED`) |
| `onboarding_status` | Onboarding status | choice | | No | Choice list not read (`UNVERIFIED`) |
| `risk_score` | Failure risk score | string | | No | Risk framework output; see `EAM_Maintenance_and_Condition.md` |
| `recall_remediation_instruction` | Recall remediation instruction | string | | No | |
| `sn_eam_eligible_for_refresh` | Eligible for refresh | boolean | | No | |

Model side: each `sn_ent_*_asset` subclass has a matching `sn_ent_*_model` (extends `sn_ent_model`, which extends `cmdb_model`). See `EAM_Content_Library_and_Models.md`.

How populated: `UNVERIFIED` (not inspected). Rows appear to be bulk-loaded demo data; the Bulk Import tables (`sn_eam_bulk_import`) are the product's file-import route.

## `sn_eam_linear_asset` (Linear asset)

Parent: `sn_ent_asset`. Own fields:

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | **Yes** |
| `linear_asset_type` | reference | `sn_eam_linear_asset_type` | **Yes** |
| `width` (Boundary width) | float | | **Yes** |
| `length` | float | | No |
| `length_unit`, `width_unit` | choice | | No |
| `start_marker`, `end_marker` | reference | `cmn_location` | No |
| `coordinates` | json | | No |
| `bbox` | string | | No |
| `min_lat`, `max_lat`, `min_lng`, `max_lng` | float | | No |
| `description` | string | | No |

`sn_eam_linear_asset_type` (extends `sys_metadata`, 6 rows): `name` (translated_text, mandatory), `parent` (reference to itself), `path` (glide_list of itself). Used as a type tree.

## `sn_eam_linear_segment` (Linear segment)

Parent: `sn_eam_linear_asset`. Own fields: `start_index` (integer), `end_index` (integer); neither mandatory. The reference from a segment to its parent linear asset is not an own field of this table; the link field is `UNVERIFIED` (check `alm_asset.parent` or the `sn_eam_linear_m2m_linear` table before building).

`sn_eam_linear_m2m_linear` (10 rows, "Related linear asset") and `sn_eam_linear_m2m_discrete` (13 rows, "Discrete asset") relate linear assets to other linear assets and to discrete assets. Field detail not read (`UNVERIFIED`).

## `alm_facility` (Facility)

Parent: `alm_asset`, scope `global`. Own dictionary fields: only `sys_id` (no own columns). 1 row. How the 1 row was created: `UNVERIFIED`.

## `sn_asset_cmn_group` (Asset group)

Parent: `alm_asset`, scope `sn_itam_common` (shared ITAM common, used by EAM). 48 rows.

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | **Yes** |
| `description` | translated_text | | No |
| `path` | glide_list | `sn_asset_cmn_group` | No |
| `service_instance` | reference | `cmdb_ci_service_auto` | No |

Membership is held in `sn_asset_cmn_group_m2m` (28 rows): `asset_group` -> `sn_asset_cmn_group`, `asset` -> `alm_asset`; neither mandatory. Note 48 groups vs 28 memberships.

## Related

- Content library and model tables: `EAM_Content_Library_and_Models.md`
- Tasks and orders: `EAM_Tasks_and_Orders.md`
- Maintenance, condition, risk: `EAM_Maintenance_and_Condition.md`
- Population overview: `../instance-notes/rlwap2_population_state.md` (does not yet list EAM tables)
