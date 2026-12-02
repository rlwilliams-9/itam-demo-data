Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18 | Verified: 2026-11-06 (live reads on rlwap4); mechanics carried from `../tables/SAM_Normalization_and_Software_Models.md` (2026-10-28)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM: from discovered install to software model

How a raw discovered install becomes a normalized discovery model, and how that discovery model is then mapped to a customer software model. Read this to answer "why did this install not land on a software model?" and "what must I create so a demo product shows up in reconciliation?". Field lists are in `../tables/SAM_Normalization_and_Software_Models.md`, `../tables/SAM_Discovery_Sources_and_Installs.md` and `../tables/SAM_Content_Library.md`; this page is the join between them.

The third side of the join, the entitlement, and how reconciliation counts installs against it: `SAM_Discovery_Entitlement_Software_Model_Join.md`.

## The two hops, in one picture

Two separate hops, done by different mechanisms. Normalization says **what the software is** (content library, platform-owned). Mapping says **which of my software models it counts toward** (customer-owned, so a builder controls it).

```mermaid
flowchart LR
  subgraph RAW[Raw evidence]
    CI[CI: computer or server] --> INS["cmdb_sam_sw_install<br/>publisher, display_name, version, edition"]
  end
  INS -->|"before-insert BR: key = publisher + display name + version"| DM["cmdb_sam_sw_discovery_model<br/>one row per distinct key"]
  subgraph HOP1[Hop 1: Normalization - content library]
    DM --> RULES["Rules: product map, package map, pattern / regex, wide-net, ML<br/>(samp_product_map, samp_package_map, samp_sw_product, samp_sw_package)"]
    RULES --> NORM["norm_publisher, norm_product, norm_version, norm_edition,<br/>norm_type, status, normalization_rule"]
  end
  subgraph HOP2[Hop 2: Mapping - customer software models]
    NORM --> MATCH["Job: SAM - Discovery Model to Software Model matching (weekly)"]
    SM["cmdb_software_product_model<br/>product + version / edition conditions + discovery map"] --> MATCH
    MATCH --> STAMP["discovery_model.model + automatched"]
  end
  STAMP --> REC["Reconciliation (weekly): install.software_model, results"]
  LIC["alm_license.software_model (entitlement)"] --> REC
```

Where the supplied process-overview PDF fits: its centre column (Software Installation -> Software Discovery Model -> Normalization -> Software Model) is this page. The PDF's `Discovery Map [samp_sw_entitlement_definition]` box sits between the discovery model and the software model; in the data it hangs off the **software model** (`discovery_map` field), not off the discovery model. The join itself is the `model` field on the discovery model.

## Hop 0: install to discovery model

- The builder (or discovery) writes only raw values on the install: `publisher`, `display_name`, `version`, `edition`, `installed_on`, `discovery_source`, dates. `norm_*`, `software_model` and result fields are platform-written (see `../tables/SAM_Discovery_Sources_and_Installs.md`).
- A before-insert business rule builds the primary key (publisher + display name + version) and gets or creates the discovery model. Lookup is exact first, then rounds the version down to the major version (8.0.4 matches 8.0).
- A discovery model cannot be created by hand. Many installs share one discovery model: `install_count` on the model counts them.
- **Consequence for demos:** spelling a publisher two ways ("Microsoft" vs "Microsoft Corporation") on the same product creates two discovery models. Both normalize to the same publisher and product and both map to the same software model. That is a useful "normalization consolidates variants" story (see Observed on the build instance).
- No discovery model is created for names containing "Security Update".

## Hop 1: normalization

Normalization runs at install insert time (result visible immediately), is re-run by the daily job "SAM - Normalize discovery models using content library rules", and re-evaluated weekly for suggestions.

### What the rules match on

