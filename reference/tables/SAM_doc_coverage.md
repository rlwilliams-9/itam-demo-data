# SAM Documentation Coverage (source pages vs this repo)

Instance release: Australia patch 5a | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.18 | Verified: 2026-11-06 (source: ServiceNowDocs `australia` branch, `markdown/it-asset-management/software-asset-management/`, 473 pages, flat folder)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Purpose: show how close this repo is to covering every SAM capability, workflow and integration in the product documentation, and which pages still need a finding, a recipe or demo data.

## Method and limits

- Each of the 473 pages was assigned to a topic cluster by file name, then scored by checking that the page's title terms appear in the repo doc(s) that cover the cluster. **Documented** = all title terms found in the cluster's docs; **Partial** = some found, or only a mention exists; **Gap** = none found or no covering doc.
- This is a title-term check, not a read of each page against each doc. Treat Documented as 'a covering doc exists and mentions it', not 'a build recipe exists'. Spot-check before relying on a row.
- Publisher-pack pages (IBM, Oracle, SAP, Citrix, VMware, Red Hat, Engineering) are capped at Partial: one pack doc covers many pages, with no step-by-step recipes or stage ladders.
- **Built** = demo data for the cluster exists on the target instance per `manifests/software-asset-management.md`: `Y` built, `-` not built, `n/a` not data. It is a cluster-level judgment, not per page.
- Pages that only exist for Config Console or Product Hub are reference-only: the target instance (patch 5a) has neither.

## Totals

| Status | Pages |
|---|---|
| Documented | 274 |
| Partial | 188 |
| Gap | 11 |
| Total | 473 |

## By cluster

| Cluster | Pages | Documented | Partial | Gap | Built | Main repo doc |
|---|---|---|---|---|---|---|
| Overview, workspace tour | 12 | 11 | 1 | 0 | n/a | `SAM_Overview_and_Administration` |
| Normalization, software models, suites, PPN, custom products | 30 | 24 | 5 | 1 | Y | `SAM_Normalization_and_Software_Models` |
| Reconciliation and results | 11 | 8 | 2 | 1 | Y | `SAM_Reconciliation_Position_Chain` |
| Entitlements (alm_license) create, import, rights | 29 | 21 | 8 | 0 | Y | `SAM_Entitlement_Records` |
| Oracle and SAP packs | 43 | 0 | 43 | 0 | - | `SAM_Publisher_Packs_Oracle` |
| License metrics, consumption rules, custom metrics | 21 | 17 | 4 | 0 | Y | `SAM_License_Metrics` |
| Content service, published products | 14 | 7 | 4 | 3 | Y | `SAM_Content_Service_and_Publisher_Packs` |
| Reclamation, removal, usage | 14 | 12 | 2 | 0 | Y | `SAM_Reclamation_and_Usage` |
| SaaS, M365, Adobe, SSO integrations | 35 | 26 | 9 | 0 | Partial | `SAM_SaaS_Data_Model` |
| Adobe pack | 3 | 3 | 0 | 0 | Y | `SAM_Publisher_Packs_Other` |
| Allocations (user, device, group, named user, client access) | 10 | 8 | 2 | 0 | Y | `SAM_Entitlement_Allocations` |
| Dashboards and reports | 33 | 27 | 6 | 0 | Y | `SAM_Analytics_and_Dashboards` |
| Microsoft publisher pack, clusters, Windows Server, SQL | 15 | 9 | 6 | 0 | Partial | `SAM_Publisher_Packs_Microsoft` |
| Now Assist, AI agents, skills | 24 | 15 | 9 | 0 | - | `SAM_Now_Assist` |
| Citrix, VMware, Red Hat, Engineering, CrowdStrike, BYOL | 25 | 0 | 23 | 2 | - | `SAM_Publisher_Packs_Other` |
| Discovery, installs, dedup, discovery models | 26 | 18 | 7 | 1 | Y | `SAM_Discovery_Sources_and_Installs` |
| Administration, properties, install, health check, config console | 36 | 30 | 5 | 1 | n/a | `SAM_Overview_and_Administration` |
| Lifecycle and EOL | 6 | 6 | 0 | 0 | Y | `SAM_Lifecycle_and_EOL` |
| Spend detection, demand, offboarding, value builder | 17 | 13 | 3 | 1 | - | `SAM_Spend_Demand_Offboarding_Optimization` |
| CMDB success advisor | 7 | 3 | 4 | 0 | Y | `SAM_CMDB_Success_Advisor` |
| Contracts, obligations, renewal calendar, AI contract extraction | 10 | 10 | 0 | 0 | Partial | `SAM_Contracts_Obligations` |
| Third-party integrations (Anglepoint, CMPro, shadow SaaS) | 11 | 3 | 8 | 0 | - | `SAM_Publisher_Packs_IBM` |
| Domain separation | 4 | 0 | 4 | 0 | - | `SAM_Overview_and_Administration` |
| Guided experiences | 4 | 1 | 3 | 0 | Partial | `SAM_guided_setups` |
| IBM publisher pack, ILMT, PVU | 30 | 0 | 29 | 1 | - | `SAM_Publisher_Packs_IBM` |
| License workbench | 3 | 2 | 1 | 0 | Y | `SAM_Reconciliation_Position_Chain` |

