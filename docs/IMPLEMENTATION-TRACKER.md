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

## Current status after continuation

The numbers below refer to the derived rows above. Both branches start from the original password work. Each has its own later commits. See [integration blockers and demo checks](INTEGRATION-BLOCKERS.md) for outstanding decisions. No branch was merged or independently approved by this session.

| Branch | Current status | Partial | Still out of scope |
|---|---|---|---|
| m1/login-firm-context | PR #5 merged; 1.3–1.10 CI green | — | — (1.11 added 2026-12-26) |
| m2/invitations-access-flow | 2.1–2.13 implemented; PR #6 CI green, awaiting merge | — | Production email provider and real browser/database rehearsal |

The final isolated checks passed 59 API and 2 web tests on Member 1, and 94 API and 2 web tests on Member 2. A WSL copy verified against the combined working source passed lint, typecheck, 140 API tests, 4 web tests and build. Git whitespace checks passed. The web tests exercise feature functions, without rendering screens. Node reported module detection warnings for the TypeScript web imports. Production integration, browser tests, CI and independent review are outstanding.

### Demo readiness fixes — 2026-12-26

- 1.11 implemented. `pnpm firm:create` creates the Organization, first Admin invitation, operator approval and audit events in one transaction. Rerunning it replaces an unused first link. Outstanding: a production way to create the operator identity itself. Today only the seed creates one.
- 1.10 Every firm screen now has a permission-based menu and Sign out. The home page links to sign in.
- Malformed IDs return 403 or 404 instead of 500.
- The conflict check keeps Bangla vowel signs. Run `pnpm db:renormalize-names` once on existing databases.

### Full demo data — 2026-12-29

- `pnpm db:seed:demo` fills both firms with records at every stage of the features built so far. No schema change. CI loads it before the browser tests.

### Frontend redesign — 2026-12-26

- Every screen rebuilt on Tailwind and shared components, with dark mode, phone layouts, search and motion. See `docs/frontend/`.
- New read-only endpoint for current conflict matches. No schema change.
- Browser tests cover the demo story and accessibility, and run in CI.

### Live integration update — 2026-12-25

PR #5 (`m1/login-firm-context`) is merged into `integration/30-percent`; GitHub CI passed install, lint, typecheck, tests and build. PR #6 (`m2/invitations-access-flow`) is based directly on that merged integration commit. Its server-backed invitation, acceptance, approval, member-management, audit and firm access flows are implemented; the current M2 head also passes GitHub CI install, lint, typecheck, tests and build. The local invitation inbox is an in-memory demo sink and a production email provider remains out of scope.

### Member 1 continuation — login and firm context

Implementation is on `m1/login-firm-context`, based on the Member 4 shared-foundation branch. Rows 1.3–1.10 now have HTTP login/logout/me endpoints, atomic successful login/session issuance, strict Origin and cookie handling, live Active-firm resolution, and sign-in/firm-selection/session-ended screens. This continuation does not implement operator bootstrap 1.11. Local typecheck and runtime checks remain pending because registry downloads for Next and Prisma failed in the current workspace.

## Initial execution log, superseded by the continuation below

