# SAM publisher pack for Oracle: tables, metrics, inputs, reconciliation

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.snc.samp.oracle Active, sn_itam_samp 4.1.7 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Read-only on the target instance (schema from `sys_dictionary`, counts from `GlideAggregate`) plus the public Australia docs. Overview and cross-pack comparison: `SAM_Publisher_Packs_Overview.md`. `UNVERIFIED` = not read or not run.

## 1. What the pack adds

Products supported: Oracle Database, Database options, management packs, WebLogic Server, Java (SE Universal, Employee metric). Metric group Oracle, metrics **Named User Plus**, **Per Processor**, **Employee**; entitlement `agreement_type` Generic or ULA. Default metric attributes (rlwap4, see Overview section 4): minimum users per processor 25, SE 5, SE2 10 per server, WebLogic 10, cloud SE2 10 NUP per 8 vCPUs, max sockets per server, max cloud instance size 8.

Rules from the docs:
- **NUP** requires client access records (`samp_sw_client_access`, `count`/`usage`, `database_instance`, `type` user/device). Rights = max(attribute minimum x processors or cores of the underlying physical server, users+devices). Example from docs: 20 users, EE on 8 cores: 25 x 8 = 200.
- **Per Processor** = cores x core factor (Oracle Processor Core Factor Table), on the physical server (or the vCPUs in cloud; factor table not applicable in cloud). Allocating a database with NUP or Per Processor auto-allocates its options and packs with the same metric.
- **Employee** (Java SE): one right per employee; units come from `samp_sw_resource_value` rows (`units_consumed`); cost from tiers in `samp_price_tier`.
- **Standard Edition socket rule:** SE 4 sockets, SE1 2, SE2 2 per server; violations create a removal candidate (message quoted in the docs). Sockets are not discovered: they are entered by hand on `cmdb_hardware_product_model` (field `Socket count`).
- **Partitioning:** soft (VMware, Nutanix) and hard (IBM LPAR, Solaris LDOM/Zone) rules; cloud (AWS, Azure; hyper-threading halves vCPU licenses); multitenant (see section 3). VMware aggregation is chosen by property `com.snc.samp.oracle.reconlevel` (esx / cluster / vcenter; the target instance = cluster) and host affinity by `com.snc.samp.oracle.hostaffinityenabled` (false). Domain-separated copies exist as application properties.
- **Allocations:** allocations on a physical host are valid ("Allocated in use"); on a VM invalid ("Allocated not in use").
- **Reconciliation** runs weekly or on demand (the common job); results "Rights Used By" (`samp_entitlement_result`) and "Rights Needed By" (`samp_remediation_result`) per named user, device, physical host.

## 2. Tables

