# Instructions for AI coding tools

(Works as AGENTS.md. Copy to CLAUDE.md or .cursorrules if your tool expects that name.)

## Project
NestFlow: a real estate CRM demo. Read README.md, docs/REQUIREMENTS.md and docs/BACKLOG.md first.

## Rules
- Stack: Next.js App Router, TypeScript (strict), Supabase, Tailwind. Do not add other frameworks without asking.
- Work on ONE backlog item at a time. Keep changes small and reviewable. Explain what changed and why.
- Never commit secrets. Use .env.local and keep .env.example current.
- All database access respects Row-Level Security. Never use the service-role key in client code. Use it only in server routes that need it, such as the public lead-capture endpoint.
- Validate all input on the server (use zod). Rate-limit public endpoints.
- Data is synthetic only. Never add real personal data, scraped listings, or MLS data.
- Accessibility is a requirement, not polish: semantic HTML, labeled form fields, visible focus, keyboard operability, sufficient contrast. Drag-and-drop must have a keyboard-accessible alternative.
- Write tests: Playwright for flows, axe checks for pages you add.
- Schema changes go in a new numbered file under supabase/migrations. Do not edit applied migrations.
- If a requirement is unclear, ask instead of guessing.

## Efficiency
- Do not run the full build, a clean build, or the full test suite unless asked. Run the type check (`npx tsc --noEmit`) and only the tests for the feature you changed.
- Do not delete `.next` or `node_modules`.
- CI runs the full lint, build, and test suite on every pull request.

## Definition of done
Builds, lints, and type-checks; tests pass; axe shows no serious or critical violations on touched pages; README or docs updated if behavior changed.
