Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.7, sn_samp 1.0.0 | Verified: 2026-10-29 (rlwap4: structure, mandatory flags and counts re-read; first written from rlwap2 on 2026-10-22)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Entitlement Allocations

Instance the target instance (re-read 2026-10-29; first written from the reference instance on 2026-10-22), read-only. Row counts are the target instance and drift as other builds run. Entitlements themselves are `alm_license` rows, documented in `alm_license_Table_Reference.md` (not repeated). The tables here record which user, device or CI consumes an entitlement.

## Tables

| Table | Label | Parent | Rows |
|---|---|---|---|
| `alm_entitlement` | License Entitlement | none (root) | 8,538 |
| `alm_entitlement_user` | User Allocations | `alm_entitlement` | 1,790 |
| `alm_entitlement_asset` | Device Allocations | `alm_entitlement` | 6,748 |
| `alm_licenses_assigned` | Assigned Allocations | none (root) | 0 |

Naming trap: `alm_entitlement` is the **allocation** table (one row per allocated unit/user/device), not the entitlement. The entitlement is `alm_license`. `alm_entitlement.licensed_by` points at it.

## alm_entitlement (base, own fields)

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `licensed_by` | reference | `alm_license` | **Yes** | The entitlement this allocation consumes. |
| `quantity` | integer | | **Yes** | Rights allocated by this row. The SAM Subscription Maintenance job sums it by `licensed_by`. |
| `assigned_to` | reference | `sys_user` | No | Allocated user. Used by the User Allocations child (inference: the child adds only `group`). |
| `allocated_to` | reference | `cmdb_ci` | No | Allocated CI. Used by the Device Allocations child (same inference). |
| `license_key` | reference | `samp_sw_license_key` | No | |
| `display_name` | string | | No | |
| `cached` | boolean | | No | |
| `sys_class_name` | class | | No | `alm_entitlement`, `alm_entitlement_user` or `alm_entitlement_asset`. |

## alm_entitlement_user (extends alm_entitlement)

Own fields: `group` (reference `alm_entitlement_group`, not mandatory). The user is held in inherited `assigned_to`. Per-Named-User metrics.

## alm_entitlement_asset (extends alm_entitlement)

Own fields: `host_class_for_vm` (string), `cloud_device_type` (string). The device is inherited `allocated_to` (`cmdb_ci`). Per-Named-Device / device metrics.

## alm_licenses_assigned (not an alm_entitlement child)

| Field | Type | Reference | Mandatory | Notes |
|---|---|---|---|---|
| `assigned_on` | glide_date_time | | **Yes** | |
| `licensed_by` | reference | `alm_license` | No | |
| `allocation` | reference | `alm_entitlement` | No | Links back to the allocation row. |
| `assigned_to` | reference | `sys_user` | No | |
| `allocated_to` | reference | `cmdb_ci_computer` | No | |
| `request_no`, `catalog_task` | reference | `sc_request`, `sc_task` | No | Catalog-driven assignment trail. |
| `number` | string | | No | |

## Related

- `cmdb_sam_sw_install.entitlement` references `alm_entitlement` (install-to-allocation link).
- `samp_entitlement_result.entitlement` and `samp_licenses_required_by.entitlement` reference `alm_entitlement` (see `SAM_Reconciliation_Position_Chain.md`).

## How populated

| Table | Scheduled job | Build script must create |
|---|---|---|
| `alm_entitlement*` | None creates rows. SAM - Subscription Maintenance only **reads** (sum of `quantity` by `licensed_by`). Reconciliation allocation behaviour (auto-allocate) UNVERIFIED. | Yes, for explicit allocations; create the `alm_license` first. |
| `alm_licenses_assigned` | UNVERIFIED (assignment/catalog flow, not read). | Yes if the demo needs it. |

## Restamp notes (rlwap4, 2026-10-29)

- Structure re-read and unchanged: `alm_entitlement` (root; own fields `licensed_by` mandatory, `quantity` mandatory, `assigned_to`, `allocated_to`, `license_key`, `display_name`, `cached`), `alm_entitlement_user` (own: `group`), `alm_entitlement_asset` (own: `host_class_for_vm`, `cloud_device_type`), `alm_licenses_assigned` (only mandatory field `assigned_on`; fields as listed).
- One table the doc did not cover: `alm_entitlement_group` (root, 0 rows on the target instance; mandatory `group` (`sys_user_group`), `license_metric`, `software_model`). It is the target of `alm_entitlement_user.group`. Not exercised.
- The 8,538 `alm_entitlement` rows on the target instance are mostly device allocations (the first 3,000 sampled were all `alm_entitlement_asset`), against 88 `alm_license` rows. How they were created is UNVERIFIED here; the allocation targets and the UI allocation route are in `SAM_Entitlement_Records.md` and `../flows/SAM_stage_ladders.md`. Do not assume the row count reflects only demo builds.
- `alm_licenses_assigned` has 0 rows, so its populating flow stays UNVERIFIED.
