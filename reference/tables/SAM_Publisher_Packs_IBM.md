# SAM publisher pack for IBM (PVU, RVU, VPC, user-based, Cloud Paks): tables, feeds, reconciliation

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.sn_samp_ibm Active (1.0.0), sn_samp_ibm_lic 6.0.7 (IBM License Compliance for SAM, installed), sn_itam_samp 4.1.7 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Read-only on the target instance plus the public Australia docs. Overview: `SAM_Publisher_Packs_Overview.md`. Red Hat is in the same plugin: see `SAM_Publisher_Packs_Other.md`. `UNVERIFIED` = not read or not run.

## 1. What the pack adds

Metric group IBM (rlwap4): Authorized User, Authorized User Value Unit, Employee User Value Unit, External User Value Unit, Per Device, Per Named User, Per Processor, Per User, Processor Value Unit (PVU), Resource Value Unit (RVU); the IBM License Compliance app adds Events Per Second, Flows Per Minute, Order Lines, RVU Decimal Petabyte Managed (volume/tier metrics, `samp_license_metric_config`). VPC is documented; its group membership on the target instance is `UNVERIFIED`.

Two integration routes feed PVU/RVU/VPC (docs: they are supported **only** with one of these):

| Route | Plugin/app | Property | Data source |
|---|---|---|---|
| ILMT or BigFix Inventory, API v1 (deprecated by IBM, still supported) or v2 (needed for VPC) | `sn_samp_ibm` / `sn_samp_ibm_lic` | `sn_samp_ibm_lic.ilmt_api_version` (V1 on the target instance) | Connection to the ILMT server, scheduled import |
| Authorized SAM Provider under IBM's CVA program (Anglepoint Elevate, Deloitte, EY, KPMG) | IBM License Compliance app (+ Anglepoint IBM Licensing app); Discovery, File-based Discovery, Discovery and Service Mapping Patterns | `com.snc.samp.ibm.use_samp_ibm_licensing` true (false on the target instance) | ASP software discovery catalog + ServiceNow Discovery on VMware, Nutanix, LPAR, public cloud |

All other IBM metrics (Authorized User, UVU, Per Device/User/Named User, Per Processor) reconcile from any discovery source. When both routes could supply installs, the job **SAM - Deduplicate Install Table** keeps the ILMT/BigFix installs by default; the property above flips the preference to ASP.

## 2. Licensing rules (docs)

- **PVU:** PVU per core depends on processor technology (`ibm_pvu_map`, 50 rows on the target instance, content job "IBM PVU Map"; `ilmt_discovered_computer.server_pvu_per_core`). Full capacity vs sub-capacity is a per-device `usage_type` (`samp_ilmt_sw_install.usage_type`, `ilmt_v2_product_usage.usage_type`, both with write ACLs; for ASP, "IBM ASP Integration > Device settings").
- **RVU:** step function on activated cores across the whole product (tiers `samp_ibm_rvu_tier`, 5 rows: 0-2,500 x1.00; 2,501-10,000 x0.80; 10,001-50,000 x0.60; 50,001-150,000 x0.40; 150,001+ x0.20). Reported at product level; if rights are short, no device is licensed.
- **VPC:** cores per VM (sub-capacity) or physical host (full capacity). ILMT supports sub-capacity only; ASP both.
- **Virtualization (ASP only):** VMware vSphere and Nutanix (full capacity = all cores of the ESXi host; sub-capacity = virtual cores of the VMs, capped by host cores, needs a VM manager specified; product installed on both VM and host also licenses the host), IBM LPAR (HMC discovery), public cloud (AWS, Azure, GCP). Inputs on VMware: `cmdb_ci_vcenter_datacenter`, `cmdb_ci_vcenter_cluster`, `cmdb_ci_esx_server`, `cmdb_ci_vmware_instance`; Nutanix: `cmdb_ci_nutanix_vm_instance/cluster/host`. High-water mark per region (Americas, EMEA, APAC; default region property `sn_samp_ibm_lic.default_region`).
- **Cloud Paks:** reconciled as a whole (not per bundled program); bundled-program-to-Cloud-Pak conversion ratios (doc example: 100 rights total).
- **User-based:** Authorized User, UVU tiers: `samp_ibm_authorized_uvu_tier` (3 rows), `samp_ibm_employee_uvu_tier` (10), `samp_ibm_external_uvu_conversion` (10) (fields `tier_level`, `min/max_authorized`, `factor`, `max_uvu_for_level`, `cumulative_uvu_for_level`); all content.

## 3. Tables (rlwap4)

