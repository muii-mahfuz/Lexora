# Database (Prisma & PostgreSQL 17)

Owned by Member 3. Logical model reference: `docs/DATA-MODEL.md`.

## Schema & integrity guarantees
- **Global tables** (no `organization_id`): `identity`, `auth_token`, `session`, `organization`.
- **Tenant-scoped tables**: `membership`, `invitation`, `role_approval`, `client`, `client_contact`, `intake_request`, `party`, `matter`, `matter_member`, `matter_sequence`.
- **Composite foreign keys**: tenant-owned relations use `(id, organization_id)` so cross-firm links are rejected by PostgreSQL.
- **UUID PKs & UTC**: primary keys are UUIDs; timestamps are `timestamptz(3)` in UTC.
- **No hard-delete cascades**: business records use `onDelete: Restrict`.
- **Custom SQL in `migrations/20261225000000_init/migration.sql`**:
  - Partial unique index `invitation_one_active_per_org_email_idx` enforces at most one `awaiting_approval` or `sent` invitation per `(organization_id, email_normalized)`.
  - Trigger `audit_log_no_update_or_delete` enforces insert-only / append-only `audit_log`.

## Common commands
Run from the repository root with `DATABASE_URL` set in `.env` (never commit `.env`):

```bash
# Start local Postgres 17 and Redis 7
docker compose up -d

# Validate schema and generate Prisma Client
pnpm --filter @lexora/api db:validate
pnpm --filter @lexora/api db:generate

# Apply committed migrations to an empty or existing database
pnpm --filter @lexora/api db:migrate
pnpm --filter @lexora/api db:status
```

## Two-firm development seed
`apps/api/prisma/seed.ts` is deterministic and idempotent. It seeds two isolated firms (`Dhaka Legal Associates` and `Chattogram Chambers`), a shared Lawyer identity across both firms, overlapping English client/party names for conflict-check isolation testing, and an `awaiting_approval` intake request ready for Member 4.

Development-only seed password defaults to `LexoraDevPass1!` (override with `SEED_DEV_PASSWORD`). Never use real client data or production passwords.

```bash
# Compile and run seed (requires DATABASE_URL)
pnpm --filter @lexora/api exec tsc --outDir /tmp/lexora-seed --rootDir . --module commonjs --moduleResolution node --esModuleInterop --skipLibCheck --target ES2022 prisma/seed.ts
NODE_PATH="$PWD/apps/api/node_modules" DATABASE_URL="$DATABASE_URL" node /tmp/lexora-seed/prisma/seed.js
rm -rf /tmp/lexora-seed
```

## Integration & concurrency tests
Set `TEST_DATABASE_URL` to a migrated, seeded PostgreSQL 17 database to run the full database suite in `apps/api/test/m3-database-integration.spec.ts`:

```bash
TEST_DATABASE_URL="$DATABASE_URL" pnpm --filter @lexora/api test
```

## Migration rules
- Never edit a migration already applied to a shared environment; always create a new forward migration.
- Announce table or column changes before merging.
