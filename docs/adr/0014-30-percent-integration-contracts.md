# ADR 0014: 30% integration contracts

**Status:** Accepted for the 30% integration branch  
**Date:** 2026-12-25  
**Scope:** Contracts needed to connect M1–M4 for the first demo. This does not expand the product scope.

The repository owner authorized independent implementation decisions for this update. This ADR resolves the integration choices that were still open in the handoff and session proposal. The existing data model, role defaults, tenant rules, and explicit ADRs remain in force.

## 1. Branch and module boundary

- `integration/30-percent` is the shared integration branch. Feature work branches from it and returns through PRs.
- Modules call other modules through exported services or domain events. They do not query another module's tables directly.
- Member 3 owns Prisma schema and migrations. Any later schema change is made as a focused M3-owned change on this integration line.
- The business flow stays within the existing first-demo scope: firm setup and staff access, client and intake, conflict review, decision, Matter creation, assignment, and Matter access.

## 2. Authenticated request context and authorization

The server resolves this context for every protected request:

```ts
{
  identityId: string;
  sessionId: string;
  organizationId: string;
  membershipId: string;
  role: Role;
}
```

- Resolve `identityId` and `sessionId` from the server-side session, never request JSON, query parameters, or caller-selected headers.
- Resolve the requested `organizationId` to an Active membership for that identity on every request. The path organization is a requested scope, not proof of access.
- Resolve role and permission from current server-side membership and permission data. Never trust a role, membership ID, or permission supplied by the browser.
- Missing, invalid, expired, or revoked session returns 401. An authenticated identity without an Active membership or required permission returns 403.
- A malformed firm ID returns 403 and a malformed record ID returns 404, after the session check.
- A resource outside the requested firm returns 404 to avoid confirming that a foreign-firm resource exists. Every query and write still includes `organization_id`; this response rule does not replace tenant scoping.
- Managing Partners have firm-wide Matter access. Organization Admin status alone grants no Matter access. Lawyers need an Active same-firm membership and assignment or an explicit applicable grant. Recheck membership and Matter scope on each request, including assignment writes.

## 3. Browser session and request security

Adopt the existing browser-session proposal for the demo:

- Session credential is an opaque server-side credential in a host-only `__Host-lexora_session` cookie with `Secure`, `HttpOnly`, `SameSite=Lax`, and `Path=/`; no `Domain`. Never put it in JSON, localStorage, URLs, logs, or audit metadata.
- Login, logout, invitation acceptance, and all other browser writes require a single valid `Origin` exactly matching the deployment's configured allowlist (scheme, host, and effective port). Missing, duplicate, malformed, `null`, or mismatched Origin is rejected. There is no Referer or CSRF-token fallback in this demo.
- Each environment explicitly configures trusted browser origins and public API origin. Missing or invalid configuration fails closed. Forwarded headers are trusted only from configured proxies that replace incoming values.
- Local browser work uses configured local HTTPS and the same cookie and Origin rules. Do not weaken cookie flags or enable wildcard origins for local development.

## 4. API and error contract

All routes use `/api/v1`. Firm resources use `/api/v1/orgs/{orgId}`. Authentication and invitation acceptance are outside that path.

| Operation | Method and path | Success |
|---|---|---|
| Login | POST `/api/v1/auth/login` | 200; sets cookie, returns safe `/me`-compatible context |
| Logout | POST `/api/v1/auth/logout` | 204; revokes current session and clears cookie |
| Current user | GET `/api/v1/me` | 200; identity and that identity's Active firm memberships only, each with `permissions` for building menus. The server still checks every request |
| Staff invitations | POST/GET `/api/v1/orgs/{orgId}/invitations` | 201 / 200; server-derived manager context |
| Invitation management | POST `/api/v1/orgs/{orgId}/invitations/{id}/revoke`, `/resend`, `/decision`, `/owner`, `/role` | 204 or 200; tenant-scoped and audited |
| Invitation acceptance | GET `/api/v1/auth/invitations/preview`, POST `/api/v1/auth/invitations/accept` | 200; link possession proves invited email, acceptance is single-use |
| Firm members | GET `/api/v1/orgs/{orgId}/members`; POST `.../members/{id}/suspend` or `/reactivate` | 200 / 204; current Active membership required |
| Create/list clients | POST/GET `/api/v1/orgs/{orgId}/clients` | 201 / 200 |
| Create/list intake | POST/GET `/api/v1/orgs/{orgId}/intake-requests` | 201 / 200 |
| Read intake | GET `/api/v1/orgs/{orgId}/intake-requests/{id}` | 200 |
| Run conflict check | POST `/api/v1/orgs/{orgId}/intake-requests/{id}/conflict-check` | 200 |
| Read current matches | GET `/api/v1/orgs/{orgId}/intake-requests/{id}/conflict-matches` | 200; read-only, `intake.conflict_check`, so the deciding partner sees the names |
| Record conflict result | POST `/api/v1/orgs/{orgId}/intake-requests/{id}/conflict-result` | 200 |
| Accept/reject intake | POST `/api/v1/orgs/{orgId}/intake-requests/{id}/accept` or `/reject` | 201 / 200 |
| Matters | GET `/api/v1/orgs/{orgId}/matters` and `/matters/{id}` | 200 |
| Assign Lawyer | POST `/api/v1/orgs/{orgId}/matters/{id}/members` | 201 |
| Dashboard | GET `/api/v1/orgs/{orgId}/dashboard` | 200 |

