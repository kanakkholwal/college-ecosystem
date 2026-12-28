# College Ecosystem

> An open-source campus platform for NIT Hamirpur: results, syllabus, timetables, hostels and community in one place. Built and run by students.

[![License: MPL 2.0](https://img.shields.io/badge/License-MPL_2.0-brightgreen.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/Bun-1.3-F9F1E1?logo=bun&logoColor=black)](https://bun.sh/)
[![TanStack Start](https://img.shields.io/badge/TanStack_Start-React_19-FF4154?logo=react&logoColor=white)](https://tanstack.com/start)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.com/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[![Screenshot of app.nith.eu.org](screenshot.png)](https://app.nith.eu.org)

[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/kanakkholwal/college-ecosystem)

---

## Contents

- [What it does](#what-it-does)
- [Apps in this repo](#apps-in-this-repo)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

---

## What it does

The platform at [**app.nith.eu.org**](https://app.nith.eu.org) gathers what students check every day. Most of it works without an account; community and dashboard features use your `@nith.ac.in` Google account.

**Academics**
- Results with search, filters and college, batch, branch and class ranks
- Syllabus browser, academic calendar, class timetables and a free-classroom finder

**Community**
- Discussion posts with comments, campus polls and announcements

**Students and staff**
- Personal attendance tracker
- Hostel workspace: residents, rooms, room allotment, and outpasses from request to gate scan
- Role dashboards for students, CRs, faculty, wardens, chief wardens, guards and admins
- Admin tools: user management, result scraping and import, ranks, platform activity and traffic stats

**Around the app**
- In-app feedback that goes straight to the maintainers
- A public stats band with live visits, Google Analytics traffic and GitHub activity

---

## Apps in this repo

A Bun workspace orchestrated with Turborepo:

| App | What it does | Stack |
| --- | --- | --- |
| [`apps/platform`](apps/platform) | The web app at [app.nith.eu.org](https://app.nith.eu.org): every page, dashboard and API route | TanStack Start, React 19, Tailwind CSS 4, [baby-ui](https://baby-ui.nexonauts.com), Drizzle ORM, Better Auth |
| [`apps/server`](apps/server) | Result scraping from the college results site: single lookups, and bulk jobs on a queue that survive restarts | Hono on Cloudflare Workers (built with the `cf` CLI), Cloudflare Queues, Drizzle ORM |
| [`apps/mail-server`](apps/mail-server) | Transactional email (verification, password reset, notifications) | Next.js, React Email, Nodemailer |
| [`apps/go-server`](apps/go-server) | Experimental Go service, not deployed by CI | Go, Fiber |

All data lives in **one PostgreSQL database** on [Neon](https://neon.com).

---

## Architecture

```mermaid
graph LR
    Browser["Browser"] --> Platform["Platform<br/>(TanStack Start)"]
    Platform --> Postgres[("PostgreSQL<br/>(Neon)")]
    Platform --> Server["Scraper Worker<br/>(Hono)"]
    Platform --> Mail["Mail server"]
    Server --> Queue[["Cloudflare Queue"]]
    Queue --> Server
    Server --> Postgres
    Server --> Results["College results site"]
    Platform -. stats .-> GA["Google Analytics"]
    Platform -. stats .-> GitHub["GitHub API"]
```

```
college-ecosystem/
├── apps/
│   ├── platform/        # Web app: src/ (routes, features, actions, db), @/ (components)
│   ├── server/          # Result scraping Worker (Hono + Queues)
│   ├── mail-server/     # Email service and templates
│   └── go-server/       # Experimental Go service
├── .github/workflows/   # Azure and Cloudflare deploys, daily purge, manual platform deploys
├── docker-compose.yml   # Local full stack with Postgres
├── turbo.json
└── package.json         # Workspace root
```

---

## Tech stack

| Area | Tools |
| --- | --- |
| Framework | [TanStack Start](https://tanstack.com/start) and TanStack Router, React 19, TypeScript |
| UI | Tailwind CSS 4, [baby-ui](https://baby-ui.nexonauts.com) components, Recharts, Lucide |
| Data | PostgreSQL on [Neon](https://neon.com), [Drizzle ORM](https://orm.drizzle.team), TanStack Query |
| Auth | [Better Auth](https://www.better-auth.com) with Google sign-in and email and password |
| Forms and validation | React Hook Form, Zod |
| AI | [Vercel AI SDK](https://sdk.vercel.ai) with Google Gemini for document imports |
| Email | React Email, Nodemailer |
| Tooling | Bun, Turborepo, Biome, Drizzle Kit, Docker |
| Hosting | Azure Container Apps (platform, mail server) and Cloudflare Workers (scraper) via GitHub Actions |

---

## Getting started

### Prerequisites

- [Bun](https://bun.sh) 1.3 or newer and [Node.js](https://nodejs.org) 22 or newer
- A PostgreSQL database: a free [Neon](https://neon.com) project, or the Postgres in `docker-compose.yml`

### Run the platform locally

```bash
git clone https://github.com/kanakkholwal/college-ecosystem.git
cd college-ecosystem
bun install

# Configure env: database, auth and Google sign-in at minimum
cp apps/platform/.env.example apps/platform/.env.development

# Create the tables (Postgres needs the pg_trgm extension for result search)
cd apps/platform
bun run db:push:dev
cd ../..

bun run dev:platform   # http://localhost:3000
```

Other apps: `bun run dev:server` (the scraper Worker under `cf dev`) and `bun run dev:mail` (port 3001).

### Full stack with Docker

```bash
cp .env.example .env   # fill in the values
docker compose up --build
```

This starts the platform (3000), the mail server (3001) and Postgres (5432). The scraper is a Cloudflare Worker, so it runs outside Compose, and the platform and the Worker must use the same database:

- **Worker on the host:** create `apps/server/.dev.vars` with `DATABASE_URL` (the Compose Postgres at `localhost:5432`) and the same `SERVER_IDENTITY` as `.env`, then run `cd apps/server && bunx cf dev --host 0.0.0.0 --port 8787` so the container can reach it. Bind to all interfaces only on a trusted network.
- **Deployed Worker:** set `BASE_SERVER_URL` to its URL and `DATABASE_URL` in `.env` to the database the Worker writes to.

### Checks

```bash
bun run check                      # Biome lint and format
cd apps/platform && bun run build  # Vite build plus a full typecheck
```

---

## Deployment

Pushes to `main` deploy through GitHub Actions. Each workflow runs only when its own app changes, so one app's change doesn't redeploy the others.

| Workflow | Deploys | Runs when |
| --- | --- | --- |
| [`cd-azure-platform.yml`](.github/workflows/cd-azure-platform.yml) | Platform | `apps/platform/**` or the root `package.json` changes |
| [`cd-cloudflare-server.yml`](.github/workflows/cd-cloudflare-server.yml) | Scraper Worker and its queue consumer, on the secondary Cloudflare account | `apps/server/**` or the root `package.json` changes, or run by hand |
| [`cd-azure-mail.yml`](.github/workflows/cd-azure-mail.yml) | Mail server | `apps/mail-server/**` or the root `package.json` changes |
| [`cron-purge.yml`](.github/workflows/cron-purge.yml) | Daily clean-up of expired data | Every day at 03:00 IST |

Cloudflare Workers and Vercel deploys of the platform are available as manual workflows. A first Worker deploy, before its workflow exists on `main`, runs locally: `cd apps/server && bunx cf deploy`. Runtime env vars and secrets live on each container app and on the Worker, not in the workflows.

---

## Star history

<a href="https://www.star-history.com/?repos=kanakkholwal%2Fcollege-ecosystem&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=kanakkholwal/college-ecosystem&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=kanakkholwal/college-ecosystem&type=date&legend=top-left" />
   <img alt="Star history chart" src="https://api.star-history.com/chart?repos=kanakkholwal/college-ecosystem&type=date&legend=top-left" />
 </picture>
</a>

---

## Contributing

Contributions of every kind are welcome: code, design, docs and bug reports. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions and how to open a pull request. You can also report problems from inside the app with the **Feedback** button.

---

## License

[Mozilla Public License 2.0](LICENSE).
