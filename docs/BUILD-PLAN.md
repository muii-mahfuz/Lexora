# Build plan

AI writes the code and the tests. Phases follow the team briefing. A phase is done only when its checks pass in CI.

| Phase | Features | Checks that must pass |
|---|---|---|
| 1 Foundation | Project setup, database, login, Organizations, members, invitations, roles and permissions, audit log, basic dashboard | Cross-Organization reads and writes fail on every endpoint. Expired, revoked or reused links fail. A requester cannot approve their own privileged request. Suspension cuts off that Organization on the next request and leaves others working. |
| 2 Core legal | Clients, public request form, intake and conflict check, Matters, assignment, documents with versions and per-document access, archive, timeline | No Matter without a completed conflict check (with a written reason if a potential conflict) and Managing Partner approval. A restricted document is closed to unlisted team members. Unassigned Lawyer and Organization Admin get 403 by URL and API. Old versions remain readable. |
| 3 Work | Tasks, checklists, calendar, hearings, deadlines, reminders, notifications, comments | A Hearing needs a Case. Reminders fire once. Offboarding is blocked while responsibilities remain. |
| 4 Client Portal | Client login, request submission, published updates, Shared documents | A Client never sees drafts, Internal notes, unshared versions or another Client's data. |
| 5 Finance and analytics | Time, expenses, invoices, payments, retainers, credit notes, dashboards, financial, operational and workload reports | Approved invoices cannot change. Totals and tax match worked examples. Balances never go negative. Clients see only their Approved invoices. |
| 6 AI (after MVP) | Summaries, extraction, document Q&A, comparison, drafting help, smart search, deadline detection, Matter summary | AI only reads documents the asking user may open; answers cite sources. |
| 7 Final | Security testing, performance, backup and recovery, deployment, documentation | A backup restores into an empty environment. |

## End-to-end test (briefing demo)

Admin logs in and invites a Lawyer and Intake Officer; Intake Officer registers a Client and request and runs the conflict check; Managing Partner accepts and assigns the Lawyer; Lawyer uploads a Document, creates a Task, schedules a Hearing and sees the notification; dashboard updates; Client sees only approved information; an unauthorized user is blocked.

The Admin invites the first Managing Partner, and the operator command approves it (A7).