- 1.1 Awaiting integration. Existing setup and CI reviewed. Compose configuration validated. Docker Desktop engine unavailable, so container startup remains unverified. Existing WSL workspace passed lint, typecheck, 21 API tests, build and both Git whitespace checks. Web test script is a placeholder. No source change or push.
- 1.2 Local password policy and service checks passed on the isolated commit candidate (13 tests plus lint, typecheck and build). Count Unicode code points and reject malformed UTF-16 before hashing. Files in apps/api include password-policy.ts and password-policy.spec.ts. The clean validation copy used an offline frozen install with package scripts disabled. CI and review pending.
- 1.2 Pushed and verified 372a07f on m1/login-firm-setup. Workspace passed 23 API tests with original staged files. Subsequent checks use synchronized source in a temporary WSL copy with identical locked dependencies. Test counts below include passing lint, typecheck, build and Git whitespace checks unless noted. Partial work remains local without commit or push.
- 1.3 Partial, 32 tests. auth.service.ts, login.dto.ts and corresponding specs reject malformed and extra fields, preserve password text and perform dummy verification for unknown or locked identities. Member 3 must provide normalized global identity lookup. Real login remains disconnected.
- 1.4 Partial, 34 tests. auth.service.ts and auth-service.spec.ts remove the pre-verification reset and exercise overlapping attempts and expiry. Member 3 must serialize failed increments, restart expired counts at one, preserve live locks, and condition successful reset and session issuance on current lock state in one transaction. The existing split methods cannot guarantee this. Audit login outcomes through Member 4.
- 1.5 Partial, 42 tests. session.service.ts and session-service.spec.ts check revocation, both expiry boundaries and identity-only results. Member 3 must issue unpredictable opaque credentials, enforce the immutable seven-day deadline and reject stale touches atomically on expiry or revocation. Session persistence and guard wiring remain open.
- 1.6 Awaiting team agreement per owner. BROWSER-SESSION-PROPOSAL.md records cookie, Origin, fallback, proxy and development options. Documentation only, no runtime changes or browser checks.
- 1.7 Blocked by 1.6, Member 3 and Member 4. Login service is internal only. Need approved login response, ApiError mapping and audit event writer for successes and failures. Do not serialize LoginResult. No endpoint or HTTP tests.
- 1.8 Partial, 44 tests. session.service.ts and session-service.spec.ts exercise logout, failure and replay. Need current session ID from authenticated context, Member 3 revocation, guard, audit and approved cookie clearing.
- 1.9 Partial, 50 tests. firm-choice.ts and firm-choice.spec.ts filter Active organizations for the current identity. Need identity-scoped membership lookup with firm name and role, approved /me shape and session guard. No firm chosen from request body.
- 1.10 Not implemented. Member 4's components, token styles, form stack, API client and tests are absent. Browser policy and /me are pending. The chooser must skip exactly one Active firm, never auto-select among multiple firms, and prevent stale cross-firm navigation. No screen or browser tests.
- 1.11 Blocked. No Organization persistence, first-Admin invitation service, operator identity or transactional audit writer. Need agreed operator inputs including firm defaults and bootstrap approval rule for the first privileged invitation. No command or demo tests.
- 2.1 Local implementation passed 63 tests, including 26 in isolation. permissions.ts and permissions.spec.ts cover six roles and scoped exceptions. Pushed and verified b7b13ca on m2/invitations-access. CI and independent review pending.
- 2.2 Partial, 73 tests. access-policy.ts and spec check live actor and Matter context, 401 and 403. Need trusted request session resolution, tenant-scoped membership, assignment and explicit grant lookup, route permission metadata and shared error mapping. Nest guard and endpoint isolation tests remain blocked.
- 2.3 Partial, 81 tests. invitation-link.ts and spec check hashed credentials, email, statuses and 72-hour boundary. Member 3 must consume a matching sent, unexpired row once inside activation, with one winner under concurrent requests. Storage and delivery not connected.
- 2.4 Partial, 85 tests. invitation-policy.ts and spec cover staff eligibility, duplicates and approval holds. Approved @lexora/shared type link in apps/api/package.json and generated pnpm-lock.yaml. Need server-derived role assignment authority, atomic uniqueness, rejoining membership check, bootstrap decision, delivery and audit.
- 2.5 Partial, 88 tests. invitation-policy.ts and spec project safe fields and check owner and pending role changes. Need scoped paginated reads, retain original inviter, void previous authorization and links on change, require acknowledgement after acceptance even after reapproval, and audit changes in the same transaction.
- 2.6 Partial, 89 tests. invitation-policy.ts and spec check the inviter, Admin and Partner before acceptance. Need atomic scoped revoke versus acceptance, old link invalidation and audit.
- 2.7 Partial, 97 tests. resend.ts and spec check status, authority, approval and fresh lifetime. Need conditional replacement of the previous hash, concurrency and delivery guarantees, audit and old-link replay integration test.
- 2.8 Partial, 107 tests. approval-policy.ts and spec enforce two people and target binding. Need a trusted original target snapshot, atomic pending decision with requester, approver, role, time and rejection reason, block delivery on rejection until a fresh approval, and audit.
- 2.9 Partial, 108 tests. approval-policy.ts and spec reject self, replay and alternatives. No operator command until trusted operator authentication, current eligible-person count in the transaction and append-only operator record are available.
- 2.10 Partial, 116 tests. acceptance.ts and spec check profile, verified email, latest approval, acknowledgement and link. Need verification proof, atomic Identity lookup or creation with password service, membership reuse without old rights, single consumption, activation, audit and accepted-pending acknowledgement flow.
- 2.11 Partial, 118 tests. member-list.ts and spec filter state, firm and Active Lawyers. Need approved list permission and fields, scoped paginated membership lookup including invited rows, and assignment-time revalidation.
- 2.12 Partial, 125 tests. membership-transition.ts and spec enforce firm-only state changes, last Admin and immediate access checks. Uses member.offboard for the local policy pending route confirmation. Need serialized last-Admin count and update, next-request membership reload, audit and two-firm database race tests.
- 2.13 Not implemented. Shared components, client, forms and approved API shapes are missing. Awaiting the Member 4 UI foundation and endpoints for invitation lists, changes, verification, expired links, acceptance, approvals, member lists and suspension. No browser or end-to-end tests.

