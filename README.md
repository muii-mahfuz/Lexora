# Lexora

**Every matter in its place.** Legal operations platform for law firms.

## Run it
Needs Node 22, pnpm and Docker. The local browser uses Next's HTTPS development certificate so the session cookie stays Secure. Trust the local certificate in your browser when prompted.

    cp .env.example .env      # replace POSTGRES_PASSWORD, the matching DATABASE_URL password and S3_SECRET_ACCESS_KEY
    docker compose up -d
    pnpm install
    pnpm db:migrate
    pnpm db:seed
    pnpm dev

### After pulling an update

Stop `pnpm dev` first (Ctrl+C), then run:

    docker compose up -d
    pnpm install
    pnpm db:migrate
    pnpm db:seed:demo         # optional: adds the newest demo records and keeps yours
    pnpm dev

If `docker compose` says a setting is missing, copy that line from `.env.example` into your `.env`. The file storage settings all start with `S3_`.

### Demo accounts

Seeded demo accounts use `LexoraDevPass1!` unless `SEED_DEV_PASSWORD` is set in `.env`. These fixtures are for local development only. For a two-firm chooser demo, sign in as `lawyer.shared@lexora.test`.

`pnpm db:seed` creates only the accounts and a few records. For a firm that looks in use, also run:

    pnpm db:seed:demo

It adds staff, invitations, clients, intake requests at every stage and Matters to both firms, with audit entries. It then fills the Matters with tasks, court dates, documents (one restricted, one archived), notes, a mention and notifications. The documents need file storage, so `docker compose up -d` must be running. It is safe to repeat, and refuses to run in production. The On hold and Closed Matters come only from this data, because no screen changes a Matter's state yet.

Web: https://localhost:3000. API health: http://localhost:4000/api/v1/health. Browser API calls use the Next same-origin proxy at `/api/v1`.

### Try the work inside a Matter

All these accounts use the same demo password. Start at https://localhost:3000.

1. Sign in as `sadia.rahman@lexora.test`, choose **Matters**, then **Demurrage claim against Karnaphuli Traders**.
2. **Tasks:** choose **Add task**. Tick the round box to finish one, then **Undo**.
3. **Court dates:** choose **Add case**, then **Add date** and **Hearing**.
4. **Documents:** choose **Upload** and pick a PDF. Open it from the list, add a new version and download both.
5. **Notes:** write a note and type `@` to mention Farhan Counsel. Look at another tab before you save it: your text is still there.
6. **Restrict a document:** open one, choose **Change who can open it**, then **Restricted**. Farhan no longer sees its name anywhere.
7. **Timeline** shows all of this in order. **Tasks** and **Calendar** in the main menu show the work of every Matter you can open.
8. In a second browser or a private window, sign in as `lawyer.shared@lexora.test`, who is Farhan, and choose Dhaka Legal Associates. The bell shows the task and the mention, and each one leads to its place.
9. Sign in as `partner.a@lexora.test`. The Managing Partner follows it all on **Overview** and on the Matter's **Timeline**.
10. Copy the address of the page. Sign out, sign in as `imtiaz.khan@lexora.test`, and open that address. This lawyer is not on the Matter, so the page says **You do not have access**.

### File storage

Documents are kept in SeaweedFS, which `docker compose up -d` starts beside the database. To check that it works, run:

    pnpm storage:check

The browser uploads and downloads files straight from `S3_ENDPOINT` through links that last a few minutes at most. `LEXORA_WEB_ORIGIN` must match the address in the browser, or storage refuses the page.

### Operator commands

The operator commands below work while `pnpm dev` is running, in a second terminal. They need `pnpm db:seed` to have run once. On Windows, stop `pnpm dev` before running `pnpm db:migrate`, `pnpm db:seed`, `pnpm build` or `pnpm typecheck`, because the running API locks the Prisma engine file they replace.

To set up a new firm, run:

    pnpm firm:create "Firm name" admin@example.test

The command creates the firm, records the operator approval and prints a one-time link for its first Organization Admin. The Admin has no access until they accept. The currency defaults to BDT; add another code as a third value if needed. If the first link is lost or expires before the Admin joins, run the same command again to replace it. `LEXORA_OPERATOR_IDENTITY_ID` names the operator in the audit log; `.env.example` uses the seeded Demo Operator.

After pulling a change to the name-matching rule, run `pnpm db:renormalize-names` once so that stored client and party names keep matching in the conflict check. It is safe to repeat.

For staff access, firm managers can open **People and access** from the firm page. Invitation messages go to the development-only local inbox at `https://localhost:3000/dev/inbox`; it is an in-memory demo inbox that clears when the API restarts. Production does not expose this route. Privileged role invitations wait for a different active manager's approval. If no other manager is eligible, set `LEXORA_OPERATOR_IDENTITY_ID` to the trusted operator Identity ID and run `pnpm invitation:approve-operator <invitation-id>`. The command records the operator decision and prints the one-time link for controlled delivery.

## Read first
`AGENTS.md`, then `docs/`. ADR 0015 says what is being built now and which grill answers are adopted.

