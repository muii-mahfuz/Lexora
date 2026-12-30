# Lexora Coding Convention & Team Collaboration Rulebook

**Status:** Team standard — adopt before feature implementation  
**Applies to:** every human contributor, AI coding agent, branch, package and pull request  
**Stack baseline:** pnpm workspaces, Node.js 22+, TypeScript strict, Next.js App Router, React, NestJS, PostgreSQL/Prisma direction  

> **Since ADR 0015 (30 December 2026) there is no team split.** Md runs the project and merges; Claude builds. Where this document says owner, teammate or team, read it as: Claude follows the rule, a separate code review checks it, and Md settles open questions. Section 3 keeps the areas only to show what belongs together.

This document defines how Lexora code is written, organized, tested, reviewed and merged. Its purpose is to keep independently developed features compatible and to reduce merge conflicts, syntax errors, regressions and security mistakes.

## 1. Authority and conflict resolution

Read these documents before changing code:

1. `AGENTS.md` — team ownership, security and Git rules.
2. `docs/adr/` — accepted architectural decisions.
3. `docs/GRILL-ANSWERS.md` and `docs/DATA-MODEL.md` — agreed product and domain rules.
4. `docs/frontend/` — UI and frontend implementation rules.
5. This document — coding and collaboration conventions.

If two documents disagree, do not silently choose one. Stop, ask the relevant owners, record the decision in the appropriate ADR or domain document, and then update affected guidance. An ADR or accepted domain decision takes precedence over a convenience or personal coding preference.

## 2. Non-negotiable team rules

- `main` is always protected and must remain buildable.
- Never push directly to `main`; use a feature branch and pull request.
- One branch and one PR should represent one coherent task. Keep PRs small enough to review.
- Do not edit another teammate's owned area without asking that owner first.
- Announce API contract, shared type, database schema, permission or cross-feature changes before implementation/merge.
- Do not create a second implementation of an existing shared utility, component, permission rule or API client.
- Do not add, remove or upgrade dependencies without team agreement.
- Do not change unrelated files merely to reformat them.
- Never weaken, delete or skip a test to make CI pass. Fix the cause.
- Never commit secrets, real client data, production exports, local environment files or generated build output.
- Never hard-delete business records. Follow the data model's correction, archive, revoke or reversal rules.
- Every protected endpoint must enforce authentication, organization membership, permission and Matter/document scope as applicable.
- Every organization-owned query and write must be tenant-scoped. Never trust an organization ID supplied by the browser without checking membership and access.

## 3. Ownership and coordination

These were the four areas of the 30% update:

| Owner | Primary area |
|---|---|
| 1 | Login, sessions, firm setup, repository and CI |
| 2 | Invitations, roles, approvals and access guard |
| 3 | Clients, intake, conflict check and database schema |
| 4 | Decisions, Matters, dashboard, shared UI and audit log |

Ownership means coordination responsibility, not exclusive permission to review or use another area's public interface.

### Before touching a shared or owned area

1. Check the current branch and working tree.
2. Read the relevant module and its tests before editing.
3. Tell the area owner what files/interfaces you need to change and why.
4. Agree on any API, DTO, shared type, database or permission contract first.
5. Avoid simultaneous edits to the same high-conflict files (`package.json`, lockfile, root configs, shared exports, app module, Prisma schema and migrations).
6. If another PR changes the same contract, coordinate and rebase before continuing.

### Shared-file rule

Only one person should own a change to a shared file at a time. Examples include:

- `pnpm-lock.yaml`, root and workspace `package.json` files;
- `tsconfig*.json`, `eslint.config.mjs`, CI workflows;
- `packages/shared/src/index.ts` and shared schemas;
- the central Prisma schema and migration history;
- global navigation, design tokens and shared component registries.

Feature owners should expose new shared functionality through a small, reviewed PR rather than independently editing the same shared file.

## 4. Repository and folder conventions

Keep the existing monorepo boundaries. Do not move files or create a new top-level application without approval.

```text
apps/
  web/                         # Next.js user interface
    app/                       # routes, layouts and route-level composition
    components/
      ui/                      # low-level UI primitives
      shared/                  # reusable product-level components
    features/<feature>/        # feature-owned UI, hooks and API functions
    lib/                       # cross-feature infrastructure and helpers
  api/                         # NestJS HTTP API
    src/
      <feature>/               # feature module, controller, service, DTOs
      common/                  # cross-feature guards, filters, pipes, decorators
    prisma/                    # schema and migrations when introduced
    test/                      # API/integration tests
packages/
  shared/                      # framework-neutral shared contracts/schemas

docs/
  adr/                         # accepted architecture decisions
  frontend/                    # frontend design and implementation rules
```

