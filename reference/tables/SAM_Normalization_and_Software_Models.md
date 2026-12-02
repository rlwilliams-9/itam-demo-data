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