## Gaps (no coverage found)

- `create-sam-suc-cat`: Create a success goal category for software assets (Spend detection, demand, offboarding, value builder)
- `generate-elp-report-sam`: Generate an Effective License Position (ELP) report (Citrix, VMware, Red Hat, Engineering, CrowdStrike, BYOL)
- `installed-with-spend-detection`: Installed with Software Spend Detection (Discovery, installs, dedup, discovery models)
- `itam-exec-dashboard`: Executive insights into KPIs using the Asset Management Executive dashboard (Administration, properties, install, health check, config console)
- `managed-it-resource-types`: Managed IT Resource types (Citrix, VMware, Red Hat, Engineering, CrowdStrike, BYOL)
- `sam-publisher-packs`: Supported software publisher licenses (Content service, published products)
- `sam-tpm`: Use Software Asset Management and Application Portfolio Management to manage technology onboarding (Content service, published products)
- `sam_riskmgmt`: Use Software Asset Management with Governance, Risk, and Compliance (Content service, published products)
- `software-recon-virt-tech`: Determining license compliance through Virtualization Adapter (Reconciliation and results)
- `t_RefreshProcessorDef`: Refresh processor definitions (Normalization, software models, suites, PPN, custom products)
- `view-ibm-ilmt-v2-discovered-computer`: View the devices that are running your IBM software products (IBM publisher pack, ILMT, PVU)

Known gaps confirmed by hand with zero repo hits: third-party management (`sam-tpm`), risk management (`sam_riskmgmt`), Intune, shadow SaaS analytics, Oracle hard/soft partitioning, soft asset demand requests, mobile app.

## Open work not tied to one page (from the 2026-11-06 open-items review)

- Now Assist for SAM data (deferred; run the Otto panel preflight first).
- Overlapping usage 'Create demand' (untried; needs PPM Standard and `it_demand_user`).
- `samp_subscription_usage` writer job and card spend source: untraced.
- Guided setup playbooks beyond Windows Server (SQL, Adobe, M365, generic).
- SaaS: re-run reconciliation for the Smartsheet 25 rights, SaaS overview screenshot, candidate ladder walk.
- Minor: SQL and Oracle server scenarios, other EOL branches, Acrobat `norm_version`.
- Publisher-pack scenarios (SAP, IBM, Oracle, Citrix, VMware, Red Hat, Engineering): no seeded data.
- M365: parked until a Microsoft admin demo tenant is available. Tables `samp_m365_apps_usage_report`, `samp_sw_o365_usage_report`, `samp_sw_o365_profile` are empty. See `SAM_M365_Feed_and_Recommendations.md`.

## Partial pages

### Overview, workspace tour

- `success-guides`: Success Guides

### Normalization, software models, suites, PPN, custom products

- `create-parent-child-relationships-between-software-products`: Create parent-child relationships between software products
- `customppn-swap`: Custom publisher part numbers (PPN)
- `map-unid-pub-integration`: Create an unrecognized publisher integration mapping
- `normalization-status`: Normalization statuses
- `view-eccn-software-mappings`: View Export Classification Control Number (ECCN) mappings for your software products

### Reconciliation and results

- `accurate-trueup-cost`: Accurately reporting your software true-up cost
- `reconcile-licenses-global-entities`: Reconciliation of licenses across global entities

### Entitlements (alm_license) create, import, rights

- `create-lifecycle-averages-classic`: Create averages for product life cycles in Software Asset Management Core UI
- `create-lifecycle-averages-workspace`: Create averages for product life cycles in workspace
- `create-lifecyclereporting-guidedexperience`: Create a comprehensive lifecycle report using a guided experience
- `explanation-rights-post-recon`: Explanation of license rights post reconciliation
- `importing-mls-entitlements`: Importing Microsoft entitlements from a Microsoft License Statement (MLS)
- `playbook-entitlementsetup-workspace`: Software Asset Management Guided Experiences
- `resolve-entitlement-import-error`: Resolve entitlement import errors by using ServiceNow Otto for Software Asset Management (SAM)
- `rhel-entitlements`: Red Hat Enterprise Linux entitlements

### Oracle and SAP packs

