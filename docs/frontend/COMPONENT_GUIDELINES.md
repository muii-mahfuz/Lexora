# Component guidelines

Values come from `DESIGN_TOKENS.md`; motion from `MOTION_AND_INTERACTION_GUIDELINES.md`.

## Defaults for every component

These apply unless an entry says otherwise. Why: one set of state rules stops each module inventing its own.

- **States:** default, hover (`dur-fast` colour change), pressed, focus (2 px `focus` ring, keyboard only), disabled (disabled tokens, reason shown nearby), loading.
- **Touch:** below 1024 px, targets are at least 44 px.
- **Reduced motion:** movement and scaling are removed; short fades stay.
- **Accessibility:** native element or Radix primitive, visible or programmatic name, keyboard operable.

Each entry gives Purpose, Look and size, Variants, States and hover, Motion, Responsive, Access, and Use.

## Navigation

### Sidebar
- **Purpose:** move between sections. **Look and size:** `nav` fill, 248/64 px, 40 px items. **Variants:** expanded, collapsed, drawer.
- **States:** hover `nav-active` at 60%; active has fill plus 3 px bar. **Motion:** width 200 ms; labels fade 120 ms.
- **Responsive:** drawer below 1024. **Access:** `nav` landmark, `aria-current="page"`, names kept when collapsed.
- **Use:** one level of grouping. Avoid counts on every item.

### Top bar
- **Purpose:** global actions. **Look:** 56 px, `surface`, bottom border, sticky. **Variants:** full, mobile (menu, search, notifications).
- **States:** defaults for icon buttons. **Motion:** none on scroll. **Responsive:** search becomes an icon below 768.
- **Access:** `header` landmark, skip link first. **Use:** no page actions here.

### Breadcrumbs
- **Purpose:** show position. **Look:** `meta`, chevrons, `text-muted`. **Variants:** full, collapsed with menu.
- **States:** links underline on hover. **Motion:** 120 ms fade on change. **Responsive:** mobile shows the parent only.
- **Access:** `nav aria-label="Breadcrumb"`. **Use:** not for pages one level deep.

### Tabs
- **Purpose:** switch views of one record. **Look:** 40 px, 2 px underline in `primary`. **Variants:** plain, with count.
- **States:** hover `surface-sunken`. **Motion:** underline slides 200 ms; panel fades. **Responsive:** scrolls sideways with edge fade, then a select if over 8 on mobile.
- **Access:** arrow keys; routed tabs are links with `aria-current`. **Use:** never for steps in a sequence.

### Pagination
- **Purpose:** page through results. **Look:** 32 px Previous and Next, result range. **Variants:** cursor-based only.
- **States:** disabled at ends. **Motion:** rows fade. **Responsive:** buttons 44 px. **Access:** name the range; announce updates.
- **Use:** no numbered pages (the API uses cursors) and no infinite scroll in tables.

## Actions

### Buttons
| Variant | Look | Use |
|---|---|---|
| Primary | `primary` fill | The one main action of a view |
| Secondary | White, `border-control` | Other actions |
| Ghost | Transparent | Toolbars, table rows |
| Destructive | `danger` fill | Confirm step of reject, revoke, suspend, cancel |

- **Purpose:** trigger an action. **Size:** 28, 36, 44; padding 12 or 16; radius 6. **States:** hover darkens; pressed `primary-active`; loading shows a 16 px spinner, keeps width and blocks repeats; success is a toast, plus a 1 s check for copy-style actions.
- **Motion:** 120 ms colour; pressed scale 0.98. **Responsive:** full width in mobile dialogs.
- **Access:** `button` for actions, `a` for navigation; loading sets `aria-busy`. **Use:** verb plus object. Never two primaries together.

### Icon button
- **Purpose:** compact, familiar action. **Look:** 32 or 36 square, ghost. **Variants:** ghost, outlined.
- **States:** background on hover. **Motion:** 120 ms. **Responsive:** 44. **Access:** `aria-label` and tooltip. **Use:** never for destructive actions without a label.

### Split button
- **Purpose:** a default action plus close alternatives ("Save draft" and "Save and submit"). **Look:** button with 32 px chevron segment. **Variants:** primary, secondary.
- **States:** segments hover separately. **Motion:** menu timing. **Responsive:** stacks into two buttons on mobile. **Access:** two buttons, separate names.
- **Use:** rarely; never hide publish or approve inside one.

### Dropdown action menu
- **Purpose:** record actions. **Look:** 200 to 280 px, 36 px items, shadow 1. **Variants:** actions, checkable.
- **States:** highlighted item `surface-sunken`; destructive in `danger`, last, after a divider. **Motion:** fade and 4 px rise, 120 ms.
- **Responsive:** bottom sheet on mobile. **Access:** Radix menu, arrows, Escape. **Use:** no nested submenus.

## Forms

### Field rules
Label above (never placeholder only), help below, error replaces help with icon and text. Mark optional fields, not required ones. One column; 16 px between fields. Validate on blur, then on change; submit focuses the first error and shows a summary if more than two. Keep typed values after a failed save. Warn before leaving unsaved changes.

