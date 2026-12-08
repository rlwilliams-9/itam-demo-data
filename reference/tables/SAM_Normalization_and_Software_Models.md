Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_sam_workspace 11.0.18 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM normalization, discovery models, software models, suites

Sources: sam-normalization, normalization-status/-suggestions, discovery-model-fields, c_DiscoveryModels, software-model-fields, duplicate-sw-models, swmodel-swinstall-rel, software-suites*, Manage-software-suites, create-swmodels-workspace; sys_choice, sys_dictionary and counts read on rlwap4 2026-10-28. Complements `SAM_Discovery_Sources_and_Installs.md` (reference-instance field lists) and `rlwap4_sam_baseline.md`.

End-to-end join (install -> normalization -> software model), with a stage ladder and the current target-instance mapping table: `../relationships/SAM_Discovery_to_Software_Model_Mapping.md`.

## Normalization pipeline

```mermaid
flowchart TD
  INS[Install insert] -->|BR: primary key = publisher + display name + version| DM[Discovery model get-or-create]
  DM --> W{Normalization}
  W -->|"Product Map / Package Map rule (content, one per distinct string)"| NORM
  W -->|"Pattern / enhanced pattern rule (content or custom, samp_pattern_normalization_rule)"| NORM
  W -->|"Wide-net rule (content, certain products only; property wide_net_normalization.enabled)"| NORM
  W -->|"ML (plugin, misses only)"| NORM
  W -->|no match| MISS[status missed = Match Not Found]
  NORM[norm_publisher, norm_product, norm_version, norm_edition, norm_type, status] --> MATCH[SAM - Discovery Model to Software Model matching, weekly]
  MISS --> MAN[Manual normalize in workspace -> Manually Normalized] --> SUG[samp_normalization_suggestion] -->|accept / auto-accept| NORM
  MATCH --> SM[model on discovery model]
```

- Normalization on a new discovery model runs at insert time (verified on rlwap4: wide-net result immediately); daily job "SAM - Normalize discovery models using content library rules" re-runs; "SAM - Discovery Model Normalization" daily refreshes the trend charts (dashboard hidden for new Australia installs of the workspace).
- No discovery model for names containing "Security Update".
- **Rules by strength:** Product/Package map (exact string, from content), Pattern (one rule, many strings), Enhanced pattern, Wide-net, ML. Manually normalized and pattern-normalized models cannot be reverted.
- **Revert** (workspace Revert Normalization): Normalized / Partially / Publisher Normalized go back to Match Not Found, norm fields reset, rule deactivated.

## cmdb_sam_sw_discovery_model status and norm_type (sys_choice, the target instance)

| `status` value | Label | Meaning |
|---|---|---|
| `new` | New | Not yet normalized |
| `normalized` | Normalized | publisher, product, version matched (also publisher+product only when type is Not Licensable/Child/Driver/Patch) |
| `partially normalized` | Partially Normalized | publisher and product only; version editable |
| `publisher normalized` | Publisher Normalized | publisher only |
| `missed` | Match Not Found | nothing matched; all key fields editable |
| `manually normalized` | Manually Normalized | a person filled key fields, or edited a read-only one |

`norm_type`: `licensable`, `not licensable`, `child`, `driver`, `patch`, `unknown`. **Reconciliation only considers licensable.**

Target-instance state (2026-10-28): 97 installs (all `discovery_source` ServiceNow, all active) sit under only **10** discovery models: 6 normalized/licensable, 1 partially normalized/licensable, 3 `missed` with blank type (the 3 are the blank rows left by the failed REST probe; see `rlwap4_sam_baseline.md`). So the earlier phrase "every install got its own discovery model" holds per distinct publisher+name+version, not per install. 146 software models (137 base sample plus 9 later). `samp_normalization_suggestion` 0.

## samp_normalization_suggestion (table "Normalization Suggestion"; docs misspell it plural)

Standalone, all fields read-only, 0 rows. `discovery_model` (ref `cmdb_sam_sw_discovery_model`), `status` (string; values Accepted / Rejected plus a pending value, UNVERIFIED), discovered `publisher`/`display_name`/`version`, current `norm_*` (`norm_publisher` ref `core_company`, `norm_product` ref `samp_sw_product`, `norm_version`, `norm_full_version`, `norm_edition`, `norm_platform`, `norm_language` ref `samp_language`, `norm_type`), and `suggested_*` (publisher, product, version, full_version, edition, platform, language, type, `suggested_normalization_rule` document_id, `suggested_rule_table`). Created by the platform when a manually normalized model's values are compared to the content suggestion in the weekly normalization run (a suggestion is created whether the values differ or are identical; identical ones are auto-accepted while `auto_accept_normalization_suggestion` is true). Accept (sam_admin only) copies suggested values, status becomes Normalized, suggestion Accepted; Reject keeps the manual values.
Demo lever: to show the suggestions screen, a model must be Manually Normalized (UI action Normalize) with at least one value differing from content, then the weekly job must run (not run on demand here; job name for the suggestion step UNVERIFIED).

