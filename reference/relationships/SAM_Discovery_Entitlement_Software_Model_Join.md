Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18 | Verified: 2026-11-06 (live reads on rlwap4: entitlements, installs, discovery models, latest software model results)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM: how discovery models, entitlements and software models join

The three things a SAM position is built from, and the one key that ties them together. Read this to answer "why does this product show unlicensed / over-licensed / nothing at all?" and "what do I create to stage that state?".

Companion docs: normalization and model matching are in `SAM_Discovery_to_Software_Model_Mapping.md`; what reconciliation does with the join (metrics, results, position) is in `../tables/SAM_Reconciliation_Position_Chain.md`; entitlement fields and the UI build recipe are in `../tables/SAM_Entitlement_Records.md` and `../tables/alm_license_Table_Reference.md`.

## The short answer

**There is no table, and no field, that links a discovery model to an entitlement.** They meet only at the software model:

- the discovery model carries `model` (-> `cmdb_software_product_model`), stamped by the weekly matching job;
- the entitlement (`alm_license`) carries `software_model` (-> the same table), set when it is created (mandatory);
- the software model is the shared key. Same model on both sides = the installs count against that entitlement.

Installs reach the model the same way: an install points at its discovery model, and reconciliation copies the discovery model's `model` onto the install as `software_model`.

```mermaid
erDiagram
    cmdb_sam_sw_install }o--|| cmdb_sam_sw_discovery_model : "discovery_model (raw string bucket)"
    cmdb_sam_sw_discovery_model }o--o| cmdb_software_product_model : "model (weekly matching job; empty = unmapped)"
    alm_license }o--|| cmdb_software_product_model : "software_model (mandatory, set at creation)"
    cmdb_sam_sw_install }o--o| cmdb_software_product_model : "software_model (copied by reconciliation)"
    alm_license }o--o| samp_sw_license_metric : "license_metric (how installs are counted)"
    cmdb_software_product_model ||--o{ samp_software_model_result : "software_model (per reconciliation run)"
    alm_license ||--o{ samp_license_metric_result : "entitlement rights vs installs"
```

Cardinality in practice (rlwap4):
- many installs -> one discovery model (Acrobat: 40 installs, 1 discovery model);
- many discovery models -> one software model (Visio and Project each have two, from two spellings of the publisher);
- one software model -> many entitlements (Acrobat 2, Visio 2, Project 2, Windows Server Standard 2, Windows Server Datacenter 2, Office 1, Photoshop 1);
- one software model with no entitlement, or no discovery model, is legal and produces the "gap" states below.

## Rules of the join

| Rule | Detail |
|---|---|
| Entitlement side key | `alm_license.software_model` is mandatory. `alm_license.model` (`cmdb_model`) follows it automatically; set only `software_model` |
| Part number shortcut | An entitlement with a publisher part number creates and links the software model if none exists, copying the discovery map, suites, lifecycles and downgrade rights. Without a part number the model must already exist |
| Install side key | Discovery model `model` is stamped weekly (see mapping doc); reconciliation then writes `cmdb_sam_sw_install.software_model` |
| Counting | Reconciliation compares the entitlement's rights, in the entitlement's license metric, with the installs on its model. Only active, licensable, normalized installs count |
| Metric must fit | Metric group follows the model's publisher, and the metric decides whether rights are consumed by devices (workstation type: Per Device, Per Core, Per Processor) or users (user type: Named User, User Subscription, ...). An entitlement whose metric does not match how the installs are counted does not cover them (see Acrobat below) |
| Several entitlements on a model | Rights add up per metric. Software assurance and maintenance entitlements for the same rights do not add extra rights (Visio and Project show 6 and 5 rights from a full plus an SA row, not 12 and 10) |
| Enterprise agreements | Docs: agreement types such as Enterprise Agreement, ELA, ULA and SCE report Compliant despite unlicensed installs |

## What it looks like on the target instance (read 2026-11-06)

Installs per software model, entitlement rights, and the latest reconciliation result.

| Software model | Installs | Entitlements on the model (type, metric, rights) | Result | Latest `unlicensed_installs` |
|---|---|---|---|---|
| Microsoft Office | 16 | 1 perpetual + SA, Per Device, 12 | Under-licensed (16 installs vs 12) | 4 |
| Adobe Systems Acrobat | 40 | 1 full, Per Device, 30; 1 subscription, User Subscription, 20 | Under-licensed (40 installs vs 30 device rights) | 10 |
| Adobe Systems Photoshop | 20 | 1 full, Per Device, 25 | Over-licensed (5 spare) | 0 |
| Microsoft Visio | 6 | full 6 + SA 6, Per Device | Matched | 0 |
| Microsoft Project | 5 | full 5 + SA 5, Per Device | Matched | 0 |
| Microsoft Windows Server Standard | 5 | full 3 + SA 3, Per Device | see note | 0 on the model result |
| Microsoft Windows Server Datacenter | 6 | full 64 + SA 64, Per Core | see note | 0 on the model result |
| Windows 11 Enterprise | 1 | none (and no model) | Not reconciled | no result row |
| Okta, Asana, Slack, DocuSign, Smartsheet | 0 installs | subscription entitlements (Asana, Okta) | SaaS models; subscriptions, not installs, feed them | 0 |
| About 38 older sample entitlements (SW0000nn, 2010-2013 products) | 0 | no license metric | No installs, no reconciliation value | n/a |