| Control | Purpose and look | Variants and size | States, motion, responsive | Access and use |
|---|---|---|---|---|
| Text input | Short value; `border-control` | 36 / 44; prefix, suffix | Focus ring 120 ms; full width on mobile | `aria-describedby` for help and error |
| Textarea | Long text | Min 96 px, auto-grows to 320 | Character count near limit | Not for formatted documents |
| Select | One of 5 to 15 | 36; menu 280 max height | Menu fade; native-like sheet on mobile | 2 to 4 choices use radios |
| Multi-select | Several, with search | Chips, "+3" overflow | Chips fade; sheet on mobile | Each chip removable by keyboard |
| Date picker | One date; typed or picked | Input plus calendar popover | Month slides 200 ms; off under reduced motion | Typing always allowed; arrows move days |
| Date range | Report periods | Presets: month, quarter, year, custom | One month on mobile | Show both ends as text |
| Search input | Filter a list; icon, clear button | 36; debounce 300 ms | Spinner inside field | `type="search"`; say result count |
| Checkbox | Independent choices | 16 box, 36 row; indeterminate | Check 120 ms | Label is clickable |
| Radio | One of few | 16; vertical | Dot 120 ms | `fieldset` and `legend` |
| Toggle | Immediate on/off setting | 36 × 20 | Thumb 120 ms | Never inside a form that needs Save; never for visibility to client |
| File upload | Documents and versions | Drop zone 120 px plus button | Progress bar per file; button only on mobile | State types and 25 MB limit before selection; announce completion |
| Validation message | Explain and fix | `meta`, `danger`, icon | Fades 120 ms, no shake | "Enter a due date", not "Invalid" |

## Data display

### Data table
- **Purpose:** compare records. **Look:** sunken header, 44 or 36 px rows, row dividers only. **Variants:** comfortable, compact, selectable.
- **States:** row hover sunken; selected `primary-tint`; sort arrow on header. **Motion:** 120 ms hover; rows fade on new data, no reordering animation.
- **Responsive:** tablet hides low-priority columns; mobile becomes a list with title, status, date. **Access:** real `table`, `aria-sort`, the name cell is the link.
- **Use:** filters above, saved in the URL (never client names in it). No bulk approve.

### Badges and indicators
| Component | Look and size | Behaviour | Access and use |
|---|---|---|---|
| Status badge | 22 px, tint and text | Static; 120 ms colour on change | Text always; shared map only |
| Priority | 16 px icon and word | Static | Differ by shape, not colour alone |
| Avatar group | 24 or 32, overlap 6, max 4 plus count | Tooltip on focus and hover | Names listed; initials fallback |
| Tooltip | Navy, `meta`, max 240 | 300 ms delay, 120 ms fade; none on touch | Never the only source of information |
| Progress | 6 px bar or steps | 200 ms width | `progressbar` with value text |

### Card and statistics card
- **Purpose:** group a summary. **Look:** `surface`, border, radius 8, padding 16. **Variants:** plain, clickable, statistic (label, figure, period).
- **States:** clickable cards change border to `primary`; no lift. **Motion:** 120 ms. **Responsive:** 4, 2, 1 columns.
- **Access:** one link covering the card. **Use:** a statistic must link to the list behind it. No invented trend arrows.

### Activity timeline
- **Purpose:** Matter history from events, Tasks, document versions, updates and notes. **Look:** 2 px line, 16 px icons, grouped by day.
- **Variants:** full, latest five. **States:** items with targets hover. **Motion:** new items fade. **Responsive:** meta wraps below.
- **Access:** ordered list with times. **Use:** never read from the audit log; label client-visible items.

### Charts
- **Purpose:** show money and workload trends. **Look:** Recharts, `primary` plus neutrals, labelled axes, 280 px high.
- **Variants:** bar, grouped bar, line. **States:** tooltip on hover and focus. **Motion:** 300 ms first draw only.
- **Responsive:** horizontal bars on mobile. **Access:** text summary and "View as table". **Use:** no pie over 4 parts, no 3D.

## Overlays

| Component | Purpose, size | Behaviour and motion | Responsive and access | Use |
|---|---|---|---|---|
| Dialog | Short task; 560 or 800 | Fade and scale 0.97, 240 in, 160 out | Full screen on mobile; focus trapped and returned | Do not stack dialogs |
| Confirm dialog | Consequential action; 400 | Same; backdrop click does nothing | Focus on Cancel | Title names action and record; reason field where required |
| Drawer | Glance or quick edit; 400 or 560 | Slides from right, 300 ms | Full width on mobile; Escape closes | Ask before discarding edits |
| Popover | Small contextual controls; 320 | 120 ms fade | Sheet on mobile | No long forms |
| Dropdown menu | See action menu | | | |
| Command palette | Search and permitted commands; 640 | 200 ms fade | Full screen on mobile; combobox pattern | Lists only what the user may open or do |

## Feedback

| Component | Look | Behaviour | Access | Use |
|---|---|---|---|---|
| Toast | 360 px, bottom right (bottom on mobile), icon and text | Success 4 s, warning 8 s, error until closed; max 3 | `status` or `alert`; pauses on hover and focus | Never the only record of an error |
| Alert | Tinted banner with icon | Stays while true | Role by urgency | Put next to what it concerns |
| Skeleton | Sunken blocks in content shape | Appears after 200 ms; gentle 1.5 s pulse | `aria-busy` on region | Not for button actions |
| Empty state | Heading, sentence, one action | 200 ms fade | Real heading | Separate "nothing yet", "no matches" (clear filters) |
| Error state | What failed, fix, Retry, request ID | No animation | Focus heading on full-page errors | Never show stack traces |
| Success state | Inline panel for finished flows | Check fades in once | Focus heading | Invitation accepted, request submitted |
