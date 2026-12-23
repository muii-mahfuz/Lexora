# Team and AI rules

Read `docs/` before writing code, including `docs/CODING-CONVENTIONS.md`. Decisions (`docs/adr`, `GRILL-ANSWERS.md`, `DATA-MODEL.md`) win over other documents.
If something is missing or conflicts, ask the team and record the answer in `docs/`.

## Ownership
1: login, sessions, firm setup, repo, CI. 2: invitations, roles, approvals, access guard.
3: clients, intake, conflict check, database schema. 4: decisions, Matters, dashboard, shared UI, audit log.
Ask the owner before changing their area. Announce API or table changes before merging.

## Code
- Every protected endpoint uses the access guard; every firm query is limited to that firm.
- Never hard-delete business records. Store times in UTC.
- Audit logins, invitations, approvals, suspensions, conflict results, decisions and assignments.
- Errors use `ApiError` from `packages/shared`.
- Front end follows `docs/frontend/`.
- Add no library without telling the team.

## Git
No direct pushes to main. Branches like `m3/conflict-check`. Small pull requests.
Review circle: 1→2→3→4→1. Merge only with passing CI and approval.

## AI use
One small task at a time. Read the code before committing. Never weaken a test to pass.
Never share passwords, keys or real client data.
