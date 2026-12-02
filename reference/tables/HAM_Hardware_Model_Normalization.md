# HAM Hardware Model Normalization: Bringing a Content Library Model into an Instance

Instance release: UNRECORDED (no stamp when written; source instance rlwap2, release not read on 2026-11-16) | Plugin versions: sn_hamp v15 per the doc body | Verified: 2026-10-20 (rlwap2, per the doc body). Treat as possibly stale.

**Verified on:** rlwap2 (sn_hamp v15 + Hardware Model Normalization), 2026-10-20
**Scope:** How a local `cmdb_hardware_product_model` record becomes "normalized" against the HAM content library, and how to build a normalized model record on demand.

---

## 1. The two sides of the data model

| Side | Table | What it is |
|---|---|---|
| Content library (read-only reference) | `sn_hamp_hw_manufacturer` → `sn_hamp_hw_product` → `sn_hamp_hw_product_model` | Manufacturer, product (e.g. "ThinkServer TD230"), and SKU-level model (e.g. "ThinkServer TD230 10291AU"). |
| Match keys | `sn_hamp_hw_normalization_map` | Rows of `hash` + `hw_product_model` (and/or `hw_product`). One library model can have several hash rows. |
| Local (customer data) | `cmdb_hardware_product_model` | The model records that assets point at. Normalization fills in `normalized_*` fields on these. |

Nothing is "imported" from the library into `cmdb_hardware_product_model`. A local model is **matched** to a library model by hash, and the result is stored on the local record:

| Field on `cmdb_hardware_product_model` | Meaning |
|---|---|
| `normalized_model` | Reference to `sn_hamp_hw_product_model` (the SKU-level match) |
| `normalized_product` | Reference to `sn_hamp_hw_product` |
| `normalized_company` | Library manufacturer's `core_company` |
| `normalized_device_type` | Library device type (e.g. "Desktop computers") |
| `normalized_status` | `normalized`, `partially normalized`, `manufacturer normalized`, `match not found` |
| `normalized_combination` | Which hash matched: `1` = full model match, `4` = product-level only |
| `normalized_hash1..4` | Local hashes compared against `sn_hamp_hw_normalization_map.hash` |
| `display_name` | Rebuilt as `<manufacturer> <name> [<sku>]` on match |

## 2. How matching works

1. On insert/update of a local model, the engine (`sn_hamp.HAMHardwareNormalizationEngine`, protected script) computes four hashes from the record's manufacturer, name, and model number.
2. It looks those up in `sn_hamp_hw_normalization_map.hash`.
3. Match outcome sets `normalized_status`:

| Status | What matched |
|---|---|
| `normalized` (combination 1) | Full model match: `normalized_model`, product, company, device type, category all populated |
| `partially normalized` (combination 4) | Product matched but no SKU-level model. `normalized_model` stays empty |
| `manufacturer normalized` | Only the manufacturer was resolved |
| `match not found` | Nothing matched (usually blank manufacturer) |

The same engine runs from the **Normalize** UI action (`normalize_hardware_model`) on the model form, the scheduled "Hardware Normalization" job (`HAMHardwareNormalization`), and the **Revert Normalization** action undoes it.

## 3. Key findings

### 3.1 The manufacturer must be set first
A local model with a blank `manufacturer` ends at `match not found`. Set `manufacturer` to the **same `core_company`** the library manufacturer points at:

```
sn_hamp_hw_manufacturer.company  →  cmdb_hardware_product_model.manufacturer
```

(Lenovo = `aa0a6df8c611227601cd2ed45989e0ac`, Dell = `b7e7d7d8c0a8016900a5d7f291acce5c` on rlwap2.)

### 3.2 Use the library *product* name as `name`, not the full library model name
| Local `name` | Local `model_number` | Library record it matches |
|---|---|---|
| `ThinkServer TD230` | `1029-1AU` | `sn_hamp_hw_product_model` "ThinkServer TD230 10291AU" |
| `Gamer Supreme` | `911SLCK` | "Gamer Supreme 911SLCK" |

### 3.3 The SKU must be the raw form the map was built from, not the library's canonical SKU
This is the non-obvious part. The map hashes are one-way (SHA-256), and they were built from the **raw SKU strings seen in customer data**, not necessarily from the library's cleaned `model_number`:

| Local `model_number` | Result for name `ThinkServer TD230`, Lenovo |
|---|---|
| `1029-1AU` (raw, hyphenated) | `normalized`, combination 1, model = 10291AU |
| `10291AU` (library canonical) | `partially normalized`, combination 4, no model |
| `104011G` (a real library SKU) | `partially normalized`, combination 4, no model |

### 3.4 Most library models have no map row, so they can only reach product level
For ThinkServer TD230, the library has 35 SKU-level models, and **only 10291AU has a map row**. The other 34 (104011G, 104012G, ...) can never reach `normalized`, only `partially normalized`. Existence in `sn_hamp_hw_product_model` does not mean a model is normalizable. Check the map (section 5, step 2).

### 3.5 Not every mapped model can be reproduced from its library name and SKU
ThinkPad X230 2324AU4 (Lenovo) has two map rows. Creating a local model with name `ThinkPad X230` / `ThinkPad X230 2324AU4` and SKU `2324AU4` / `ThinkPad X230 2324AU4` stayed at `manufacturer normalized`, with or without a model category. The raw strings the map was built from were not recoverable from the library alone.