- `activate-odata-services-sap`: Activate OData services and assign a system alias
- `add-sap-connection-oauth`: Establish an SAP connection using OAuth 2.0
- `add-sap-connection`: Establish an SAP connection using basic authentication
- `add-software-model-sap`: Create software models for SAP (pack-level doc only, no step recipe)
- `configure-oauth-client-sap`: Configure an OAuth client in SAP (pack-level doc only, no step recipe)
- `create-sap-pricelist`: Create custom SAP price lists (pack-level doc only, no step recipe)
- `create-sap-users-roles-auth`: Create SAP users, roles, and authorizations (pack-level doc only, no step recipe)
- `create-system-user-oauth-sap`: Create a system user for OAuth authentication in SAP
- `create-wsdl-sap-service`: Create a WSDL for the SAP service definition (pack-level doc only, no step recipe)
- `define-application-properties-oracle`: Set up domain-specific reconciliation properties for Oracle
- `import-abap-program-sap`: Deploy the ABAP program for SAP
- `import-custom-sap-named-user-type`: Import custom SAP named user types (pack-level doc only, no step recipe)
- `import-custom-sap-price-list`: Import custom SAP price lists (pack-level doc only, no step recipe)
- `oracle-db-licensing-std-edition`: Oracle Database licensing for Standard Editions
- `oracle-feature-option-mapping`: Feature mapping for Oracle Database options and management packs (pack-level doc only, no step recipe)
- `oracle-licensing-cloud-environments`: Oracle licensing in cloud environments
- `oracle-licensing-hard-partitioned-environments`: Oracle Database and WebLogic Server licensing in hard-partitioned environments
- `oracle-licensing-multitenant-architectures`: Oracle Database licensing in multitenant architectures
- `oracle-licensing-partitioned-environments`: Oracle Database and WebLogic Server licensing in partitioned environments
- `oracle-licensing-soft-partitioned-environments`: Oracle Database and WebLogic Server licensing in soft-partitioned environments
- `oracle-multitenant-use-cases`: Oracle Multitenant option use cases
- `oracle-options`: Oracle Database options and management packs (pack-level doc only, no step recipe)
- `oracle-price-tiers`: Pricing model for Oracle Java SE Universal
- `oracle-publisher-pack`: Software Asset Management publisher pack for Oracle (pack-level doc only, no step recipe)
- `oracle-recon`: Oracle reconciliation (pack-level doc only, no step recipe)
- `oracle-server-agreement`: Oracle Database Deployments per Agreement report (pack-level doc only, no step recipe)
- `payload-oracle`: Sample payload for Oracle software install records (pack-level doc only, no step recipe)
- `pub-opt-sap`: Publisher optimizations for SAP (pack-level doc only, no step recipe)
- `publisher-overview-oracle`: Publisher overview for Oracle in the Software Asset Workspace (pack-level doc only, no step recipe)
- `publisher-overview-sap`: Publisher overview for SAP in the Software Asset Workspace (pack-level doc only, no step recipe)
- `request-data-collection-oracle-glas-app`: Request Data Collection for Oracle Global Licensing and Advisory Services (GLAS)
- `sap-engines-workpace`: View SAP engines in workspace (pack-level doc only, no step recipe)
- `sap-named-user-transaction-activity`: User transaction activity for named user types (pack-level doc only, no step recipe)
- `sap-named-usertypes-workspace`: Create a custom named user type in workspace (pack-level doc only, no step recipe)
- `sap-prcielists-workspace`: Create custom SAP price lists in workspace (pack-level doc only, no step recipe)
- `sap-publisher-pack`: Software Asset Management publisher pack for SAP (pack-level doc only, no step recipe)
- `select-sap-clients-import`: Select SAP clients to import data
- `self-declare-sap-products-workspace`: Self-declare SAP engine license usage in the Software Asset Workspace (pack-level doc only, no step recipe)
- `self-declare-sap-products`: Self-declare SAP engine license usage in the Software Asset Management classic application (pack-level doc only, no step recipe)
- `self-declaring-sap-engine-usage`: Self-declaring SAP engine license usage
- `setup-sap-integration`: Set up SAP integration to establish a connection with SAP
- `view-sap-transaction-activity`: View active transaction codes for your SAP users (pack-level doc only, no step recipe)
- `view-sapusers-workspace`: View SAP users in workspace (pack-level doc only, no step recipe)

### License metrics, consumption rules, custom metrics

- `concurrent-licenses`: Engineering license management
- `consumption-rule-evaluation`: Consumption rule evaluation
- `elp-grouping-byconsumption`: Effective License Position (ELP) report for grouping by consumption
- `specify-resource-values-custom-license-metrics`: Specify resource values for your custom license metrics

### Content service, published products

- `content-job-progress`: Monitoring content job progress
- `publisher-pack-criteria-usage`: Usage criteria for publisher packs
- `remove-published-products`: Remove published software products
- `t_EnableSAMContentService`: Enable sharing information with Software Asset Management content service

### Reclamation, removal, usage

- `c_SAMOptimization`: Software installation optimization and removal
- `usmm-optimization`: SAP USMM-based optimization

### SaaS, M365, Adobe, SSO integrations

