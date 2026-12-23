# Lexora frontend design rulebook

**The Intelligence Behind Legal Operations.** Dated 24 December 2026. Status: proposed, awaiting team approval.

This is the entry document. It replaces the earlier one-page front-end rulebook, including its colours (green primary) and font (IBM Plex Sans).

## Document map

| File | Answers |
|---|---|
| `FRONTEND_DESIGN_RULEBOOK.md` | Identity, principles, shell, roles, consistency rules, open questions |
| `DESIGN_TOKENS.md` | Every colour, type, space, radius, shadow, breakpoint and motion value |
| `COMPONENT_GUIDELINES.md` | Each reusable component |
| `MOTION_AND_INTERACTION_GUIDELINES.md` | Hover, transitions, feedback, reduced motion |
| `PAGE_DESIGN_SPECIFICATIONS.md` | Each screen |
| `RESPONSIVE_AND_ACCESSIBILITY_GUIDELINES.md` | Breakpoints and WCAG 2.2 AA |
| `FRONTEND_IMPLEMENTATION_GUIDELINES.md` | Stack mapping, folders, data, review |

**Order of authority:** project decisions (ADRs, grill answers, data model), then this package. If they disagree, the decisions win; fix this package.

## Where the design brief and project decisions differ

| Brief says | Project decision | This package does |
|---|---|---|
| Law firms and corporate legal departments | Law firms only, Bangladesh first (ADR 0001) | Designs for law firms |
| Tagline "Legal Operation" | Briefing: "Legal Operations" | Uses "Operations" |
| Contacts as a main section | Contacts are Client portal contacts | Puts contacts inside the Client profile |
| Internal and external messaging | Comments, internal notes, mentions and published updates; no chat (A31) | No messaging inbox |
| Registration | Joining is by invitation only (ADR 0005) | No sign-up page |
| Client sees deadlines and communicates | Client sees own Matters, published updates, Shared documents, Approved invoices; submits requests | Omits client deadlines and messaging |
| Performance analytics | Financial and workload reports (A38) | Specifies only those |
| No mention of intake | Intake and conflict check are central (A17 to A20) | Adds Intake and the public request form |

## Principles

| Rule | Why |
|---|---|
| The record comes first: name, reference, status, then actions | Lawyers scan for identity before acting; mistakes on the wrong Matter are costly |
| The Matter is always visible inside its workspace | Prevents filing a document or note on the wrong Matter |
| Internal and client-visible are never styled alike | Accidental disclosure is the worst failure in this product |
| Density with order: compact tables, generous section gaps | Daily users need many rows without losing grouping |
| Colour means action or status | Decorative colour hides the signals that matter |
| One action, one name | "Publish update" leads to "Update published", so users trust the result |
| Permission shapes the interface; the server enforces it | A hidden button is convenience, not security |

## Identity

Calm navy frame, white working surface, muted blue for anything clickable. The signature element is the **Matter reference tab**: a small outlined tab with a heavier left edge holding `LEX-MAT-2026-001`. It appears wherever a Matter is named, so the eye learns one shape. Why: it is the one identifier every role shares.

No gradients, illustrations of gavels or scales, glass effects or decorative charts.

## Application shell

```text
+----------------+---------------------------------------------+
| Firm switcher  | Breadcrumbs        Search  + Create  🔔  ?  U |  56 px
+----------------+---------------------------------------------+
| Overview       | Page title                  [Primary action]|
| Intake         | Tabs or filters                             |
| Matters        |                                             |
| ...            | Content                        [Side panel] |
| Settings       |                                             |
+----------------+---------------------------------------------+
  248 px (64 collapsed)
```

### Sidebar

Navy, full height, scrolls on its own. Expanded 248 px, collapsed 64 px. Items are 40 px high with a 20 px icon, 12 px gap and 4 px between items. The active item has a lighter navy fill and a 3 px blue bar on the left, so it is not marked by colour alone. Collapsed items show tooltips after 300 ms. The collapse choice is remembered per browser. Width animates for 200 ms. Below 1024 px it becomes an overlay drawer.

Top: firm switcher (name, role in that firm). Switching clears cached data and opens that firm's Overview. Bottom: user name, profile, settings, help link.

