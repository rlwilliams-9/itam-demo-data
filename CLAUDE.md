# CLAUDE.md

This repo is a **findings library for ServiceNow Hardware Asset Management (HAM) and Software Asset Management (SAM)**, plus the idempotent scripts that build ITAM demo datasets. Use it to build demo data staged to fit a demo use case (for example "a laptop refresh with orders at three different stages" or "a publisher with an over-licensed and an under-licensed position") without rediscovering how the platform behaves.

You are expected to have no prior context. Everything you need is in this repo.

## How to build demo data from these findings

1. **Find the capability.** Start at the indexes:
   - `reference/flows/README.md`: how flows start and what they produce, per product (`HAM_`, `SAM_`, `EAM_`, `ITAM_Common_`).
   - `reference/tables/README.md`: table structures and key fields, plus the backlog of docs still to write.
   - `reference/relationships/`: how `alm_asset`, `cmdb_ci` and related records link.
   - `reference/use-cases/README.md`: demo stories with the narrative to give the builder's planner, what each builds and its traps.
2. **Pick the stage ladder.** `reference/flows/HAM_stage_ladders.md`, `SAM_stage_ladders.md` and `SAM_Oracle_stage_ladder.md` give the ordered user steps that move a record from one stage to the next. Build to a stage by running the ladder up to it.
3. **Check what already exists.** `manifests/` has one manifest per product: record counts, named entities (assets, models, CIs, users, publishers) and which demo story each serves. Use existing entities where they fit and build only the missing piece.
4. **Check prerequisites.** Each doc lists the plugins, roles and reference data that must exist first. `reference/instance-notes/` holds plugin inventories, role requirements and instance quirks.
5. **Build with the scripts in `scripts/`**, or write a new one following the rules below.

Each flow doc covers: the entry point (what the user creates or clicks), the prerequisites, the ordered steps to each stage, what the platform generates by itself, and the traps. Anything not verified is marked `UNVERIFIED`.

## Real flow only

All seeded demo data replicates the real platform flow.

- **Never write a stage, state, status or any field the platform computes.** Create the records a user would create, then let the platform's flows, business rules and jobs produce the rest (stage changes, tasks, shipments, asset moves, summary tables). Do not insert records the platform creates itself (shipments, flow tasks, asset movement rows).
- **Move records the way a user would:** click the buttons, close the tasks and submit the forms in the UI (`scripts/ui/`, Playwright), or call the platform's own class for the same action only where the UI offers no button. Say so in the script header.
- **If the real flow cannot be reached, stop and tell the user.** Do not seed a shortcut.
- **Verify in the platform, not only by REST.** When the result is meant to be seen on a screen (workspace tabs, timelines, forms), open it in a browser and check it. A verify step must also check consistency with the real flow (for example no stage ahead of its tasks, shipments linked to their assets).
- **Sign-in stays with the user.** The agent opens the browser headed with a debug port and the instance sign-in page, then the user signs in and completes MFA. Never ask for, type or store a UI password. Method and gotchas: `reference/instance-notes/rlwap4_browser_validation.md`.
- **Dates in seeded data are relative to the run** (offsets in days from now), set at creation and never moved by a re-run.

## Connection and safety

Full procedure (environment, MCP, browser drivers, safe writes): `reference/instance-notes/Connecting_to_an_instance.md`. The rules below are the short form.

- Scripts read the connection from the environment: `SN_INSTANCE_URL`, `SN_CLIENT_ID`, `SN_CLIENT_SECRET` (OAuth client credentials), and `ITAM_TARGET_HOST` (the host writes are allowed to go to; it must match `SN_INSTANCE_URL`). See `scripts/lib/servicenow.mjs`.
- Never commit or print credentials, tokens or session cookies.
- Confirm the target instance before any write. If it is not the instance the user named, stop and ask.
- Reads are always allowed. Writes only against the target instance, through scripts in `scripts/`.
- Deletes and bulk updates need explicit user confirmation.

## Script rules

- One script per concern (models, hardware assets, software installs, CI links). Name them in run order: `01-...`, `02-...`.
- Idempotent: look up by a stable natural key (serial number, asset tag, name prefix) and update or skip. Never blindly insert. Re-running must produce no duplicates.
- **One version stamp per build:** define a single version stamp constant at the top and apply the same value to every record and output file.
- **Source tag:** tag every record a script creates with a consistent source tag (a prefix or a dedicated field value, e.g. `source=itam-demo-data`) so demo data can be found, audited and cleaned up. See `reference/instance-notes/source_tag_convention.md`.
- **Verify step:** every script ends with a read-only verification that queries the instance and compares actual counts and named entities to the manifest. Report mismatches rather than hiding them.
- Print a summary at the end: created / updated / skipped / failed, plus the verify result.
- Scripts honour `DRY_RUN` (see `scripts/lib/servicenow.mjs` for the default behaviour).

## Writing findings

- Document what was verified on the instance, not what is assumed. Mark anything unverified as `UNVERIFIED`, and state open gaps explicitly.
- Organise by use case as well as by table. Name docs `<PRODUCT>_<topic>.md` (`HAM_`, `SAM_`, `CMDB_`, `EAM_`, `ITAM_Common_`) and link each from its folder's `README.md`.
- Put the stage and step headings an agent would search for in the doc. Prefer a stage ladder or numbered steps over prose.
- Keep every doc self-contained: no "as discussed", no references to chat history.
- Record new learning (a trap, a stage ladder, a role requirement) in `reference/` in the same change that uses it.
- **Instance names in findings:** name an instance only in the version stamp, the stale-release banners and short provenance notes ("verified on rlwap4, 2026-10-27", "(rlwap2, 2026-11-19)"). Everywhere else say **target instance** (the build instance, rlwap4), **reference instance** (rlwap2) or **Healthcare instance** (rlwhtm); the mapping is in `reference/instance-notes/README.md`.
- **Record ids in findings:** a sys_id of a record the instance created (a demo record, a probe record, a user) belongs in `reference/instance-notes/instance_record_ids.md`, not in a findings doc. Platform-shipped ids that are the same on every instance (flows, decision tables, jobs, content-library products, relationship types) may stay. Record numbers (`RR...`, `RITM...`) may stay as provenance.
- No credentials, emails or personal names in findings; say "the user" or "a test user".
- Every manifest and reference doc starts with a version stamp:
  `Instance release: <family/patch> | Plugin versions: <...> | Verified: YYYY-MM-DD`
  If the instance release differs from a doc's stamp, treat the doc as possibly stale.
- Update the manifest in the same change as any script that alters the dataset, and re-verify counts before updating the stamp.

## Layout

| Path | Contents |
|---|---|
| `reference/tables/` | Table structures and key fields, one doc per table or group |
| `reference/relationships/` | CI-to-asset mapping, relationship diagrams |
| `reference/use-cases/` | Demo stories: planner narrative, what it builds, prerequisites, traps |
| `reference/flows/` | Flow Designer flows, stage ladders, what each produces |
| `reference/instance-notes/` | Roles, plugins, instance quirks |
| `manifests/` | One dataset manifest per product |
| `scripts/` | Idempotent build scripts, one per concern (index: `scripts/README.md`) |
| `scripts/probes/` | Probes and stand-ins: research behind the findings, not part of a build |
| `scripts/archive/` | One-off cleanups, toggles and superseded build steps; kept for history, do not re-run |
| `scripts/ui/` | Playwright drivers that move records through the real UI flow |
| `captures/` | Playwright screenshots (gitignored) |