- `adobe-cloud-integration`: Integrating with Adobe Cloud
- `conf-update-micro-admin`: Configure updates on Microsoft 365 Admin Center (M365, parked until demo tenant)
- `integrate-with-microsoft`: Integrating with Microsoft 365 (M365, parked until demo tenant)
- `m365-license-auto-removal`: Automated license removal for Microsoft 365 (M365, parked until demo tenant)
- `manage-o365-licenses`: Microsoft 365 SaaS License Management success guide (M365, parked until demo tenant)
- `o365-usage-activity`: Evaluating software usage activity for Microsoft 365 subscriptions (M365, parked until demo tenant)
- `register-microsoft-app`: Register a Microsoft Entra ID application (M365, parked until demo tenant)
- `ver-o365-info`: Determine and verify Microsoft 365 subscription information in your ServiceNow instance (M365, parked until demo tenant)
- `verify-adobe-info`: Determine and verify Adobe subscription information in your ServiceNow instance

### Allocations (user, device, group, named user, client access)

- `create-clientaccess-workspace`: Create a software client access record in workspace
- `t_AddAClientAccessRec`: Add a software client access record in Software Asset Management Core UI

### Dashboards and reports

- `cloud-cost-simulator`: Cloud cost simulation
- `det-comp-opt-results`: Evaluate Microsoft 365 compliance and optimization results
- `microsoft-licensable-software-products-deployed-containers-report`: Licensable Software Products Deployed on Containers report
- `oracle-unreported-database-options-usage-report`: Unreported Database Options Usage report
- `sam-license-position-report`: Software license compliance position
- `software-storage-usage`: Software storage usage fields

### Microsoft publisher pack, clusters, Windows Server, SQL

- `apply-preferred-licensing-assignments-microsoft-clusters`: Create preferred licensing assignments for Microsoft software products deployed on clusters
- `microsoft-licensing-software-containers`: Microsoft SQL Server licensing in container deployments
- `microsoft-sql-server-enterprise-edition-licensing-modal`: Licensing support for Microsoft SQL Server enterprise on Server+ CAL
- `microsoft-sql-server-ha-configurations`: Microsoft SQL Server licensing in high availability configurations
- `understand-sam-cluster`: Understanding your cluster infrastructure
- `view-360-sam-cluster`: View your cluster setup in 360 degrees

### Now Assist, AI agents, skills

- `automate-userresolution-saas-now-assist-sam`: Automate user resolution for SaaS license management using ServiceNow Otto for Software Asset Management (SAM)
- `configure-sam-using-ai`: Configure Software Asset Management using AI
- `exploring-now-assist-sam`: AI in Software Asset Management
- `now-assist-sam-create-software-reclamation-rule-workflow`: ServiceNow Otto for Software Asset Management (SAM) AI agent collection to create software reclamation rule
- `now-assist-sam-evaluate-removal-candidate-workflow`: ServiceNow Otto for Software Asset Management (SAM) AI agent collection to evaluate software removal candidate agentic workflow
- `now-assist-sam-fulfill-sw-asset-requests-workflow`: ServiceNow Otto for Software Asset Management (SAM) AI agent collection to help manage software asset request agentic workflow
- `supporting-information-now-assist-sam`: Supporting information for ServiceNow Otto for Software Asset Management (SAM)
- `troubleshooting-saas-now-assist-sam`: Generate troubleshooting guidance for SaaS and SSO integrations by using ServiceNow Otto for Software Asset Management (SAM)
- `using-ai-in-software-asset-workspace`: Using AI in Software Asset Management

### Citrix, VMware, Red Hat, Engineering, CrowdStrike, BYOL

- `byol-concepts`: Bring your own license or subscription to the public cloud
- `byol-license-rules`: Licensing rules for BYOL and BYOS (pack-level doc only, no step recipe)
- `cis-byol`: Core infrastructure suite (CIS) support for BYOL (pack-level doc only, no step recipe)
- `citrix-publisher-pack`: Software Asset Management publisher pack for Citrix (pack-level doc only, no step recipe)
- `create-product-workload-mapping-crowdstrike`: Create a product workload mapping for CrowdStrike products (pack-level doc only, no step recipe)
- `discovered-eng-licenses`: Discovered engineering licenses in Software Asset Management classic (pack-level doc only, no step recipe)
- `eng-license-server`: Engineering license servers (pack-level doc only, no step recipe)
- `license-usage-crowdstrike`: License usage breakdown for CrowdStrike products (pack-level doc only, no step recipe)
- `payload-citrix`: Sample payload for Citrix software install records (pack-level doc only, no step recipe)
- `payload-details`: Sample payload for generic software install records (pack-level doc only, no step recipe)
- `payload-vmware`: Sample payload for VMware software install records (pack-level doc only, no step recipe)
- `pub-opt-redhat`: Publisher optimizations for Red Hat (pack-level doc only, no step recipe)
- `publisher-overview-citrix`: Publisher overview for Citrix Systems in the Software Asset Workspace (pack-level doc only, no step recipe)
- `publisher-overview-engg-app`: Publisher overview for Bentley Systems in the Software Asset Workspace (pack-level doc only, no step recipe)
- `publisher-overview-red-hat`: Publisher overview for Red Hat in the Software Asset Workspace (pack-level doc only, no step recipe)
- `publisher-overview-vmware`: Publisher overview for VMware, Inc. in the Software Asset Workspace (pack-level doc only, no step recipe)
- `rh-core-based-license`: Red Hat Enterprise Linux core-based licensing (pack-level doc only, no step recipe)
- `rh-socket-pair-licensing`: Red Hat Enterprise Linux socket-pair based licensing (pack-level doc only, no step recipe)
- `rhel-publisher-pack`: Software Asset Management for Red Hat Enterprise Linux (pack-level doc only, no step recipe)
- `sample-payload-byol`: Sample payload for BYOL (pack-level doc only, no step recipe)
- `view-disco-englicenses-workspace`: View discovered engineering licenses in workspace (pack-level doc only, no step recipe)
- `view-englicenses-server-workspace`: View engineering license servers in workspace (pack-level doc only, no step recipe)
- `vmware-publisher-pack`: Software Asset Management publisher pack for VMware (pack-level doc only, no step recipe)

