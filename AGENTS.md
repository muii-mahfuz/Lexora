# Project and AI rules

Read `docs/` before writing code, including `docs/CODING-CONVENTIONS.md`. Decisions (`docs/adr`, `GRILL-ANSWERS.md`, `DATA-MODEL.md`) win over other documents.
If something is missing or conflicts, ask Md and record the answer in `docs/`.

## Who does what
Md runs the project, tries the app and merges. Claude builds, tests and opens pull requests. There is no team split; see ADR 0015.

## Code
- Every protected endpoint uses the access guard; every firm query is limited to that firm.
- Never hard-delete business records. Store times in UTC.
- Audit logins, invitations, approvals, suspensions, conflict results, decisions, assignments, document changes, and changes to cases and events.
- Errors use `ApiError` from `packages/shared`.
- Front end follows `docs/frontend/`. Plan and review every screen change with the `ui-ux-pro-max` skill; where they differ, `docs/frontend/` wins.
- Add no library without recording the choice in an ADR.

## Git
No direct pushes to main. Branches like `feat/matter-tasks`. Small pull requests, one task each.
Merge only with passing CI and a code review. The app must run after every merge.

## AI use
One small task at a time. Read the code before committing. Never weaken a test to pass.
Never share passwords, keys or real client data.
