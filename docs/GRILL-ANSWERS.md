# Grill answers

Answered by Claude on 2026-12-24 because the team asked it to grill itself. These are **proposed, not team-approved**. Change any of them before building. **A21 to A31 were adopted for the 50% update by ADR 0015**, which also lists what is left for later. Earlier team decisions (ADRs 0001 to 0011) still stand. Numbers are cited by the other files.

## Scope

- **A1 Features.** Nothing is added or removed. The team briefing is the feature list; later grilling decisions win where they conflict (law firms only, six roles, no AI in the MVP).
- **A2 MVP.** Briefing Phases 1 to 5. The briefing puts finance after the MVP, but Round 8 later made Finance Officer a first-release role, so finance is in and built last. Phase 6 is AI, Phase 7 is hardening.
- **A3 Missing roles.** The briefing's Platform Super Admin, Department Head, Paralegal, Matter Manager, HR Manager and Auditor are not product roles. Matter Manager duties fall to Managing Partner; HR duties to Managing Partner and Organization Admin.

## Organizations and members

- **A4 First Organization.** An operator command creates the Organization and invites its first Organization Admin. There is no platform admin screen.
- **A5 Privileged roles.** Organization Admin and Managing Partner.
- **A6 Changing an Active member's role** to a privileged one needs the same second-person approval as an Invitation. If a sent Invitation is changed to a privileged role, its link is revoked and a new one is sent after approval; if already accepted, it stays Pending until approval and the invitee's acknowledgement.
- **A7 Only one eligible person.** An operator command acts as the second approver, so the requester never approves their own. It is recorded as an operator action.
- **A8** The last Active Organization Admin cannot be deactivated, demoted, suspended or revoked. A role change that removes a needed capability requires handover first.
- **A9 Accepted but not Active.** The inviter, an Organization Admin or a Managing Partner can cancel; the Membership becomes Deactivated. No second Invitation is allowed while one is Pending.
- **A10** Minimum profile: full name and phone number. Approval requests do not expire and can be cancelled.
- **A11 Blocking handover:** Responsible Lawyer of an unclosed Matter, open Tasks, upcoming events they are responsible for. After emergency revocation these go to a Managing Partner handover list with daily reminders.

## Permissions

- **A12** Admins customize the six built-in roles; no new roles. Explicit grants can be given to one Membership, optionally for one Matter. Permission keys are in DATA-MODEL.
- **A13** No one adds Matter access or a sensitive financial permission to themselves or their own role. Client role permissions can only be reduced. Changes apply on the next request.
- **A14 Sensitive financial operations:** approve invoices and credit notes, record and reverse payments, retainer movements. Finance Officers have them by default; a Managing Partner needs an explicit grant from an Organization Admin.
- **A15 Self-approval.** Invoices, credit notes, expenses, time entries and closure requests are approved by someone other than the preparer, submitter or requester. If nobody else is eligible, self-approval is allowed and flagged in the Audit log.

Default access:

| Role | Clients and intake | Matters and documents | Finance | Users and settings | Audit log |
|---|---|---|---|---|---|
| Organization Admin | none | none | tax rates, currency | full | view |
| Managing Partner | full, approves intake | all; assigns, approves closure | reports, approves expenses | invite, deactivate | view |
| Lawyer | own Matters' Client | assigned only | time, expenses, prepare and view invoices | invite Clients of own Matters | none |
| Intake Officer | register, conflict check | none | submit expenses by Matter number | invite Clients | none |
| Finance Officer | name and billing details | number, title, Client only; no documents | full operations and reports | none | none |
| Client | own requests | own Matters: published updates and Shared documents | own Approved invoices | none | none |

## Client, intake, conflicts

- **A16** A Client is a record (person or company), separate from any login. It may have zero or many portal contacts, and one person may be a contact for several Clients.
- **A17 How requests arrive.** An Applicant submits a public request form for that Organization, confirms their email and gets no account or access. Portal contacts submit in the portal. An Intake Officer can register for anyone. Membership stays invitation-only. The form is rate-limited. **Team to confirm:** Round 2 lets applicants submit but never says how.
- **A18 Intake states:** Submitted, Conflict Check, Awaiting Approval, then Accepted or Rejected; Withdrawn from any earlier state.
- **A19 Conflict check.** Each request lists parties (client, opposing, related). The system matches normalized names against Clients and Matter and intake parties in the same Organization. An Intake Officer records Clear or Potential conflict with notes. Matches show names and references only.
- **A20** A Managing Partner may accept despite a potential conflict only with a written reason. Rejected requests are kept for later conflict checks (privacy rules need research).