### Boundaries

- `apps/web` must not import server implementation code from `apps/api`.
- `apps/api` must not import UI code from `apps/web`.
- `packages/shared` must remain framework-neutral. Do not import React, Next.js, NestJS, Prisma client or browser-only APIs into it.
- A feature may import from `components`, `lib` and `packages/shared`, but must not import another feature's internal files.
- If two features need the same behaviour, move the stable abstraction to an approved shared location instead of creating circular feature dependencies.
- Do not create barrel files (`index.ts`) everywhere by default. Add exports only where they form a deliberate public interface. Avoid broad `export *` barrels that hide dependency cycles.

## 5. Naming and formatting

Use these conventions consistently. Existing established names may remain unless the owner approves a migration.

| Item | Convention | Example |
|---|---|---|
| Folders | `kebab-case` | `conflict-check/` |
| TypeScript files | `kebab-case.ts` | `matter.service.ts`, `create-client.dto.ts` |
| React component files | `PascalCase.tsx` | `MatterHeader.tsx` |
| React components | `PascalCase` | `MatterHeader` |
| Variables/functions | `camelCase` | `getMatterById` |
| Types/interfaces | `PascalCase` | `MatterSummary` |
| Enums/constants | `PascalCase` enum; `UPPER_SNAKE_CASE` true constants | `MatterStatus`, `MAX_UPLOAD_SIZE` |
| Boolean names | `is/has/can/should` prefix | `isArchived`, `canPublish` |
| Database tables/columns | `snake_case` | `matter_member`, `created_at` |
| Environment variables | `UPPER_SNAKE_CASE` | `DATABASE_URL` |
| Tests | match source + `.spec`/`.test` | `matter.service.spec.ts` |

Formatting rules:

- Use 2 spaces; never tabs.
- Use single quotes in TypeScript/JavaScript unless escaping makes double quotes clearer.
- Use semicolons and trailing commas in multiline structures.
- Always use braces for control-flow bodies, including one-line conditions.
- Prefer `const`; use `let` only when reassignment is required; never use `var`.
- Keep lines readable; split long expressions and parameter lists rather than compressing code.
- Do not use clever one-liners when they make business rules harder to review.
- Do not mix formatting-only changes with feature changes unless formatting is necessary to resolve the touched code.

The starter currently has ESLint and TypeScript checks but does not establish a Prettier configuration. Do not assume Prettier is installed or run `npx` to fetch it. If the team wants automated formatting, agree on one formatter and add its config/scripts in a dedicated tooling PR.

## 6. TypeScript rules

- Strict TypeScript is mandatory. Do not disable strict compiler settings.
- Avoid `any`. Prefer a real type, `unknown` with narrowing, or a generic.
- Do not use `as` to silence a type error unless the runtime invariant is established and explained. Prefer parsing/validation and type guards.
- Do not use non-null assertions (`!`) to bypass a missing-value check without a clear invariant.
- Give exported functions, service methods, DTOs and shared contracts explicit, meaningful types.
- Use `type` for unions/intersections and `interface` where extension/implementation semantics help; do not debate or mix styles within the same module without reason.
- Use discriminated unions for state-dependent data rather than loosely related optional fields.
- Avoid duplicating domain string literals. Reuse the agreed shared schema/type or a local constant where appropriate.
- Keep date/time values explicit. Persist timestamps in UTC; format for the user's locale only at the UI boundary.
- Never compare formatted date strings or money strings to make business decisions.
- Do not use floating-point arithmetic for financial calculations. Follow the agreed decimal/money implementation when introduced.

## 7. Imports and dependency rules

- Group imports in this order: external packages, workspace packages, then relative imports. Separate groups with a blank line.
- Remove unused imports and variables before committing.
- Prefer the narrowest import path that is part of a package's public interface.
- Avoid deep imports into another feature's private folders.
- Avoid circular dependencies. If module A needs module B and B needs A, redesign the boundary.
- Do not import server-only modules into client components or shared browser code.
- Do not add a dependency for a small helper that can be implemented safely with existing platform APIs.
- Before proposing a dependency, state its purpose, alternatives, maintenance/security considerations, licence and bundle/runtime impact.
- Only the agreed owner should update dependency manifests and `pnpm-lock.yaml`; run `pnpm install` with the pinned pnpm version and commit the lockfile change together.
- Never manually edit `pnpm-lock.yaml`.

