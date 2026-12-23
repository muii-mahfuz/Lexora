# Page design specifications

Components are in `COMPONENT_GUIDELINES.md`. Every page has loading, empty, error, 401 and 403 states. "Release": M = MVP, AI and hardening phases are not designed here.

## 1. Authentication (M)

Centered 400 px card on `bg`, wordmark and tagline above.

| Screen | Content and behaviour |
|---|---|
| Login | Email, password with show toggle. One generic failure message. After 5 failures: "Locked for 15 minutes" |
| Firm choice | List of Active memberships with role; skipped if one |
| Accept invitation | Shows firm, invited email (read only), role. New people set password (12+), full name, phone. A changed role must be acknowledged |
| Verify email | Result and next step |
| Forgot password | Same confirmation whether or not the email exists. Link lasts 1 hour |
| Reset password | New password with length rule |
| Email change | Old address stays active until the new one is verified |
| Expired or used link | Say which; offer a new request or "Ask the inviter to resend" |
| Session ended | Login with a short notice, then return to the same page. Idle 8 h, maximum 7 days |

No registration page and no MFA screen.

### Public request form (M)

Firm name at top. Name, email, phone (optional), summary, other parties. Then "Check your email to confirm". No account, no status page. Rate-limit message is plain and says when to retry.

## 2. Overview dashboard (M)

12-column grid; every figure links to its filtered list. Shows only what the role may open.

| Role | Widgets, in order |
|---|---|
| Admin | Pending approvals, invitations, members by state, settings gaps. No Matter data |
| Managing Partner | Intake awaiting decision, closure and expense approvals, open and on-hold Matters, upcoming hearings and deadlines, workload, financial summary |
| Lawyer | Overdue and due tasks, next 14 days, my Matters, time returned or awaiting approval, mentions |
| Intake Officer | Requests by state, unconfirmed or awaiting conflict check |
| Finance Officer | Invoices awaiting approval, outstanding and overdue, recent payments, retainer balances |

## 3. Intake (M)

- **List:** applicant, source, state, conflict result, age. Tabs by state.
- **New request:** applicant or existing Client, summary, parties with kind (client, opposing, related).
- **Detail:** left, request and parties; right, a step indicator: Submitted, Conflict check, Awaiting approval, Decision.
- **Conflict check:** matches table with name and reference only, then Clear or Potential conflict with notes. No preselected result.
- **Decision (Managing Partner):** Accept dialog takes Matter title, Responsible Lawyer and billing model (proposed). A potential conflict shows a warning banner and requires a reason. Reject requires a reason. Withdraw is available before decision.

## 4. Matters (M)

### List

Columns: reference tab, title, Client, Responsible Lawyer, state, updated. Search, filters (state, lawyer, client), saved views (per browser, proposed). No Kanban. No create button: a Matter is created by accepting intake. Finance Officer sees reference, title and Client only, with no link into content.

### Workspace

```text
[LEX-MAT-2026-001]  Lease dispute            Open
Client · Responsible Lawyer                  [Action]
Overview Cases Tasks Events Documents Notes Updates Team Finance Timeline
-----------------------------------------------------------
Tab content                                  | Next dates
```

The header stays sticky and compacts to reference, title and state on scroll. Creation dialogs opened here show the reference in their title.

| Tab | Content |
|---|---|
| Overview | Summary, next hearing and deadline, open tasks, checklist, latest five timeline items |
| Cases | Title, court, case number, status |
| Tasks | List or board for this Matter |
| Events | Hearings, meetings, deadlines |
| Documents | Section 5 |
| Notes | Internal notes and comments with mentions; "Internal" label |
| Updates | Drafts and published; only the Responsible Lawyer publishes |
| Team | Responsible Lawyer and members; Partner or Responsible Lawyer manages; only Lawyers and Partners join |
| Finance | Time, expenses, invoices, retainer, billing model, by permission |
| Timeline | Events, tasks, document versions, updates, notes |

**Edit:** title and billing fields in a drawer. State changes are named actions. **Closure:** Responsible Lawyer requests with a reason; open tasks show a warning; Managing Partner approves. Closed Matters show a "Closed, read only" banner and hide edit actions; archive is offered.

## 5. Documents (M)

