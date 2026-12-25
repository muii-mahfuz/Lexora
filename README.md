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

## Read first
`AGENTS.md`, then `docs/`. Grill answers and front-end rules are proposals until the team approves them.

