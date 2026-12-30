# Design tokens

Values live in `apps/web/app/globals.css`. Components use the token names (`bg-tint`, `text-muted`), never raw colours. Tailwind's own palette is switched off, so an unknown colour fails to style.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #EEF2F0 | #0E1512 | The desk behind everything |
| `sheet` | #FFFFFF | #161F1B | Sheets: lists, forms, records |
| `sunken` | #F4F7F5 | #1C2722 | Row hover |
| `raised` | #FFFFFF | #1D2823 | Panels, dialogs, menus |
| `ink` | #14201A | #E8EFEB | Text |
| `muted` | #52605A | #A5B5AD | Secondary text |
| `line` | #DAE2DE | #2A3731 | Dividers and sheet edges |
| `control` | #76857D | #74877D | Borders of inputs and secondary buttons (3:1) |
| `primary` / `primary-hover` | #0B5A43 / #084634 | #74D0AC / #90DFBF | Main action, links, current item |
| `on-primary` | #FFFFFF | #08251A | Text on `primary` |
| `tint` | #E2F0E9 | #18392D | Matter tab, selected choice, finished states, the editor for anything a client will see |
| `side` | #0A3A2C | #082A20 | Sidebar, phone top bar, sign-in background, the "Visible to client" banner |
| `side-ink` / `side-muted` | #F0F7F3 / #ABC9BD | #EAF4EF / #A3C2B5 | Text on `side` |
| `mark` / `on-mark` | #F3AE2B / #2A1A00 | same | Counts of waiting work, the current menu icon, the sheet in the logo |
| `news` / `on-news` | #74D0AC / #08251A | same | The count of unread notifications on `side` |
| `amber` / `amber-tint` | #7D4A00 / #FDEECB | #F0BD62 / #382B10 | Someone needs to act |
| `red` / `red-tint` | #B42318 / #FCE9E7 | #F59A92 / #3E1D1A | Errors, stopped, removes access |

Bottle green and marigold are the brand colours. In the app, marigold, amber and red are kept for meaning, never decoration. Tints of `side-ink` (`bg-side-ink/8`) are the only way to lighten the green shell. Wrap anything on `side` in `on-side`, so the focus ring turns marigold and stays visible.

## Status

`components/shared/status.tsx` is the only map from a state to a label and tone.

| Tone | Looks like | States |
|---|---|---|
| Plain | Grey outline | Active, Prospective, Invited, Closed, Withdrawn, Revoked, Deactivated, To do, In progress, Cancelled, Scheduled |
| Attention | Amber | New, Checking conflicts, Awaiting decision, Potential conflict, On hold, Expired |
| Done | Green | Clear, Accepted, Open, Done, Completed |
| Stopped | Red | Rejected, Suspended, Missed |

For an intake request, `Stage` shows the four steps in miniature beside the words. Normal states stay quiet so that the one needing someone stands out in a long list. A status always has text.

## Type

Anek Latin and Anek Bangla, self-hosted from `@fontsource-variable`. They were drawn as one family, so English and Bangla names sit together evenly. The font also has a width axis, which does the work a second typeface would do.

| Style | Size / line | Setting | Use |
|---|---|---|---|
| `text-3xl` | 38 / 42 | `type-title` | The Matter stamp |
| `text-2xl` | 30 / 36 | `type-title` | Page title (`text-xl` on phones) |
| `text-xl` | 22 / 28 | `type-title` | Page title on phones, counts in a sheet |
| `text-lg` | 18.5 / 26 | `type-title` | Section, panel and dialog titles |
| `text-base` | 15.5 / 23 | weight 400, 560 for record names | Body |
| `text-sm` | 14 / 20 | weight 540 for labels and buttons | Labels, buttons, secondary text |
| `text-xs` | 13 / 18 | | Status, hints, field notes |

`type-title` is heavy (660) at normal width, only the wordmark is wide (116%), and `type-ref` is narrow (88%) with equal-width digits, for Matter numbers. Sentence case everywhere, no all-caps labels.

## Shape and depth

- Radius: `rounded-md` for controls, `rounded-lg` for panels and dialogs, `rounded-xl` for sheets, full for status and avatars.
- Only things that float have a shadow (`shadow-lift`): menus, dialogs, panels.
- Work sits on white sheets with a thin edge and no shadow. One sheet holds one list or one task; never put a sheet inside a sheet.
- Control height 40 px, small 32 px; every control is at least 44 px on phones.

## Theme

Follows the device until the person chooses. The choice is saved per browser in `lexora-theme` and applied by a small script before the first paint.
