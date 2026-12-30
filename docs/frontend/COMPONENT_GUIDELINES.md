# Components

`components/ui` holds controls. `components/shared` holds pieces that know about Lexora records. Look here before writing a new one.

| Component | Use it for | Rules |
|---|---|---|
| `Button` | Any action | `primary` once per view. Starts as `type="button"`; a form's button must say `type="submit"`. Pass `loading` while saving |
| `Field` with `Input`, `Select`, `Textarea` | Every form control | Always has a visible label. The error replaces the hint and says how to fix it |
| `ChoiceGroup` | Decisions that matter: conflict result, accept or reject | Nothing is preselected. Each option says what it leads to |
| `Tabs` | Filtering a list or switching a view | Counts only where they help. Marigold count when it is this person's turn. The choices wrap on phones |
| `Panel` | Reading a record or a form of up to a few steps | Slides from the right; full screen on phones. Add `reading` when fields in it save at once, and `flush` for rows that run edge to edge |
| `Dialog` | A short form | One task, up to about four fields |
| `ConfirmDialog` | Anything that removes access or cannot be undone | The title names the person or record. The button repeats the action, never "OK" |
| `Menu` | Everything you can do to one row, or the pages behind "More" on phones | One `…` button per row. Removing actions come last, in red. Use `MenuItem` for an action and `MenuLink` for a page |
| `Sheet` | One list or one task on the page | Titled, unless the content names itself. `flush` for rows that run edge to edge |
| `ListSheet` | A filtered list | Filters and search sit on top of the rows they act on |
| `DataTable` | Every list of records | Lives in a `ListSheet`. First column names the record and opens it. Becomes a list on phones; mark less useful columns `wideOnly`, and give `phoneCell` where a value needs explaining |
| `SearchBox` | Filtering a loaded list | Matches every typed word in any order |
| `Status` | Any state | See `DESIGN_TOKENS.md` |
| `Stage` | An intake request in a list | Four small steps and the stage in words. Sort by `stageOrder`, not the alphabet |
| `Parties` | The people in a request or Matter | The two sides face each other |
| `History` | What happened to a record | Oldest first, with who and when |
| `Facts` | Label and value pairs | For details that are read, not changed |
| `MatterTab` | Every mention of a Matter number | The signature of the product. Do not use its shape for anything else |
| `MatterFrame` | Every page inside a Matter | Comes from the Matter's layout. It loads the Matter, shows errors, and keeps the number, title, state and tabs in view. Add a tab in `matterTabs` in `lib/navigation.ts` |
| `RouteLine` | The path from request to Matter | Shows where a request is and whether it stopped |
| `PageHeader` | The top of every firm page | Title, one line of context, up to two actions |
| `Empty` | Nothing to show at all | Says why and offers the next step |
| `NoRows` | Nothing for this filter | Stays inside the sheet, so the filters remain in reach |
| `LoadError` | A failed load | Different text for no access, not found, offline and server failure |
| `LoadingRows`, `Skeleton` | First load | Same shape as what arrives |
| `AuthFrame` | Sign-in, joining and firm choice | Give it `firm` when the person knows the firm and not Lexora |
| `saveFile`, `putFile` | Downloads and uploads, in `lib/files.ts` | A download must not leave the page. An upload must show its progress |
| `CheckGroup` | One or more people from a short list | Real checkboxes, one per row |
| `DaySection` with `byDay` | A list by calendar day: court dates, Calendar, Timeline | The day is written out, with "Tomorrow" or "In 4 days" beside it |
| `MentionBox` | Writing a note | Works by keyboard: arrows, Enter or Tab to choose, Escape to close. Names stay plain text, and `lib/mentions.ts` finds them |
| `Due` | A day something is due | Icon and words: "Overdue 2 days", "Due today". |
| `notify` | Result of an action | Success leaves by itself. Errors stay until closed. `undoable` adds Undo to a routine change instead of asking first. Notes sit beside the sidebar, clear of a panel's buttons, and Undo works while a panel is open |

## Forms

- Keep long answers with `useDraft`, so looking at another record does not lose them. Reset the draft once it is saved.
- When a form has errors, call `focusFirstInvalid` to move to the first one.

## Words

The voice is in `BRAND.md`.

- Name the action by what happens: "Suspend access", then "Access suspended".
- Talk about people and records, not the system: "They lose access straight away".
- Dates are shown in the reader's time zone: "26 Dec 2026, 9:41 am".