## 8. Frontend conventions (`apps/web`)

The detailed source of truth remains `docs/frontend/`. The rules below reinforce it.

### Components and rendering

- Use Next.js App Router conventions. Keep route files focused on route composition and metadata; put feature behaviour in `features/<feature>/`.
- Server Components are the default. Add `'use client'` only when state, effects, event handlers or browser APIs require it.
- Keep client boundaries as small as possible. Do not turn an entire route into a Client Component for one interactive control.
- Keep components focused. Extract a component when it has a clear reusable purpose or makes a complex view easier to understand—not merely to reduce line count.
- Do not put database access, authorization decisions or secrets in frontend code.
- Use semantic HTML and accessible names. Use a `button` for actions and a link for navigation.
- Handle loading, empty, error, unauthorized (401/403), disabled and success states. Do not implement only the happy path.
- Follow the existing design tokens, motion rules, responsive rules and component guidelines. No one-off colours, spacing systems or animation conventions.

### Data and forms

- Use the single approved API client; do not scatter raw `fetch` calls through components.
- Put feature API functions in that feature's `api/` directory and query hooks in its `hooks/` directory when those patterns are introduced.
- Server state belongs in the agreed server-state/query layer, not duplicated across unrelated component state.
- Query keys must include organization/firm scope as required by the frontend guidelines. Clear scoped cached data on logout and organization switch.
- Forms use shared schemas from `packages/shared` where appropriate, with server-side validation always repeated.
- Never trust frontend validation as a security boundary.
- Never store access tokens or session credentials in localStorage/sessionStorage. Follow the secure HTTP-only cookie and CSRF design.
- Do not put client names, confidential Matter content or sensitive filters into URLs or browser persistence.
- Use a single shared permission helper such as `can()`; do not hard-code role-name checks in UI components.

### UI integration

- Check for an existing component before building a new one.
- Shared UI changes require the UI owner’s review and updates to the relevant frontend docs in the same PR.
- Do not introduce a new component library, icon package, chart package or animation library without approval.
- Keep portal code isolated from staff-only feature modules and internal data models.

## 9. Backend conventions (`apps/api`)

Use NestJS module boundaries. A feature should normally own its module, controller, service and DTOs.

```text
<feature>/
  <feature>.module.ts
  <feature>.controller.ts
  <feature>.service.ts
  dto/
    create-<feature>.dto.ts
    update-<feature>.dto.ts
  <feature>.service.spec.ts
```

- Controllers handle HTTP concerns: route, DTO input, status code and response mapping. They must not contain substantial business logic or direct Prisma queries.
- Services own business rules and coordinate repositories/dependencies.
- Keep database access behind a consistent data-access pattern agreed by the API owner. Do not mix direct Prisma calls in controllers with repositories in services.
- Use DTOs for all external input. Validate and transform input at the API boundary using the project's agreed validation pipe and decorators when configured.
- Never accept trusted actor, organization, role, approval or ownership values from the request body when they must come from the authenticated context or server-side checks.
- Use explicit response DTOs/mappers. Do not return raw ORM records, password hashes, internal metadata or unrestricted relation graphs.
- Use the shared `ApiError` contract from `packages/shared` for expected application errors. Do not invent a new error envelope in one feature.
- Do not expose stack traces, SQL, secrets or internal exception messages to clients. Log diagnostic details safely with a request/correlation ID.
- Use correct HTTP semantics and stable error codes. Distinguish validation errors, unauthenticated, forbidden, not found and conflict.
- Make state-changing operations safe against duplicate submissions where required. Payments, invoice approval and public submissions must follow the idempotency rules in the frontend/API contract.
- Keep side effects (notifications, email, audit entries) explicit and testable. Do not hide them in unrelated getters or serialization code.

## 10. Security and authorization conventions

Security rules apply to every endpoint, background job, file operation and data access path.

1. Authenticate the session.
2. Resolve the active membership in the requested organization.
3. Check the permission for the operation.
4. Check Matter/document-specific access where relevant.
5. Scope every read, update and delete/archive query to the organization and applicable resource scope.
6. Record required audit events.