| Rule table | Match on | Strength | Notes |
|---|---|---|---|
| `samp_product_map` | `product_hash` (hash of the discovered publisher + product string), result `product` -> `samp_sw_product` | Exact string | No version in the key, so it can only reach **Partially Normalized** (publisher + product) |
| `samp_package_map` | `version_hash` (hash of publisher + product + version string), result `sw_package` -> `samp_sw_package` | Exact string | The package carries product, version, edition, platform, language, so it can reach **Normalized** |
| `samp_pattern_normalization_rule` / enhanced pattern | Pattern, one rule covers many strings | Pattern | Content or custom |
| `samp_regex_normalization_rule` | `regex_pattern` per `product`, with `version_range_map`, `edition_map` (transform map), `edition_index`, `version_index` | Pattern | Read-only content. REST read returned 403 on the target instance (ACL); see Open items |
| `samp_wide_net_map` | `wide_net_pattern` (mandatory) with `product_hash` | Broad | Only certain products; property `com.snc.samp.wide_net_normalization.enabled` |
| ML (plugin) | Prediction on misses only | Fallback | Fields not in the target instance's dictionary |
| Custom content | `samp_custom_sw_product` / `samp_custom_sw_publisher` | Customer | Use for invented products (see `../tables/SAM_Content_Library.md`) |

The matched rule is recorded on the discovery model: `rule_table` (which table) and `normalization_rule` (document id of the row; can be empty for pattern-style rules). Hashes are SHA-256-looking 64-character hex (observed); the hash input and algorithm are UNVERIFIED, so do not try to generate map rows by hand: use strings the content library already knows.

### Result fields and status ladder

Normalization writes `norm_publisher` (-> `core_company`), `norm_product` (-> `samp_sw_product`), `norm_version`, `norm_full_version`, `norm_edition`, `norm_platform`, `norm_language`, `norm_type`, `status`, `normalize_date`, and the rule reference.

| `status` | Reached when | Editable | Maps to a model? |
|---|---|---|---|
| `new` | Just created, not yet normalized | no | no |
| `missed` (Match Not Found) | No rule matched | all key fields | no, and invisible to reconciliation |
| `publisher normalized` | Publisher only | product onward | no |
| `partially normalized` | Publisher + product (version missing) | version | **yes**, if the model has no version condition |
| `normalized` | Publisher + product + version (or publisher + product when type is Not Licensable / Child / Driver / Patch) | no | yes |
| `manually normalized` | A person filled or overrode the keys in the workspace | n/a | yes; cannot be reverted; generates normalization suggestions at the weekly run |

`norm_type` values: `licensable`, `not licensable`, `child`, `driver`, `patch`, `unknown`. **Only `licensable` takes part in reconciliation.** Revert (workspace) returns Normalized / Partially / Publisher Normalized to Match Not Found and resets the `norm_*` fields.

## Hop 2: mapping a discovery model to a software model

### The software model side

`cmdb_software_product_model` (customer-side "what I license"). Fields that decide matching:

| Field | Role in matching |
|---|---|
| `product` (-> `samp_sw_product`, mandatory) | Must equal the discovery model's `norm_product` (publisher follows from the product) |
| `version`, version condition | `starts with` / `is` / `is anything`. Blank = any version |
| `edition`, edition condition | `is` / `is anything`. Compared with the discovery model's `norm_edition` |
| `platform`, `language` | Same pattern, usually "anything" |
| install condition | A model with an install condition is **not** matched; a plain one is created instead |
| `discovery_map` (-> `samp_sw_entitlement_definition`, a DMAP) | Content record the model was built from; its fields (`version_operator`, `edition_operator`, `platform_operator`, `language_operator`, `inference`, `threshold`, `suite_defined`) mirror the model's conditions. Drives suite creation |
| `status` | In Production / Retired / Sold. Only In Production is a target (UNVERIFIED for the others) |
| `license under management` (default true) | False removes the model from reconciliation |
| `allow automated content updates` | Content updates keep rewriting the model unless cleared |

### The matching job

"SAM - Discovery Model to Software Model matching" (weekly, `StampSwModelOnDiscoveryModelJob`):

