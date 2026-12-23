# Lexora

A legal operations platform for law firms: who belongs to a firm, the legal work they do for Clients, and the money around it. Decisions live in `docs/adr/`; proposed answers in `GRILL-ANSWERS.md`.

## Language

### Organizations and people

**Organization**:
An independent law firm using Lexora, isolated from every other.
_Avoid_: Tenant, company, workspace

**Identity**:
The one platform-wide account of a person, known by a unique email address.
_Avoid_: User account, profile

**Membership**:
The relationship between an **Identity** and one **Organization**, carrying one **Organization role**, its own state, permissions and **Matter** assignments.
_Avoid_: Account

**Organization context**:
The **Organization** a person is currently working in.

**Organization role**:
The single role a **Membership** holds.
_Avoid_: User type

**Organization Admin**:
The **Organization role** that manages users, roles, settings and configuration. It does not by itself open **Matter** content.
_Avoid_: Super admin

**Managing Partner**:
The senior **Organization role** that approves **Intake Requests** and **Expenses** and sees firm-wide financial reports.
_Avoid_: Head of Legal

**Lawyer**:
The **Organization role** of a legal professional who works on **Matters**.
_Avoid_: Legal Counsel

**Intake Officer**:
The **Organization role** that registers **Intake Requests** for **Applicants**.

**Finance Officer**:
The **Organization role** that records **Payments** and, when authorized, approves **Invoices**.

**Client**:
The person or company a **Matter** is for. It exists with or without a login.
_Avoid_: Customer

**Client contact**:
A person with a Client-role **Membership** linked to a **Client**.

**Party**:
A name involved in an **Intake Request** or **Matter**, checked for conflicts.

**Applicant**:
A person asking a firm for legal services who has not yet been accepted.

**Permission**:
An allowance to perform an action, given by default through an **Organization role** or granted explicitly.

### Membership lifecycle

**Invitation**:
An emailed offer, from an authorized member, to join an **Organization** in a **Proposed role**.

**Active invitation**:
An **Invitation** not yet accepted, revoked, expired or replaced.

**Proposed role**:
The **Organization role** an invitee will hold if their **Membership** becomes **Active**.

**Invitation owner**:
The person currently responsible for managing a pending **Invitation**. May differ from the original inviter.

**Privileged role**:
An **Organization role** with elevated authority, namely **Organization Admin** or **Managing Partner**, that needs approval to assign.

**Invited / Pending / Active**:
The states of a joining **Membership**: invitation sent, invitation accepted but setup incomplete, and fully joined. Only **Active** gives access.

**Suspended**:
A **Membership** temporarily and reversibly blocked in one **Organization**.

**Deactivated**:
A **Membership** that has ended. Returning needs a new **Invitation**.

**Offboarding**:
Ending a **Membership**, including handing over active **Matter** responsibilities.

**Emergency access revocation**:
Removing a member's access at once, before their handover is complete.

### Legal work

**Intake Request**:
A request for legal services that may become a **Matter**.
_Avoid_: Lead, enquiry

**Conflict check**:
The required review for conflicts of interest before an **Intake Request** can be accepted.

**Matter**:
The central record of legal work for exactly one **Client**.
_Avoid_: File, project

**Case**:
A legal proceeding within a **Matter**. A **Matter** may have none.
_Avoid_: Using "case" to mean **Matter**

**Responsible Lawyer**:
The one **Lawyer** accountable for a **Matter**.

**Matter team**:
Everyone else assigned to a **Matter**.

**Task**:
A unit of work within a **Matter**, given to an assignee.

**Hearing**:
A scheduled proceeding belonging to a **Case**.

**General deadline**:
A deadline belonging directly to a **Matter** rather than to a **Case**.

**Matter closure**:
The approved end of a **Matter**, with a reason and date.

### Documents and client communication

**Document version**:
One preserved state of a document.

**Shared document**:
A **Document version** deliberately made available to the **Client**.

**Internal note**:
Matter discussion that the **Client** never sees.

**Client Update**:
A message written for a **Client**, visible only once **published**.

**Client Portal**:
The area where a **Client** sees their **Matters**, published **Client Updates** and **Shared documents**, and submits requests.

### Finance

**Billing model**:
How work is charged: hourly, fixed-fee, retainer-based or expense-based.

**Time entry**:
A record of time spent on a **Matter**.

**Invoice**:
A bill to a **Client** for one **Matter**.

**Approved invoice**:
An **Invoice** that can no longer be changed, only corrected.

**Credit note**:
A record that corrects an **Approved invoice** without altering it.

**Payment**:
Money recorded as received, in full or in part.

**Retainer account**:
The record of money deposited in advance, deductions from it and the remaining balance.

**Expense**:
A **Matter**-related cost submitted for approval.

**Default currency**:
The currency an **Organization** invoices in.

**Tax rate**:
A rate an **Organization** configures and applies to **Invoice** lines.

### Governance

**Audit log**:
The append-only history of security and business activity.
_Avoid_: Activity feed