## Matters

- **A21** Numbered `LEX-MAT-YYYY-NNN` per Organization. States: Open, On Hold, Closed. Closed Matters are read-only, are not reopened and can then be archived. The Organization records its retention period; nothing is deleted automatically.
- **A22** On acceptance the Managing Partner assigns the Responsible Lawyer. The Managing Partner role includes Lawyer abilities, so a Managing Partner can be Responsible Lawyer.
- **A23** Managing Partners see all Matters. Others need assignment or an explicit grant for that Matter, which a Managing Partner or the Responsible Lawyer gives (this is how an Organization Admin can be authorized). Responsible Lawyers and Managing Partners manage the team. Only Lawyers and Managing Partners join a Matter team.
- **A24** The Responsible Lawyer requests closure; a Managing Partner approves. Open Tasks produce a warning.
- **A25** If the Responsible Lawyer is unavailable, a Managing Partner reassigns. Nobody else approves in their place.
- **A26** The Responsible Lawyer publishes Client Updates and approves sharing per Document version. A new version is not shared automatically. Sharing can be withdrawn.

## Work and documents

- **A27** A Matter workspace has folders, checklists, Tasks, events, Internal notes and a timeline. Tasks: To Do, In Progress, Done, Cancelled; priority Low, Medium, High, Urgent.
- **A28** Cases record title, court and case number. Events are Hearings (on a Case), meetings and deadlines; states Scheduled, Completed, Missed, Cancelled.
- **A29** Documents: PDF, DOCX, XLSX, PPTX, TXT, JPG, PNG up to 25 MB; evidence is a category. Search is by name, category and tags; content search comes with AI. Archive only, no permanent deletion. A document can be restricted to named people on the Matter, set by the Responsible Lawyer, who always has access, as do Managing Partners.
- **A30** Notifications are live in-app plus email: assignment, mention, event change, approval needed, published update, shared document. Reminders 7 days and 1 day before events and deadlines.
- **A31** Collaboration is comments and Internal notes, with mentions. No chat.

## Finance

- **A32** One currency per Organization, no exchange rates; it is locked once financial records exist.
- **A33** Tax is added on top of line prices, per line, rounded half-up to 2 decimals. The rate is copied onto the line. No rate means exempt. A changed rate is a new rate.
- **A34** Invoice: Draft, Submitted, Approved, Cancelled. Numbered at approval. Payment status is Unpaid, Partially paid or Paid; Overdue is derived.
- **A35** An Approved invoice with no payments can be cancelled and replaced; otherwise use a credit note. Payments, refunds and chargebacks are undone by reversal records. One Payment pays one Invoice; no overpayment. Reversals may be partial. DATA-MODEL has the balance formula and a worked example.
- **A36** One retainer account per Matter. Deductions pay Approved invoices of that Matter; balance never negative; refunds are recorded; no transfers.
- **A37** Time entry: Draft, Submitted, Approved, Rejected. With approval off, submitting approves. The Responsible Lawyer approves; a Managing Partner approves the Responsible Lawyer's own entries (A15 applies if there is no other). Hourly rate and billing model are set per Matter.
- **A38** Reports: revenue is Approved invoices less credit notes; collected is Payments less reversals; filter by month, quarter, year or custom range. Also workload (Matters and open Tasks per member).

## Security and technology

- **A39** Passwords at least 12 characters, stored with Argon2id. Reset link 1 hour, single-use; verification link 24 hours. Five failed logins lock for 15 minutes. No MFA.
- **A40** Server-side sessions: 8 hours idle, 7 days maximum, Membership state is checked on every request, so suspension or deactivation cuts off that Organization at once and leaves the person's other Organizations working.
- **A41** Modular monolith with the briefing's stack: Next.js, NestJS, TypeScript, Tailwind, shadcn/ui, PostgreSQL, Prisma, Redis, BullMQ, Socket.IO, S3-compatible storage, Swagger, Jest, Playwright, Docker, GitHub Actions.

## Needs a human (not blocking the schema)

- Bangladesh tax, trust-account (retainer), privacy, retention and professional rules. Nothing here is a compliance claim.
- The team's approval of this file.
