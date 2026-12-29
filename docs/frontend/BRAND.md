# Brand

Agreed on 29 December 2026. Read this before you write a slide, an email, a page title or a new screen.

## Name

**Lexora**, always with a capital L only. Bangla: লেক্সোরা.

The name is kept **for now**. Several other legal products already use it, so decide again, with a trademark check, before a public launch.

## Tagline

| English | Bangla |
|---|---|
| Every matter in its place | প্রতিটি নথি, নিজের জায়গায় |

- The words live in `apps/web/lib/brand.ts`. Do not type them again elsewhere in the code.
- When people need to know what Lexora is, add: "Legal operations for law firms."
- Do not use the earlier line, "The Intelligence Behind Legal Operations". It promises AI, which is not in the first release.

## Logo

An L cut like a file tab, holding one sheet of paper: a matter in its place.

| Use | File |
|---|---|
| In the app | `BrandMark` and `Wordmark` in `features/shell/brand.tsx` |
| Slides and documents, light background | `brand/lexora-logo.png` |
| Slides and documents, dark background | `brand/lexora-logo-on-dark.png` |
| Browser tab | `app/icon.svg`, `app/favicon.ico` |
| Phone home screen | `app/apple-icon.png`, `public/icon-*.png`, listed in `app/manifest.ts` |

- The sheet is always marigold. The L is bottle green on light and near white on dark.
- Leave space around the logo as wide as the sheet. Never smaller than 16 px.
- Do not stretch, tilt, outline, shade or recolour it, and do not use it as a bullet or a button.
- If the drawing changes, change every file in the table.

## Colour and type

Bottle green `#0a3a2c` and `#0b5a43`, marigold `#f3ae2b`, white, and Anek Latin with Anek Bangla. `DESIGN_TOKENS.md` has the full list. Marigold means "waiting for you" or "you are here" in the app, so do not use it as decoration there.

## The firm comes first

Clients and new staff trust their law firm, not software they have never heard of.

- On invitations and in the Client portal, the firm's name leads and Lexora signs small at the bottom: "Sent with Lexora".
- `AuthFrame` does this when it is given `firm`. The invitation message carries `organizationName`, so a real email can do the same.
- Later, let a firm add its own logo. This is not built.

## Voice

A careful colleague: calm, plain and exact.

| Rule | Write | Not |
|---|---|---|
| Say what happened, then what to do | "This page stopped working. Nothing you saved was lost. Try opening it again." | "Oops! Something went wrong." |
| Name people and records, not the system | "With a Managing Partner" | "Your request is being processed" |
| Never promise what the software cannot do | "Lexora only compares names" | "Finds every conflict" |
