# Design tokens

Values live in `apps/web/app/globals.css`. Components use the token names (`bg-tint`, `text-muted`), never raw colours. Tailwind's own palette is switched off, so an unknown colour fails to style.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #FFFFFF | #111815 | Page |
| `side` | #F0F5F2 | #0C120F | Sidebar, sign-in background |
| `sunken` | #F4F7F5 | #18211D | Table header, row hover, empty states |
| `raised` | #FFFFFF | #1B2520 | Panels, dialogs, menus |
| `ink` | #17211C | #E8EFEB | Text |
| `muted` | #55635C | #A3B3AB | Secondary text |
| `line` | #DDE5E0 | #2B3832 | Dividers |
| `control` | #7A8981 | #74877D | Borders of inputs and secondary buttons (3:1) |
| `primary` / `primary-hover` | #0C5C45 / #094A37 | #74D0AC / #90DFBF | Main action, links, current item |
| `on-primary` | #FFFFFF | #08251A | Text on `primary` |
| `tint` | #E3F1EA | #18392D | Matter tab, selected choice, finished states |
| `amber` / `amber-tint` | #8A5300 / #FCF0D8 | #EDB75A / #362910 | Someone needs to act |
| `red` / `red-tint` | #B42318 / #FCE9E7 | #F59A92 / #3E1D1A | Errors, stopped, removes access |

Bottle green is the only brand colour. Amber and red are kept for meaning, never decoration.

## Status

`components/shared/status.tsx` is the only map from a state to a label and tone.

| Tone | Looks like | States |
|---|---|---|
| Plain | Grey outline | Active, Prospective, Invited, Closed, Withdrawn, Revoked, Deactivated |
| Attention | Amber | New, Checking conflicts, Awaiting decision, Potential conflict, On hold, Expired |
| Done | Green | Clear, Accepted, Open |
| Stopped | Red | Rejected, Suspended |

Normal states stay quiet so that the one needing someone stands out in a long list. A status always has text.

## Type

Anek Latin and Anek Bangla, self-hosted from `@fontsource-variable`. They were drawn as one family, so English and Bangla names sit together evenly. The font also has a width axis, which does the work a second typeface would do.

| Style | Size / line | Setting | Use |
|---|---|---|---|
| `text-3xl` | 38 / 42 | `type-title` | Counts, the Matter stamp |
| `text-2xl` | 28 / 34 | `type-title` | Page title (22 / 28 on phones) |
| `text-lg` | 18 / 26 | `type-title` | Section, panel and dialog titles |
| `text-base` | 15.5 / 23 | weight 400, 560 for record names | Body |
| `text-sm` | 14 / 20 | weight 540 for labels and buttons | Labels, buttons, secondary text |
| `text-xs` | 13 / 18 | | Status, hints, field notes |

`type-title` is wide (112%) and `type-ref` is narrow (88%) with equal-width digits, for Matter numbers. Sentence case everywhere, no all-caps labels.

## Shape and depth

- Radius: `rounded-md` for controls, `rounded-lg` for panels and dialogs, full for status and avatars.
- Only things that float have a shadow (`shadow-lift`): menus, dialogs, panels.
- Lists and tables sit directly on the page with dividers. Do not wrap them in cards.
- Control height 40 px, small 32 px; every control is at least 44 px on phones.

## Theme

Follows the device until the person chooses. The choice is saved per browser in `lexora-theme` and applied by a small script before the first paint.
