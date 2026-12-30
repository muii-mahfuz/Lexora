# ADR 0015: 50% update, scope and choices

**Status:** Accepted
**Date:** 2026-12-30
**Scope:** The update after the 30% milestone. It turns an opened Matter into a place where lawyers work: documents, court dates, tasks, notes and notifications.

Md, who runs the project, asked Claude to make the open choices and to build the update. This record holds those choices. Where it differs from ADR 0014 or an unapproved answer in `GRILL-ANSWERS.md`, this record wins.

## 1. Who does what

- There is no team split any more. Claude builds, tests and opens pull requests. Md tries the app and merges.
- CI and a separate Claude code review check each pull request before Md merges it. This replaces the four owners and the review circle.
- Work branches start from `main` and return to `main`. `main` must run after every merge.

## 2. Phases

| Phase | Result |
|---|---|
| 1. Foundation | File storage, one access guard, the new tables, a Matter page ready for tabs |
| 2. Core work | Tasks, court dates, documents and notes. Md can run and use all four |
| 3. Connect and protect | Restricted documents, notifications, mentions, timeline, Calendar, My tasks, Overview |
| 4. Finish | Access tests, screen checks, the full demo as a browser test |

Work pauses after Phase 2 so that Md can try it.

**Left for later:** folders, month calendar, reminders, email, live push, Matter closing, On Hold and handover, client portal and document sharing, finance, reports, AI, public request form, withdrawing a request, password reset, custom permissions, the audit log screen.

## 3. Choices

| Topic | Choice |
|---|---|
| Grill answers | A21 to A31 are adopted, except for what section 2 leaves for later |
| File storage | An S3-compatible store, reached only through the standard S3 interface. SeaweedFS in Docker for development, because the MinIO community project was archived in April 2026 |
| New libraries | `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`, in the API only |
| Notes | Plain text with mentions. A saved note is not edited; a correcting note is added |
| Tasks and events | Anyone on the Matter team, and Managing Partners, may change them |
| Archiving a document | The Responsible Lawyer or a Managing Partner. The same people can restore it. An archived document can be read but not changed |
| Restricting a document | Only the Responsible Lawyer. They and Managing Partners always keep access. Others may be chosen from the Matter team |
| Notifications | In the app only, looked up every 30 seconds. They hold IDs, so a person who lost access sees nothing |
| Timeline | Built from the records themselves, not from the audit log |
| Calendar | A list of thirty days on every screen size. No calendar library is needed until there is a month view |
| Phone tab bar | Five places at most. The fifth is "More" when a person has more sections |
| On Hold Matters | Work may go on. Only Closed is read-only |
| "Due today" | Worked out in Asia/Dhaka for every firm. Times are still stored in UTC |
| Matter team | Managing Partners can lead or join a Matter (A22, A23) |
| Screens | Every change to a screen is planned and reviewed with the `ui-ux-pro-max` skill. `docs/frontend/` wins where they differ |

## 4. Access

- One guard answers every firm request: session, Active membership, permission, Matter access, then document access. Controllers do not build their own.
- Routes that change a Matter say so. The guard refuses them with 409 `MATTER_CLOSED` when the Matter is Closed.
- Each write checks the state again inside its own transaction, because a Matter can close between the check and the write.
- Restricted documents must not be named in lists, search, the timeline or notifications to people who may not open them.

## 5. Files

- The browser sends and fetches files through short-lived signed links, issued only after an access check. The API never hands out storage credentials.
- A file counts as uploaded only after the server has checked its real size and type.
- Object keys are random and contain no names. The storage bucket is private.
