# Plan: Landing page + private kasser for any group (Pantebanken)

## Context
Pantebanken now works in production (pantelappen-app.vercel.app). It was built for one class: one shared kasse, anyone can read without logging in (RLS `to anon`), and admins are added by hand in the `admins` table. The direction is changing: **anyone can use it, but it is primarily for school classes.** Signed-out visitors should see a **landing page**. The **Oversikt dashboard moves behind login**.

This is a **small hobby project with low traffic**:
- No rate limiting, caching or scaling work.
- A minute of downtime at cutover is fine.
- **Security is the focus.** Every step follows the security rules below and is proven by tests.

**Decisions made in this session**
- **One kasse per group.** Anyone can sign in and create a kasse (a class, a team, a family). Data is private to its members. The class's existing data moves into its own kasse.
- **Viewers need an account** and join with an **invite code or link**.
- **Login with Google only.** Supabase OAuth; this is also good practice with Google Cloud.

**Naming rule:** code and database say `group`; the Norwegian UI says **"kasse"** (e.g. «Opprett en kasse», «Bli med i en kasse»).
**Roles:** `owner` (manages the kasse and its members), `editor` (can register entries), `viewer` (read only). Joining with a code gives `viewer`.

---

## Target flows
| Who | Goes to | Gets |
|---|---|---|
| Signed out | `/` | Landing page with «Kom i gang» and «Logg inn» |
| Signed out | any app route, e.g. `/oversikt` | Redirect to `/logg-inn`, then back to that route after Google login |
| Signed in, no kasse | any app route | `/kom-i-gang`: create a kasse, or enter an invite code |
| Anyone | `/bli-med/:code` | Logs in if needed, joins as viewer, lands on `/oversikt` |
| Signed in with a kasse | `/` | Redirect to `/oversikt` |
| Viewer | `/registrer` | "No access" message; the Registrer nav item is hidden |

**Routes**
- **Public:** `/`, `/logg-inn`, `/bli-med/:code`, `*`
- **Signed in:** `/kom-i-gang`
- **Signed in with a kasse:** `/oversikt`, `/historikk`, `/utgifter`, `/registrer` (editor or owner), `/konto`, `/kasse` (step 8)

Today `/logg-inn` doubles as the Konto page. It is split into `/logg-inn` (public) and `/konto` (protected).

---

## Security rules (apply to every step; each rule has a test)

### SQL injection
1. **No dynamic SQL in any database function.** No `EXECUTE` and no string-built queries. Functions are written in `language sql` where possible, so dynamic SQL is impossible. Use `plpgsql` only where conditions are needed, and still without `EXECUTE`. Parameters used in static SQL are bound by Postgres and never parsed as SQL.
   *Test:* a catalog check asserts that no function in `public` or `private` contains `execute`.
2. **Frontend only uses supabase-js query builders** (`.eq`, `.insert`, `.rpc`), which PostgREST sends as parameters.
   - Never interpolate user input into `.or()` or `.filter()` strings. That is the one place PostgREST filter syntax can be injected.
   - No raw SQL is sent from the client.
   *Test:* a grep in step 7 confirms there are no `.or(`/`.filter(` calls with template strings.
3. **Typed and constrained inputs in the database.** `p_role` is an enum `public.group_role`, so any other value fails to cast. Database CHECK constraints:
   - kasse name: 1–60 characters
   - invite code: `^[A-HJ-NP-Z2-9]{8}$`
   - existing limits on amounts and text

   The client validates too (`normalizeInviteCode`), but the database is the real gate.
   *Test:* injection-style strings such as `'); drop table public.pant_entries; --` and `' or '1'='1` are stored literally as a kasse name (or rejected), are never matched as a code, and every table still exists afterwards.

### Access control (keeps rules 1–3 meaningful)
4. **`SECURITY DEFINER` functions:**
   - Always `set search_path = ''`, with fully qualified names (`public.groups`, `extensions.gen_random_bytes`). This blocks search-path hijacking.
   - Each function checks authorization itself (`auth.uid() is not null` plus an owner or member check), because it bypasses RLS.
   - The caller's identity always comes from `auth.uid()` and is **never** taken as a parameter.
   *Test:* catalog check that all definer functions have `search_path=""`, plus a behavior test for each function as a non-owner.
