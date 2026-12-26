# Motion and interaction

Motion answers something the person did or shows what changed. It never makes them wait.

| Where | Motion | Time |
|---|---|---|
| Buttons, rows, links | Colour on hover, small press on click | 120 ms |
| Sidebar marker, tab underline | Glides to the new place | 220 to 240 ms |
| Menus, dialogs | Fade and rise in; leave faster | 160 in, 110 out |
| Panels, phone menu | Slide from their side | 240 in, 170 out |
| Page change | Quick fade | 140 ms |
| Lists | New rows ease in, removed rows fold away | 160 to 200 ms |
| Counts on Overview | Count up once | 500 ms |
| `RouteLine` | The line fills to the new step | 450 ms |
| Opened Matter | The number is stamped once, only when the decision was just made | 320 ms after a short pause |

## Rules

- Hover only adds emphasis. Nothing is hidden behind it, because phones have no hover.
- The stamp is the one loud moment. Do not add a second.
- No parallax, bounce, moving backgrounds or entrances while scrolling.
- With the device's reduced motion setting, movement and scaling stop. `MotionConfig` and a global CSS rule handle this.
- Use CSS for hover, menus, dialogs and panels. Use Motion only for shared markers, list changes, the route line, counts and the stamp.

## Keyboard

- `Ctrl K` or `⌘ K` opens search. `Esc` closes whatever is on top, and focus returns to what opened it.
- Panels and dialogs with a form start at the first field.
- Every page has a skip link and a visible focus ring.