## Continuation and verified pushes

The live branches initially matched 372a07f and b7b13ca. The latter descends from the former. The earlier WSL validation source matched the checkout. Its tracker was older. The original six staged blobs remain intact on Member 2. Their later working versions are recorded on Member 1. Avoid staging those copies on Member 2.

Each code entry passed lint, typecheck, tests, build and Git whitespace checks on the corresponding isolated source. Partial commits contain independent checks, without live persistence or HTTP routes. The Member 1 transfer mode correction e7f4ef7 restored non-executable file flags without changing contents.

- 1.1 Follow-up verified on 372a07f. Isolated checkout, frozen offline install with cached dependencies, pnpm dev, both URLs, PostgreSQL readiness and Redis PONG passed. Disposable Compose resources removed. Verification record pushed to m1/login-firm-setup at acd600c. CI and review pending.
- 1.2 Reverified 372a07f on the remote Member 1 branch, 13 baseline API tests and all local gates passed. No duplicate implementation.
- 1.3 Partial DTO pushed and verified 95e3a4b on m1/login-firm-setup, 27 isolated tests. Added malformed Unicode coverage.
- 1.4 Partial service pushed and verified c790822 on m1/login-firm-setup. 38 tests including lock, credential change or removal during verification. A subsequent write race still requires Member 3.
- 1.5 Partial session checks pushed and verified bdad29b on m1/login-firm-setup. 50 tests including expiry while updating activity.
- 1.6 Proposal and approval questions pushed to m1/login-firm-setup at 1e6ee5e. 1.7 blocked by transport, ApiError mapping, persistence and audit. No browser behavior or endpoint enabled.
- 1.8 Partial logout pushed and verified d1fa57a on m1/login-firm-setup, 52 tests.
- 1.9 Partial firm selection pushed and verified 001cfe3 on m1/login-firm-setup. 59 tests.
- 1.10 Partial firm-selection logic and web tests pushed and verified 90310cb on m1/login-firm-setup, 59 API and 2 web tests. Web test script uses the Node TypeScript stripping flag tested on Node 22.24. No shared UI changes.
- 1.11 Remains blocked on trusted bootstrap inputs, first-Admin authorization, atomic firm creation, invitation service and audit. Do not use ordinary admin approval as a bootstrap bypass.
- 2.1 Reverified b7b13ca with 26 tests in isolation and reviewed role matrix. Server policy changes below use the approved public Role type. The HTTP boundary must use the shared ApiError once the mapping is agreed.
- 2.2 Partial access policy and approved shared type dependency pushed and verified 8d81406 on m2/invitations-access. 37 isolated tests. No Nest request guard without live session, membership, scope and error contracts.
- 2.3 Partial invitation hashing and expiry pushed and verified d419d67, 46 tests including malformed hashes and one millisecond before expiry.
- 2.4 Partial staff invitation checks pushed and verified 65e71f0. 51 tests. Assignment authority remains a trusted input and must never come from the body.
- 2.5 Partial management policy pushed and verified 56d0870, 54 tests. Pending privileged changes after acceptance now explicitly require both new approval and acknowledgement.
- 2.6 Partial revoke policy pushed and verified 50280a6, 55 tests.
- 2.7 Partial resend checks pushed and verified c35b0ac, 63 tests. Verified an originally valid credential against a replacement hash.
- 2.8 Partial decisions pushed and verified e453745, 74 tests. Rejected and replayed requests cannot dispatch. Durable rejection reason and actor recording still blocked.
- 2.9 Partial operator authorization pushed and verified 45eb6d1, 75 tests. No command exposed.
- 2.10 Partial activation and global identity selection pushed and verified 91350a3, 84 tests. Only select reuse after verification. Identity creation, proof, membership reuse and single-use redemption remain open.
- 2.11 Partial scoped member and assignment lists pushed and verified 278696c, 87 tests. Invited rows can lack an identity. Active Lawyer candidates must have one.
- 2.12 Partial suspension checks pushed and verified fb08300, 94 tests. Database race and route authorization sign-off remain open.
- 2.13 Partial invitation form readiness pushed and verified 82b19ba, 94 API and two web tests. No shared UI, HTTP calls or browser screens implemented.