The unlicensed numbers match the position-chain doc (Office 4, Acrobat 10). What each row teaches:

- **Acrobat:** 50 rights are owned (30 + 20) and 40 devices are installed, yet 10 installs are unlicensed. Consistent with the 20-seat entitlement being user-based (User Subscription) and so not covering device installs; the 30 Per Device rights cover 30 of 40. This is the cleanest "entitlement exists but does not help" example. The cause is inferred from the metrics, not isolated by test (UNVERIFIED).
- **Office:** one entitlement, 12 rights, 16 installs: plain under-licensed.
- **Photoshop:** 25 rights, 20 installs: over-licensed, drives savings and reclamation demos.
- **Visio / Project:** full plus SA rows with equal rights: rights are not doubled.
- **Windows Server:** model result shows 0 unlicensed, but every Datacenter install (6 of 6) and 2 of 5 Standard installs carry `unlicensed_install` = true on the install record. The Windows Server path uses host-based counting (cores, virtualisation), see `../tables/SAM_Windows_Server_Licensing.md`; the reason the install flag and model result differ is UNVERIFIED.
- **Windows 11 Enterprise:** normalized but no model, so it has no entitlement target and no result.

## Stage ladder: how to get a product into state X

Create only what a user would; the platform produces `model`, `software_model`, flags and results (see CLAUDE.md "Real flow only"). Entitlements are created through the workspace UI, not REST (recipe in `../tables/SAM_Entitlement_Records.md`, "Real flow for creating an entitlement").

| Target state | Discovery model | Software model | Entitlement | Then |
|---|---|---|---|---|
| 1. Unmapped (normalization shown, no licensing) | normalized, `model` empty | none for the product | none | nothing more; no result row (Windows 11 Enterprise) |
| 2. Installed, no entitlement ("unlicensed product") | normalized and mapped | exists | **none** | reconciliation: every install unlicensed |
| 3. Under-licensed | mapped | exists | rights < installs, metric fits | reconciliation: unlicensed = installs - rights (Office, Acrobat) |
| 4. Exactly licensed | mapped | exists | rights = installs | unlicensed 0, nothing spare (Visio, Project) |
| 5. Over-licensed | mapped | exists | rights > installs | spare rights, savings (Photoshop) |
| 6. Entitlement on the wrong metric | mapped | exists | rights present but user-based while installs are device-based | still unlicensed (Acrobat subscription) |
| 7. Entitlement, no installs | none, or none mapped | exists | exists | rights fully spare; also a way to show a pure-subscription product |
| 8. Edition mismatch | two discovery models (Standard, Datacenter) | model per edition | entitlement on one edition only | the other edition is unlicensed |
| 9. Entitlement creates the model | normalized, unmapped | none yet | entitlement with a publisher part number | model created and linked; next weekly job maps the discovery model |
| 10. Position visible | any of the above | any | any | run reconciliation (weekly Monday 09:00 UTC, or run on demand) and read `samp_software_model_result` / the License Position list |

Order of work for any state: installs (raw strings) -> let normalization run -> software model -> entitlement (UI) -> run the matching job, then reconciliation. Entitlements can be created before or after the matching job; reconciliation needs both sides present.

## Traps

- **Same-model rule, not same-name.** An entitlement on "Microsoft Office Professional Plus 2021" does nothing for installs whose discovery model maps to the model "Microsoft Office". Both sides must point at the same `cmdb_software_product_model` row.
- **Edition and version conditions on models.** An entitlement on the Standard model does not cover installs mapped to the Datacenter model, even though both are Windows Server.
- **Several models for one product.** If an entitlement was created before a more specific model existed, it can sit on the generic model while the installs map to the specific one (UNVERIFIED how to repair; re-point the entitlement or the model).
- **Metric type, not just quantity.** A large subscription entitlement can leave device installs unlicensed (Acrobat).
- **SA and maintenance rows do not add rights.** Do not expect 6 + 6 = 12.
- **No result until reconciliation runs.** After changing an entitlement or a model, the position stays as it was until the next run.
- **Never write `software_model` on installs, `model` on discovery models, or `unlicensed_install` to stage a state.** Those are platform output. The legitimate inputs are the entitlement, the software model and the raw install strings.
- **Legacy sample entitlements** are tied to models for 2010-2013 products with no installs; they never contribute to a demo position. Filter by source tag when counting your own.

## Open items

- Why Windows Server installs are flagged unlicensed on the install while the model result shows 0 unlicensed (UNVERIFIED).
- Whether the Acrobat subscription entitlement is excluded purely because of its user-based metric (UNVERIFIED by test; no allocation was added to try it).
- Repair path when an entitlement points at a different model than the installs (UNVERIFIED).
- Whether `alm_license.software_model` can be changed after creation through the workspace UI (UNVERIFIED).
