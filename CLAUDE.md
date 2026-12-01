# Pantebanken (repo: kvitteringsappen)

Web app for tracking pant money (bottle-deposit slips) for a group, primarily school classes.
Live at https://pantelappen-app.vercel.app. Vercel deploys `main`.

## Current work
Moving from one public class kasse to private kasser per group, with Google login and a landing page.
- **Plan:** [docs/plan/2026-11-30-kasser-plan.md](docs/plan/2026-11-30-kasser-plan.md). It has 8 steps; confirm with the user between steps.
- **Branches:** one branch per step, made from `main` (e.g. `feature/forside` for step 5), merged to `main` through a PR when the step is done. Steps 1–4 (`feature/kasser`) were merged in PR #1, so they are live. Until step 7 (cutover), production has Google in Testing mode, no `vercel.json`, and old RLS on the entry tables; that is accepted, the class doesn't need the app meanwhile.
- **Status and next step:** the newest file in [docs/logg/](docs/logg/).

## Stack and commands
React 19, TypeScript 6 (locked to 6.0.x because of typescript-eslint), Vite 8, Tailwind CSS v4 (CSS-first tokens in `src/index.css`), React Router 8 (`createBrowserRouter`), TanStack Query 5, Supabase (Postgres + Auth), lucide-react, Vitest.

`npm run dev` · `npm test` · `npm run lint` · `npm run build`. Run test, lint and build after every step.

## Conventions
- All user-facing text is Norwegian bokmål and lives in `src/lib/content/*`, never inline in components.
- Folders:
  - `components/ui/`: generic primitives
  - `components/sections/<area>/`: page-specific parts
  - `components/layout/`: providers, nav, route guards
- Context goes in `src/lib/<area>/`, the provider in `components/layout/`, and the hook in `src/hooks/`.
- Code and the database say `group`; the UI says «kasse». Roles: `owner` / `editor` / `viewer`.
- Amounts are stored in øre (integers). Dates are `YYYY-MM-DD`. Deleting means setting `deleted_at`.
- Code comments are in Norwegian, matching the existing code.

## Security rules (the user's priority)
- **Database functions:**
  - No dynamic SQL (`EXECUTE`).
  - `SECURITY DEFINER` only together with `set search_path = ''` and fully qualified names.
  - Check authorization inside the function with `auth.uid()`, and never take the caller's id as a parameter.
  - RLS helper functions live in schema `private`.
- **Database access:** RLS on every table, least-privilege grants (column-level on entry tables), and nothing granted to `anon`.
- **Frontend:**
  - Use only supabase-js query builders, and never put user input inside `.or()`/`.filter()` strings.
  - No `dangerouslySetInnerHTML`.
  - Redirects go through `safeReturnPath` (`src/lib/auth/returnPath.ts`).
- **Keys:** only the publishable key goes in the frontend. The Google client secret lives only in the Supabase dashboard.
- **Tests at three layers:** Vitest unit tests, React Testing Library component tests, and pgTAP database tests that end in `rollback`.

## Supabase
- SQL is run by hand in the dashboard SQL Editor.
  - `supabase/schema.sql` is the fresh install and is idempotent.
  - `supabase/migrations/` holds one-time changes to the live database.
- Database types are hand-written in `src/types/database.ts`, in the format `supabase gen types` produces.