5. **Helpers in a `private` schema that the API doesn't expose.** `private.is_group_member`, `private.can_write_group` and `private.is_group_owner` are used by RLS policies but cannot be called through `/rest/v1/rpc`. Only the intended RPCs live in `public`.
6. **Explicit privileges:**
   - `revoke execute … from public, anon` on every function, then `grant execute` to `authenticated` only where it is needed.
   - `groups` and `group_members` get **select only**; all writes go through RPCs.
   - `pant_entries` and `expenses` get **column-level** grants:
     - insert: `group_id, amount_ore, <date>, note/description`
     - update: `amount_ore, <date>, note/description, deleted_at`

     So a client cannot move an entry to another kasse or forge `created_at`/`id`.
   *Test:* `has_function_privilege('anon', …)` is false, and updating `group_id` fails with 42501.
7. **RLS on every table**, and anon gets nothing after cutover. *Test:* RLS tests impersonate anon and four different users (below). Also run **Supabase Security Advisor**.

### Frontend
8. **No `dangerouslySetInnerHTML`.** Kasse names and Google names are user-controlled; React escapes them. *Test:* a kasse named `<img src=x onerror=alert(1)>` renders as text.
9. **No open redirect.** `safeReturnPath()` accepts only internal `/…` paths. The OAuth `redirectTo` is `origin + safeReturnPath(from)`, and the Supabase redirect allow-list is a second gate.
10. **Privacy:** `get_group_members` returns name and role only, never email. Only the publishable key is used in the frontend (unchanged).

---

## Database (Supabase)
Two migration files, so the live app keeps working until cutover:

**`supabase/migrations/2026-11-30_1_kasser.sql`: additive, safe to run while the old app is live**
- Enum `group_role` (`owner`, `editor`, `viewer`).
- `groups` table: `id`, `name`, `invite_code` (unique, generated from `extensions.gen_random_bytes`, not `random()`), `created_at`, `updated_at`, reusing the `set_updated_at()` trigger.
- `group_members` table: `group_id`, `user_id`, `role`, `created_at`, primary key `(group_id, user_id)`.
- `private` schema with the three helper functions (rules 4–5).
- Public RPCs:
  - `create_group(name)` creates the group and the owner row in one transaction.
  - `join_group(code)` adds the caller as viewer with `on conflict do nothing`, so an owner never loses their role, and returns the `group_id`.
  - For step 8: `get_group_members(gid)`, `set_member_role`, `remove_member`, `regenerate_invite_code`, `rename_group`. These functions refuse to remove or demote the last owner.
- RLS plus select-only grants on the new tables.
- A **nullable** `group_id` column on `pant_entries` and `expenses`, plus an index on `(group_id, date desc) where deleted_at is null`.
- Backfill: create the class's kasse, set `group_id` on all rows, and copy everyone in `admins` in as `owner`.

**`supabase/migrations/2026-11-30_2_cutover.sql`: run when the new frontend is deployed**
- Part A gave `group_id` a temporary default (the class kasse, `d955f930-63a6-4f0c-9e48-bbef38c957ff`) so rows saved by the old app still land in that kasse. Part B first sets `group_id` on any rows that are still null, then drops the default and makes `group_id` `not null`.
- New entry policies:
  - **select:** `private.is_group_member(group_id) and (deleted_at is null or private.can_write_group(group_id))`
  - **insert/update:** `private.can_write_group(group_id)`, applied in both `using` and `with check`
- Swap the table-level grants for column-level grants (rule 6).
- `revoke all … from anon`, then drop `is_admin()` and the `admins` table.
- End with `notify pgrst, 'reload schema';` so the API sees the changes at once.
- **Before running:** check that the SQL Editor is open in the same project as `VITE_SUPABASE_URL` in `.env` (the project ref in the dashboard URL). In step 2, part A was first run in the wrong project.

