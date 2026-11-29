# Deployment Guide (Vercel + Supabase)

## 1. Supabase Setup

1. Create a Supabase project and apply all migrations in `supabase/migrations/`:
   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
2. In **Project Settings → API**, copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY` (server-only)
3. In **Authentication → URL Configuration**:
   - **Site URL**: `https://<your-app>.vercel.app`
   - **Redirect URLs**:
     - `https://<your-app>.vercel.app/auth/callback`
     - `http://localhost:3000/auth/callback`

## 2. Vercel Environment Variables

Set these in **Vercel Project → Settings → Environment Variables**:

| Variable                        | Required | Scope       | Notes                                                                              |
| ------------------------------- | -------- | ----------- | ---------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Yes      | All         | Supabase project URL                                                               |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes      | All         | Supabase anon key                                                                  |
| `SUPABASE_SERVICE_ROLE_KEY`     | Yes      | Server only | Never expose to client                                                             |
| `DEMO_MODE`                     | Optional | Server only | Set `true` for public demo (`Demo with sample data` banner + disables email sends) |
| `RESEND_API_KEY`                | Optional | Server only | Required only when `DEMO_MODE` is not `true`                                       |
| `RESEND_FROM_EMAIL`             | Optional | Server only | Verified Resend sender (e.g. `NestFlow <hello@yourdomain.com>`)                    |
| `EMAIL_ALLOWLIST`               | Optional | Server only | Comma-separated recipient allow-list in non-production                             |

## 3. Optional: Seed Demo Data

To populate the demo team (`NestFlow Demo Realty`) with synthetic leads, mock listings, tasks, and activities, run the seed script once against your target Supabase project:

```bash
ALLOW_SEED=true \
SEED_ALLOWED_SUPABASE_URLS="https://<your-project-ref>.supabase.co" \
SEED_DEMO_PASSWORD="<strong-demo-password>" \
npm run seed
```