| Table | Label | Parent | Rows on the target instance | Key fields | Populated by |
|---|---|---|---|---|---|
| `cmdb_ci_db_ora_instance` | Oracle Instance | CMDB DB instance class | 0 | `name`, `sid`, `edition`, `version`, `host` > `cmdb_ci_server`, `host_name`, `is_clustered`, `cdb_yn`, `instance_count`, `tcp_port`, `oracle_home`, **`software_install` > `cmdb_sam_sw_install`**, `is_reconciled`, `discovery_source` | Discovery (Oracle patterns) or a third-party payload (IRE). The job **SAM - Software Asset Connections** finds instances with null `software_install`, creates the install and fills the field (class mapped through `cmdb_sam_sw_name_mapping`: Oracle Database Server, Oracle WebLogic Server). Computed: `software_install`, `is_reconciled` |
| `samp_oracle_options` | Oracle Options | none | 0 | `option`, `instance` > `cmdb_ci_appl`, `currently_used`, `detected_usage`, `detected_usage_type`, `first_usage`, `last_usage`, `total_samples`, `sample_interval`, `version`, `licensable`, `software_model` > `cmdb_software_product_model`, `software_model_result`, `license_metric_result`, `product_result`, `is_reconciled`, `unlicensed_option` | Input: discovery/payload (`related` rows of the Oracle instance, `option`, `currently_used`). Computed: model, result links, `is_reconciled`, `unlicensed_option` |
| `samp_oracle_option_set` | Licensable Oracle Options | none | 33 | `oracle_option`, `content_version` | Content (job "Download Software Content: Licensable Oracle Options" + "SAM - Update licensable oracle options"). This is the pick list for the software model field `database_option` |
| `samp_oracle_feature_usage` | Oracle Feature Usage Statistics | none | 0 | `name`, `feature_info`, `detected_usages`, `first/last_usage_date`, `total_samples`, `instance` | GLAS data collection app / pattern feed (not installed here) |
| `samp_oracle_feature_option_mapping` | Oracle Feature Option Mapping | none | 0 | `feature`, `option`, `version` | Content/admin; default option per feature editable (`samp_option_for_feature_inuse`, per docs) |
| `samp_oracle_multitenant_rule` | Oracle Multitenant Rule | none | 4 | `major_version`, `norm_edition`, `min_pdbs`, `max_pdbs` | Content. Rows: 12 enterprise 1-252, 12 standard 1-1, 19 enterprise 3-252, 19 standard 3-3 |
| `samp_price_tier` | Price Tier | none | 7 | `lower_limit`, `upper_limit`, `unit_cost`, `license_metric`, `metric_group`, `active` | Content (Java SE tiers: 1-999 $15, 1,000-2,999 $12, 3,000-9,999 $10.50, 10,000-19,999 $8.25, 20,000-29,999 $6.75, 30,000-39,999 $5.70, 40,000-49,999 $5.25; docs list $6.25 for the 20,000 tier, the instance reads 6.75) |
| `samp_processor_map` / `samp_processor_factor_map` / `samp_processor_definition` | Processor name mapping / Processor factor / Processor definition | none | 71 / 47 / 0 | factor map: `oracle_core_factor`, `microsoft_core_factor`, conditions on processor name, core number, CPU speed, purchase date; definition: `processor_name`, `cpu_core_number`, `cpu_speed`, `core_factor_mapping`, `reported` | Maps and factors are content; definitions are built from discovered CPUs by the platform (`reported` flags unmapped ones). Core factor examples: Core i9 0.5, SPARC T4/T5/Xeon 0.5, IBM Z 1.0 |
| `samp_cloud_host_configuration` | Cloud Host Configuration | none | 20 | `host_type`, `cloud_provider` (class, e.g. `cmdb_ci_azure_datacenter`), `physical_cores`, `available_cores`, `available_vcpu`, `vcpu_core` | Content (Azure dedicated host types) |
| `samp_aws_hyperthreading` | AWS Hyperthreading | none | 0 | `virtual_machine_instance` > `cmdb_ci_vm_instance`, `is_hyperthreading_enabled` | Input (discovery or user) |
| `samp_sw_client_access` | Client Access | none | 0 | `name`, `type`, `count`, `usage`, `software_model`, `database_instance` > `cmdb_ci_db_ora_instance`, `application`, `cloud_database_inst`, `paas`, `source`, `unlicensed_client_access`, result links | User/admin creates (CAL records) or integration. Computed: `unlicensed_client_access`, `is_reconciled`, links |
| `samp_sw_resource_value` | Resource Value | none | 0 | `name`, `software_model`, `units_consumed`, company/department/location/cost center, `unlicensed_consumption`, result links | User creates (Java Employee) |

Results (generic): `samp_license_metric_result`, `samp_product_result`, `samp_software_model_result`, `samp_licenses_required(_by)`, `samp_license_consumption_details` (processor name, processors, cores, CPU count/core count/thread, core factor, CPU speed). There is **no `samp_oracle_*infra*` table**: the "Oracle infrastructure report" (columns: Required by, Database option, Version, Edition, Software model, License metric result, Licenses required, Model ID, CPU manufacturer/type/count/core count/thread, Oracle core factor, CPU speed, Purchased, OS, Socket count) and "Oracle Database deployments per agreement" (Name, Product, Version, Edition, License metric, Agreement type ULA/Generic, Cloud provider, Cloud service type PaaS/IaaS) are reports (`UNVERIFIED` exact source tables), workspace route License usage > Reports.