1. Clears `model` on discovery models where `automatched` is true (so a changed model set re-resolves).
2. For each publisher, for each discovery model with a `norm_product`, finds software models with the same product whose version / edition / platform / language conditions the discovery model satisfies.
3. **Most specific model wins** (an edition-specific model beats an "any edition" model).
4. Stamps `model` and sets `automatched` true.
5. If no model matches: creates one only when `com.snc.samp.automaticsmcreation` (licensable) or `automaticsmrcreation` is true; otherwise leaves `model` empty.
6. A discovery model whose `model` was set by a person (`automatched` false) is never overridden.

Then reconciliation (weekly, Monday 09:00 UTC) copies the mapping onto the installs (`software_model`) and builds `samp_software_model_result` / `samp_product_result`, joining entitlements (`alm_license.software_model`). See `../tables/SAM_Reconciliation_Position_Chain.md`.

### Where software models come from

| Source | `created_source` seen | Notes |
|---|---|---|
| Person (workspace Software models > New) | blank | Needed for custom products and for any version / edition split |
| Property-driven automatic creation | `system_property` | Plain model: product set, no version or edition |
| Entitlement with a publisher part number | (content-driven) | Creates and links the model, copies DMAP, suites, lifecycles |
| Downgrade rights | `Downgrade Rights` | Extra editions (for example Windows Server Enterprise, Datacenter Azure) |

Automatic creation is **off** on the target instance; the demo models were stamped by calling the platform class (script `31-sam-software-models.server.js`) and the Windows Server models by script `42`.

## Observed on the build instance (read 2026-11-06)

10 discovery models, all `licensable` and `normalized` or `partially normalized` (the three blank `missed` rows from earlier probing are gone). Nine are mapped; one is not.

| Discovery model (raw name) | Raw publisher | Rule table | Status | norm_product | norm_edition | Software model | automatched |
|---|---|---|---|---|---|---|---|
| Microsoft Office Professional Plus 2021 | Microsoft Corporation | regex | normalized | Office | Professional Plus | Microsoft Office | true |
| Microsoft Visio Professional 2021 (x2) | Microsoft / Microsoft Corporation | regex | normalized | Visio | Professional | Microsoft Visio | true |
| Microsoft Project Professional 2021 (x2) | Microsoft / Microsoft Corporation | regex | normalized | Project | Professional | Microsoft Project | true |
| Adobe Acrobat Pro DC | Adobe Inc. | product map | **partially normalized** | Acrobat | blank | Adobe Systems Acrobat | true |
| Adobe Photoshop 2025 | Adobe Inc. | package map | normalized (norm_version "CC 2025") | Photoshop | blank | Adobe Systems Photoshop | true |
| Microsoft Windows Server 2022 Standard | Microsoft Corporation | package map | normalized | Windows Server | Standard | Microsoft Windows Server Standard | true |
| Microsoft Windows Server 2022 Datacenter | Microsoft Corporation | package map | normalized | Windows Server | Datacenter | Microsoft Windows Server Datacenter | true |
| Windows 11 Enterprise (source SG-SCCM) | Microsoft | package map | normalized | Windows | Enterprise | **none** | false |

What each row demonstrates:

- **Variant consolidation:** Visio and Project each have two discovery models (publisher "Microsoft" vs "Microsoft Corporation"), both normalized to the same `core_company` and `samp_sw_product`, both mapped to one software model.
- **Partially normalized still maps:** Acrobat has no version (product map has no version key), and still maps because its model has no version condition.
- **Edition splits the mapping:** Windows Server 2022 Standard and Datacenter share one product but land on two models because each model carries an edition condition equal to the discovery model's `norm_edition`. Office, Visio, Project, Acrobat, Photoshop use one model for every edition and version.
- **Unmapped but fully normalized:** Windows 11 Enterprise has no software model for its product, and automatic creation is off, so `model` stays empty and no result row will exist for it. This is the clearest "normalization is not enough" example, and the cheapest gap to show or close.
- The rule on the Office, Visio and Project rows is recorded as `rule_table` = regex but with no `normalization_rule` link; the earlier doc labelled these "wide-net". Which mechanism it really is stays UNVERIFIED (see Open items).

## Stage ladder: how to get a product to state X

