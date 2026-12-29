# Lexora

**Every matter in its place.** Legal operations platform for law firms.

## Run it
Needs Node 22, pnpm and Docker. The local browser uses Next's HTTPS development certificate so the session cookie stays Secure. Trust the local certificate in your browser when prompted.

    cp .env.example .env      # replace POSTGRES_PASSWORD and the matching DATABASE_URL password
    docker compose up -d
    pnpm install
    pnpm db:migrate
    pnpm db:seed
    pnpm dev

Seeded demo accounts use `LexoraDevPass1!` unless `SEED_DEV_PASSWORD` is set in `.env`. These fixtures are for local development only. For a two-firm chooser demo, sign in as `lawyer.shared@lexora.test`.

`pnpm db:seed` creates only the accounts and a few records. For a firm that looks in use, also run:

    pnpm db:seed:demo

It adds staff, invitations, clients, intake requests at every stage and Matters to both firms, with audit entries. It is safe to repeat, works while `pnpm dev` is running, and refuses to run in production. The On hold and Closed Matters come only from this data, because no screen changes a Matter's state yet.

Web: https://localhost:3000. API health: http://localhost:4000/api/v1/health. Browser API calls use the Next same-origin proxy at `/api/v1`.

The operator commands below work while `pnpm dev` is running, in a second terminal. They need `pnpm db:seed` to have run once. On Windows, stop `pnpm dev` before running `pnpm db:seed`, `pnpm build` or `pnpm typecheck`, because the running API locks the Prisma engine file they replace.

To set up a new firm, run:

    pnpm firm:create "Firm name" admin@example.test

The command creates the firm, records the operator approval and prints a one-time link for its first Organization Admin. The Admin has no access until they accept. The currency defaults to BDT; add another code as a third value if needed. If the first link is lost or expires before the Admin joins, run the same command again to replace it. `LEXORA_OPERATOR_IDENTITY_ID` names the operator in the audit log; `.env.example` uses the seeded Demo Operator.

After pulling a change to the name-matching rule, run `pnpm db:renormalize-names` once so that stored client and party names keep matching in the conflict check. It is safe to repeat.

For staff access, firm managers can open **People and access** from the firm page. Invitation messages go to the development-only local inbox at `https://localhost:3000/dev/inbox`; it is an in-memory demo inbox that clears when the API restarts. Production does not expose this route. Privileged role invitations wait for a different active manager's approval. If no other manager is eligible, set `LEXORA_OPERATOR_IDENTITY_ID` to the trusted operator Identity ID and run `pnpm invitation:approve-operator <invitation-id>`. The command records the operator decision and prints the one-time link for controlled delivery.

## Read first
`AGENTS.md`, then `docs/`. Grill answers and front-end rules are proposals until the team approves them.

