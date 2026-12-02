# CMDB ↔ Asset Reconciliation: Known Demo/Lab Data Quality Issue

Instance release: UNRECORDED (no stamp when written; a lab instance, not rlwap2 or rlwap4) | Plugin versions: UNRECORDED | Verified: 2026-09-22 (discovery date, per the doc body; not re-checked). Treat as possibly stale.

**Discovered:** 2026-09-22, on the Lab Models instance (`row-sep-9680-0002`)
**Applies to:** Any "CIs without an asset record" / "assets without a CI" / HAM reconciliation
ask on a lab or demo instance. The issue is **bidirectional** — CI→asset dangling references
and asset→CI dangling references are both present and require different fixes.
**Fix script:** none in this repo. The fix script written when this was found was never added to
`scripts/`; the pattern and the fix for each direction are described below. A new fix goes in
`scripts/` as a numbered, `DRY_RUN`-guarded script.

## The pattern

When asked to find CIs (typically `cmdb_ci_computer` and the `*_server` subclasses)
that lack a corresponding `alm_asset` record, there are **two distinct failure modes**.
Checking only one of them will undercount the problem significantly.

### 1. Empty `asset` field (the obvious case)
`cmdb_ci_computer.asset` (and other hardware CI tables) is `ISEMPTY`. Easy to find:

```javascript
SN-Query-Table({
  table_name: "cmdb_ci_hardware", // or a specific subclass
  query: "sys_class_nameNOTLIKEcmdb_ci_vm^assetISEMPTY",
  fields: "sys_id,name,sys_class_name"
});
```

### 2. Dangling/broken `asset` reference (easy to miss)
The `asset` field **is populated** with a sys_id, but that sys_id doesn't exist in
`alm_asset` (or any of its subtype tables) — the asset was deleted, or the reference
was hand-set in demo data without ever creating the target record.

**This will NOT show up in an `assetISEMPTY` query.** You have to resolve the
reference and check it actually exists.

On the Lab Models instance, this affected **178 of 1,233** non-VM computer/server CIs
(~14.4%) — roughly **7x** the count of the "obviously empty" case (25 records). Several
CIs shared the exact same broken pointer (e.g. two "CA ESX" hosts and three "ESX_10x"
hosts all referenced one nonexistent asset), which is a strong signature of copy/pasted
demo data rather than organic reconciliation drift. **Always check for this pattern in
lab/demo instances — assume it's present until proven otherwise.**

## How to check for dangling references efficiently

Don't try to validate references one-by-one, and don't build a giant `sys_idIN<list>`
query — the ServiceNow Table API in this MCP server returns **HTTP 400** once the
encoded query gets too long (observed failure point: an `IN` list of 150 sys_ids;
5 ids worked fine). Instead:

