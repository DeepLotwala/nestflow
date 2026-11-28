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

## Accessibility

Target: WCAG 2.2 AA. axe runs in CI. Reports are linked here once available.

## Design decisions

_Fill in as you build: why RLS, why a list alternative to the kanban, trade-offs, what you'd do next._

## Status

In progress. See the backlog.
