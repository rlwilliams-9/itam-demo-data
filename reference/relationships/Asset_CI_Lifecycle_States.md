# Asset and CI Lifecycle States and Substates

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 | Verified: 2026-10-22 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

How asset state and substate (`alm_asset`) relate to CI status fields (`cmdb_ci`, `cmdb_ci_hardware`), what the out-of-box mapping tables do, and where the CSDM life-cycle layer sits. Instance facts were read from `sys_choice`, `alm_asset_ci_state_mapping` (52 rows), `alm_hardware_state_mapping` (64 rows), `sys_properties` and row counts on rlwap4. Documented behaviour comes from the ServiceNow docs repo, `australia` branch (sources at the end); where the docs were not checked against the instance it is marked `UNVERIFIED`.

Related: `../tables/HAM_alm_hardware_Table_Reference.md`, `CMDB_Asset_Reconciliation_Data_Quality.md`, `../instance-notes/rlwap4_ham_baseline.md`.

## 1. Fields involved

| Layer | Table | Fields | Notes |
|---|---|---|---|
| Asset (legacy) | `alm_asset` | `install_status` (State), `substatus` (Substate) | Choices below. `alm_hardware` defines no choices of its own |
| CI (legacy) | `cmdb_ci` | `install_status`, `operational_status` | Install status for all CIs; operational status is independent |
| Hardware CI (legacy) | `cmdb_ci_hardware` and children | `hardware_status`, `hardware_substatus` | Independent of the CI `install_status`: a change to one does not change the other (docs) |
| CSDM | `alm_asset`, `cmdb_ci` | `life_cycle_stage`, `life_cycle_stage_status` | Present on the target instance but empty on all hardware assets and computer CIs; sync off (section 6) |

Per the docs, do not use the CI install-status substatus for hardware CIs; hardware CIs use `hardware_status` / `hardware_substatus` instead.

## 2. Asset states and substates

State choices (`alm_asset.install_status`, verified on rlwap4): 1 In use, 2 On order, 3 In maintenance, 6 In stock, 7 Retired, 8 Missing, 9 In transit, 10 Consumed, 11 Build. Do not change state values; substates may be adjusted (docs).

Allowed substates per state (docs; the instance `substatus` choice list is dependent on state and contains all the values below, but the per-state dependency was not read, so the table is the documented one):

| State | Substates |
|---|---|
| On order (2) | none |
| In stock (6) | available, reserved, defective, pending_repair, pending_install, pending_disposal, pending_transfer, pre_allocated, on_hold, legal_hold, quarantine, pending_fulfillment, pending_certificate, pending_return, test, end_of_support, pending_retirement, pending_resale, pending_evaluation |
| In transit (9) | available, reserved, defective, pending_install, pending_disposal, pending_donation, pre_allocated, pending_resale |
| In use (1) | pending_fulfillment, end_of_support, pending_retirement, or none. Non-consumables only |
| In maintenance (3) | none |
| Retired (7) | disposed, pending_disposal, sold, donated, vendor_credit, lease_return, obsolete, rma, buy_out, pending_resale |
| Missing (8) | lost, stolen |
| Consumed (10) | none (consumables only) |
| Build (11) | none. Hardware and consumables have no Build state (docs) |

Consumables use: On order, In stock, In transit, Consumed, In maintenance, Retired, Missing. They can be consumed only from In stock + available. Consumables cannot be pre-allocated (docs).

The instance `substatus` list also includes `in_repair`, `is_shutdown`, `end_of_support`, `pending_certificate` and `test`, which appear in the mapping tables under states the docs do not list for them (for example `in_repair` and `is_shutdown` under In use). Treat the mapping tables as the behaviour; the docs table as the intended use.

### State flow (documented intent)

```mermaid
stateDiagram-v2
    [*] --> OnOrder: PO raised
    OnOrder --> InStock: received
    InStock --> InTransit: transfer order shipped
    InTransit --> InStock: received
    InStock --> InUse: deployed
    InUse --> InStock: returned
    InUse --> InMaintenance: repair
    InMaintenance --> InUse: fixed
    InStock --> Retired: disposed, sold, donated
    InUse --> Retired
    InUse --> Missing: lost or stolen
    InStock --> Missing
    Retired --> [*]
```

Transitions are drawn from the docs and the mapping tables; the state-change rules enforced by business rules were not read (`UNVERIFIED`). Consumables add In stock to Consumed.

## 3. Transfer order line stage to asset state

Documented; applies to non-consumables. The 6 transfer orders on the target instance (Delivered 3, Shipment Preparation 2, Draft 1) were not compared to this table (`UNVERIFIED`).