### Discovery, installs, dedup, discovery models

- `create-custom-file-rule`: Create a custom file rule to manually define file sets
- `deduplicating-ibm-software-installations`: Deduplicating IBM software installations
- `sccm-sam-components`: Components installed with the Microsoft SCCM software usage plugin
- `sql-comp-edi-discovery`: Optimizing license consumption for Microsoft SQL Server databases and components
- `swmodel-swinstall-rel`: Software model relationship to software installation
- `t_MigrateSAMCustom`: Overwrite customizations for Software Asset Management migration
- `t_MigrateSWInstalls`: Migrate software installations

### Administration, properties, install, health check, config console

- `components-installed-engg-app`: Tables installed with engineering applications
- `install-sam-playbook`: Install Software Asset Management Guided Experiences
- `installing-sam-app`: Software Asset Management installation methods
- `sam-maturity-stages`: Maturity stages of your Software Asset Management program
- `software-asset-mgmt-content-pack`: Platform Analytics Solution for Software Asset Management classic

### Spend detection, demand, offboarding, value builder

- `itasset-offboarding`: Employee off-boarding process for asset reclamation
- `manually-update-transactions`: Create a spend transaction manually
- `spend-detection-ai-enhancements`: AI-powered software spend detection

### CMDB success advisor

- `cmdb-sa-sam-dashboard-indicators`: Indicators used in the CMDB success advisor for SAM dashboard
- `cmdb-sa-sam-dashboard`: Monitoring CMDB data quality using dashboard metrics in CMDB success advisor for SAM
- `cmdb-sa-sam-get-started`: Getting started with SAM advisor dashboard setup
- `cmdb-sa-sam-remediation`: Improving CMDB data quality for SAM

### Third-party integrations (Anglepoint, CMPro, shadow SaaS)

- `configure-oauth-authentication-anglepoint-integration`: Configure OAuth 2.0 authentication for the Anglepoint integration
- `configure-roles-auth-oauth-user`: Configure roles and authorizations for the OAuth user
- `configuring-auth-method-anglepoint-integration`: Configuring the API authentication method for the Anglepoint integration
- `creating-connection-anglepoint-elevate-platform`: Creating a connection for the Anglepoint integration
- `sam-integration-cmpro`: Use Software Asset Management with Contract Management Pro
- `shadow-saas-analytics`: SaaS detection report
- `specify-vm-managers-anglepoint-integration`: Specify VMMs for IBM licenses
- `upload-anglepoint-software-discovery-catalog`: Upload the IBM software discovery catalog to your ServiceNow instance

### Domain separation

- `domain-sep-sam-lifecycle`: Domain separation and lifecycle reports
- `domain-separation-software-asset-management`: Domain separation and Software Asset Management
- `enable-domain-recon-anglepoint-integration`: Enable IBM reconciliation for specific domains
- `set-domain-specific-publish`: Set the domain-specific property to publish your software products

### Guided experiences

- `identify-sav-opp-sg`: Identify savings opportunities
- `ilmt-sg`: IBM ILMT setup success guide
- `validate-sub-sg`: Validate subscription, installation, and usage data

### IBM publisher pack, ILMT, PVU

