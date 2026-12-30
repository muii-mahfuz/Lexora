# Data model

Logical model for release 1. AI-phase tables are left for Phase 6.

## Conventions

- Tenant tables carry `organization_id`, and foreign keys between them include it. `identity`, `auth_token`, `session` and `organization` do not; in `audit_log` it is nullable.
- UUID keys, `created_at`, `updated_at`. Money is `decimal(14,2)` in the Organization currency. Times are UTC.
- Business records are never hard-deleted.
- `?` marks a nullable column.
- The database itself refuses changes to rows marked immutable, and links between records of different Matters or firms.
- `folder`, `client_update`, `document_share`, `reminder_sent` and the Finance tables are planned, not built.

## Identity and access

| Table | Key fields | Rules |
|---|---|---|
| identity | email, password_hash, full_name, phone, email_verified_at, pending_email?, failed_logins, locked_until? | email unique, lower-cased and trimmed |
| auth_token | identity_id?, intake_request_id?, purpose (verify, reset, email_change, intake_verify), token_hash, expires_at, used_at? | |
| session | identity_id, expires_at, last_seen_at, revoked_at? | global login; see Access check |
| organization | name, currency, time_entry_enabled, time_approval_required, retention_years? | |
| membership | identity_id?, email_normalized, role, state, activated_at? | identity set at acceptance; unique (organization, email_normalized); rejoining reuses the row, history in audit_log |
| role_permission | role, permission, allowed | overrides of defaults |
| permission_grant | membership_id, permission, matter_id?, granted_by, revoked_by?, revoked_at? | matter_id scopes the grant |
| invitation | membership_id, email_normalized, proposed_role, client_id?, matter_id?, token_hash?, expires_at?, status, inviter_id?, owner_id?, by_operator, role_ack_required | one row in awaiting_approval or sent per (organization, email) |
| role_approval | membership_id, invitation_id?, role, requester_id?, approver_id?, by_operator, decision, reason?, decided_at? | approver differs from requester |

**Access check, on every request:** valid session, Membership in that Organization is Active, permission held, and Matter or document access. Suspending one Membership does not end the person's access to other Organizations.

## Clients and intake

| Table | Key fields | Rules |
|---|---|---|
| client | type (person, company), name, name_normalized, email?, phone?, address?, status (prospective, active) | |
| client_contact | client_id, membership_id | membership role is Client |
| intake_request | client_id?, applicant_name, applicant_email, applicant_phone?, summary, source (public_form, portal, staff), email_verified_at?, state, submitted_by?, conflict_result?, conflict_notes?, checked_by?, decided_by?, decision_reason? | client_id set before acceptance |
| party | intake_request_id?, matter_id?, name, name_normalized, kind (client, opposing, related) | used by conflict check |

## Matters and work

| Table | Key fields | Rules |
|---|---|---|
| matter | number, title, client_id, intake_request_id, responsible_lawyer_id, state, billing_model, hourly_rate?, fixed_fee?, closure_requested_by?, closure_requested_at?, closure_reason?, closure_approved_by?, closed_at?, archived_at? | number unique per organization |
| matter_member | matter_id, membership_id, removed_at? | |
| case | matter_id, creator_id, title, court, case_number, status | |
| event | matter_id, case_id?, creator_id, kind (hearing, meeting, deadline), title, starts_at, status | hearing requires case_id; the case is in the same Matter |
| event_responsible | event_id, membership_id, removed_at? | one or more per event |
| task | matter_id, title, assignee_id, creator_id, due_at, status, priority, completed_at? | completed_at counts only while the status is done; a reopened task keeps the old time for an undo |
| checklist_item | matter_id, task_id?, position, text, done | the task is in the same Matter |
| comment | matter_id, task_id?, author_id, body | Internal note; never client-visible; immutable; the task is in the same Matter |
| comment_mention | comment_id, membership_id | who a note mentions; immutable |
| client_update | matter_id, author_id, body, state, published_by?, published_at? | |
| folder | matter_id, parent_id?, name | |
| document | matter_id, creator_id, folder_id?, name, category, tags, restricted, archived_at? | folder_id is not in the database yet |
| document_access | document_id, membership_id, removed_at? | who may open a restricted document |
| document_version | document_id, number, file_key, size, mime, uploaded_by | immutable; 1 byte to 25 MB |
| document_share | version_id, approved_by, shared_at, withdrawn_at? | approver is the Responsible Lawyer |
| notification | membership_id, matter_id, type, target_type, target_id, read_at?, emailed_at? | IDs only; emailed_at is not in the database yet |
| reminder_sent | target_type, target_id, offset_days, membership_id, sent_at | unique on all but sent_at |

