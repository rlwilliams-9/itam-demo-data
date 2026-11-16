# EAM Maintenance and Condition: work order plans, service attributes, condition assessment, risk, performance

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0 (+ shared sn_itam_common `sn_asset_cmn_*` tables), sn_eamfam, sn_eamhc, sn_ai_eam_adv, sn_eam_now_assist | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: read-only `sys_db_object` / `sys_dictionary` queries and `GlideAggregate` COUNT on rlwap2, 2026-10-22. Anything not read from the instance is marked `UNVERIFIED`. The `sn_asset_cmn_*` tables are owned by scope `sn_itam_common` (shared), except `sn_asset_cmn_service_attribute`, which is owned by `sn_eam`.

## Overview and counts

```mermaid
graph TD
  A[alm_asset] --> SR[sn_asset_cmn_service_record 510]
  A --> SE[sn_asset_cmn_service_event 21]
  SF[sn_asset_cmn_service_frequency 5] --> SR
  SA[sn_asset_cmn_service_attribute 56] --> CA[sn_asset_cmn_condition_assessment 14]
  SA --> CAL[sn_eam_calibration_attr 42]
  CA --> AL[sn_asset_cmn_assessment_line 22]
  SE --> AL
  CAL --> CP[sn_eam_calibration_point 107]
  CP --> CL[sn_eam_calibration_line 158]
  SE --> CL
  WP[sn_asset_cmn_work_order_plan 0] --> WM[wm_order]
  RI[risk impact 4] --- RL[risk likelihood 4]
  RL --- HM[risk heatmap 4]
```

| Table | Label | Parent | Rows |
|---|---|---|---|
| sn_asset_cmn_work_order_plan | Work order plan | none | 0 |
| sn_asset_cmn_work_order_plan_asset | Affected assets | none | 0 |
| sn_asset_cmn_wo_plan_template | Work order plan template | none | 0 |
| sn_eam_m2m_wo_checklist_item | Work order checklist item | none | 38 |
| sn_asset_cmn_service_attribute | Asset service attribute | none | 56 |
| sn_asset_cmn_condition_assessment | Condition attribute | sn_asset_cmn_service_attribute | 14 |
| sn_eam_calibration_attr | Calibration Attribute | sn_asset_cmn_service_attribute | 42 |
| sn_eam_calibration_point | Calibration point | none | 107 |
| sn_eam_calibration_line | Calibration line | none | 158 |
| sn_asset_cmn_service_event | Service Event | none | 21 |
| sn_asset_cmn_assessment_line | Condition line | none | 22 |
| sn_asset_cmn_service_record | Asset service record | none | 510 |
| sn_asset_cmn_service_frequency | Service frequency | sys_metadata | 5 |
| sn_asset_cmn_unit_category | Category | none | 24 |
| sn_asset_cmn_quality_standard | Quality standard | none | 3 |
| sn_asset_cmn_schedule_policy | Asset schedule | none | 1 |
| sn_asset_cmn_risk_impact_config | Risk impact configuration | none | 4 |
| sn_asset_cmn_risk_likelihood_config | Risk likelihood configuration | none | 4 |
| sn_asset_cmn_risk_heatmap_config | Risk heatmap configuration | none | 4 |
| sn_asset_cmn_performance_track | Asset performance tracking | none | 84 |
| sn_asset_cmn_avail_breakdown | Asset availability breakdown | none | 0 |
| sn_ent_asset_availability | Asset availability | service_availability | 6,840 |
| sn_eam_asset_usage | Asset Usage | none | 13,381 |
| sn_ent_asset_service_code / _service_source | | none | 5 / 1 |

Parent counts include children: 56 service attributes = 14 condition + 42 calibration attributes.

Deprecated or legacy EAM twins still hold rows: `sn_eam_asset_service_record` 1,112, `sn_eam_asset_service_attribute` 19 (parent of `sn_eam_calibration_attribute` 19), `sn_eam_calibration_event` 9, `sn_eam_quality_standard` 3, `sn_eam_unit_category` 24, `sn_eam_service_frequency` 5, `sn_eam_m2m_quality_standard_knowledge` 3. These have "(Deprecated)" labels, but their non-empty counts show they were not migrated or removed. Do not build into them. Note `sn_eam_calibration_point.attribute` still references the deprecated `sn_eam_calibration_attribute` and also has `attr` -> `sn_eam_calibration_attr`; `sn_eam_asset_service_record` (1,112) is more than twice the new `sn_asset_cmn_service_record` (510). Which is read by the current UI: `UNVERIFIED`.

## Work order plans

`sn_asset_cmn_work_order_plan` (0 rows; the table exists and is empty). Own fields:

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | translated_text | | **Yes** |
| `primary_target` | reference | `alm_asset` | **Yes** |
| `location` | reference | `cmn_location` | **Yes** |
| `work_order_template` | reference | `cmdb_workorder_product_model` | **Yes** |
| `work_order_plan_template` | reference | `sn_asset_cmn_wo_plan_template` | No |
| `primary_work_order` | reference | `wm_order` | No |
| `additional_work_orders` | glide_list | `wm_order` | No |
| `additional_assets` | glide_list | `alm_asset` | No |
| `number`, `description`, `state` (choice), `due_date` | | | No |

`sn_eam_m2m_wo_checklist_item` (38): `checklist_template` -> `checklist_template`, `name`, `order`; none mandatory. Links checklist templates to work order content.