- `ibm-asp-integration`: Client Value Acceleration (CVA) integrations for IBM
- `ibm-ilmt-bigfix-inventory-integration`: IBM License Metric Tool (ILMT) and BigFix Inventory integrations
- `ibm-licensing-ibm-lpar-infrastructure`: IBM licensing in IBM LPAR infrastructures
- `ibm-licensing-public-cloud-environments`: IBM licensing in public cloud environments
- `ibm-licensing-vmware-vsphere-environment`: IBM licensing in VMware vSphere and Nutanix environments
- `ibm-publisher-pack`: Software Asset Management publisher pack for IBM (pack-level doc only, no step recipe)
- `ibm-pvu-rvu-licensing`: IBM processor value unit (PVU) and resource value unit (RVU) licenses (pack-level doc only, no step recipe)
- `ibm-reconciliation-iasp-integrations`: IBM reconciliation for IBM Authorized SAM Provider (ASP) integrations
- `ibm-transform-maps-v2`: Transform maps for IBM License Metric Tool (ILMT) and BigFix Inventory integration v2 APIs
- `ibm-transform-maps`: Transform maps for IBM License Metric Tool (ILMT) and BigFix Inventory integration v1 APIs
- `ibm-user-based-licensing`: IBM user-based licenses (pack-level doc only, no step recipe)
- `ibm-virtual-processor-core-licensing`: IBM virtual processor core (VPC) licenses (pack-level doc only, no step recipe)
- `integrating-ilmt-bigfix-v1-apis`: Integrating with the IBM License Metric Tool (ILMT) or BigFix Inventory using v1 APIs
- `integrating-ilmt-bigfix-v2-apis`: Integrating with the IBM License Metric Tool (ILMT) or BigFix Inventory using v2 APIs
- `license-metrics-added-by-ibm-license-compliance-sam-application`: License metrics added by the IBM License Compliance for Software Asset Management application
- `licensing-ibm-cloud-paks`: Licensing for IBM Cloud Paks (pack-level doc only, no step recipe)
- `publisher-overview-ibm`: Publisher overview for IBM in the Software Asset Workspace (pack-level doc only, no step recipe)
- `request-ibm-license-compliance-sam-application-ilmt-bigfix`: Request the IBM License Compliance for Software Asset Management application for IBM License Metric Tool (ILMT) and BigFix Inventory integrations
- `request-ibm-license-compliance-sam-application`: Request the IBM License Compliance for Software Asset Management application for Authorized Software Asset Management Provider (ASP) integrations
- `set-up-ibm-platform`: Create a connection to ILMT or BigFix Inventory (pack-level doc only, no step recipe)
- `setting-up-ibm-ilmt`: Setting up an IBM License Metric Tool (ILMT) or BigFix Inventory integration using HTTPS
- `supported-virtualization-technologies-iasp-integrations`: Virtualization technologies and public cloud platformssupported by IBM Authorized SAM Provider (ASP) integrations
- `validate-ilmt-connection-health`: Validate your ILMT connection health
- `verify-ibm-device-meta-data`: Verify the meta data for your IBM hosts
- `view-daily-aggregated-peak-usage-ibm-products`: View the daily aggregated peak usage of your IBM software products
- `view-daily-high-water-mark-usage-ibm-products`: View devices with the highest daily usage of your IBM software products
- `view-ibm-ilmt-v2-peak-usage-device`: View the peak usage of your IBM software products by device
- `view-ibm-ilmt-v2-peak-usage-product`: View the peak usage of your IBM software products
- `view-product-classifications-ibm-components`: View product classifications for your IBM components

### License workbench

- `licenses-required-workspace`: View calculations for your licenses in workspace

## All pages (Documented)

### Overview, workspace tour (covering doc: `SAM_Overview_and_Administration`)

`Config-sam-workspace`, `c_SAMOverview`, `c_SoftwareAssetMgmt`, `explore-sam-workspace`, `operations-workspace`, `references`, `sam-workspace-landing`, `sam-workspace-workbench`, `sam-workspace`, `using-sam-classic`, `using-sam-workspace`

### Normalization, software models, suites, PPN, custom products (covering doc: `SAM_Normalization_and_Software_Models`)

`Manage-software-suites`, `View-customppn-classic`, `add-custom-software-products-workspace`, `app-ration`, `create-swmodels-workspace`, `duplicate-sw-models`, `manual-normalize-swmodel-workspace`, `manually-override-edvalue-workspace`, `normalization-suggestions`, `revert-norm-workspace`, `sam-add-custom-part-number`, `sam-normalization`, `software-component-model-table`, `software-model-fields`, `software-suites-inference`, `software-suites`, `suite-inference-adobe`, `t_AddACustomProduct`, `t_AddAPatternNormRule`, `t_ManOverrideEdition`, `view-custom-software-product-suggestions-workspace`, `view-customppn-workspace`, `view-norm-sugg-workspace`, `view-norm-suggestions-sam`

### Reconciliation and results (covering doc: `SAM_Reconciliation_Position_Chain`)

`Recon-swmodelresults-classic`, `c_SAMReconciliation`, `recon-for-comp-sg`, `run-recon-workspace`, `software-reconciliation-results`, `t_RunReconciliation`, `t_ViewAJobResult`, `t_ViewSWModelResults`

### Entitlements (alm_license) create, import, rights (covering doc: `SAM_Entitlement_Records`)