Use `ApiError` from `@lexora/shared` for every error body:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "The request could not be completed.",
  "fields": { "name": "Enter a name." },
  "requestId": "server-generated-id"
}
```

`fields` is optional. Keep it limited to safe field-level validation. Status mapping: 400 malformed or invalid input; 401 no valid session; 403 authenticated but unauthorized; 404 missing or foreign-firm resource; 409 stale state, duplicate transition, or uniqueness conflict; 500 unexpected server failure with a safe message. Never return stack traces or confidential Matter details. The server creates or propagates one request ID per request.

## 5. Intake and conflict contract

- Client is a firm-scoped business record, separate from a login identity.
- Staff intake creation requires a same-firm client ID, applicant fields, summary, and at least one party. Actor and organization come from request context.
- State transitions are explicit: `submitted → conflict_check → awaiting_approval → accepted|rejected`; only approved withdrawal paths may enter `withdrawn`. No general status-edit endpoint.
- Conflict search is exact after deterministic normalization: Unicode NFC, lowercase, replace ampersand with “and”, remove invisible joiners, remove punctuation/symbols but keep combining marks (Bangla vowel signs and hasanta), collapse whitespace, and trim. Search only same-firm Clients and Parties. The first demo does not transliterate between Bangla and English scripts and does not do fuzzy matching.
- Match output contains only match name, source, and safe record reference, including the Matter number. It excludes contact data, notes, intake summaries, and Matter content.
- An Intake Officer or Managing Partner explicitly records `clear` or `potential_conflict` with non-empty notes. This is a human decision, not an automated legal conclusion. Recording the result and its audit event is one transaction.

## 6. Managing Partner decision and Matter creation

- Only an Active Managing Partner with `intake.decide` may accept or reject.
- Decisions require the request to be in `awaiting_approval` and to have a recorded conflict result. Accepting a potential conflict requires a non-empty written reason.
- Accept payload: `title`, `responsibleLawyerId`, `billingModel`, and `reason` only for potential conflict. `billingModel` is required and must be one of the existing Prisma enum values. In this update it is Matter setup metadata only; no billing workflows are included.
- Reject records decision actor, time, and reason as supported by the existing model; it creates no Matter.
- Accept runs in one database transaction: conditionally transition the intake request, revalidate same-firm Active Lawyer membership, atomically increment `MatterSequence(organizationId, year)`, create the unique Matter number `LEX-MAT-YYYY-NNN`, create its initial `MatterMember` for the responsible Lawyer, and append the audit event. Any failure rolls back every write.
- The unique `(organization_id, number)` and `intake_request_id` constraints remain the final duplicate protection. Repeated or concurrent decisions return 409 after the first committed decision.

## 7. Audit contract

Use one exported audit writer; feature services do not write `audit_log` directly.

- Persist the server-resolved actor Identity ID, organization ID when applicable, action, target type and ID, UTC timestamp, request ID, and safe metadata.
- Audit writes are append-only and are in the same transaction as the business mutation when the event describes that mutation.
- Initial action names: `auth.login_succeeded`, `auth.login_failed`, `auth.logout`, `organization.created`, `invitation.created`, `invitation.approved`, `invitation.rejected`, `invitation.accepted`, `membership.suspended`, `membership.reactivated`, `intake.conflict_result_recorded`, `intake.accepted`, `intake.rejected`, `matter.lawyer_assigned`.
- Audit metadata may include safe IDs and enum values. Never store passwords, raw session or invitation credentials, applicant summaries, conflict notes, Matter content, or contact details.
- Login failures may have no organization or actor Identity when the identity lookup fails. Keep public authentication failure responses indistinguishable as required by the auth rules.

## 8. Invitation delivery for the demo

- Keep delivery behind an `InvitationDelivery` interface; invitation policy and persistence do not depend on a provider.
- Use a development-only local inbox/mail sink for seeded demo accounts. Do not write raw invitation URLs or tokens to application logs, audit rows, or normal API responses.
- Production email delivery is outside this update. The demo must not silently present the local sink as production delivery.

## 9. UI/API client contract

- Keep one typed API client under `apps/web/lib` for shared transport and error parsing. Feature helpers may define feature-specific DTOs and methods.
- Use `credentials: 'include'`; do not store credentials in browser storage.
- Firm paths are built from encoded `orgId` path segments. The server remains the authorization boundary.
- UI distinguishes loading, empty, validation, success, 401, 403, conflict, and network/server failure states. Never infer access from hidden navigation alone.

## 10. Integration order

1. Move M3 screens onto `integration/30-percent` (completed by PR #3).
2. Implement M4 shared API client and audit writer contracts above.
3. Wire M1 session transport and request context resolver.
4. Wire M2 persistence-backed invitation and live access-guard routes.
5. Connect M3 screens to the real context and validate tenant isolation.
6. Implement M4 decisions, Matters, assignment, list/detail, and dashboard.
7. Run full local, database, browser, and CI checks; update the tracker and rehearse the demo.

