# Armada CMS

Manages the **Insights** articles of the PT Armada Logistik Indonesia website
(`Company-Profile-Armada` repo). One NestJS app (a monolith) serves:

| Path | What |
|---|---|
| `/` | Admin page (React, built from `admin/`) |
| `/api/...` | API: sign-in, articles, uploads, publish |
| `/uploads/...` | Cover images |

The website stays static: its build downloads the published articles from `GET /api/articles`
(`npm run news:pull` in the website repo). **Publish to website** in the admin asks GitHub Actions
to rebuild and deploy the website (`repository_dispatch`, type `cms-publish`).

```
Admin page ─► NestJS API ─► PostgreSQL                 GitHub Actions (website repo)
                  │  └─► uploads/ (cover images)   ┌─► news:pull from /api/articles
                  └── Publish ─────────────────────┘   build + prerender → FTPS to cPanel
```

Stack: NestJS 12 (ESM), PostgreSQL with Drizzle (`@nestjs/drizzle`), `@nestjs/authentication`
(cookie sessions stored in PostgreSQL), Zod validation, Vitest. Admin: React 19 + Vite.

## Folders

```
src/
  main.ts, app.module.ts, app.setup.ts   bootstrapping (app.setup.ts is shared with the e2e test)
  config/env.ts        environment variables, validated at startup
  db/                  schema.ts (tables) and database.ts (connection + migrations at startup)
  auth/                sign-in, sessions (PostgresSessionStore), the admin user type
  articles/            article.schema.ts (the article shape) + public and admin controllers
  uploads/             cover image upload
  cli/                 create-admin.ts, import-news.ts
drizzle/               SQL migrations (generated, committed, applied at startup)
admin/                 the admin page (own package.json); its build goes to admin/dist
  src/app/             router: every page is a lazy route (own chunk), as in the website repo
  src/pages/           Login, article list, article editor, not found
  src/features/articles/  the article list and editor pieces (components/, hooks/, lib/)
  src/components/      layout/ (top bar, logo) and ui/ (alerts, page header, pagination…)
  src/lib/             api.js (calls to the NestJS API), dates.js
seed/news/             the 7 articles that used to live in the website repo, for import-news
test/                  e2e test
```

The **article shape** (`src/articles/article.schema.ts`) is the contract with the website: it is
exactly what the website's `ArticleBody.jsx` renders. A new block type means changing three
places: that schema, `admin/src/features/articles/components/BlockEditor.jsx`, and the website's `ArticleBody.jsx`.

## Local development

Needs Node 22.12+ and Docker (or any PostgreSQL 14+).

```bash
# 1. Database (port 5435, so it doesn't clash with other PostgreSQL servers)
docker run --name armada-cms-db -e POSTGRES_USER=armada_cms -e POSTGRES_PASSWORD=<password> \
  -e POSTGRES_DB=armada_cms -p 5435:5432 -v armada-cms-db-data:/var/lib/postgresql/data -d postgres:17-alpine

# 2. Settings: copy .env.example to .env and set DATABASE_URL, e.g.
#    postgresql://armada_cms:<password>@127.0.0.1:5435/armada_cms
#    (use 127.0.0.1: on this Windows machine "localhost" resolves to IPv6, which Docker doesn't answer)

# 3. Install, build, create your admin, import the existing articles
npm install && npm --prefix admin install
npm run build
npm run create-admin -- you@armada.co.id "a long password"
npm run import-news

# 4. Run: API on :3000, admin page with hot reload on :5173 (it forwards /api to :3000)
npm run start:dev
npm run admin:dev
```

