# NovaTeam

Manages projects, tasks and team workload. Built with Next.js (App Router), TypeScript, SCSS Modules and SQL Server.

## Requirements

- Node.js 22 or later (24 LTS recommended)
- SQL Server 2019 or later with TCP/IP and SQL Server authentication enabled. LocalDB does not work, because it does not accept TCP connections.

## Setup

1. Run the scripts in `database/` in order:

   | Script | Purpose |
   | --- | --- |
   | `01_create_database.sql` | Creates the `NovaTeam` database (run in `master`) |
   | `02_create_tables.sql` | Creates `Developers`, `Projects` and `Tasks` |
   | `03_create_stored_procedures.sql` | Creates or updates the stored procedures |
   | `04_seed_sample_data.sql` | Optional sample data, for development only |
   | `05_create_app_user.sql` | Creates the application user (set a password first) |
   | `06_create_users.sql` | Creates `Users` and its stored procedures |
   | `07_create_roles_and_permissions.sql` | Creates roles, modules and permissions, and links developers to users |
   | `08_create_project_members.sql` | Creates project members and fills them from existing tasks |
   | `09_create_app_settings.sql` | Creates the platform settings (name, company, color, language and logo) |
   | `10_create_marketing_incidents.sql` | Creates marketing incidents and their images |
   | `11_create_finance.sql` | Creates companies, contracts and billing statements |
   | `12_create_human_resources.sql` | Creates the team records for human resources |
   | `13_create_role_management.sql` | Adds names in both languages and role types so roles can be created and renamed |
   | `14_create_task_activity.sql` | Stores task observations and status history, and lets collaborator roles open the dashboard |
   | `15_create_task_attachments.sql` | Stores the files attached to tasks (images, PDF, Office documents, text and ZIP) |
   | `16_add_soft_delete.sql` | Adds soft delete (DeletedAt, DeletedBy) to every record and lets a role count as a developer |

   Run scripts 02 to 04 and 06 to 16 while connected to the `NovaTeam` database.

2. Copy `.env.example` to `.env` and fill in the database values and `SESSION_SECRET` (at least 32 random characters). Never commit `.env`.

3. Install, create the first user and start:

   ```bash
   npm install
   npm run user:create
   npm run dev
   ```

   The application runs at http://localhost:3000.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | Type checking |
| `npm run lint` | Linting |
| `npm run user:create` | Creates a Super Admin who can sign in; other users are created from the Team page |

## Deployment

Every push to `main` runs `.github/workflows/deploy-azure.yml`: it installs, lints, type-checks and builds the app (`output: "standalone"`), then deploys the package to Azure App Service.

The App Service `metnetgestion` (Linux, Node 26) is already configured:

- Environment variables: `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, `DB_ENCRYPT`, `DB_TRUST_SERVER_CERTIFICATE`, `SESSION_SECRET`, `APP_TIME_ZONE` and `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.
- Startup command: `node server.js`.
- GitHub signs in to Azure with OpenID Connect through the Entra ID app `github-metnetGestion-deploy`. It trusts only the `main` branch of this repository and has the *Website Contributor* role on `metnetgestion` only, so no password is stored in GitHub.

The workflow can also be started manually from the **Actions** tab.

## Structure

```
database/          SQL scripts
src/app/           Pages and API routes
src/components/    UI components, each with its SCSS module
src/lib/           Code shared by the browser and the server
src/lib/server/    Server-only code: configuration and database access
src/types/         Shared types
```

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/login` | Signs in with `email` and `password` |
| POST | `/api/auth/logout` | Signs out |
| GET | `/api/projects` | Projects with task counts |
| GET | `/api/projects/{id}/tasks` | Tasks of a project. Query: `status`, `assigneeId`, `page`, `pageSize` (max 200) |
| POST | `/api/tasks` | Creates a task |
| GET | `/api/developers` | Active developers |
| GET | `/api/dashboard/developer-workload` | Open tasks per developer |
| GET | `/api/dashboard/project-health` | Task counts per project |
| GET | `/api/dashboard/developer-delay-risk` | Delay prediction per developer |

Errors return `{ "error": string, "fields"?: object }`. Every endpoint except `/api/auth/*` requires a session and returns 401 without one. Sessions last 8 hours.