### 3.6 Reliable source of raw values: models that already normalized
Local models that normalized against the target library model hold the raw name and SKU that work:

```
SN-Query-Table cmdb_hardware_product_model
  query: normalized_model=<sn_hamp_hw_product_model sys_id>
  fields: name,model_number,manufacturer
```

Reuse those exact `name` and `model_number` values on the new record.

## 4. The Content Library instance

`itamacontent.service-now.com` (MCP instance name `Content Library`) is the upstream "full ServiceNow content library for HAM and SAM". On 2026-10-20 it was **suspended** ("complete the Request Extension of Instance Expiration Date catalog item to re-enable"), and the MCP returned `Cannot read properties of undefined (reading 'length')` for every query. Re-enable it before relying on it as a source of raw name/SKU values. Everything above was verified using only the content already loaded on rlwap2.

## 5. Procedure: create a normalized model record

Use `SN-Set-Instance` with `instance_name="rlwap2"` first.

**Step 1. Find the library model and its manufacturer company**

```
SN-Query-Table sn_hamp_hw_product_model  query: nameLIKE<text>  fields: sys_id,name,model_number,hw_product
SN-Get-Record  sn_hamp_hw_product         sys_id: <hw_product>   → hw_manufacturer, device_type
SN-Get-Record  sn_hamp_hw_manufacturer    sys_id: <hw_manufacturer> → company  (use this as manufacturer)
```

**Step 2. Confirm the library model has a map row** (REST returns 403 on the map table, so use a background script and read syslog):

```javascript
var n = new GlideRecord('sn_hamp_hw_normalization_map');
n.addQuery('hw_product_model', '<library model sys_id>');
n.query();
gs.info('HAMNORM mapRows=' + n.getRowCount());
```

Read back with `SN-Query-Table syslog` using `messageSTARTSWITHHAMNORM` and `sys_created_onONToday@javascript:gs.beginningOfToday()@javascript:gs.endOfToday()`. Zero rows means the best possible outcome is `partially normalized`.

**Step 3. Get the raw name and SKU** from an already-normalized local model (section 3.6). If none exists, try the product name plus the SKU as written in source data (with hyphens or spaces).

**Step 4. Create the local record**

```
SN-Create-Record cmdb_hardware_product_model
  data: { name: "<library product name>", model_number: "<raw SKU>", manufacturer: "<core_company sys_id>" }
```

Normalization runs on insert. Check the returned `normalized_status` and `normalized_combination`.

**Step 5. If needed, re-run explicitly** (same as the Normalize button):

```javascript
var g = new GlideRecord('cmdb_hardware_product_model');
g.get('<sys_id>');
var eng = new sn_hamp.HAMHardwareNormalizationEngine();
gs.info('HAMNORM can=' + eng.canNormalizeModel(g));
eng.normalize(g);
```

**Step 6. Verify**

```
SN-Get-Record cmdb_hardware_product_model sys_id: <sys_id>
  fields: normalized_status,normalized_combination,normalized_model,normalized_product,normalized_company,normalized_device_type,display_name,cmdb_model_category
```

Expected for success: `normalized_status=normalized`, `normalized_combination=1`, `normalized_model` populated.

## 6. Fixing an existing un-normalized model (before/after demo)

rlwap2 has `cmdb_hardware_product_model` `2dbbbf8e476a61109762d706536d437b`: name `ThinkServer TD230`, SKU `ThinkServer TD230`, blank manufacturer, `normalized_status=match not found`, 3 `alm_hardware` assets. Setting:

- `manufacturer` = `aa0a6df8c611227601cd2ed45989e0ac` (Lenovo)
- `model_number` = `1029-1AU`

reproduces the result below, tested on a scratch record that was later deleted. This record was **not** modified.

| | Before | After |
|---|---|---|
| manufacturer | blank | Lenovo |
| `normalized_status` | match not found | normalized (combination 1) |
| `normalized_model` | blank | ThinkServer TD230 10291AU |
| `normalized_device_type` | blank | Desktop computers |
| `display_name` | ThinkServer TD230 | Lenovo ThinkServer TD230 10291AU |

Note: a normalized `ThinkServer TD230 / 1029-1AU` model (`4daaeb3f3763100044e0bfc8bcbe5d40`) already exists, so fixing the blank record would create a second local model pointing at the same library model.

## 7. Gotchas

- `SN-Execute-Background-Script` returns no output. Log with `gs.info('TAG ...')` and read syslog. `gs.print` does not log from trigger jobs.
- `sn_hamp_hw_normalization_map` and `sn_hamp_lifecycle_definition` return 403 over REST for the MCP user. Query them from a background script.
- `sn_hamp.HAMHardwareNormalizationEngine` is a protected script include. The source cannot be read, so the hash inputs are not documented here.
- Hashes are not reversible. Brute-forcing common input formats (manufacturer, name, SKU joined with common separators, SHA-256) found no match.
- `sn_hamp_hw_normalization_rule` does not exist. `normalized_rule_table` is `sn_hamp_hw_normalization_map`.
- Normalization overwrites `display_name` (and, via the scheduled job, asset display names when the recalculate property is on). Save originals before bulk changes.

## 8. Related

- `HAM_alm_hardware_Table_Reference.md` and `rlwap2_Table_Schema_Reference.md`: `alm_hardware` and related tables
- `../relationships/CMDB_Asset_Reconciliation_Data_Quality.md`: CI↔asset reconciliation gotchas