1. Pull the CI records with a populated `asset` field (fields: `sys_id,name,sys_class_name,asset`).
2. Pull **all** `alm_asset` sys_ids with no query filter and a high limit — the table
   API returns the full result in one page even for ~20,000 records (it errors on the
   token limit for display, but still saves the full JSON to a file — use `jq`/`grep`
   on that file, don't try to read it into context).
3. Diff the two id sets locally (`comm -23` after sorting) to find asset ids referenced
   by a CI but absent from `alm_asset` — those are the dangling references. Map back to
   the CI record via a join on the asset id.

## Gotcha: base/parent CMDB table queries don't always traverse the full class hierarchy

Querying `cmdb_ci` (the true root) does return every subclass's rows. But querying an
**intermediate** class like `cmdb_ci_vm` may return far fewer rows than expected if the
actual VM records are typed as a more specific subclass (e.g. `cmdb_ci_vmware_instance`)
that doesn't chain through the intermediate class the way you'd assume. On this instance,
`cmdb_ci_vm` returned only 1 literal record even though ~156 `cmdb_ci_vmware_instance`
records existed. **Don't trust an intermediate class name to catch its subclasses** —
either enumerate the known concrete subclasses explicitly, or use a `sys_class_nameNOTLIKE<prefix>`
substring filter (e.g. `NOTLIKEcmdb_ci_vm` catches `cmdb_ci_vm`, `cmdb_ci_vm_instance`,
and `cmdb_ci_vmware_instance` all at once, since they all share that prefix).

Conversely, some hardware subclasses **do** get returned when you query a shared
parent (`cmdb_ci_computer` returned `cmdb_ci_esx_server`, `cmdb_ci_win_server`, etc. rows).
Behavior isn't uniform across the class tree — verify with a quick overlap check
(`comm -12` on sys_id lists from the parent query vs. the subclass query) rather than
assuming either way.

On rlwap4 (2026-11-17) querying `cmdb_ci_hardware` with `assetISNOTEMPTY` did return every
hardware child class (1,001 rows, equal to the sum of the per-class counts). A related trap:
a populated `asset` does not make a CI hardware. AI Function CIs (`cmdb_ci_function_ai`,
under `cmdb_ci_vm_object`) carry an AI digital asset. Class table and rule:
`reference/tables/CMDB_cmdb_ci_and_Classes.md` ("Which CI classes count as hardware").

## The same pattern repeats one level up: dangling `model_id` references

When planning to *fix* a CI↔asset gap by creating `alm_asset` records, you need the CI's
`model_id` to satisfy `alm_asset.model` (mandatory). Don't assume a populated `model_id`
is usable — validate it the same way you validated `asset`:

On Lab Models, of 178 CIs with a dangling `asset` reference, only **70 (39%)** had a
`model_id` pointing at a `cmdb_model` record that actually exists **and** has
`cmdb_model_category` populated (also mandatory on `alm_asset`). The rest split as:
24 valid model but missing `model_category`, 76 with a `model_id` that itself doesn't
resolve in `cmdb_model`, and 8 with no `model_id` at all. Use the same
pull-full-id-set-and-diff-locally technique against `cmdb_model` sys_ids.

**Rule of thumb for this instance's demo data: assume any reference field might be
dangling, at every level of the chain (CI→asset, CI→model, asset→ci), until you've
actually verified the target exists.**

## `alm_asset.ci` / `cmdb_ci.asset` are read-only via the Table API — and four OOB
## business rules actively fight direct writes to them, in both directions

`alm_asset.ci` and `cmdb_ci_computer.asset` are both marked `read_only: true` in their
dictionary, so `SN-Create-Record` / `SN-Update-Record` can't set either side — use
`SN-Execute-Background-Script` with `.setValue()`. But that's not the whole story: even
from a privileged background script, **four out-of-box business rules** intercept writes
to these fields on **insert**, and will silently corrupt what you're trying to do unless
you know about them. They come in two mirrored pairs:

| # | Name | Table | sys_id | Condition | Effect |
|---|------|-------|--------|-----------|--------|
| 1 | Create CI on insert | `alm_asset` | `26ebfeef1b3210002502fbcd2c07136f` | `AssetandCI.canCreateCIForAsset(current)` — **not** conditioned on `ci` being set | Creates a phantom duplicate CI on insert, silently overwriting whatever `ci` you pre-set |
| 2 | Null out Ci on insert and stay | `alm_asset` | `e6c031213784200044e0bfc8bcbe5d5b` | `!current.ci.nil() && ... && !current.ci.asset.nil()` — true whenever the target CI's own `asset` field is non-empty, even if that value is itself dangling | Nulls `ci` on insert |
| 3 | Create Asset on insert | `cmdb_ci` | `0d6b59dc1b0310002502fbcd2c0713a5` | Mirror of #1 | Can create a phantom duplicate asset when inserting a CI |
| 4 | Null out asset on insert and stay | `cmdb_ci` | `4b4c2bd0ef00010035c61ab995c0fb02` | Mirror of #2 (checks `current.asset.ci`) | Nulls `asset` on insert |

All four are `action_insert=true` / `action_update=false`. Two fix strategies, both validated:

- **Insert-then-update** (no BR changes): insert the new record *without* the cross-link
  field, then set it via a separate `.update()` call — the rules only fire on insert, so
  the update sails through untouched. Safer if you're not confident every angle is covered.
- **Suspend the four rules for the run** (what the reusable script does): flip `active=false`
  on all four before the run, do straightforward inserts with every field set at once,
  flip them back to `true` in a `finally` block. Simpler code, equally safe — validated via
  a single real-record test in each direction before committing to a full batch, both times.

**Rule of thumb:** before writing ANY script that inserts into `alm_asset`/`alm_hardware`
or `cmdb_ci`/subclasses with the other side's reference pre-populated, check whether these
four rules (or their equivalents, if ServiceNow renames/replaces them in a later release)
are active, and test on one real record before running a batch.

## The reverse pattern: `alm_hardware.ci` pointing at a CI that doesn't exist

The dangling-reference pattern isn't one-directional. On this instance, out of 1,474
`alm_hardware` records with a populated `ci` field, **203 (13.8%) pointed at a `cmdb_ci`
record that doesn't exist** — the mirror image of the CI→asset issue, and driven by the
same root cause (templated demo data whose target records were never actually created).

Key differences from the forward direction, worth checking every time:

- **The population skews toward end-user hardware, not servers.** Only ~15% of the 203
  were actual servers (Dell PowerEdge, Asus RackMount); the rest were laptops (Apple
  MacBook, Lenovo Thinkpad, Microsoft Surface, Dell Latitude), an iMac, and printers
  (Canon, Brother). Don't assume "CI reconciliation" means "servers" — scope the ask with
  the user before assuming.
- **Check for a real orphan match before creating a new CI.** Before manufacturing a new
  CI record, search for an existing, *unlinked* CI that might already represent the same
  physical device (by `serial_number` or by matching `asset_tag` inside the CI `name`).
  On this instance that search came back with **zero matches out of 203** — there was
  nothing real to repoint to, so creating new CIs was the only option — but always check
  first; skipping this step risks creating duplicate CIs for devices that already have one.
- **Use `alm_asset.model_category` directly, not `alm_asset.model.cmdb_model_category`.**
  `model_category` is itself a mandatory field stored directly on the asset — it survives
  even when the asset's own `model` reference is *also* dangling (confirmed on 7 of the 203
  records here — yes, a third layer of the same corruption pattern). Reading it directly
  instead of dot-walking through `model` is both simpler and more robust. Map the category
  name to a CI class (`Computer` → `cmdb_ci_computer`, `Server` → `cmdb_ci_server`,
  `Printer` → `cmdb_ci_printer`) rather than guessing the class from free-text model names.

