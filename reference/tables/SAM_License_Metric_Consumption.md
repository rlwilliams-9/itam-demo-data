Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM license metrics: how each type consumes installs, users and devices

Cluster B. Extends `SAM_License_Metrics.md` (reference-instance snapshot). The target instance reads: `samp_sw_license_metric` 172 rows, `samp_sw_metric_group` 13, `samp_license_metric_config` 14, `samp_sw_metric_attribute` 6, `samp_sw_resource_value` 0, `samp_concurrent_license_consumption` 0, `samp_consumption_rule` 0. Behaviour descriptions come from the Australia docs (c_SAMLicenseMetrics, sw-metric-attributes, explanation-rights-post-recon, concurrent-licenses, add-custom-license-metric, create-resource-value-record) except where marked VERIFIED (observed on rlwap4 reconciliation).

## Metric tables (rlwap4)

| Table | Key fields | Notes |
|---|---|---|
| `samp_sw_license_metric` | `name`, `value` (key), `metric_group` (glide_list), `entitlement_type` (`workstation`, `user`, `other`), `rank_allocated`, `rank_unallocated`, `script`, `description` | 172 rows from content. The majority are IBM catalog metrics named "... For IBM" (type `other`, no rank, no group; count not tallied) |
| `samp_sw_license_metric_custom` | child of the above | 0 rows; created via Software Asset > Administration > Custom License Metrics (role `sam_developer`) |
| `samp_license_metric_config` | `license_metric`, `metric_category`, `tier_calculation_mode`, `active` | 14 rows: tiering and category per metric |
| `samp_sw_metric_attribute` | `software_model`, `license_metric`, `metric_group`, `attribute`, `attribute_value`, `attribute_value_is_unlimited` | per-model tuning; platform creates rows when a license is saved. Defaults in `samp_sw_default_metric_attribute` (UNVERIFIED rows) |
| `samp_sw_resource_value` | `name`, `software_model`, `units_consumed`, company/department/location/cost_center, `license_metric_result`, `unlicensed_consumption`, `is_reconciled` | user-supplied consumed units for resource metrics |
| `samp_concurrent_license_consumption` | `product`, `source` (cmdb_ci_appl), `total_count`, `in_use_count`, `pooled_available`, `overdraft` | fed by OpenLM / Open iT |
| `samp_license_consumption_details` | `licensable_installs/cores/sockets/processors/oses/vms`, `core_factor`, `rights_per_vm`, `peak_value`, `licenses_required`, `licenses_required_by`, `exceeded_attributes` | per-entity calculation trace behind the explanation tab |
| `samp_device_license_assignment` | `device`, `product`, `license_metric`, `layer`, `version`, `edition` | which layer (host/VM) a device is licensed at |
| `samp_user_device_license_consumption` | `consumer`, `consumer_type`, `license_category`, `activity_count`, `source` | Windows Server CAL usage (User Access Logging) from Discovery; child of `cmdb_ci` per docs |

Metric `rank_allocated` / `rank_unallocated` order the metrics reconciliation tries first when more than one entitlement/metric could license the same entity (lower rank first, UNVERIFIED direction). Examples: Microsoft user subscription 2050, per processor 2100, per core with CAL 2130, Common Per Named User 4000, Per User 4010, Per Named Device 4020, Per Device 4030, Per Processor 4040, Per Core 4050, IBM PVU 5000.

## How each metric type counts