| Transfer order line stage | Asset becomes |
|---|---|
| Draft | In stock + pending_transfer (leaves current stockroom) |
| Requested | In stock + pending_transfer |
| Shipment Preparation | In stock + pending_transfer |
| In Transit | In transit + reserved |
| Received | In stock + available (destination stockroom) |
| Delivered | In stock + reserved |

The asset's Active TO flag is set while it is on a transfer order, so it cannot join another one. For consumables the stock is split into two records.

## 4. Asset state to CI status mappings (out of the box, the target instance)

Sync is done by the `AssetAndCISynchronizer` script include. Direction per row is `asset_to_ci`, `ci_to_asset` or `both`. All rows are active and out-of-box. Mapping rows are cumulative with the field mapping table `alm_asset_ci_field_mapping` (29 rows, not re-read here).

### 4.1 `alm_asset_ci_state_mapping`: asset state/substate to CI `install_status` (52 rows)

Docs: for hardware CIs this runs asset to CI only; for non-hardware CIs it can run both ways. CI labels: 1 Installed, 2 On Order, 3 In Maintenance, 4 Pending Install, 5 Pending Repair, 6 In Stock, 7 Retired, 8 Stolen, 100 Absent.

| Direction | Asset state | Asset substate | CI install_status |
|---|---|---|---|
| both | 1 In use | any | 1 Installed |
| both | 2 On order | none | 2 On Order |
| both | 3 In maintenance | none | 3 In Maintenance |
| both | 6 In stock | available | 6 In Stock |
| both | 6 In stock | pending_install | 4 Pending Install |
| both | 6 In stock | pending_repair | 5 Pending Repair |
| both | 7 Retired | none | 7 Retired |
| both | 8 Missing | lost | 100 Absent |
| both | 8 Missing | stolen | 8 Stolen |
| asset_to_ci | 1 In use | end_of_support, in_repair, is_shutdown, pending_fulfillment, pending_repair, pending_retirement | 1 Installed |
| asset_to_ci | 6 In stock | none; in_repair, legal_hold, on_hold, pending_certificate, pending_disposal, pending_donation, pending_evaluation, pending_resale, pending_return, pending_transfer, pre_allocated, quarantine, reserved, test | 6 In Stock |
| asset_to_ci | 6 In stock | defective | 5 Pending Repair |
| asset_to_ci | 7 Retired | buy_out, disposed, donated, lease_return, obsolete, pending_disposal, pending_resale, recalled, rma, sold, vendor_credit | 7 Retired |
| asset_to_ci | 8 Missing | none | 100 Absent |
| asset_to_ci | 9 In transit | none, available, pending_disposal, pending_donation, pending_resale, reserved | 6 In Stock |
| asset_to_ci | 9 In transit | defective | 5 Pending Repair |
| asset_to_ci | 9 In transit | pending_install | 4 Pending Install |
| asset_to_ci | 10 Consumed | none | none (blank) |

### 4.2 `alm_hardware_state_mapping`: asset state/substate to CI `hardware_status` / `hardware_substatus` (64 rows)

This is the finer mapping and the one that applies to hardware CIs. Blank means no value is set.

| Direction | Asset state / substate | hardware_status | hardware_substatus |
|---|---|---|---|
| both | 1 In use / none | installed | in_use |
| both | 2 On order / none | on_order | |
| both | 3 In maintenance / none | in_maintenance | |
| both | 6 In stock / none | in_stock | |
| both | 6 / available | in_stock | available |
| both | 6 / reserved | in_stock | reserved |
| both | 6 / pending_install | pending_install | |
| both | 6 / pending_repair | pending_repair | |
| both | 6 / pending_disposal | in_disposition | |
| both | 7 Retired / none | retired | |
| both | 7 / disposed | retired | scrapped |
| both | 7 / donated | retired | donated |
| both | 7 / sold | retired | sold |
| both | 7 / vendor_credit | retired | credit |
| both | 8 Missing / lost | retired | lost |
| both | 8 / stolen | stolen | |
| both | 9 In transit / none | in_transit | |
| both | 9 / available | in_transit | available |
| both | 9 / reserved | in_transit | reserved |
| both | 9 / defective | in_transit | repairable |
| both | 9 / pending_disposal | in_transit | disposable |
| asset_to_ci | 1 / end_of_support, in_repair, is_shutdown, pending_fulfillment, pending_repair, pending_retirement | installed | in_use |
| asset_to_ci | 6 / defective | defective | |
| asset_to_ci | 6 / pending_transfer | pending_transfer | |
| asset_to_ci | 6 / in_repair, legal_hold, on_hold, pending_certificate, pending_donation, pending_evaluation, pending_resale, pending_return, quarantine, test | in_stock | reserved |
| asset_to_ci | 7 / buy_out | installed | in_use |
| asset_to_ci | 7 / lease_return | retired | divested |
| asset_to_ci | 7 / obsolete | retired | duplicate_error |
| asset_to_ci | 7 / pending_disposal | retired | scrapped |
| asset_to_ci | 7 / pending_resale | retired | sold |
| asset_to_ci | 7 / recalled, rma | retired | credit |
| asset_to_ci | 8 / none | stolen | |
| asset_to_ci | 9 / pending_donation, pending_resale | in_transit | reserved |
| asset_to_ci | 9 / pending_install | pending_install | |
| asset_to_ci | 10 Consumed / none | none | none |
| ci_to_asset | blank asset state | out_of_stock | none, ordered, awaiting_vendor_delivery, received, dereferenced |
| ci_to_asset | 6 / defective | defective | disposable, repairable |
| ci_to_asset | 6 / pending_transfer | pending_transfer | available, disposable, repairable, reserved |
| ci_to_asset | 7 / none | retired | divested |
| ci_to_asset | 8 / stolen | retired | stolen |

