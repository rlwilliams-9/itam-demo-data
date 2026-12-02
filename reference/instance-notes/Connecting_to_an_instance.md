# Connecting to a ServiceNow sandbox

Instance release: n/a (generic procedure, no instance-specific values) | Plugin versions: n/a | Verified: 2026-11-16 (procedure written from `scripts/lib/servicenow.mjs` and `scripts/ui/`; the steps were checked on one sandbox, see "What was checked")

This doc says how to connect a session to a sandbox so the scripts and the browser drivers can read it, and how to write to it safely. It names no instance, user or credential. Keep those in your own environment, not in this repo.


Related: how demo records are tagged, `source_tag_convention.md`; the UI method and gotchas seen on the build instance, `rlwap4_browser_validation.md`.

## Rules that apply to every connection

- **Sandbox only.** Writes go to a sub-production sandbox. Never point a write at a production instance.
- **Secrets stay out of the repo and the output.** Credentials come from environment variables or the MCP configuration. Never print, commit or copy a client secret, token, session cookie or the value of `g_ck`.
- **Confirm the instance before any write.** Check the name and URL you are connected to. If it is not the instance you were asked to build on, stop.
- **Reads are allowed. Writes go only through `scripts/`.** Ad hoc writes are not allowed unless the user asks.
- **Sign-in belongs to the user.** The agent never asks for, types or stores a UI password or an MFA code.

## Step 1: Register an OAuth client for the scripts

The scripts use the OAuth client-credentials grant. Set this up once per sandbox, as a sandbox administrator would.

1. In the sandbox, open **System OAuth > Application Registry** and create an OAuth API endpoint for external clients (client-credentials grant).
2. Note the client ID and client secret. Store them in your secret manager or your shell profile, not in a file in this repo.
3. Create or choose an **application user** for the client. Grant it only the roles the build needs. Roles for each product are in `reference/instance-notes/` (for example the role notes for HAM and SAM).

If the client secret leaks, rotate it in the Application Registry and update your environment.

## Step 2: Set the environment variables

The scripts read the connection from the environment only (`scripts/lib/servicenow.mjs`).

| Variable | Value | Notes |
|---|---|---|
| `SN_INSTANCE_URL` | `https://<sandbox-host>` | No trailing slash needed. The helper strips it. |
| `SN_CLIENT_ID` | client ID from Step 1 | Secret-adjacent. Do not echo it. |
| `SN_CLIENT_SECRET` | client secret from Step 1 | Never print it. |
| `ITAM_TARGET_HOST` | the same host as `SN_INSTANCE_URL`, without `https://` | Required for writes. A write is refused unless this equals the host of `SN_INSTANCE_URL`. |
| `DRY_RUN` | unset or `1` for a dry run. Set `0` only for a live write. | The helper defaults to dry run (`DRY_RUN !== '0'`). |

Set the variables in the shell that runs the script. Do not paste them into a file that is committed.

## Step 3: Confirm the instance

Run the scripts' own check first. `confirmInstance()` prints the host, the build name read from `glide.buildname`, and whether the run is the read-only default or a live run (DRY_RUN=0).

Then confirm the release and build yourself. Two reads are enough:

- `sys_properties` where `name` is `glide.buildtag.last`: this gives the release family and patch, for example "Australia patch 5b".
- `sys_properties` where `name` is `glide.war`: this gives the build file name.

Compare these with the release stamp on the doc or manifest you are building from. If they differ, treat that doc as possibly stale (see `CLAUDE.md`, "Writing findings").

Plugin versions may not be readable. On one sandbox, the admin application user could not read `sys_plugins`, `sys_store_app` or `sys_app`. If plugin versions cannot be read, record that as a gap and do not guess.

## Step 4: Connect the MCP

If you drive the instance through the happy-platform MCP:

1. Run `SN-Set-Instance` with no name to list the configured instances.
2. Run `SN-Set-Instance` with the name you want. Use the name for the sandbox you were asked to build on.
3. Run `SN-Get-Current-Instance` and check the URL before doing anything else.

The MCP can start on a different instance from the one you intended. Check on every session. A read on the wrong instance is harmless, but a write is not.

## Step 5: Connect the browser for UI drivers

The UI drivers in `scripts/ui/` attach to a browser the user has already signed in to.

1. Start Chrome with a remote debugging port and a dedicated profile folder, for example:
   `chrome --remote-debugging-port=9222 --user-data-dir=<profile folder>`
   Keep the profile folder out of git (`.pw-profile/` is gitignored in the build repo).
2. Open the sandbox sign-in page in that browser. The user signs in and completes MFA.
3. Run the driver. The drivers read the port from `PW_CDP` and default to 9222 (the SAM drivers may default to a different port; check the driver header).

Gotchas seen on the build sandbox:

- A reused Chrome on port 9222 failed Playwright's `connectOverCDP` with "Browser context management is not supported". A raw CDP connection over WebSocket worked. Test Playwright against a freshly launched browser before relying on the drivers. `UNVERIFIED` as a general fix.
- A signed-in page cannot check its own sign-in by calling `/api/now/table/...`. That returns 401 even with a valid UI session. Test sign-in by the page title or URL, for example a signed-in page reads "Home | Unified Navigation". See `reference/instance-notes/rlwap4_browser_validation.md` for the full method.
- The session idle timeout on the build sandbox was 30 minutes. Re-sign-in if a long run stops.

## Step 6: REST from a browser session (only if the user asks)

A REST call made from the signed-in page needs both the session cookie and the `X-UserToken` header. The cookie alone returned 401 on the build sandbox. The header value is the page's `window.g_ck` token.

Do not store the cookie or the token anywhere. Do not log them. Use this only for a read the user has asked for.

## Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| `Missing environment variable SN_...` | A variable is not set in the shell | Set it (Step 2). |
| `OAuth token request failed: HTTP 401` | Wrong client ID or secret | Check the client in the Application Registry. |
| `... failed: HTTP 403` on a plugin or store table | The application user cannot read that table | Record the gap. Do not work around it. |
| `Refusing to write: ITAM_TARGET_HOST ... does not match ...` | The write target and the instance differ | Stop. Confirm the instance with the user. |
| `POST ... alm_stock_rule` (or similar) returns 403 | The table is blocked over REST for this user | Use the background-script route noted in the script header. |
| Page-side REST returns 401 | Expected without `X-UserToken` (Step 6) | Test sign-in by title or URL instead. |

## What was checked

- Steps 2 and 3 were read from `scripts/lib/servicenow.mjs` and `scripts/ui/` on 2026-11-16.
- The release read in Step 3 and the 403s in the troubleshooting table were seen on the build sandbox on 2026-11-16.
- Steps 1, 4 and 5 are the documented method and were used on the build sandbox. The Application Registry steps are generic and `UNVERIFIED` on any other sandbox.
- The Step 6 header requirement was checked on the build sandbox on 2026-11-16. It has not been checked on another sandbox.