| Type | Consumption rule (docs unless VERIFIED) | Needs besides installs |
|---|---|---|
| Per Device (Common, Microsoft, Adobe, Citrix, VMware, IBM) | One right per distinct device (`installed_on`) with a licensable install, divided by `max_install_per_right` (unlimited by default; right count = max(ceil(installs on device / max), 1)). VERIFIED: 16 Office installs on 16 distinct computers = 16 rights, unlimited installs per right | none; no allocation needed |
| Per User | One right per distinct user (install `assigned_to`) who has an install; installs without `assigned_to` can't be counted, hence the job "Set assigned_to on licensable installs" | `assigned_to` on installs |
| Per Named Device / Per Named User | Same count but a right only counts when an **allocation** exists; `allocations_needed` reports the gap; remediation "Create Allocations" | allocations (`alm_entitlement_asset` / `_user`) |
| User CAL / Device CAL / User-Device CAL | Counts users/devices accessing a server product (client access records, `samp_sw_client_access` and breakdowns, or CAL usage data). No Create Allocations/Remove Unallocated remediation for CALs | client access records or `samp_user_device_license_consumption` |
| User Subscription (Microsoft, Adobe, Subscription group) | One right per active unique subscription record (`samp_sw_subscription`) assigned to a user. Allocated in use = allocation + subscription; Not allocated in use = subscription only; Allocated not in use = allocation, no subscription | subscriptions (integration data) |
| Per Processor (Common/Microsoft/Oracle/Citrix/VMware/IBM) | Processors on the physical server (Microsoft: processors / `Maximum processors per right`); Oracle: cores x core factor (`samp_processor_factor_map`), Hyper-Threading flag for AWS VMs | server CIs with CPU data |
| Per Core (Common) | cores = CPU core count x CPU count; `Minimum cores per processor` attribute | CPU and core counts on servers (server CIs on the target instance have none) |
| Per Core (Microsoft) / Per Core with CAL | Licensable cores = max(processors x max(min cores per processor, cores), min cores per server (16)); VMs min 8 cores; Per Core with CAL also uses Maximum active OSEs per server (2) and Maximum installs per OSE (1); cluster-level for ESX hosts in a cluster (peak capacity if vMotion/DRS); packs via `rights_per_license_pack` x `number_of_packs` | host, cluster and VM CIs with cores (see `SAM_Windows_Server_Licensing.md`) |
| Server (Per Server) / Server (Per Instance) | Per Server licenses a physical server and its hosted VMs; Per Instance a set number of installs on a server/VM | server install records |
| Named User Plus / Employee (Oracle) | NUP counts users or the physical host (minimums per processor); Employee counts all employees, true-up shown for one subscription year; Employee prices come from `samp_price_tier` through override license cost ranges | Oracle options data (`samp_oracle_*`) |
| IBM PVU / RVU / VPC / UVU | PVU/RVU by processor technology and cores (full or sub-capacity via ILMT, `samp_ilmt_*`), UVU tiers from `samp_ibm_*_uvu_tier`; the "... For IBM" catalog metrics need a `samp_sw_resource_value` row each | ILMT/IBM data or resource values |
| Concurrent (Floating, Token, Network; Citrix Concurrent User) | Rights consumed = peak simultaneous licenses/tokens checked out in the period; 0 for the metric if no OpenLM/Open iT data. Not downgradable | `samp_concurrent_license_consumption` (sn_samp_eng_app) |
| Resource Value Unit / Resource Consumption (Common) | 1:1 between `samp_sw_resource_value.units_consumed` and `licenses_required`; tiered mode uses factors per range (example: 50 units on a 4-tier metric = 199 rights, rounded up) | resource value record per software model |
| SaaS Consumption (Consumption group) | Consumed units against `total_units` for the current subscription period; spend counts only that period | SaaS integration data |
| CrowdStrike Sensor Subscription / Reserved Hourly Average Sensor | Averages endpoint counts over 4 weeks / hourly over 28 days | SaaS integration data |
| SAP (Named User, Engine Measurement, Digital Access, FUE) | SAP user/engine data from the SAP integration (`samp_sap_*`, 1,423 `samp_sap_license_metric` rows); downgrade not supported | SAP connection |
| Custom | `samp_sw_license_metric_custom.script` (sam_developer) evaluated per entity (the doc example returns a number from `cmdb_ci_computer.disk_space`) or from the resource value table; runs only when the custom-metric property (`recon.enablecustommetrics`, true) is on | script |
| Red Hat Per Socket-pair / Per Core | Socket pairs: `Maximum VMs per right` 2, `Maximum sockets per right` 2 | host data |

## Per-entity calculation example (Per Device, docs)

Device D9WW4HYV (MacBook) with one Office 2016 install: rights = max(ceil(licensable installs 1 / max installs per right), 1) = 1. When `max installs per right` is unlimited (value `Infinity` in `additional_detail`) the ceil term is 0 so the max-with-1 rule yields exactly 1 per device. VERIFIED same json on the target instance `samp_licenses_required_by`.

## Consumption rules, pools

`samp_consumption_rule` restricts which entities may consume an entitlement; `samp_sw_ent_consumption_rule.license_pool` reserves rights for a rule's entity; `unrestricted_consumption` on the entitlement lets others consume too, with the pools reserved. Not supported for IBM RVU/UVU and Workday. Per-rule breakdown goes to `samp_lmr_consumption_result` (`license_pool`, `allocated_in_use`, `not_allocated_in_use`, `allocated_not_in_use`, `rights_used`); `samp_licenses_required_by.consumption_rule` stamps the rule an entity satisfied. If no active rule is linked, anyone may consume.

## BYOL / BYOS (docs, no target-instance data)

BYOL (Microsoft SQL Server and Windows Server on AWS, Azure, GCP IaaS; Oracle Database editions) and BYOS (RHEL) determine compliance for cloud hosts from CI data: cloud provider, shared vs dedicated host, SA or not. Rules per provider are in byol-license-rules (for example AWS shared host Windows Server: BYOL not supported). Inputs are cloud-host CIs via discovery/integrations (`samp_cloud_host_configuration`, `samp_aws_hyperthreading`); result lands in the normal metric result, with `cloud_provider`, `virtual`, `host_type` on `samp_licenses_required_by`. UNVERIFIED on rlwap4: tables exist, 0 rows not checked.

## Demo-data levers

- Cheapest working metric: Per Device with installs on distinct assigned computers (what the 5-product build does). No allocations, attributes or resource values needed.
- Per User demo: installs need `assigned_to` (job fills it from the computer's `assigned_to`) or user subscriptions.
- Per Named User / Device demo: also create allocations, else everything is "allocations needed".
- Core/processor, CAL, IBM, Oracle, concurrent, SaaS: need data the server CIs and integrations supply; not producible with installs alone. Resource-value metrics are the exception: one `samp_sw_resource_value` row (user input) drives a result, so they are the easiest non-install demo.
- Tiering and per-model attribute values are content/platform driven; a builder edits `samp_sw_metric_attribute` only to demonstrate a rule (e.g. Maximum installs per right).

## UNVERIFIED

Rank direction; exact CAL accounting on the target instance; ~~which of the 14 `samp_license_metric_config` rows are tiered~~ (RESOLVED 2026-11-05, REST read: exactly one is tiered, `RVU_DPTB_STD Config`, `tier_calculation_mode` cumulative; the other 13 are `metric_category` volume with no tier mode); Per User behaviour with missing `assigned_to` (docs say reconciliation might not work for M365).
