# Continuing the work

For any developer who takes over Bom Beauty. Conventions are in [CLAUDE.md](CLAUDE.md) (they apply to people too), the
system is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), production is in [docs/DEPLOY.md](docs/DEPLOY.md).

## First day

1. Ask the client for: GitHub access (Write), an SSH key entry on the server only if you operate it, an admin account
   (manager), the password vault items you need. Never take somebody else's login.
2. `corepack enable pnpm`, Node 24, Docker. Then:
   ```sh
   pnpm install
   pnpm dev          # first run creates .env from infra/.env.example
   pnpm db:migrate   # second terminal
   pnpm db:seed
   ```
   Local development needs **no production secret**: Finik runs as a local mock, mail goes to Mailpit, files to SeaweedFS.
3. Read `docs/TASKS.md` from the end (what was built last) and section 15 of the architecture (why).

## A change

1. Branch from `main`: `git switch -c feat/short-name`.
2. Types and validation live in `packages/shared`; never redefine them in an app. UI follows `design/`, copy is Russian.
3. Database: `pnpm db:migrate` creates the migration. Keep it **additive** (new nullable columns, drop old ones a release
   later), because production may roll back to the previous image on the new schema.
4. API changed: `pnpm gen:api` and commit both generated files. New env variable: `infra/.env.example` + the app's zod schema.
5. Update the matching doc in the same commit (`DATA-MODEL.md`, `API.md`, `ARCHITECTURE.md`).
6. Gate: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`, then `pnpm dev` and look at the screens at 390 and
   1280 px. Add `pnpm e2e` for orders, payment, login.
7. Pull request with a conventional title (`feat:`, `fix:`, `docs:`, `chore:`, `test:`). CI must be green.

## Release

Merging to `main` **is** the release: CI runs, then Deploy builds, backs up the database when a migration is pending,
migrates, restarts and checks health. A docs-only merge deploys too.

- Watch: GitHub → Actions → Deploy. A failed step leaves the old version running.
- Roll back: Actions → Deploy → Run workflow with the previous commit's SHA, or DEPLOY §4. A migration that damaged data:
  `infra/scripts/restore.md`.
- Server tasks without SSH: Actions → Ops (`status`, `backup-db`, `backup-buckets`, `restore-drill`, `reset-password`).

## Regular care

| When         | What                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| Weekly       | Dependabot and secret-scanning alerts; a failed-backup message in Telegram means act today                    |
| Monthly      | `pnpm outdated`, patch and minor updates in one PR; Ops `status` (disk, memory); bills paid                   |
| Quarterly    | Ops `restore-drill`, add a row to the drill log; access review: who can sign in where; Cloudflare IP ranges   |
| Twice a year | Third-party images in `docker-compose.prod.yml` (Caddy, Postgres minor, Redis, Umami); Node and pnpm versions |
| Yearly       | Domain renewal (18 October), card expiry dates, secrets rotation (docs/HANDOVER.md §6)                        |

## Never

- Commit `.env`, keys or dumps; paste secrets into chats, issues or AI tools.
- Set `FINIK_ENV=mock` on the server, or add a Cloudflare rule that challenges `/v1/webhooks/finik`.
- Run SQL by hand on production without a fresh `backup-db`.
- Trust a price from the browser, or log phones, names and addresses.
- Skip the audit log or the cache revalidation in an admin change.

## Trouble

The table at the end of [docs/DEPLOY.md](docs/DEPLOY.md) maps symptoms to causes. Payment problems: check the client's
Finik cabinet first, then the API log; meanwhile the order can be marked paid by hand.
