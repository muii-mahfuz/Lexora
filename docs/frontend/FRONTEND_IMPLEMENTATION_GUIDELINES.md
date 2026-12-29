# Front-end implementation guidelines

## Stack

| Tool | Use | Rule |
|---|---|---|
| Next.js App Router, TypeScript strict | Routing and layouts | `(auth)` for sign-in and joining, `orgs/[orgId]` for the firm |
| Tailwind CSS 4 | Styling | Tokens only; see `app/globals.css` |
| Radix | Dialogs, menus, tooltips | Wrapped in `components/ui`; features do not import it |
| Motion | Shared markers, list changes, route line, stamp | See the motion guide |
| Lucide | Icons | Import singly |
| TanStack Query | Server data | Keys come from `lib/queries.ts` and start with the firm ID; cleared on sign-out |
| Sonner, cmdk | Notices, search palette | Through `lib/notify.ts` and the shell |
| Playwright, axe | Browser and accessibility tests | `apps/web/e2e` |
| Recharts, FullCalendar, Tiptap | Later phases | Not installed |

Forms use React state with the checks in `lib/intake-rules.ts`. Add a form or table library only when a screen needs one.

## Structure

```text
apps/web/
  app/(auth)/, app/orgs/[orgId]/   routes only; each page renders one feature
  components/ui/                    controls and overlays
  components/shared/                Status, MatterTab, DataTable, RouteLine, page states
  features/<feature>/               screens
  lib/api/                          typed API calls
  lib/                              queries, firm context, navigation, formats
  e2e/                              browser tests
```

Features import from `components` and `lib`, never from another feature. The exceptions are `shell/brand`, used by the sign-in pages, and `auth/auth-frame`, used by the error pages.

## Conventions

- `useFirm().can('permission')` decides what to show. No role-name checks for access; the server decides again on every request.
- After a change, invalidate the firm's keys. Do not patch several caches by hand.
- A 401 on a firm page sends the person to `/session-ended` and brings them back to the same page. `safeNext` allows only paths inside the app.
- Browser storage holds only the theme and sidebar width. Unsaved form text stays in memory (`lib/drafts.ts`) and is cleared on sign-out, because case notes must never reach browser storage.
- What waits for a person is worked out only in `lib/waiting.ts`.
- State-changing requests rely on the server's Origin check and the HTTP-only cookie. No tokens in browser storage.

## Browser tests

With a migrated and seeded database in `DATABASE_URL`:

    pnpm build
    pnpm --filter @lexora/web exec playwright install chromium
    pnpm test:e2e

`demo.spec.ts` plays the whole demo story with real accounts. `quality.spec.ts` checks accessibility in both themes, small phones, drafts, invitations, icons, keyboard search and sign-in return. Both run in CI.

## Review checklist

- [ ] Uses tokens and shared components
- [ ] All states, including 401 and 403
- [ ] Keyboard, focus and reduced motion checked
- [ ] Phone, desktop, light and dark checked
- [ ] No internal data reachable from portal code
- [ ] Lint, types, unit and Playwright tests pass
- [ ] Screenshots attached

## Change control

A new component, token or library needs the UI owner's review and an update to this package in the same pull request.
