# Lexora 30% implementation tracker

This is a derived implementation breakdown authorized by the Member 1 and 2 owner on 2026-12-25. The five-page briefing assigns features and demo steps without numbering individual tasks. The blueprint, AGENTS.md, data model, ADRs and frontend rules supply the details. The briefing limits this update to the first demo. Active role changes, permission customization, portal features and password reset are excluded.

Work proceeds in row order. Dependencies refer to integration and acceptance. DB means Member 3 persistence, migrations and two-firm fixtures. Audit and UI mean Member 4's event writer and shared frontend. HTTP work requires agreed request and response shapes, shared ApiError and request IDs. All routes use /api/v1 with /orgs/{orgId} for firm resources. Require server-derived actors, guard checks, UTC, atomic changes with audit and no hard deletes. Test both allowed and denied paths and cross-firm reads and writes. Screens require accessible loading, empty, failure and unauthorized states.

Local checks include lint, typecheck, tests, build, whitespace and diff review. A local pass still needs CI, independent review (4 reviews 1, 1 reviews 2), approval and merge. Announce API and table changes before merging.

## Member 1

| ID | Deliverable and acceptance | Required tests | Dependencies |
|---|---|---|---|
| 1.1 | Repository, env template, Compose, CI and documented startup work on a fresh clone | Frozen install, Compose, health, web, CI commands | Node 22, pnpm, Docker |
| 1.2 | Password service enforces 12 characters and uses Argon2id | Boundary, Unicode, correct, wrong and malformed hash | Existing argon2 |
| 1.3 | Login input and identity verification normalize email, keep passwords exact and fail generically | Invalid shape, spoofed fields, unknown and wrong credentials | 1.2, DB identity |
| 1.4 | Atomic fifth failure locks for 15 minutes and success resets counters | Concurrent failures, locked login, exact expiry, reset | 1.3, DB, Audit |
| 1.5 | Global server sessions expire at 8 hours idle or 7 days absolute | Issue, touch, missing, revoked, exact cutoffs | DB session |
| 1.6 | Secure HTTP-only cookie transport and CSRF checks for browser writes | Flags, missing, forged, duplicate and cross-site requests | Security design |
| 1.7 | POST /auth/login issues cookie only, records outcomes | HTTP success, generic failures, CSRF, no leaked fields | 1.3–6, DB, Audit |
| 1.8 | POST /auth/logout revokes server session and clears cookie | Replay, invalid session, CSRF, other sessions survive | 1.5–6, 2.2, DB, Audit |
| 1.9 | GET /me returns signed-in context and only own Active memberships | No session, zero, one, many, suspended and foreign firms | 2.2, DB |
| 1.10 | Login, session ended and firm choice screens with single-firm skip and scoped navigation | Show password, generic failure, switch, logout, session expiry, keyboard | 1.7–9, UI |
| 1.11 | Operator creates a firm and invites first Admin without granting access early | Bootstrap, invalid input, rollback, two-firm demo denial | DB, 2.4, 2.9, Audit |

## Member 2

| ID | Deliverable and acceptance | Required tests | Dependencies |
|---|---|---|---|
| 2.1 | Six built-in role defaults implement DATA-MODEL and ADR 0004 | Role matrix, scoped rights, no implicit Admin Matter access | Shared Role |
| 2.2 | Nest guard checks live session, Active membership, permission then Matter scope on each request | 401, 403, assignment, grant, suspension, cross-firm URL | 1.5, DB |
| 2.3 | Invitation links are random, stored hashed, bound to email and single-use for 72 hours | Tamper, expiry boundary, revoked, replaced, used, concurrent redemption | DB |
| 2.4 | Create invitation for authorized role and email, hold privileged invitations before dispatch | Duplicate normalized email, different firm, unauthorized actor, first Admin | 2.1–3, DB, Audit, delivery |
| 2.5 | List and manage invitations with status, owner and pending role changes | Tenant filtering, retain inviter, invalidate stale approval and link, acknowledgement | 2.4, DB, Audit |
| 2.6 | Revoke an authorized unaccepted invitation | Inviter, Admin, Partner, unrelated actor, accepted and old link | 2.4, DB, Audit |
| 2.7 | Resend with fresh lifetime and invalidate prior link | Expired, sent, blocked states, replay and concurrent sends | 2.3–4, DB, Audit, delivery |
| 2.8 | Approve or reject privileged requests with a different authorized Admin or Partner before sending | Self, wrong role or firm, changed target, duplicate, rejection reason | 2.4, DB, Audit |
| 2.9 | Operator command approves only when no other eligible approver exists | First Partner, eligible alternative, self, replay, operator history | 2.8, DB, Audit, operator identity |
| 2.10 | Accept outside firm path with verified email, name, phone and latest authorized role, reuse global identity | New and existing identity, incomplete profile, changed role, rejoin, replay | 1.2, 2.3–9, DB, Audit |
| 2.11 | List members by state and supply Active Lawyers for assignment | Role and state filters, isolation, restricted fields | 2.2, DB |
| 2.12 | Suspend and reactivate in one firm only, preserve last Active Admin | Immediate denial, other firm unaffected, last Admin race, invalid transitions | 2.2, DB, Audit |
| 2.13 | Invitation, verification, acceptance, approval and member screens support demo | Expired link, acknowledgement, denial, role filters, keyboard and two-firm demo | 2.4–12, UI |

## Execution log

- 1.1 Awaiting integration. Existing setup and CI reviewed. Compose configuration validated. Docker Desktop engine unavailable, so container startup remains unverified. Existing WSL workspace passed lint, typecheck, 21 API tests, build and both Git whitespace checks. Web test script is a placeholder. No source change or push.
- 1.2 Local password policy and service checks passed on the isolated commit candidate (13 tests plus lint, typecheck and build). Count Unicode code points and reject malformed UTF-16 before hashing. Files in apps/api include password-policy.ts and password-policy.spec.ts. The clean validation copy used an offline frozen install with package scripts disabled. CI and review pending.
- 1.1 Local verification passed on 372a07f. Isolated checkout with cached dependencies, frozen offline install, pnpm dev, API health, web home page, PostgreSQL readiness and Redis PONG in a disposable Compose project. Lint, typecheck, 13 API tests, build and whitespace checks passed. CI and review pending.
- 1.3 Partial. Login input checks only. Normalized identity lookup, lockout and generic credential errors depend on the authentication service and Member 3. Verified 1.1 push acd600c and 1.2 push 372a07f.
- 1.4 Partial. Staged login service and existing repository interfaces with lockout and stale verification tests. Member 3 must serialize counters and atomically condition reset and issuance. No production adapters or audit. 1.3 push verified at 95e3a4b.
- 1.5 Partial. Check session identity, revocation, idle and absolute deadlines. Missing persistence and atomic touch. 1.4 push verified at c790822.
- 1.6 Awaiting team decision. Proposal only. 1.5 push verified at bdad29b.
- 1.6 proposal push verified at 1e6ee5e. 1.7 blocked by transport, HTTP contract, persistence and audit. 1.8 partial logout, replay and revocation failure tests. Need live guard, revocation and cookie clearing.
- 1.9 Partial. Filter own Active firms and exclude missing identifiers and duplicates. Need membership reads and approved /me response. 1.8 push verified at d1fa57a.
- 1.10 Partial. Feature-only selection logic skips a single firm and blocks stale navigation. Web tests now use the Node 22.24 built-in TypeScript strip flag. Screens need Member 4 and browser policy. 1.9 push verified at 001cfe3.
