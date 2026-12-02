# rlwap2 (Australia Patch 2 DemoHub) — Table Schema Reference

Instance release: Australia patch 5 (glide-australia-02-11-2026__patch5w42-10-09-2026_10-13-2026_1247) | Plugin versions: see `reference/instance-notes/rlwap2_plugin_inventory.md` | Verified: 2026-10-22 (partial; see status). SAM section (sec. 3) table existence checked on rlwap4 (patch 5a) 2026-10-29, see status

**Instance:** `rlwap2.service-now.com`
**Domains covered:** Configuration Management Database (CMDB), Hardware Asset Management (HAM), Software Asset Management (SAM), Cloud Cost Management (CCM)
**Generated:** May 2026 (based on rlwap2 schema dump)

> This is a structural and field-level reference for the four Asset & CMDB domains on this instance. Table inventory was enumerated from `sys_db_object`; field-level detail is provided for the most important tables in each domain. Subclass counts in CMDB are large — only direct `cmdb_ci` subclasses and the most material category prefixes (Cloud, Kubernetes, AWS, Azure, GCP, etc.) are listed here. For any class not listed, query `sys_db_object` directly.

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

> **Status:** the inventory tables and descriptions were generated in May 2026 when the instance was on Patch 2 and have **not** been re-verified in full against patch 5. Re-checked 2026-10-22: `alm_asset` required fields (sec. 6.1, corrected) and that the `sn_cmp_*` and `cmdb_ci_cmp_cloud_account` tables in sec. 4 exist. Everything else is UNVERIFIED. **rlwap4 check, 2026-10-29 (table existence only):** of 202 SAM-related table names in sec. 3 (`samp_*`, `sam_*`, `alm_*`, `cmdb_sam*`, `cmdb_software*`, `sn_sam*`, `ilmt*`), 178 exist on rlwap4 and 24 do not: `samp_demand`, `samp_demand_requirement`, the 14 `samp_eng_app_*` engineering-application tables, `samp_file_map`, `samp_file_name`, `samp_file_set`, `samp_option_for_feature_inuse`, `samp_oracle_option_signals`, `samp_signal_to_option_instance`, `samp_unreported_database_options_usage`. Fields, labels and descriptions were not compared. For rlwap4 use the per-product docs, which carry the verified structure. Sec. 4 (CCM): the tables exist, but the plugin inventory found no `sn_ccm` scope and the population state found no populated cost tables, so do not assume Cloud Cost Management is licensed or populated. There is no EAM section; EAM, per-product deep docs and status are in `reference/tables/README.md`.

---

## Table of Contents

