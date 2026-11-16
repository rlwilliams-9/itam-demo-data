# Contract, Asset and Cost Chain

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4, sn_eam 10.0.0 | Verified: 2026-10-27 (rlwap4)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

How a contract connects to the hardware assets it covers, how its rate card turns into expense lines on those assets, and how those lines reach the asset's TCO. Field detail is in `../tables/ITAM_Common_Contracts.md` and `../tables/ITAM_Common_Rate_Cards_and_Expenses.md`; the lease flows are in `../flows/HAM_flows.md` and `../flows/ITAM_Common_flows.md`.

## Link diagram

```mermaid
erDiagram
    cmdb_contract_product_model ||--o{ ast_contract : "contract_model (type)"
    core_company ||--o{ ast_contract : "vendor"
    ast_contract ||--o{ clm_m2m_contract_asset : "contract"
    alm_asset ||--o{ clm_m2m_contract_asset : "asset (covered)"
    ast_contract ||--o{ fm_contract_rate_card : "contract"
    fm_contract_rate_card ||--o{ clm_m2m_rate_card_asset : "rate_card"
    alm_asset ||--o{ clm_m2m_rate_card_asset : "asset (cost share)"
    fm_contract_rate_card ||--o{ fm_expense_line : "rate_card"
    ast_contract ||--o{ fm_expense_line : "source_id (source_table ast_contract)"
    alm_asset ||--o{ fm_expense_line : "asset"
    alm_asset |o--o| ast_contract : "lease_contract (lease only)"
    ast_contract ||--o{ sysapproval_approver : "document_id (approval)"
    ast_contract }o--o| sys_user : "approver"
    alm_hardware ||--|| alm_asset : "child class"
```

Two separate asset links exist and they are independent: coverage (`clm_m2m_contract_asset`) says which assets the contract covers; the rate card asset list (`clm_m2m_rate_card_asset`) says which assets share the rate card's cost. Nothing creates the second from the first, so a build must insert both. The cost only reaches an asset through the second.

## Where each value lands

| Contract action | Effect | Verified |
|---|---|---|
| Coverage row inserted (lease contract) | `alm_asset.lease_contract` stamped; contract `asset_types`, `cost_per_unit` updated | Yes (active lease stamped 5 of 5; expired lease 0 of 5) |
| Contract `ends` (lease) | copied to `lease_expiration_date` on the contract and on covered assets; `lease_term_months` likewise | Yes for the active lease (2027-03-14) |
| Contract becomes active (warranty) | `warranty_expiration` on covered assets is rewritten only for enterprise (EAM) class assets | Hardware assets unchanged (checked) |
| Rate card inserted | contract `ratecard=true`, `payment_amount`, `total_cost` set from active rate cards' `base_cost`/`amount` | Yes (all 7) |
| Rate card processed (one period) | one `fm_expense_line` per covered asset, source the contract, `asset` set, category from the model | Yes (321 lines) |
| Expense line inserted | delayed job sums all of the asset's lines into `alm_asset.cmn_asset_tco`; benchmark status recomputed against the model | Yes (30 of 30 assets matched) |
| Expense line created | contract `lifetime_cost` recomputed | Lagged on four contracts (see the cost doc) |

## Processing sequence

```mermaid
sequenceDiagram
    participant J as Process FM Costs (daily 08:00 UTC)
    participant P as FMCostProcessor
    participant R as fm_contract_rate_card
    participant E as fm_expense_line
    participant A as alm_asset
    J->>P: processDateRange("", "", endOfYesterday)
    P->>R: rate cards due (next_process in the past, contract active or expired)
    R->>P: assets from clm_m2m_rate_card_asset
    P->>E: one line per asset, asset set, source = contract
    P->>R: next_process + one interval, last_processed stamped
    E->>A: rule "Expense roll up for Asset TCO" (delayed job) sets cmn_asset_tco
```

One period per rate card per call. History for a past start date is built one period per day by the job, or in one go by calling the processor repeatedly (script 10, server side).

## Contract state path

```mermaid
stateDiagram-v2
    [*] --> draft: insert (REST ok; substate awaiting_review)
    draft --> draft: approver set, Submit For Review (substate under_review)
    draft --> active: approval approved, today inside starts..ends (condition check)
    draft --> expired: server-side script only (past dates)
    active --> expired: ends before today (condition check)
```

`state` and `substate` cannot be written over REST. A draft with past dates stays draft; an active contract needs today inside its dates. See `../tables/ITAM_Common_Contracts.md`.

## Build order that works

1. Assets exist (script 02).
2. Contract inserted as `draft` with all fields (REST). Fields that need `state=draft`: `starts`, `ends`, `contract_model`.
3. Coverage rows (`clm_m2m_contract_asset`), then the rate card (`fm_contract_rate_card`, dates inside the contract's), then rate card asset rows. Insert the rate card while the contract is draft or active.
4. Activate: `approver`, then `substate=under_review`, then approve the `sysapproval_approver` row, all server side (`08-activate-contracts.server.js`). For a past-dated contract, fill the fields on a draft and then set `state=expired` server side (`09-expired-contracts.server.js`).
5. Process the rate cards (daily job, or `10-contract-expense-lines.server.js`), wait about a minute for the TCO roll-up, then verify (`10-contract-expense-lines.mjs`).

## Not covered / UNVERIFIED

- `contract_rel_ci` (contract to CI) and `ast_contract_instance`: empty or unused here; the asset link is the working one.
- Per-user and contract-only distribution; renewals (`sn_contract_renewal_*`, 0 rows); EAM enterprise assets under a contract.
- Whether a Warranty contract on an EAM (`sn_ent_asset`) asset rewrites `warranty_expiration` as the rule's code suggests (read, not run).
