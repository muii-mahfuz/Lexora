# Front-end implementation guidelines

## Stack mapping

| Tool | Use | Rule |
|---|---|---|
| Next.js App Router, TypeScript strict | Routing and layouts | Route groups `(auth)`, `(staff)`, `(portal)`, `(public)`. Firm ID in the path |
| Tailwind | Tokens as CSS variables | No raw colours or arbitrary values |
| shadcn/ui | Primitives in `components/ui` | Restyle through tokens; wrap for product behaviour |
| Lucide | Icons | Import singly |
| React Hook Form, Zod | Forms | Schemas in `packages/shared`; the server validates again |
| TanStack Query | Server data | Keys start with firm ID; clear on logout and firm switch |
| TanStack Table | Tables | Server sorting, filtering, cursor pagination |
| Recharts | Charts | One wrapper with tokens and table view |
| FullCalendar | Calendar | Load only on calendar routes; use free plugins unless the team buys a licence |
| Tiptap | Rich text | Not until the team decides (open question 6); use textarea |

## Structure

```text
apps/web/
  app/(auth|staff|portal|public)/
  components/ui/        shadcn primitives
  components/shared/    MatterRefTab, StatusBadge, DataTable, PageHeader,
                        ConfirmDialog, EmptyState, ErrorState
  features/<feature>/   components, hooks, api
  lib/                  api client, permissions, formatters
  styles/tokens.css
packages/shared/        types and Zod schemas
```

Features may import from `components` and `lib`, never from another feature. The portal imports no staff feature code, so internal fields cannot leak through reuse.

## Conventions

- Server components by default; client components only for interaction.
- One API client maps errors (`code`, `message`, `fields`, `requestId`), sends idempotency keys for payments, invoice approval and public submissions, and handles 401.
- One `can()` helper for permissions. No role-name checks in components.
- Status labels and colours come from one map.
- Sessions are secure HTTP-only cookies; protect state-changing requests against CSRF; no tokens in browser storage.
- Local storage holds only theme, sidebar state, table density and saved view filters without client names.
- Sanitize anything rendered as HTML; prefer plain text.
- Files use short-lived signed links requested at click time.
- Live notifications arrive by Socket.IO and invalidate queries; the screen still works if the socket drops.

## Tokens in code

```css
:root { --primary: #3F64A3; --dur-base: 200ms; }
[data-theme="dark"] { --primary: #8FB0E8; }
```

## Review checklist

- [ ] Uses tokens and shared components
- [ ] All states, including 401 and 403
- [ ] Keyboard, focus and reduced motion checked
- [ ] Four breakpoints checked
- [ ] No internal data reachable from portal code
- [ ] Lint, types, unit and Playwright tests pass
- [ ] Screenshots attached

## Change control

A new component, token or library needs the UI owner's review and an update to this package in the same pull request.

## Build order

For the first update: tokens, shell and shared components; then authentication; then members, clients and intake, and Matter screens. Documents, tasks, portal and finance follow their phases.
