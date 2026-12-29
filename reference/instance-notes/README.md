# Instance notes index

Instance release: n/a (index of repo files, no instance read) | Plugin versions: n/a | Verified: 2026-12-02 (links checked against the folder)

Instance-specific facts: plugin and role inventories, baselines, quirks and build notes. This is the only folder where instance names and record ids belong. Platform behaviour goes in `../tables/`, `../flows/` and `../relationships/`. Add each new note here.

Instances: **rlwap4** is the build target. **rlwap2** is reference-only (fuller demo data; do not build there). **rlwhtm** is a Brazil-release instance, first built on 2026-11-25. **rlwbz1** is a Brazil patch 2 instance, first built on 2026-12-02.

## Any instance

| Doc | What it holds |
|---|---|
| [`Connecting_to_an_instance.md`](Connecting_to_an_instance.md) | How to connect the scripts and browser drivers to a sandbox, and the safety rules for writes |
| [`instance_record_ids.md`](instance_record_ids.md) | sys_ids of instance-created records that the findings docs describe by name (moved out of the findings 2026-12-02) |
| [`source_tag_convention.md`](source_tag_convention.md) | How demo records are tagged per table, and the exception for base-data fixes |

## rlwap4 (build target)

| Doc | What it holds |
|---|---|
| [`rlwap4_plugin_inventory.md`](rlwap4_plugin_inventory.md) | Release and ITAM plugin versions |
| [`rlwap4_roles.md`](rlwap4_roles.md) | ITAM roles present (global and scoped) and roles checked but absent |
| [`rlwap4_browser_validation.md`](rlwap4_browser_validation.md) | Driving the UI with Playwright: sign-in by the user, navigation, form gotchas |
| [`rlwap4_population_state.md`](rlwap4_population_state.md) | Row counts before any build (2026-10-22 snapshot; current counts are in `../../manifests/`) |
| [`rlwap4_ham_baseline.md`](rlwap4_ham_baseline.md) | Existing hardware data before the HAM build, and catalog approval rules |
| [`rlwap4_sam_baseline.md`](rlwap4_sam_baseline.md) | SAM data before the SAM build, and how installs enter the platform |
| [`rlwap4_sam_ui_tour.md`](rlwap4_sam_ui_tour.md) | Software Asset Workspace screens and the data each needs |
| [`rlwap4_contract_notes.md`](rlwap4_contract_notes.md) | Contracts: state not writable over REST, activation effect on assets, rate cards and expense lines, server-side build |
| [`rlwap4_os_inventory.md`](rlwap4_os_inventory.md) | Computer CIs: make versus operating system |

## rlwap2 (reference only)

| Doc | What it holds |
|---|---|
| [`rlwap2_plugin_inventory.md`](rlwap2_plugin_inventory.md) | ITAM plugin and app inventory |
| [`rlwap2_Table_Schema_Reference.md`](rlwap2_Table_Schema_Reference.md) | Table inventory and field overview for CMDB, HAM, SAM and CCM, generated on Patch 2 (moved from `tables/` 2026-12-02; mostly `UNVERIFIED`, the per-table docs are the source) |
| [`rlwap2_population_state.md`](rlwap2_population_state.md) | Row counts |
| [`rlwap2_scheduled_jobs.md`](rlwap2_scheduled_jobs.md) | ITAM scheduled jobs |
| [`rlwap2_job_summaries.md`](rlwap2_job_summaries.md) | What each HAM, ITAM Common, SAM and EAM scheduled job does, read from its script (merged from four per-product notes on 2026-12-02) |
| [`rlwap2_patch5b_reverification.md`](rlwap2_patch5b_reverification.md) | Patch 5b re-verification of the HAM findings (2026-11-19) |

## rlwhtm

| Doc | What it holds |
|---|---|
| [`rlwhtm_seeded_data.md`](rlwhtm_seeded_data.md) | What the platform's seeded SAM data is and who created it |
| [`rlwhtm_brazil_build_notes.md`](rlwhtm_brazil_build_notes.md) | First ITAM Demo Builder build on Brazil patch 1: REST roles, laptop refresh run |

## rlwbz1

| Doc | What it holds |
|---|---|
| [`rlwbz1_brazil_patch2_first_build.md`](rlwbz1_brazil_patch2_first_build.md) | First builds on Brazil patch 2: missing manufacturers, the classic catalog page redirecting to a portal, why a build-created asset cannot be offered on the refresh order, catalog request approval setup (group, rules, engine property), the portal order driver, and the AI agent sourcing run |
| [`rlwbz1_brazil_patch2_validation.md`](rlwbz1_brazil_patch2_validation.md) | Whether this repo holds on Brazil patch 2 (read-only check, 2026-12-29): what the ITAM AI agents still need there, the repair agent run, five HAM workflows run live, changed AI behaviour, apps not installed, flow and table differences, result per script |