Also update `supabase/schema.sql` to the final state for fresh installs, keeping it idempotent. This happens in step 7, together with part B, so the two are written once and checked against the same pgTAP tests (moved from step 6 on 2026-12-01).

---

## Frontend
Follow the existing patterns:
- Context in `src/lib/…`, provider in `src/components/layout/`, hook in `src/hooks/`.
- All copy in `src/lib/content/*`.
- Reuse the UI primitives in `src/components/ui/`.

- **Auth**: `src/lib/auth/AuthContext.ts` and `src/components/layout/AuthProvider.tsx`
  - Add `signInWithGoogle(returnTo)` using `signInWithOAuth`.
  - Remove `isAdmin`, `adminCheckError`, `isCheckingAdmin`, `recheckAdmin` and the `is_admin` query.
  - On `signOut`, call `queryClient.clear()`.
  - In `src/lib/supabase.ts`, set `flowType: 'pkce'`. Check current supabase-js docs for this first.
- **Active kasse**: new `src/lib/group/GroupContext.ts`, `src/components/layout/GroupProvider.tsx` and `src/hooks/useActiveGroup.ts`
  - Exposes `groups`, `activeGroup`, `role`, `canWrite`, `isOwner` and `setActiveGroupId`.
  - The active kasse id is stored in localStorage and checked with `pickActiveGroup`.
  - The memberships query is `group_members.select('role, groups(id,name,invite_code)')`.
- **Data hooks**:
  - In `usePantEntries.ts` and `useExpenses.ts`, add `.eq('group_id', id)`. The query key becomes `[...baseKey, groupId]`. The query is enabled only when a kasse is active.
  - In `useCreateEntry.ts`, add `group_id` from context, so the forms stay unchanged.
  - Invalidation in `useUpdateEntry.ts` already matches on the key prefix, so it needs no change.
  - New hooks: `useCreateGroup` and `useJoinGroup`.
- **`isAdmin` → `canWrite`** in:
  - `AppLayout.tsx`, `navigation.ts` (`resolveNavItems(canWrite)`)
  - `BalanceCard.tsx`, `LedgerView.tsx`
  - `RegisterPage.tsx`, `LoginPage.tsx`
- **Router** (`src/router.tsx`):
  - `PublicLayout` (new, no bottom nav) wraps `/`, `/logg-inn`, `/bli-med/:code` and `*`.
  - `RequireAuth` (new) wraps `/kom-i-gang`.
  - `RequireGroup` (new) wraps the existing `AppLayout`, which wraps the app routes.
  - The guards are components that use `<Navigate>` with `state.from`. React Router 8 has no documented SPA pattern for this.
- **Pages**:
  - New: `LandingPage`, `OnboardingPage`, `JoinPage`, `AccountPage` (`/konto`, showing the invite code and link, the kasse switcher if the user has more than one, and sign out).
  - `LoginPage` becomes a single Google button.
- **AppLayout header**: the tagline shows the active kasse's name.

---

## Tests (three layers)

### 1. Unit tests: Vitest, in `src/lib/*.test.ts` (existing setup, 74 tests today)
- **`safeReturnPath`:**
  - accepts `/oversikt` and `/bli-med/ABCD2345?x=1`
  - rejects `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:alert(1)`, `%2F%2Fevil.com`, `''` and `undefined`, falling back to `/oversikt`
- **`normalizeInviteCode`:**
  - turns `' abcd-2345 '` into `ABCD2345`
  - rejects wrong length, `0/O/1/I`, `' or '1'='1` and `'; drop table--`
- **`pickActiveGroup`:** uses the stored id if the user is a member, falls back to the first kasse if not, and returns null when there are no kasser.
- **`resolveNavItems(canWrite)`:** viewers get no Registrer; editors get it as the primary item.