A Matter timeline is built from its cases, events, Tasks, document versions, Client Updates and notes, for people with Matter access. It is not read from the Audit log.

## Finance

| Table | Key fields | Rules |
|---|---|---|
| tax_rate | name, percent, active | never edited, only deactivated |
| time_entry | matter_id, membership_id, date, minutes, description, status, approved_by? | |
| expense | matter_id, amount, category, date, description, submitted_by, status, approved_by? | |
| invoice | number?, client_id, matter_id, due_date, state, subtotal, tax, total, prepared_by, approved_by?, replaces_id? | frozen once Approved |
| invoice_line | invoice_id, description, quantity, unit_price, tax_rate_id?, tax_percent, amount, tax, time_entry_id?, expense_id? | billed once across non-cancelled invoices |
| credit_note | invoice_id, state, subtotal, tax, total, reason, prepared_by, approved_by? | approved total of all notes ≤ invoice total |
| payment | invoice_id, amount, method, reference, date, recorded_by, reverses_id? | reversal is a negative row, full or partial, never more than the original |
| retainer_account | matter_id | one per matter |
| retainer_entry | account_id, kind (deposit, deduction, refund, reversal), amount, payment_id?, reverses_id?, recorded_by | balance never negative; reversing a retainer payment restores it |

**Outstanding** = invoice total − approved credit notes − net payments. Paid when ≤ 0, Unpaid when net payments are 0 and it is above 0, otherwise Partially paid. A negative value is refunded by a payment reversal.

Worked example for tests: line 3 × 33.35 = 100.05; tax 7.5% = 7.50375 → 7.50; total 107.55. Pay 50.00: outstanding 57.55. Credit 100.00 + 7.50 tax = 107.50: outstanding −49.95, refund 49.95: outstanding 0.00.

## Audit

`audit_log`: organization_id?, actor_id?, action, target_type, target_id, metadata, at. Insert-only at the database level. Holds identifiers, not Matter content. Organization Admins and Managing Partners see their Organization's rows.

## Status values

| Field | Values |
|---|---|
| membership.state | invited, pending, active, suspended, deactivated |
| invitation.status | awaiting_approval, sent, accepted, rejected, expired, revoked, replaced |
| role_approval.decision | requested, approved, rejected, voided, cancelled |
| intake_request.state | submitted, conflict_check, awaiting_approval, accepted, rejected, withdrawn |
| matter.state | open, on_hold, closed |
| case.status | active, closed |
| event.status | scheduled, completed, missed, cancelled |
| task.status / priority | todo, in_progress, done, cancelled / low, medium, high, urgent |
| document.category | pleading, evidence, agreement, correspondence, court_order, other |
| notification.type | matter_assigned, task_assigned, event_assigned, event_changed, mentioned |
| notification.target_type | matter, task, event, comment |
| client_update.state | draft, published |
| time_entry, expense, credit_note status | draft, submitted, approved, rejected |
| invoice.state | draft, submitted, approved, cancelled (rejection returns to draft) |

## Permission keys and defaults

OA Organization Admin, MP Managing Partner, LW Lawyer, IO Intake Officer, FO Finance Officer, CL Client. Matter-content keys apply only to Matters the person can access.

| Key | Default roles |
|---|---|
| org.settings, role.manage, role.assign | OA |
| tax.configure | OA |
| invite.internal, invitation.manage, member.offboard | OA, MP |
| invite.client | OA, MP, IO, LW (own Matters) |
| role.approve_privileged | OA, MP |
| audit.view | OA, MP |
| client.manage | MP, IO; LW reads own Matters' Clients; FO reads name and billing details |
| intake.register, intake.conflict_check | MP, IO |
| intake.decide, matter.view_all, matter.assign, matter.approve_closure | MP |
| matter.work (notes, Tasks, events, documents) | MP, LW |
| matter.publish, document.share | the Matter's Responsible Lawyer |
| time.submit | MP, LW |
| expense.submit | OA, MP, LW, IO, FO |
| expense.approve | MP |
| invoice.prepare | MP, LW (own Matters) |
| invoice.approve, payment.record, retainer.manage | FO; MP only by grant |
| report.financial | MP, FO |
| report.operational | MP |
| portal.access | CL |

Holders of expense.submit without Matter access pick a Matter by number and title only.
