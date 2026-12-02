# itam-demo-data

A findings library for ServiceNow Hardware Asset Management (HAM) and Software Asset Management (SAM), plus the idempotent scripts that build ITAM demo datasets from those findings.

Each finding records what was verified on a live instance: the entry point, the prerequisites, the ordered steps to reach each stage, what the platform computes by itself, and the traps. Anything not verified is marked `UNVERIFIED`.

## Start here

| If you want to... | Go to |
|---|---|
| Find how a flow starts and what it produces | [reference/flows/README.md](reference/flows/README.md) |
| Get a record to a given stage (the ordered UI steps) | Stage ladders, below |
| Look up table structure and key fields | [reference/tables/README.md](reference/tables/README.md) |
| See how `alm_asset`, `cmdb_ci` and related records link | [reference/relationships/](reference/relationships/) |
| Check which named assets, models, CIs and publishers already exist | Manifests, below |
| Check roles, plugins and instance quirks before building | [reference/instance-notes/](reference/instance-notes/) |
| Run or add a build script | [scripts/](scripts/) |

The per-table docs in `reference/tables/` are the source for table structure. A whole-instance table inventory from the reference instance (generated on Patch 2, mostly `UNVERIFIED`) is in [reference/instance-notes/rlwap2_Table_Schema_Reference.md](reference/instance-notes/rlwap2_Table_Schema_Reference.md).

## Stage ladders

Ordered user steps that move a record from one stage to the next. Build to a stage by running the ladder up to it.

- [reference/flows/HAM_stage_ladders.md](reference/flows/HAM_stage_ladders.md): disposal, RMA, loaner, reclamation, lease and the catalog flows
- [reference/flows/SAM_stage_ladders.md](reference/flows/SAM_stage_ladders.md): SAM reconciliation and reclamation (EOL and playbooks unverified)
- [reference/flows/SAM_Oracle_stage_ladder.md](reference/flows/SAM_Oracle_stage_ladder.md): Oracle Database (Per Processor), from host and instance CIs to a computed position

## Flows by product

Event-driven behaviour only. Index and doc status: [reference/flows/README.md](reference/flows/README.md).

- `HAM_flows.md`, `HAM_AI_agents.md`: hardware asset management and its Now Assist agents
- `SAM_flows.md`, `SAM_Now_Assist.md`, `SAM_SGC_connectors.md`, `SAM_guided_setups.md`: software asset management, its Now Assist skills, SCCM and Tanium connectors, and guided setups
- `EAM_flows.md`: enterprise asset management
- `ITAM_Common_flows.md`: shared ITAM layer (contracts, orders, transfer orders, cost processing)

## Table reference

Table docs are split by product (HAM, SAM, CMDB, EAM, plus shared ITAM Common). The index, status of each doc, and the list of docs still to write are in [reference/tables/README.md](reference/tables/README.md).

## Manifests

One manifest per product: record counts, named entities (assets, models, CIs, users, publishers) and which demo story each serves. Use existing entities where they fit and build only the missing piece.

- [manifests/hardware-asset-management.md](manifests/hardware-asset-management.md) (HAM)
- [manifests/software-asset-management.md](manifests/software-asset-management.md) (SAM)

Each manifest and reference doc carries a version stamp (`Instance release | Plugin versions | Verified`). If the instance release differs from a doc's stamp, treat the doc as possibly stale.

## Instance notes

[reference/instance-notes/](reference/instance-notes/) holds plugin inventories, role requirements, scheduled jobs, population state, baselines and browser-validation method. Instance names and record IDs live only here, not in the findings docs.

- Connecting a session to a sandbox (environment variables, MCP, browser, safety rules): [reference/instance-notes/Connecting_to_an_instance.md](reference/instance-notes/Connecting_to_an_instance.md)
- Source tag convention for demo records: [reference/instance-notes/source_tag_convention.md](reference/instance-notes/source_tag_convention.md)
- Browser validation and sign-in method: [reference/instance-notes/rlwap4_browser_validation.md](reference/instance-notes/rlwap4_browser_validation.md)
- Patch 5b re-verification of the HAM findings (evidence behind the 5b stamps): [reference/instance-notes/rlwap2_patch5b_reverification.md](reference/instance-notes/rlwap2_patch5b_reverification.md)
- Roles on the build instance: [reference/instance-notes/rlwap4_roles.md](reference/instance-notes/rlwap4_roles.md)

## Scripts

[scripts/](scripts/) holds the idempotent build scripts, named in run order (`01-...`, `02-...`). Shared helpers are in `scripts/lib/`, and Playwright drivers that move records through the real UI are in `scripts/ui/`.

Scripts run against a sandbox instance only. Connection settings come from environment variables (`SN_INSTANCE_URL`, `SN_CLIENT_ID`, `SN_CLIENT_SECRET`, `ITAM_TARGET_HOST`); see `scripts/lib/servicenow.mjs`.

## Layout

| Path | Contents |
|---|---|
| `reference/tables/` | Table structures and key fields |
| `reference/relationships/` | CI-to-asset mapping and relationship diagrams |
| `reference/flows/` | Flow Designer flows, stage ladders, what each produces |
| `reference/instance-notes/` | Roles, plugins, instance quirks, job inventories |
| `manifests/` | One dataset manifest per product |
| `scripts/` | Idempotent build scripts |
| `scripts/ui/` | Playwright drivers that move records through the real UI flow |
| `captures/` | Playwright screenshots (gitignored) |