1. [CMDB — Core, Models, Relationships, Locations](#1-cmdb)
2. [Hardware Asset Management (HAM)](#2-ham)
3. [Software Asset Management (SAM)](#3-sam)
4. [Cloud Cost Management (CCM)](#4-ccm)
5. [Cross-Domain Inheritance Map](#5-inheritance)
6. [Key Field Schemas (core tables)](#6-key-schemas)

---

<a id="1-cmdb"></a>

## 1. CMDB — Core, Models, Relationships, Locations

### 1.1 CMDB Core Backbone

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `cmdb` | CMDB | — | Internal root |
| `cmdb_ci` | Configuration Item | `cmdb` | **Root of every CI**. ~700 subclasses. |
| `cmdb_rel_ci` | CI Relationship | — | Edges in the CMDB graph (parent / child / type). |
| `cmdb_rel_type` | CI Relationship Type | `sys_metadata` | Defines relationship types (`Contains::Contained by`, `Connects to::Connected by`, `In Rack::Rack contains`, etc.). |
| `cmdb_rel_type_rule_definitions` | CI Relationship Type Rule Definition | `sys_metadata` | Rules that govern which classes can use which types. |
| `cmdb_rel_attributes` | CI Relation Attributes | — | Per-edge attributes (bandwidth, port info, etc.). |
| `cmdb_rel_filter` | CI Relation Filter | `sys_metadata` | Filters used by topology and CSDM views. |
| `cmdb_rel_asset_ci` | Asset-CI Relationship | — | Links an `alm_asset` to its `cmdb_ci`. |
| `cmdb_rel_asset_ci_type` | Asset-CI Relationship Type | `sys_metadata` | Type definitions for asset↔CI links. |
| `cmdb_rel_user_type` | CI/User Relationship Type | `sys_metadata` | User-to-CI link types. |
| `cmdb_rel_group_type` | CI/Group Relationship Type | `sys_metadata` | Group-to-CI link types. |
| `cmdb_rel_team` | Teams | — | CI ↔ team |
| `cmdb_rel_person` | People Relationship | — | CI ↔ person (assignment) |
| `cmdb_rel_group` | Group Relationship | — | CI ↔ group |
| `cmdb_rel_rollup` | CI Relationship Rollup | `sys_metadata` | Aggregated relationship metrics. |
| `cmdb_rel_type_suggest` | Suggested Relationship | `sys_metadata` | Suggestions surface in the CI relationship UI. |

### 1.2 Models & Inventory

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `cmdb_model` | Product Model | — | Vendor product model (Cisco N9K-9336C-FX2, Dell PE R750, MacBook Pro 15"). The catalog of *what something is*, separate from *what we own*. |
| `cmdb_model_category` | Model Category | — | Hierarchical category (Hardware, Software, Computer, Network Gear, etc.). |
| `cmdb_model_unit` | Unit | — | Unit of measure for model attributes. |
| `cmdb_model_unit_conversion` | Unit Conversion | — | Conversion factors between units. |
| `cmdb_model_part_requirement` | Part Requirement | — | Required components for a model. |
| `cmdb_model_lifecycle` | Model Lifecycle | — | EOL/EOS/refresh windows per model. |
| `cmdb_model_interoperability_type` | CMDB Model Interoperability Type | `sys_metadata` | Cross-model compatibility info. |

### 1.3 cmn_* Supporting Tables (Location, Org, Schedule)

| Table | Label | Purpose |
|---|---|---|
| `cmn_location` | Location | Hierarchical location tree (campus → building → floor → room/rack). Carries lat/long; used by maps. |
| `cmn_location_type` | Address Type | Classification of locations. |
| `cmn_building` | Building | Free-standing building catalog. |
| `cmn_department` | Department | Org hierarchy. |
| `cmn_cost_center` | Cost Center | Financial allocation. |
| `cmn_schedule` | Schedule | Base calendar/schedule. |
| `cmn_schedule_span` | Schedule Entry | Individual schedule windows. |
| `cmn_schedule_condition` | Condition Schedule | Conditional schedule. |
| `cmn_schedule_maintenance` | Maintenance Schedule | Planned maintenance windows. |
| `cmn_schedule_blackout` | Blackout Schedule | Restricted windows. |
| `cmn_other_schedule` | Other Schedule | Other-type schedules. |
| `cmn_user_schedule` | User Schedule | Per-user schedules. |
| `cmn_notif_device` | Notification Device | Email/phone targets. |
| `cmn_notif_group` | Notification Group | Notification groups. |
| `cmn_notif_message` | Notification Messages | Per-event notification payloads. |
| `cmn_skill` | Skill | Worker skill definitions. |
| `cmn_skill_category` | Skill Category | Skill grouping. |
| `cmn_skill_level_type` | Skill Level Type | Skill level definitions. |
| `cmn_rota_roster` | Roster | On-call rosters. |
| `cmn_rota_member` | On-call Member | Roster membership. |
| `cmn_rota_escalation` | Rotation Escalation | Escalation chain. |
| `cmn_rota_escalation_set` | Shift Escalation Set | Set of escalation steps. |
| `cmn_rota_resp_cache` | Shift Response Cache | Cached response calc. |
| `cmn_rota_contact_preference` | Shift Contact Preference | Per-member prefs. |
| `cmn_value_stream` | Value Stream | Business value stream definition. |
| `cmn_value_stream_stage` | Value Stream Stage | Stage in a value stream. |
| `cmn_value_stream_process` | Value Stream Process | Process linkage. |
| `cmn_value_stream_category` | Value Stream Category | Grouping. |
| `cmn_value_stream_capability` | Value Stream Capability | Capability linkage. |
| `cmn_map_page` | Map Page | Map definition. |
| `cmn_map_marker` | Map Page Marker | Marker on a map. |
| `cmn_map_data_item` | Map Data Item | Data overlay. |
| `cmn_map_filter_item` | Map Page Filter Item | Filter for a map page. |
| `cmn_map_marker_icon` | Map Marker Icon | Icon library. |
| `cmn_map_marker_click_action` | Map Marker Click Action | Click handler. |
| `cmn_timeline_page` | Timeline Page | Timeline display config. |
| `cmn_relative_duration` | Relative Duration | Reusable durations. |
| `cmn_context_help` | Help Context | Inline help. |

### 1.4 CMDB CI — Direct subclasses (partial — most material)

These are direct children of `cmdb_ci`. Hundreds of additional subclasses exist beneath these (e.g., `cmdb_ci_server` extends `cmdb_ci_computer` which extends `cmdb_ci_hardware` which extends `cmdb_ci`). Query `sys_db_object?super_class.name=<parent>` to walk the tree.

**Infrastructure / Compute / Network**

| Table | Label |
|---|---|
| `cmdb_ci_appl` | Application |
| `cmdb_ci_business_app` | Business Application |
| `cmdb_ci_business_capability` | Business Capability |
| `cmdb_ci_service` | Service |
| `cmdb_ci_cluster` | Cluster |
| `cmdb_ci_cluster_resource_group` | Cluster Resource Group |
| `cmdb_ci_lpar` | Logical Partition |
| `cmdb_ci_lpar_resource` | LPAR Resource |
| `cmdb_ci_endpoint` | Endpoint |
| `cmdb_ci_ip_device` | IP Device |
| `cmdb_ci_ip_pool` | IP Pool |
| `cmdb_ci_ip_phone` | IP Phone |
| `cmdb_ci_allocated_ip_address` | Allocated IP Address |
| `cmdb_ci_network_adapter` | Network Adapter |
| `cmdb_ci_network_host` | Network Hostname |
| `cmdb_ci_network_circuit` | Network Circuit |
| `cmdb_ci_net_traffic` | Network Traffic |
| `cmdb_ci_port` | Port |
| `cmdb_ci_fc_port` | Fibre Channel Port |
| `cmdb_ci_comm` | Communication Device |
| `cmdb_ci_firewall_manager` | Firewall Manager |
| `cmdb_ci_firewall_sec_policy` | Firewall Security Policy |
| `cmdb_ci_topology` | Topology |
| `cmdb_ci_lb_interface` | Load Balancer Interface |
| `cmdb_ci_lb_pool` | Load Balancer Pool |
| `cmdb_ci_lb_service` | Load Balancer Service |
| `cmdb_ci_lb_vlan` | Load Balancer VLAN |
| `cmdb_ci_lb_a10_partition` | A10 Load Balancer Partition |
| `cmdb_ci_dns_zone` | DNS Zone |
| `cmdb_ci_dns_name` | DNS Name |

**Storage / SAN**

| Table | Label |
|---|---|
| `cmdb_ci_storage_volume` | Storage Volume |
| `cmdb_ci_storage_export` | Storage Export |
| `cmdb_ci_storage_enclosure` | Storage Enclosure |
| `cmdb_ci_storage_fileshare` | Storage File Share |
| `cmdb_ci_storage_processor_pure` | Pure Storage Processor |
| `cmdb_ci_storage_replica` | Storage Replica |
| `cmdb_ci_san_zone` | SAN Zone |
| `cmdb_ci_san_zone_alias` | SAN Zone Alias |
| `cmdb_ci_san_zone_alias_member` | SAN Zone Alias Member |
| `cmdb_ci_vcenter_datastore_disk` | Datastore Disk |
| `cmdb_ci_veritas_disk_group` | Veritas Disk Group |
| `cmdb_ci_rubrik_sla_domain` | Rubrik SLA Domain |
| `cmdb_ci_rubrik_fileset_template` | Rubrik Fileset Template |

**Datacenter / Physical**

| Table | Label |
|---|---|
| `cmdb_ci_computer_room` | Computer Room |
| `cmdb_ci_rack` | Rack (legacy non-container rack) |
| `cmdb_ci_container_rack` | Equipment Rack (containerized, holds slots) |
| `cmdb_ci_container_slot` | Container Slot (RU) |
| `cmdb_ci_crac` | Computer Room AC |
| `cmdb_ci_ups_bypass` | UPS Bypass |
| `cmdb_ci_ups_output` | UPS Output |
| `cmdb_ci_pdu_outlet` | Outlet |
| `cmdb_ci_memory_module` | Memory Module |
| `cmdb_ci_imaging_hardware` | Imaging Hardware |
| `cmdb_ci_display_hardware` | Display Hardware |
| `cmdb_ci_printing_hardware` | Printing Hardware |
| `cmdb_ci_peripheral` | Computer Peripheral |

**Cloud (top-level under cmdb_ci) — see §1.5 for the full Cloud subtree**

| Table | Label |
|---|---|
| `cmdb_ci_cloud_resource_base` | Cloud Resource Base |
| `cmdb_ci_cmp_cloud_account` | Cloud Account |
| `cmdb_ci_cloud_org` | Cloud Organizations |
| `cmdb_ci_cloud_key_pair` | Cloud Key Pair |
| `cmdb_ci_vpc` | Virtual Private Cloud |
| `cmdb_ci_subnet` | Cloud Mgmt Subnet |
| `cmdb_ci_vnet_peering` | Virtual Network Peering |

**Applications / Software**

| Table | Label |
|---|---|
| `cmdb_ci_spkg` | Software (Software Package) |
| `cmdb_ci_custom_application` | Custom Application |
| `cmdb_ci_environment` | Environment |
| `cmdb_ci_db_catalog` | Database Catalog |
| `cmdb_ci_sap_client` | SAP Client |
| `cmdb_ci_sap_abap_software_component` | SAP ABAP Software Component |
| `cmdb_ci_sdlc_component` | SDLC Component |
| `cmdb_ci_os_packages` | Package |
| `cmdb_ci_batch_job` | Batch Job |
| `cmdb_ci_deployment_component` | Deployment Component |

**API / Integration**

| Table | Label |
|---|---|
| `cmdb_ci_api` | API |
| `cmdb_ci_api_consumer_subscription` | API Consumer Subscription |
| `cmdb_ci_api_product_bundle` | API Product Bundle |

**Container / Image (non-Kubernetes top-level)**

| Table | Label |
|---|---|
| `cmdb_ci_container_repository` | Container Repository |
| `cmdb_ci_oslv_image_tag` | Operating-system-level Virtualization Image Tag |

**Telecom / Network Inventory (under cmdb_ci)**

| Table | Label |
|---|---|
| `cmdb_ci_wireless_sector` | Wireless Sector |
| `cmdb_ci_sim_card` | SIM Card |
| `cmdb_ci_drs_vm_config` | DRS VM Config |
| `cmdb_ci_vcenter_cluster_drs_rule` | VMWare vCenter Cluster DRS Rule |
| `cmdb_ci_vcenter_host_group` | VMware vCenter Host Group |
| `cmdb_ci_vcenter_vm_group` | VMware vCenter VM Group |
| `dscy_net_base` | Network Infrastructure Item (extends cmdb_ci) |

**Config & Automation**

| Table | Label |
|---|---|
| `cmdb_ci_config_entity` | Config Entity |
| `cmdb_ci_alias` | Alias |
| `cmdb_ci_print_queue` | Print Queue |
| `cmdb_ci_group` | Group |
| `sn_cfg_ansible_organization` | Ansible Tower Organization |
| `sn_cfg_ansible_group` | Ansible Tower Group |
| `sn_cfg_ansible_host` | Ansible Tower Host |
| `sn_cfg_ansible_host_credential` | Ansible Tower Host Credential |
| `sn_cfg_ansible_inventory` | Ansible Tower Inventory |
| `sn_cfg_chef_server_role` | Chef Role |
| `sn_cfg_chef_server_runlist` | Runlist |
| `sn_cfg_chef_server_cookbook_recipe` | Recipe |
| `sn_cmp_stack` | Stack (CMP) |
| `sn_cmp_cfg_installable` | Config Installable |
| `sn_cmp_cfg_installable_param` | Installable Parameter |
| `sn_cmp_terraform_tf_config_file` | Configuration Template |
| `sa_storage_paths` | File System To Storage Path |

**Hardware (under cmdb_ci_hardware)**

| Table | Label |
|---|---|
| `cmdb_ci_oracle_glas_base` (`cmdb_ci_ora_lms`) | Oracle GLAS Base Class |
| `cmdb_ci_cim_profile` | CIM Profiles |

### 1.5 Cloud-class subtree

Cloud CIs are split between the **`cmdb_ci_vm_object`** lineage (cloud resources that live "inside" an account) and the **`cmdb_ci_app_server` / `cmdb_ci_appl` / direct `cmdb_ci`** lineages depending on the resource shape.

**Generic Cloud (multi-provider)**

| Table | Label | Parent |
|---|---|---|
| `cmdb_ci_cloud_resource_base` | Cloud Resource Base | `cmdb_ci` |
| `cmdb_ci_cmp_cloud_account` | Cloud Account | `cmdb_ci` |
| `cmdb_ci_cloud_org` | Cloud Organizations | `cmdb_ci` |
| `cmdb_ci_cloud_account_group` | Cloud Account Group | — |
| `cmdb_ci_cloud_host` | Cloud Host | `cmdb_ci_virtualization_server` |
| `cmdb_ci_cloud_appserver` | Cloud App Server | `cmdb_ci_app_server` |
| `cmdb_ci_cloud_database` | Cloud DataBase | `cmdb_ci_db_instance` |
| `cmdb_ci_cloud_authentication` | Cloud Authentication | `cmdb_ci_appl` |
| `cmdb_ci_cloud_function` | Cloud Function | `cmdb_ci_appl` |
| `cmdb_ci_cloud_gateway` | Cloud Gateway | `cmdb_ci_appl` |
| `cmdb_ci_cloud_directory` | Cloud Directory | `cmdb_ci_directory_server` |
| `cmdb_ci_cloud_storage_account` | Cloud Storage Account | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_file_share` | Cloud File Share | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_object_service` | Cloud Object Service | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_queue_service` | Cloud Queue Service | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_topic` | Cloud Topic | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_subnet` | Cloud Subnet | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_ip_address` | Cloud IP Address | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_public_ipaddress` | Cloud Public IP Address | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_load_balancer` | Cloud Load Balancer | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_lb_ipaddress` | Cloud LB IPAddress | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_monitor_alarm` | Cloud Monitor Alarm | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_monitor_notification` | Cloud Monitor Notification | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_service_account` | Cloud Service Account | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_node_pool` | Cloud Node Pool | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_location_group` | Cloud Location Group | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_system_management_agent` | Cloud System Management Agent | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_ecs_cluster` | AWS Cloud ECS Cluster | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_ecs_service` | AWS Cloud ECS Service | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_ecs_task` | AWS Cloud ECS Task | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_ecs_task_definition` | AWS Cloud ECS TaskDefinition | `cmdb_ci_vm_object` |
| `cmdb_ci_cloud_openstack_endpoint` | OpenStack Endpoint | `cmdb_ci_vm_object` |

**AWS-specific**

| Table | Label | Parent |
|---|---|---|
| `cmdb_ci_aws_api_gateway` | AWS API Gateway | `cmdb_ci_api_gateway` |
| `cmdb_ci_aws_bedrock_ai_agent` | AWS Bedrock AI Agent | `cmdb_ci_function_ai` |
| `cmdb_ci_aws_cloudformation_stack` | AWS CloudFormation Stack | `cmdb_ci_vm_object` |
| `cmdb_ci_aws_kinesis` | AWS Kinesis (base) | — |
| `cmdb_ci_aws_kinesis_firehose` | AWS Kinesis Firehose | `cmdb_ci_aws_kinesis` |
| `cmdb_ci_aws_kinesis_video` | AWS Kinesis Video | `cmdb_ci_aws_kinesis` |
| `cmdb_ci_aws_kinesis_data_analytics` | AWS Kinesis Data Analytics | `cmdb_ci_aws_kinesis` |
| `cmdb_ci_aws_redshift` | Amazon Redshift | `cmdb_ci_cloud_database` |
| `cmdb_ci_aws_s3_endpoint` | AWS S3 Endpoint | `cmdb_ci_endpoint` |
| `cmdb_ci_aws_org_unit` | AWS Organizational Unit | `cmdb_ci_cloud_account_group` |

**Azure-specific**

| Table | Label | Parent |
|---|---|---|
| `cmdb_ci_azure_subscription` | Azure Subscription | `cmdb_ci_vm_object` |
| `cmdb_ci_azure_management_group` | Azure Management Group | `cmdb_ci_cloud_account_group` |
| `cmdb_ci_azure_ai_foundry` | Azure AI Foundry | `cmdb_ci_vm_object` |
| `cmdb_ci_azure_ai_project` | Azure AI Project | `cmdb_ci_vm_object` |
| `cmdb_ci_azure_api_mgmt` | Azure API Management | `cmdb_ci_api_gateway` |

**GCP-specific**

| Table | Label | Parent |
|---|---|---|
| `cmdb_ci_gcp_project` | Google Organization Project | `cmdb_ci_vm_object` |

**Kubernetes**

| Table | Label | Parent |
|---|---|---|
| `cmdb_ci_kubernetes_component` | Kubernetes Component (base) | — |
| `cmdb_ci_kubernetes_workload` | Kubernetes Workload (base) | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_cluster` | Kubernetes Cluster | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_cluster_role` | Kubernetes Cluster Role | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_cluster_role_binding` | Kubernetes Cluster Role Binding | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_node` | Kubernetes Node | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_node_pool` | Kubernetes Node Pool | `cmdb_ci_cloud_node_pool` |
| `cmdb_ci_kubernetes_pod` | Kubernetes Pod | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_ingress` | Kubernetes Ingress | `cmdb_ci_kubernetes_component` |
| `cmdb_ci_kubernetes_deployment` | Kubernetes Deployment | `cmdb_ci_kubernetes_workload` |
| `cmdb_ci_kubernetes_replicaset` | Kubernetes ReplicaSet | `cmdb_ci_kubernetes_workload` |
| `cmdb_ci_kubernetes_statefulset` | Kubernetes StatefulSet | `cmdb_ci_kubernetes_workload` |
| `cmdb_ci_kubernetes_daemonset` | Kubernetes DaemonSet | `cmdb_ci_kubernetes_workload` |
| `cmdb_ci_kubernetes_job` | Kubernetes Job | `cmdb_ci_kubernetes_workload` |
| `cmdb_ci_kubernetes_cronjob` | Kubernetes Cronjob | `cmdb_ci_kubernetes_workload` |

### 1.6 Software CMDB tables

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `cmdb_software_product_model` | Software Model | `cmdb_model` | Normalized software product model used in SAM reconciliation. See §3 for SAM coupling. |
| `cmdb_sw_component_model` | System Component Model | `cmdb_model` | Component-level model. |
| `cmdb_software_component_model` | Software Component Model | `cmdb_sw_component_model` | Software component model. |
| `cmdb_software_instance` | Software Instance | — | Discovered software install (legacy). |
| `cmdb_sam_sw_install` | Software Installation | — | SAM-managed software install record (key reconciliation input). |
| `cmdb_sam_sw_usage` | Software Usage | — | Per-install usage telemetry. |
| `cmdb_sam_sw_name_mapping` | Software Installation Name Mapping | — | Map discovered names → canonical product. |
| `cmdb_sam_sw_discovery_model` | Software Discovery Model | — | Discovery rule output. |
| `cmdb_sw_component_install` | Software component install | — | Component install instance. |
| `cmdb_sw_license_calculation` | Software License Calculation | — | License calc strategy/method per software model. |

---

<a id="2-ham"></a>

## 2. Hardware Asset Management (HAM)

HAM in this instance combines the core **`alm_*` asset tables** (parent: `alm_asset`) with the **`sn_hamp_*` HAM Pro tables** (refresh, audits, RMAs, disposal, ZTR).

### 2.1 Core asset tables (`alm_*`)

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `alm_asset` | Asset | — | **Root of all assets**. Carries financials, lifecycle, ownership; pairs 1:1 with a `cmdb_ci`. |
| `alm_hardware` | Hardware | `alm_asset` | Hardware-specific subset (laptops, servers, network gear). Adds mobile-device fields (IMEI, carrier, enrollment). |
| `alm_license` | Software Entitlement | `alm_asset` | Software license/entitlement. See `alm_license_Table_Reference.md` for full schema. |
| `alm_consumable` | Consumable | `alm_asset` | Consumable inventory (cables, batteries). |
| `alm_facility` | Facility | `alm_asset` | Facility asset. |
| `alm_bundle` | Bundle | `alm_asset` | Multi-asset bundles. |
| `alm_pallet` | Pallet | `alm_asset` | Pallet for receiving/transfer. |
| `alm_information_asset` | Information Asset | `alm_asset` | Non-physical information assets (DNS, certs, AI artifacts). |
| `alm_information_dns_asset` | Information DNS Asset | `alm_information_asset` | DNS-specific information asset. |
| `alm_ai_digital_asset` | AI Digital Asset | `alm_information_asset` | AI artifact base. |
| `alm_ai_dataset_digital_asset` | AI Dataset Digital Asset | `alm_ai_digital_asset` | Datasets. |
| `alm_ai_model_digital_asset` | AI Model Digital Asset | `alm_ai_digital_asset` | Model weights. |
| `alm_ai_prompt_digital_asset` | AI Prompt Digital Asset | `alm_ai_digital_asset` | Prompts. |
| `alm_ai_system_digital_asset` | AI System Digital Asset | `alm_ai_digital_asset` | Full AI systems. |
| `alm_mcp_digital_asset` | MCP Digital Asset | `alm_ai_digital_asset` | MCP integrations. |

### 2.2 Entitlement / Allocation (asset-side)

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `alm_entitlement` | License Entitlement | — | License entitlement carrier (for non-`alm_license`-style entitlements). |
| `alm_entitlement_user` | User Allocations | `alm_entitlement` | Per-user rights. |
| `alm_entitlement_asset` | Device Allocations | `alm_entitlement` | Per-device rights. |
| `alm_entitlement_group` | Group Allocations | — | Group-level allocations. |
| `alm_licenses_assigned` | Assigned Allocations | — | All assignments roll-up. |

### 2.3 Stockroom & Logistics

| Table | Label | Purpose |
|---|---|---|
| `alm_stockroom` | Stockroom | Physical stock location. |
| `alm_stockroom_type` | Stockroom Type | Stockroom classification. |
| `alm_user_stockroom` | Default Stockroom | Per-user default. |
| `alm_m2m_stockroom_model` | Stockroom Model | Models supported per stockroom. |
| `alm_stock_rule` | Stock Rule | Reorder rules. |
| `alm_transfer_order` | Transfer Order | Move between stockrooms. |
| `alm_transfer_order_line` | Transfer Order Line | Line item on TO. |
| `alm_transfer_order_line_task` | Transfer Order Line Task | Fulfillment task. |
| `alm_transfer_order_line_subtask` | Transfer Order Line Subtask | Subtask. |

### 2.4 HAM Pro (`sn_hamp_*`) — Refresh, RMA, Disposal, Audit, ZTR

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `sn_hamp_configuration` | Hardware Asset Configuration | — | HAM module config. |
| `sn_hamp_lifecycle_definition` | Hardware Lifecycle Definition | — | Per-model lifecycle (refresh windows). |
| `sn_hamp_apx_lifecycle_definition` | Approximated Lifecycle Definition | `sn_hamp_lifecycle_definition` | Inferred lifecycle. |
| `sn_hamp_manage_hw_library` | Manage Hardware Library | — | Library mgmt module. |
| `sn_hamp_hw_product_model` | Hardware Model Library | — | Vendor model catalog (HAM-side). |
| `sn_hamp_custom_hw_prod_model` | Custom Hardware Model Library | `sn_hamp_hw_product_model` | Customer-defined models. |
| `sn_hamp_hw_product` | Hardware Product | — | Vendor product. |
| `sn_hamp_custom_hw_product` | Custom Hardware Product | `sn_hamp_hw_product` | Custom product. |
| `sn_hamp_hw_manufacturer` | Hardware Manufacturer | — | Manufacturer catalog. |
| `sn_hamp_custom_hw_manufacturer` | Custom Hardware Manufacturer | `sn_hamp_hw_manufacturer` | Custom mfr. |
| `sn_hamp_hw_device_type` | Device Type | — | Device classification. |
| `sn_hamp_custom_hw_device_type` | Custom Device Type | `sn_hamp_hw_device_type` | Custom device class. |
| `sn_hamp_resource_category` | HAM Resource Category | — | Category taxonomy. |
| `sn_hamp_hw_normalization_map` | Hardware Normalization Map | — | Map discovered → canonical model. |
| `sn_hamp_model_ctg_norm_summary` | Model Category Normalization Summary | — | Normalization metrics. |
| **Refresh** | | | |
| `sn_hamp_hw_refresh_line` | Hardware Asset Refresh Line | — | Refresh line item. |
| `sn_hamp_hw_refresh_line_task` | Refresh Line Tasks | `asset_task` | Per-line fulfillment task. |
| **Zero Touch Refresh (ZTR)** | | | |
| `sn_hamp_ztr_request` | Zero Touch Refresh Request | `task` | ZTR top-level request. |
| `sn_hamp_ztr_task` | Zero Touch Refresh Task | `task` | ZTR work item. |
| `sn_hamp_zero_touch_request_task` | Zero touch request task | — | ZTR linked task. |
| `sn_hamp_ztr_refresh_model` | Zero Touch Refresh Model | — | Refresh model definition. |
| `sn_hamp_m2m_ztr_replacement_model` | Replacement Models | — | Replacement model mapping. |
| **RMA / Repair** | | | |
| `sn_hamp_rma_request` | RMA Request | — | Return-merchandise-authorization. |
| `sn_hamp_rma_request_line` | RMA Request Line | — | RMA line item. |
| `sn_hamp_asset_rma_task` | Asset RMA Task | `asset_task` | RMA work task. |
| `sn_hamp_loaner_asset_order` | Loaner Asset Order | `task` | Loaner request. |
| `sn_hamp_loaner_asset_task` | Loaner Asset Task | `asset_task` | Loaner work item. |
| **Disposal** | | | |
| `sn_hamp_hardware_disposal` | Hardware Disposal Order | — | Disposal order. |
| `sn_hamp_hw_asset_disposal_task` | Hardware Disposal Tasks | `task` | Disposal work item. |
| `sn_hamp_m2m_hw_asset_disposal` | Planned Assets | — | Assets planned for disposal. |
| **Reclamation** | | | |
| `sn_hamp_asset_reclaim_line` | Hardware Asset Reclamation Line | — | Reclaim line item. |
| `sn_hamp_asset_reclaim_task` | Hardware Asset Reclamation Task | `asset_task` | Reclaim task. |
| **Audit** | | | |
| `sn_hamp_asset_audit` | Asset Audits | — | Audit definition. |
| `sn_hamp_content_audit` | HAM Content Audit | `asset_content_audit` | Library content audit. |
| `sn_hamp_m2m_audit_asset` | Audits to Scanned Assets | — | Audit ↔ asset linkage. |
| **Contracts & Catalog** | | | |
| `sn_hamp_contract_asset_task` | Contract Asset Task | `asset_task` | Contract-driven asset task. |
| `sn_hamp_catalog_item_rrp_mapping` | Catalog item mapping | — | Catalog ↔ refresh request product. |
| **Integrations** | | | |
| `sn_hamp_provider_int_profile` | Provider Integration Profile | — | External provider config. |
| `sn_hamp_provider_task_mapping` | Provider task mapping | — | Provider ↔ task mapping. |
| `sn_hamp_import_file` | HAMP Import File | — | Import file tracking. |
| `sn_hamp_import_template` | Import Staging | `sys_import_set_row` | Staging row. |
| **Maturity / Success Tracking** | | | |
| `sn_hamp_maturity_content` | HAM Maturity Content | `maturity_content` | Maturity model content. |
| `sn_hamp_maturity_item` | HAM Maturity Item | `maturity_item` | Maturity item. |
| `sn_hamp_success_goal` | HAM Success Goal | `success_goal` | KPI goal. |
| `sn_hamp_success_activity` | HAM Success Activity | `success_activity` | Activity tracking. |

---

<a id="3-sam"></a>

## 3. Software Asset Management (SAM)

SAM is the largest domain on this instance with **~200 `samp_*` tables** plus the **`alm_license` entitlement table** and the **`cmdb_software_*` / `cmdb_sam_*` CMDB-side software tables**.

### 3.1 Core SAM tables — Publishers, Products, Models

| Table | Label | Purpose |
|---|---|---|
| `samp_sw_publisher` | Software publisher | Vendor (Microsoft, Adobe, Oracle). |
| `samp_custom_sw_publisher` | Custom Software Publisher | Customer-defined publisher. |
| `samp_sw_product` | Software Product | Product (Office, AutoCAD). |
| `samp_custom_sw_product` | Custom Software Product | Custom product. |
| `samp_sw_product_definition` | Software Product Definition | Content-library product definition (PPN). |
| `samp_sw_subscription_product_definition` | Subscription Product Definition | Subscription product definition. |
| `samp_sw_custom_subscription_product_definition` | Custom Subscription Product Definition | Custom subscription definition. |
| `samp_sw_product_classification` | UNSPSC Classification | Industry-standard classification. |
| `samp_sw_product_rel_parent_child` | Software Product Parent-Child Relationship | Suite/component hierarchy. |
| `samp_sw_package` | Software Package | Packaging. |
| `samp_sw_o365_profile` | Office 365 Profile | M365 SKU profile. |

### 3.2 License Metrics & Entitlement Rules

| Table | Label | Purpose |
|---|---|---|
| `samp_sw_license_metric` | License Metric | Per-Device, Per-User, PVU, Per-Core, etc. |
| `samp_sw_license_metric_custom` | Custom License Metric | Custom metric. |
| `samp_sw_metric_group` | Metric Group | Microsoft, Oracle, IBM, SAP, Common metric groupings. |
| `samp_sw_metric_attribute` | Metric Attributes | Custom attributes feeding metrics. |
| `samp_sw_ent_consumption_rule` | Entitlement Consumption Rule | How rights are consumed. |
| `samp_consumption_rule` | Consumption Rule | Consumption logic. |
| `samp_processor_factor_map` | Processor factor | CPU factor maps. |
| `samp_processor_map` | Processor Name Mapping | Discovered → canonical processor. |
| `samp_named_user_type` | Named User Type | Named-user license categories. |
| `samp_custom_named_user_type` | Custom Named User Type | Custom NU type. |
| `samp_named_user_type_has_role` | Named User Type Role | Role mapping per NU type. |
| `samp_named_user_type_has_transactions` | Named User Type Transactions | Transactions for NU. |
| `samp_downgrade_model` | Downgrade Rights | Downgrade-rights map. |
| `samp_dmap_downgrade_model` | Downgrade Rights | (variant) |
| `samp_sw_downgrade_model` | Downgrade Rights | (variant) |
| `samp_downgrade_model_result` | Downgrades | Applied downgrade output. |
| `samp_upgraded_entitlement` | Upgrade Entitlement | Upgrade rights records. |
| `samp_upgrade_history` | Upgrade History | History of upgrades. |

### 3.3 Subscriptions (M365 / SaaS)

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `samp_sw_subscription` | Software Subscription | — | Discovered per-user subscription. |
| `samp_sso_subscription` | SSO Subscription | `samp_sw_subscription` | SSO-sourced subscription. |
| `samp_sw_subscription_integration` | Subscription Integration | — | Integration definition. |
| `samp_sw_custom_subscription_integration` | Custom Subscription Integration | `samp_sw_subscription_integration` | Custom integration. |
| `samp_publisher_integration_map` | Publisher Integration Map | — | Maps publisher to integration. |
| `samp_unrec_publisher_integration_map` | Unrecognized Publisher Integration Map | — | Unrecognized records bucket. |
| `samp_sw_subscription_user_excl_rule` | Subscription User Exclusion Rule | — | Exclude users from reconciliation. |
| `samp_sw_subscription_id_excl_rule` | Subscription Identifier Exclusion Rule | — | Exclude subscription IDs. |
| `samp_sw_unrecognized_subscription_identifier` | Unrecognized Subscription Identifier | — | Unmapped IDs. |
| `samp_purchased_subscription_details` | Purchased Subscription Details | — | What was bought. |
| `samp_sso_application` | SSO Application | — | SSO app catalog. |
| `samp_sso_application_role` | SSO Application Role | — | SSO role mapping. |
| `samp_sso_group_m2m_sw_model` | SSO Group Software Model Mapping | — | Group→model mapping. |
| `samp_sw_o365_usage_report` | Office 365 Usage Report | — | M365 usage telemetry. |
| `samp_m365_apps_usage_report` | Microsoft 365 Apps Usage Report | — | M365 app-level usage. |

### 3.4 Reconciliation & Results

| Table | Label | Purpose |
|---|---|---|
| `samp_reconciliation_result` | Reconciliation Result | Per-run output (start/end, status, progress). |
| `samp_recon_progress_summary` | Reconciliation Progress Summary | Progress aggregator. |
| `samp_recon_progress_details` | Reconciliation Progress Details | Per-step details. |
| `samp_recon_aggregate_timing` | Reconciliation Aggregate Timing | Run timing. |
| `samp_recon_parameters` | Reconciliation parameters | Run params. |
| `samp_publisher_result` | Publisher Result | Publisher-level position. |
| `samp_product_result` | Product Result | Product-level position. |
| `samp_software_model_result` | Software Model Result | Model-level position. |
| `samp_license_metric_result` | License Metric Result *(referenced)* | Metric calc result. |
| `samp_lmr_consumption_result` | License Consumption Breakdown | Breakdown per LMR. |
| `samp_remediation_result` | Rights Needed By | Rights gap output. |
| `samp_entitlement_result` | Rights Used By | Who's consuming rights. |
| `samp_concurrent_license_consumption` | Concurrent License Consumption | Concurrent-use calc. |
| `samp_user_device_license_consumption` | User Device License Consumption | Per user/device. |
| `samp_license_consumption_details` | License Consumption Details | Detailed consumption. |
| `samp_licenses_owned` | Licenses Owned | Owned rights snapshot. |
| `samp_licenses_required_by` | Licenses Required By | Required-rights summary. |
| `samp_lrb_to_entities` | Licenses Required By Entities | Required-by per entity. |

### 3.5 Reconciliation Groups & Filters

| Table | Label | Purpose |
|---|---|---|
| `samp_group` | Reconciliation Group | Recon group (e.g., per legal entity). |
| `samp_custom_group` | Custom Group | Custom group. |
| `samp_group_filter` | Group Filter | Filter inside a group. |
| `samp_m2m_candidate_ci` | Configuration Items | M2M between group and CIs. |
| `samp_m2m_candidate_install` | Software Installations | M2M between group and installs. |
| `samp_m2m_rule_product` | Software Product | M2M between rule and product. |
| `samp_m2m_entitlements` | Entitlement Allocation | M2M between user/device and entitlement. |
| `samp_m2m_entitlement_history` | Entitlement History | Historical M2M. |
| `samp_m2m_related_entitlement` | Related Entitlement | Linked entitlements. |
| `samp_m2m_suite_entitlement_def` | Suite Definition | Suite definition M2M. |
| `samp_m2m_sw_eol_req_install` | Software EOL Request Installation | EOL request linkage. |
| `samp_m2m_alm_license_import` | Entitlements | Imported alm_license linkage. |

### 3.6 SaaS / Cloud SAM

| Table | Label | Purpose |
|---|---|---|
| `samp_saas_license_options` | Subscription Licensing Preference | SaaS licensing pref. |
| `samp_saas_feature_usage` | SaaS Feature Usage Details | Feature-level SaaS usage. |
| `samp_aggregated_saas_spend` | Aggregated SaaS Spend And Usage | Spend aggregation. |
| `samp_subscription_usage_summary` | Subscription Usage Summary | Per-sub usage. |
| `samp_user_resolution_rule_log` | User Resolution Rule Log | User-matching rule log. |
| `samp_cloud_host_configuration` | Cloud Host Configuration | Cloud-host config for SAM. |
| `samp_onprem_to_cloud_settings` | Cloud Cost Simulator Settings | Cloud cost simulator. |
| `samp_onprem_to_cloud_recomndtn` | On-prem Cloud Recommendation | Migration recs. |
| `samp_onprem_to_cloud_storage` | On-prem Cloud Storage Recommendation | Storage migration recs. |
| `samp_pinned_user_publisher` | Pinned User Publisher | Pinned users in SaaS view. |
| `samp_user_pinned_publisher` | User Pinned Publisher | User pinning records. |

### 3.7 Publisher-specific intelligence

**Microsoft / Office 365 / SQL Server**

| Table | Label | Purpose |
|---|---|---|
| `samp_ms_optimization_report` | Microsoft Core License Optimization Report | Core-license optimization. |
| `samp_ms_optimization_internal` | Microsoft Optimization (Internal) | Internal opt records. |
| `samp_ms_infra_lic_report` | Microsoft infrastructure license consumption report | Infrastructure consumption. |
| `samp_mssql_component_mapping` | MSSQL Component Mapping | SQL component map. |
| `samp_win_sql_infra_report` | Windows and SQL Server infrastructure report | Windows+SQL report. |

**IBM**

| Table | Label | Purpose |
|---|---|---|
| `samp_ilmt_connection_health` | Connection Health | ILMT integration health. |
| `samp_ilmt_sw_install` | IBM Peak Consumption | ILMT install / peak. |
| `samp_ilmt_vm` | IBM Virtual Machine | ILMT VM. |
| `samp_ibm_external_uvu_conversion` | IBM External UVUs Conversion | UVU conversion. |
| `samp_ibm_employee_uvu_tier` | IBM Employee UVUs tiers | Employee tier. |
| `samp_ibm_rvu_tier` | IBM RVU tier | RVU tier. |

**Oracle**

| Table | Label | Purpose |
|---|---|---|
| `samp_oracle_multitenant_rule` | Oracle Multitenant Rule | CDB/PDB rule. |
| `samp_oracle_option_set` | Licensable Oracle Options | Licensable option set. |
| `samp_oracle_feature_usage` | Oracle Feature Usage Statistics | Feature usage. |
| `samp_oracle_option_signals` | Signal for oracle option | Signals enabled. |
| `samp_unreported_database_options_usage` | Unreported Database Options Usage | Unreported options. |
| `samp_option_for_feature_inuse` | Default option for feature in use | Default option. |
| `samp_signal_to_option_instance` | Signals enabled for instance | Per-instance signals. |
| `samp_install_consumption_nodes` | Install Consumption Nodes | Consumption nodes. |

**SAP**

| Table | Label | Purpose |
|---|---|---|
| `samp_sap_sw_client_access` | SAP Engine Usage | SAP engine usage. |
| `samp_sap_user_has_role` | SAP User Roles | Role assignments. |
| `samp_sap_user_active_transactions` | SAP User Active Transactions | Per-user transactions. |
| `samp_sap_user_activity` | SAP User Activity | User activity. |
| `samp_sap_license_metric` | SAP License Metric | SAP metric. |
| `samp_sap_license_metric_measurement` | SAP License Metric Measurement | Measurement records. |
| `samp_sap_client` | SAP Client | SAP client def. |
| `samp_sap_role` | SAP Roles | SAP roles. |
| `samp_sap_system_user` | SAP System User | System user record. |
| `samp_sap_document_type` | SAP Document Type | Doc-type catalog. |
| `samp_sap_usmm_rule` | SAP USMM Rules | USMM rules. |

**Red Hat / VMware / Citrix / Engineering apps**

| Table | Label | Purpose |
|---|---|---|
| `samp_license_optimization_summary` | Red Hat Socket-Pair License Optimization Report | RH optimization. |
| `samp_vmware_license_key` | VMware Discovered License Key | VMware key. |
| `samp_vmware_license_key_usage` | VMware Discovered License Key Consumption | VMware key usage. |
| `samp_citrix_application_m2m_delivery_group` | Published Application to Delivery Group | Citrix mapping. |
| `samp_citrix_app_m2m_app_grp` | Published Application to Application Group | Citrix mapping. |
| `samp_citrix_app_grp_m2m_user_adgroup` | Application Groups Access | Citrix app-group access. |
| `samp_citrix_delivery_group_m2m_user_adgroup` | Delivery Groups Access | Citrix delivery-group access. |
| `samp_citrix_adgroup_m2m_user` | ADGroup Member | Citrix AD group members. |
| `samp_citrix_delivery_group` | Delivery Group | Citrix delivery group. |
| `samp_citrix_machine` | Citrix Machine | Citrix machine. |
| `samp_eng_app_usage` | Engineering Application Usage | Eng-app usage. |
| `samp_eng_app_concurrent_usage` | Engineering Application Concurrent Usage | Concurrent usage. |
| `samp_eng_app_cloud_usage` | Engineering Application Cloud Usage | Cloud usage. |
| `samp_eng_app_cloud_conc_usage` | Engineering Application Cloud Concurrent Usage | Cloud concurrent. |
| `samp_eng_app_usage_by_country` | Engineering Application Usage By Country | Geo usage. |
| `samp_eng_app_usage_summary` | Engineering Application Usage Summary | Aggregated. |
| `samp_eng_app_product_usage` | Engineering Application Product Usages | Product usage. |
| `samp_eng_app_product_process` | Engineering Application Product Process | Product process. |
| `samp_eng_app_named_user` | Engineering Application Named User | Named user. |
| `samp_eng_app_user_group` | Engineering Application User Group | User group. |
| `samp_eng_app_license` | Engineering Application License | License records. |
| `samp_eng_app_denial` | Engineering Application Denial | Denial records. |
| `samp_eng_app_cloud_denial` | Engineering Application Cloud Denial | Cloud denial. |
| `samp_eng_app_last_activity` | Engineering Application Last Activity | Last activity. |
| `samp_eng_app_utilization_user_ratio` | Engineering Application Utilization and User Ratio | Ratio. |

### 3.8 Normalization, Discovery, Content

| Table | Label | Purpose |
|---|---|---|
| `samp_content_version` | Content Version | SAM Content Library version. |
| `samp_manage_software_library` | Manage Software Library | Library management. |
| `samp_discovered_user` | Discovered User | Discovered user record. |
| `samp_disc_norm_mapping` | Discovered to Normalized Mapping | Discovery → normalized map. |
| `samp_pattern_normalization_client_rule` | Pattern Normalization Rule | Client norm rule. |
| `samp_regex_normalization_rule` | Regex Normalization Rule | Regex norm rule. |
| `samp_normalization_suggestion` | Normalization Suggestion | Suggested normalizations. |
| `samp_software_model_suggestion` | Software Model Suggestion | Suggested models. |
| `samp_product_map` | Product Map | Product mapping. |
| `samp_custom_product_map` | Custom Product Map | Custom product map. |
| `samp_package_map` | Package Map | Package map. |
| `samp_file_map` | File Map | File-based map. |
| `samp_file_name` | File Name | File name records. |
| `samp_file_set` | File Set | File set records. |
| `samp_wide_net_map` | Wide Net Map | Wide-net product map. |
| `samp_wide_net_pattern` | Wide Net Pattern | Wide-net patterns. |
| `samp_custom_sw_product_mapping` | Custom Software Product Mapping | Custom mapping. |
| `samp_sw_install_normalization_rate` | Software Installs Normalization Rates | Normalization metrics. |
| `samp_sw_part_number_suggestion` | Part number suggestion | PPN suggestion. |
| `samp_publisher_app_instance` | Publisher Application Instance | Publisher app instance. |

### 3.9 Reclamation / EOL / Lifecycle

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `samp_sw_reclamation_candidate` | Removal Candidate | `task` | Reclaim candidate. |
| `samp_sw_reclamation_rule` | Reclamation Rule | — | Reclaim rules. |
| `samp_asset_reclaim_line` | Software Asset Reclamation Line | — | Reclaim line item. |
| `samp_sw_rc_assgn_m2m_subscrptn` | Subscription To Assign | — | Reclaim → assign. |
| `samp_sw_rc_m2m_subscription` | Subscription To Reclaim | — | Sub-to-reclaim map. |
| `samp_sw_eol_task` | Software EOL Task | `task` | EOL task. |
| `samp_sw_eol_request` | Software EOL Request | `task` | EOL request. |

### 3.10 Reporting & Workbench

| Table | Label | Purpose |
|---|---|---|
| `samp_workbench_report` | SAM Workbench Report | Workbench output. |
| `samp_license_position_report` | License Position Report | License position. |
| `samp_elp_grouping_report` | Effective License Position Report | ELP grouping. |
| `samp_sp_publisher_pack_utilization` | SAM Publisher Pack Utilization | Pack utilization. |
| `samp_sp_apps_and_plugins` | Sam apps and plugins | Apps/plugins listing. |
| `samp_sp_value_builder` | Software value builder task content | Value builder. |
| `samp_sp_vb_task` | SAM Value Builder Task | Value builder task. |
| `samp_ws_activity_center_items` | SAM Workspace Activity Center Items | Activity center. |
| `samp_demand` | Software Asset Demand | Demand record. |
| `samp_demand_requirement` | Demand Requirement | Demand requirement. |
| `samp_scan_finding_m2m_product` | Scan Finding Impacted Software Product | Scan → product link. |
| `samp_unlicensed_reason` | Unlicensed reason | Unlicensed flag reason. |

### 3.11 Misc SAM tables

| Table | Label | Purpose |
|---|---|---|
| `samp_configuration` | Software Asset Configuration | SAM module config. |
| `samp_job_log` | Software Asset Job Result | Job log. |
| `samp_explanation_template` | Explanation Template | Compliance explanation. |
| `samp_sw_license_key` | License Key | Structured license keys. |
| `samp_sw_resource_value` | Resource Value | Resource value tracking. |
| `samp_sw_eccn_map` | Software ECCN Mapping | Export compliance. |
| `samp_sw_client_access` | Client Access | CAL records. |
| `samp_sw_client_access_breakdown` | Client Access Breakdown | CAL breakdown. |
| `samp_sw_client_access_breakdown_user` | Client Access User Breakdown | User breakdown. |
| `samp_sw_client_access_breakdown_device` | Client Access Device Breakdown | Device breakdown. |
| `samp_sw_usage_breakdown` | Software Usage Breakdown | Usage breakdown. |
| `samp_sw_usage_2016_breakdown` | Software Usage 2016 Breakdown | Legacy usage. |
| `samp_usage_under_management` | SAM usage under management | UUM. |
| `samp_product_install_stats` | Product install stats | Install stats. |
| `samp_language` | Language | Lang catalog. |
| `samp_price_tier` | Price Tier | Pricing tier. |
| `samp_custom_price_list` | Custom Price List | Custom price list. |
| `samp_custom_product_process` | Custom Product Process | Custom process. |
| `samp_maturity_content` | SAM Maturity Content | Maturity content. |
| `samp_maturity_item` | SAM Maturity Item | Maturity item. |
| `samp_import_custom_column` | Custom Columns | Custom import column. |
| `samp_entitlement_import` | Entitlement Import Error | Import error tracking. |

---

<a id="4-ccm"></a>

## 4. Cloud Cost Management (CCM)

Cloud Cost Management on this instance lives in the **`sn_cmp_*` (Cloud Management Platform)** namespace, which is broader than pure cost — it also covers provisioning, blueprints, policies, and Terraform integration. Cost-specific tables are highlighted.

### 4.1 Cost & Billing Core (cost-focused)

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_cost_rsrc` | Cloud Cost Resource | Per-resource cost line item (links to a `cmdb_ci`). |
| `sn_cmp_cost_monthly` | Cloud Cost Report Monthly | Monthly cost rollup. |
| `sn_cmp_cost_driver` | Cost Driver | Cost driver definition. |
| `sn_cmp_cost_import_map` | Cost Import Map | Map import columns to internal fields. |
| `sn_cmp_billing_csv_to_db_map` | Billing CSV to DB Map | CSV → DB column mapping. |
| `sn_cmp_billing_acct_mapping` | Cloud Billing Account Mapping | Billing-account ↔ cloud-account mapping. |
| `sn_cmp_billing_schedule` | Billing Schedule | Scheduled billing imports. |
| `sn_cmp_billing_job_log` | Billing Job Log | Billing-job execution log. |
| `sn_cmp_price_discovery` | Price discovery | Price-discovery request. |
| `sn_cmp_price_discovery_request` | Price discovery Request | Discovery request. |
| `sn_cmp_price_discovery_property` | Price Discovery Property | Discovery property. |
| `sn_cmp_price_attribute_mapping` | Price Attribute mapping | Attribute mapping. |
| `sn_cmp_pricing_resource_offer` | Pricing Resource Offer | Resource offer catalog. |
| `sn_cmp_conversion_unit` | Conversion Unit | Currency / unit conversion. |
| `sn_cmp_usage_category` | Cloud Usage Category | Usage-category taxonomy. |
| `sn_cmp_usage_profile` | Cloud Usage Profile | Per-profile usage. |

### 4.2 Budgets & Quotas

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_budget` | Budget Configuration | Per-group budget (group/user limits, period). |
| `sn_cmp_budget_default` | Default Budget | Default budget config. |
| `sn_cmp_budget_notification` | Budget Notification | Notification on threshold. |
| `sn_cmp_user_budget_consumption` | User Budget Consumption | Per-user consumption tracking. |
| `sn_cmp_quota_definition` | Quota Definition | Quota type. |
| `sn_cmp_quota_association` | Quota Configuration | Quota assoc. |
| `sn_cmp_quota_default` | Default Quota | Default quota. |
| `sn_cmp_quota_reserved` | Quota Reserved | Reserved quota. |
| `sn_cmp_quota_consumed` | Quota Consumed | Consumption. |
| `sn_cmp_ca_assc_dc_quota_type` | Datacenter Capacity | DC capacity. |
| `sn_cmp_ca_assc_datacenter` | Associated Datacenter | Associated DC. |
| `sn_cmp_ca_ldc_res_card_map` | Cloud Account Resource Card Map | Card mapping. |
| `sn_cmp_dc_capacity_type` | Capacity Type | Capacity-type lookup. |
| `sn_cmp_dc_cap_quota_type` | DC Capablity Quota Mappings | DC capability ↔ quota. |

### 4.3 Cloud Accounts & Stacks (CI-bridge)

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `cmdb_ci_cmp_cloud_account` | Cloud Account | `cmdb_ci` | The cloud account CI carries Cloud Account financial linkage. |
| `sn_cmp_stack` | Stack | `cmdb_ci` | Provisioned stack instance. |
| `sn_cmp_stack_item` | Stack Items | — | Items within a stack. |
| `sn_cmp_cfg_installable` | Config Installable | `cmdb_ci` | Installable config item. |
| `sn_cmp_cfg_installable_param` | Installable Parameter | `cmdb_ci` | Parameter on installable. |

### 4.4 Tags & Resource Identification

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_tag_name` | Tag Definition | Tag name catalog. |
| `sn_cmp_tag_value` | Tag Value | Tag value. |
| `sn_cmp_tag_value_set` | Tag Value Set | Set of tag values. |
| `sn_cmp_rsrc_tag_history` | Resource Tag History | Tag history. |

### 4.5 Resource Catalog & Operations

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_resource_type_operation` | Cloud Resource Type Operation | Per-resource-type operations. |
| `sn_cmp_resource_pool` | Resource Pool | Resource pool definition. |
| `sn_cmp_rp_filter` | Resource Pool Filter | Pool filter. |
| `sn_cmp_rsrc_opr_cat_item` | Resource Operation Catalog Item | Catalog item for resource ops. |
| `sn_cmp_operation_cat_item_mapping` | Resource Operation Catalog Item Mapping | Op → catalog mapping. |
| `sn_cmp_scheduled_operation` | Scheduled Operations | Scheduled ops. |
| `sn_cmp_template_operation` | Template Operation | Template-level op. |
| `sn_cmp_template_type_operation` | Template Type Operation | Type-level op. |
| `sn_cmp_rt_rb_m2m` | Cloud Resource Type Resource Block M2M | RT ↔ RB. |

### 4.6 Blueprints & Templates (provisioning)

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_bp_blueprint` | Blueprint | Top-level provisioning blueprint. |
| `sn_cmp_bp_blueprint_provision_param` | Blueprint Provisioning Parameter | Per-blueprint param. |
| `sn_cmp_bp_stage` | Blueprint Stage | Blueprint stage. |
| `sn_cmp_bp_stage_model` | Blueprint Stage Model | Stage model. |
| `sn_cmp_bp_stage_op` | Blueprint Stage Operation | Per-stage op. |
| `sn_cmp_bp_stage_resource` | Blueprint Stage Resource | Per-stage resource. |
| `sn_cmp_bp_stage_resource_dep` | Stage Resource Deployment | Deployment record. |
| `sn_cmp_bp_stage_resource_op` | Operation | Per-resource op. |
| `sn_cmp_bp_stage_res_op_attr` | Operation Attribute | Op attribute. |
| `sn_cmp_bp_stage_res_op_graph` | Stage Resource Operation Graph | Op graph. |
| `sn_cmp_bp_to_variableset` | Variable Set for blue print | Variable set link. |
| `sn_cmp_bp_action` | Action | Blueprint action. |
| `sn_cmp_bp_event` | Event | Blueprint event. |
| `sn_cmp_bp_rule` | Rule | Blueprint rule. |
| `sn_cmp_bp_condition` | Condition | Blueprint condition. |
| `sn_cmp_bp_category` | Category | Blueprint category. |
| `sn_cmp_bp_cat_assoc` | Blueprint Catalog Association | Catalog assoc. |
| `sn_cmp_bp_cat_item` | Cloud Catalog Item | Catalog item. |
| `sn_cmp_bp_cloud_service` | Cloud Service | Cloud service. |
| `sn_cmp_bp_operation` | Operation | BP-level operation. |
| `sn_cmp_bp_operation_workflow` | Operation Workflow | Op workflow. |
| `sn_cmp_bp_osprofile_mapping` | Cloud Script OS Profile Mapping | OS profile map. |
| `sn_cmp_cloud_template` | ServiceNow Cloud Templates | Cloud template. |
| `sn_cmp_cloud_template_type` | Cloud Template Type | Type. |
| `sn_cmp_cloud_template_format` | ServiceNow Cloud Template Format | Format. |
| `sn_cmp_cloud_template_version` | ServiceNow Cloud Template Versions | Version. |
| `sn_cmp_cloud_template_version_param` | Template Version Parameters | Version param. |
| `sn_cmp_provider_cloud_template` | Provider Cloud Template Mapping | Provider mapping. |
| `sn_cmp_template_to_bp` | ServiceNow Cloud Templates To Blueprints | Template → BP. |
| `sn_cmp_application_template` | Application Template | App template. |
| `sn_cmp_application_template_parameter` | Application Template Parameter | App template param. |

### 4.7 Profiles (OS, App, Schedule, Volume, Scaling)

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `sn_cmp_profile_base` | Profile Base | `sys_metadata` | Profile base class. |
| `sn_cmp_os_profile` | OS Profile | `sn_cmp_profile_base` | OS profile. |
| `sn_cmp_os_profile_mapping` | OS Profile Mapping | `sys_metadata` | OS mapping. |
| `sn_cmp_os_type` | Operating System Type | — | OS type. |
| `sn_cmp_application_profile` | Application Profile | `sn_cmp_profile_base` | App profile. |
| `sn_cmp_app_profile_mapping` | Application Profile Mapping | — | App profile map. |
| `sn_cmp_schedule_profile` | Schedule Profile | `sn_cmp_profile_base` | Schedule profile. |
| `sn_cmp_notification_profile` | Notification Profile | `sn_cmp_profile_base` | Notification profile. |
| `sn_cmp_volume_profile` | Volume Profile | `sn_cmp_profile_base` | Volume profile. |
| `sn_cmp_volume_profile_mapping` | Storage Volume Profile Mapping | `sys_metadata` | Volume map. |
| `sn_cmp_scaling_policy_profile` | Scaling Policy Profile | `sn_cmp_profile_base` | Scaling profile. |
| `sn_cmp_sa_policy_template` | Scaling Policy Template | — | Scaling template. |
| `sn_cmp_sa_pol_step_adjstmnt` | Scaling Policy Template | — | Step adjustment. |
| `sn_cmp_sa_policy_alarm` | Scaling Policy Alarm | — | Scaling alarm. |
| `sn_cmp_sa_policy_trgt_trk` | Scaling Policy Target Tracking | — | Target tracking. |
| `sn_cmp_sa_scale_notification` | Auto Scaling Notification | — | Notification record. |
| `sn_cmp_sa_scale_notifiy_type` | Auto Scaling Notification Type | — | Notification type. |
| `sn_cmp_sa_notif_prof_mapping` | Scaling Notification Mapping | `sys_metadata` | Notif mapping. |
| `sn_cmp_sa_pol_profile_mapping` | Scaling Policy Profile Mapping | `sys_metadata` | Policy → profile. |
| `sn_cmp_com_profile_mapping` | Compute Profile Mapping | `sys_metadata` | Compute profile map. |
| `sn_cmp_sec_grp_profile_mapping` | Compute Security Group Profile Mapping | `sys_metadata` | SG profile map. |
| `sn_cmp_sec_grp_rule_template` | Compute Security Group Rule Template | — | SG rule template. |

### 4.8 Policy Engine

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_pol_policy` | Policy | Policy definition. |
| `sn_cmp_pol_policy_group` | Policy Group | Policy group. |
| `sn_cmp_pol_policy_trigger` | Policy Trigger | Trigger config. |
| `sn_cmp_pol_rule` | Policy Rule | Rule. |
| `sn_cmp_pol_action_type` | Policy Action Types | Action type. |
| `sn_cmp_pol_action_attributes` | Policy Rule Action Attributes | Action attribute. |
| `sn_cmp_pol_action_script` | Policy Rule Action Script | Script action. |
| `sn_cmp_pol_action_script_cat` | Action Script Category | Script category. |
| `sn_cmp_pol_condition` | Policy Rule Condition | Condition. |
| `sn_cmp_pol_condition_type` | Policy Condition Type | Condition type. |
| `sn_cmp_pol_execution` | Policy Execution | Execution result. |
| `sn_cmp_pol_execution_action` | Policy Execution Actions | Per-action result. |
| `sn_cmp_pol_template` | Policy Script Template | Script template. |

### 4.9 Resource Blocks (RB) — Cloud APIs

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_rb_resourceblock` | ResourceBlock | API resource block (provisioning primitive). |
| `sn_cmp_rb_resourceinterface` | ResourceInterface | Interface contract. |
| `sn_cmp_rb_resourcescript` | Resource Script | Script. |
| `sn_cmp_rb_resourcehost` | Resource Host | Host. |
| `sn_cmp_rb_op_signature` | OperationSignature | Op signature. |
| `sn_cmp_rb_op_type` | Operation Type | Op type. |
| `sn_cmp_rb_op_param` | OperationParameter | Op param. |
| `sn_cmp_rb_op_impl` | Operation Implementation | Op implementation. |
| `sn_cmp_rb_op_impl_step` | Operation Step | Op step. |
| `sn_cmp_rb_op_impl_param` | Operation Parameter | Step param. |
| `sn_cmp_rb_op_cat_map` | Resource operation catalog mapping | Op → catalog. |
| `sn_cmp_rb_step_translator` | Step Response Processor | Response processor. |
| `sn_cmp_rb_rbscript_container` | Response Processor Container | Container. |
| `sn_cmp_rb_keyvalue` | Key Value | KV. |
| `sn_cmp_rb_keyvalue_mapping` | KeyValue Mapping | KV map. |
| `sn_cmp_rb_ep_mapping` | Endpoint Mapping | Endpoint map. |
| `sn_cmp_rb_endpoint_mapping` | Endpoint Operation Mapping | Op-level endpoint map. |
| `sn_cmp_rb_binding` | Resource Binding | Resource binding. |
| `sn_cmp_rb_dc_capacity_type` | Supported DC Capacity Types | DC capability. |
| `sn_cmp_rb_producttype` | ProductType | Product type. |
| `sn_cmp_rb_guest_interface` | Resource Guest Interface | Guest interface. |
| `sn_cmp_rb_ci_status` | Resource Instance Status | Resource status. |
| `sn_cmp_rb_prov_resp_map` | Provider Response Processor Mapping | Provider response map. |

### 4.10 Terraform / IaC Integration

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_terraform_tf_provider` | Terraform | TF provider. |
| `sn_cmp_terraform_tf_config_file` | Configuration Template | TF config file CI. |
| `sn_cmp_terraform_tf_config_file_history` | Configuration Template History | TF config history. |
| `sn_cmp_terraform_tf_ldc_mapping` | Terraform Datacenter Mapping | TF ↔ DC. |
| `sn_cmp_terraform_tf_task` | Terraform Catalog Item Task | TF task. |
| `sn_cmp_terraform_tfe_plan` | Terraform Enterprise Plan | TFE plan. |
| `sn_cmp_terraform_tfe_apply` | Terraform Enterprise Apply | TFE apply. |
| `sn_cmp_terraform_tfe_variable` | Terraform Enterprise Workspace Variable | TFE workspace var. |
| `sn_cmp_terraform_credential_mapping` | Credential Mapping | TF cred mapping. |
| `sn_cmp_terraform_provider_scheduler` | IaC Discovery Schedulers | Scheduled IaC discovery. |
| `sn_cmp_terraform_provider_sc_status` | Config Management Schedule Discovery Status | Discovery status. |

### 4.11 Orchestration & Order Lifecycle

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_order` | Cloud Orchestration | Top-level order. |
| `sn_cmp_order_step_status` | Cloud Orchestration Step | Per-step status. |
| `sn_cmp_order_step_graph_edge` | Order Step Graph | Graph edges. |
| `sn_cmp_order_resource_graph` | Cloud Orchestration Resource Graph | Resource graph. |
| `sn_cmp_order_step_result_chunk` | Order Step Result Chunk | Step result. |
| `sn_cmp_cloud_trail` | Cloud Orchestration Trail | Order trail. |
| `sn_cmp_cloud_trail_step` | Cloud Orchestration Trail Step | Trail step. |
| `sn_cmp_event_trail` | Event Trail | Event-level trail. |
| `sn_cmp_flow_result` | Flow Result | Flow output. |
| `sn_cmp_deployment_run` | Deployment Run | Deployment run. |
| `sn_cmp_dep_item_run_info` | Deployment Item Run Information | Per-item run. |
| `sn_cmp_cloud_event` | Cloud Event | Event record. |
| `sn_cmp_cloud_event_handler` | Cloud Event Handler | Event handler. |

### 4.12 Credentials & Security

| Table | Label | Parent | Purpose |
|---|---|---|---|
| `sn_cmp_ssh_credentials` | CMP SSH Key Pair | `discovery_credentials` | SSH key pair. |
| `sn_cmp_node_credentials` | CMP Node Credential | `discovery_credentials` | Node cred. |
| `sn_cmp_vm_node_user_creds` | VM Node Credentials | — | VM user cred. |
| `sn_cmp_vm_node_mgmt_creds` | VM Node Mgmt Credentials | — | Mgmt cred. |
| `sn_cmp_infoblox_credentials` | Infoblox Credentials | `discovery_credentials` | Infoblox cred. |
| `sn_cmp_infoblox_server` | Infoblox | `sn_cmp_wl_cfg_ipam_provider` | Infoblox IPAM provider. |
| `sn_cmp_prov_cred_mapping` | Provider Credential Mapping | `sys_metadata` | Provider ↔ cred. |
| `sn_cmp_permission` | Cloud Management Permission | — | Permission record. |
| `sn_cmp_permission_target_type` | CMP Permission Target Type | `sys_metadata` | Target type. |
| `sn_cmp_sp_dstatus_mapping` | Credential Discovery Status | — | Discovery status. |

### 4.13 Misc CCM tables

| Table | Label | Purpose |
|---|---|---|
| `sn_cmp_pack` | CMP Pack | Pack catalog. |
| `sn_cmp_pack_version` | Pack Version | Version. |
| `sn_cmp_pack_item` | Pack Item | Item in a pack. |
| `sn_cmp_pack_dependency` | Pack Dependency | Dependency. |
| `sn_cmp_preference` | CMP Preference | User pref. |
| `sn_cmp_variable` | Cloud Variable | `item_option_new` |
| `sn_cmp_grid_definition` | Grid Definition | Grid def. |
| `sn_cmp_grid_detail` | Grid Detail | Grid detail. |
| `sn_cmp_datasource` | Datasource | Datasource. |
| `sn_cmp_response_mapping` | Response Mapping | Response mapping. |
| `sn_cmp_response_value_mapping` | Response Value Mapping | Value mapping. |
| `sn_cmp_response_value_map_key` | Response Value Mapping Key | Mapping key. |
| `sn_cmp_invocation_template` | Invocation Template | Invocation template. |
| `sn_cmp_workload_provider_type` | Workload Config Provider Type | Provider type. |
| `sn_cmp_wl_prov_prop` | Workload Provider Properties | Workload props. |
| `sn_cmp_instance_type` | Instance Type | Instance-type catalog. |
| `sn_cmp_aws_instance_type` | AWS Instance Type | AWS instance type. |
| `sn_cmp_ip_pool_ip_address` | Pool IP Address | Pool IP. |
| `sn_cmp_ci_attributes_mapping` | Attributes Mapping | Attribute mapping. |
| `sn_cmp_ci_attribute_mapping` | Attribute Mapping | Attribute mapping. |
| `sn_cmp_ci_related_data_handler` | CI Related Data Handler | Related data handler. |
| `sn_cmp_node_count` | CPG Node Count | Node count. |
| `sn_cmp_cloudformation_resource` | AWS CloudFormation Stack Resource | CFN resource. |
| `sn_cmp_arm_deployment_operation` | Azure Deployment Operation | ARM op. |
| `sn_cmp_arm_operation_resource` | Azure Deployment Operation Resource | ARM resource. |
| `sn_cmp_azure_alert_configuration` | Azure Alert Configuration | Azure alert. |
| `sn_cmp_resource_changes_payload_info` | Resource Changes Payload Info | Change payload. |
| `sn_cmp_manual_service_blacklister` | Manual Service Exclusion Lister | Exclusion lister. |
| `sn_cmp_var_filter_param_map` | Pool Filter Mapping | Pool filter. |

---

<a id="5-inheritance"></a>

## 5. Cross-Domain Inheritance Map

### How CMDB, HAM, and SAM connect

```
cmdb_ci (root)
│
├── cmdb_ci_hardware (the physical/virtual things)
│     ↳ paired 1:1 with alm_hardware via the asset field
│
├── cmdb_ci_spkg (software package CI)
│
├── cmdb_ci_cmp_cloud_account (cloud accounts) ──┐
├── sn_cmp_stack (provisioned stacks)            │  used by CCM
├── sn_cmp_cfg_installable                       ┘

alm_asset (root of asset side)
│   ↳ paired 1:1 with cmdb_ci via the ci field (and cmdb_rel_asset_ci)
│
├── alm_hardware  (HAM)
├── alm_license  (SAM entitlement — see alm_license_Table_Reference.md)
├── alm_consumable
├── alm_facility
├── alm_bundle
└── alm_information_asset (and AI digital-asset descendants)

cmdb_model (product catalog)
│
├── cmdb_software_product_model  (SAM normalized software model)
│     ↳ referenced by alm_license.software_model
│     ↳ referenced by cmdb_sam_sw_install.software_model
│     ↳ referenced by samp_sw_subscription.software_model
│
└── (hardware models — Cisco N9K, Dell PE R750, etc.)
```

### SAM reconciliation data flow

```
Discovery (probe) → cmdb_sam_sw_install ──┐
SaaS integration  → samp_sw_subscription  │
                                          │
                                          ▼
                              samp_reconciliation_result
                                          │
                          ┌───────────────┼───────────────┐
                          ▼               ▼               ▼
                samp_publisher_result  samp_product_result  samp_software_model_result
                                          │
                                          ▼
                              samp_license_metric_result
                                          ▲
                                          │
                                  alm_license.license_metric
                                          │
                                          ▲
                                  alm_license  (entitlement / "rights owned")
```

### CCM cost data flow

```
Cloud Bill (CSV / API) → sn_cmp_billing_csv_to_db_map → sn_cmp_cost_rsrc
                                                              │
                                                              ▼
                                                       sn_cmp_cost_monthly
                                                              │
                                                              ▼
                                                       sn_cmp_user_budget_consumption
                                                              ▲
                                                              │
                                                     sn_cmp_budget  (limits)
```

---

<a id="6-key-schemas"></a>

## 6. Key Field Schemas (core tables)

### 6.1 `alm_asset` (root asset)

Sourced from cached schema (use `SN-Get-Table-Schema` against rlwap2 for full field list).

- **Required (dictionary-level, verified 2026-10-22):** `model_category`, `model`, `quantity`. `alm_asset` is a root table and has no `name` column (`name` exists only on `cmdb`, not mandatory); the label field is `display_name`.
- **Common:** `active`, `sys_created_on`, `sys_updated_on`, `sys_created_by`, `sys_updated_by`
- **Inherited by all other `alm_*` asset tables**: financial (`cost`, `purchase_date`, `warranty_expiration`, `depreciation`), lifecycle (`install_status`, `substatus`, `state`, `retirement_date`), ownership (`assigned_to`, `owned_by`, `managed_by`, `company`, `department`, `cost_center`), location (`location`, `stockroom`), and procurement (`po_number`, `invoice_number`, `purchase_order`).

### 6.2 `alm_hardware` (HAM extension of `alm_asset`)

Adds mobile / enrollment / refresh fields on top of `alm_asset`:

| Field | Type | Purpose |
|---|---|---|
| `imei` | string | Mobile device IMEI. |
| `phone_number` | string | SIM phone number. |
| `carrier` | reference (`core_company`) | Mobile carrier. |
| `mac_address` | string | (deprecated; use CI MAC) |
| `enrollment_id` | string | MDM enrollment ID. |
| `enrollment_name` | string | Enrollment name. |
| `enrollment_date` | date | Enrolled on. |
| `enrollment_state` | string | Current MDM state. |
| `last_enrolled` | date | Last enrollment event. |
| `pre_enrollment_id` | string | Pre-enroll ID. |
| `onboarding_status` | choice | MDM onboarding status. |
| `device_activated` | string | Activation flag. |
| `platform` | string | Device platform. |
| `ownership` | string | Corporate / BYOD / etc. |
| `service_contract` | reference (`ast_contract`) | Contract linked to the device. |
| `eligible_for_refresh` | boolean (read-only) | Refresh eligibility flag (set by HAM logic). |
| `upgrade_eligible_date` | date | When refresh becomes eligible. |
| `risk_score` | string (read-only) | Calculated failure-risk score. |

### 6.3 `alm_license` (SAM entitlement)

Detailed schema is documented in `alm_license_Table_Reference.md` — same field set on this instance. 7 mandatory fields: `software_model`, `purchased_rights`, `product_type`, `license_metric`, `model_category`, `model`, `quantity`.

### 6.4 `cmdb_software_product_model` (SAM normalized software model)

Key fields:

| Field | Type | Purpose |
|---|---|---|
| `product` | reference (`samp_sw_product`) — **mandatory** | Normalized product. |
| `version`, `major_version`, `minor_version`, `review_version`, `build_version` | string | Version components. |
| `edition` | string | Edition (Enterprise, Pro, Standard). |
| `language` | reference (`samp_language`) | Language. |
| `platform`, `platform_operator` | string | Platform + condition operator. |
| `license_type` | reference (`cmdb_sw_license_calculation`) | License-calc strategy. |
| `sw_product_type` | string | Product type. |
| `named_user_type` | reference (`samp_named_user_type`) | NU type. |
| `sap_license_metric` | reference (`samp_sap_license_metric`) | SAP metric (when applicable). |
| `application_model` | reference (`cmdb_application_product_model`) | Linked app model. |
| `software_category` | string | Category. |
| `inference`, `inference_number`, `inference_option` | integer/string | Inference behavior in reconciliation. |
| `is_option`, `is_relevant` | boolean | Option/relevance flags. |
| `single` | string | Single vs multi license. |
| `max_users`, `min_users`, `max_sockets` | string | Capacity caps. |
| `ga_release_date`, `end_of_life_date` | date | Lifecycle dates. |
| `install_count` | integer (read-only) | Aggregated install count. |
| `install_condition`, `subscription_condition`, `database_option_condition` | conditions | Encoded conditions. |
| `database_option` | reference (`samp_oracle_option_set`) | Oracle option. |
| `next_version` | reference (self) | Successor version. |
| `apply_to_subscriptions`, `track`, `blacklisted`, `license_under_management`, `auto_generate_client_access_for_allocations`, `missing_downgrade_rights`, `missing_entitlements` | boolean | Workflow toggles. |
| `usage_summary` | reference (`samp_subscription_usage_summary`) | Aggregated usage. |
| `consumption_summary` | reference (`sam_saas_consumption_summary`) | SaaS consumption summary. |
| `rights` | integer | Rights count. |
| `threshold` | integer | Threshold trigger. |
| `unit_of_consumption` | string | Unit. |
| `title`, `id`, `serial_number` | string | Identifiers. |
| `condition_name`, `version_operator`, `edition_operator`, `language_operator` | string | Match-operator names. |
| `created_source` | string (read-only) | Origin. |
| `discovery_map` | reference (`samp_sw_entitlement_definition`) | Discovery map. |
| `rank`, `downgrade_rank` | integer | Ranking. |
| `allow_content_updates`, `lifecycles_generated`, `license_all_installs_accessed_by_clients` | boolean | Behavior flags. |
| `work_notes` | journal | Notes. |

### 6.5 `cmdb_sam_sw_install` (SAM-managed software installation)

| Field | Type | Purpose |
|---|---|---|
| `installed_on` | reference (`cmdb_ci`) | Host CI. |
| `software_model` | reference (`cmdb_software_product_model`) — read-only | Minimum viable software model. |
| `software_model_result` | reference (`samp_software_model_result`) — read-only | Reconciliation output. |
| `software_model_source` | string — read-only | How model was determined. |
| `norm_product` | reference (`samp_sw_product`) | Normalized product. |
| `norm_publisher` | reference (`core_company`) | Normalized publisher. |
| `publisher` | string | Discovered publisher (free-text). |
| `display_name`, `normalized_display_name` | string | Display names. |
| `version`, `revision`, `edition` | string | Version data. |
| `install_date` | datetime | Installed on. |
| `install_location` | string | Install path. |
| `last_used`, `last_scanned` | date | Usage data. |
| `foreground`, `background` | duration | Foreground / background time. |
| `instance_key`, `primary_key`, `prod_id`, `serial_number` | string | Identifiers. |
| `uninstall_string` | string | MSI uninstall string. |
| `discovery_source`, `discovery_model` | string/reference | Source. |
| `entitlement` | reference (`alm_entitlement`) | Allocated entitlement. |
| `inferred_suite`, `inferred_suite_product`, `inferred_suite_level` | reference / integer | Suite inference. |
| `primary_install` | reference (self) | Primary install for duplicates. |
| `is_allocated`, `is_reconciled`, `is_classified`, `unlicensed_install`, `allocation_needed`, `active`, `deduplicated`, `created_by_application_pattern`, `omit_from_suites`, `inference_calculated` | boolean | Workflow flags. |
| `reconciliation_state` | integer (read-only) | Reconciliation state. |
| `cloud_provider`, `cloud_host_type`, `cloud_license_type`, `cloud_license_type_source`, `cloud_service_type` | string | Cloud SaaS license context. |
| `sccm_timestamp`, `sccm_group_id` | datetime/string | SCCM provenance. |

### 6.6 `samp_sw_subscription` (SaaS subscription user record)

| Field | Type | Purpose |
|---|---|---|
| `discovered_user` | reference (`samp_discovered_user`) — **mandatory, read-only** | Discovered user. |
| `user` | reference (`sys_user`) | Resolved sys_user. |
| `user_principal_name`, `external_user_id`, `instance_name` | string | External identifiers. |
| `assigned_software` | reference (`cmdb_software_product_model`) | Assigned software. |
| `assigned_software_identifier` | string | Identifier. |
| `licensable_software_model` | reference (`cmdb_software_product_model`) | Licensable model. |
| `licensable_software_model_source` | string — read-only | Source. |
| `software_model` | reference (`cmdb_software_product_model`) | Resolved model. |
| `inferred_suite`, `inferred_suite_product`, `inferred_suite_level` | reference/integer | Suite inference. |
| `publisher` | reference (`core_company`) — read-only | Publisher. |
| `product` | reference (`samp_sw_product`) — read-only | Resolved product. |
| `subscription_identifier`, `subscription_profile` | string/reference | Identifiers. |
| `subscription_integration` | reference (`samp_sw_subscription_integration`) — read-only | Originating integration. |
| `state`, `version`, `edition`, `role` | string | Subscription attributes. |
| `last_activity`, `external_created`, `inactive_days` | date / datetime / integer | Activity metadata. |
| `windows`, `mac`, `ios`, `android`, `windows_mobile` | integer | Per-platform download counts. |
| `is_allocated`, `is_reconciled`, `allocation_needed`, `unlicensed_subscription`, `stale_license`, `active` | boolean | Workflow flags. |
| `reconciliation_state` | integer (read-only) | Reconciliation state. |
| `business_cost` | currency (read-only) | Cost. |
| `source`, `user_source`, `sourced_from_integration` | string/choice | Provenance. |
| `software_model_result`, `license_metric_result`, `product_result` | reference | Reconciliation outputs. |
| `display_name`, `number_of_installs` | string/integer | Display + install count. |
| `custom_properties` | simple_name_values | Custom fields. |

### 6.7 `samp_reconciliation_result` (reconciliation run)

| Field | Type | Purpose |
|---|---|---|
| `number` | string (read-only) | Run number. |
| `group`, `subgroup` | reference (`samp_group`) | Group / subgroup. |
| `publisher` | glide_list | Publishers covered. |
| `mode` | integer | Run mode. |
| `status` | string | Run status. |
| `progress`, `progress_ux`, `progress_step` | various | Progress data. |
| `current_processed`, `total` | integer | Progress counters. |
| `last_reconciled` | datetime | When run completed. |
| `recon_progress_summary` | reference (`samp_recon_progress_summary`) | Progress summary linkage. |

### 6.8 `cmdb_ci_cmp_cloud_account` (Cloud Account CI)

Inherits all standard CI fields. Notable financial/operational additions for CCM correlation:

| Field | Type | Purpose |
|---|---|---|
| `cost` | float | Cloud-account cost. |
| `gl_account` | string | GL code. |
| `cost_center` | reference (`cmn_cost_center`) | Cost center. |
| `department` | reference (`cmn_department`) | Department. |
| `company` | reference (`core_company`) | Legal entity. |
| `business_unit` | reference (`business_unit`) | BU. |
| `vendor`, `manufacturer` | reference (`core_company`) | Cloud provider. |
| `support_group`, `managed_by_group`, `assignment_group` | reference (`sys_user_group`) | Groups. |
| `supported_by`, `managed_by`, `owned_by`, `assigned_to` | reference (`sys_user`) | People. |
| `location` | reference (`cmn_location`) | Where billed. |
| `asset` | reference (`alm_asset`) — read-only | Asset record. |
| `model_id`, `model_number` | reference / string | Cloud-account model. |
| `serial_number`, `asset_tag` | string | Identifiers. |
| `install_date`, `purchase_date`, `delivery_date`, `order_date`, `warranty_expiration`, `start_date`, `due_date`, `assigned`, `checked_in`, `checked_out` | various date/time | Lifecycle dates. |
| `install_status`, `operational_status`, `status` | integer | States. |
| `life_cycle_stage`, `life_cycle_stage_status` | reference | Lifecycle. |
| `attested`, `attested_by`, `attested_date`, `attestation_score`, `attestation_status` | various | Attestation tracking. |
| `cmdb_ot_entity` | reference (`cmdb_ot_entity`) | OT linkage (if applicable). |

### 6.9 `sn_cmp_cost_rsrc` (Cloud Cost Resource — per-resource cost row)

| Field | Type | Purpose |
|---|---|---|
| `resource` | reference (`cmdb_ci`) | The CI this cost applies to. |
| `resource_id` | string | Provider-side identifier. |
| `resource_type` | reference (`sn_capi_resource_type`) | Resource type. |
| `object_id` | string (read-only) | Provider object ID. |
| `datacenter` | reference (`sn_cmp_cost_ldc`) | Datacenter. |
| `stack` | reference (`sn_cmp_stack`) | Stack linkage. |
| `sys_domain` | domain_id | Domain. |

### 6.10 `sn_cmp_budget` (CCM Budget Configuration)

Mandatory fields: `group_limit`, `user_limit`, `budget_period`, `group_name`.

| Field | Type | Purpose |
|---|---|---|
| `group_name` | reference (`sys_user_group`) — **mandatory** | Group the budget applies to. |
| `group_limit` | currency — **mandatory** | Per-period group limit. |
| `user_limit` | currency — **mandatory** | Per-user limit. |
| `budget_period` | string — **mandatory** | Period (Monthly / Quarterly / Annual). |

---

## Appendix A — Numeric inventory of tables enumerated

| Domain | Approx table count enumerated |
|---|---|
| HAM (`sn_hamp_*`) | 45 |
| Asset core (`alm_*`) | 37 |
| SAM (`samp_*`) | ~200 |
| CMDB CI direct subclasses | 100 (sampled — full subclass tree has 600+ tables) |
| CMDB Cloud subclasses (cmdb_ci_cloud_/aws_/azure_/gcp_/kubernetes_) | 60 |
| CMDB Software (`cmdb_software_*`, `cmdb_sw_*`, `cmdb_sam_*`) | 10 |
| CMDB Relationships / Models (`cmdb_rel_*`, `cmdb_model_*`) | 21 |
| Locations / Org / Schedule (`cmn_*`) | 50 |
| CCM (`sn_cmp_*`) | ~200 |
| **Total enumerated** | **~720 tables** |

## Appendix B — Useful query patterns

```javascript
// List all subclasses of any CI table
sys_db_object?super_class.name=cmdb_ci_hardware

// Find all tables with a given column prefix
sys_dictionary?element_prefix=u_

// Find all relationship types
cmdb_rel_type?ORDERBYname

// Sample any table's schema
SN-Get-Table-Schema(table_name="...")
```

---

*Schema enumerated from `rlwap2.service-now.com` via REST API (sys_db_object, sys_dictionary). Field-level detail for ~10 core tables was captured directly via `SN-Get-Table-Schema`. For any table not listed in this reference, query `sys_db_object` and `sys_dictionary` on rlwap2 directly. Some packages may not be installed on every Patch — verify availability with `sys_app_module` or via UI navigation before relying on a specific table.*