`Record-software-rights-non-microsoft`, `agreement-types`, `create-entitlement-citrix`, `create-entitlement-microsoft-sa`, `create-entitlement-sap`, `create-entitlements-workspace`, `create-maint-entitlements-workspace`, `create-sa-entitlements-workspace`, `downgrade-rights`, `entitlement-import-error-fields`, `imp-m365-ent`, `import-entitlements-workspace`, `import-mls-entitlements-sam-classic`, `import-mls-entitlements-workspace`, `import-software-rights-form`, `record-terms-software-licenses`, `software-entitlement-fields`, `software-license-maintenance`, `software-models-and-entitlements`, `track-software-rights`, `view-entitlement-import-errors`

### License metrics, consumption rules, custom metrics (covering doc: `SAM_License_Metrics`)

`add-custom-license-metric`, `c_SAMLicenseMetrics`, `create-consumption-rule`, `create-edit-override-license-cost`, `create-resource-value-record`, `custom-license-example-script`, `license-calculation-sap-cloud`, `license-metric-results-fields`, `license-types-impact-reconciliation`, `link-consumption-rules`, `mapping-ms-license-metrics`, `microsoft-sw-license-metrics`, `supported-ibm-license-types`, `supported-microsoft-license-types`, `sw-metric-attributes`, `unltd-allocations-rights`, `user-device-license-consumption`

### Content service, published products (covering doc: `SAM_Content_Service_and_Publisher_Packs`)

`add-published-products`, `c_SAMContentService`, `configure-content-service-otto`, `content-search-portal`, `manage-sam-software-library`, `opt-in-content-service`, `sam-content-updates`

### Reclamation, removal, usage (covering doc: `SAM_Reclamation_and_Usage`)

`add-sw-removal-workspace`, `close-an-asset-reclamation-request`, `create-reclamation-rule-sccm`, `reclaiming-software-sam`, `reclamation-rules-adobe`, `reclamation-rules`, `saas-downgrade-config-conditions`, `saas-downgrade-configuration`, `sw-reclamation-rules`, `t_AddAReclCandidate`, `t_AddAReclamationRule`, `view-sw-usage-workspace`

### SaaS, M365, Adobe, SSO integrations (covering doc: `SAM_SaaS_Data_Model`)

`adobe-scheduled-jobs`, `create-0365-reserve-entitlements-workspace`, `create-adobe-cloud-integration-oauth`, `create-adobe-cloud-oauth`, `create-m365-from-sa-add-on-entitlements-workspace`, `create-m365-from-sa-add-on-entitlements`, `create-o365-reserve`, `creating-0365-reserve-entitlements`, `creating-m365-from-sa-add-on-entitlements`, `enable-service-principal-authentication-microsoft`, `integrate-adobe-cloud-oauth`, `m365-lic-opt`, `m365-reclamation-rules`, `m365-scheduled-jobs`, `manage-visual-studio-licenses`, `microsoft-o365`, `set-up-microsoft-office-365`, `software-subscription-fields`, `supported-microsoft-365-license-types`, `update-o365-gov-plans`, `upload-usage-reports-copilot-visio-project`, `user-resolution-rule-fields`, `view-ssoapps-workspace`, `view-ssogroups-workspace`, `view-ssousers-workspace`, `view-user-subscription-workspace`

### Adobe pack (covering doc: `SAM_Publisher_Packs_Other`)

`adobe-publisher-pack`, `pub-opt-adobe`, `publisher-overview-adobe`

### Allocations (user, device, group, named user, client access) (covering doc: `SAM_Entitlement_Allocations`)

`allocation-management-sam`, `copy-allocations`, `create-device-allocation`, `create-group-allocations`, `create-named-user-type-role-mapping`, `create-named-user`, `group-allocation-fields`, `group-user-allocation`

### Dashboards and reports (covering doc: `SAM_Analytics_and_Dashboards`)

`analytics-workspace`, `azure-byol-realized-savings-report`, `c_SAMDashSAA`, `c_SAMDashboard`, `cloud-simulator-dashboard`, `create-new-report-workspace`, `dashboard-citrix`, `dashboard-ibm`, `dashboard-microsoft`, `dashboard-oracle`, `dashboard-sap`, `dashboard-vmware`, `device-license-consumption-report`, `discovered-inventory-dashboard`, `engineering-license-dashboard-workspace`, `engineering-overview-dashboard`, `lifecycle-management-dashboard`, `m365-apps-usage-report`, `microsoft-core-license-optimization-report-fields`, `norm-content-dashboard-workspace`, `optimization-dashboard-workspace`, `oracle-infrastructure-report`, `saas-dashboard-workspace`, `sam-normalization-dash`, `sam-saas-subscription-dash`, `success-portal-view`, `windows-sql-server-infrastructure-report`

### Microsoft publisher pack, clusters, Windows Server, SQL (covering doc: `SAM_Publisher_Packs_Microsoft`)