- **Browser:** folder tree (240 px) and table: name, category, tags, version, updated, size, access, "Shared with client".
- **Preview:** large drawer or page with metadata panel. PDF and images preview; DOCX, XLSX, PPTX and TXT offer download unless a safe preview is added later.
- **Upload:** states allowed types and 25 MB; choose folder, category, tags; per-file progress and retry.
- **New version:** from the document; the earlier version stays. Banner: "This version is not shared with the client".
- **History:** number, uploader, time, size, shared state, download.
- **Access:** "Everyone on the Matter" or "Restricted", listing people. Only the Responsible Lawyer changes it; that lawyer and Managing Partners always appear.
- **Sharing:** Responsible Lawyer picks one version, confirms the Client's name; withdraw is available.
- **Archive:** confirm dialog. There is no delete.

## 6. Tasks and calendar (M)

- **Task list:** title, Matter tab, assignee, due, priority, status. Views: mine, all permitted, overdue.
- **Board:** columns To Do, In Progress, Done, Cancelled (collapsed). Drag has a "Move to" menu alternative. Order by due date, no manual ranking.
- **Task form:** drawer: title, Matter, assignee from the Matter team, due date, priority, checklist.
- **Deadlines:** "Overdue 2 days", "Due today", with icon and text.
- **Calendar:** FullCalendar month, week, agenda; agenda is the mobile default. Kind shown by icon and label. A hearing requires a Case; offer to add one if none. Status: scheduled, completed, missed, cancelled. Reminders go 7 days and 1 day before; show them as information.

## 7. Clients (M)

- **Directory:** name, type (person or company), status (prospective, active), open Matters.
- **Profile:** tabs Details, Contacts, Matters, Requests, Updates sent.
- **Contacts:** portal contacts with membership state; invite action. One person may serve several Clients.
- Finance Officer sees name and billing details only. Lawyers see Clients of their own Matters.

## 8. Communications (M)

No inbox and no chat. A "Mentions and updates" view lists, for permitted Matters, mentions of me and client updates (draft, published). Notes and updates are written inside the Matter, with the labels in the rulebook.

## 9. Billing and finance (M, built last)

| Screen | Specification |
|---|---|
| Time | Date, minutes shown as h m, description; Draft, Submitted, Approved, Rejected. Hidden if the firm has time tracking off |
| Expenses | Amount, category, date, description; Matter picked by number and title if no Matter access |
| Invoice list | Number (none until approved), Client, Matter, due, total, outstanding, state, payment status |
| Invoice detail | Lines with tax copied per line, subtotal, tax, total; frozen once Approved, with cancel-and-replace (no payments) or credit note |
| Payments | Amount, method, reference, date; no overpayment; "Reverse" creates a new record, never edits |
| Credit notes | Reason required; cannot exceed invoice total |
| Retainer | Ledger of deposit, deduction, refund, reversal; running balance never negative |
| Settings | Currency (locked once records exist) and tax rates (deactivate, never edit): Admin |

Outstanding = total − approved credit notes − net payments. Use the server's figures; never total money in floating point in the browser.

## 10. Administration (M)

| Screen | Specification |
|---|---|
| Members | Name, role, state; suspend, reactivate, offboard, revoke now. Last active Admin actions disabled with reason |
| Offboarding | Checklist of Matters led, open tasks, upcoming events, each with reassignment. Emergency revocation explains the handover list |
| Invitations | Email, proposed role, state, expiry; resend, revoke, change role, change owner |
| Approvals | Request, requester, role, decide with reason on rejection |
| Roles and permissions | Six fixed roles; permission matrix; grants to one member, optionally one Matter. Client permissions can only be removed. Self-grants disabled |
| Organization | Name, time tracking, time approval, retention years |
| Audit log | Admin and Managing Partner; filter by actor, action, date; read only |

## 11. Reports (M)

Financial: revenue (approved invoices less credit notes), collected, outstanding, expenses, retainer balances. Operational (Managing Partner): Matters and open tasks per member. Period filter: month, quarter, year, custom. Each chart has a table. No export unless the team adds it.

## 12. Client portal (M)

A separate layout: white header with firm name, three links (My matters, Invoices, New request), no sidebar, 720 px column, 16 px text, larger spacing. Why: occasional users need obvious paths, not density.

| Screen | Content |
|---|---|
| Home | My Matters with latest published update |
| Matter | Title, reference, state, published updates, Shared documents |
| Invoices | Own Approved invoices with payment status; no online payment |
| Request | Summary and parties; confirmation |

No internal names of states beyond these, no notes, tasks, unshared versions, team workload or other Clients. A contact of several Clients picks which one.
