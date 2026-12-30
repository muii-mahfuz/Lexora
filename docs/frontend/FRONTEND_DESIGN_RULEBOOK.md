# Lexora frontend design rulebook

**Every matter in its place.** Dated 24 December 2026. Redesigned 26 December 2026, and again on 29 December 2026 around the next decision.

This is the entry document. The latest redesign brought the dark green shell, white sheets on a pale desk, the phone tab bar, and evidence beside the decision.

## How this design was made

The redesign of 29 December 2026 was made by Claude with the `ui-ux-pro-max` skill, at Md's request. Its UI and UX guidance was used for the review and the redesign, and its brand guidance for the logo, tagline and voice.

- The skill gave suggestions, not decisions. It proposed navy and gold with EB Garamond. We kept green, because the team had already dropped navy, and Anek, because EB Garamond has no Bangla.
- Use the skill for every screen change (ADR 0015): once to plan the screen, once to review it. Give it these documents first. Where its advice differs from them, these documents win.
- Do not let it generate colours or design files into the repo. `apps/web/app/globals.css` is the only source of tokens.

## Document map

| File | Answers |
|---|---|
| `FRONTEND_DESIGN_RULEBOOK.md` | Identity, principles, shell, roles, consistency rules, open questions |
| `BRAND.md` | Name, logo, tagline, voice, and when the firm's name leads |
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
| Tagline "The Intelligence Behind Legal Operations" | No AI in the first release | Uses "Every matter in its place" |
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
| Evidence on the left, action on the right | A person should see the facts while deciding |
| Say what waits for this person | The next decision is the reason they opened the app |
| Colour means action or status | Decorative colour hides the signals that matter |
| One action, one name | "Publish update" leads to "Update published", so users trust the result |
| Permission shapes the interface; the server enforces it | A hidden button is convenience, not security |

## Identity

**A law firm's case file.** The Matter number sits on a file tab, a Matter page is an open folder, and every request visibly travels one path: Registered, Conflict check, Decision, Matter opened. When a request is accepted, the number is stamped. Everything around these stays quiet.

Dark bottle green shell, white sheets on a pale desk, green for action, marigold for what waits, Anek in both scripts. No gradients, pictures of gavels or scales, glass effects or decorative charts.

## Application shell

```text
+------------------+-----------------------------------------------+
| Lexora        [<]| Intake >                                      |
| [ Search    ^K ] | Page title                    [Main action]   |
|                  |                                               |
| Overview         | +-----------------------------+ +-----------+ |
| Intake       (3) | | White sheet: what is known  | | Sheet:    | |
| Matters          | |                             | | what to do| |
| Clients          | +-----------------------------+ +-----------+ |
| People       (1) |                                               |
|                  |                                               |
| Firm           v |                                               |
| Name, role     v |                                               |
+------------------+-----------------------------------------------+
  240 px (72 collapsed)
```

### Sidebar

Top: logo, search and notifications. Bottom: firm switcher, then the account menu with theme and sign out. Each item has an icon; collapsed items show a tooltip. The collapse choice is saved per browser. From 768 to 1023 px the sidebar is always collapsed.

A marigold number beside an item counts what waits for this person, from `lib/waiting.ts`. The Overview list and the request pager use the same function, so the numbers always agree.

### Phone

Below 768 px there is no sidebar. A green bar on top has the logo, firm name, notifications, search and account. The sections sit in a tab bar at the bottom, within reach of a thumb. It holds five places at most. A person with more sections sees the first four and "More", which opens the rest, carries their waiting count and is marked while one of them is open.

The table below is the full plan. Build only sections that have a backend; do not add placeholder pages.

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

### Search

Opens from the sidebar, the phone bar or `Ctrl/⌘ K`. It finds Matters, clients, intake requests, pages and actions the person may use. No content search before the AI phase.

### Workspace

Page padding 32 px desktop, 24 px tablet, 16 px mobile. Content up to 1320 px wide; reading text up to 70 characters. Page header: title, one line of context, main action on the right, then tabs and search.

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
| Editor surface | White `sheet` | Green `tint`, under a dark green `side` banner with the eye icon and "Visible to" with the Client's name |
| Commit button | "Save note" | "Publish to client", then confirm |

The label, icon and banner carry the meaning; the colour only supports them. Do not use marigold, amber or red here, because those say that something waits or went wrong.

Never place a toggle that turns a note into an update. They are separate objects.

## Consistency rules

| Thing | Rule |
|---|---|
| Colour, type, radius, shadow | Tokens only, see `DESIGN_TOKENS.md` |
| Icons | Lucide; 16 in buttons and menus, 18 in navigation |
| Panel or page | Panel to glance or fill a short form; page for anything with its own work or link |
| Filters and open panels | Kept in the address, so Back and shared links work |
| Risky actions | Always confirmed, always in a menu or dialog, never a bare button in a table |
| Empty state | Why it is empty and one next step |
| Status and timing | One shared map, one motion table |

## Open questions

Do not answer these in code. Raise them with Md.

1. Settled: a Managing Partner can invite any staff role except Organization Admin and Managing Partner. The API already works this way.
2. Who can put a Matter On Hold?
3. Who prepares credit notes, and who sets a Matter's billing model and rate?
4. Saved views have no data model. Proposed: keep them per browser for now.
5. Global search needs a permission-filtered search API that is not yet specified.
6. Settled for notes: plain text with mentions (ADR 0015). Client updates are still open.
7. Should the client portal ever show deadlines or messages? Today it does not.
8. Is Bangla interface text needed? This package assumes English, with Bangla names supported.