`cost-based-microsoft-cluster-licensing`, `microsoft-cost-based-licensing-optimization-example`, `microsoft-percore-withcal`, `microsoft-publisher-pack`, `microsoft-server-licensing-hyper-v-virtualization-technology`, `pub-opt-microsoft`, `publisher-overview-microsoft`, `view-cost-based-licensing-optimizations-microsoft`, `windows-cluster-optimization`

### Now Assist, AI agents, skills (covering doc: `SAM_Now_Assist`)

`configure-now-assist-sam`, `configure-sam-team-using-ai`, `create-ms365-integration-sg`, `explore-agentic-workflows-now-assist-sam`, `explore-generative-ai-skills-now-assist-sam`, `install-now-assist-sam`, `ml-learning-sam`, `now-assist-sam-configuration`, `now-assist-sam-skills-inputs`, `now-moile-app-for-sam`, `recommended-actions-now-assist-sam`, `summarize-product-compliance-now-assist-sam`, `summarize-publisher-compliance-now-assist-sam`, `using-now-assist-sam-ai-agents-usecases`, `using-now-assist-sam`

### Discovery, installs, dedup, discovery models (covering doc: `SAM_Discovery_Sources_and_Installs`)

`c_DiscoveryModels`, `c_SAMDiscovery`, `c_SAMMigration`, `configure-sccm-sam`, `configure-third-party-discovery`, `create-product-install-condition`, `deduplicating-software-installations-sam`, `delete-disco-entries-sam`, `discovery-model-fields`, `exclude-software-assets-cis`, `sam-agentclientcollector`, `sam-file-based-discovery`, `sam-software-discovery`, `sccm-software-usage`, `software-installation-fields`, `t_EditASoftwareDiscModel`, `third-party-discovery-sam`, `view-install-usage`

### Administration, properties, install, health check, config console (covering doc: `SAM_Overview_and_Administration`)

`c_SAMAdministration`, `cmdb-sa-sam-config-settings`, `component-installed-sap-plugin`, `config-console-overview`, `config-console-sam`, `configure-sam-from-config-console`, `create-success-activity`, `create-success-goals`, `health-check-dboard`, `install-contentlookup`, `install-licenseusage-journey`, `install-sam-product-hub`, `manage-phasewise-imp-of-sam`, `manage-scheduled-jobs-sam-using-config-console`, `quick-tests-sam`, `revert-sam-customizations`, `run-healthcheck`, `sam-direct-connection-config-console`, `sam-health-check`, `sam-installed-components`, `sam-maturity-item-details`, `sam-product-hub`, `sam-properties`, `sam-sso-integration-config-console`, `sam-subscription`, `sam-success-activity`, `sam-success-goal-details`, `t_RequSoftwareAssetMgmt`, `view-itam-license-sum`, `view-maturity-items`

### Lifecycle and EOL (covering doc: `SAM_Lifecycle_and_EOL`)

`calculated-lifecycles`, `complete-eol-workflow-request`, `guidedplaybook-sw-lifecycle-reports`, `manage-eol-risk`, `software-eol-request`, `specify-publisher-add-on-lifecyles`

### Spend detection, demand, offboarding, value builder (covering doc: `SAM_Spend_Demand_Offboarding_Optimization`)

`classify-normalize-software-spend-transactions`, `content-service-spend-detection`, `create-catalog-req-offboardingsam`, `create-demand-req`, `create-valuebuilder-task`, `import-spend-transactions`, `request-spend-detection`, `sam-value-builder`, `soft-asset-demand`, `software-spend-detection`, `software-spend-transaction-fields`, `spend-detection-sam-workspace`, `virtual-agent-software-request-auto-allocation`

### CMDB success advisor (covering doc: `SAM_CMDB_Success_Advisor`)

`cmdb-sa-sam-manual-setup`, `cmdb-sa-sam-optimize-dashboard`, `cmdb-sa-sam-use`

### Contracts, obligations, renewal calendar, AI contract extraction (covering doc: `SAM_Contracts_Obligations`)

`configure-manage-contract-repository-agentic-workflow`, `create-adhoc-obligation-task-sam`, `create-obligation-record-sam`, `extract-entitlements-from-contracts-now-assist-sam`, `extract-metadata-from-uploaded-contract-document`, `manage-contract-repository-workflow`, `manage-obligation-tasks-software-asset-workspace`, `renewal-calendar-view`, `review-extracted-obligations`, `work-with-extracted-contract-metadata`

### Third-party integrations (Anglepoint, CMPro, shadow SaaS) (covering doc: `SAM_Publisher_Packs_IBM`)

`create-anglepoint-integration-user`, `request-anglepoint-application`, `setting-up-anglepoint-integration`

### Guided experiences (covering doc: `SAM_guided_setups`)

`guidedwalk-workspace`

### License workbench (covering doc: `SAM_Reconciliation_Position_Chain`)

`sam-license-workbench`, `workbench-publisherfields-workspace`