Work order plans are generated from templates; because both plan and template tables are empty, plan generation has not been run on rlwap2. How a plan is normally created: `UNVERIFIED`.

## Service attributes

`sn_asset_cmn_service_attribute` is the shared parent for measurable attributes applied to a model or asset.

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | translated_text | | **Yes** |
| `category` | reference | `sn_asset_cmn_unit_category` | **Yes** |
| `criticality` | choice | | **Yes** |
| `service_frequency` | reference | `sn_asset_cmn_service_frequency` | **Yes** |
| `accuracy` | float | | **Yes** |
| `order` | integer | | **Yes** |
| `model` | reference | `cmdb_model` | No |
| `asset` | reference | `alm_asset` | No |
| `instrument` | reference | `cmdb_model` | No |
| `override` | reference | `sn_asset_cmn_service_attribute` | No |
| `quality_standard` | reference | `sn_asset_cmn_quality_standard` | No |
| `attribute_type`, `value_type` | choice | | No |
| `unit`, `instruction`, `short_description` | string | | No |
| `resolution`, `scale` | float | | No |
| `active` | boolean | | No |

`sn_asset_cmn_service_frequency` (extends `sys_metadata`): `name` (**Yes**), `frequency` (integer, **Yes**), `frequency_type` (choice, **Yes**). `sn_asset_cmn_unit_category`: `name` (**Yes**), `description`. `sn_asset_cmn_quality_standard`: `name`, `valid_from`, `valid_to` (all **Yes**), `short_description`, `description`.

`sn_asset_cmn_service_record`: `asset` -> `alm_asset`, `service_frequency` -> `sn_asset_cmn_service_frequency`, `type` (choice), `count` (integer), `last_service_date`, `next_service_date` (glide_date_time); none mandatory. Tracks when each asset was last and next serviced.

`sn_asset_cmn_schedule_policy` (1): `name`, `source_table` (table_name, **Yes**), `condition` (conditions, **Yes**), `schedule` (-> `sn_itam_common_asset_schedule`, **Yes**), `priority` (integer, **Yes**), `active`. Rule that assigns a schedule to assets matching a condition.

## Condition assessment

- `sn_asset_cmn_condition_assessment` (extends service attribute, 14): `assessment_template` -> `sn_smart_asmt_template` (**Yes**), `weight` (float, **Yes**), `min_possible_score`, `max_possible_score`, `pass_condition_minimum`, `pass_condition_maximum` (float), `is_required_result` (boolean).
- `sn_asset_cmn_service_event` (21): one inspection/assessment run on an asset. Key fields: `asset` -> `alm_asset`, `parent` -> itself, `work_task` -> `wm_task`, `verified_by` -> `sys_user`, `type`, `status`, `overall_result` (choice), `overall_score` (float), `is_current` (boolean), `start_date`, `end_date`, `temperature`, `temperature_unit`, `humidity`, `name`, `number`, `approval_notes`, `work_notes`. None mandatory.
- `sn_asset_cmn_assessment_line` (22): one line per condition attribute per event. `condition_assessment` -> `sn_asset_cmn_condition_assessment`, `assessment_event` -> `sn_asset_cmn_service_event`, `assessment_instance` -> `sn_smart_asmt_instance`, `score`, `normalized_score` (float), `result`, `status` (choice), `order`, `number`. None mandatory.

Calibration (EAM-owned): `sn_eam_calibration_attr` (42, extends service attribute) -> `sn_eam_calibration_point` (107; `attr` -> attr **Yes**, `name` **Yes**, `order` **Yes**, `expected_value` **Yes**, `lower_tolerance`, `upper_tolerance`, `expected_value_tf`) -> `sn_eam_calibration_line` (158; `instrument` -> `sn_ent_asset` **Yes**, `as_found_value` float **Yes**, `service_event` -> `sn_asset_cmn_service_event`, `calibration_point`, `calibration_attr`, `as_left_value`, `as_found_error`, `as_left_error`, `result`, `status`, `calibration_date`, `comment`, `order`, `number`).

## Risk configuration

Three small config tables (4 rows each), all with `active` (boolean):

- `sn_asset_cmn_risk_impact_config`: `label`, `display_name`, `value` (integer).
- `sn_asset_cmn_risk_likelihood_config`: `label`, `display_name`, `value` (integer).
- `sn_asset_cmn_risk_heatmap_config`: `label`, `band_name`, `color` (color), `start` and `end` (integer, both **Yes**).

Consumers: `alm_license.asset_risk_impact` / `asset_risk_likelihood` reference the impact and likelihood tables (per `alm_license_Table_Reference.md`), and `sn_ent_asset.risk_score` holds the result (string). The scoring formula that combines them: `UNVERIFIED`. With 4 impact x 4 likelihood levels, expect a 4x4 grid (inference).

## Performance tracking

- `sn_asset_cmn_performance_track` (84): `model_category` -> `cmdb_model_category` (**Yes**), `track_performance_kpi` (boolean). Switches KPI tracking on per model category.
- `sn_ent_asset_availability` (6,840, extends `service_availability`) and `sn_eam_asset_usage` (13,381) are the time-series style tables, the largest EAM-owned tables on rlwap2. Their field lists were not read (`UNVERIFIED`). `sn_asset_cmn_avail_breakdown` is empty.

## Related

`EAM_Asset_Classes.md` (asset side), `EAM_Content_Library_and_Models.md` (model side), `EAM_Tasks_and_Orders.md`.
