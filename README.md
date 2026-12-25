# Lexora

Legal operations platform for law firms.

## Run it
Needs Node 22, pnpm and Docker. The local browser uses Next's HTTPS development certificate so the session cookie stays Secure. Trust the local certificate in your browser when prompted.

    cp .env.example .env      # replace POSTGRES_PASSWORD and the matching DATABASE_URL password
    docker compose up -d
    pnpm install
    pnpm db:migrate
    pnpm db:seed
    pnpm dev

Seeded demo accounts use `LexoraDevPass1!` unless `SEED_DEV_PASSWORD` is set in `.env`. These fixtures are for local development only. For a two-firm chooser demo, sign in as `lawyer.shared@lexora.test`.

Web: https://localhost:3000. API health: http://localhost:4000/api/v1/health. Browser API calls use the Next same-origin proxy at `/api/v1`.

For staff access, firm managers can open **People and access** from the firm page. Invitation messages go to the development-only local inbox at `https://localhost:3000/dev/inbox`; it is an in-memory demo inbox that clears when the API restarts. Production does not expose this route. Privileged role invitations wait for a different active manager's approval. If no other manager is eligible, set `LEXORA_OPERATOR_IDENTITY_ID` to the trusted operator Identity ID and run `pnpm --filter @lexora/api invitation:approve-operator <invitation-id>`. The command records the operator decision and prints the one-time link for controlled delivery.

## Read first
`AGENTS.md`, then `docs/`. Grill answers and front-end rules are proposals until the team approves them.

