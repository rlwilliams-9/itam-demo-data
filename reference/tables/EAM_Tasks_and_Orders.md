# EAM Tasks and Orders: `sn_eam_asset_task` hierarchy and orders extending ITAM Common

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: sn_eam 10.0.0, sn_eamfam, sn_eamhc, sn_ai_eam_adv, sn_eam_now_assist | Verified: 2026-10-22

> **Release not re-checked (2026-11-16):** this doc is stamped against rlwap2, a reference-only instance. Its current release was not read. Treat as possibly stale.

Source: read-only `sys_db_object` / `sys_dictionary` queries and `GlideAggregate` COUNT on rlwap2, 2026-10-22. Anything not read from the instance is marked `UNVERIFIED`.

Scope boundary: EAM order, line and task tables extend `sn_itam_common_*` tables. The internals of those parents (fields, states, flows) are documented in [ITAM_Common_Orders_and_Tasks.md](ITAM_Common_Orders_and_Tasks.md), written separately. This doc only records the EAM-owned tables, their parents by name, and counts.

Population state is demo-scale: tens of rows per table.

## Task hierarchy

```mermaid
graph TD
  T[task] --> AT[asset_task]
  AT --> EAT[sn_eam_asset_task 271]
  AT --> OB[sn_itam_common_asset_onboarding_task]
  OB --> EOB[sn_eam_enterprise_asset_onboarding_task 22]
  EAT --> RMAT[sn_eam_rma_order_line_task 103]
  EAT --> MV[sn_eam_move_task 54]
  EAT --> RC[sn_eam_reclaim_task 29]
  EAT --> DT[sn_eam_disposal_task 24]
  EAT --> LT[sn_eam_loaner_asset_task 20]
  EAT --> RST[sn_eam_resale_task 20]
  EAT --> DP[sn_eam_deploy_asset_task 14]
  EAT --> CF[sn_eam_confirm_asset_task 6]
  EAT --> PU[sn_eam_pick_up_asset_task 1]
  EAT --> RLT[sn_eam_refresh_line_task 0]
  EAT --> RCT[sn_eam_recall_task 0]
  EAT --> CT[sn_eam_contract_asset_task 0]
  T --> LO[sn_itam_common_loaner_asset_order]
  LO --> ELO[sn_eam_loaner_asset_order 21]
```

Verified: `sn_eam_asset_task` extends `asset_task` (global), which extends `task`. `sn_eam_asset_task` adds no own columns (only `sys_id`); its fields are all inherited from `asset_task` / `task` (not read, `UNVERIFIED`). The 271 count equals the sum of its nine non-empty children (54+29+24+103+20+20+14+6+1), so no rows sit on the parent class directly.

`sn_eam_enterprise_asset_onboarding_task` extends `sn_itam_common_asset_onboarding_task` (parent `asset_task`), not `sn_eam_asset_task`, so it is not in the 271.

## Task tables

| Table | Label | Parent | Rows |
|---|---|---|---|
| sn_eam_asset_task | EAM Asset Task | asset_task | 271 |
| sn_eam_rma_order_line_task | Enterprise RMA Order Line Task | sn_eam_asset_task | 103 |
| sn_eam_move_task | Enterprise move task | sn_eam_asset_task | 54 |
| sn_eam_reclaim_task | Enterprise Asset Reclamation Task | sn_eam_asset_task | 29 |
| sn_eam_disposal_task | Enterprise Disposal Task | sn_eam_asset_task | 24 |
| sn_eam_loaner_asset_task | Loaner Asset Task | sn_eam_asset_task | 20 |
| sn_eam_resale_task | Enterprise Resale Task | sn_eam_asset_task | 20 |
| sn_eam_deploy_asset_task | Enterprise Deploy Asset Task | sn_eam_asset_task | 14 |
| sn_eam_confirm_asset_task | Enterprise Confirm Asset Task | sn_eam_asset_task | 6 |
| sn_eam_pick_up_asset_task | Enterprise Pick Up Asset Task | sn_eam_asset_task | 1 |
| sn_eam_refresh_line_task, sn_eam_recall_task, sn_eam_contract_asset_task | | sn_eam_asset_task | 0 each |
| sn_eam_enterprise_asset_onboarding_task | Onboard Asset Task | sn_itam_common_asset_onboarding_task | 22 |

## Orders and lines extending ITAM Common

Parent column is the verified `super_class` of the EAM table. Where the parent's own super class came back blank on a dot-walk query, it is recorded as "base" (no further parent confirmed; `UNVERIFIED` beyond that). Link to the parent internals rather than re-documenting them.