Open http://localhost:5173 and sign in. `http://localhost:3000` serves the built admin page
(`npm run admin:build`).

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | API with reload |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run `dist/main.js` |
| `npm run admin:dev` / `admin:build` | Admin page dev server / build to `admin/dist` |
| `npm test` | Unit tests + the session store contract tests (uses `DATABASE_URL`) |
| `npm run test:e2e` | Signs in through the real app and saves an article (uses `DATABASE_URL`, cleans up) |
| `npm run lint` | oxlint |
| `npm run db:generate -- --name=<change>` | After editing `src/db/schema.ts`: writes a migration to `drizzle/`. Read it, commit it |
| `npm run create-admin -- <email> "<password>"` | Create an admin, or set a new password (signs them out everywhere). Build first |
| `npm run import-news` | Import `seed/news` (skips slugs that exist). Build first |

## Rules the code enforces

- Every route needs a signed-in admin unless marked `@Public()`. Public: `GET /api/articles`,
  `GET /api/health`, `POST /api/auth/sign-in` (10 attempts per 15 minutes per IP).
- Sessions: `HttpOnly`, `Secure` cookie; expire after 2 hours idle or 1 day at most.
  Cross-site state-changing requests are refused (`enableCsrfProtection`).
- A **published** article's slug cannot change (its URL is live). Duplicate slugs: 409.
- **Take-down date** (optional, `expires_on`): from 00:00 WIB that day the article is no longer in
  `GET /api/articles`, so the next website build leaves it out. The website rebuilds every night
  at 00:05 WIB (its deploy.yml), so it leaves the live site that night without anyone clicking
  Publish. It stays in the CMS as **Expired**; clear the date or pick a later one to bring it
  back. The date must be after the publication date. Logic: `src/articles/expiry.ts`.
- Button links in articles must be paths of the website (`/contact`), never other sites.
- Uploads: JPG, PNG or WebP up to 10 MB, checked to really be images, turned upright, resized to
  at most 1600 px wide and saved as WebP (sharp) under random names. Older JPG/PNG covers keep working.
- Deleting an article or replacing a cover does not delete the image file: the live website
  keeps using it until the next Publish.

## Deploy to cPanel

One-time:

1. **Subdomain** `cms.armada.co.id`, with AutoSSL.
2. **PostgreSQL Databases**: create a database and a user, give the user all privileges on it.
   (If the host has no PostgreSQL, use a hosted one and check that the server can reach it.)
3. **Setup Node.js App** → Create: Node 22 (22.12 or newer), Production, application root e.g.
   `armada-cms` (outside `public_html`), URL `cms.armada.co.id`, startup file `dist/main.js`.
4. Put a `.env` in the application root (see `.env.example`): `NODE_ENV=production`,
   `DATABASE_URL`, `PUBLIC_URL=https://cms.armada.co.id`, `GITHUB_REPO`, `GITHUB_TOKEN`, and
   optionally `DEEPL_API_KEY` (deepl.com → Account → API Keys) for the Translate button on the
   edit page.
5. `GITHUB_TOKEN`: GitHub → Settings → Developer settings → Fine-grained tokens: only the website
   repository, permission **Contents: Read and write**. Renew it before it expires.
6. In the **website** repo, GitHub → Settings → Secrets and variables → Actions → Variables:
   `CMS_API_URL=https://cms.armada.co.id`.

Each release:

```bash
npm run build && npm run admin:build     # locally
```

Upload `dist/`, `drizzle/`, `admin/dist/`, `package.json`, `package-lock.json` (and `seed/` the
first time) to the application root, then **Run NPM Install** and **Restart** in Setup Node.js
App. Migrations run at startup. First time only, in cPanel Terminal (enter the app's virtual
environment with the command the Node.js App page shows):

```bash
npm run create-admin -- admin@armada.co.id "a long password"
npm run import-news
```

Check: `https://cms.armada.co.id/api/health` → `{"status":"ok"}`.

## Backups

Back up **both** the PostgreSQL database and the `uploads/` folder (cPanel Backup). The covers
exist only there.

For deployment on the shared Windows production server used by ATMS/AMS, use
the guide in deploy/windows/README.md. It provides the release-junction, PM2, shared-nginx,
backup, smoke-test and rollback flow; do not use the cPanel procedure there.