## CRITICAL: deleting an asset or CI can cascade-delete its linked counterpart —
## including ones you never meant to touch

While cleaning up a botched run (phantom CIs created by rule #1 above, before its fix was
known), deleting the phantom `alm_hardware` records to clean them up **also cascade-deleted
their linked CI** — and this cascade did not distinguish between the phantom CIs we wanted
gone and the **real, legitimate CIs** we explicitly meant to keep untouched. Seven real CIs
(`ESX-1/2/3-SQL-Cluster-A`, `Workstation FLX`, `demo esx server`, `demo cloud unix server`,
`demo cloud win server`) were destroyed as a side effect of deleting the assets pointing at
them, despite deliberate code to skip deleting those specific CIs.

**Do not delete an `alm_asset`/`alm_hardware` record (or a `cmdb_ci`) as part of any cleanup
without first confirming, on a disposable test record, whether a delete on one side cascades
to the other in this instance.** The cascade did not reproduce consistently in later testing
(a disposable dummy CI's linked asset was deleted without the CI following it) — behavior
may depend on record state in ways not fully understood. Treat any delete on either table
as a hard-to-predict risk in this instance until proven otherwise.

**Recovery, if this happens anyway:** this instance has Delete Record Recovery enabled.
Query `sys_audit_delete` (field name is `documentkey`, not `document_key`) for the deleted
record's sys_id to get its audit-delete record, then call
`new GlideAuditDelete().undelete(<sys_audit_delete_sys_id>)` from a background script — this
is the actual OOB "Undelete Record" UI action's implementation, and it restores the record
with its original sys_id, class, and creation date intact (verified — not a reconstruction).
Deletions from the same operation are grouped under one `sys_delete_recovery` record
(`current.delete_recovery` on the `sys_audit_delete` row) if you need to restore a whole batch.

## Checklist for future "CIs missing an asset record" / "assets missing a CI" requests

- [ ] Scope to the CI classes the user actually cares about (don't lump in databases,
      software packages, storage volumes — those never get `alm_asset` records by design
      and will wildly inflate the count).
- [ ] Exclude VM classes using a substring match, not an exact class-name list.
- [ ] Check for empty `asset`/`ci` field.
- [ ] **Also** check for dangling references by diffing against the full id set of the
      target table (both directions — CI→asset and asset→CI are independent problems).
- [ ] Report counts separately per failure mode — they usually have different root causes
      and different fixes.
- [ ] Before creating a new record on either side, check the four business rules above are
      accounted for (suspend them, or use insert-then-update). Validate on one real record
      before running a full batch, every time — don't assume last time's fix generalizes
      without re-checking.
- [ ] For the asset→CI direction, check for an existing unlinked CI match by serial/asset
      tag before creating a new CI, and read `model_category` directly off the asset rather
      than through the (possibly also-dangling) `model` reference.
- [ ] Never delete a record on either table as part of a fix or cleanup without testing the
      delete-cascade behavior on a disposable record first.