| Table | Label | Parent | Rows | Key fields | Populated by |
|---|---|---|---|---|---|
| `imp_samp_ilmt_computer_system`, `imp_samp_ilmt_sw_instance`, `imp_samp_ilmt_license_usage` | v1 import sets (Computer, ILMT Software Instance, License Consumption) | `sys_import_set_row` | 0 | `u_host_name`, `u_server_cores`, `u_server_processors`, `u_hardware_serial_number`, ... | Scheduled import from ILMT v1 via transform maps "ILMT Computer Identity V1" (target `cmdb_ci_computer` through IRE, `discovery_source` ILMT or BigFix Inventory, `virtual` set), "ILMT Software Instance" (target `samp_ilmt_sw_install`), "ILMT Software License Usage" (updates peaks) |
| `samp_ilmt_sw_install` | IBM Peak Consumption | `cmdb_sam_sw_install` | 0 | `product_install` (self reference), `license_type`, `usage_type` (choice), `full_capacity_peak_value`, `full_capacity_peak_date`, `sub_capacity_peak_value`, `sub_capacity_peak_date`, `software_title_id`, reporting period start/end, `is_latest_usage`, `connection` > `sys_connection` | Import (v1). A usage row with no matching install creates one with version "Not reported" |
| `ilmt_v2_product_usage_staging`, `ilmt_v2_device_usage_staging` | v2 staging | `sys_import_set_row` | 0 | | v2 import (device staging needs ILMT 9.2.24+; not BigFix) |
| `ilmt_v2_product_usage` | ILMT Product Usage | none | 0 | `ilmt_product_id`, `product_display_name`, `license_type`, `usage_type`, `full_cap_hwm_usage/date`, `sub_cap_hwm_usage/date`, `bundle_id/name/type/contribution`, `discovery_model` > `cmdb_sam_sw_discovery_model`, `software_model`, `unlicensed_product`, `is_reconciled`, result links, `ilmt_connection` > `http_connection` | Transform from staging. Computed: `software_model`, `unlicensed_product`, `is_reconciled`, links |
| `ilmt_v2_usage_per_server` | ILMT Product Usage Per Server | none | 0 | `license_usage` > `ilmt_v2_product_usage`, `discovered_computer` > `ilmt_discovered_computer`, `full_cap_hwm_*`, `sub_cap_hwm_*`, `unlicensed_server_usage`, `is_reconciled`, result links | Transform |
| `ilmt_discovered_computer` | Ilmt Discovered Computer | none | 0 | `server_id`, `server_name`, `server_type` (choice), `server_cores`, `server_total_processor`, `server_pvu_per_core`, `server_hw_vendor/model/serial_number`, `server_active_computers`, `computer` > `cmdb_ci_computer`, `ilmt_connection`, `is_latest` | Transform |
| `samp_ilmt_vm` | IBM Virtual Machine | none | 0 | `computer_id`, `computer_system_id`, `ilmt_server`, `parent_id` | Import (VM to host link) |
| `samp_ilmt_connection_health` | Connection Health | none | 0 | `name`, `status`, `information` | Platform: connection health check (invalid serial numbers, timeouts) |
| `ibm_vmware_delta` | VMware Virtual Machine Delta | none | 0 | | Platform (job "Sync IBM Delta Table") |
| `ibm_pvu_map`, tier tables | content | | 50; 3/10/10/5 | | Content |

ASP-route tables (device meta data region/usage type, product classification of IBM components, daily aggregated peak usage, daily high-water mark by device) are in `sn_samp_ibm_lic` and were not enumerated: `UNVERIFIED` names; docs only describe the views. No IBM entitlement (`alm_license` metric group IBM = 0) and 14 IBM sample software models from base data.

## 4. Feed behavior and what can be stood in

- ILMT and ASP are external systems: the weekly import jobs and `SAM - IBM Data Import` are credential-bound (baseline lists IBM Data Import as failing). Do not run.
- The data model is documented, so a builder-side stand-in is conceivable (system-context rows into the import-set or final tables, as script 30 did for installs). This is `UNVERIFIED`: the transform maps use `onStart`/`onComplete` scripts and need an `http_connection`/`sys_connection` record; no create ACLs were listed for these tables except the `usage_type` write ACLs. A probe needs created records and is listed, not done.
- The non-PVU IBM metrics need none of this: IBM installs through the normal install path (Discovery/system context), an IBM entitlement (metric group IBM) and, for user-based metrics, client access records.

## 5. Demo-data levers

| Builder creates | Platform produces |
|---|---|
| IBM installs (e.g. WebSphere family; 14 IBM sample software models exist) from system context; host CIs with cores; entitlement with metric group IBM + a non-PVU metric (Per Processor, Per Device, Authorized User) | normalization, rights consumed, compliance |
| For PVU/RVU/VPC: ILMT or ASP-shaped rows (`UNVERIFIED` stand-in), VMware hosts/VMs (ITD-WSV reusable), entitlement PVU/RVU | PVU per core from `ibm_pvu_map`, tiers from `samp_ibm_rvu_tier`, high-water-mark views, Cloud Pak totals |

Pack shows something when: IBM installs exist (usage criterion), or ILMT/ASP data exists for PVU/RVU/VPC. Without a feed, only the non-PVU metrics are demonstrable.
