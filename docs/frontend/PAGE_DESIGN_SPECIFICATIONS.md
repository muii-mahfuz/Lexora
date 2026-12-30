# Page design specifications

Components are in `COMPONENT_GUIDELINES.md`. Every page has loading, empty, error, 401 and 403 states. Sections marked **Built** describe the app as it is; the rest is still a plan. "Release": M = MVP, AI and hardening phases are not designed here.

## 1. Authentication (M)

**Built** except the email and password reset screens. One centred column on `side`, drawn as a folder with the logo on its tab and the tagline below. On an invitation the firm's name is on the tab instead, and Lexora signs small at the bottom. `/` goes to the workspace or to sign in.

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

## 2. Overview (M)

**Built** for what exists today. The title says how many things need this person. "Waiting for you" lists them, each with its next action: requests, own court dates whose time has passed without a result, own tasks that are late or due today, then people. It shows eight, and a button shows the rest. "Next 14 days" lists the coming court dates of every Matter the person can open. Tasks of the week follow: a Lawyer sees their own, a Managing Partner sees everyone's, the late ones first. Each of these lists shows five and links to its page. Beside them are the counts from request to Matter and, for Managing Partners, open Matters by lawyer. The Admin gets people counts. The latest Matters follow. A Lawyer's list holds the Matters they are on. Finance Officers get a plain note until finance exists.

The table is the plan for later phases.

12-column grid; every figure links to its filtered list. Shows only what the role may open.

| Role | Widgets, in order |
|---|---|
| Admin | Pending approvals, invitations, members by state, settings gaps. No Matter data |
| Managing Partner | Intake awaiting decision, closure and expense approvals, open and on-hold Matters, upcoming hearings and deadlines, workload, financial summary |
| Lawyer | Overdue and due tasks, next 14 days, my Matters, time returned or awaiting approval, mentions |
| Intake Officer | Requests by state, unconfirmed or awaiting conflict check |
| Finance Officer | Invoices awaiting approval, outstanding and overdue, recent payments, retainer balances |

## 3. Intake (M)

**Built**, except withdrawing a request.

- **Queue:** one sheet with tabs by stage and search on top, then applicant, client, conflict result, received and `Stage`.
- **New request:** a panel in three steps: client (existing or new), what they need, parties. The client is filled in as the first party. It can start from a client's own record, with that client chosen.
- **Request page:** the route line on top. On the left, what is known: the request, parties, matches and history. On the right, the one current step. Finished steps are not repeated as forms. A pager moves through the requests waiting for this person, and a finished step offers the next one. What someone has typed survives a look at another record.
- **Search for conflicts:** lists the names that will be searched.
- **Record the result:** matches with name and reference only, then Clear or Potential conflict with notes. Nothing is preselected. The request's own client record is not listed as a match.
- **Decide (Managing Partner):** the recorded result, notes and current matches, then Accept or Reject. Accept takes title, lawyer and billing, plus a reason for a potential conflict. Reject needs a reason.
- **Opened:** the Matter number is stamped, with a link to the Matter.

## 4. Matters (M)

### List

**Built.** Title, number tab, Client, Responsible Lawyer, opened, state. Search and tabs by state. No Kanban. No create button: a Matter is created by accepting intake. Finance Officer sees reference, title and Client only, with no link into content.

### Workspace

**Built so far:** a page per Matter drawn as an open folder. Overview has the facts, the latest five things that happened, the next three dates, the team, the parties and the original request. Managing Partners add lawyers and other Managing Partners to the team. The number, title and state stay in view while the page scrolls.

```text
[LEX-MAT-2026-001]  Lease dispute            Open
Client · Responsible Lawyer                  [Action]
Overview Cases Tasks Events Documents Notes Updates Team Finance Timeline
-----------------------------------------------------------
Tab content                                  | Next dates
```

The header stays sticky and compacts to reference, title and state on scroll. Each tab has its own address under the Matter. A tab appears when its feature is built, and the row of tabs appears with the second tab. On phones the tabs are one drop-down. The first set is Overview, Tasks, Court dates (Cases and Events together), Documents, Notes and Timeline; the team stays on Overview. Creation dialogs opened here show the reference in their title.

| Tab | Content |
|---|---|
| Overview | Facts, latest five timeline entries, next three dates, team, parties, original request |
| Tasks | One list, section 6 |
| Court dates | Cases, and the hearings, meetings and deadlines around them, section 6 |
| Documents | Section 5 |
| Notes | Internal notes, newest first, with those written on tasks. The "Internal" label with a lock is always in view. Text being written stays while another tab is open, in memory only. A saved note cannot be changed. Typing `@` or "Mention someone" offers the people who can open the Matter; they are told, and their name stands out in the note. A notification leads to its note, which is marked |
| Updates | Drafts and published; only the Responsible Lawyer publishes |
| Team | Responsible Lawyer and members; Partner or Responsible Lawyer manages; only Lawyers and Partners join |
| Finance | Time, expenses, invoices, retainer, billing model, by permission |
| Timeline | What happened, newest first and grouped by day, with who did it. Filters for court dates, tasks, documents and notes. Each entry opens its record. A document someone may not open is not there for them |