| EAM table | Label | Extends | Rows |
|---|---|---|---|
| sn_eam_rma_order | Enterprise RMA Order | sn_itam_common_rma_order (base) | 32 |
| sn_eam_rma_order_line | Enterprise RMA Order Line | sn_itam_common_rma_order_line (base) | 84 |
| sn_eam_disposal_order | Enterprise Disposal Order | sn_itam_common_disposal_order (base) | 24 |
| sn_eam_resale_order | Enterprise Resale Order | sn_itam_common_resale_order (base) | 20 |
| sn_eam_recall_order | Enterprise Recall Order | sn_itam_common_recall_order (base) | 8 |
| sn_eam_recall_m2m_order_asset | Recalled Assets | sn_itam_common_recall_m2m_order_asset (base) | 27 |
| sn_eam_loaner_asset_order | Loaner Asset Order | sn_itam_common_loaner_asset_order (-> task) | 21 |
| sn_eam_m2m_asset_move | Enterprise move line | sn_itam_common_m2m_asset_move (base) | 22 |
| sn_eam_m2m_asset_resale | Enterprise Resale Assets | sn_itam_comm_m2m_asset_resale (base) | 89 |
| sn_eam_reclaim_line | Enterprise Asset Reclamation Line | sn_itam_common_reclaim_line (base) | 28 |
| sn_eam_refresh_line | Enterprise Asset Refresh Line | sn_itam_common_refresh_line (base) | 1 |
| sn_eam_m2m_asset_disposal | Disposable Assets | none (EAM-owned) | 54 |
| sn_eam_asset_audit | Enterprise Asset Audit (DEPRECATED) | sn_itam_common_asset_audit | 3 |
| sn_eam_content_audit | EAM Content Audit | asset_content_audit | 0 |

Which orders have no EAM-side move or deliver-type order table: there is no `sn_eam_move_order`; moves appear as `sn_eam_move_task` (54) plus `sn_eam_m2m_asset_move` lines (22) against a shared ITAM Common move order (`UNVERIFIED`, parent order table not inspected).

Population-state note: `rlwap2_population_state.md` lists ITAM Common counts (asset orders 25, RMA orders 32, disposal orders 24, move orders 24, repair orders 12). The EAM RMA order count (32) and disposal order count (24) equal those ITAM Common figures, so EAM rows are the same rows seen through the parent class (inference, not separately verified).

### Key EAM-owned fields

Most fields on these tables are inherited from the ITAM Common parent; only own fields are listed.

| Table | Field | Type | Reference | Mandatory |
|---|---|---|---|---|
| sn_eam_disposal_order | `current_task` | reference | `sn_eam_disposal_task` | No |
| sn_eam_disposal_order | `model_classes` | glide_list | `sys_db_object` | No |
| sn_eam_rma_order | `model_classes` | glide_list | `sys_db_object` | No |
| sn_eam_resale_order | `current_task` | reference | `sn_eam_resale_task` | No |
| sn_eam_resale_order | `model_classes` | glide_list | `sys_db_object` | No |
| sn_eam_rma_order_line | `current_task` | reference | `sn_eam_rma_order_line_task` | No |
| sn_eam_loaner_asset_order | `current_task` | reference | `sn_eam_loaner_asset_task` | No |
| sn_eam_recall_m2m_order_asset | `current_task` | reference | `sn_eam_recall_task` | No |
| sn_eam_recall_m2m_order_asset | `asset_initial_state` | string | | No |
| sn_eam_m2m_asset_move | `current_task` | reference | `sn_eam_move_task` | No |
| sn_eam_m2m_asset_move | `number` | string | | No |
| sn_eam_reclaim_line | `current_task` | reference | `sn_eam_reclaim_task` | No |
| sn_eam_m2m_asset_disposal | `asset` | reference | `alm_asset` | **Yes** |
| sn_eam_m2m_asset_disposal | `asset_disposal` | reference | `sn_eam_disposal_order` | **Yes** |
| sn_eam_m2m_asset_disposal | `stage` | string | | No |
| sn_eam_m2m_asset_disposal | `verify_scanned`, `depart_scanned` | boolean | | No |

Pattern: each order or line carries a `current_task` pointer to the matching `sn_eam_*_task` subtype, and `model_classes` (glide_list of tables) limits an order to EAM model classes. Order-to-asset links go through the line/m2m tables.

Not read: fields of `sn_eam_m2m_asset_resale`, `sn_eam_refresh_line`, `sn_eam_asset_audit`, and the task subtypes' own columns (`UNVERIFIED`).

## Build implications

- To seed EAM tasks you must create the order/line first; `current_task` points forward to the task. Order of creation and the flows that normally create tasks: `UNVERIFIED`. Check `../relationships/job_to_table_map.md` for jobs that write ITAM Common tables.
- The `sn_eam_asset_task` row counts exist today at demo scale; any build should look up by `number` (natural key) before inserting. `number` is a `task` field (not read, `UNVERIFIED`).

## Related

- [ITAM_Common_Orders_and_Tasks.md](ITAM_Common_Orders_and_Tasks.md) (parent tables; written by another author, may not exist yet)
- `EAM_Asset_Classes.md`, `EAM_Content_Library_and_Models.md`, `EAM_Maintenance_and_Condition.md`