Additional rules:

- Apply the access guard to every protected endpoint. Public routes must be explicitly marked public and reviewed.
- The guard is `AccessGuard` in `apps/api/src/access/access-guard.ts`. The first line of a firm endpoint is `require(...)`, or `requireMatter(...)` when its path names a Matter. Add `{ change: true }` when it changes the Matter or anything in it, so that a Closed Matter is refused with 409 `MATTER_CLOSED`.
- Records inside a Matter live under its address: `/orgs/:orgId/matters/:matterId/tasks/...`. The guard has then checked the Matter before the record is looked up. In the transaction, call `holdOpenMatter` first and `teamAmong` for people being chosen, both in `matter-scope.ts`.
- Read request bodies with `Input` (`common/input.ts`) and build errors with `common/problem.ts`, so every field error looks the same. Days follow the calendar in Dhaka: use `common/dhaka.ts`.
- A file goes from the browser straight to a temporary place in storage, whose address holds the firm, the Matter and the person. The API then copies it, checks the copy's size and content, and only then records the version. See `documents.service.ts`. Never record a file under a key that an upload link was given for.
- A test for something inside a Matter starts from `matterWorld()` in `test/support/matter-world.ts`. Run `expectShutOut` on every endpoint: it tries an unassigned lawyer, an admin and another firm.
- A write inside a Matter calls `holdMatterState(...)` first in its own transaction, because the Matter can close after the guard looked. A list, count or search of Matter content starts from `visibleMatters(actor)`. Both are in `apps/api/src/access/matter-scope.ts`.
- `test/every-endpoint.integration.spec.ts` asks the running API for its routes and tries each one without a session, from another firm, and, inside a Matter, as an unassigned lawyer and an Admin. A new endpoint is covered by itself. Check access before you read the body, or the test fails.
- Every read of documents starts from `openDocuments(access)` in `matter-scope.ts`, also when only a name or a count is shown. It leaves out restricted documents that the person may not open.
- Tell people about a change with `notify(...)` from `notifications/notify.ts`, inside the write's own transaction. It stores IDs only. Names are read, and access is checked again, when the notification is shown.
- A request the page makes by itself, such as looking for new notifications, sends `x-lexora-background: 1`. It then does not keep an unattended session open.
- A role is not equivalent to Matter access. Organization Admin status alone does not grant Matter access.
- Never authorize based only on a hidden/disabled UI control or a client-supplied role.
- Avoid IDOR: a valid UUID is not proof that the caller may access the record.
- For update/delete operations, include organization scope in the database operation itself, not only in an earlier lookup.
- Restricted documents require explicit document access checks on metadata, download, preview and version routes.
- A Client must only see published and explicitly shared information. Never reuse staff DTOs as portal DTOs.
- Audit the events required by `AGENTS.md`, ADRs and domain decisions. Audit logs are append-only; do not edit or delete historical entries.
- Store timestamps in UTC. Do not log passwords, raw tokens, session cookies, document contents or unnecessary personal data.
- Fail closed when authorization context or a required permission cannot be established.

## 11. Database and Prisma conventions

The starter establishes PostgreSQL/Prisma as the intended direction, but the schema and Prisma dependencies are not yet present in the starter. Apply these rules when the database layer is introduced; do not create a parallel schema/tooling setup without agreement.

- `docs/DATA-MODEL.md` is the logical domain reference. Update it when an approved model decision changes.
- Coordinate schema changes with the database/schema owner before editing the Prisma schema or generating migrations.
- One PR should contain the schema change, migration, generated client impact, service changes and tests needed for that change.
- Never edit a migration that has already been applied to a shared environment. Create a new forward migration.
- Do not run destructive/reset commands against shared or production databases.
- Use UUID identifiers as specified by the data model.
- Tenant-owned tables must carry `organization_id`; tenant-owned foreign key relationships must preserve organization scope as defined in the data model.
- Never rely on a globally unique ID alone to enforce tenant isolation.
- Use database transactions for multi-step business operations that must succeed or fail together (for example, approval plus related state change and audit record).
- Preserve immutable/versioned history for documents and append-only financial/audit records.
- Never hard-delete business records. Use the approved state transition, archive, reversal or correction flow.
- Store time in UTC and money using the agreed decimal representation; do not use JavaScript floating-point arithmetic for persisted financial totals.
- Add indexes based on actual query patterns and tenant scope; discuss uniqueness and concurrency constraints before implementation.
- Seed data must be clearly development/test-only and must not contain real client information.