Software model fields used by Oracle (`cmdb_software_product_model`): `database_option`, `database_option_condition`, `is_option`, `edition`, `inference_option`, `edition_operator`. Separate model and entitlement per database, per option, per pack (doc example: "Oracle Database 12c R1 Enterprise" and "... Partitioning"). The target instance has 5 Oracle sample software models from base data; no Oracle entitlement (`alm_license` metric group Oracle = 0).

## 3. Inputs the reconciliation needs

- Host CI (`cmdb_ci_server` family): `cpu_count`, `cpu_core_count`, `cpu_core_thread`, `cpu_name`/`cpu_manufacturer`/`cpu_speed` (core factor lookup; on the target instance 674 of 937 computers have `cpu_core_count`, only 56 have `cpu_name`), `os`, model with socket count.
- Oracle instance CI related to the host (`Runs on::Runs`, instance child of the server) with `edition` and `version`; install row (created by the Connections job).
- For VMware: `cmdb_ci_vmware_instance` -> `cmdb_ci_esx_server` -> `cmdb_ci_vcenter_cluster` -> `cmdb_ci_vcenter` (`samp_va_dbview_details`). The ITD-WSV infrastructure on the target instance already has vCenter, 3 ESX (2 x 16 cores) and VMs; the cluster class `cmdb_ci_vcenter_cluster` was not counted (the Windows doc notes cluster CIs were seeded as `ITD-WSV-CLUSTER01`; class `UNVERIFIED`).
- For multitenant: PDB count per instance; the 12c/18c/19c rules in `samp_oracle_multitenant_rule` (EE 12c: >1 user PDB needs the Multitenant option; max 252; SE 19: up to 3 PDBs free). How PDB count reaches the platform (CDB/PDB CI fields) is `UNVERIFIED`.
- For options: `samp_oracle_options` rows, normally from the GLAS app; the older pattern route is retained only for instances upgraded from Rome or earlier.
- Not available by remediation for options/packs: "Remove Unallocated Installs" and "Remove Unlicensed Installs".

## 4. Payload shape (docs: "Sample payload for Oracle software install records")

IRE-style JSON to `cmdb_ci_db_ora_instance` with `related` -> `samp_oracle_options` (`option`, `currently_used`), and a server CI (`cmdb_ci_linux_server`: `name`, `ip_address`, `cpu_count`, `os`, `ram`, ...) joined by relation `Runs on::Runs` (parent 0, child 1). Requires `com.snc.samp.ire.datasource.integration` true so the scheduled jobs process third-party data (true on the target instance as of 2026-11-06). Relation direction: the **instance is the parent and the host the child** of `Runs on::Runs`; the reverse is rejected with MISSING_DEPENDENCY. Walked end to end: `reference/flows/SAM_Oracle_stage_ladder.md`.

## 5. Demo-data levers

Builder creates (system context, feed stand-in; or the platform IRE API if used the way a third party would):
1. Physical host CIs with cores/CPU name/model; optional VMware cluster path (reuse ITD-WSV).
2. `cmdb_ci_db_ora_instance` rows with edition/version and host link; `samp_oracle_options` rows if options are to be shown.
3. Software models (Database, option, WebLogic), entitlements with metric group Oracle and NUP or Per Processor, host allocations (UI), client access rows for NUP.
4. Run the existing reconciliation job.

Platform produces: install from instance (Connections job), normalization, core factor, rights required (host), compliance status, SE socket removal candidates, Tuning Pack candidates on non-Enterprise (weekly job), results and publisher page.

Must exist for the feature to show something: Oracle installs (usage criterion), an Oracle entitlement, host cores. Option compliance additionally needs option usage rows plus a model/entitlement per option.

Resolved 2026-11-06 (see the ladder doc): the Connections job converts IRE-sent instances to installs; `cpu_name` for Xeon Gold gives factor 0.5. Open: whether `cpu_name` mapping is needed for factor 0.5 vs default; the exact source of the infrastructure report. All `UNVERIFIED`; a probe needs created records and was not done.