## Software models: cmdb_software_product_model

Customer-side record of "what I license": publisher (`core_company`), product (`samp_sw_product`), version/edition with condition qualifiers (starts with / is / is anything), `discovery map` (= `samp_sw_entitlement_definition`), `status` (In Production, Retired, Sold), `product_type`, `license under management` (default true; false removes it from reconciliation), `allow automated content updates`, `next version`, `created_source`, install/subscription/DB-option conditions, owner, unit of consumption, product classification (UNSPSC). Tabs: Suite Components, Suite Parents, Software Product Lifecycles, Metric Attributes (set the metric group so entitlements offer publisher metrics), Downgrade Rights (`samp_sw_downgrade_model`, `samp_downgrade_model`; deleted with the model), Override License Cost, Vendor Catalog Items, Client Access, Group Allocations, Publish to Software Catalog. Display name = publisher + product + version + edition + platform + language (property `glide.cmdb_model.display_name.shorten`).

**How models come to exist (ordered by what a builder controls):**
1. User creates it (workspace License operations > Licensing > Software models > New; roles sam_user, sam_admin, model_manager). Required when no PPN or no content match.
2. **Entitlement with a publisher part number** creates the model (and links it) automatically if needed, copying DMAP, suites, lifecycles, downgrade rights (a model is never created against a specific version).
3. **Automatic creation**: properties `automaticsmrcreation` (licensable), `automaticsmcreation` (not licensable), `unlicensed_smr_creation` (result rows for unlicensed models). All **false on the target instance**, so none are auto-created; the class `sn_itam_samp.AutomaticSMRCreation` creates one on demand (see baseline).
4. Weekly matching job stamps `model` on discovery models: most specific model wins; a model with an install condition does not count as a match (a plain one is created instead); a manually set `model` with `automatched` false is never overridden.

Relationship chain: install -> discovery_model -> (norm product/publisher + version/edition conditions) -> software model <- entitlement(s) (`alm_license.software_model`). Many discovery models can map to one software model; one model has many entitlements.

## Suites: cmdb_m2m_suite_model (label Software Suite)

`suite_parent`, `suite_child` (both ref `cmdb_software_product_model`), `mandatory` (integer: Optional / Always Mandatory / Mandatory Group), `inference_mandatory` (boolean), `suite_relationship_assumed` (read-only string). Percent/number inference fields live on the same table (names UNVERIFIED; docs: **Inference option** Number or Percent). The target instance: 19 rows, all base sample from 2010-2012 (Adobe CS6, Office 2010), none from content. Content-defined suites populate when a model has a discovery map ("SAM - Create suites for a software model" job). Verified 2026-11-30: the model form's after-insert rule "Create pre-built suite components" also does it at once, and creates the missing component models itself: creating a Microsoft 365 Enterprise E5 model with its discovery map produced 124 more models (`created_source` Software Model Suites / Downgrade Rights) and 130 suite rows (`../use-cases/SAM_microsoft_copilot_e7.md`, probe P1).

Inference rules (suite engine, runs in reconciliation; subscriptions first, then installs): (1) an install of the suite model itself infers it directly; (2) otherwise any suite meeting the percent/number threshold is a candidate; (3) most installed components wins; (4) tie: lower downgrade; (5) tie: highest percentage. Result stamped on `cmdb_sam_sw_install.inferred_suite` (and `inferred_suite_product/level`); `omit_from_suites` on an install excludes it. Property "Use component licenses to optimize compliance when suite licenses run out" (false for Microsoft) allows component licences when suite rights run out. Hybrid rule: parent-only subscription covers children; child-only subscription does not roll up. When a suite parent is detected children do not consume their own licence.

## Demo-data levers

| Item | Builder creates | Platform produces |
|---|---|---|
| Installs with real vendor strings | raw publisher, display name, version (via the feed stand-in) | discovery model, normalization, norm_type |
| Discovery models | never (cannot be created manually) | all |
| Software models | yes (or entitlement-with-PPN, or the Automatic*Creation class) | `model` stamp on discovery models via weekly job; suites from DMAP |
| Suites | optionally add `cmdb_m2m_suite_model` rows for custom models | inferred_suite stamping at reconciliation |
| Normalization suggestions | none; Manually Normalized models only | the suggestion rows |
| Custom products | `samp_custom_sw_product` for invented software | |
| What must exist to show a licensable result | a licensable normalized discovery model AND a software model matching it AND an entitlement on that model AND a reconciliation run | product/model/metric results |
- `missed` models stay out of all results; keep demo strings recognisable or add custom products.
- Parent-child product relationships and PPN swap: see `SAM_Content_Service_and_Publisher_Packs.md`.

