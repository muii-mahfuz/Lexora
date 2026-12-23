# The Invitation is the authorization to join

People join only by invitation. Once the invitee verifies their email and completes the minimum profile (full name and required contact information), the Membership activates automatically with no second admin approval.

## Consequences

**Who may invite**
- Internal members: Organization Admin and Managing Partner by default.
- Clients: Organization Admin, Managing Partner, Intake Officer, and a Lawyer assigned to the Client's Matter (only for that Matter).
- Organization Admins can delegate invitation permissions.
- An inviter assigns only roles they are authorized to assign.

**Link and lifetime**
- Expires after 72 hours. Single-use, bound to the invited email, invalid after expiry, revocation or replacement.
- Resending an expired Invitation issues a new 72-hour link and invalidates the old one.
- The original inviter, an Organization Admin or a Managing Partner can revoke before acceptance.
- One Active invitation per email per Organization. Matching trims whitespace and ignores case.

**Changes while pending**
- An authorized administrator can change the Proposed role; the invitee is shown the change.
- A change after acceptance needs the invitee's explicit acknowledgement before activation.
- Activation uses the latest authorized role.
- Ownership can move to any user with delegated invitation-management permission; the original inviter stays on record.

**Audit history:** creator, role changes, ownership changes, revocation, resend or replacement, acceptance, expiry, final activated role.

**Access:** states are Invited, Pending, Active, Suspended, Deactivated; only Active has access. A Deactivated person rejoins only through a new Invitation, and old access is not restored.
