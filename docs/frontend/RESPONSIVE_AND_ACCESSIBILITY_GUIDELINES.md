# Responsive and accessibility guidelines

## Responsive behaviour

Desktop first, because legal work compares many records. Mobile covers checking and short actions.

| Area | desktop 1440+ | laptop 1024–1439 | tablet 768–1023 | mobile under 768 |
|---|---|---|---|---|
| Sidebar | Expanded or collapsed | Expanded or collapsed | Collapsed | None: green bar on top, tab bar at the bottom |
| Side panel | Inline 400 | Inline 320 | Overlay | Full screen |
| Tables | All columns | All columns | All columns | List of records without `wideOnly` columns |
| Matter tabs | All | Overflow menu | Scroll | Select |
| Dialogs | Sized | Sized | Sized, 32 margin | Full screen, actions pinned bottom |
| Forms | 640 column | Same | Same | Full width, 44 controls, 16 text |
| Dashboard | 4 columns | 3 | 2 | 1 |
| Calendar | Month | Month | Week | Agenda |
| Board | All columns | All | Scroll | One column with status select |

Mobile must support tasks, deadlines, notifications, Matter summaries, documents and notes. Invoice line editing and permission matrices may show "easier on a larger screen" but must still be readable. At 320 px width and 400% zoom, content reflows without sideways page scrolling; wide tables scroll inside their own box.

## Accessibility: WCAG 2.2 AA

| Topic | Rule |
|---|---|
| Contrast | Text 4.5:1; large text, icons, control borders and focus 3:1; test both themes |
| Colour | Never the only signal |
| Keyboard | Everything operable; logical order; no traps; drag has a menu alternative |
| Focus | 2 px ring, 2 px offset; never hidden behind sticky bars (`scroll-padding` in `globals.css` covers the phone bars) |
| Skip link | "Skip to content" first |
| Structure | One `h1`; `header`, `nav`, `main`; no skipped heading levels |
| Screen readers | Named controls; route change sets the title and focuses the `h1`; live region for saves and result counts |
| Forms | Visible labels; errors linked with `aria-describedby` and `aria-invalid`; no asking twice for the same data in one flow |
| Sign-in | Paste and password managers allowed; no puzzle tests |
| Dialogs | Titled, focus trapped and returned, Escape closes |
| Targets | At least 24 px everywhere (the AA minimum); this project uses 44 on touch |
| Motion | Honour reduced motion |
| Timing | Warn before idle logout; keep unsaved input where safe |
| Help | The help link sits in the same place on every page |

**Testing:** automated axe checks in Playwright on key screens, a keyboard pass per pull request, and a screen reader pass (NVDA or VoiceOver) before release. Automated checks alone do not prove conformance.