### 2. Component tests: React Testing Library + jsdom (new dev dependencies)
- **Setup:** install `@testing-library/react`, `@testing-library/jest-dom` and `jsdom`, then set up per-file jsdom (check current Vitest 5 docs).
- **Approach:** render with `createMemoryRouter`, and pass test values straight into the exported `AuthContext`/`GroupContext`, so no Supabase calls are made.
- **Cases:**
  - `RequireAuth`: signed out redirects to `/logg-inn` and keeps `from`; while loading it shows a status message.
  - `RequireGroup`: a user with no kasser goes to `/kom-i-gang`.
  - `/`: signed out shows the landing page (one h1, CTAs); signed in redirects to `/oversikt`.
  - Nav and `RegisterPage`: a viewer sees no Registrer and gets the no-access alert on `/registrer`.
  - XSS: a kasse name containing `<img src=x onerror=alert(1)>` renders as text, and no `img` element appears.
  - `JoinPage`: an invalid code shows an error and **never calls** `join_group` (the hook is mocked).
  - Data hooks: `useCreatePant` sends the active kasse's `group_id`, and the reads filter on `group_id` (Supabase client mocked).

### 3. Database security tests: pgTAP in the Supabase SQL Editor
- **Setup:** enable the `pgtap` extension under Dashboard → Database → Extensions.
- **Files:** `supabase/tests/01_kasser_test.sql` (after part A) and `supabase/tests/02_rls_entries_test.sql` (after part B).
- **How they run:** each file runs in **one transaction that ends with `rollback`**. It creates fake test users in `auth.users`, impersonates them with `set local role` and `request.jwt.claims`, and leaves **no data behind**. The same files also work later with `supabase test db` if the Supabase CLI is installed.
- **Cast:** anon, A (owner of kasse 1), B (owner of kasse 2), C (viewer in 1), D (editor in 1).

Cases:
- **Isolation:**
  - A sees only kasse 1; B sees only kasse 2.
  - Anon sees nothing and cannot execute any RPC.
- **Viewer C:** can read, but cannot insert or update, and cannot see soft-deleted rows.
- **Editor D:**
  - can insert in kasse 1, but **not** with kasse 2's `group_id`
  - cannot change `group_id`, `id` or `created_at` (42501)
- **Direct writes:** inserting or updating `groups`/`group_members` directly is refused; only the RPCs work.
- **`join_group`:**
  - a wrong code raises an error
  - joining twice creates no duplicate, and an owner joining their own kasse stays owner
  - an old code stops working after `regenerate_invite_code`
- **Member management:**
  - `set_member_role` and `remove_member` refuse non-owners
  - they refuse to demote or remove the last owner
  - an invalid role string is refused
- **`get_group_members`:** refused for a kasse you are not a member of; the result has no email column.
- **Injection:** `create_group('''); drop table public.pant_entries; --')` stores the name literally; `join_group(''' or ''1''=''1')` finds nothing; `to_regclass('public.pant_entries')` still exists afterwards.
- **Catalog checks:**
  - every definer function has `search_path=""`
  - no function source contains `execute`
  - every table in `public` has RLS enabled
  - the `private.*` functions are not executable by anon

**Dry-run before going live:** in step 7, run part B **plus** `02_rls_entries_test.sql` together in one transaction that ends with `rollback`. That tests the cutover against the real data without changing anything. Then run it for real.

---

## Steps for this session (confirm between each; tests are part of each step's "done")
Work on the branch `feature/kasser` and merge to `main` at step 7.

1. **Google login.** You set up Google Cloud and Supabase (checklist below). I add the Google button and keep the password form for now.
   *Done when:* you log in with Google with the **same user id** as before, and a student's or teacher's school account has been tested.
2. **Database, part A + `01_kasser_test.sql`.** I write both files; you run them in the SQL Editor.
   *Done when:* all pgTAP tests pass, verification shows one kasse with every row having a `group_id` and you as owner, and the live app is unchanged.
3. **Kasse state + scoped data + test setup.** Database types, `GroupProvider`, scoped hooks, `canWrite`, the helpers with unit tests, Testing Library installed, and the hook tests.
   *Done when:* the dashboard shows 358 kr, and `npm test`, `npm run lint` and `npm run build` are green.