Valid `hardware_substatus` values per `hardware_status` (verified `sys_choice`, dependent choices): installed: in_use. in_stock: available, reserved. in_transit: available, reserved, repairable, disposable. pending_transfer: available, reserved, repairable, disposable. defective: repairable, disposable. out_of_stock: ordered, awaiting_vendor_delivery, received, dereferenced. retired: lost, sold, credit, divested, stolen, donated, scrapped, duplicate_error. Statuses with no substatus: in_maintenance, in_disposition, on_order, pending_install, pending_repair, stolen.

Rows counted: the grouped read returned 64 rows for the hardware mapping, which matches the table count. The grouped output above merges rows that differ only by sys_id; it was not compared row for row. Unmapped combinations (for example In stock + `pre_allocated` under hardware status) exist in the table as separate rows already shown; any combination missing from both tables has no sync, `UNVERIFIED`.

## 5. CI operational status and retired handling

`cmdb_ci.operational_status` choices (verified): 1 Operational, 2 Non-Operational, 3 Repair in Progress, 4 DR Standby, 5 Ready, 6 Retired.

Documented behaviour (not tested on rlwap4):
- Setting Operational status to Retired sets Status / Hardware status to Retired, and the reverse also holds.
- Leaving Retired via Operational status sets Status / Hardware status to Installed. Leaving Retired via Status / Hardware status sets Operational status to Non-Operational.
- Service Mapping ignores host CIs whose Operational status is not 1 or whose install status is 100.
- Whenever the CI Status / Hardware status changes it is synchronized to the asset state, and the reverse.

CI Lifecycle Management (operational state priorities, CI actions) is labelled legacy in the docs. Its tables (`cmdb_ci_lifecycle_mgmt_action`, `cmdb_ci_action_type`, `cmdb_ci_operational_state`, `cmdb_ci_op_state_priority`) do not exist on the target instance (checked by name; the real table names may differ, `UNVERIFIED`).

HAM asset actions: closing an incident or change request requires an asset action by default. Both `sn_hamp.enable_asset_action_validation_incident` and `..._change_request` are true on rlwap4. Asset tasks: Incident (Update/Repair, Swap, Retire), Change (Deploy, Retire), Field Service (Deploy). A retire task updates the CI, the asset, software allocations and maintenance contracts. Stockroom is filled on retire or swap from the asset location where a stockroom serves it.

## 6. CSDM life-cycle layer

`life_cycle_stage` and `life_cycle_stage_status` are the standard replacement for the legacy values; `life_cycle_mapping` (202 rows), `life_cycle_stage` (12), `life_cycle_stage_status` (60) and `life_cycle_control` (168) exist on rlwap4.

| Setting | The target instance |
|---|---|
| `csdm.lifecycle.migration.activated` | false |
| `csdm.lifecycle.sync.between.ci.and.asset.activated` | false |
| `csdm.lifecycle.bulk_population.active` | false |
| Rows with life-cycle values (`alm_hardware`, `cmdb_ci_computer`) | 0 of 902, 0 of 855 |

Documented behaviour:
- While the sync property is false, asset and CI sync through the legacy status and substatus (sections 4 and 5).
- Setting it true (the "Enable life cycle sync" action on the life cycle mappings list) runs a discrepancy check, then a one-time bulk alignment of every asset and CI, then ongoing business rules. It needs every mapping rule active and tied to a life cycle control. Do not run it on a build instance without approval.
- Install base item sync applies only when the model category is a product instance. `sn_install_base_item` does not exist on rlwap4.
- Asset side mapping (docs): Ordered to Plan/Design; In stock to In use to Build/Deploy; In use and In maintenance to Consume/Operate; Pending disposal and Disposed to Retire.
- The default `life_cycle_mapping` rows were not read; the docs mapping above is a summary, not the table.

