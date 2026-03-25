# Expense API

NestJS service for expense tracking: **JWT** access tokens, **rotating refresh tokens**, seeded **categories**, **expense** CRUD with filters and totals, **Swagger** at `/api`, **Pino** logging, **TypeORM** + PostgreSQL.

---

## Onboarding checklist

1. **Node.js** LTS (20.x or 22.x) and **npm**
2. **PostgreSQL** — local (e.g. Docker Compose in this repo), cloud ([Neon](https://neon.tech)), or any Postgres 14+
3. Copy env: `cp .env.example .env` and add secrets (see [Environment](#environment))
4. `npm install` → `npm run start:dev`
5. Open **http://localhost:3001/health** (use your `PORT` if different) and **http://localhost:3001/api** for Swagger

---

## Quick start

```bash
cp .env.example .env
# Edit .env: JWT_SECRET, DATABASE_URL (or DB_*). Optional: .env.local for overrides (gitignored).

npm install

# If using bundled Postgres:
docker compose up -d

npm run start:dev
```

On startup the server prints **API base for frontend** and a copy-paste **`NEXT_PUBLIC_API_URL=...`** line.

---

## Environment

Nest loads **`.env.local`** then **`.env`**; when the same key exists in both, **`.env.local` wins**. See `ConfigModule` in `src/app.module.ts`.

| Variable                                                  | Purpose                                                                                                                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JWT_SECRET`                                              | **Required.** Secret for signing access tokens.                                                                                                                               |
| `DATABASE_URL`                                            | Full Postgres URL (e.g. Neon). When set, `DB_*` are ignored.                                                                                                                  |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Used if `DATABASE_URL` is unset.                                                                                                                                              |
| `PORT`                                                    | HTTP port for API + Swagger. Default **3001**. In **development**, `PORT=3000` is remapped to **3001** so Next.js can use 3000; set `API_ALLOW_PORT_3000=true` to force 3000. |
| `NODE_ENV`                                                | `development` → TypeORM `synchronize` on (schema from entities). Use `production` + migrations for strict prod workflows.                                                     |
| `JWT_EXPIRES_IN`                                          | Access token TTL (default in code e.g. `15m`).                                                                                                                                |
| `REFRESH_TOKEN_TTL_DAYS`                                  | Refresh token lifetime.                                                                                                                                                       |
| `FRONTEND_ORIGIN`                                         | CORS allowlist; default `http://localhost:3000`. Comma-separated for multiple origins.                                                                                        |
| `API_PUBLIC_URL`                                          | Optional public base (no trailing slash); used in startup logs and Swagger “servers” (tunnels, LAN).                                                                          |
| `LOG_LEVEL`                                               | Pino level: `trace` … `fatal`.                                                                                                                                                |
| `AUTH_DEBUG`                                              | `true` / `false` — extra auth route logs (secrets redacted). Default on when not `production`.                                                                                |

`.env.example` documents **Neon**-style `DATABASE_URL` and other options.

---

## Database

- **Docker (repo root):** `docker compose up -d` — Postgres on **5432**, DBs `expense_api` and `expense_api_test` (e2e), user/password `postgres`.
- **Neon / other cloud:** paste connection string into `DATABASE_URL` (keep `sslmode=require` if provided).
- **`ECONNREFUSED` on port 5432** means Postgres is not reachable — not an HTTP port clash with the frontend.

**Migrations (optional):** `npm run migration:run` (needs `DATABASE_URL` / `DB_*` in env). `src/data-source.ts` loads `.env` then `.env.local`.

---

## Ports

| Port     | Typical use                                                  |
| -------- | ------------------------------------------------------------ |
| **3000** | Next.js (or other frontend)                                  |
| **3001** | This API + Swagger (`/api`) when `PORT` is unset or remapped |
| **5432** | PostgreSQL                                                   |

---

## API overview

**Public:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /health`, Swagger under `/api`.

**Bearer JWT required:** `GET /categories`, expense routes below.

| Method                     | Path                      | Notes                                                |
| -------------------------- | ------------------------- | ---------------------------------------------------- |
| `GET`                      | `/categories`             | Pre-seeded categories                                |
| `POST`                     | `/expenses`               | Body: `amount`, `categoryId`, `date`, `note?`        |
| `GET`                      | `/expenses`               | Query: `from`, `to`, `categoryId`, `limit`, `offset` |
| `GET`                      | `/expenses/summary/total` | Query: `from`, `to`                                  |
| `GET` / `PATCH` / `DELETE` | `/expenses/:id`           | Scoped to current user                               |

Full schemas: **Swagger UI** at **`http://localhost:<PORT>/api`**, OpenAPI JSON at **`/api-json`**.

---

## Frontend integration

Point the UI at the same host as the API (e.g. `NEXT_PUBLIC_API_URL=http://localhost:3001`).

**Auth**

| Step     | Request               | Body                                 | Success response                                                     |
| -------- | --------------------- | ------------------------------------ | -------------------------------------------------------------------- |
| Register | `POST /auth/register` | `{ email, password }` (password ≥ 8) | `201` — `access_token`, `refresh_token`, `user`                      |
| Login    | `POST /auth/login`    | same                                 | `200` — same shape                                                   |
| Refresh  | `POST /auth/refresh`  | `{ refresh_token }`                  | `200` — **new** access + refresh (replace both; old refresh invalid) |
| Logout   | `POST /auth/logout`   | `{ refresh_token }`                  | `204`                                                                |

Protected calls: header `Authorization: Bearer <access_token>`. On expiry or `401`, refresh then retry.

**CORS:** browser calls from `http://localhost:3000` are allowed by default; adjust `FRONTEND_ORIGIN` on the API if needed.

---

## Project layout

| Area                        | Path                                                     |
| --------------------------- | -------------------------------------------------------- |
| App bootstrap, guards, CORS | `src/main.ts`, `src/app.module.ts`, `src/listen-port.ts` |
| Auth (JWT, refresh tokens)  | `src/auth/`                                              |
| Users                       | `src/users/`                                             |
| Categories (seed on boot)   | `src/categories/`                                        |
| Expenses                    | `src/expenses/`                                          |
| TypeORM config              | `src/database/`, `src/data-source.ts`                    |
| HTTP access log shape       | `src/logging/http-access-log.options.ts`                 |
| Migrations                  | `src/migrations/`                                        |

Global **validation pipe** (whitelist), **JWT guard** with `@Public()` for open routes, **throttling** on auth. Expense queries always scope by authenticated `userId`.

---

## Scripts

| Command                    | Description                                                     |
| -------------------------- | --------------------------------------------------------------- |
| `npm run start:dev`        | Dev server (watch)                                              |
| `npm run build`            | Compile to `dist/`                                              |
| `npm run start:prod`       | `node dist/main` (run `build` first)                            |
| `npm test`                 | Unit tests                                                      |
| `npm run test:e2e`         | E2E (Postgres; default DB `expense_api_test` on localhost:5432) |
| `npm run lint`             | ESLint (+ Prettier rules)                                       |
| `npm run format`           | Prettier — `src/**/*.ts`, `test/**/*.ts`, `README.md`           |
| `npm run format:check`     | CI-style Prettier check                                         |
| `npm run migration:run`    | Apply TypeORM migrations                                        |
| `npm run migration:revert` | Revert last migration batch                                     |
| `npm run migration:show`   | Migration status                                                |

---

## References

- [NestJS documentation](https://docs.nestjs.com)
