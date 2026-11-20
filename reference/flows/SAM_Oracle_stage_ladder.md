# SAM Oracle stage ladder (Database, Per Processor): from nothing to a computed position

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: com.snc.samp.oracle Active, sn_itam_samp 4.1.7 | Verified: 2026-11-12 (rlwap4, rung E probes builds `sam-oracle-probe-2026.11.12.5` (VMware duplicate check, Multitenant GLAS feature input, hard partitioning two GLAS inputs) and `.6` (cloud BYOL to the install step), see "Rung E probes"; Probe F complete: Standard NUP seeded from DBA user CIs and a device allocation, build `sam-oracle-probe-2026.11.12.2`, script 105 verify PASS; E2b/E2c `rights_needed` re-read at host, vcenter and restored cluster, build `sam-oracle-probe-2026.11.12.1`; earlier probes 2026-11-11 (rlwap4, probes D-DIAG (script `103`, build `sam-oracle-probe-2026.11.10.3`) and OPT-2 (script `104`, build `sam-oracle-probe-2026.11.10.4`),  probes A to H, A9, A9b, A9c, A9d, A9e, I, I4, options D1 to D5 and multitenant E1, E1e, E2, E2 VMware V10 to V12 (manual install, script `scripts/101`, build `sam-oracle-probe-2026.11.10.1`), E2b/E2c reconlevel host and vcenter (script `scripts/102`, build `sam-oracle-probe-2026.11.10.2`), scripts `scripts/75` to `102`)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

Purpose: how to get Oracle Database data on the platform into a given state, rung by rung, so a demo build can stop at the stage a story needs. Pack-level rules (metrics, options, partitioning, multitenant, tables): `reference/tables/SAM_Publisher_Packs_Oracle.md`. Host CI field needs: `reference/tables/SAM_Server_CI_Data_Requirements.md`. `UNVERIFIED` = not yet run.

## Prerequisites (verified on rlwap4)

- Plugin `com.snc.samp.oracle` active; Oracle metric group with metrics **Per Processor** (`per processor for oracle`), **Named User Plus** (`named user plus for oracle`), **Employee** (`Employee for Oracle`).
- Property `com.snc.samp.ire.datasource.integration` = **true** (it was recorded false in earlier docs; true on 2026-11-06). The scheduled jobs process third-party data only when it is true.
- Content: `samp_oracle_option_set` 33 options, `samp_oracle_multitenant_rule` 4 rows, `samp_processor_factor_map` rows (Xeon 0.5), name mappings in `cmdb_sam_sw_name_mapping` for `cmdb_ci_db_ora_instance` (product "Database Server"), WebLogic, GlassFish, MySQL, cloud database.
- The Oracle calculators (`SamOracleLicenseCalculator`, `SamOraclePerProcessorLicenseCalculator`, `SamOracleNamedUserPlusLicenseCalculator`, `SamOracleEmployeeLicenseCalculator`, `SampProductCalculatorOracle`) are `protected`; rules below are from observed results, not code.

## Ladder A: one Enterprise database on one physical host, Per Processor

| Rung | Action | Platform result (read 2026-11-06) |
|---|---|---|
| A1 | Send host CI + `cmdb_ci_db_ora_instance` through the IRE (`sn_cmdb.IdentificationEngine.createOrUpdateCI`, data source `ServiceNow`) with relation `Runs on::Runs`, **instance as parent (index of the instance), host as child** | Both CIs inserted, relation inserted. Instance: `software_install` empty, `is_reconciled` false, `host` field stays empty (the relation is the link) |
| A2 | Run job **SAM - Software Asset Connections** (daily 08:00; Execute Now) | Creates one `cmdb_sam_sw_install` on the host CI: publisher Oracle, display name **Database Server Enterprise** (the edition is appended), version as sent, `discovery_source` ServiceNow; `active` **false**, `software_model` empty. Creates the discovery model, normalized (product **Database**, `norm_edition` Enterprise, `norm_version` 19c from 19.0.0.0). Fills the instance's `software_install` |
| A3 | Give the discovery model a software model: platform class `sn_itam_samp.AutomaticSMRCreation.stampNewSoftwareModelsOnDiscoveryModels(norm_publisher, norm_product)` (same call as script 31; `com.snc.samp.automaticsmcreation` is false so the weekly job does not do it) | Model **Oracle Database Enterprise** (`edition` Enterprise, `product` Database, `created_source` system_property) stamped on the discovery model. The 5 older Oracle sample models have no product/edition and are not matched |
| A4 | Run job **SAM - Deduplicate Install Table** | Install `active` true, `deduplicated` true (this is what activates a Connections-created install) |
| A5 | Create the entitlement: `alm_license`, model Oracle Database Enterprise, metric **Per Processor** (group Oracle), `product_type` full, `agreement_type` generic, `purchased_rights`, `unit_cost`, `data_source` manual (as `SAM_Entitlement_Records.md`) | `rights` and `allocations_available` = purchased rights; the model's `install_count` becomes 1 after the install-count job |
| A6 | Run **SAM - Software License Reconciliation** (Execute Now, about 5 s) | Install gets `software_model` and `is_reconciled` true. Result chain created: `samp_product_result` (Database), `samp_software_model_result` (Enterprise), `samp_license_metric_result` (Per Processor) with the numbers below |

### Observed numbers (probe: 1 host = 2 sockets x 8 cores, Xeon Gold 6426Y; entitlement 6 rights; no allocation)

| Field (`samp_license_metric_result`) | Value | Reading |
|---|---|---|
| `rights_needed` / `rights_consumed` | 8 / 8 | 2 x 8 cores x core factor 0.5 = **8 processors**; `cpu_core_count` is cores **per processor** |
| `rights_owned` / `not_allocated` / `unused_rights` | 6 / 6 / 6 | owned entitlement, none allocated to the host |
| `licenses_available` | **-2** | shortfall |
| `unlicensed_installs` | 1 | product and model results status 1 (non-compliant) |
| `allocated_in_use` / `rights_used` | 0 / 0 | consumption counts only after allocation (A7, `UNVERIFIED`) |

Core factor lookup worked from `cpu_name` "Intel(R) Xeon(R) Gold 6426Y" without extra mapping (factor 0.5). That answers an earlier open question for Xeon names already in `samp_processor_factor_map`.

### Probe B: allocation to the host (rungs A7, A8; verified 2026-11-06)

Allocation is the UI form `alm_entitlement_asset` (License > Device Allocations > New; driver `scripts/ui/sam-allocate-license-ui.mjs`, needs `PW_CDP=http://localhost:9222`). For Per Processor, `allocated_to` is the **physical host CI** and `quantity` is processors. Each reconciliation below is a fresh run.

| Step | State | `samp_license_metric_result` read | Position |
|---|---|---|---|
| B0 (= A6) | owned 6, allocated 0 | needed 8, used 0, not_allocated 6, available **-2** | model result status 1, install `unlicensed_install` true |
| B1 | owned 6, allocated **6** to host (RR0001026) | `rights_needed` drops to **2** (need net of allocation), `rights_used` 6, `allocated_not_in_use` **6**, `allocated_in_use` 0, available **-2** | still status 1, install still unlicensed |
| B2 | owned **10** (license `purchased_rights` edited), allocated **6 + 2 = 8** (second allocation row) (RR0001027) | `rights_owned` 10, `rights_consumed` 8, `rights_used` 8, `allocated_in_use` 6, `not_allocated` 4, `unused_rights` 2, available **+2**, `rights_needed` empty | model result **status 0**, `unlicensed_installs` 0, install `unlicensed_install` **false** |

Reading: compliance needs owned rights allocated to the host up to the computed need (8). Allocating fewer than needed leaves the position short even though rights are owned (B1: allocated rights show as "not in use" while the shortfall remains). The exact meaning of `allocated_in_use` 6 / `not_allocated` 4 at B2 (second row not shown separately) is `UNVERIFIED`. `over_licensed_amount`, `potential_savings` and `total_spend` stayed 0 at B2 because the license `cost` was 0 (script-created); explained and fixed in probe A8 below.

### Probe A8: cost, spend and potential savings (verified 2026-11-06, RR0001028)

| Field | Before | After | Why |
|---|---|---|---|
| `alm_license.cost` (total cost) | 0 | 475000 | `cost` has **no server-side calculation**. Only the license form's client scripts compute it (unit_cost x purchased_rights, prorated for subscriptions); the onLoad script "Update total_cost on load W" saves it through `SAMPAjaxProcessor.fixEntitlementTotalCost` when the form is opened. A license created or edited by script/REST keeps `cost` 0. Real flow: open the license form in the UI (`scripts/ui/sam-open-license-cost-ui.mjs`, `DRY_RUN=0`) or enter the license on the form |
| `samp_license_metric_result.total_spend` / `avg_price` | 0 / 0 | 475000 / 47500 | Read from `alm_license.cost` at the next reconciliation (a fresh run, RR0001028) |
| `over_licensed_amount` | 0 | 95000 | spare rights (2) x `avg_price` (47500). Needs cost first |
| `potential_savings` | 0 | **still 0, by design** | Not written by reconciliation. It is the roll-up of **reclamation candidates** (`samp_sw_reclamation_candidate.potential_savings`, set by job class `UpdateReclamationCandidates` from the install's `license_metric_result.avg_price`; an `samp_override_license_cost` row with `license_cost` > 0 overrides the price). Metric results show non-zero savings only where a candidate exists for their installs (Per Device 239, User Subscription 52.8 on this instance). Spare rights alone never produce savings |

So an **over-licensed** story is: entitlement with cost (open it in the UI), spare rights, reconcile, then read `over_licensed_amount`. A **potential savings** story additionally needs a reclamation candidate on an install of that model: walked in Probe A9 below.

### Probe A9: potential savings through a reclamation candidate (2026-11-06, script `scripts/84-sam-oracle-reclamation-inputs.server.js`, build `sam-oracle-probe-2026.11.06.4`)

Ladder (Enterprise install `Database Server Enterprise` on ITD-ORA-LNX01, Per Processor in use, `avg_price` 47500):

| Rung | Action | Platform result |
|---|---|---|
| A9.1 | Reclamation rule: Installed Software, `last_used_date`, 90 days, notify, 14 days, group Software, **plus `samp_m2m_rule_product` row for the product "Database"** (the Oracle install's `norm_product`). The rule form offers no "Oracle CI" `applies_to`; that choice exists only on the candidate | Rule created. The existing rule (Acrobat, Photoshop, Visio, Project) was left alone |
| A9.2 | Install: `assigned_to` = a user, `last_used` = a date older than the threshold (150 days before the run). Server side (the install table denies all writes by ACL; same stand-in as script 30) | Install keeps both values through reconciliation |
| A9.3 | Usage row via `global.SAMPSoftwareUsageDataSourceIntegration.createOrUpdateCI` (same call as script 38), `reclamation_type` `last_used_date`, host CI + product Database + user | `samp_sw_usage` row 1, status INSERT |
| A9.4 | Run job **SAM - Identifying New Reclamation Candidates** (`SncTriggerSynchronizer.executeNow` on the `sysauto_script`, finishes in seconds, `samp_job_log` status completed) | Candidate **RCC0000036** on the Enterprise install: state **11 Ready**, `justification` low_usage, `applies_to` installed_software, `potential_savings` **47500** (the install's `license_metric_result.avg_price`), user and group copied, name "Remove Database Server Enterprise", `samp_m2m_candidate_install` row created by the platform |
| A9.5 | Run **SAM - Updating Existing Reclamation Candidates** then **SAM - Software License Reconciliation** | Candidate unchanged. Enterprise Per Processor result: `potential_savings` **47500** (equals the candidate), `over_licensed_amount` 95000, owned 10 / consumed 8 / available 2. Install `license_metric_result.potential_savings` 47500 |

Findings and traps:

- **`potential_savings` on the metric result is the sum of its installs' candidate savings.** Baseline was 0 on every Oracle result; after one candidate the Enterprise Per Processor result shows 47500 and `over_licensed_amount` stays a separate value (spare rights x `avg_price`, 95000). Both can show on one result: over-licensed 2 rights, plus one reclaimable install.
- **An empty `last_used` counts as unused.** The same job run also created **RCC0000037** on the *Standard* install (no usage row, no owner, never given a stale date): state **10 Attention Required** (notify_user true, no user), `potential_savings` **950** (the Standard install's result is Named User Plus, `avg_price` 950), and the Standard Named User Plus result shows `potential_savings` 950. For a story with one candidate, the other Oracle installs must be outside the rule's products, have a recent `last_used`, or be given a non-stale usage row first. An Attention Required candidate still feeds the savings roll-up.
- **Savings price follows the install's current metric result.** Enterprise (Per Processor in use) 47500 per candidate, not 950 (NUP price). Standard (NUP wins) 950 per candidate, not the 17500 Per Processor price. If the metric on the install changes (Probe C/G), the candidate savings follow at the next insert or update job.
- **Usage trap:** `samp_sw_usage.norm_publisher` references `samp_sw_publisher` (take it from `samp_sw_product.publisher`), not the install's `norm_publisher` (a `core_company` id). The wrong value fails with status `failure` and message "insert or update failed" (BR "Check product and publisher match"). The usage class also needs a user (payload `user` or the CI's `assigned_to`); the Oracle host CIs have none.
- **Per Processor owner for a database server is a stand-in.** Notify_user needs a user, so the DBA owner (`David Loo`, resolved by name) is written on the install. Without an owner, set the rule's `notify_user` false or accept state 10.
- The weekly Updating job did not change the candidate or its savings.

#### Probe A9b: walk RCC0000036 to Closed Complete (2026-11-06, build tag `sam-oracle-probe-2026.11.06.5`, no new data written, UI clicks only)

| Step | User action (UI, `scripts/ui/ham-flow-ui.mjs`) | Result |
|---|---|---|
| A9b.1 | Candidate form, **Reclaim** (`#run_reclamation_workflow`) | State **12 Awaiting User**; within 30 s one `sysapproval_approver` row (`requested`) for the install owner (David Loo) |
| A9b.2 | Approval form, **Reject** (`#reject`, comment) | After about 50 s candidate state **14 Awaiting Revocation**, `reclamation_error` empty |
| A9b.3 | Candidate form, **Close Complete** (`#recc_close_complete`) | State **15 Closed Complete**, `active` false, `software_install` link cleared, `potential_savings` stays 47500 on the candidate |
| A9b.4 | Run **SAM - Software License Reconciliation** | Enterprise Per Processor result: `potential_savings` **0** (was 47500), `over_licensed_amount` still 95000, available 2. The roll-up counts only open candidates; a closed one drops out |
| A9b.5 | Run job class `sn_now_assist_sam.SamReclamationEntityDataUtil().process()` | **No `samp_reclaim_entity_analysis` row for Database.** The class counts only candidates in state **11 Ready** with `justification` low_usage and `applies_to` installed/subscription software, and deletes rows for products with none. RCC0000036 is 15 and RCC0000037 is 10, so Database has no row |

Traps from A9b:

- **Close Complete does not remove the install** (same as RCC0000022): the Enterprise install stays active with owner and `last_used` 2026-06-09. Re-running the candidate job would therefore create a new Ready candidate for it (UNVERIFIED, not run).
- **To show Database in `samp_reclaim_entity_analysis` (and in the Now Assist reclamation rule suggestion), keep a candidate at state 11.** Walk a candidate only after staging another Ready one, or stop at 11 for that story. Candidates at 10 (RCC0000037) or 12 or later do not count.
- **Savings story ladder for Oracle:** Ready candidate = potential savings on the metric result and a row in entity analysis; Closed Complete = both disappear (realised savings are not on the metric result). Entity analysis needs the job class run directly: the `executeNow` path on "SAM - Collect Reclamation Entity Data" did not populate it (before and after the walk the table had 0 Database rows; other products refreshed only when the class ran).

### Probe C: Named User Plus on the same model (2026-11-06, RR0001029 to RR0001031) - counts only when Per Processor is not in use (see "Probe C resolution")

Setup (real flow): second license on model Oracle Database Enterprise, metric **Named User Plus**, 100 rights, unit cost 950, created through the workspace UI (`scripts/ui/sam-create-entitlement-ui.mjs`, Build then Publish; the form computed `cost` 95000 itself). Client access: 30 rows in `samp_sw_client_access` (script `scripts/76-sam-oracle-nup-client-access.server.js`: `name` ORA-NUP-USER-nn, `type` authorized_user, `count` 1, `application` = the Oracle instance CI, `software_model`, `source` tag).

| Observation | Value |
|---|---|
| NUP metric result created for the model | yes: `rights_owned` 100, `total_spend` 95000, `over_licensed_amount` 95000, `licenses_available` 100 |
| NUP `rights_consumed` / `rights_used` / `rights_needed` | **0 / 0 / empty** after three reconciliations |
| Client access rows | `is_reconciled` true, linked to the Database `product_result`, but `unlicensed_client_access` **true**, `license_metric_result` and `software_model_result` **empty** |
| Setting the deprecated `database_instance` reference on all 30 rows | no change |
| `type` choices on the table | only CAL-style (user_cal, device_cal, authorized_user, user/device CAL, value units, sensor subscription); no plain user/device. `authorized_user` was a guess for Oracle: `UNVERIFIED` whether any type is right for NUP |

Working hypotheses, revised after the ServiceNow docs and community (see "What the docs say" below; not yet tested on the instance): (1) the `type` is wrong: `authorized_user` is documented as **IBM only**; Oracle likely needs User CAL, Device CAL or User/Device CAL; (2) the client access record is not linked to the installed host: the form has a **Devices with Installations** tab (`samp_sw_client_access_installed_device`) listing the CIs the server is installed on, and a **Users** tab ("Database user", `samp_sw_client_access_breakdown_user`) / Devices tab (`samp_sw_client_access_breakdown_device`) where users or devices are assigned; `count` is documented as populated from those; (3) NUP rights needed will be 25 x 8 cores = 200 (Xeon core factor may not apply to NUP; `UNVERIFIED`), so 100 owned will show a shortfall once counting works. The earlier hypothesis "one metric per install" is contradicted by the docs: if a client access record exists for a database server, only NUP applies even with Per Processor licenses.

#### Probe C step results (2026-11-06) - hypotheses 1 and 2 tested, NUP still not counting

| Step | Change (scripts 77, 78) | Reconciliation | Result |
|---|---|---|---|
| C1 | all 30 rows `type` user_cal; 30 rows in `samp_sw_client_access_installed_device` (client access + host CI `ITD-ORA-LNX01`) | RR0001032 | NUP consumed 0; rows still `unlicensed_client_access` true, `license_metric_result` / `software_model_result` empty |
| C2 | one user (Abel Tuter) on row ORA-NUP-USER-01 via `samp_sw_client_access_breakdown_user` (`user_type` user_cal) | RR0001033 | no change on that row or the result |

Also verified: the entitlement publish created the model's metric attributes (`samp_sw_metric_attribute`: `min_user_per_processor` 25 and `max_size_on_cloud` unlimited for NUP), so the minimum is configured. Model flags `auto_generate_client_access_for_allocations` and `license_all_installs_accessed_by_clients` are both false. The install (`cmdb_sam_sw_install`, last updated 20:38) is still attached to the Per Processor result. Still open: whether the install must be released from the Per Processor result first, whether `application` / `database_instance` must point at something other than the instance CI, and what links a client access row to a software model result (no client access row has ever reached one on this instance: the table was empty before the probe, so there is no working example to copy).

#### Probe C resolution (2026-11-06, script `scripts/79-sam-oracle-probe-retire-pp.server.js`): one metric per model per install

**Cause found: a Per Processor entitlement in use on the same model blocks Named User Plus.** Client access rows are not counted while an in-use Per Processor license exists for the model. Nothing was wrong with the client access rows (`user_cal`, `application` = instance CI, no Users tab entries needed).

| Step | State | Result (fresh reconciliation each) |
|---|---|---|
| C3 | Per Processor license (probe:O1) `install_status` set to **Retired (7)**, NUP in use; reconcile | NUP metric result: `rights_owned` 100, **`rights_needed` 200, `rights_consumed` 200**, `licenses_available` **-100**, `unlicensed_installs` 1. All 30 client access rows now carry `software_model_result` and `license_metric_result` (the NUP result) |
| C4 | Per Processor restored to In use (1); reconcile | Back to baseline: Per Processor owned 10 / consumed 8 / +2; NUP consumed 0, available 100; rows unlinked again |

- **The 200 is the NUP minimum:** 25 per processor (attribute `min_user_per_processor`) x 8 cores (2 sockets x 8 cores; the Xeon 0.5 core factor was **not** applied) beat the 30 actual users. This confirms the docs example. With 100 rights owned the position is short by 100.
- Rows stay `unlicensed_client_access` true while the NUP position is short; they turn false once owned rights >= 200 (verified, Probe D).
- **Business rule trap:** "Verify no invalid breakdown" on `samp_sw_client_access` deletes all `samp_sw_client_access_installed_device` rows on save when the model product is Oracle Database. That tab is not the link for Oracle DB (the `application` field is); the C1 host rows were not needed.
- The calculator script includes (`SamOracle*LicenseCalculator`, `SampProductCalculatorOracle`) are protected: their `script` reads back empty over REST, so rules come from observed results.
- **Demo consequence:** one model cannot show Per Processor and NUP at once. For a NUP story use a model/host with only the NUP license in use. Side by side works with a second host on a different edition: see Probe E.

### Probe D: Named User Plus compliance walk (2026-11-06, Enterprise model, Per Processor retired)

Steps (each a fresh reconciliation; Per Processor `install_status` 7 via script 79, NUP `purchased_rights` edited, license form opened in the UI so `cost` recomputes with `scripts/ui/sam-open-license-cost-ui.mjs`):

| Step | NUP owned | Result (`samp_license_metric_result`) | Client access rows (30) |
|---|---|---|---|
| D1 (= C3) | 100 | needed/consumed **200**, available **-100**, unlicensed installs 1 | linked, `unlicensed_client_access` true |
| D2 | **200** (cost 190000) | consumed 200, available **0**, unlicensed installs 0, `over_licensed_amount` **0**, `rights_used` 200 | all 30 **`unlicensed_client_access` false**, linked to the NUP result |
| D3 | **250** (cost 237500) | consumed 200, available 50, `over_licensed_amount` **47500** (50 x 950), `total_spend` 237500 | still licensed |

Reading: rows turn licensed as soon as owned >= consumed. `over_licensed_amount` needs spare rights above the computed need (owned 200 = need 200 shows 0). Restoring Per Processor to In use (1) returns NUP to consumed 0 and unlinks the rows (see C4); Per Processor 10 owned / 8 consumed / +2.

### Probe E: Per Processor and Named User Plus side by side (option 3, 2026-11-06, build `sam-oracle-probe-2026.11.06.3`)

**A second model is the way:** one model cannot show both metrics (Probe C resolution), so a second host carries a different **edition**, which gives a second model (models are keyed by product + edition). Built through the real flow, Ladder A rungs:

| Rung | Action | Result |
|---|---|---|
| E1 | Script 80: IRE host `ITD-ORA-LNX02` (2 sockets x 8 cores, Xeon) + `cmdb_ci_db_ora_instance` `ORCLPRB2` with **edition `Standard`**, relation instance parent / host child | Both inserted, relation inserted |
| E2 | Job **SAM - Software Asset Connections** | Install **Database Server Standard**, discovery model `norm_edition` Standard, `norm_product` Database, `norm_version` 19c; install `active` false |
| E3 | `stampNewSoftwareModelsOnDiscoveryModels` (as A3) | Model **Oracle Database Standard** (edition Standard) |
| E4 | Job **SAM - Deduplicate Install Table** | Install `active` and `deduplicated` true |
| E5 | NUP license on the new model through the workspace UI (`scripts/ui/sam-create-entitlement-ui.mjs "Oracle Database Standard" "Named User Plus" 50 950`; form computed cost 47500); script 81 tags it and adds 10 client access rows `ORA-NUP2-USER-nn` (`application` = `ORCLPRB2`) | Publish created the model attributes: `min_nups` **5**, `max_sockets_per_server` 4, `max_size_on_cloud` 16, `min_nups_on_cloud` 0 |
| E6 | Reconcile | Three Oracle Database results in one run: **Enterprise / Per Processor** owned 10, consumed 8, available +2; **Enterprise / NUP** (250 owned, left from probe D) consumed 0, rows none (blocked by the in-use Per Processor on the same model); **Standard / NUP** owned 50, consumed per Probe F, rows linked and licensed |

Standard NUP minimum is a flat **5** (`min_nups`), not 25 per processor as on Enterprise. The model-level metric attribute names differ by edition (Enterprise `min_user_per_processor` 25; Standard `min_nups` 5).

### Probe F: client access `type`, `count` and Users tab effect on NUP consumption (Standard model, minimum 5)

10 rows, row 01 `count` 20, the others 1 (so a counted total would be 29); each line a fresh reconciliation:

| Setup | `rights_consumed` |
|---|---|
| all rows `user_cal`, no Users tab entries | 5 (minimum only) |
| all rows `user_cal`, each row with a distinct user on the Users tab (`samp_sw_client_access_breakdown_user`) | 5 |
| row 01 `count` 20, `user_cal` | 5 |
| all rows `device_cal` | 5 |
| rows 01-05 `user_cal`, 06-10 `device_cal` | 5 |
| all rows **`user_device_cal`** | **29** (9 x 1 + 20; `count` is honoured), available 21, `over_licensed_amount` 19950 |

**Finding: on this instance only client access rows of type `user_device_cal` add to the Oracle NUP count** (`user_cal`, `device_cal` and a mix of the two stayed at the minimum). Users tab entries made no difference. Consumed = larger of minimum and the sum of `count` (29 > 5). Why `user_cal` and `device_cal` are ignored is `UNVERIFIED` (calculators are protected); the EE walk in probes C/D used `user_cal` and always read the minimum (200 > 30), so it never showed this. For an NUP story that must show users above the minimum, create rows as `user_device_cal`. Rows left in that state.

### Probe G: Per Processor on the Standard model (2026-11-06, Standard host 2 sockets x 8 cores, `max_sockets_per_server` 4)

Setup: license on model Oracle Database Standard, metric **Per Processor**, 4 rights, unit cost 17500 (UI: `scripts/ui/sam-create-entitlement-ui.mjs "Oracle Database Standard" "Per Processor" 4 17500`; form computed cost 70000; tagged `probe:O4-PP-STD` afterwards). Each line a fresh reconciliation.

| State | Standard Per Processor result | Standard NUP result | Install `license_metric_result` |
|---|---|---|---|
| PP (4 rights) and NUP (50 rights, 10 client access rows) both In use | owned 4, **consumed 0**, available 4, over-licensed 70000 | owned 50, consumed **29**, available 21 (unchanged) | the NUP result |
| NUP retired (script 82, status 7), PP In use | owned 4, **consumed 2**, available 2, `unused_rights` 2, over-licensed 35000, unlicensed installs 0 | owned 50 (retired license still reported), consumed 0 | the PP result |

Findings:
- **The block runs the opposite way on Standard.** On Enterprise an in-use Per Processor license blocks NUP (Probe C resolution). On Standard, with client access rows present, **NUP wins and Per Processor shows consumed 0**. So the rule is not "Per Processor first": the edition decides which metric the install lands on (Enterprise: PP when in use; Standard: NUP when client access rows exist). Why is `UNVERIFIED` (calculators are protected).
- **Standard processor count = sockets, no core factor.** 2 sockets x 8 cores gives consumed **2**, not the Enterprise 8 (2 x 8 x 0.5). The `max_sockets_per_server` 4 cap was not reached (2 < 4); a host with more than 4 sockets is `UNVERIFIED`.
- For a **Standard Per Processor story** retire or omit the Standard NUP license (and its client access rows decide nothing once NUP is retired). For a **Standard NUP story** keep NUP in use; a Per Processor license on the same model then sits unused.
- The Standard NUP license was set back to In use (1) afterwards; the new Per Processor license is left In use (consumed 0 while NUP is in use).

### Probe H: Enterprise NUP above the minimum (2026-11-06, scripts 82/83, Per Processor O1 retired with script 79 logic)

Setup: the 30 rows `ORA-NUP-USER-01..30` set to type **`user_device_cal`**, `count` 8 each (total **240** > the 200 minimum = 25 x 8 cores). NUP license 250 rights. Per Processor (probe:O1) `install_status` 7 for the run.

| Result (Enterprise NUP) | Value |
|---|---|
| `rights_consumed` | **240** (follows the counts; the 200 minimum no longer applies) |
| `licenses_available` / `over_licensed_amount` | 10 / 9500 (10 x 950) |
| `unlicensed_installs` | 0 |

Restoring Per Processor to In use (1) and reconciling returned the baseline: Enterprise PP owned 10 / consumed 8 / +2, Enterprise NUP consumed 0 (blocked). Standard NUP stayed 50 / 29 / 21. The 30 rows were **left** as `user_device_cal` count 8; to restore the earlier state set `user_cal`, count 1 (script 83 with `CLIENT_TYPE`/`ROW_COUNT` edited). An Enterprise NUP story that shows users above the minimum: rows `user_device_cal` whose counts sum above 25 x cores, NUP in use, Per Processor retired.

#### What the docs say (ServiceNow docs and community, read 2026-11-06)

- NUP licenses all users and devices accessing the database, options, packs and WebLogic. Minimums: SE/SE1 5; SE2 10 per database server (max 16 CPU threads); EE the larger of 25 per processor or users + devices; WebLogic SE 10 per processor, WebLogic EE 10 per core. Calculation: minimum attribute x processors (SE) or cores (EE) of the underlying server, compared with actual users + devices, larger wins (example 25 x 8 cores = 200 > 20 users, so 200 consumed).
- Per Processor: processor cores x Oracle core factor (2 CPUs x 4 cores x 0.5 = 4), on the underlying physical or cloud server; virtual and partitioned servers are not licensed directly.
- Client access: types User CAL, Device CAL, User/Device CAL (Authorized User and the value-unit types are IBM only). User types are assigned on the Users tab ("Database user" for Oracle), device types on the Devices tab; assigning stops double counting across records. `Source` is ServiceNow (auto-generated by job "SAM - Sync Auto-generated Client Access with DB Server Users", needs the Store app Data Collection for Oracle Global Licensing and Advisory Services and the model flag `auto_generate_client_access_for_allocations`) or Internal (manual). Model flag `license_all_installs_accessed_by_clients` changes the installed-devices step.
- Options and management packs must use the same metric as their parent database. Compliance depends on correct CMDB host/guest relationships. Community: "step-by-step guide is not really available, the process is tricky"; one thread reports NUP usage 0 until a matching client access record existed.
- Sources: servicenow.com docs "Add a software client access record in Software Asset Management classic", "Software Asset Management publisher pack for Oracle", community SAM forum threads "Oracle License entitlements and reconciliation questions", "How Oracle license reconciliation works?".

### Probe A9c: new candidate after Close Complete (2026-11-06, Execute Now of "SAM - Identifying New Reclamation Candidates")

Run after RCC0000036 reached Closed Complete (state 15) on the Enterprise install (owner and `last_used` 2026-06-09 unchanged).

| Read after the job | Result |
|---|---|
| New `samp_sw_reclamation_candidate` for the Enterprise install | **None.** The job ran with no error; no candidate was created or updated (all candidates dated 21:36, none at the run time) |
| Database row in `samp_reclaim_entity_analysis` | Table still empty, so `SamReclamationEntityDataUtil().process()` has nothing in state 11 (Ready) to count for Database; not run |

Reading: a Closed Complete candidate is not reopened or replaced by the identification job while the install stays active and the cause is unchanged. To get a Database row in the analysis table, a Ready (11) Database candidate must exist: create one on a different install (for example give the Standard install a usage row to clear RCC0000037, or build a new install), not by re-running the job on the closed one. Whether the closed candidate blocks a new one for a fixed period is `UNVERIFIED`.

### Probe A9d: recent usage on the Standard install does not withdraw an existing candidate (2026-11-06, script `scripts/85-sam-oracle-standard-recent-usage.server.js`, build `sam-oracle-probe-2026.11.06.6`)

Inputs written (dry run first): owner David Loo and `last_used` 10 days ago on the Standard install, plus one `samp_sw_usage` row on host ITD-ORA-LNX02 (status INSERT). Then "SAM - Identifying New Reclamation Candidates" was run with Execute Now.

| Read after the job | Result |
|---|---|
| RCC0000037 (Standard) | **Unchanged**: state 10 Attention Required, savings 950, `user` still empty, no `reclamation_error` |
| New candidates | None |

Reading: the identification job only **creates** candidates; it does not re-validate, withdraw or fill in existing ones, so adding usage or an owner afterwards does not clear an Attention Required candidate (its `user` is stamped at creation). To get rid of it the user acts on the candidate (reject / cancel in the UI, as RCC0000036 was walked) or the record is deleted (needs confirmation). To avoid the trap, give the install its owner and recent `last_used` **before** the first run of the job. 

**Walked through the UI (2026-11-06, `scripts/ui/ham-flow-ui.mjs`, build `.6`)**: an Attention Required candidate offers **Close Skipped**, **Reclaim**, Delete and Update (no Reject; that is on the user's approval task). Close Skipped first refuses with "mandatory fields are not filled in: User", because the candidate was created with an empty `user`. Fill **User** on the form (the install owner), then click Close Skipped: state goes to **16 (Closed Skipped)**. After "SAM - Software License Reconciliation" the Standard NUP `potential_savings` drops **950 to 0** (`over_licensed_amount` 19950 and `licenses_available` 21 unchanged). Closed Skipped is therefore the way to clear an unwanted candidate and its savings without deleting it.

### Probe A9e: a Ready (state 11) Database candidate and its `samp_reclaim_entity_analysis` row (2026-11-06, scripts `scripts/87` and `88`, build `sam-oracle-probe-2026.11.06.8`)

Goal: a candidate that stays at state 11 so the entity analysis table carries a Database row. Ladder (new Enterprise host `ITD-ORA-LNX04`, 1 socket x 4 cores, instance `ORCLPRB4`, edition Enterprise), inputs set **before** the identification job ran:

| Rung | Action | Result |
|---|---|---|
| A9e.1 | Script 87: IRE host + instance (instance parent, relation `Runs on::Runs`), then job **SAM - Software Asset Connections** | Install "Database Server Enterprise" created, inactive, reusing the existing Enterprise discovery model (no stamp work needed once a model exists) |
| A9e.2 | Job **SAM - Deduplicate Install Table** | Install `active` true |
| A9e.3 | Script 88: install `assigned_to` David Loo and `last_used` 150 days ago, one `samp_sw_usage` row (same as script 84 steps 2 and 3); the rule from A9.1 already covers the product | Usage status INSERT |
| A9e.4 | Job **SAM - Software License Reconciliation** (about 30 s) | Install gets the Enterprise model and the Per Processor result (`is_reconciled` true, `unlicensed_install` false). Per Processor now consumed 10 of 10: available 0, `over_licensed_amount` 0 (was 2 spare, 95000) |
| A9e.5 | Job **SAM - Identifying New Reclamation Candidates** | **RCC0000043**: state **11 Ready**, `low_usage`, `installed_software`, savings **47500**, `user` David Loo (filled because the owner existed first), rule A9.1. **No second candidate for the Closed Complete Enterprise install on LNX01** (confirms A9c) |
| A9e.6 | `new sn_now_assist_sam.SamReclamationEntityDataUtil().process()` in a background script, then reconcile | Row in `samp_reclaim_entity_analysis`: product Database, `rec_candidates_applies_to` installed_software, `total_potential_savings` 47500, `install_devices_with_rec_candidates` 1 of `total_install_devices` 4. Enterprise Per Processor result `potential_savings` **47500** |

Traps from A9e:

- **The candidate's `user` is the install's owner at the moment the job runs.** With the owner in place first, the candidate is born Ready (11); without it, Attention Required (10), as in RCC0000037 (A9d).
- **A Ready candidate only needs its own install to be stale; the other Database installs stay out of the way** because they already have closed or open candidates. One job run produced exactly one new candidate.
- **`samp_reclaim_entity_analysis` reads as empty over REST for the integration user (0 rows, or 403 with a dot-walked filter), although the table is populated.** Check it server side (`GlideAggregate` count in a background script) or in the UI. The table holds one row per product (8 rows now: Database, Project, Visio, Photoshop, Acrobat, DocuSign, Slack, Asana).
- A new install added to a model with spare rights changes that model's position: the extra host used the last 2 spare Enterprise Per Processor rights, so the over-licensed story on the Enterprise model no longer shows spare rights. Restore by raising `purchased_rights` if that story is needed.
- To keep the row, leave RCC0000043 at 11; walking it (Reclaim and later) removes the Database row at the next run of the class (A9b.5).

### Probe I: Standard host above the socket cap (2026-11-06, script `scripts/86-sam-oracle-probe-host3-se2.server.js`, build `sam-oracle-probe-2026.11.06.7`)

Host `ITD-ORA-LNX03`: 8 sockets (`cpu_count` 8) x 4 cores, Xeon, instance `ORCLPRB3`. Built through the real flow (IRE, then platform jobs).

| Rung | Action | Result |
|---|---|---|
| I1 | IRE host + instance with `edition` **"Standard Edition 2"**, then job **SAM - Software Asset Connections** | Install "Database Server Standard Edition 2" created, but its discovery model stays **status `missed`** (empty `norm_product`/`norm_edition`): the content only normalizes certain `edition` strings ("Standard", "Enterprise"). **SE2 is not reachable with the strings tried**; see I4 |
| I2 | Re-send the same CIs through the IRE with `edition` **"Standard"** (instance UPDATE, host and relation NO_CHANGE, no duplicate), re-run Connections | The same install is renamed "Database Server Standard" and re-pointed to the existing Standard discovery model (already stamped with the Oracle Database Standard model) |
| I3 | Jobs **Deduplicate Install Table**, then **SAM - Software License Reconciliation** (run the dedupe first; reconciliation in the same second ran before the install was active) | Install active, `software_model` Standard, `is_reconciled` true |
| I4 | Script 89 (build `sam-oracle-probe-2026.11.06.9`): re-send ORCLPRB3 through the IRE with other `edition` strings (and `version`), run Connections each time, read `cmdb_sam_sw_discovery_model` | **"Standard Edition Two"**: `missed`. **"SE2"** (version 19.0.0.0 and 19.1.0): **`partially normalized`**, `norm_publisher` Oracle and `norm_product` Database set from a `samp_product_map` rule, but `norm_edition`, `norm_version` and `norm_type`-level package match empty, so no software model can be stamped. Restored with edition "Standard", version 19.0.0.0 (Connections, dedupe, reconciliation): the install is back on the Standard model |

SE2 normalization findings (Probe I4):

- Normalization is hash-based content: a `samp_product_map` rule (match on the discovery display name, e.g. "Database Server SE2") gives publisher and product; a `samp_package_map` rule (match on name + version hash) gives edition and version and makes the status `normalized`. The map tables hold hashes, not readable names, so the accepted strings cannot be listed.
- The package catalog (`samp_sw_package`, field `sw_product`, not `product`) **does** know SE2 for Database: editions "Standard Edition 2" (71 packages, versions such as 19.1.0, 19.7, 19.14, 19c), "SE2" (2 packages: 19.0.0.0 and 19.1.0), plus "Standard 2", "Standard Edition One", "Standard", "Enterprise". The content has the edition; the discovery-model name match is what fails.
- Tried and not normalized: "Standard Edition 2", "Standard Edition Two" (both `missed`), "SE2" (`partially normalized`, even with version 19.1.0 which exists as an SE2 package). "Standard" and "Enterprise" are the only strings that fully normalize on this instance.
- Not tried: a different `version` format with "SE2" (for example "19c"), and manual normalization of the discovery model in the UI (Software Discovery Models, set product/edition/version; the platform marks it manually normalized). A manual edit is a real user step and the likely route for an SE2 demo.
- For a demo today use edition **Standard** for Standard Edition 2 stories; the metric rules differ only in the minimum (SE2 10 per server vs Standard 5, see the licensing notes) and that difference is not modelled by the platform content tested here.

Result at the socket cap (cap `max_sockets_per_server` 4, host has 8):

- The install is **`unlicensed_install` true** with **no `license_metric_result`** and no `samp_license_consumption_details` row. It is **not capped at 4 processors, it is excluded**: with Standard Per Processor In use (4 rights) consumed stays **2** (host2 only), available 2.
- The platform creates a **removal candidate on its own** during reconciliation (RCC0000042): name "Remove : Oracle Database Standard", `applies_to` **oracle_ci**, `justification` invalid_configuration, `cmdb_ci` the host, **no reclamation rule**, `potential_savings` 0, state 10 Attention Required, `user` empty. Its text: Standard Edition may only be licensed on servers with a maximum of 4 sockets; the server has 8; uninstall it or correct the hardware product model's socket count (if the model has no socket count, all sockets are assumed occupied).
- Same outcome with the Standard NUP license in use (first reconcile, candidate created then) and after retiring it: the cap check does not depend on the metric.
- Socket count comes from the host `cpu_count` here (no hardware model socket count set).

Story recipe, "Standard Edition on a server that is too big": host with `cpu_count` greater than 4, instance edition **Standard**, install through Ladder A; expect an unlicensed install plus an oracle_ci removal candidate and no consumption. Probe state left: Standard NUP license (`probe:O3-NUP`) set to Retired (status 7) for this read; Per Processor `probe:O4-PP-STD` In use.

### Probe D (options): option usage, option model, option entitlement, allocation (2026-11-06, scripts `scripts/90`, `scripts/91`, build `sam-oracle-probe-2026.11.06.10`)

Not to be confused with the older "Probe D" (NUP compliance walk, above). Target: Enterprise instance `ORCLPRB1` on host `ITD-ORA-LNX01` (Per Processor in use). Two options sent: **Partitioning** (gets a model and a license) and **Diagnostics Pack** (deliberately gets none).

| Rung | Action | Result |
|---|---|---|
| D1 | Script 90: IRE payload, instance item with `related` `samp_oracle_options` rows (`option`, `currently_used` 'true', `version`), then Connections, then Reconciliation | Rows INSERT (IRE relatedItems operation INSERT). Connections creates **no install** for options. After reconcile: `unlicensed_option` **true**, `software_model` empty, `licensable` false, `product_result` = the Database product result (its `unlicensed_options` 2) |
| D2 | Script 91: create the option **software model** as a user does (manufacturer Oracle, product Database, `is_option` true, `database_option` = the `samp_oracle_option_set` row; reference, not a string). Platform names it "Oracle Database Partitioning", edition empty, status In Production. Reconcile | **No link yet**: the option row stays unlicensed, no `software_model`, `licensable` false. A model alone does not attach |
| D3 | Re-send the same rows through the IRE with the usage fields the feature-usage statistics carry: `detected_usage` 1, `currently_used` TRUE, `first_usage`, `last_usage`, `last_sample` (dates), `total_samples`, `sample_interval` (IRE operation UPDATE, no duplicate rows). Then Connections, Reconciliation | **Partitioning row links**: `software_model` set, `software_model_result` and `license_metric_result` created, `is_reconciled` true. Diagnostics Pack (no model) stays `unlicensed_option` true |
| D4 | Entitlement on the option model through the UI (`scripts/ui/sam-create-entitlement-ui.mjs "Oracle Database Partitioning" "Per Processor" 10 11500`, then tag `comments` `probe:D-PART`) and Reconcile | Per Processor result for the option model: `rights_owned` 10, **`rights_consumed` 8** (the host of the instance that uses the option, not the whole Enterprise position), `licenses_available` 2, `over_licensed_amount` 23000 (2 x 11500), `not_allocated` 10, `allocated_in_use` 0. Option row `unlicensed_option` **false**. **No auto-allocation**: the allocation stays empty although the database license has allocations on the host |
| D5 | Device allocation of 8 rights to `ITD-ORA-LNX01` through the form (`scripts/ui/sam-allocate-license-ui.mjs`), then Reconcile (wait for the worker jobs, about 15 s) | `allocated_in_use` 8, `not_allocated` 2, consumed 8, available 2. The Enterprise Per Processor position is unchanged (10 of 10, `potential_savings` 47500) |

Traps from the option probe:

- **Usage rows are not enough: send the feature-usage fields.** Without `detected_usage` and the dates the platform never links the option to its model (D2). With them it does (D3). The platform fields are read-only on the form; they arrive through the IRE.
- **The option model must exist with `is_option` true and `database_option` set**, and the option row must name the same option as the option-set row.
- **Options need their own entitlement and metric**, same metric as the parent database (here Per Processor). One licensed option next to one unlicensed one gives the story "licensed Partitioning, unlicensed Diagnostics Pack".
- **No install row, no reclamation, no `cmdb_sam_sw_install` for options**: they live in `samp_oracle_options` only. Reclamation by "Remove Unallocated/Unlicensed Installs" is not offered for options (pack doc).
- **Auto-allocation did not happen** when the option license was created after the database was allocated. Whether it happens when the database is allocated after the option exists is `UNVERIFIED` (not tried). Allocate the option by hand as in D5.
- Product result `unlicensed_options` read **2** after D4 (before D5); it did refresh: see Probe E1 (it counts only unlicensed option rows).

### Probe E1: multitenant PDB counts (2026-11-06, scripts `scripts/92` to `97`, build `sam-oracle-probe-2026.11.06.11`, reconciliations RR0001065 to RR0001073)

Question: does the platform use `samp_oracle_multitenant_rule` (19 enterprise: min 3, max 252) with the PDB CIs of a container database to decide whether the **Multitenant** option is needed or consumed? Beds: new host `ITD-ORA-LNX05` (1 socket x 4 cores) with Enterprise instance `ORCLPRB5` (`cdb_yn` YES) and **5 PDBs**; existing `ORCLPRB4` (host `ITD-ORA-LNX04`) flagged CDB with **2 PDBs**.

| Rung | Action (raw input only, IRE data source ServiceNow) | Platform result |
|---|---|---|
| E1.1 | Script 92 step 1: host + instance with `cdb_yn` YES, relation instance parent / host child; then Connections, Dedupe, Reconciliation | Install "Database Server Enterprise" created, normalized Enterprise, active after dedupe, joins the existing Enterprise Per Processor position (see traps) |
| E1.2 | Script 92 step 2: PDBs as `cmdb_ci_oracle_database` (`name`, `database_instance` = the instance sys_id; no relation needed; the Oracle Database Rule identifies by `name`) | 5 rows inserted. `cmdb_ci_oracle_database` is a **non-dependent** class: it needs no host or relation in the payload. **Nothing else appears**: no `samp_oracle_options` row, no install, no change on the instance (`unlicensed_options` unchanged) |
| E1.3 | Script 93: Multitenant option row with feature-usage fields on ORCLPRB5 (same shape as Probe D options), then Connections, Reconciliation | Row `unlicensed_option` **true**, no model, product result `unlicensed_options` 2 (Diagnostics Pack + Multitenant) |
| E1.4 | Script 94: ORCLPRB4 with **2 PDBs** (below the rule's min 3) and a Multitenant row | `unlicensed_option` **true** as well, in both states `cdb_yn` empty and `cdb_yn` YES. Product result `unlicensed_options` 3 at that moment |
| E1.5 | Script 95: software model for Multitenant as a user creates it (manufacturer Oracle, product Database, `is_option`, `database_option` Multitenant) | "Oracle Database Multitenant", In Production, same field values as the Partitioning model. Reconciliation: **rows stay unlinked** (no `software_model`) |
| E1.6 | Script 96: re-send the usage fields (UPDATE, `total_samples` 130), Connections, Reconciliation; then the same with **date-only** values (YYYY-MM-DD, like the Partitioning row) on ORCLPRB5 | Rows updated, still **no `software_model`**. Date format is not the cause |
| E1.7 | Script 97: `type` = `PDB` on the 5 PDB CIs (UPDATE), Connections, Reconciliation (RR0001073) | Still no link |

Findings:

- **PDB CIs and `cdb_yn` do not by themselves create or change anything on the platform** (no option row, no consumption). The Multitenant option has to arrive as a `samp_oracle_options` row, like any option (Probe D options).
- **The PDB count did not change `unlicensed_option`** at 2 or at 5 PDBs, with or without the CDB flag. With no model the row is unlicensed in every case, so the rule's min 3 does not mean "2 PDBs need no option" on the row.
- **RESOLVED in E1e: the license links the Multitenant row to its model.** (Original open question:) The Partitioning row linked in Probe D3 with the same sequence (model, re-send usage, Connections, Reconciliation). Multitenant did not, with an identical model, usage row and sequence. Ruled out: date format of the usage fields, `type` on the PDB CIs, CDB flag, PDB count (2 and 5), re-sending usage. Not tried: relation instance to PDB (`Contains::Contained by`), the `instance_count` field on the instance, the Multitenant-related feature rows (`samp_oracle_feature_usage`, content table `samp_oracle_feature_option_mapping` was recorded as empty. Corrected 2026-11-12: that table has rows, but the job uses `samp_feature_option_mapping` (see "Option usage input")), setting the model `database_option_condition`.
- Product result `unlicensed_options` **equals the number of unlicensed option rows** under the Database product result, and the licensed Partitioning row is not counted: Diagnostics Pack + Multitenant (ORCLPRB5) reads **2**, adding the ORCLPRB4 Multitenant row reads **3**. So it does drop when an option gets its model and license (the earlier read of 2 right after D4 was stale).

Traps from E1:

- **Adding a host to a model with exactly the rights it needs breaks compliance**: the ORCLPRB5 host (1 x 4 x 0.5 = 2 processors) took the Enterprise Per Processor position to owned 10 / consumed **12** / available **-2**, install `unlicensed_install` true. The ORCLPRB1 and ORCLPRB4 positions are no longer "10 of 10". To restore the earlier story raise the Enterprise Per Processor `purchased_rights` (open the license form in the UI afterwards so the cost recomputes) or retire the host.
- **An instance update through the IRE needs the host and relation in the payload** (`MISSING_DEPENDENCY` otherwise: "In payload no relations defined for dependent class"). PDB CIs do not.
- **Reconciliation resets option rows while it runs** (`is_reconciled` false, links cleared, then refilled), so a read in the first seconds shows false states. Read the latest `samp_reconciliation_result` (RRnnnnnnn, `sys_updated_on` a few seconds after `sys_created_on`) and then the rows.
- MCP background scripts occasionally answer "Direct execution not available" and write a `background_script_*.js` file into `scripts/`; delete it and call again.

The model-first path was run: see Probe E1e (the license is what links the row; no PDB effect on consumption). Probe E2 tried the relation, `instance_count` and the model condition: no effect on consumption.

### Probe E1e: model-first license on Multitenant (2026-11-06, script `scripts/98`, UI driver `sam-create-entitlement-ui.mjs`, reconciliations RR0001074 and one more)

| Rung | Action | Platform result |
|---|---|---|
| E1e.1 | UI: create entitlement "Oracle Database Multitenant", metric Per Processor, 10 rights, unit cost 17500 (Build, then Publish = In use); tag it in `comments` (`probe:E1-MT`) | License In use, total cost 175000 |
| E1e.2 | Connections, Dedupe, Reconciliation (run again if the first result shows `sys_updated_on` only 1 s after `sys_created_on`: it had not processed the option rows) | **Both Multitenant rows link to the model** (`software_model` set) and `unlicensed_option` becomes **false**: ORCLPRB5 (5 PDBs) and ORCLPRB4 (2 PDBs) alike |
| E1e.3 | Read the license metric result | `rights_consumed` 4 (`samp_licenses_required.licenses_required` 4), owned 10, available 6, `unlicensed_options` 0 |

Findings:

- **For Multitenant the license is what produced the link; the PDBs and the model alone did not.** Multitenant linked only after its model had an entitlement and a reconciliation ran. Partitioning had linked in D3 **before** its license (D4), so the link is not license-gated for every option; why Multitenant differs is `UNVERIFIED`. For a demo, create the license before relying on the link. Order in a build: model, license, usage row, Connections, Dedupe, Reconciliation (run it twice if the first result looks unprocessed).
- **No visible PDB rule effect.** Consumption is 4 = ORCLPRB5 host 2 processors (1 x 4 x 0.5) + ORCLPRB4 host 2 processors, identical per host at 5 PDBs and at 2. `samp_oracle_multitenant_rule` (min 3, max 252 for 19 enterprise) did not change consumption or `unlicensed_option`. Do not promise a PDB-count story in a demo; the Multitenant option behaves like any other option (license, link, host processors).
- Still untried: instance to PDB relation, `instance_count`, `database_option_condition`.
- Side effect (restored in step 4, see Probe O4): the Enterprise Per Processor position was owned 10 / consumed 12 after the LNX05 host; raised to 12 rights.

### Probe E2: untried multitenant inputs (2026-11-06, script `scripts/99`, reconciliations RR0001075 to RR0001077)

| Rung | Action | Platform result |
|---|---|---|
| E2.1 | Instance ORCLPRB5 parent of each PDB, relation `Contains::Contained by`, sent through the IRE with the host and the existing `Runs on` relation in the payload | 5 `cmdb_rel_ci` rows inserted (one per PDB); `Runs on` NO_CHANGE. Both Multitenant rows stay licensed, `unlicensed_option` false, linked to the model. Consumption unchanged (4) |
| E2.2 | `instance_count` = 5 on ORCLPRB5, IRE, same payload shape | Field set to 5. Reconciliation RR0001076: no change to consumption (4), `unlicensed_options` 0 |
| E2.3 | `database_option_condition` = `cdb_yn=YES` on the Multitenant software model (set by GlideRecord, a user-entered form field; the Software Model form offers the same field) | Reconciliation RR0001077: no change to consumption (4), option rows unchanged |

Findings:

- **None of the three inputs changed consumption.** With the license in place, multitenant consumption stays 4 rights (2 processors per host), at 2 and at 5 PDBs, with the relation, the instance count and the model condition set.
- **Metric result did not refresh.** `samp_license_metric_result` kept `sys_updated_on` 2026-11-06 22:40:21 across RR0001075 to RR0001077. A reconciliation that writes its result does not necessarily recompute the metric result, so read consumption from the license and the option rows, not the metric result alone.
- **The condition value is a guess.** `cdb_yn=YES` was chosen as a plausible encoded query; its semantics are `UNVERIFIED`. Other conditions (for example on the PDB CIs or `instance_count` thresholds) were not tried.
- **E2.3 was not done through the UI.** The field is user-entered, so the UI would be the real flow; the script write is an approximation and should be re-done through the form if the condition matters for a demo.

Verdict for the Multitenant rule: after E1, E1e and E2, no tested input moved consumption. Write it up as "no visible PDB or instance rule effect" and do not promise a PDB-count story in a demo.

Probe O4 (build `.11`): Enterprise Per Processor `purchased_rights` 12 (cost 570000). Probe E2 VMware (build `.11`, script 100): a duplicate VM record was created by the IRE and deleted on the user's confirmation (see the VMware section). Probe E2 (build `.11`, script 99): relations from ORCLPRB5 to its 5 PDBs (IRE), `instance_count` 5 on ORCLPRB5, `database_option_condition` on the Multitenant model. Reconciliations RR0001075 to RR0001077. Deletion needs the user's confirmation.

### Probe O4: restoring the Enterprise Per Processor position (2026-11-06, UI driver `scripts/ui/sam-update-license-rights-ui.mjs`, reconciliations RR0001077 and RR0001078)

- Change: `purchased_rights` 10 to 12 on the license form (field id `alm_license.purchased_rights`), Save from the form button. Cost recalculated on load: unit cost 47500 x 12 = 570000 (was 475000).
- Result after Connections, Dedupe, Reconciliation (RR0001078): owned 12, consumed 12, not allocated 6, `unlicensed_installs` 0, `true_up_cost` 0. Position compliant, not "10 of 10" as before.

Traps:

- **`g_form.save()` from script did not commit the rights change** (the form showed 12 but a reload and the REST read showed 10). Use the field and the form's Save button, the way a user does.
- The form's purchased-rights field id is `alm_license.purchased_rights`, not the name attribute (`name` is empty on classic forms).

### Probe D-DIAG: Diagnostics Pack model-first (2026-11-11, script `scripts/103`, build `sam-oracle-probe-2026.11.10.3`, reconciliation RR0001085)

| Rung | Action | Platform result |
|---|---|---|
| DD.1 | Script 103 (dry run, then live): software model "Oracle Database Diagnostics Pack" (`is_option`, `database_option` = option set "Diagnostics Pack", manufacturer Oracle, product Database, tagged `probe:D-DIAG`) | Model `12eb78b0…` created |
| DD.2 | UI driver `sam-create-entitlement-ui.mjs "Oracle Database Diagnostics Pack" "Per Processor" 10 17500`, then tag the license | License Per Processor, 10 rights, In use |
| DD.3 | Connections, Dedupe, Reconciliation (separate calls, in that order) | RR0001085. The existing Diagnostics option row (ORCLPRB1, `91d4cc53…`) **links to the model** and `unlicensed_option` becomes **false** |

Reading: the Diagnostics Pack option behaves like Multitenant (E1e) and Partitioning (D3). An option row links to its model, and is licensed, once the model has a license. No PDB or instance input was needed. The earlier "unlicensed" state was the missing license, not the data.

Trap: the MCP's UTC system-log timestamps differ from the Pacific time shown by the tool. A time window written in Pacific returns nothing; use the UTC value.

### Probe OPT-2: option consumption without allocation, and per host (2026-11-11, script `scripts/104`, build `sam-oracle-probe-2026.11.10.4`, reconciliations RR0001085 and RR0001086)

| Rung | Action | Platform result |
|---|---|---|
| O2.1 | Read: Diagnostics license (10 rights, In use, nothing allocated; `allocations_available` 10) after D-DIAG | Reconciled result for the Diagnostics model: owned 10, **consumed 8**, available 2 |
| O2.2 | Script 104: IRE payload with host `ITD-ORA-LNX04` (1 socket x 4 cores), instance `ORCLPRB4` and one `samp_oracle_options` row "Diagnostics Pack", `Runs on` relation. Host and relation NO_CHANGE, option row INSERT | Option row on ORCLPRB4 created (`927d3038…`) |
| O2.3 | Connections, Dedupe, Reconciliation (RR0001086) | Both Diagnostics rows link to the model, `unlicensed_option` false. Diagnostics result: owned 10, **consumed 10**, available 0 |

Findings:

- **An option consumes against its host without any allocation.** The Diagnostics license had nothing allocated and still consumed 8 (ORCLPRB1 on ITD-ORA-LNX01: 2 sockets x 8 cores x 0.5 = 8). `allocations_available` stayed at 10. So option counts do not need a manual device allocation to appear in consumption. - **Removing an option allocation does not change its count (Track 2, verified 2026-11-12).** Probe D5 allocation of 8 to ITD-ORA-LNX01 on the Partitioning license was deleted through the allocation form (`scripts/ui/sam-delete-allocation-ui.mjs`, Delete then confirm), then Connections, Dedupe and Reconciliation ran. Partitioning result before: owned 10, consumed 8, allocated in use 8, not allocated 2, available 2, over-licensed 23000. After: owned 10, consumed 8, allocated in use 0, not allocated 10, available 2, over-licensed 23000. Only the allocation columns moved; the count comes from the host, not from the allocation.
- **Per host, additive.** The second host added 1 x 4 x 0.5 = 2 processors (8 to 10). The option counts once per host running the database, not once per product.
- **Trap (UNVERIFIED):** the Diagnostics model was not allocated, so the position's available rights reflect the platform count only. A demo that needs an allocation story for an option must allocate it through the UI as in Probe B.

### Probe NUP-user-CAL: are `user_cal` and `device_cal` rows ignored? (2026-11-11, read only)

Status: **resolved by Probe F (2026-11-12): `user_cal` and `device_cal` rows do not add to the NUP count on this instance**, platform-generated or manual; only `user_device_cal` counts. The earlier notes below on plugin and Store-app visibility are historical: Rob confirmed the Store app `sn_itom_oracleglas` v1.13.0 is installed (2026-11-12), and the Store app is what generated the sync's inputs in Probe F. The reason `user_cal` / `device_cal` are ignored is still `UNVERIFIED` (the calculators are protected). The two checks that were blocked for this user (REST 403 on `sys_plugins` and `sys_store_app`) are unchanged:

- The table `sys_plugins` returns 403 to REST; the System Plugins list (UI) filtered on "Oracle", "Global Licensing" and "ID contains samp" shows **0 records**. The doc's earlier note "com.snc.samp.oracle Active" is therefore **not confirmed** for this user. Needs an admin check.
- `sys_store_app` returns 403 to REST, so the Store app "Data Collection for Oracle Global Licensing and Advisory Services" (needed for auto-generated client access, per the docs) cannot be checked from here.
- Hypothesis to test once that check is possible: auto-generated `Source` = ServiceNow client access rows are the ones counted; `Source` = Internal rows (all our probe rows) are not. `UNVERIFIED`.

### Probe F (2026-11-12, complete): platform-generated client access on the Standard NUP model

Store app `sn_itom_oracleglas` v1.13.0 confirmed installed by Rob (2026-11-12). Setup, through the UI (`scripts/ui/sam-set-field-ui.mjs`, live run):

| Step | Change | Result |
|---|---|---|
| F1 | Standard NUP license (`daf63b8f…`) `install_status` 7 (Retired) to 1 (In use) | Saved 17:50:58. The earlier note "set back to In use" in Probe G was stale: the license had been Retired since Probe I |
| F2 | Model Oracle Database Standard `auto_generate_client_access_for_allocations` false to true | Saved 17:53:43 (`sys_mod_count` 281) |
| F3 | Connections (`c39f2d4c…`, completed 17:55:23), Dedupe (`f68b3cf2…`, not logged; judged from results), Reconciliation (`597f8d60…`, 17:55:33) | Standard NUP interim row (consumed 0) settled to **owned 50, consumed 29, available 21** (17:55:41). Standard Per Processor owned 4, consumed 0 |
| F4 | Second Reconciliation pass | No change on either Standard result |

Reading so far: the 10 pre-existing rows (`ORA-NUP2-USER-nn`, type `user_device_cal`, count 1 and 20) still give consumed 29, as in Probe F (NUP-user-CAL). **No client access rows were generated** by the flag.

| Step | Change | Result |
|---|---|---|
| F5 | User allocation of one right of the Standard NUP license to David Loo (the user of the Standard install on ITD-ORA-LNX02), through `scripts/ui/sam-allocate-user-license-ui.mjs` (`alm_entitlement_user` `af030689…`, 18:01:32) | Connections (18:01:42), Dedupe, Reconciliation (18:01:49 to 18:01:55). Standard NUP **owned 50, consumed 30, available 20** (+1 from the allocation). Still **no client access rows** |
| F6 | Second Reconciliation pass (18:01:59) | No change |
| F7 | Run job **SAM - Sync Auto-generated Client Access With Database Users** (`14395c00…`, Execute Now, completed 18:02:16) | Created **0** rows |

Why F7 creates nothing: the sync reads the Oracle GLAS data collected by the Store app. The table `sn_itom_oracleglas_glas_data_for_database` (Oracle GLAS Database Audit Data, Store app scope) has **0 rows** on rlwap4. The ITD-ORA hosts are demo CIs with no Oracle collector behind them. Rows that would make this work have to come from the collector. Writing them by hand would be a shortcut around the real flow, so none were written.

**Correction (same day, after the steps below):** the F5 user allocation was the wrong trigger and has been deleted (`alm_entitlement_user` `af030689…`, background script 106). The sync reads **device** allocations and the **DBA user CIs**, not GLAS data. The GLAS table is for option usage reports, not for client access. The steps below replace F5 to F7.

| Step | Change | Result |
|---|---|---|
| F8 | IRE payload (`scripts/105-sam-oracle-probe-dba-users.server.js`, build `sam-oracle-probe-2026.11.12.2`): instance ORCLPRB2 (update), host ITD-ORA-LNX02 (same values as script 80), `Runs on::Runs` (instance parent), 12 `cmdb_ci_orcl_dba_users` (APP_* schema owners, `machine_id` = host name, `db_name` = ORCLPRB2), 12 `Contains::Contained by` relations (instance parent) | First attempt rejected, nothing written: the instance needs its host in the same payload (`MISSING_DEPENDENCY`), and the ORCL Users identify rule (`db_name`, `machine_id`, `username`) needs `machine_id`. Second attempt: instance updated, 12 DBA user CIs created, 12 relations |
| F9 | Device allocation of 1 right of the Standard NUP license to ITD-ORA-LNX02 (`scripts/ui/sam-allocate-license-ui.mjs`, Device Allocations form) | Allocated (`allocated_to` = host, quantity 1) |
| F10 | Job **SAM - Sync Auto-generated Client Access With Database Users** (Execute Now, completed 18:09:00) | Created **one** client access row: name ORCLPRB2, `source` **service_now**, type `user_device_cal`, count **12**, linked to the instance `cmdb_ci_db_ora_instance`. Breakdown: 12 rows in `samp_sw_client_access_breakdown_user`, `source` service_now, `user_type` licensable, `active` true |
| F11 | Reconciliation, several passes (interim rows show consumed 1, then 6, then settle) | Standard NUP settled at **owned 50, consumed 12, available 38, over-licensed 36100** (`samp_license_metric_result` `eb154acd…`, the result the client access row links to). Standard Per Processor owned 4, consumed 0 |
| F12 | Delete the 10 manual `ORA-NUP2-USER-nn` rows (type `user_device_cal`, counts 1 and 20, tagged `probe:O3-NUP`) by background script 108 | Deleted 10 client access rows (no Users-tab rows). Consumption then dropped from the 41 that counted them plus the 12 generated to **12** from the platform row alone |

**Probe F result (complete, 2026-11-12):** the generated row ORCLPRB2 (`source` service_now, count 12) was changed by hand through the form and reconciled after each change. Standard NUP `rights_used` (consumed):

| Row type (`samp_sw_client_access.type`) | Row `count` after the change | Standard NUP consumed | Available | Over-licensed |
|---|---|---|---|---|
| `user_device_cal` (generated by the sync) | 12 | **12** | 38 | 36,100 |
| `user_cal` | 12 | **5** (minimum only) | 45 | 42,750 |
| `device_cal` | **0** (cleared on the type change) | **5** (minimum only) | 45 | 42,750 |

Reading: on this instance only `user_device_cal` client-access rows add to the Oracle NUP count. `user_cal` and `device_cal` rows, platform-generated or manual, do not. This matches the earlier manual-row finding (Probe F, NUP-user-CAL).

Side effects of changing the type by hand (both reversed):
- Changing the type **deleted the 12 breakdown rows** (`samp_sw_client_access_breakdown_user`). Setting the type back did not restore them. The sync job rebuilt all 12 from the DBA user CIs.
- The `device_cal` change set `count` to 0 and the restore did not put it back. Setting the type back to `user_device_cal` and running the sync and reconciliation returned `count` to 12. Final state: type `user_device_cal`, count 12, 12 breakdown rows, Standard NUP 12 consumed, verify PASS.

Trap: two reconciliation triggers scheduled in the same second: the second is rejected with "Previous reconciliation is already in progress". Schedule one per call, and check the log.

**Verification (2026-11-12, after F12):**
- REST: DBA users 12/12 (`machine_id` ITD-ORA-LNX02); client access row ORCLPRB2 `source` service_now, count 12, linked to the instance; breakdown rows 12/12 `service_now`, `licensable`, active; device allocation 1 on ITD-ORA-LNX02; no user allocation on the license; no `ORA-NUP2` rows left. Script 105 verify: PASS (12 / 12 / 12).
- Arithmetic: consumed 12 = count 12 (above the minimum 5); available 50 − 12 = 38; over-licensed 38 × 950 = 36,100. All match.
- Browser (read only, `scripts/ui/sam-verify-probe-f-ui.mjs`, screenshots in `captures/`): the metric result form shows Rights owned 50, Rights used 12, Rights available 38, Over-licensed $36,100.00, Allocated in use 1, Not allocated 49, and "Rights used by" Computer ITD-ORA-LNX02 at 12. The license form shows In use, 50 rights, metric Oracle Database Standard.
- Not verified: the workspace screens; `user_cal` / `device_cal` platform rows; the older Enterprise results were not changed by this work (still the VMware probe state, owned 12 / consumed 60).
- Reconciliation adds a new metric result row on each pass. Older rows stay in the table with the same values; read the one the client access row links to.

**Seeding recipe for a Standard NUP story (real flow, no GLAS needed):**
1. Standard model: `auto_generate_client_access_for_allocations` true. License: NUP, In use, rights owned.
2. Instance and host through the IRE (with `Runs on`); DBA user CIs through the IRE with `machine_id` and `Contains` from the instance.
3. Device allocation of the NUP license to the host (the sync walks device allocations).
4. Run the sync job; then Reconciliation (two or three passes until the metric result stops showing blanks).
5. Standard NUP consumption = max(minimum 5, sum of generated client-access counts). Here 12.

**Traps:**
- A user allocation (`alm_entitlement_user`) does not trigger generation; only a device allocation does.
- The sync job skips a model with the flag false, and installs whose instance has no DBA user CIs produce nothing.
- `samp_sw_client_access.source` is capped at 40 characters, so a source tag longer than that cannot be matched exactly.
- Reconciliation after deleting client access rows leaves the old result on the rows for a pass or two; read the result the row links to, after settling.
- A Standard install whose client access is live makes the Standard Per Processor position consumed 0 (NUP wins).

Traps:
- `samp_sw_client_access.source` is read-only; the build tag we wrote into it is a plain value, so rows we create can never be told apart from platform rows by a field the platform sets.
- The model form's auto-generate checkbox sits under its label and needs a forced click on the checkbox itself (`ni.<table>.<field>`); a label click does nothing.
- A background trigger that passes `GlideRecord.get()`'s boolean to `executeNow` does nothing and logs nothing; pass the loaded record.

### Probe E2 (VMware soft partitioning): PARTIAL, install step done by manual stand-in (2026-11-06 and 2026-11-10, scripts `scripts/100` and `scripts/101`)

Question: does `com.snc.samp.oracle.reconlevel` (current `cluster`; `hostaffinityenabled` false) change Enterprise Per Processor consumption for an Oracle instance on an ESX-hosted VM? Setup: instance `ORCLWSV1` (Enterprise) on `ITD-WSV-VM01`, hosted on `ITD-WSV-ESX01` (cluster `ITD-WSV-CLUSTER01`, ESX01..03, 2 sockets x 16 cores each).

| Rung | Action | Platform result |
|---|---|---|
| V1 | Read baseline: Enterprise Per Processor owned 12, consumed 12; reconlevel `cluster`; no `ORCLWSV1` | Baseline recorded |
| V2a | IRE instance `ORCLWSV1` parent of VM01 (Runs on), VM only in payload | **MISSING_DEPENDENCY**: a VM needs its host (`cmdb_ci_virtualization_server`) in the payload. All-or-nothing, nothing written |
| V2b | Same plus ESX01 and VM Runs on ESX01 | **MISSING_MATCHING_ATTRIBUTES**: the VM identity rule is `object_id`, which VM01 does not have |
| V2c | Same plus `object_id` = `vm-probe-wsv01` on the VM | **INSERT_FAILED** (commit not attempted), the instance also failed |
| V2d | VM + ESX01 only, with `object_id`, to set the id on VM01 | **INSERT of a new VM**: `object_id` `NO_MATCH` on the existing VM01, so the IRE inserted a second `ITD-WSV-VM01` (sys_id `499c80df49989310174f30c6667d7a0c`, tagged `probe:E2-VM`). Original VM01 (`9f9e00503b181750608ef0ae53e45ac2`) unchanged |

Traps:

- **A VM is identified by `object_id`.** A VM CI created without it (as the 2026-10-28 demo build did) cannot be updated through the IRE; the IRE inserts a new CI with the same name. Set `object_id` on the VM through its own form (UI) before any IRE write that refers to it, or create the probe VM with its `object_id` from the start.
- **A VM needs its host in every IRE payload** (`Runs on` to an ESX server), or the write fails with `MISSING_DEPENDENCY`.
- **The duplicate VM was a probe-caused record**, deleted 2026-11-06 on the user's confirmation (sys_id `499c80df49989310174f30c6667d7a0c`; its one `Runs on` relation went with it). Only the original VM01 remains.

| V3 | Form layout: `object_id` was not on the VM form. Added a `sys_ui_element` (`object_id`, position 14) to the **Default view** Key Attributes-style section of `cmdb_ci_vmware_instance` (section `b3a43051c310300031e65ad8cbba8ffc`), user-approved "option 1". A first element at position 26 went to the **CMDB workspace** view (`cmdb_browse`, section `b5ec327d530030100764ddeeff7b12e7`) by mistake; deleted 2026-11-06 on the user's OK (sys_id `ba6f04173b9c5310608ef0ae53e45ac3`); the default-view element (sys_id `72bf0c573b9c5310608ef0ae53e45a8f`) stays | The classic VM form only shows the field with `sysparm_view=Default view`. Set `object_id` = `vm-probe-wsv01` on the original VM01 through its form and saved (sys_updated_on 23:10:28) |
| V4 | IRE instance `ORCLWSV1` on VM01 (object_id now set, ESX01 in the payload) | **NO_MATCH** on `object_id` for the VM, so the VM insert failed and the instance failed with it. Retried: same. Even with the VM matched, the instance's hosting rules are `cmdb_ci_appl >> Runs on >> cmdb_ci_hardware` and `cmdb_ci_oslv_container` only: **a database instance cannot be hosted on a VM by the IRE** |

Route used for the instance (approved option 2, form-layout change for `sid`, `edition`, `cdb_yn`, `tcp_port` on the CMDB view Key Attributes section; the Default view has the same four fields and `version`, the CMDB view has `comments` but no `version`):

| Rung | Action | Result |
|---|---|---|
| V5 | Form layout: four fields added to section `70cc76f9…` (cmdb_browse, positions 12 to 15). The fields did not render until the user cleared the UI cache (System Diagnostics > Caches) | Fields show on the form |
| V6 | UI create of ORCLWSV1 on the Default view (sid, edition, version, tcp_port, cdb_yn NO), sys_id `697d58973b109310608ef0ae53e45ab3`. The save went through; the driver's URL check failed afterwards | Record created with the right values |
| V7 | Source tag on the saved record | **Trap:** `fill` on the form's text inputs appended the tag to `name` (name became "ORCLWSV1source:..."). Fixed by `g_form.setValue` on `name` and `comments` and the form's Save button, then checked over REST |

Traps:

- Default view has no `comments`; cmdb_browse has no `version`. Create on one view, tag on the other.
- `cdb_yn` is a free-text field here, not a choice.
- Form `fill` can append to an existing value; check the value before saving.

| V8 | UI relation (`cmdb_rel_ci`, new record, parent ORCLWSV1, child ITD-WSV-VM01 (original VM01), type `Runs on::Runs`) via `scripts/ui/sam-add-relation-ui.mjs` | Relationship created. Connections, Dedupe, Reconciliation (RR0001079) ran |
| V9 | Read-back | **No install, no discovery model, no option row** for ORCLWSV1. A UI-created instance has no discovery data, and SAM installs come from discovery. So the consumption reads for `cluster` / `host` / `vcenter` cannot be taken on this route |

Update 2026-11-10 (manual install, approved by Rob Williams, "run option 2"): the install form is read-only for the admin user on rlwap4 (every field `readonly`, captures `install-form-probe.png`), so the install was written server side, script `scripts/101` (build `sam-oracle-probe-2026.11.10.1`, tag in `install_location`).

| Rung | Action | Platform result |
|---|---|---|
| V10 | Script 101 (DRY_RUN then live): one `cmdb_sam_sw_install` "Database Server Enterprise", publisher Oracle, version 19.0.0.0, `discovery_source` manual, `installed_on` = ITD-WSV-VM01 (`9f9e00503b181750608ef0ae53e45ac2`). Platform fields not written | Created `922274e493e81350cabdfe019803d69f`, `active` false, `deduplicated` false |
| V11 | Job **SAM - Deduplicate Install Table** (its own call) | Install `active` true, `deduplicated` true; the platform set `norm_product` (Database) |
| V12 | Job **SAM - Software License Reconciliation** (its own call, RR0001081, 22:51:12 to 22:51:20) | Install gets a **new** Per Processor position (`samp_license_metric_result` `1732f8e4…`, metric Per Processor): **owned 12, consumed 60, available -48, `unlicensed_installs` 1, `over_licensed_amount` 0**; install `is_reconciled` true, `unlicensed_install` true. The Enterprise position `f63c009f…` (owned 12, consumed 12) is not touched |

Reading (see Probe E2b/E2c below for the three levels side by side). Reconlevel `cluster` gave consumed 60, needed 48. The per-level numbers are the same install and the same position:

| Level | `rights_needed` | `rights_consumed` | Available | Reading |
|---|---|---|---|---|
| `cluster` (original) | 48 | 60 | -48 | 48 = 3 ESX hosts x 16 processors (2 sockets x 16 cores x 0.5) |
| `host` | 16 | 28 | -16 | 16 = one host (ESX01) |
| `vcenter` | 16 | 28 | -16 | Same as host for this VM |

The extra 12 consumed is the same at every level and matches the 12 the Enterprise position already consumed before this install, so consumed = needed for this install + the position's existing consumption. Verified 2026-11-12: `rights_needed` was read directly at each level (16 at host, 16 at vcenter, 48 at cluster), so the table above is measured. The 12-right gap between consumed and needed is still an inference across the readings: `samp_licenses_required_by` rows are shared across many installs and models and were not attributed to VM01 (`UNVERIFIED` per row).

Probe E2b/E2c (2026-11-10, script `scripts/102`, build `sam-oracle-probe-2026.11.10.2`): reconlevel set to `host` (RR0001082), then `vcenter` (RR0001083), then restored to `cluster` (original, confirmed by the script log and the property value), reconciliation after the restore. Two reconciliations per level change were logged by the MCP trigger (it reported a fallback first, then ran), so syslog shows duplicate "run" lines; the results are the same. Resolved 2026-11-12 from the instance: `sys_audit` on the property shows `cluster` to `host` at 22:58:37, `host` to `vcenter` at 22:59:12, and `vcenter` to `cluster` at 23:00:01 (Pacific display). The Oracle Per Processor result for this install was rewritten in each window: consumed 28 at 22:58:57 (host), consumed 28 at 22:59:28 (vcenter), consumed 60 at 23:00:24 (restored cluster). Re-read 2026-11-12 after a second reconciliation pass at each level: host `rights_needed` 16 / consumed 28 (17:41:47), vcenter 16 / 28 (17:42:29), restored cluster 48 / 60 (17:43:17). Property value confirmed `cluster`. **Trap:** the first reconciliation after each level change leaves an interim row for the install (new sys_id, consumed 6, `rights_needed` empty). Read the position only after a second pass has settled it. A manual install is a deviation from the discovery path: treat the numbers as a probe reading, not a demo baseline.

### Track 1: auto-allocation of the option when the database is allocated after the option exists (2026-11-12, partial)

Setup read first (background script, read only): Enterprise Per Processor `alm_license` `b0cde3c7…` (12 rights, 6 allocated to ITD-ORA-LNX01 by device allocation `477f2b83…`, 6 available). Partitioning `alm_license` `e0550017…` (10 rights, In use, 0 allocations, the state Rob chose to keep).

| Step | Change | Result |
|---|---|---|
| T1a | Second device allocation row of the Enterprise license to ITD-ORA-LNX01, quantity 1, through `scripts/ui/sam-allocate-license-ui.mjs` | **Rejected by the form: "Duplicate allocations to this entitlement."** (`Invalid insert`). One device gets one allocation row per license; a second row is not possible. Nothing written |
| T1b | Quantity of the existing allocation `477f2b83…` 6 to 7, through `scripts/ui/sam-update-allocation-ui.mjs` | Saved (`sys_updated_on` 18:35:14 UTC). License now 12 rights, **5 available** |
| T1c | Read after T1b, before reconciliation | Partitioning still **0 allocations**. Auto-allocation has not appeared yet |

| T1d | Reconciliation RR0001103, run by Rob in the Software Asset Workspace (completed 18:38:03 UTC), read after T1b | Partitioning still **0 allocations** (10 rights, 10 available). **No auto-allocation after one reconciliation pass following the quantity change.** Enterprise still 12 rights, 5 available |

| T1e | Second reconciliation, run by Rob (RR0001104, completed 18:39:54 UTC), read after T1d | Partitioning still **0 allocations** (10 rights, 10 available). **Two passes after the quantity change: no auto-allocation.** Enterprise still 12 rights, 5 available |

**Reading:** on this instance, changing the quantity of an existing database allocation (update path) followed by two reconciliation passes does **not** auto-allocate an In-use Partitioning option. This is the negative result for the update path.

### Track 1, insert path: database allocated to a new host after the option exists (2026-11-12, script `scripts/109`, build `sam-oracle-probe-2026.11.12.3`)

Setup, in the order the platform needs it:

| Step | Change | Result |
|---|---|---|
| T2a | Script 109, IRE (dry run first, then live): host `ITD-ORA-LNX06` (1 socket x 4 cores), instance `ORCLPRB6` (Enterprise, 19.0.0.0) with `Runs on` (instance parent), option row Partitioning with the D3 usage fields | Host, instance and option row created. Instance `software_install` empty at this point |
| T2b | Job SAM - Software Asset Connections (Execute Now) | Install "Database Server Enterprise" created on the host, `active` 0 |
| T2c | Job SAM - Deduplicate Install Table (Execute Now) | Install `active` 1, `deduplicated` 1. `software_model` still empty |
| T2d | Job SAM - Software License Reconciliation (Execute Now, RR0001105) | Install `software_model` **Oracle Database Enterprise**: matched to the existing model, no new model stamp was needed. Option row `software_model` **Oracle Database Partitioning**, `unlicensed_option` 0 |
| T2e | Device allocation of **2** Enterprise Per Processor rights to ITD-ORA-LNX06 through `scripts/ui/sam-allocate-license-ui.mjs` (created 18:43:09 UTC). **Accepted**: this device had no allocation | Saved. Enterprise license 12 rights, **3 available** |
| T2f | Reconciliation pass 1 (RR0001106) and pass 2 (RR0001107), each by Execute Now, one at a time | Both completed. **Partitioning still 0 allocations** (10 rights, 10 available) |

**Result of track 1 (both paths):** on this instance, neither a quantity change on an existing database allocation (update path) nor a new database allocation to a host with no allocation (insert path), followed by two reconciliation passes, auto-allocates the In-use Partitioning option license to the host. Track 1 is closed as **negative** for the steps run. The option is linked and counted for ORCLPRB6 (`unlicensed_option` 0), so the missing piece is the allocation itself. A trigger the probe did not meet is still possible (`UNVERIFIED`), for example a threshold on option consumption or a different job.

**Note:** ORCLPRB6 and ITD-ORA-LNX06 are probe records (build `sam-oracle-probe-2026.11.12.3`); removing them needs your confirmation. The Enterprise allocation on ITD-ORA-LNX01 is still 7 (changed from 6 in this session; open decision for Rob).

**Trap:** a database allocation for a device that already holds one can only be changed by quantity, not added as a second row. To test "allocated after the option exists" on a device that already holds the database, use the update step (T1b), not the insert step (T1a).

### Track 2: Java SE Employee metric and the ULA-equivalent agreement (2026-11-12, rung F, build `sam-oracle-probe-2026.11.12.4`)

Pre-check (read only): no Java SE model existed (only "Java Development Kit (JDK)", Per Device). The Oracle publisher has the product **Java SE** (`fa13dcf0…`); "Java SE Suite" and "Java SE Development Kit (JDK)" exist too. The metric **Employee** is `baebc58d…`, metric group Oracle. The 7 `samp_price_tier` rows point at it (1-999 $15, 1,000-2,999 $12, 3,000-9,999 $10.50, 10,000-19,999 $8.25, 20,000-29,999 $6.75, 30,000-39,999 $5.70, 40,000-49,999 $5.25). `samp_sw_resource_value` had 0 rows.

| Step | Change | Result |
|---|---|---|
| F1 | Software model **Oracle Java SE** (`6d5dce09…`), manufacturer Oracle, product **Java SE** (`fa13dcf0…`), through `scripts/ui/sam-create-software-model-ui.mjs` | Created 18:46:26 UTC, In Production. The driver printed a false "did not create" error; the record exists (checked in the instance). Tagged `comments` `probe:J-EMP` |
| F2 | Entitlement, metric Employee, 2,000 rights, unit cost 12, license type Subscription, dates 2026-11-12 to 2027-11-11, through `scripts/ui/sam-create-entitlement-ui.mjs` | Saved in Build and published to In use (`88cd4e01…`). **The first attempt failed**: the form defaulted the type to Subscription, which needs start and end dates, and the driver had no date flags. Nothing was saved on that attempt |
| F3 | Agreement type `generic` to `unlimited` through `scripts/ui/sam-set-field-ui.mjs` | Saved. The choice list labels `unlimited` as "Unlimited License Agreement (IULA)". Treated as the ULA-equivalent; the label-to-Oracle-ULA mapping is `UNVERIFIED` |
| F4 | Resource value "Java SE Employee count (track 2 probe)", model Oracle Java SE, units consumed 1,500, through `scripts/ui/sam-create-resource-value-ui.mjs` (new driver) | Created 18:49:38 UTC |
| F5 | Reconciliation, Execute Now, two passes (RR0001108, RR0001109), one at a time | Both completed. Result `samp_license_metric_result` (newest, 18:50:26): **owned 2,000, consumed 1,500, available 500, over-licensed $6,000, total spend $24,000, potential savings 0** |

**Reading:** the Employee position follows the resource value directly (consumed = units consumed), and the over-licensed amount is 500 × $12, so the tier table did not price it.

**Trap, open:** `total_spend` is 2,000 × the entitlement's unit cost. The Employee price tiers in `samp_price_tier` did not change the cost, so they are not applied by default. The doc's note that tiers come "through override license cost ranges" is the likely setting (`UNVERIFIED`; not set here). Attach it on the entitlement or the metric before a tier-priced demo.

**Probe records:** model `Oracle Java SE` (tagged `probe:J-EMP`), entitlement `88cd4e01…`, resource value `581e0281…`. Removing them needs your confirmation.

### Track 2b: the Employee price-tier override (2026-11-12, build `sam-oracle-probe-2026.11.12.4`)

What the instance holds before any change: the platform created **7 `samp_override_license_cost` rows** for the Oracle Java SE model and Employee metric at entitlement creation (18:48:30 UTC), one per tier. On each row `license_cost` is **0** (no override), while `license_maintenance_cost` already carries the tier price (15, 12, 10.5, 8.25, 6.75, 5.7, 5.25).

On the override form only `license_maintenance_cost` is visible (`license_cost` is hidden for this subscription license). Its input is `samp_override_license_cost.license_maintenance_cost.display`; the plain field is a hidden currency input.

| Step | Change | Result |
|---|---|---|
| O1 | Dry run of the same change on all 7 rows through `scripts/ui/sam-set-field-ui.mjs` | Driver refused: "unsupported control input:hidden for license_cost" (currency fields are not select or checkbox) |
| O2 | New driver `scripts/ui/sam-set-number-field-ui.mjs` (types into the visible `.display` input, then Update) | First attempt timed out on the hidden input; second attempt targets `.display` |
| O3 | 1,000-2,999 row `license_maintenance_cost` 12 to 10.50 (the one band holding the 1,500 consumed units) | Saved at 18:57:05 UTC (`sys_mod_count` 1). The form's read-back showed 15.00; the stored value read from the instance is 10.5 (cause of the read-back difference not confirmed) |
| O4 | Reconciliation pass 1 (RR0001110, Execute Now) | Completed. Newest Employee result (18:57:31): **owned 2,000, consumed 1,500, over-licensed $6,000, total spend $24,000, average price 12** |
| O5 | Reconciliation pass 2 (RR0001112, run by the user in the workspace, 18:59:50 UTC) | Completed. Newest Employee result (18:59:55): consumed 1,500, over-licensed $6,000, total spend $24,000, average price 12. Same as pass 1 (RR0001111) |

**Result:** changing the tier price in `license_maintenance_cost` (1,000-2,999 band, $12 to $10.50) did **not** change the position over two completed passes. Total spend and average price stay at the entitlement's $12 unit cost. For this subscription license, the maintenance override is not the price the position uses.

**Why `license_cost` is hidden (read 2026-11-12, `sys_ui_policy`):** the policy "Show/Hide Lower limit, Upper limit, Active and License cost columns if license metric is Employee" (condition `license_metric` = Employee, reverse if false) sets `license_cost` hidden. It depends on the **metric only, not the license type**. For Employee the override form therefore always shows `license_maintenance_cost`, and `license_cost` cannot be edited there. A second policy hides maintenance cost for another metric group (not Oracle's).

**Open: which license type applies the maintenance override is not verified.** Correction: the "Perpetual + Maintenance" label is in the `license_type` choice list, but the entitlement form's **License type** is stored in `product_type`, whose choices are Subscription, Maintenance, Perpetual + Software Assurance, Annually, Month-to-Month and others. No "Perpetual + Maintenance" option exists there.

Attempt O6 (2026-11-12): new Employee entitlement `73e51249…` (500 rights, unit cost 12, dates 2026-11-12 to 2027-11-11) through `scripts/ui/sam-create-entitlement-ui.mjs --type "Perpetual + Maintenance"`. The option was not offered, so the record saved as **Subscription** (`product_type` Subscription, agreement Generic). It is a second Employee entitlement on the same model, so its rights and cost combine with `88cd4e01…` (2,000 rights) in the position. Tagged `probe:J-PM`.

Test T-M (2026-11-12, `scripts/ui/sam-set-field-ui.mjs`): `subscription_period` of `73e51249…` set from Annually to **Monthly** (`monthly`), saved. Before reconciliation, so the change is read in the next pass. The type change to Maintenance is held until this reading, so the two variables are not mixed on one record. Reconciliation: two passes run by the user in the workspace; read the Employee result afterwards.

**T-M result (two passes, RR0001113 and RR0001114, 19:33 UTC):** owned **2,500** (2,000 + 500), consumed 1,500, available 1,000, over-licensed **$38,400**, total spend **$96,000**, average price **$38.40**. Reading: the Monthly period multiplies the unit cost by 12 (500 rights at $12 × 12 = $144 each; 2,000 × $12 + 500 × $144 = $96,000). The tier override (1,000-2,999 band at $10.50 in `license_maintenance_cost`) is still not applied: no tier price appears in any total.

**Type change (test T-M2, `product_type` Subscription to Maintenance, through the form):** saved. **Side effect: `subscription_period` was cleared (null)** on the record.

**T-M2 result (two passes, RR0001115 and RR0001116, 19:37 UTC, after the type change):** the position **returned to owned 2,000, consumed 1,500, available 500, over-licensed $6,000, total spend $24,000, average price $12**. The Maintenance-type entitlement (500 rights) is **not counted** as Employee rights. The tier override is still not applied.

**Result of track 2b (tier override):** not applied in any configuration tested: the maintenance cost field on the Subscription (annual and monthly) and on the Maintenance type. Still `UNVERIFIED`: whether `license_cost` (hidden on the Employee form) or a different entitlement or model setting applies the tier prices.

**Also from the override form (read 2026-11-12):** the field is labelled **"License & Maintenance Cost"**, and the form note says it is the **monthly** subscription cost per employee. Our licenses are subscription period **Annually**. A monthly period is the next variable to test; the period is a field on the entitlement (`subscription_period`).

**Note:** the MCP's direct job execution returned "requires UI session" and wrote a script file for manual use. Nothing ran; the file was removed. Reconciliation runs by the user worked.

## Rung E probes (2026-11-12, build `sam-oracle-probe-2026.11.12.5`)

Scripts (all dry run first, all with a read-only verify): `scripts/115` Multitenant GLAS stand-in (PASS), `scripts/116` overview `partitioning_method` probe (PASS), `scripts/117` revert of 116 (PASS), `scripts/118` GLAS detail stand-in for hard partitioning (PASS), `scripts/119` revert of 118 (PASS), `scripts/120` IRE cloud chain (rejected, nothing written; kept as the record of the attempts), `scripts/121` cloud datacenter and subscription link, GlideRecord stand-in (PASS), `scripts/122` cloud host and Oracle instance, GlideRecord stand-in (PASS). Driver: `scripts/ui/sam-execute-job-ui.mjs` (clicks Execute Now on a `sysauto_script` record; no SN credentials needed; polling by REST through the MCP). The shell used for this run had no `SN_*` variables, so the repo drivers that poll with `query()` (`sam-run-reconciliation-ui.mjs`) were not used.

### E-VM: VMware duplicate check, then the probe (read only)

| Check | Result |
|---|---|
| `cmdb_ci_vmware_instance` named ITD-WSV-VM01 | **1 record** (sys_id `9f9e00503b181750608ef0ae53e45ac2`, `object_id` `vm-probe-wsv01`, updated 2026-11-06). The duplicate `499c80df…` from V2d is **not present**: removed on the user's confirmation 2026-11-06, confirmed again today |
| Install on VM01 | `922274e4…` (Database Server Enterprise, manual, the script 101 stand-in) and `df9e0050…` (Microsoft Windows Server 2022 Datacenter, from the Windows build). No other install |
| Relations on VM01 | `139e00503b…` (VM01 to ITD-WSV-ESX01, created 2026-10-28) and `d50f989b…` (ORCLWSV1 Runs on VM01, UI relation, 2026-11-07) |

Result: the duplicate blocker is resolved and the probe can continue. The IRE route to a VM-hosted instance is still closed: the hosting rules allow only `cmdb_ci_hardware` and `cmdb_ci_oslv_container` (V4). That rule was **not re-sent today** (a write would repeat V4), so V4 stands as the last reading. The consumption numbers for E2 remain the stand-in install's (V10 to V12, E2b/E2c). Reconlevel is `cluster` (read today; restored after E2c).

### E-MT: Multitenant, the GLAS feature input (the one input not yet tried)

| Step | Action | Result |
|---|---|---|
| MT0 | Reconciliation RR0001117 (UI Execute Now) before any change | Multitenant position (`samp_license_metric_result` for model `49878c5f…`): owned 10, **consumed 0**. The last read before this was 19:37 UTC (RR0001116): consumed 4 |
| MT1 | Script 115, dry run then live: stand-in option CI "ORCLPRB5 Multitenant" (`col010` multitenant, `col050` true, Contains from ORCLPRB5) | Dry run: created 1, failed 0. Live: created 1, failed 0, verify PASS (1 row, 1 relation) |
| MT2 | "SAM - Evaluate database option usage from Oracle GLAS data" (UI Execute Now, completed 23:32 UTC) | Diagnostics Pack, Tuning Pack and Partitioning rows set Yes (23:32). **No Multitenant row written.** |
| MT3 | Reconciliation RR0001118 (UI, completed 23:32:54) | Multitenant position owned 10, consumed **0**, available 10. Read once; RR0001117 (before the usage run) also read 0, so two passes agree |

Reading:
- **No mapping, no usage.** `samp_feature_option_mapping` (60 rows) has no Multitenant feature (only Partitioning, Tuning, Diagnostic and SQL features), so the GLAS feature input cannot turn Multitenant on. Adding a mapping row would be content the platform does not ship; it was not done.
- **Side effect found, not caused by this test.** The usage run at 20:18 UTC (the stand-in run from Rung G) set both Multitenant rows (ORCLPRB4, ORCLPRB5) to `currently_used` No. Reconciliation RR0001117 then unlinked them (`software_model` cleared, `software_model_result` and `license_metric_result` blank), and consumption fell from 4 to 0. This is inferred from the order of the runs and the rows; the link-clearing rule was not tested on its own.
- Consumption 4 before the 20:18 run came from the two Multitenant rows being in use (2 processors per host, E1e). To restore it, the option needs a usage input the platform maps: `UNVERIFIED` which name the shipped content would use, and a decision from the user on adding mapping content.
- The PDB count still has no visible effect (E1, E1e, E2 unchanged).
- **Decision (2026-11-12): keep Multitenant at consumed 0.** Forcing `currently_used` Yes would write a platform-computed field, and adding mapping content would ship data the platform does not have. A Multitenant license with 10 rights owned and none in use is a realistic over-licensed story. Script 115's stand-in CI is kept (no effect; removal needs confirmation).
- **Decision (later the same day, user request): cloud BYOL built in this rung.** The build reached the platform's install step and the cloud fields stayed empty (see E-BYOL).

### E-HARD: hard partitioning, first probe

| Step | Action | Result |
|---|---|---|
| HP0 | Baseline after RR0001118: Enterprise Per Processor position (model `499d6f0b…`, result `8fee8bc1…`): owned 12, **consumed 62**, available -50, unlicensed installs 2 | Read only. ORCLPRB6 (ITD-ORA-LNX06, 1 socket x 4 cores, install `996c4ec9…`) is in this position. The 62 includes the cluster's 48 (read only) |
| HP1 | Script 116, dry run then live: `partitioning_method` on the ORCLPRB6 stand-in overview row, `""` to `Hard` | Dry run: updated 1. Live: updated 1, verify PASS |
| HP2 | Reconciliation RR0001119 and RR0001120 (UI) | Enterprise Per Processor consumed **62** on both passes: **no change**. Named User Plus unchanged (consumed 0) |

| HP3 | Script 117 (dry run, then live, verify PASS): `partitioning_method` on ORCLPRB6 reverted to empty | Restored the stand-in row's original state, because an unverified value with no effect is not a realistic demo value. No delete |

| HP4 | Script 118 (dry run, then live, verify PASS): GLAS **detail** stand-in row for ORCLPRB6 (`cmdb_ci_ora_lms_detail`) with `partitioning_method` `Hard`, 4 physical cores, 1 socket. No relation | Baseline after the revert (RR0001121): Enterprise Per Processor **consumed 62**. Reconciliation RR0001122 and RR0001123: **consumed 62 on both passes, no change** |
| HP5 | Script 119 (dry run, then live, verify PASS): detail row `partitioning_method` reverted to empty; the row itself kept (no delete) | Net change: none |

Reading: hard partitioning does **not** move Enterprise Per Processor consumption through either GLAS input on this instance. Tested: the overview row (HP1 to HP2) and the detail row (HP4). Still `UNVERIFIED`: the platform's accepted value spelling (`Hard` was a probe value; the calculator may read a different value), and a host with a real physical partition, since ORCLPRB6 is 4 cores and partition size cannot be shown. The GLAS collector is the only documented source of the partition method, and it is not on this instance, so hard partitioning has no demo story yet and the dataset carries no hard-partition claim.

### E-BYOL: cloud BYOL (built to the platform's install step; BLOCKED 2026-11-16, result not reached)

Build (2026-11-12, build `sam-oracle-probe-2026.11.12.6`):

| Step | Action | Result |
|---|---|---|
| BY1 | Script 120, IRE, raw inputs (cloud host, Oracle instance, datacenter, subscription, relations) | **Rejected, nothing written**, in four attempts. (a) Cloud host alone: MISSING_DEPENDENCY, the host must be `Hosted on` a logical datacenter. (b) Add the datacenter: its rule `cmdb_ci_logical_datacenter >> Hosted on >> cmdb_ci_cloud_service_account` gave MISSING_DEPENDENCY. (c) Add the subscription: MISSING_MATCHING_ATTRIBUTES (the "Azure Subscription Rule" matches on `object_id`), fixed by a probe GUID. (d) Full chain: the datacenter relation was abandoned in both directions (`Hosted on::Hosts` is the correct relation type), and the host and instance were abandoned with it |
| BY2 | Script 121: datacenter `ITD-AZ-EASTUS` and its `Hosted on` link to subscription `ITD-AZ-SUB-PROD`, GlideRecord (dry run, then live, verify PASS) | **Stand-in**, same precedent as the WebLogic CI (Rung G). The subscription was IRE-created first (script 120 step A, `2cc413c1…`) |
| BY3 | Script 122: cloud host `ITD-AZ-ORA01` (`cmdb_ci_cloud_host`, host type `Dsv3-Type1`, Azure, 1 CPU x 8 cores x 2 threads = 16 vCPU, a slice of the Dsv3-Type1 configuration of 40 cores), Oracle `ORCLAZ1` (Enterprise 19.0.0.0), relations instance `Runs on` host and host `Hosted on` datacenter (GlideRecord, dry run, then live, verify PASS) | **Stand-in**. The IRE could not take the hierarchy (BY1), and the host and instance were not created by discovery |
| BY4 | Job **SAM - Software Asset Connections** (UI Execute Now) | Install **Database Server Enterprise** on `ITD-AZ-ORA01` created (`e5659b05…`), `active` false at first |
| BY5 | Job **SAM - Deduplicate Install Table** (UI) | Install `active` true, `deduplicated` true. Reused the existing Enterprise discovery model (no new model) |
| BY6 | Reconciliation RR0001124 and RR0001125 (UI, two passes) | Install `software_model` **Oracle Database Enterprise**, `is_reconciled` true, `unlicensed_install` true, **no `license_metric_result`**. Enterprise Per Processor position unchanged (consumed 62, owned 12) |

Result: **the cloud install is not counted.** `cloud_license_type`, `cloud_license_type_source`, `cloud_provider`, `cloud_service_type` and `cloud_host_type` on the install all stayed empty after two reconciliation passes. The source choices (`sn_discovery`, `cloud_insights`, `third_party_integration`, `manual_tags`, `defaulted_in_recon`) are platform-computed. The probe wrote none of them (computed fields are not written, real-flow rule). So the BYOL versus License Included position cannot be read on this instance.

What is still needed to reach the BYOL result (`UNVERIFIED` which applies):
- A cloud discovery source that sets the install's cloud fields from the cloud host (SN Discovery against a real cloud account, or Cloud Insights). None is on rlwap4.
- The `manual_tags` route does not apply to Oracle Database (see `SAM_cloud_license_type.md`: the stamp reads discovery tags only for Oracle Database on a datacenter). Manual tags feed WebLogic instead. A test of a manual tag on the Oracle host is expected to show no change; not run.

Probe records (kept, no delete): `ITD-AZ-ORA01` (cloud host), `ORCLAZ1` (instance), `ITD-AZ-EASTUS` (datacenter), `ITD-AZ-SUB-PROD` (subscription; object_id is a fictional probe GUID), install `e5659b05…`, and the four relations. Deleting them needs the user's confirmation.

The previous reading (cloud BYOL not started, blocked by a missing cloud-hosted Oracle install) is superseded by this build.

What the platform holds (read before the build):
- `cmdb_sam_sw_install.cloud_license_type`: choices **BYOL** and **License Included** (the same choices on `samp_ms_infra_lic_report`).
- `cloud_license_type_source`: `cloud_insights`, `third_party_integration`, `sn_discovery`, `defaulted_in_recon`, `manual_tags`.
- `cloud_provider`, `cloud_service_type`, `cloud_host_type` (`shared` or `dedicated`). Dedicated host types come from `samp_cloud_host_configuration`.
- On rlwap4 before the build: **0 installs** with a cloud license type, provider or host type.

## Traps found

1. **Relation direction.** The IRE hosting rule is `cmdb_ci_appl >> Runs on >> cmdb_ci_hardware` (also container). Host as parent fails with `MISSING_DEPENDENCY` and nothing is written (all-or-nothing: the host also fails with `INSERT_FAILED`). Instance is parent, host is child.
2. **The install is born inactive.** Without the dedupe job it stays `active` false and is not counted. Run A4 before reconciling.
3. **No software model, no position.** The install gets `software_model` only after a model exists for product + edition and reconciliation runs. A model with no `product` or `edition` (the 5 samples) does not match.
4. **Entitlement metric list is group-limited.** Oracle models offer only the Oracle metrics (see `SAM_Entitlement_Records.md`).
5. **Reconciliation run adds a result row** (`RR0001025`, `RR0001026`, `RR0001027` for probes A and B); do not loop it. Results are written over a few seconds: the model result appears before the metric result, so read after about 30 s.
6. **Allocating fewer rights than the host needs does not make it compliant**, and a license with all its rights allocated has `allocations_available` 0, so raise `purchased_rights` before a further allocation.
7. **The allocation driver adds a row every run** (no de-duplication); query `alm_entitlement_asset` first.

> **Release re-read 2026-11-16:** rlwap4 reports Australia patch 5b (`glide.war` `glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042`). The probes in this doc were run on patch 5a. Treat their results as possibly stale until re-verified on 5b.
> **Patch 5b re-read 2026-11-16 (rlwap4, read only, `sam-oracle` positions and options):** the probe readings below still match on 5b for these checks: Enterprise Per Processor (model `499d6f0b`) owned 12, consumed 62, available -50, 2 unlicensed installs (results 10:00 and 20:21 UTC); Enterprise Named User Plus owned 250, consumed 0; Standard NUP (model `65d6b787`) owned 50, consumed 12, available 38 (Probe F); Multitenant model (`49878c5f`) owned 10, consumed 0; options in use on `samp_oracle_options` = 6 rows (`currently_used` Yes, last usage 2026-11-10), the same six as the 11-12 usage run. Second batch, same day, read only: Track 1 Partitioning license has 0 allocations (10 rights, 10 available) and Enterprise has 3 allocations available (12 rights), as at the end of Track 1. Cloud install `e5659b05` still has empty cloud license type, source and provider. Instance table (`cmdb_ci_db_ora_instance`): the editions, versions and CDB flags match the ladder, and ORCLAZ1 is the cloud instance. Track 2 Employee position (latest 20:21 UTC): owned 2,000, consumed 1,500, available 500, total spend 24,000, matching the final Track 2 state. Candidates: RCC0000043 still Ready (11); RCC0000037 state 16. Third batch, same day, read only: Linux hosts `ITD-ORA-LNX01` to `06` exist with the core counts the probes recorded (LNX01 and LNX02 2 by 8, LNX03 4 cores with 8 CPUs, LNX04 to LNX06 4 cores each). PDB CIs: 7 rows (ORCLPRB5 PDB01 to PDB05, ORCLPRB4 PDB01 and PDB02), as in the Multitenant probes. Option CIs in `cmdb_ci_orcl_options`: 6 rows (the 5 GLAS stand-in options plus the ORCLPRB5 Multitenant row). Fourth batch, same day, read only: GLAS job log `sn_itom_oracleglas_job_log` has 3 completed rows (19:57, 20:19 and 23:04 UTC on 11-12), matching the ladder, and no rows from the failed UI attempts. VMware VM `ITD-WSV-VM01` is one record (object_id `vm-probe-wsv01`), so the duplicate from V2d is still gone. Its manual Enterprise install is present. The same VM also has a ServiceNow-discovered install on another model (sys_id `df9e00503b…`, active), which the ladder does not mention; origin `UNVERIFIED`. Fifth batch, same day, read only: the Oracle report definitions are present (`sys_report`: Oracle Infrastructure Report on `samp_licenses_required_by`, Oracle Option Usage on `samp_oracle_options`, Oracle Instances in GLAS and DBA Users on the GLAS tables, and three Oracle Middleware reports on `cmdb_ci_config_file_tracked`). The Oracle product has 20+ rows in `samp_licenses_required_by` now, many of them `sys_user` rows from the NUP probes, so the infrastructure report row count (12 on 11-12) cannot be reconciled from the table alone. Report filter read 2026-11-16: `license_metric_result.software_model.product` = Oracle Database. Rows that match now: 11 (not 12). Eight `cmdb_ci_computer` rows (the Oracle Linux hosts in the ladder are `cmdb_ci_linux_server`, and none of them appears as `required_by` here), two more computer rows, and the Windows cluster `ITD-WSV-CLUSTER01` (48 licences). Resolved 2026-11-16 (read only): the 10 computer rows are the Oracle Linux hosts ITD-ORA-LNX01, 02, 04, 05 and 06 (their class is `cmdb_ci_linux_server`, a child of computer, which is why a `required_by_table` filter returned nothing). With the Windows cluster row that makes 11. The missing 12th row is most likely ITD-ORA-LNX03 (8 CPUs, socket cap, Probe I): it now has 0 `samp_licenses_required_by` rows, which fits the exclusion in Probe I. Whether the row was removed by a later reconciliation or was never in the 11-12 reading is not confirmed (`UNVERIFIED`). Sixth batch, same day, read only: Probe G and H positions are consistent with the later state (Standard NUP 50 owned, 12 consumed after Probe F; Enterprise NUP 250 owned, 0 consumed, blocked while Per Processor is in use). Probe I: host ITD-ORA-LNX03 (8 CPUs) is present, the removal candidate RCC0000042 (Oracle Database Standard, invalid configuration) still exists, and the SE2 discovery model remains partially normalized (see the Rung C decision). Seventh batch, same day, read only: probes A to E are step-by-step histories, so they were checked by their end states, not replayed. Their end states still hold on 5b: Standard Per Processor consumed 0 while Standard NUP is in use (Probe G), Enterprise NUP owned 250 with consumed 0 while Per Processor is in use (Probes D and E), and Enterprise Per Processor allocation (Probes A and B) now reads 3 allocations available on 12 rights, consistent with the later Track 1 and Track 2 steps. Report outputs re-read on 5b, read only, after a sign-in (screenshots `captures/sam-workbench-oracle-card-1.png` to `-3.png`): Oracle infrastructure report shows 11 rows (LNX01 three, LNX02 one, LNX04 two, LNX05 two, LNX06 two, ITD-WSV-CLUSTER01 one; no LNX03), matching the REST count. Usage indicators show 6 rows (ORCLPRB1 Partitioning and Diagnostic Pack, ORCLPRB4 and ORCLPRB5 Diagnostic Pack, ORCLPRB6 Tuning Pack and Diagnostic Pack), matching the 11-12 list. Deployments per agreement show 6 rows (five Enterprise Per Processor, one Standard NUP), matching the ladder. Earlier "not found" results from the driver were the expired browser session, not a change to the cards. Treat those as 5a results until re-read.
> **Cluster rerun 2026-11-16:** SAM reconciliation RR0001127 (UI Execute Now, `scripts/ui/sam-execute-job-ui.mjs`) on rlwap4. Enterprise Per Processor (model `499d6f0b`, metric result `c369cf9e…`, updated 20:21 UTC): owned 12, consumed 62, available -50, unlicensed installs 2, allocated in use 9, not allocated in use 3. This is the cluster-included position, and it supersedes the 11-06 reading (`f63c009f…`, consumed 12) used in the probe text above. The platform also ran RR0001126 at 10:00 UTC today on its own schedule.

## Rungs still to walk (`UNVERIFIED`)

- A9 Potential savings for Oracle Database: done (Probes A9, A9b). Done too: Ready candidate and Database row in `samp_reclaim_entity_analysis` (Probe A9e); no re-creation on the closed Enterprise install (A9c, A9e); RCC0000037 resolution (A9d). Open: Now Assist reclamation rule suggestion screen for Database. Checked 2026-11-12 (read only, `scripts/ui/sam-view-reclaim-suggestions-ui.mjs`, `captures/sam-reclaim-rule-suggestions-list.png`): the classic list `samp_reclaim_rule_suggestion_list.do` shows "No records to display" for admin, the same as the REST read (0 rows, ACL noted in `SAM_Reclamation_and_Usage.md`). So the suggestion rows are not readable from the list view. Not confirmed whether the Now Assist panel shows them; `UNVERIFIED`. Status 2026-11-16: checked the Ready Database candidate RCC0000043 (`samp_sw_reclamation_candidate`, state 11, model Oracle Database Enterprise, install on ITD-ORA-LNX04, potential savings `$47,500`) on its form (browser read, `captures/rung-a9-rcc0000043.png`). The form shows no Now Assist suggestion panel; the only suggestion surface found is the classic list, which is empty. Panel location: the SAM overview (`/now/softwareasset/home`) Activity center, "AI activity log", Reclamation rules row, badge "2 suggestions" (screenshot `captures/sam-workspace-home.png`). Clicking the badge opens an Otto conversation ("The conversation is opening in Otto"), not a suggestion list, so the suggestion content is not read. Whether that conversation issues a generative call was not checked; the dialog was closed without action (`captures/sam-reclaim-suggestions-panel.png`). Opened the Otto conversation on 2026-11-16 (user approved): Otto lists two products that need a reclamation rule, "Microsoft Office" and "Microsoft Windows Server", sorted by spend. Oracle Database is not in the list, so no Oracle Database suggestion is produced on rlwap4 at this point. A notice "NowAssist needs your input: Create software reclamation rule" is open; not acted on (screenshots `captures/otto-reclaim-suggestions.png`). Why Oracle Database is absent is `UNVERIFIED`.
- B Named User Plus: done (probes C to H, and Probe F for the platform-generated path). Resolved: `user_cal` / `device_cal` rows do not add (only `user_device_cal` does), see Probe F. Still open: the reason (UNVERIFIED), and the Users tab role. Users tab role checked 2026-11-16 by impersonation (user approved; ended afterwards, session back to System Administrator). Result: the tab on the entitlement form is labelled "User Allocations", not "Users". As Lucius Bagnoli (`lucius.bagnoli`, no roles) the entitlement form is refused ("Security constraints prevent access to requested page"). As Software Manager (`sam`, role `sam`) the form opens and shows "User Allocations" (screenshots `captures/rung-b-license-as-lucius.png`, `captures/rung-b-license-as-sam.png`). So the minimum needed is a SAM role; the exact role between no roles and `sam` is `UNVERIFIED`, and the reason for the NUP rule is still open. Checked 2026-11-16: the NUP calculator `sn_itam_samp.SamOracleNamedUserPlusLicenseCalculator` returns a blank `script` over REST on rlwap4 (same as the other Oracle calculators), so the rule cannot be read from the platform code; it needs a UI read or a direct test.
- C Standard Edition: Per Processor on Standard done (probe G: sockets, no core factor, NUP wins when client access exists). Host above the socket cap: done (Probe I). SE2 edition value: tried "Standard Edition 2", "Standard Edition Two" and "SE2" (Probe I4), none fully normalizes; still to try: manual normalization in the UI. Checked 2026-11-16 (read only, browser form read of discovery model `1754089393589310cabdfe019803d627`, "Database Server SE2 19.1.0"): status "partially normalized", `norm_product` and `norm_publisher` set (Oracle Database), `norm_edition` empty, `norm_version` empty. `norm_edition` is platform-computed by the normalization rules, which are not readable over REST on rlwap4 (`samp_regex_normalization_rule` returns 403). Not hand-set: it is a computed field under the real-flow rule. Decision needed: allow a manual override on the form, or leave SE2 partially normalized and documented.
- D Options and management packs: done for one licensed and one unlicensed option (Probe D options, D1 to D5). Status 2026-11-16 (Rung D pass): (1) Auto-allocation: closed **negative** by Track 1 (update path and insert path, two passes each), see "Track 1" above. (2) Second option on another host: done, Partitioning on ORCLPRB6 with host ITD-ORA-LNX06 (script 109, option linked, 0 allocations). (3) Multitenant PDB rule: no visible effect in E1, E1e, E2 and E-MT; the rule itself is not found (`UNVERIFIED`). (4) Now Assist option view: not found. The Oracle Database Enterprise model form (browser read 2026-11-16, `captures/rung-d-oracle-enterprise-model.png`) has no option-specific Now Assist element; its Skills tab was opened 2026-11-16 (browser, `captures/rung-d-model-skills-tab.png`): the list shows a Skill and Skill Description column scoped to "Model = Oracle Database Enterprise", but no row text was readable, so whether a skill is attached is `UNVERIFIED`.
- E Multitenant PDB counts: done for the inputs tried (Probes E1, E1e, E2, and the GLAS feature input in "Rung E probes": no visible PDB or usage effect that restores the count; the 20:18 usage run took consumption from 4 to 0). VMware soft partitioning: duplicate VM resolved (read-only check, "Rung E probes"); the IRE route to a VM-hosted instance stays closed (V4); the consumption numbers are the stand-in install (V10 to V12, E2b/E2c). Hard partitioning: two GLAS inputs tested (overview and detail), no effect on consumption. Checked 2026-11-16: `partitioning_method` on `cmdb_ci_ora_lms_overview` is a free string (255 characters, no choice list, `sys_dictionary` read), so any spelling is stored. Whether the platform reads a particular spelling is not shown: the platform code that would show it is not readable over REST, and no test has changed consumption. A real partitioned host is still `UNVERIFIED`. Cloud BYOL: built to the install step (cloud host, Oracle instance, install, reconciliation); the cloud fields that carry BYOL stayed empty, so the BYOL result is not reached (needs cloud discovery data; see E-BYOL). **Status 2026-11-16: BLOCKED.** The cloud BYOL result cannot be reached on rlwap4. The stamping job reads discovery tags only for Oracle Database on a datacenter (`SAM_cloud_license_type.md`), and no discovery source is on the instance. Accepted as blocked by the user. Rung E is otherwise complete for the inputs tried.
- F Java SE Employee metric and ULA-equivalent agreement: done (Track 2). Status 2026-11-16: BLOCKED on both open items. (1) Price-tier override: not applied in any configuration tested (Track 2b). `license_cost` is hidden for the Employee metric by a UI policy, so it cannot be set from the UI; setting it by script would be a shortcut, not the real flow. Stays `UNVERIFIED` until a UI path exists. (2) IULA as Oracle ULA: the agreement-type choice on the entitlement form is labelled "Unlimited License Agreement (ULA)" (read 2026-11-16 as Software Manager; the earlier "(IULA)" note is superseded). The mapping to Oracle's ULA is a commercial definition, not a platform value, so it cannot be verified on the instance.
- G Oracle Publisher Compliance flow and the Oracle reports (source tables). Checked 2026-11-12 (read only, `scripts/ui/sam-view-oracle-reports-ui.mjs`):
  - **"Oracle Publisher Compliance" does not exist on rlwap4 under that name.** No match in `sys_hub_flow`, `sys_pd_process_definition`, `wf_workflow`, `sysauto_script`, `sys_script_include`, `sysevent_register` or `sys_script` (business rules). The name in `SAM_flows.md` is unverified and should be treated as stale. The Oracle logic that does exist is the calculators (`SamOracle*LicenseCalculator`, `SampProductCalculatorOracle`), `SamPublisherCalculatorOracle`, `OracleOptionUsageEngine`, and the Oracle jobs listed in the sysauto check (weekly option update and option usage from GLAS data, reclamation candidates for cloud and Tuning Pack, retired-server cleanup).
  - **Nine Oracle reports** (`sys_report`) open in the viewer. They open in the report designer with a live preview. Option Usage previews 4 licensable options in use. Infrastructure (`samp_licenses_required_by`) lists 12 records. Nothing was saved. Screens are in `captures/oracle-report-*.png`.
  - Run (Run button, not saved; `captures/oracle-report-*-run.png`): **Oracle Infrastructure Report** shows 12 rows of `samp_licenses_required_by`, one per host and option (Enterprise Per Processor on ITD-ORA-LNX01 and ITD-ORA-LNX05, Diagnostics Pack, Partitioning, Multitenant, Standard NUP on ITD-ORA-LNX02). It also shows **ITD-WSV-CLUSTER01** with Enterprise Per Processor **48** licenses required, which is not one of the probe hosts. Traced 2026-11-12: it is a `cmdb_ci_vcenter_cluster` created 2026-10-28 by the Microsoft/Windows build `sam-2026.10.28.1` (comment `source:itam-demo-data`, created by `system`), not by the Oracle probes. The report lists it under the Enterprise Per Processor model. Whether it changes the probe position was not checked.
  - **Instance table rows (read 2026-11-12, `cmdb_ci_db_ora_instance`, 7 rows):** ORCLPRB1 (Enterprise), ORCLPRB2 (Standard), ORCLPRB3 (Standard, 8 sockets), ORCLPRB4 (Enterprise, CDB), ORCLPRB5 (Enterprise, CDB), ORCLPRB6 (Enterprise), ORCLWSV1 (Enterprise, CDB NO; probe E2 VMware). All `install_status` 1 (In use), all tagged `source:itam-demo-data`.
  - **PDB rows (read 2026-11-12, `cmdb_ci_oracle_database`, 7 rows):** ORCLPRB5_PDB01 to PDB05 (`type` PDB) and ORCLPRB4_PDB01, PDB02 (`type` empty), each linked to its instance through `database_instance`. **Discovered Oracle Instance** counts 7 rows in `cmdb_ci_db_ora_instance`. Option Usage previews 4 options in use.
  - Instance-level tables (names checked in `sys_db_object`, rows not yet read): `cmdb_ci_db_ora_instance` (label "Oracle Instance"; `cmdb_ci_ora_instance` does not exist), `cmdb_ci_oracle_database` (PDB CIs, label "Oracle Database"), `cmdb_ci_db_ora_pdb_instance`, `cmdb_ci_db_ora_listener`, `cmdb_ci_db_ora_service`, `cmdb_ci_db_ora_catalog`, `cmdb_ci_orcl_dba_users`, the GLAS tables `cmdb_ci_ora_lms` (base), `cmdb_ci_ora_lms_overview`, `cmdb_ci_ora_lms_detail`, and `samp_oracle_feature_usage`.
  - **GLAS download page** (`sn_itom_oracleglas_glas_data_download_ui.do`, UI page `glas_data_download_ui`, scope Oracle GLAS; read only, `scripts/ui/glas-view-download-ui.mjs`, `captures/glas-data-download-ui.png`). It is an **export out of the instance**, not an import. It does not fill the reports. Step 1 (Oracle Database, Middleware, Java checkboxes, then the download button) goes to `exportLinuxServerToCsv.do` with `ni.oracledb` / `ni.oraclemw` / `ni.oraclejava` = false for each box left unticked. Step 2 is `exportvCenterHardwareInfoAsZip.do` and Step 3 is `exportvCenterVMsInfoAsZip.do`. If `AssetGLASUtils.isAsyncDownload` is true, the button instead starts the job `sn_itom_oracleglas.GLASReportUtils` (createGLASReport, createVcenterHardwareReport, createVcenterVMReport), asks for an email address, and logs a row in `sn_itom_oracleglas_job_log` (status `completed` or `in progress`).
  - **What fills the reports:** the GLAS report tables `cmdb_ci_ora_lms` (base), `cmdb_ci_ora_lms_overview`, `cmdb_ci_ora_lms_detail` and `cmdb_ci_orcl_dba_users` (the DBA user rows, which the platform reads from the collection). `sn_itom_oracleglas_glas_data_for_database` is the collector's database audit input, and it has 0 rows on rlwap4. The Oracle collector runs on the database servers outside the instance and its results come back through the Store app data collection. The repo has no way to run that collector. The 12 `APP_*@ORCLPRB2` DBA user rows are the probe seed (script 105), not collector output.
  - **Not verified:** whether the exported files, once taken off the instance, come back as collector data on this instance. Not tested. Running the download on rlwap4 is a write (job log row and an email), so it has not been run.
  - One `sn_itom_oracleglas_job_log` row exists (status `completed`, created 2026-11-12 19:57:52 UTC by `admin`). This session did not start it: the page was only loaded and read. Its source is not traced.
  - **Option usage input, mapped 2026-11-12 (from `OracleOptionUsageEngine`, `OptionUsageUtil`).** The usage job reads GLAS data two ways, chosen by property `sn_itom_oracleglas.enable_large_env_glas_data_collection` (**false** on rlwap4, so the legacy path is used):
    - Legacy (false): child CIs of class `cmdb_ci_orcl_options` related to the instance by `Contains::Contained by`. Fields used: `machine_id`, `db_name`, `host_name`, `option_name`, `option_query`, and `col010` to `col070`.
    - V2 (true): rows in `sn_itom_oracleglas_glas_data_for_database` (type `ORCL_OPTIONS`), each line of `content` split on `###`. Not used here.
    - Rule for a feature row: `dba_feature_usage_statistics` with `option_query` `10g`, `col010` containing the lowercased mapping feature, `col050` `true` (in use), `col060` first usage, `col070` last usage. Mapping: **`samp_feature_option_mapping`** (60 rows; the earlier note about `samp_oracle_feature_option_mapping` was the wrong table). Options used in the stand-in: "Diagnostic Pack" to Diagnostics Pack, "Partitioning (user)" to Partitioning, "Tuning pack" to Tuning Pack.
    - Side effect of the job: `_saveOptionUsage` updates `currently_used`, `detected_usage_type`, `first_usage`, `last_usage` on existing `samp_oracle_options` rows, and inserts missing ones with `licensable` true.
  - **Stand-in data (2026-11-12, script `scripts/110-sam-oracle-glas-standin.server.js`, build `sam-glas-standin-2026.11.12.1`, VERIFY PASS).** **Simulated, not collector output.** Rob chose this on 2026-11-12 because no Oracle database is available to collect from. Every row is tagged `standin:oracle-glas-collector`:
    - `cmdb_ci_ora_lms_overview`: 6 rows (ORCLPRB1 to ORCLPRB6), with edition, version 19.0.0.0, cores, sockets and DBA user count (ORCLPRB2 12). ORCLWSV1 is skipped (no host recorded).
    - `cmdb_ci_orcl_options`: 5 rows with `Contains` relations: ORCLPRB1 Diagnostic Pack and Partitioning (user), ORCLPRB4 and ORCLPRB5 Diagnostic Pack, ORCLPRB6 Tuning pack.
    - Not written: the V2 content table, `sys_properties`, DBA user CIs (already present for ORCLPRB2 from script 105).
    - Collection jobs: the usage job is **not** run by the script. Run "SAM - Evaluate database option usage from Oracle GLAS data" (Execute Now) to test it. Check the probe option rows before and after: the job changes them.
  - **Result of the usage job on the stand-in (run by Rob, 2026-11-12 about 20:18 UTC, `samp_oracle_options` rows updated or inserted):** the job wrote about 100 option rows, one per licensable option for each instance it knows. Rows with no usage read `currently_used` No. Usage rows that match the stand-in: ORCLPRB1 (`cmdb_ci_appl` 8a7d6747) Diagnostics Pack and Partitioning, ORCLPRB5 (4cb6cc1b) Diagnostics Pack, ORCLPRB4 (60418c1b) Diagnostics Pack, ORCLPRB6 (455c8ac9) Tuning Pack. Each is Yes, with first usage 2025-10-08 and last usage 2026-11-10. Two results do not match the stand-in: ORCLPRB6 also shows **Diagnostics Pack** Yes (inserted by the job, not in the stand-in; likely the Tuning Pack dependency rule, `UNVERIFIED`), and ORCLPRB4 Diagnostics Pack is `licensable` **false** (set by probe D-DIAG earlier, not changed by the job). The job marked ORCLPRB2 and ORCLPRB3 options No.
  - **Oracle audit reports: created and then deleted (2026-11-12, on Rob's request).** Rob's Oracle counts live in the Oracle section of License usage on the SAM Workspace, so no extra reports are kept. Script `scripts/111-sam-oracle-audit-reports.server.js` (build `sam-oracle-audit-reports-2026.11.12.1`, VERIFY PASS) created them; the four tagged records were deleted (VERIFY: 0 remain). The description below is kept as history. Four classic reports, roles `sam_admin,sam_user`. A classic report cannot join tables, so the audit is four reports: "Oracle Audit - Options In Use by Instance" (`samp_oracle_options`, group by instance, filter licensable and in use), "Oracle Audit - Options In Use by Option" (same filter, group by option), "Oracle Audit - Instances by Edition" (`cmdb_ci_db_ora_instance`, group by edition), and "Oracle Audit - DBA Users by Instance" (`cmdb_ci_orcl_dba_users`, group by `db_name`). Checked in the browser (`scripts/ui/sam-view-oracle-audit-reports-ui.mjs`, `captures/oracle-audit-*-run.png`): Options In Use by Instance shows ORCLPRB1 2, ORCLPRB6 2, ORCLPRB5 1 (ORCLPRB4 absent: its Diagnostics row is not licensable).
  - **Middleware stand-in (script `scripts/112-sam-oracle-glas-middleware-standin.server.js`, build `sam-glas-mw-standin-2026.11.12.1`, VERIFY PASS).** Simulated, same override as the DB stand-in. Host `ITD-WLS-01`, WebLogic CI "ITD-WLS-01 WebLogic" (`cmdb_ci_app_server_weblogic`) with `Runs on` the host, and two `cmdb_ci_config_file_tracked` rows related to the WebLogic CI and host: `config.xml` (captured) and `domain.xml` (content is the filter text, so it is "not captured"). The reports on the GLAS page now show data: "Oracle Middleware Tracked Configuration Files" (ITD-WLS-01 = 1) and "...Content Not Captured" (ITD-WLS-01 WebLogic = 1).
  - **IRE trap, WebLogic class:** the IRE rejected the WebLogic CI with `MISSING_MATCHING_ATTRIBUTES`. That identification rule is `cmdb_identifier` "Weblogic" (entry table `cmdb_ci_app_server_weblogic`), but its attribute table could not be read over REST. So the CI was created by GlideRecord insert, a deviation from the discovery path. The IRE payload also abandoned the host insert in the same request, so the host was inserted by GlideRecord too.
  - The first run of this build left two `cmdb_ci_config_file_tracked` rows with an empty `related_ci`. They were updated, not deleted.
  - **SAM Workspace check (2026-11-12, read only, `scripts/ui/sam-view-workbench-oracle-ui.mjs`, `captures/sam-workbench-oracle-card-*.png`).** License usage (`/now/softwareasset/licenseworkbench`), Reports tab (index 3), has three Oracle cards. They open as lists, nothing is saved: **Oracle infrastructure report** 12 rows (same as the classic report); **Usage indicators for Oracle Database Options and Management Pack** 6 rows (ORCLPRB1 Partitioning and Diagnostic Pack, ORCLPRB4 and ORCLPRB5 Diagnostic Pack, ORCLPRB6 Tuning pack and Diagnostic Pack, which is the job-inserted row); **Oracle Database deployments per agreement** 6 rows (five Enterprise Per Processor, one Standard Named User Plus). The Reports catalogue is a Platform Analytics-style card list; the workspace uses shadow DOM, so card text is found by text, not selector.
  - Still open: the Publisher compliance roll-up itself (the flow is not found).
  - **Rung G validation pass (2026-11-12, read only unless stated):**
    1. **Publisher Compliance flow:** `sys_hub_flow` name search for "Publisher" + "Compliance" returns 0 rows. The name in `SAM_flows.md` is stale. Not an open Oracle gap: the Oracle logic is the calculators and jobs listed above. Re-checked 2026-11-16: the name no longer appears in any `reference/flows` doc, so there is nothing to correct there.
    2. **ORCLPRB6 Diagnostics Pack row: explained, not a trap.** The stand-in input for ORCLPRB6 is one option CI, `col010` "tuning pack". The OOB `samp_feature_option_mapping` has feature "Tuning pack" mapped to **two** option sets: Tuning Pack (`872fa505…`) and Diagnostic Pack (`252fa505…`), both created 2022 in the global domain. The usage job therefore writes a Diagnostics Pack row for any "Tuning pack" feature. The row is licensable and `currently_used` Yes, as the mapping says. Whether real Oracle usage supports it is a question for the GLAS data, not the platform.
    3. **ITD-WSV-CLUSTER01: has an effect, on a different position than the Oracle probe reading.** The cluster (`cmdb_ci_vcenter_cluster`, from the Windows build) has one `samp_licenses_required_by` row: 48 Per Processor licences, model "Oracle Database Enterprise" (`499d6f0b…`), status `not_licensed`, metric result `b22912c5…`. That position currently reads owned 12, consumed 62, available -50, `unlicensed_installs` 2 (updated 2026-11-12 19:38). The position the Oracle probes reported (`f63c009f…`, owned 12, consumed 12) was last updated 2026-11-06 and does not include the cluster. Both positions use the same license metric (`3135b14…`). Decided 2026-11-12 by the user: the Enterprise demo story uses the cluster position `b22912c5…` (no change made to either position). The probe numbers in Probe O4 are stale against this.
    4. **GLAS download export: not completed.** Approved by the user, then attempted through `scripts/ui/glas-run-download-ui.mjs` (ticks Oracle Database and Oracle Middleware, clicks the Step 1 download control). The checkboxes are a span that intercepts plain clicks (force click needed) and the Step 1 icon has no button role and is enabled only after a box is ticked. Two click attempts produced no download, no navigation, no email prompt, and no `sn_itom_oracleglas_job_log` row (the log still shows the two rows from 19:57 and 20:19). The round trip (exported files returning as collector data) remains `UNVERIFIED`: there is no import UI on the page, so it can only be tested outside the instance.
    5. **WebLogic identification rule: attributes read from the UI (user screenshot).** `cmdb_identifier` "Weblogic" (sys_id `79ecaab3ff100200ab8fffffffffff08`, active, global) has identifier entry `cmdb_ci_app_server_weblogic`, criterion attributes `sys_class_name`, `server_name`, `weblogic_domain`, `domain_directory`, search table "Oracle WebLogic", priority 100, allow null attribute on, allow fallback to parent's rules on. **Cause of the earlier `MISSING_MATCHING_ATTRIBUTES`:** the stand-in WebLogic CI "ITD-WLS-01 WebLogic" (`a3756a4d3ba81750608ef0ae53e45a12`) has empty `server_name`, `weblogic_domain` and `domain_directory`, and the IRE payload did not set them. The GlideRecord insert is therefore a payload gap, not a rule that cannot be met. The next step is to set those three fields on the stand-in CI and retest the IRE (a write: dry run first, needs approval).
    5b. **Resolved 2026-11-12 (scripts 114 and 113 retest, builds `sam-glas-weblogic-dedupe-2026.11.12.1` and `sam-glas-weblogic-ire-2026.11.12.1`).** User confirmed the delete. Script 114 deleted the duplicate CI `289ac7c5…` and its relation `a09ac7c5…` (no config file pointed at the duplicate), then set `server_name`, `weblogic_domain` and `domain_directory` on the original `a3756a4d…`. Verify PASS. Then the IRE retest matched the "Weblogic" rule on those four attributes (`MATCHED`, identifier entry `75ecaab3…`), **UPDATE** on `a3756a4d…`, host `NO_CHANGE`, relation `NO_CHANGE` (`eb756a4d…`). Verify: 1 CI, attributes set, Runs on linked. Result: the stand-in WebLogic CI is now identified through the IRE rule, not a direct insert, so the deviation is closed. Config file links re-read after the change: `config.xml` and `domain.xml` both point at the original `a3756a4d…` and host `27756a4d…`.
    5a. **Live IRE retest (script 113, build `sam-glas-weblogic-ire-2026.11.12.1`, 2026-11-12 23:13 UTC): trap, duplicate created.** The IRE did not match the existing stand-in CI `a3756a4d…`, because its four identifier attributes were empty. It inserted a second WebLogic CI `289ac7c5…` with the attributes set (identification attempt "Weblogic": `NO_MATCH` on `cmdb_ci_app_server_weblogic`). It also inserted a new Runs on relation `a09ac7c5…` to the host, and updated the host `27756a4d…` (matched on serial and name). Verify: 2 CIs named "ITD-WLS-01 WebLogic", attributes not set on the original, runs on not linked to the new CI as a single link, so MISMATCH. **Lesson:** the IRE matches only on values already present. Set the identifier attributes on the existing CI first (a GlideRecord update of the stand-in record), then run the IRE. Deleting the duplicate and its relation needs the user's confirmation.
    4. **GLAS download: the user ran it in the UI (2026-11-12 23:04 UTC).** A new `sn_itom_oracleglas_job_log` row was created with status `completed` by `admin`. The user's export files show the instance data: `ORCL_OPTIONS.csv` has the five stand-in option rows (ORCLPRB1, 4, 5 Diagnostic Pack; ORCLPRB1 Partitioning (user); ORCLPRB6 tuning pack), and `ORCL_DBA_USERS.csv` has the 12 APP_* users on ORCLPRB2. So the export reflects the stand-in rows. Whether the files come back as collector data is still `UNVERIFIED`: the page has no import, so that can only be tested outside the instance. (My earlier attempts through `scripts/ui/glas-run-download-ui.mjs` did not run; the user's run is the one that counts.)

## Probe records on the instance (remove on request)

Build `sam-oracle-probe-2026.11.12.5` (rung E, 2026-11-12): `cmdb_ci_orcl_options` "ORCLPRB5 Multitenant" (tag `probe:E-MT-GLAS`, option id `60bec781…`, relation `28bec781…`); `cmdb_ci_ora_lms_overview` ORCLPRB6 `partitioning_method`: set to `Hard` by script 116, reverted to empty by script 117 (net: unchanged from the stand-in). No install, license or model was created. The stand-in Multitenant CI above is **kept** (not deleted): it has no mapping, so it changes nothing; removing it needs the user's confirmation. Hard partitioning: the detail row `cmdb_ci_ora_lms_detail` ORCLPRB6 (script 118) is kept with `partitioning_method` empty (script 119). Cloud BYOL (build `sam-oracle-probe-2026.11.12.6`, the install is a platform record): cloud host `ITD-AZ-ORA01`, instance `ORCLAZ1`, datacenter `ITD-AZ-EASTUS`, subscription `ITD-AZ-SUB-PROD` (object_id a fictional probe GUID), install "Database Server Enterprise" on the host, and the four relations. Deleting any of them needs the user's confirmation.

Tagged `source:itam-demo-data;build:sam-oracle-probe-2026.11.06.1` in `comments`: host `ITD-ORA-LNX01` (`cmdb_ci_linux_server`), instance `ORCLPRB1`, relation, install "Database Server Enterprise", discovery model, model "Oracle Database Enterprise", license (Per Processor, now 10 rights, `probe:O1`), two device allocations on the host (6 + 2), reconciliations `RR0001025` to `RR0001031` and their results, the Named User Plus license (100 rights, tagged `probe:O2-NUP`, build `sam-oracle-probe-2026.11.06.2`) and 30 client access rows ORA-NUP-USER-01 to 30. Build `.3` (probes E, F): host `ITD-ORA-LNX02`, instance `ORCLPRB2`, relation, install "Database Server Standard", discovery model, model "Oracle Database Standard", NUP license (50 rights, tagged `probe:O3-NUP`), 10 client access rows `ORA-NUP2-USER-01` to 10 (type `user_device_cal`, row 01 `count` 20) with 10 Users tab entries, reconciliations after `RR0001031`. Probes G and H (same build tag `.3`): Standard Per Processor license (4 rights, tagged `probe:O4-PP-STD`), reconciliations after the previous list. Current state: Enterprise Per Processor In use (10), Enterprise NUP license 250 rights (30 client access rows `user_device_cal`, count 8), Standard NUP 50 In use, Standard Per Processor 4 In use. Probe A9 (build tag `.4`): reclamation rule "ITD - Reclaim Oracle Database installs unused for 90 days" with product Database, one `samp_sw_usage` row for ITD-ORA-LNX01, owner and `last_used` on the Enterprise install, candidates RCC0000036 (Enterprise, 47500, Ready) and RCC0000037 (Standard, 950, Attention Required; created by the job from an empty `last_used`, unintended), reconciliations after the previous list. RCC0000036 is now Closed Complete (Probe A9b, build `.5`). Probe I (build `.7`, script 86): host `ITD-ORA-LNX03` (8 sockets), instance `ORCLPRB3` (edition Standard), relation, install "Database Server Standard", discovery model "Standard Edition 2" left `missed` with no install, candidate RCC0000042 (Attention Required, platform-created); the Standard NUP license is Retired. Probe A9e (build `.8`, scripts 87, 88): host `ITD-ORA-LNX04` (1 socket x 4 cores), instance `ORCLPRB4` (Enterprise), relation, install "Database Server Enterprise" (owner David Loo, `last_used` 150 days before the run), one `samp_sw_usage` row, candidate RCC0000043 (Ready), a Database row in `samp_reclaim_entity_analysis`, reconciliations after the previous list. Deletion needs the user's confirmation. Instance sys_ids are not recorded here (see `reference/instance-notes/`).

Probe I4 (build `.9`, script 89): no new records; the ORCLPRB3 instance was re-sent with other editions and restored to Standard / 19.0.0.0. Three extra discovery models remain: "Database Server Standard Edition 2" and "Database Server Standard Edition Two" (`missed`) and two "Database Server SE2" rows, version 19.0.0.0 and 19.1.0 (`partially normalized`); none has an install.

Probe F (2026-11-12): Standard NUP license `daf63b8f…` set back to In use (was Retired); Oracle Database Standard model `auto_generate_client_access_for_allocations` set to true (keep for the NUP story; revert to false to stop generation); device allocation of 1 right of that license to ITD-ORA-LNX02 (UI, Device Allocations); 12 DBA user CIs `APP_*@ORCLPRB2` (`cmdb_ci_orcl_dba_users`, tagged `build:sam-oracle-probe-2026.11.12.2`) with `Contains` from ORCLPRB2; the platform-generated client access row ORCLPRB2 (`source` service_now, count 12). Deleted on 2026-11-12: user allocation `af030689…` (background script 106) and the 10 manual `ORA-NUP2-USER-nn` rows with their breakdown rows (script 108). Probe D options (build `.10`, scripts 90, 91): on instance `ORCLPRB1` two `samp_oracle_options` rows (Partitioning, Diagnostics Pack; usage fields set), software model "Oracle Database Partitioning" (`is_option`, `database_option` Partitioning, tagged in `comments`), license "Oracle Database Partitioning" Per Processor 10 rights (tagged `probe:D-PART`, In use), one device allocation of 8 to `ITD-ORA-LNX01` (sys_id `3ea5ccd33b1c5310608ef0ae53e45aab`, deleted 2026-11-12 under Track 2; the license now has no allocation and `allocations_available` 10), reconciliations RR0001062 to RR0001064. Deletion needs the user's confirmation.

Probe E1 (build `.11`, scripts 92 to 97): host `ITD-ORA-LNX05` (1 socket x 4 cores), instance `ORCLPRB5` (Enterprise, `cdb_yn` YES), relation, install "Database Server Enterprise", 5 PDB CIs `ORCLPRB5_PDB01` to `05` (`type` PDB), a Multitenant `samp_oracle_options` row on `ORCLPRB5`; on `ORCLPRB4`: `cdb_yn` YES, 2 PDB CIs `ORCLPRB4_PDB01`, `02`, a Multitenant option row; software model "Oracle Database Multitenant" (no license, tagged in `comments`); reconciliations RR0001065 to RR0001073. The Enterprise Per Processor position is now owned 10 / consumed 12 (short by 2). Deletion needs the user's confirmation.

Probe E1e (build `.11`, script 98): license "Oracle Database Multitenant" Per Processor 10 rights (tagged `probe:E1-MT`, In use), reconciliations RR0001074 and one after. Deletion needs the user's confirmation.
