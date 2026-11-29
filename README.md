# NestFlow

[![CI](https://github.com/DeepLotwala/nestflow/actions/workflows/ci.yml/badge.svg)](https://github.com/DeepLotwala/nestflow/actions/workflows/ci.yml)

A lead-to-close CRM for small real estate teams. Portfolio project built to learn the domain and to demonstrate accessible, secure, modern full-stack work.

> **All data is synthetic.** No real leads, no scraped listings, no MLS data. Listings are mock records.

## Why this exists

Small real estate teams lose leads to slow follow-up and scattered spreadsheets. NestFlow models the core workflow: capture a lead, assign it fast, follow up, move it through a pipeline, and measure what works.

## Stack

Next.js (App Router) + TypeScript, Supabase (Postgres, Auth, Row-Level Security), Tailwind CSS, Playwright + axe for tests, GitHub Actions for CI, Vercel for the demo.

## Features (MVP)

- Role-based access: admin and agent
- Accessible public lead-capture form
- Lead list with search and filters
- Pipeline board plus an accessible list alternative
- Activity timeline and follow-up tasks
- Mock listings linked to leads
- Speed-to-lead: round-robin assignment and a first-contact task
- Dashboard: leads by source, stage conversion, response time

See [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) and [docs/BACKLOG.md](docs/BACKLOG.md).

## Getting started

```bash
cp .env.example .env.local   # add your Supabase URL and keys
npm install
npx supabase db push         # applies supabase/migrations
npm run dev
```

### Seeding synthetic demo data

`npm run seed` creates an idempotent demo team (`NestFlow Demo Realty`, slug `nestflow-demo`) with 1 admin, 3 agents, 7 pipeline stages, 40 synthetic leads (`@example.com` emails and `555-01xx` phones), 5 mock listings, linked listings, tasks, and activities. Rerunning resets only the demo team.

For safety, the script refuses to run unless `ALLOW_SEED=true`, `NEXT_PUBLIC_SUPABASE_URL` is listed in `SEED_ALLOWED_SUPABASE_URLS`, and `SEED_DEMO_PASSWORD` is set:

```bash
ALLOW_SEED=true \
SEED_ALLOWED_SUPABASE_URLS="$NEXT_PUBLIC_SUPABASE_URL" \
SEED_DEMO_PASSWORD="your-demo-password" \
npm run seed
```

Demo logins (all use the password from `SEED_DEMO_PASSWORD`):

- Admin: `demo-admin@example.com`
- Agent 1: `demo-agent-1@example.com`
- Agent 2: `demo-agent-2@example.com`
- Agent 3: `demo-agent-3@example.com`

## Accessibility

Target: WCAG 2.2 AA. axe runs in CI. Reports are linked here once available.

## Design decisions

- **In-memory rate limiting for the demo:** Public lead capture (`/api/capture/[slug]`) and email sending (`sendLeadEmailAction`) use an in-memory sliding-window rate limiter (`src/lib/rate-limit.ts`). It is kept in-memory for this single-instance portfolio demo to avoid extra infrastructure dependencies; for a multi-instance or serverless production deployment, swap `checkRateLimit` for a shared store such as Upstash Redis or a Postgres rate-limit table.
- **Deployment:** See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel environment variables, Supabase Site/Redirect URLs, and security headers.

## Status

In progress. See the backlog.
