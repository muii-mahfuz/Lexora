# One global Identity, separate Memberships per Organization

Many independent firms share one platform with strict data isolation. A person has one Identity with a platform-unique email, and a separate Membership in each firm, rather than one account per firm. Clients use the same model.

## Consequences

- Role, permissions, Matter assignments, state and data access are independent per Organization. Switching context never exposes another firm's data.
- Inviting an existing email attaches to that Identity; a new invitee registers an Identity first. No duplicate Identities.
- Login is email and password. Password reset uses a time-limited link to the verified email.
- A global email change takes effect only after the new address is verified, and keeps all Memberships and history.
- MFA is not required in the current scope. This is a scope choice, not a claim that production does not need it.
