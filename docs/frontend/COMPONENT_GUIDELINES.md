# Components

`components/ui` holds controls. `components/shared` holds pieces that know about Lexora records. Look here before writing a new one.

| Component | Use it for | Rules |
|---|---|---|
| `Button` | Any action | `primary` once per view. Starts as `type="button"`; a form's button must say `type="submit"`. Pass `loading` while saving |
| `Field` with `Input`, `Select`, `Textarea` | Every form control | Always has a visible label. The error replaces the hint and says how to fix it |
| `ChoiceGroup` | Decisions that matter: conflict result, accept or reject | Nothing is preselected. Each option says what it leads to |
| `Tabs` | Filtering a list or switching a view | Counts only where they help. Amber count when it is this person's turn |
| `Panel` | Reading a record or a form of up to a few steps | Slides from the right; full screen on phones |
| `Dialog` | A short form | One task, up to about four fields |
| `ConfirmDialog` | Anything that removes access or cannot be undone | The title names the person or record. The button repeats the action, never "OK" |
| `Menu` | Everything you can do to one row | One `…` button per row. Removing actions come last, in red |
| `DataTable` | Every list of records | First column names the record and opens it. Becomes a list on phones; mark less useful columns `wideOnly` |
| `SearchBox` | Filtering a loaded list | Matches every typed word in any order |
| `Status` | Any state | See `DESIGN_TOKENS.md` |
| `MatterTab` | Every mention of a Matter number | The signature of the product. Do not use its shape for anything else |
| `RouteLine` | The path from request to Matter | Shows where a request is and whether it stopped |
| `PageHeader` | The top of every firm page | Title, one line of context, up to two actions |
| `Empty` | Nothing to show | Says why and offers the next step |
| `LoadError` | A failed load | Different text for no access, not found, offline and server failure |
| `LoadingRows`, `Skeleton` | First load | Same shape as what arrives |
| `notify` | Result of an action | Success leaves by itself. Errors stay until closed |

## Words

- Name the action by what happens: "Suspend access", then "Access suspended".
- Talk about people and records, not the system: "They lose access straight away".
- Dates are shown in the reader's time zone: "26 Dec 2026, 9:41 am".