4. **Routing, guards, onboarding**, with the component tests for the guards, nav, `JoinPage` and XSS.
   *Done when:* a second Google account can create its own kasse or join yours as a viewer, and the tests are green.
5. **Landing page.** Copy in `src/lib/content/landing.ts`, sections in `src/components/sections/landing/`:
   - Hero with CTAs and a static example card
   - «Slik fungerer det»
   - «Laget for klassen»
   - «Passer også for»
   - A final CTA

   Use the existing tiles, fonts and lucide icons. Add the landing-page render test.
6. **Generic copy + docs.**
   - Replace «Hei, klassen!», «Klassekassa» and «Klassens pantepenger» with the kasse name or neutral wording.
   - Update `loginContent`, `authText`, `registerText.noPermission` and «Tilbake til forsiden».
   - Update the meta description in `index.html`.
   - Update the README: setup, access table, and how to run the database tests.
   - (`schema.sql` moved to step 7.)
7. **Cutover.**
   - Add a `vercel.json` SPA rewrite; check first whether refreshing `/historikk` returns 404 today.
   - Run the grep for `.or(`/`.filter(`/`dangerouslySetInnerHTML`.
   - Write part B and update `schema.sql` to the final state (A + B). Remove the "Midlertidig" note in the README.
   - Dry-run part B with `02_rls_entries_test.sql`, then run it for real.
   - Fresh-install check: `schema.sql` in an empty project (or a transaction that ends in `rollback`) followed by both pgTAP files.
   - Google Auth Platform → Audience → **Publish app**. Only needed when people who aren't test users should be able to log in. Basic scopes need no app verification; only showing the app name and logo on Google's screen requires brand verification.
   - Run **Security Advisor**, merge to `main`, and test in production.
   - Optionally, turn off the Email provider.
8. **Kasse page `/kasse`** (can move to the next session): members with roles, owner can promote, remove, generate a new code and rename, with component tests. Until it exists, teachers are promoted with one SQL line.

If the session gets long, run `/compact` or start a new session after step 4, with this plan as the handover.

## You do this outside the code (step 1)
1. **Google Cloud Console** → new project:
   - OAuth consent screen: External; scopes `openid`, `email`, `profile`. Keep the status on **Testing** during development, and add every account that tests under **Audience → Test users** (max 100). Publish in step 7.
   - Credentials → OAuth client (Web):
     - Origins: `http://localhost:5173` and `https://pantelappen-app.vercel.app`
     - Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
2. **Supabase → Authentication → Sign In / Providers → Google:** enable it, paste the client ID and secret, and turn **«Allow new users to sign up»** on.
3. **Supabase → Authentication → URL Configuration:**
   - Site URL: `https://pantelappen-app.vercel.app`
   - Redirect URLs: `http://localhost:5173/**` and `https://pantelappen-app.vercel.app/**`
4. **Supabase → Database → Extensions:** enable `pgtap` (step 2).

## Risks to watch
- **School and under-13 Google accounts** may be blocked from third-party sign-in. Test this in step 1. The fallback is a read-only share link, kept for later.
- **Password signups through the API:** they stay possible until the Email provider is turned off. They cannot confirm their email without SMTP, and with no kasse they see nothing.

## Verification (end to end)
- `npm test` (unit and component), `npm run lint` and `npm run build` are green after every step.
- Both pgTAP files pass, and Security Advisor shows no warnings for our tables or functions.
- **Browser, local and production:**
  - Signed out, `/` shows the landing page.
  - `/oversikt` → Google login → back to `/oversikt`.
  - A new user creates a kasse and sees an empty dashboard.
  - A second user joins through `/bli-med/<code>`, sees the data read-only and no Registrer.
  - The owner still sees the class's total (**370 kr / 3 pantelapper** on 2026-11-30; it was 358 kr before a 12 kr slip was added that day).
  - Refreshing a deep link works.
  - At 360 px wide there is no horizontal scrolling, and the contrast of the new landing elements is measured.

## Out of scope this session
Read-only share link, Feide login, rate limiting (low traffic), bundle size, the full accessibility review, CSV export, PWA.
