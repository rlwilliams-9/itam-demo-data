# CMDB Table Reference: Relationships

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: `sys_db_object` and `sys_dictionary` on the reference instance (read-only, 2026-10-22), plus small read-only record samples. Row count for `cmdb_rel_ci` from `rlwap2_population_state.md`.

## Tables

| Table | Label | Parent | Rows |
|---|---|---|---|
| `cmdb_rel_ci` | CI Relationship | none | 43,397 |
| `cmdb_rel_type` | CI Relationship Type | `sys_metadata` | not counted (UNVERIFIED) |
| `cmdb_rel_asset_ci` | Asset-CI Relationship | none | has rows (3 sampled); count UNVERIFIED |
| `cmdb_rel_asset_ci_type` | Asset-CI Relationship Type | `sys_metadata` (per schema overview) | UNVERIFIED |

### `cmdb_rel_ci`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `parent` | reference | `cmdb_ci` | No |
| `child` | reference | `cmdb_ci` | No |
| `type` | reference | `cmdb_rel_type` | No |
| `connection_strength` | string | | No |
| `percent_outage` | integer | | No |
| `port` | integer | | No |

No field is dictionary-mandatory. The natural key for idempotent builds is the triple (`parent`, `child`, `type`).

### `cmdb_rel_type`

| Field | Type | Mandatory |
|---|---|---|
| `name` | string | No |
| `parent_descriptor` | translated_field | No |
| `child_descriptor` | translated_field | No |
| `end_point` | boolean | No |

`name` is stored as `<parent_descriptor>::<child_descriptor>`. Examples read from the instance: `Depends on::Used by`, `Owns::Owned by`, `Impacts::Impacted By`, `Allocated from::Allocated to`, `Instantiates::Instantiated by`, `Discovers::Discovered from`, `Producer for::Consumer of`. The full list (and which types are used by the 43k rows) is UNVERIFIED.

### `cmdb_rel_asset_ci`

| Field | Type | Reference | Mandatory |
|---|---|---|---|
| `asset` | reference | `alm_asset` | No |
| `configuration_item` | reference | `cmdb_ci` | No |
| `rel_type` | reference | `cmdb_rel_asset_ci_type` | No |

## How asset-to-CI is stored

Verified on rlwap2: the link is held primarily as **direct reference fields**, not as relationship rows.

- `alm_asset.ci` (reference to `cmdb_ci`). Sample `alm_hardware` rows (for example asset tag H10192) have `ci` populated.
- `cmdb_ci.asset` / `cmdb_ci_hardware.asset` / `cmdb_ci_computer.asset` (reference to `alm_asset`). Sample `cmdb_ci_computer` rows have `asset` populated.
- `cmdb_rel_asset_ci` is a separate M2M-style table that also has rows; all 3 sampled rows used the same `rel_type` value. What it means and how it relates to the two direct fields is UNVERIFIED.

The two directions are independent fields and can disagree or dangle. Failure modes, detection and fix rules are in `reference/relationships/CMDB_Asset_Reconciliation_Data_Quality.md`; this doc does not repeat them. Field and state sync between the pair is driven by `alm_asset_ci_field_mapping` (29 rows) and `alm_asset_ci_state_mapping` (52 rows) per population state; their behaviour is UNVERIFIED here.

```mermaid
flowchart LR
  A[alm_asset] -- "ci (reference)" --> CI[cmdb_ci]
  CI -- "asset (reference)" --> A
  A <-. "cmdb_rel_asset_ci (asset, configuration_item, rel_type)" .-> CI
  CI -- "parent" --> R[cmdb_rel_ci]
  R -- "child" --> CI2[cmdb_ci]
  R -- "type" --> T[cmdb_rel_type]
  A -- "model" --> M[cmdb_model]
  CI -- "model_id" --> M
```

## See also
- `reference/relationships/CMDB_Asset_Reconciliation_Data_Quality.md`
- CMDB_cmdb_ci_and_Classes.md, CMDB_Models.md
