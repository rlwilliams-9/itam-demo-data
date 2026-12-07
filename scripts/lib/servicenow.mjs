// Shared helpers for build scripts. Reads connection settings from the environment only.
//   SN_INSTANCE_URL   https://<instance>.service-now.com
//   SN_CLIENT_ID / SN_CLIENT_SECRET   OAuth client credentials
//   ITAM_TARGET_HOST  host the build is allowed to write to; must match SN_INSTANCE_URL (writes only)
//   DRY_RUN           defaults to on; writes happen only when DRY_RUN=0

export const DRY_RUN = process.env.DRY_RUN !== '0';

export const counts = { created: 0, updated: 0, skipped: 0, failed: 0 };

function need(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

const base = () => need('SN_INSTANCE_URL').replace(/\/+$/, '');
let token;

async function getToken() {
  if (token) return token;
  const res = await fetch(`${base()}/oauth_token.do`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: need('SN_CLIENT_ID'),
      client_secret: need('SN_CLIENT_SECRET'),
    }),
  });
  if (!res.ok) throw new Error(`OAuth token request failed: HTTP ${res.status}`);
  token = (await res.json()).access_token;
  return token;
}

async function api(method, path, body, retried = false) {
  const res = await fetch(`${base()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await getToken()}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  // The OAuth access token expires (seen after about an hour in a long UI run, 2026-12-07): get a new one once and retry.
  if (res.status === 401 && !retried) { token = undefined; return api(method, path, body, true); }
  if (!res.ok) throw new Error(`${method} ${path.split('?')[0]} failed: HTTP ${res.status}`);
  if (res.status === 204) return null;
  return (await res.json()).result;
}

// Read-only. Returns rows with plain string values (sysparm_exclude_reference_link).
export function query(table, sysparm_query, fields, limit = 1000) {
  const p = new URLSearchParams({
    sysparm_query,
    sysparm_fields: fields.join(','),
    sysparm_limit: String(limit),
    sysparm_exclude_reference_link: 'true',
  });
  return api('GET', `/api/now/table/${table}?${p}`);
}

// Writes. Callers must check DRY_RUN first; these refuse to run in a dry run as a backstop.
export function insert(table, fields) {
  if (DRY_RUN) throw new Error('insert() called during DRY_RUN');
  return api('POST', `/api/now/table/${table}`, fields);
}

export function update(table, sysId, fields) {
  if (DRY_RUN) throw new Error('update() called during DRY_RUN');
  return api('PATCH', `/api/now/table/${table}/${sysId}`, fields);
}

// Deletes one record. Same guard; callers must have the user's confirmation for deletes (CLAUDE.md).
export function remove(table, sysId) {
  if (DRY_RUN) throw new Error('remove() called during DRY_RUN');
  return api('DELETE', `/api/now/table/${table}/${sysId}`);
}

// Confirms the instance, and for a real run that it is the allowed write target.
export async function confirmInstance() {
  const host = new URL(base()).host;
  if (!DRY_RUN && process.env.ITAM_TARGET_HOST !== host) {
    throw new Error(`Refusing to write: ITAM_TARGET_HOST (${process.env.ITAM_TARGET_HOST ?? 'unset'}) does not match ${host}`);
  }
  const rows = await query('sys_properties', 'name=glide.buildname', ['value'], 1);
  console.log(`Instance: ${host} | build: ${rows[0]?.value ?? 'unknown'}`);
  console.log(DRY_RUN ? 'Mode: DRY RUN (reads only; set DRY_RUN=0 to write)' : 'Mode: LIVE (writes enabled)');
  return host;
}

export function sourceTag(buildVersion) {
  return `source:itam-demo-data;build:${buildVersion}`;
}

export function printSummary(verifyResult) {
  const { created, updated, skipped, failed } = counts;
  console.log(`\nSummary: created ${created} / updated ${updated} / skipped ${skipped} / failed ${failed}`);
  console.log(`Verify: ${verifyResult}`);
}

// Writes to a non-Table API (for example the IRE REST API). Same guard; returns the raw `result`.
export function post(path, body) {
  if (DRY_RUN) throw new Error('post() called during DRY_RUN');
  return api('POST', path, body);
}
