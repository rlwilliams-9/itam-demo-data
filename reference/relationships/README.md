# Relationships index

Instance release: n/a (index of repo files, no instance read) | Plugin versions: n/a | Verified: 2026-12-02 (links checked against the folder)

How `alm_asset`, `cmdb_ci`, contracts, software models and scheduled jobs link. Table detail is in `../tables/`, flows in `../flows/`. Add each new doc here.

| Doc | Product | What it answers |
|---|---|---|
| [`Asset_CI_Lifecycle_States.md`](Asset_CI_Lifecycle_States.md) | HAM / CMDB | How asset state and substate map to CI status fields, the out-of-box mapping tables, and the CSDM lifecycle |
| [`CMDB_Asset_Reconciliation_Data_Quality.md`](CMDB_Asset_Reconciliation_Data_Quality.md) | HAM / CMDB | Dangling CI-to-asset and asset-to-CI references on lab and demo instances, and how to fix each direction |
| [`Contract_Asset_Cost_Chain.md`](Contract_Asset_Cost_Chain.md) | ITAM Common | How a contract covers assets, how its rate card becomes expense lines, and how those reach asset TCO |
| [`SAM_Discovery_to_Software_Model_Mapping.md`](SAM_Discovery_to_Software_Model_Mapping.md) | SAM | Install to normalized discovery model to customer software model: why an install does not reach reconciliation |
| [`SAM_Discovery_Entitlement_Software_Model_Join.md`](SAM_Discovery_Entitlement_Software_Model_Join.md) | SAM | How discovery models, entitlements and software models join; why a product shows unlicensed, over-licensed or nothing |
| [`job_to_table_map.md`](job_to_table_map.md) | All | Which scheduled jobs read or write which tables, so a build knows what to create and what a job fills in |