| Item | Admin | Partner | Lawyer | Intake | Finance |
|---|---|---|---|---|---|
| Overview | ✓ | ✓ | ✓ | ✓ | ✓ |
| Intake | | ✓ | | ✓ | |
| Matters | by grant | ✓ | ✓ | | number, title, Client |
| Clients | | ✓ | ✓ | ✓ | billing details |
| Tasks, Calendar, Documents | by grant | ✓ | ✓ | | |
| Updates and notes | by grant | ✓ | ✓ | | |
| Billing and Finance | tax and currency | ✓ | ✓ | expenses | ✓ |
| Reports | | ✓ | | | financial |
| Administration | ✓ | members and audit | | | |

This table shows default roles. Build the menu from returned permissions, never from this table in code. Items a person cannot use are absent, not disabled. No group nests deeper than one level.

### Top bar

| Element | Behaviour |
|---|---|
| Breadcrumbs | Shown two or more levels deep; last item is not a link |
| Search | `Ctrl/⌘ K`. Matter reference and title, Client name, document name, category and tags, filtered by permission. No content search before the AI phase |
| Create | Menu of only what the person may create. No "New matter": Matters come from accepted intake |
| Notifications | Unread count, panel of latest items, "Mark all read"; each opens its record |
| Help | Static guide and contact link; no support ticketing |
| User | Profile, theme, log out |

### Workspace

Page padding 32 px desktop, 24 px tablet, 16 px mobile. Lists and tables use full width up to 1440 px; forms 640 px; reading text 720 px. Page header: title, one line of context, one primary action on the right, then tabs or filters. 24 px between sections.

## Role-aware rules

1. Read permissions from `GET /me` for the firm, and record-level abilities from each record. The second is a proposed API addition (`can: { edit, publish, share }`), because grants and Responsible Lawyer duties vary by Matter.
2. No permission for the feature: hide it. Permission but wrong state: show disabled with the reason ("Only the Responsible Lawyer can publish").
3. A 403 page says "You do not have access" and names no record.
4. Organization Admins see no Matter content without a grant. Do not show them Matter counts or titles in widgets.
5. Restricted documents never appear in lists, search, timelines or notifications for unlisted people.
6. Approval requests show requester, what changes, status and who may decide. Requesters see no Approve button on their own request. Where self-approval is allowed because nobody else is eligible, label it "Self-approval, recorded in audit log".

## Internal and client-visible

| | Internal | Client-visible |
|---|---|---|
| Label | "Internal" with lock icon | "Visible to client" with eye icon |
| Editor surface | White | Blue tint with a banner naming the Client |
| Commit button | "Save note" | "Publish to client", then confirm |

Never place a toggle that turns a note into an update. They are separate objects.

## Consistency rules

| Thing | Rule |
|---|---|
| Spacing | 4 px grid; steps 4, 8, 12, 16, 24, 32, 48 |
| Radius | 6 controls, 8 cards and tables, 12 dialogs, full for avatars and badges |
| Shadow | None on cards; level 1 menus, level 2 dialogs and drawers |
| Icons | Lucide; 16 in buttons and tables, 20 in navigation |
| Heights | Buttons and inputs 36 desktop, 44 touch |
| Tables | Rows 44 comfortable, 36 compact |
| Modals | 400 confirm, 560 form, 800 preview |
| Drawer or page | Drawer to glance or make a short edit; page for anything with its own tabs or link |
| Card or table | Table for comparing records; card for a summary or a Kanban item. No cards inside cards |
| Empty state | One sentence and at most one action |
| Status | Text badge with the shared status map |
| Timing | Motion tokens only |

## Open questions

Do not answer these in code. Raise them with the team.

1. Which non-privileged roles can a Managing Partner assign? `role.assign` defaults to Admin only.
2. Who can put a Matter On Hold?
3. Who prepares credit notes, and who sets a Matter's billing model and rate?
4. Saved views have no data model. Proposed: keep them per browser for now.
5. Global search needs a permission-filtered search API that is not yet specified.
6. Is rich text wanted? Note and update bodies are undefined; Tiptap would set a storage format.
7. Should the client portal ever show deadlines or messages? Today it does not.
8. Is Bangla interface text needed? This package assumes English, with Bangla names supported.
