# MediFlow

MediFlow is a full-stack pharmacy management workspace for catalog, stock, purchasing and sales operations. The React interface connects to an Express API backed by PostgreSQL.

## Features

- Dashboard with revenue, stock, expiry and category analytics
- Medicine catalog with multiple batches, manufacturers and categories
- Inventory tracking, expiry alerts and adjustment history
- Supplier and customer records with transaction histories
- Purchase orders and pharmacy POS checkout with printable invoices
- Sales, purchase and inventory reports, CSV exports and an SQL demonstration workspace
- Staff accounts, role-based access and pharmacy settings
- Responsive layouts, dark mode and animated interactions

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, React Router, Lucide, Recharts, Framer Motion |
| Backend | Node.js, Express, PostgreSQL driver |
| Database | PostgreSQL 14+, SQL migrations, views and triggers |

## Repository layout

```text
backend/
  database/
    migrations/       Numbered SQL migrations
    migrate.js        Migration runner
    seed.js           Repeatable demonstration data
    README.md         Database guide
  src/                API routes, controllers and services
  .env.example        Backend configuration template
frontend/
  src/                Pages, layouts and shared components
  .env.example        Frontend configuration template
scripts/run-app.js    Starts both application processes
.env.example          Configuration reference
```

## Local setup

Install Node.js 22 or newer and PostgreSQL 14 or newer. Make sure the PostgreSQL service is running.

From the repository root, install the two applications' dependencies

```sh
npm run install:all
```

Create an empty PostgreSQL database named `mediflow` using your PostgreSQL administration tool, or run

```sh
createdb mediflow
```

Copy the configuration templates. In PowerShell, from the repository root, run

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

On macOS or Linux, use `cp` in place of `Copy-Item`.

Edit `backend/.env` for your PostgreSQL connection and application settings. The backend accepts `DATABASE_URL` or the individual `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD` settings. The template also lists the required application settings. Set `CLIENT_URL` to the frontend origin. Set `VITE_API_URL` in `frontend/.env` to the API base URL, normally `http://localhost:5000/api`.

Initialize the database from the repository root

```sh
npm run migrate
npm run seed
npm run dev
```

Open http://localhost:5173. The API normally runs at http://localhost:5000 and its health endpoint is http://localhost:5000/api/health.

The seed adds fictional catalog, supplier and customer records. Purchase and sale examples require an active staff record named `MediFlow Demo Staff`. It does not create staff accounts. A new installation therefore needs initial staff provisioning before sign-in or transaction examples can be used. The legacy sign-in demo presets are not provisioned by this seed.

## Commands

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run install:all` | Install backend and frontend dependencies |
| `npm run migrate` | Apply pending SQL migrations |
| `npm run seed` | Insert missing demonstration records |
| `npm run db:setup` | Run migrations followed by the seed |
| `npm run dev` | Start API and Vite development servers |
| `npm run dev:backend` | Start only the API development server |
| `npm run dev:frontend` | Start only the frontend development server |
| `npm run build:frontend` | Build the frontend |
| `npm start` | Build the frontend and start the API and local Vite preview |
| `npm run test:setup` | Check setup against a separate empty test database |

The preview server uses port 5173. For deployment, configure a suitable hosting environment for the built frontend and API.

## Database behavior

Migrations are tracked in `schema_migrations` and run in filename order in a transaction. The runner skips applied files and refuses to initialize an existing untracked MediFlow schema. See [the database guide](backend/database/README.md) for relationships and future migrations.

The seed uses stable demo identifiers and leaves existing rows unchanged. Use it on a development database intended for demonstration data. Existing transaction identifiers or batches cause the corresponding examples to be skipped.

## Setup verification

Create a separate empty database named `mediflow_test_local`. Set `TEST_DATABASE_URL` to its PostgreSQL connection string in your terminal, then run `npm run test:setup` from the root. The test refuses databases with other name prefixes or existing public tables. It applies migrations and seeds, checks repeat runs, starts both servers, and checks API database health and frontend configuration. It leaves the test database in place. Staff-dependent transactions and signed-in workflows require separate verification.

## Troubleshooting

- **Connection refused** — Check that PostgreSQL is running and the configured host and port match.
- **Database does not exist** — Create `mediflow` before running migrations.
- **Untracked schema error** — The database already contains MediFlow tables without migration history. Do not reset it. Have the existing schema reviewed before establishing a migration baseline.
- **Port already in use** — Stop the other local process or adjust the application ports and corresponding URLs.
- **Frontend cannot reach the API** — Check the API process, `VITE_API_URL` and `CLIENT_URL`. Restart Vite after changing its environment file.
- **No transaction examples** — The seed requires an active staff record named `MediFlow Demo Staff`.

## Collaboration

Commit changes on a feature branch and open a pull request describing the change and checks performed. Include new migrations with schema changes and retain the lockfiles. Keep local environment files and generated build outputs out of commits.

Before pushing, run from the repository root

```sh
npm run build:frontend
git status
git diff
git add README.md .gitignore .env.example package.json scripts backend/database backend/.env.example
git diff --cached
git commit -m "Prepare repeatable database setup and collaboration guide"
git push
```

Adjust the staged paths to include other intended changes. If this directory is not yet a Git repository, initialize it with `git init` and connect your GitHub repository with `git remote add origin <repository-url>` before pushing.
