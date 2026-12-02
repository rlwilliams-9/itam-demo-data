# CMDB Table Reference: Shared Reference Data

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: `sys_db_object` and `sys_dictionary` on the reference instance (read-only, 2026-10-22). Counts from `rlwap2_population_state.md`. These tables are what `alm_asset` and `cmdb_ci` reference for company, location, department, cost center and people. None has a parent table (all are top-level). Only key fields are listed.

| Table | Label | Parent | Rows |
|---|---|---|---|
| `core_company` | Company | none | 717 |
| `cmn_location` | Location | none | 9,055 |
| `cmn_department` | Department | none | 87 |
| `cmn_cost_center` | Cost Center | none | 47 |
| `sys_user` | User | none | 2,142 |

Note: `core_company` is used three ways: owning company, manufacturer and vendor (flags below). `sys_user` is an unrelated platform table with many more fields than shown (also `sys_user` extends nothing here; UNVERIFIED if `sys_user` has `sys_class_name` children).

## `core_company`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | **Yes** |
| `parent` | reference | `core_company` | No |
| `manufacturer` | boolean | | No |
| `vendor` | boolean | | No |
| `customer` | boolean | | No |
| `primary` | boolean | | No |
| `contact` | reference | `sys_user` | No |
| `street`, `city`, `state`, `zip`, `country` | string | | No |
| `phone` | ph_number | | No |
| `stock_symbol` | string | | No |
| `fiscal_year` | glide_date | | No |
| `latitude`, `longitude` | float | | No |
| `notes` | string | | No |

Used by: `cmdb_ci.company`, `manufacturer`, `vendor`; `cmdb_model.manufacturer`; `alm_license.vendor`. Natural key for idempotent builds: `name`. The 717 rows include manufacturers loaded for hardware normalization (mix of flags UNVERIFIED).

## `cmn_location`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | No |
| `full_name` | string | | No |
| `parent` | reference | `cmn_location` | No |
| `company` | reference | `core_company` | No |
| `contact` | reference | `sys_user` | No |
| `type` | glide_list | `cmn_location_type` | No |
| `street`, `city`, `state`, `zip`, `country` | string | | No |
| `latitude`, `longitude` | float | | No |
| `time_zone` | string | | No |
| `phone` | string | | No |
| `primary` | boolean | | No |
| `source` | reference | `sn_hr_integrations_source` | No |

Hierarchical via `parent`. `full_name` is normally computed from the parent chain (UNVERIFIED). 9,055 rows is large for a demo; origin UNVERIFIED.

## `cmn_department`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | No |
| `id` | string | | No |
| `code` | string | | No |
| `parent` | reference | `cmn_department` | No |
| `company` | reference | `core_company` | No |
| `business_unit` | reference | `business_unit` | No |
| `cost_center` | reference | `cmn_cost_center` | No |
| `dept_head` | reference | `sys_user` | No |
| `primary_contact` | reference | `sys_user` | No |
| `description` | string | | No |
| `source` | reference | `sn_hr_integrations_source` | No |

## `cmn_cost_center`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `name` | string | | No |
| `code` | string | | No |
| `account_number` | string | | No |
| `parent` | reference | `cmn_cost_center` | No |
| `manager` | reference | `sys_user` | No |
| `location` | reference | `cmn_location` | No |

Referenced by `cmdb_ci.cost_center`, `cmn_department.cost_center`, `sys_user.cost_center`, `alm_license.cost_center`.

## `sys_user`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `user_name` | string | | No (dictionary level; the platform enforces it by other means, UNVERIFIED) |
| `first_name`, `last_name` | string | | No |
| `name` | string | | No (computed, UNVERIFIED) |
| `email` | email | | No |
| `employee_number` | string | | No |
| `title` | string | | No |
| `active` | boolean | | No |
| `locked_out` | boolean | | No |
| `vip` | boolean | | No |
| `company` | reference | `core_company` | No |
| `department` | reference | `cmn_department` | No |
| `cost_center` | reference | `cmn_cost_center` | No |
| `location` | reference | `cmn_location` | No |
| `manager` | reference | `sys_user` | No |
| `phone`, `mobile_phone` | ph_number | | No |
| `time_zone` | string | | No |
| `source` | string | | No |

Referenced by `cmdb_ci.assigned_to`, `owned_by`, `managed_by`; `alm_asset.assigned_to`; `alm_entitlement_user`. Natural key: `user_name` (or `employee_number`/`email`).

## Build notes
- Create order for a self-contained build: `core_company`, `cmn_cost_center`, `cmn_department`, `cmn_location`, `sys_user`.
- Source-tag convention for rows a script creates: see repo CLAUDE.md. Which field carries it on these tables is a design decision, not verified on the instance.
