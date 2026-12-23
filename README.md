# Lexora

Legal operations platform for law firms.

## Run it
Needs Node 22, pnpm and Docker.

    cp .env.example .env      # set POSTGRES_PASSWORD
    docker compose up -d
    pnpm install
    pnpm dev

Web: http://localhost:3000. API: http://localhost:4000/api/v1/health.

## Read first
`AGENTS.md`, then `docs/`. Grill answers and front-end rules are proposals until the team approves them.
