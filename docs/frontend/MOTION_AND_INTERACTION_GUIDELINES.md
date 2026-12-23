# Motion and interaction guidelines

Motion explains what changed and confirms input. Anything that does neither is removed. Tokens are in `DESIGN_TOKENS.md`.

## Rules

- Animate `opacity` and `transform` where possible; the two exceptions are sidebar width and tab underline.
- Entrances use `ease-enter`, exits `ease-exit` and run faster, moves use `ease-standard`.
- Never delay input for an animation. No `transition: all`.
- Nothing loops except spinners and skeletons.
- No staggered list entrances: daily users wait for them every time.

## Hover

Hover is never the only way to reach something; the same controls appear on keyboard focus and are always visible on touch.

| Element | Change | Time |
|---|---|---|
| Primary button | `primary-hover` | 120 |
| Secondary, ghost | `surface-sunken` | 120 |
| Sidebar item | `nav-active` at 60% | 120 |
| Table row | `surface-sunken`; row actions appear | 120 |
| Clickable card, matter card | Border to `primary` | 120 |
| Task (Kanban) card | Border to `primary`; grab cursor if draggable | 120 |
| Document item | Sunken fill; preview and menu icons appear | 120 |
| Icon | Muted to `text` | 120 |
| Dropdown item | Sunken fill | instant |
| Tab | Sunken fill | 120 |
| Link | Underline, `primary-hover` | 120 |

No zoom and no lift. Why: dense lists jitter when items move.

## Buttons

| State | Treatment |
|---|---|
| Pressed | Scale 0.98, `primary-active` |
| Focus | 2 px ring, instant |
| Loading | Spinner fades in; label stays |
| Success | Toast; inline check for copy |
| Disabled | No hover or press |

## Navigation

| Item | Motion |
|---|---|
| Sidebar collapse | Width 200 `ease-standard`; labels fade 120 |
| Active indicator | Slides 200 |
| Menus | Opacity plus 4 px, 120 in, 100 out, from trigger side |
| Firm switch | Menu closes; content fades to skeleton, then in, 220. Old firm data is removed first |
| Breadcrumbs | Fade 120 |

## Dialogs and drawers

| | Enter | Exit |
|---|---|---|
| Overlay | Fade 240 | 160 |
| Dialog | Fade, scale 0.97 to 1, 240 | Fade, 160 |
| Drawer | translateX 100% to 0, 300 | 200 |

Focus moves in on open (first field; Cancel on destructive dialogs), is trapped, and returns to the trigger. Escape and close button always work. Backdrop click closes only when nothing would be lost and the action is not destructive.

## Pages and content

| Change | Motion |
|---|---|
| Page | Content fades 220; shell stays still. No exit animation |
| Tab | Panel fades 200 |
| Skeleton to content | Crossfade 200 |
| Filter or sort | Old rows dim to 60% while fetching, then swap |
| New item | Tint `primary-tint`, fading over 1.2 s |
| Removed item | Fade 160 |
| Empty state | Fade 200 |

## Notifications and feedback

| Event | Behaviour |
|---|---|
| Toast | Slides up 8 px and fades, 200; exits 160 |
| Success | Check icon, 4 s |
| Error | Stays; retry where safe |
| Warning | 8 s |
| Badge count | One 200 ms scale pulse to 1.15 when it rises |
| Confirmation | Badge updates in place after the server confirms |

**Optimistic updates** are allowed for marking notifications read, checklist ticks and moving a Task. Roll back with an error if refused. Never for approvals, payments, publishing, sharing, invitations or suspensions: the screen must not claim something that did not happen.

## Reduced motion

Under `prefers-reduced-motion: reduce`: remove translation, scale, sliding underline, sidebar animation, chart drawing and skeleton pulse. Keep fades of 120 ms or less. Spinners stay with a text label. Status is always also given as text.

## Implementation

CSS transitions and Tailwind with Radix `data-state` attributes cover everything above. Add no animation library. Define tokens as CSS variables and map them in Tailwind, then use `motion-safe:` and `motion-reduce:` variants.