## 7. What the existing target-instance data shows

| Data | Combination | Rows |
|---|---|---|
| `alm_hardware` | In use, no substatus | 819 |
| `alm_hardware` | In stock + available | 73 |
| `alm_hardware` | In stock + pre_allocated | 8 |
| `alm_hardware` | In stock + defective | 1 |
| `alm_hardware` | In stock + pending_transfer | 1 |
| `alm_consumable` | Consumed | 1,774 |
| `alm_consumable` | In stock + available | 15 |
| `alm_consumable` | In stock + defective / pending_transfer | 1 / 1 |
| `cmdb_ci_computer` | install_status 1, hardware_status installed, no substatus, operational 1 | 669 |
| `cmdb_ci_computer` | install_status 1, no hardware status, operational 1 | 87 |
| `cmdb_ci_computer` | no install status, hardware_status in_stock + available, operational 1 | 47 |
| `cmdb_ci_computer` | no status fields, no operational status | 39 |
| `cmdb_ci_computer` | no status fields, operational 1 | 1 |
| `cmdb_ci_computer` | install_status 1, nothing else | 4 |
| `cmdb_ci_computer` | install_status 6 (with operational 1) | 6 |
| `cmdb_ci_computer` | install_status 6, hardware_status in_stock + available | 2 |

Findings:
- The base data uses almost none of the mapping rows. No hardware is Retired, Missing, In transit, In maintenance or On order, and there are no CSDM values.
- The 819 In use assets map to hardware_status installed + in_use, but the CIs show installed with no hardware_substatus. The CI status in the base data was not produced by the sync.
- Mixed CI status values (blank install status, blank hardware status, 39 CIs with neither) mean the CI side is inconsistent, so a script that updates an asset may rewrite the CI fields on the next sync.
- This is the full set of states a demo can show on HAM today: two states, five substates.

## 8. Rules for build scripts

1. Set asset `install_status` and `substatus` only; let the mappings write the CI fields. Do not write CI status fields directly.
2. Use only state/substate pairs that appear in the mapping rows (sections 4.1, 4.2), so the CI side gets a defined value.
3. Any In stock record needs a stockroom. The existing 83 In stock hardware rows all have one.
4. After each batch, verify the CI result against section 4.2, read-only, and report mismatches.
5. Do not enable the CSDM life-cycle sync without sign-off.
6. Transfer-order-driven states (section 3) should be reached by changing the transfer order line stage, not by editing the asset, so the flow stays consistent. Whether a direct asset edit is blocked or only unsynchronized is `UNVERIFIED`.

## Open items (`UNVERIFIED`)

- Whether the mapping applies to all hardware CI classes (810 `cmdb_ci_computer`, 28 printers, servers) or only some.
- The per-state dependency of the `substatus` choice list.
- The default `life_cycle_mapping` row contents.
- Business-rule enforcement of state transitions and whether script-side inserts trigger the sync.
- The `alm_asset_ci_field_mapping` rows (29).

## Sources

ServiceNow docs repo, `australia` branch (`https://raw.githubusercontent.com/ServiceNow/ServiceNowDocs/australia/markdown/...`):
- `it-asset-management/asset-management/t_SettingAssetStatesAndSubstates.md`
- `it-asset-management/asset-management/t_CreateAssetandCIInstallStatusMapping.md`
- `it-asset-management/asset-management/t_CreateAssetandCIHardwareStatusMapping.md`
- `it-asset-management/asset-management/t_CreateAssetandCIFieldsMapping.md`
- `it-asset-management/asset-management/r_TrsferOrderLneAssetTrackNonConsum.md`
- `it-asset-management/asset-management/c_FollowLifeCycleConsumbl.md`
- `it-asset-management/hardware-asset-management/asset-lifecycle-automation.md`
- `servicenow-platform/configuration-management-database-cmdb/cmdb-ci-lifecycle-mgmt.md`
- `servicenow-platform/common-service-data-model-csdm/csdm-life-cyle-terms.md`
- `servicenow-platform/common-service-data-model-csdm/cmdb-asset-CI-IBI-sync-options.md`
- `servicenow-platform/common-service-data-model-csdm/csdm-life-cycle-standard-values.md`
- `servicenow-platform/common-service-data-model-csdm/csdm-lifecycle-map-csdm-to-asset.md`