## Where common desktop installs normalize (verified on rlwap4, patch 5b, 2026-12-07, script 151 probe)

One raw install per product was written by `scripts/151-sam-enterprise-installs.server.js` (`PHASE='probe'`). The discovery model is created and normalized on insert; the install's own `norm_product` was filled at once only for Acrobat and AutoCAD (the rest stay blank on purpose: see "Products whose installs are ignored" below). Raw values and the result on `cmdb_sam_sw_discovery_model`:

| Raw publisher / display name / version | Normalized product (publisher) | norm_edition / norm_version | norm_type | Existing software model on that product |
|---|---|---|---|---|
| Microsoft Corporation / `Microsoft 365 Apps for enterprise - en-us` / 16.0.18227.20162 | Microsoft 365 (Microsoft) | Apps for enterprise / 2411 | licensable | `Microsoft Microsoft 365 Apps for enterprise` (platform-made, already carries entitlements), plus E5/E7 models on the same product |
| Microsoft Corporation / `Microsoft Teams` / 24335.206.3315.1885 | Teams (Microsoft) | - / - | licensable | `Microsoft Teams` |
| Microsoft Corporation / `Microsoft Visio - en-us` / 16.0.18227.20162 | Visio subscription product (Microsoft), **not** the perpetual Visio product | Plan 2 / 2411 | licensable | only `Microsoft Visio Online`; the perpetual `Microsoft Visio` model is on a different product |
| Microsoft Corporation / `Microsoft Project - en-us` / 16.0.18227.20162 | Project subscription product (Microsoft), not the perpetual Project product | - / 2411 | licensable | none |
| Adobe Inc. / `Adobe Acrobat (64-bit)` / 25.001.20432 | Acrobat (Adobe Systems) | - / DC 2025 | licensable | `Adobe Systems Acrobat` (version and edition "is anything", so it also takes these installs) |
| Adobe Inc. / `Adobe Creative Cloud` / 6.4.0.361 | Creative Cloud (Adobe Systems) | - / 6.4 | **not licensable** (the desktop app manager is not a licence; Creative Cloud consumption needs the licensable apps or a user subscription) | none |
| Zoom Video Communications, Inc. / `Zoom Workplace (64-bit)` / 6.3.1.53175 | Zoom (Zoom Communications, Inc.) | - / - | licensable | none |
| Slack Technologies Inc. / `Slack` / 4.41.105 | Slack (salesforce.com) | - / 4.41 | licensable | `salesforce.com Slack` (the Okta SSO model) |
| Box, Inc. / `Box` / 2.42.213 | Box (Box) | - / 2.42 | licensable | none |
| Autodesk, Inc. / `Autodesk AutoCAD 2025` / 25.0.58.0 | AutoCAD (Autodesk) | - / 2025 | licensable | none |
| Tableau Software / `Tableau 2024.3 (20243.24.1112.0334)` / 2024.3.1 | **not normalized** (no content-library match) | | | |
| SAP / `SAP GUI for Windows 8.00 (Patch 9)` / 8.00.9 | **not normalized** (no content-library match) | | | |
| Alteryx, Inc. / `Alteryx Designer` / 2024.2.1.42 | Designer (Alteryx) | - / - | licensable | none |

Traps: a subscription (click-to-run) Visio or Project install does not count against a perpetual Visio or Project entitlement, because it lands on a different product. Tableau Desktop is not a product in this content library (only Tableau Cloud and connectors, read 2026-12-07), so a desktop Tableau story needs another analytics product (Alteryx Designer is used by script 151). An "is anything" software model (like `Adobe Systems Acrobat`) collects every install of its product, so new installs change that model's existing position.

## Products whose installs are ignored (`samp_sw_product.ignore_installs`, verified on rlwap4, 2026-12-08)

The business rule "Create a Software Normalization" (`cmdb_sam_sw_install`, before insert) and "Update install with product information" (`cmdb_sam_sw_discovery_model`, after update) copy `norm_product`, `norm_publisher` and `normalized_display_name` onto an install **only when the discovery model is licensable and its product has `ignore_installs` = false**. Otherwise they clear those fields. Running "SAM - Set 'assigned_to' Field on Licensable Install Records" and "SAM - Normalize discovery models using content library rules" does not change this.

The content library sets `ignore_installs` = true on subscription products, read 2026-12-08: Microsoft 365, Visio Online, Planner and Project, Teams, Zoom Workplace, Slack, Box. It is false on Acrobat, AutoCAD, Designer (Alteryx).

Consequence for demo data: installs of those products never consume an entitlement, whatever its metric. An entitlement on them shows fully over-licensed until consumption comes from user allocations (User Subscription) or a subscription integration (Microsoft 365, SSO). Pick a product with `ignore_installs` = false for an install-driven position.