**Edit:** title and billing fields in a panel. State changes are named actions. **Closure:** Responsible Lawyer requests with a reason; open tasks show a warning; Managing Partner approves. Closed Matters show a "Closed, read only" banner and hide edit actions; archive is offered.

## 5. Documents (M)

**Built:** the Documents tab of a Matter, with search, upload, versions, history, download, restricted access, archive and editing the name, category and tags. Folders, preview and sharing are planned.

- **List:** a table on wide screens and a list on phones, newest change first, with Current and Archived. Search covers the name, category and tags. The name opens the panel; the last button downloads the newest version. A restricted document says "Restricted" with a lock.
- **Upload:** the allowed types and the 25 MB limit come before the button. Each file has its own progress, error and Retry. An error stays until the file is removed or sent again.
- **Versions:** one panel shows every version with who, when, type and size. A version never changes and has no delete.

- **Browser:** folder tree (240 px) and table: name, category, tags, version, updated, size, access, "Shared with client".
- **Preview:** large panel or page with the details beside it. PDF and images preview; DOCX, XLSX, PPTX and TXT offer download unless a safe preview is added later.
- **Upload:** states allowed types and 25 MB; choose folder, category, tags; per-file progress and retry.
- **New version:** from the document; the earlier version stays. Banner: "This version is not shared with the client".
- **History:** number, uploader, time, size, shared state, download.
- **Access:** "Everyone on the Matter" or "Restricted", listing people. Only the Responsible Lawyer changes it; that lawyer and Managing Partners always appear. Everyone else does not see that the document exists.
- **Sharing:** Responsible Lawyer picks one version, confirms the Client's name; withdraw is available.
- **Archive:** the Responsible Lawyer or a Managing Partner, after a dialog that names the document. An archived document can be read and restored, but not changed. There is no delete.

## 6. Tasks and calendar (M)

**Built:** the Tasks and Court dates tabs of a Matter, and the Tasks and Calendar pages for all Matters.

- **Task list:** open, mine, done and cancelled, sorted by due day. A row has title, assignee, due day, high or urgent priority, and steps done. The round box finishes a task at once, with Undo in the note. There is no board and no drag and drop.
- **Task panel:** opens over the list. Status and checklist steps save as soon as they change; the rest is edited in the form.
- **Task form:** panel: title, assignee from the Matter team, due date, priority, checklist with one step per line.
- **Days:** "today" and "overdue" follow the calendar in Dhaka, whatever the computer's own time zone is. Use `lib/due.ts`.
- **Deadlines:** "Overdue 2 days", "Due today", with icon and text.
- **Court dates:** grouped by day under a written-out date. Upcoming comes first and keeps a date whose time has passed until someone says how it went. The Matter's cases stand beside the list, below it on phones.
- **Adding a date:** choose hearing, meeting or deadline first. A hearing asks for its case and can add a new one in the same form. The kind cannot change later. Times are read on a clock in Dhaka and stored in UTC.
- **Tasks page:** open tasks from every Matter this person can open, by due day. "Mine" comes first, "Everyone" beside it. A task can be ticked off here, with Undo. Everything else happens in its Matter, where the row leads.
- **Calendar page:** thirty days at a time as a list by day, the same on every screen size. Arrows go earlier and later, and "Back to today" returns. Filter by kind, or "Only mine". The first day and the filters are in the address. Cancelled dates are left out, and so is what a Closed Matter left open.
- **Later:** a month view and reminders. Reminders go 7 days and 1 day before; show them as information.

## 7. Clients (M)

**Built:** searchable list, details in a panel with that client's Matters and requests, and a panel to add a client. The rest is planned.

- **Directory:** name, type (person or company), status (prospective, active), open Matters.
- **Profile:** tabs Details, Contacts, Matters, Requests, Updates sent.
- **Contacts:** portal contacts with membership state; invite action. One person may serve several Clients.
- Finance Officer sees name and billing details only. Lawyers see Clients of their own Matters.

## 8. Notifications and communications (M)

**Built:** notifications. The bell in the sidebar and the phone bar shows how many are unread, in mint and not marigold, because news is not work that waits. It opens a panel with the newest 50. Each entry says who did what, in which Matter and when. It leads to the record and is then read. "Mark all as read" covers what the panel shows, not news that arrives meanwhile. The app looks for news every 30 seconds while the page is visible. Screen readers hear when something new arrives. People are told when they join a Matter, get a task or a court date, when their date changes and when they are mentioned, and never about their own action. News from a Matter they can no longer open disappears.

Client updates are planned:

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

**Built** as People: Members, Invitations and Approvals tabs, one menu per row, confirmation before suspending or cancelling. People never see Approve on their own request. Offboarding, permissions, settings and the audit log are planned.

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
