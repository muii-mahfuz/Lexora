# Design tokens

Companion to `FRONTEND_DESIGN_RULEBOOK.md`. Components use semantic tokens only, never raw values, so themes change in one place.

## Colour scale

| Neutral | Value | Blue | Value |
|---|---|---|---|
| 0 | #FFFFFF | 50 | #EAF0F9 |
| 50 | #F4F6F9 | 200 | #B9CAE8 |
| 100 | #EEF1F5 | 400 | #8FB0E8 |
| 200 | #E3E8EF | 600 | #3F64A3 |
| 500 | #7E899A | 700 | #335389 |
| 600 | #566274 | 800 | #2A436E |
| 800 | #202938 | navy 900 | #17243A |

## Semantic colours

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `nav` | #17243A | #0C1322 | Sidebar |
| `nav-text` | #C9D3E3 | #C9D3E3 | Sidebar text |
| `nav-active` | #26385A | #1E2B45 | Active item fill |
| `bg` | #F4F6F9 | #111827 | App background |
| `surface` | #FFFFFF | #1A2333 | Cards, tables, inputs |
| `surface-sunken` | #EEF1F5 | #151D2C | Table header, hover, skeleton |
| `text` | #202938 | #E6EAF2 | Primary text |
| `text-muted` | #566274 | #A7B1C2 | Metadata, helper text |
| `border` | #E3E8EF | #2C374B | Decorative dividers |
| `border-control` | #7E899A | #77849A | Inputs, checkboxes (3:1) |
| `primary` | #3F64A3 | #8FB0E8 | Buttons, links |
| `primary-hover` | #335389 | #A9C2EE | Hover |
| `primary-active` | #2A436E | #BED1F3 | Pressed |
| `on-primary` | #FFFFFF | #111827 | Text on primary |
| `primary-tint` | #EAF0F9 | #22304A | Selected row, client-visible surface |
| `focus` | #3F64A3 | #8FB0E8 | 2 px ring, 2 px offset |
| `success` / tint | #1C6E57 / #E5F3EE | #6FCDAF / #17322B | Approved, accepted, paid, clear |
| `warning` / tint | #85560A / #FCF1DC | #E8B45C / #362A14 | Pending, on hold, potential conflict |
| `warning-accent` | #D99A32 | #E8B45C | Icons and bars only; never light-theme text |
| `danger` / tint | #B0332F / #FBEAE9 | #F28B87 / #3A1F1F | Errors, overdue, destructive |
| `info` / tint | #335389 / #EAF0F9 | #8FB0E8 / #22304A | Submitted, in progress |
| `neutral` / tint | #566274 / #EEF1F5 | #A7B1C2 / #252F42 | Draft, closed, cancelled |
| `disabled-bg` / text | #EEF1F5 / #7E899A | #222B3C / #77849A | Disabled controls |
| `overlay` | navy at 40% | black at 60% | Behind dialogs |

Destructive button: white on #B0332F in light; #111827 on #F28B87 in dark.

**Adjustments to the suggested palette.** White on #5278B8 is 4.43:1, below 4.5, so primary is #3F64A3 (5.89). Amber #D99A32 is 2.44 and red #D9534F 3.96 on white, so text uses darker shades.

**Theme strategy.** Ship light first. Define dark values now as CSS variables, and enable the switch after every screen is checked in dark. Default then follows the system, with a manual override.

## Status map

| Record | success | info | warning | danger | neutral |
|---|---|---|---|---|---|
| Membership | Active | Invited | Pending, Suspended | | Deactivated |
| Invitation | Accepted | Sent | Awaiting approval | Rejected, Revoked | Expired, Replaced |
| Intake | Accepted | Submitted | Conflict check, Awaiting approval | Rejected | Withdrawn |
| Matter | Open | | On Hold | | Closed |
| Task | Done | In Progress | | | To Do, Cancelled |
| Event | Completed | Scheduled | | Missed | Cancelled |
| Invoice | Approved | Submitted | | | Draft, Cancelled |
| Payment status | Paid | | Partially paid | Overdue (derived) | Unpaid |
| Time, expense, credit note | Approved | Submitted | | Rejected | Draft |

Task priority: Urgent (danger, double chevron), High (warning, chevron up), Medium (info, equals), Low (neutral, chevron down). Always with text or an accessible name.

## Typography

Inter, then Noto Sans Bengali, then `system-ui, sans-serif`. Why: Inter stays clear at small sizes and has tabular figures; the fallback renders Bangla names. Self-host with `next/font`.

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 30 / 38 | 600 | Sign-in heading, key figures |
| `h1` | 24 / 32 | 600 | Page title (20 / 28 on mobile) |
| `h2` | 18 / 26 | 600 | Section title |
| `h3` | 15 / 22 | 600 | Card and group title |
| `body` | 14 / 22 | 400 | Default, tables (16 for mobile inputs) |
| `body-strong` | 14 / 22 | 600 | Record names |
| `label` | 13 / 18 | 500 | Form labels, table headers |
| `button` | 14 / 20 | 500 | Buttons, tabs |
| `meta` | 12 / 18 | 400 | Timestamps, helper text, badges |

Weights 400, 500, 600 only. Letter spacing 0, except -0.01em from 24 px up. No all-caps labels. Money, dates and references use `tabular-nums`; money aligns right.

## Space, size, shape, depth

| Group | Values |
|---|---|
| Space | 4, 8, 12, 16, 24, 32, 48 |
| Radius | `sm` 6, `md` 8, `lg` 12, `full` |
| Shadow 1 | `0 4px 12px rgb(23 36 58 / 0.12)` |
| Shadow 2 | `0 16px 40px rgb(23 36 58 / 0.20)` |
| Control height | 28 small, 36 default, 44 large and touch |
| Shell | top 56; side 248 / 64; side panel 400 |
| Widths | form 640, reading 720, page 1440 |
| Layers | sticky 10, drawer 30, dialog 40, popover 50, toast 60 |

## Breakpoints

| Name | Range |
|---|---|
| mobile | 0 to 767 |
| tablet | 768 to 1023 |
| laptop | 1024 to 1439 |
| desktop | 1440 and up |

## Motion

| Token | Value |
|---|---|
| `dur-fast` | 120 ms |
| `dur-base` | 200 ms |
| `dur-panel` | 300 ms |
| `dur-dialog` | 240 ms |
| `dur-exit` | 160 ms |
| `dur-page` | 220 ms |
| `ease-standard` | cubic-bezier(0.2, 0, 0, 1) |
| `ease-enter` | cubic-bezier(0, 0, 0, 1) |
| `ease-exit` | cubic-bezier(0.3, 0, 1, 1) |

## Formats

Dates `24 Dec 2026`; with time `24 Dec 2026, 15:30`, Asia/Dhaka, stored UTC. Relative time only under 7 days, with the full date on hover and focus. Money uses the firm's currency code and two decimals.
