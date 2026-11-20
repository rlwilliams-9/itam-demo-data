Instance release: not re-read on rlwhtm (2026-11-16) | Plugin versions: not re-read | Verified: 2026-11-16 (rlwhtm reads only)

# rlwhtm (Healthcare demo): what the seeded SAM data is and who created it

Purpose: a reference-only instance with base demo data. Read it to see how the platform's own demo data is populated, not to build on. Nothing was written here.

## What was checked

| Check | Result |
|---|---|
| Install table `cmdb_sam_sw_install` sampled by creator | Rows are created by `admin`, `maint`, `system` and named ServiceNow staff accounts (for example `rikita.poojari@snc`, `vijay.mysore@snc`, `casey.kuhn`, `raja.karthikeya@snc`). The sampled rows by named staff were created 2023 to 2024 |
| `cloud_license_type` and `cloud_provider` on the sampled named-staff installs | Empty |
| Key-value tags (`cmdb_key_value`) | Discovery-created only (Kubernetes labels, AWS CloudFormation keys, CloudObs keys) |
| Stamp logic (`SamStampCloudInstalls`) | Readable here. Oracle Database uses discovery tags only (see `reference/flows/SAM_cloud_license_type.md`) |
| Cloud hosts `Azure_dhost_dsv3` and `Aws_dhost_c5` | No tags, `install_status` 1 |

## What is not known

- A full count by creator. The read tool returns rows, not totals, and a broad query exceeded what it could return in one call. Counts are therefore not given.
- The names of the installs. The `name` field is not returned on this table, so software is identified here by `software_model` only (not read in this pass).
- Whether the named-staff rows are the "team's seeded data" for a given demo. They look like base demo content, dated 2023 to 2024, with no Oracle probe tags.

## Open

- `UNVERIFIED`: counts by creator, and which rows support which demo story.
- `UNVERIFIED`: the release on rlwhtm. Not read in this pass.