## 12. API and shared-contract change process

Before changing an endpoint or shared contract, publish a short change note in the team channel/PR containing:

- Feature and owner.
- Endpoint/method and route, if applicable.
- Request and response shape (include error shape).
- Permission and organization/Matter scope.
- Database/schema impact.
- Which frontend/backend consumers are affected.
- Compatibility plan or coordinated merge order.

Rules:

- Keep route names and payload fields consistent with the existing API convention.
- Version the API through the existing `/api/v1` prefix; do not introduce a separate versioning scheme.
- Do not silently rename or remove fields consumed by another branch.
- Prefer additive, backward-compatible changes where practical.
- Shared request/response schemas and reusable validation belong in `packages/shared` when they are genuinely cross-app and framework-neutral.
- A frontend may use a mocked contract temporarily only if the shape is agreed and tracked; do not merge a mock as if it were the real integration.
- Update API documentation and contract tests with the change.

## 13. Git workflow and merge-conflict prevention

### Branch names

Use lowercase, short, descriptive branches with a category and ticket/feature reference where available:

```text
feat/LEX-123-matter-list
fix/LEX-145-tenant-scope
chore/ci-typecheck
refactor/shared-api-errors
docs/update-coding-rules
```

Do not use personal names or vague names such as `new-work`, `test2` or `final-version`.

### Daily workflow

```bash
# 1. Start from an up-to-date main branch
git switch main
git pull --ff-only origin main

# 2. Create a focused branch
git switch -c feat/LEX-123-matter-list

# 3. Before starting work, confirm the working tree
git status

# 4. Review changes frequently
git diff
git diff --check

# 5. Stage only files belonging to this task
git add <specific-files>
git commit -m "feat(matter): add matter list endpoint"

# 6. Before opening/updating a PR, sync with main
git fetch origin
git rebase origin/main

# 7. Push the feature branch
git push -u origin feat/LEX-123-matter-list
```

If the branch is already shared, coordinate before rebasing or force-pushing. Never force-push `main`. If a rebase rewrites a shared branch, tell collaborators and use `--force-with-lease`, never blind `--force`.

### Commit messages

Use this format:

```text
<type>(<scope>): <short imperative description>
```

Allowed types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `build`, `ci`, `perf`, `security`.

Examples:

- `feat(matter): add matter assignment endpoint`
- `fix(auth): reject suspended memberships`
- `test(intake): cover potential conflict approval`
- `docs(api): document invitation error responses`

One commit should represent one logical change. Do not commit generated files, temporary debugging code or unrelated formatting.

### Reduce file collisions

- Agree on file ownership before parallel work begins.
- Split work by feature/module, not by arbitrary layers that require everyone to edit the same files.
- Keep feature-specific code inside the feature folder.
- Avoid touching root configuration and shared exports in feature PRs.
- Do not rename/move files while another PR is changing them.
- If two features need a shared change, merge the shared contract first, then rebase dependent branches.
- Do not copy another teammate's in-progress code into your branch; coordinate or wait for the PR.

### Resolving a conflict

1. Stop and identify both authors/PRs. Do not blindly accept “ours” or “theirs”.
2. Read the full file and understand both changes and the intended behaviour.
3. Ask both owners if intent is unclear.
4. Resolve the conflict while preserving both valid changes and the agreed architecture.
5. Run `git diff --check`, lint, typecheck, tests and build.
6. Re-review the final diff, especially imports, exports, routes, DTOs and migrations.
7. Explain the resolution in the PR and request review from affected owners.

Never resolve a conflict by deleting a test, removing a permission check, reverting another feature without agreement or choosing one side merely because it compiles.

## 14. Testing requirements

Tests are part of the feature, not optional cleanup.

- Unit-test business rules in services and pure shared functions.
- Test controllers/guards at the boundary where authentication, validation and permission behaviour matters.
- Add integration tests for database constraints, tenant isolation and multi-step transactions.
- Test both allowed and denied access. Include cross-organization access attempts for tenant-owned resources.
- Test state transitions and invalid transitions, not just successful creation.
- Test duplicate submissions/idempotency for operations that require it.
- For financial logic, test rounding, boundaries, reversals and worked examples from the domain documentation.
- For document/client portal work, test unpublished, restricted, unshared and cross-client access.
- For UI, cover loading, empty, error, 401, 403, disabled and success states as applicable.
- Use deterministic fixtures and fake clocks where time affects behaviour. Do not rely on real external services in unit tests.
- Never use real client data in fixtures or screenshots.
- A bug fix should include a regression test that fails before the fix when practical.

