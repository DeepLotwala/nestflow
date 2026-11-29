# Backlog

Each item = one small PR. Check acceptance criteria before moving on.

## Milestone 1: Foundation (week 1)
- [x] **M1-1 Project setup.** Next.js + TS strict + Tailwind + ESLint + Prettier. *AC: `npm run build` and `lint` pass.*
- [x] **M1-2 CI.** GitHub Action runs lint, type-check, build. *AC: green badge in README.*
- [ ] **M1-3 Schema.** Apply `0001_init.sql` to a Supabase project. *AC: tables and RLS policies exist.*
- [x] **M1-4 Auth.** Email login, sign out, profile created on signup. *AC: user lands on dashboard shell.*
- [ ] **M1-5 RLS tests.** Agent cannot read another agent's lead; admin can. *AC: automated test proves it.*

## Milestone 2: Leads (week 2)
- [x] **M2-1 Lead list.** Search, filter by status and source. *AC: keyboard-usable table.*
- [x] **M2-2 Lead create/edit.** Validated form. *AC: server-side zod validation; labeled fields.*
- [x] **M2-3 Public capture form.** Server route with rate limit. *AC: creates lead with source; passes axe.*
- [x] **M2-4 Team members.** Admin-only team management, member invite, role & accepts_leads toggle, deactivation, password change. *AC: admin-only; team_id from profile; temp password shown once.*

## Milestone 3: Pipeline (week 3)
- [x] **M3-1 Board view.** Columns per stage. *AC: stage change persists.*
- [x] **M3-2 Accessible alternative.** Stage select on each card and a list view. *AC: full flow with keyboard only.*

## Milestone 4: Follow-up (week 4)
- [x] **M4-1 Activity timeline.** *AC: status changes auto-logged.*
- [x] **M4-2 Tasks.** Due today / overdue. *AC: agent sees only their tasks.*

## Milestone 5: Listings and speed-to-lead (week 5)
- [x] **M5-1 Listings CRUD (mock).**
- [x] **M5-2 Link listings to leads.**
- [x] **M5-3 Round-robin assignment + first-contact task.** *AC: 3 new leads go to 3 different agents.*

## Milestone 6: Insight (week 6)
- [x] **M6-1 Dashboard.** Leads by source, stage conversion, response time.
- [x] **M6-2 CSV import/export.** *AC: bad rows reported, not silently dropped.*

## Milestone 7: Quality (week 7)
- [x] **M7-1 Email templates (should have).**
- [x] **M7-2 Audit log.**
- [x] **M7-3 Playwright + axe in CI.** *AC: no serious or critical violations.*

## Milestone 8: Ship (week 8)
- [x] **M8-1 Seed script** with synthetic data and demo logins.
- [x] **M8-2 Deploy** to Vercel.
- [ ] **M8-3 README polish,** screenshots, demo video, case-study post.