Each rung is reached by creating the listed input and letting the platform produce the rest. Never write `norm_*`, `status`, `model` or `software_model` directly (see CLAUDE.md "Real flow only"); the one sanctioned exception is calling the platform's own class for model creation, as script `31` does.

| Target state | Builder creates | Platform produces | Check |
|---|---|---|---|
| A. Discovery model exists | Install with raw publisher, display name, version on a CI | Discovery model (get-or-create) | `cmdb_sam_sw_discovery_model` row, `install_count` |
| B. Normalized, licensable | Use vendor strings the content library knows (a real product name and version as the vendor ships it) | `norm_*`, `status` normalized, `norm_type` licensable, rule reference | `status`, `norm_product` set |
| B2. Partially normalized | A string matched only by a product map (no version in the string) | status partially normalized | `norm_version` empty |
| B3. Match Not Found | An unknown or invented string | status missed, type blank, excluded from reconciliation | `status` = missed |
| B4. Invented product that does normalize | Custom publisher and product (`samp_custom_sw_publisher`, `samp_custom_sw_product`, type Licensable) | Normalizes on the next run (or manually normalize in the workspace) | `norm_product` is the custom product |
| C. Mapped to a software model | A software model for the normalized product (conditions that fit) | Weekly matching job stamps `model` (run it from the build script via `gs.executeNow`, script `33`) | `model` set, `automatched` true |
| C2. Split by edition | Two models with different edition conditions | Each discovery model goes to its edition's model | `model` differs per edition |
| C3. Normalized but unmapped | Do nothing at hop 2 | `model` stays empty (as Windows 11 Enterprise) | `model` empty |
| D. Counts in reconciliation | An entitlement on that model (`alm_license.software_model`) | Reconciliation (weekly, or run on demand) sets `software_model` on installs and builds results | `samp_software_model_result` row |
| E. Manual override | A person sets `model` in the workspace | `automatched` false; weekly job leaves it | stays after the weekly run |
| F. Suggestion screen | Manually normalize a model with a value differing from content | Weekly run creates `samp_normalization_suggestion` | suggestion row, status Accepted / Rejected |

## Traps

- **Normalized is not mapped.** A model must exist for the product, or a property must allow auto-creation. Check `model` before promising a reconciliation row.
- **Condition mismatch is silent.** A model with edition `Standard` will not take a discovery model whose `norm_edition` is `Datacenter`; there is no error, `model` is just empty.
- **Install-condition models are skipped.** Do not add an install condition to a model you want auto-matched.
- **Manual `model` is sticky.** Setting `model` by hand also sets `automatched` false, so later changes to the model set will not move it.
- **`missed` and non-licensable models never reach results.** Reconciliation considers licensable only.
- **Do not hand-write `norm_*` to fake a state.** It bypasses the flow and the next normalization run can overwrite it; use real strings or custom products.
- **Hashes cannot be forged.** Map rows are keyed by hash; use content-known strings rather than inserting map rows.
- **IRE cannot carry installs on this instance** (tested; see `../tables/SAM_Discovery_Sources_and_Installs.md`), so installs are written server-side as raw values.
- **Monthly cleanup:** a job deletes discovery models with no installs unless manually normalized; never leave one orphaned.
- **Content updates can rewrite models** unless `allow automated content updates` is cleared on the model.

## Open items

- `samp_regex_normalization_rule` returned 403 to the REST read on rlwap4, so the rules behind the Office, Visio and Project rows could not be inspected. `samp_pattern_normalization_rule` and `samp_wide_net_map` returned 0 rows over REST although the baseline records 1,503 and 125,774; treat the REST counts as ACL-limited and confirm in the UI (UNVERIFIED).
- Whether the rows labelled `rule_table` = regex are the "wide-net" mechanism or a separate pattern type: UNVERIFIED.
- Hash input for `product_hash` / `version_hash`: UNVERIFIED.
- Exact precedence when two models both fit a discovery model (the "most specific wins" rule comes from product documentation and the matching-job description, not from a live test here): UNVERIFIED on rlwap4.
- Whether a `Retired` or `Sold` model is excluded from matching: UNVERIFIED.