Test names should describe behaviour, for example: `it('does not return a matter from another organization')`.

## 15. Required local checks before every PR

Run these commands from the repository root after syncing with `main`:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Also run:

```bash
git diff --check
git status --short
```

All checks must pass. If a command is currently a placeholder or a package has no tests, do not claim meaningful test coverage; add the appropriate tests as the feature is implemented. CI is the final gate, not a substitute for local checks.

The current CI workflow runs install, lint, typecheck, test and build on pull requests and pushes to `main`. Do not merge when any required CI check is red. Do not bypass branch protection.

## 16. Pull request rules

A PR must:

- Have a specific title using the commit convention where practical.
- Explain the problem, solution and scope.
- List changed modules/files at a useful level.
- State API, database, shared type, permission and migration impacts explicitly—even when there are none.
- Include screenshots for visible UI changes (screens only; never real client data).
- Include tests added/updated and exact checks run.
- Link related issue/spec/ADR where available.
- Identify cross-team dependencies and required reviewers.
- Update docs when behaviour, architecture, domain terms, API contracts or setup changes.

### PR checklist

```text
[ ] This PR contains one coherent task.
[ ] I checked ownership and coordinated shared-file changes.
[ ] I read the relevant ADRs, data model and frontend rules.
[ ] No secrets, real client data, debug output or generated files are included.
[ ] No unrelated files or formatting churn are included.
[ ] API/shared contracts and database impact are documented.
[ ] Tenant scope and permission checks are enforced server-side.
[ ] Allowed and denied access paths are tested.
[ ] Required audit events are recorded.
[ ] Loading/error/empty/unauthorized UI states are handled where applicable.
[ ] Tests cover the changed behaviour and important regressions.
[ ] Docs/ADR/data model are updated where needed.
[ ] pnpm lint passes.
[ ] pnpm typecheck passes.
[ ] pnpm test passes.
[ ] pnpm build passes.
[ ] git diff --check passes.
[ ] I reviewed the final diff and can explain every changed line.
[ ] Required owners/reviewers approved.
```

At least one teammate who did not author the change must review it. Changes to authentication, authorization, tenant isolation, financial records, audit logging, schema/migrations or shared contracts require review from the relevant area owner. A PR author must not approve their own PR.

## 17. AI coding-agent rules

AI tools must follow the same rules as human contributors.

Every AI task prompt should specify:

1. The exact feature/task and acceptance criteria.
2. The files or module the agent is allowed to change.
3. The relevant ADR, glossary, data model and frontend docs to read first.
4. Existing patterns to follow and public interfaces not to break.
5. Required tests and commands.
6. A requirement to report changed files, assumptions, tests and unresolved risks.

AI agents must:

- Inspect the existing code before proposing edits.
- Make one small task at a time; do not implement unrelated “improvements”.
- Not invent domain rules when documentation is silent; ask the team.
- Not change package versions, configs, migrations or shared contracts without explicit scope/approval.
- Not bypass authorization, validation, tests or TypeScript errors.
- Not claim tests passed unless they were actually run and passed.
- Never expose secrets or real client information in prompts, logs or commits.
- Leave the working tree limited to the requested task and clearly list any files changed.

## 18. When a new rule or pattern is needed

If the team encounters a recurring problem or needs a new convention:

1. Raise the issue in the relevant PR or team discussion.
2. Agree on the rule and its trade-offs.
3. Update this document and any affected frontend/API/domain document in the same PR.
4. If the rule changes architecture or a durable product decision, add/update an ADR instead of recording it only here.
5. Apply the rule consistently to new code; do not launch a large unrelated rewrite just to retrofit old code.

## 19. Definition of done

A task is done only when the agreed behaviour is implemented, tenant and permission boundaries are enforced, relevant tests pass, documentation is updated, CI is green, the owning teammate has reviewed it and the PR is merged. “It works on my machine” is not completion.

---

**Team principle:** Prefer predictable, explicit and boring code over clever code. Lexora handles confidential legal and financial information; consistency, traceability and correct authorization matter more than typing speed.
