# Pantebanken

En felles kasse for pantelapper. Registrer pant og utgifter, og se saldoen, når det sist ble pantet, og ukestatistikk.
Laget først og fremst for skoleklasser, men passer for alle grupper som samler pant til noe felles.

- Alle kan logge inn med Google og opprette en **kasse**. Dataene i en kasse er private for dem som er med i den.
- Andre blir med med en **invitasjonskode eller -lenke**, og kan da lese.
- Eieren bestemmer hvem som kan registrere.

Live: <https://pantelappen-app.vercel.app> (Vercel deployer `main`).

**Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Supabase (Postgres + Auth), Vitest og React Testing Library, pgTAP.

## Kom i gang

```bash
npm install
cp .env.example .env   # fyll inn verdiene, se under
npm run dev
```

| Kommando | Hva den gjør |
|---|---|
| `npm run dev` | Utviklingsserver på <http://localhost:5173> |
| `npm test` | Enhets- og komponenttester (Vitest) |
| `npm run test:watch` | Testene i watch-modus |
| `npm run lint` | ESLint |
| `npm run build` | Typesjekk og produksjonsbygg til `dist/` |
| `npm run preview` | Forhåndsvis produksjonsbygget |

## Sette opp Supabase (én gang)

### 1. Prosjekt og database
1. Opprett et gratis prosjekt på [supabase.com](https://supabase.com).
2. Gå til **Database → Extensions** og skru på `pgtap`. Den trengs bare for databasetestene.
3. Gå til **SQL Editor → New query**, lim inn hele [supabase/schema.sql](supabase/schema.sql) og trykk **Run**. Filen kan kjøres flere ganger.

   > **Midlertidig:** frem til cutover-migreringen (steg 7 i [planen](docs/plan/2026-11-30-kasser-plan.md)) beskriver `schema.sql` den gamle, offentlige utgaven. Kjør da også [supabase/migrations/2026-11-30_1_kasser.sql](supabase/migrations/2026-11-30_1_kasser.sql) etterpå. I steg 7 blir `schema.sql` oppdatert til den endelige utgaven.

4. Gå til **Project Settings → API Keys** og kopier *Project URL* og *Publishable key* inn i `.env`. Bruk aldri secret- eller service_role-nøkkelen i frontend.

### 2. Google-innlogging
1. **Google Cloud Console** → nytt prosjekt → **Google Auth Platform**:
   - **Audience:** External. Mens appen står på «Testing», kan bare kontoene under **Test users** logge inn (maks 100). Trykk **Publish app** når alle skal kunne logge inn.
   - **Data Access:** omfangene `openid`, `email` og `profile`.
   - **Clients → Create client** (Web application):
     - Authorized JavaScript origins: `http://localhost:5173` og produksjonsadressen
     - Authorized redirect URI: `https://<prosjekt-id>.supabase.co/auth/v1/callback`
2. **Supabase → Authentication → Sign In / Providers → Google:** skru på, lim inn client ID og client secret, og la «Allow new users to sign up» være på. Client secret skal bare ligge her, aldri i repoet.
3. **Supabase → Authentication → URL Configuration:**
   - Site URL: produksjonsadressen
   - Redirect URLs: `http://localhost:5173/**` og `https://<produksjonsadressen>/**`

### 3. Gi noen skrivetilgang
De som blir med med en kode, får rollen `viewer`. Inntil kassesiden finnes (steg 8), gjør eieren en lærer eller kasserer til `editor` i **SQL Editor**:

```sql
update public.group_members
set role = 'editor'
where group_id = (select id from public.groups where invite_code = 'ABCD2345')
  and user_id = (select id from auth.users where email = 'laerer@skole.no');
```

Bytt ut koden og e-posten. Koden står på **Konto**-siden for eieren. SQL Editor kjører som administrator, så RLS stopper ikke denne kommandoen. Appen selv kan ikke endre roller direkte.

## Tilgang

Dette er tilgangen etter cutover (steg 7). Tilgangen håndheves av Row Level Security og rettigheter i databasen. Rutevaktene i appen styrer bare hva som vises.

| Hvem | Kasser og medlemmer | Pantelapper og utgifter i kassen |
|---|---|---|
| Ikke innlogget | ❌ ingenting | ❌ ingenting |
| Innlogget, ikke med | Kan opprette en kasse, eller bli med med en kode | ❌ |
| `viewer` (leser) | Ser kassen sin | Leser aktive rader |
| `editor` (redigerer) | Ser kassen sin | Leser også slettede, og kan registrere, endre og slette |
| `owner` (eier) | Som redigerer, og ser invitasjonskoden. Fra steg 8: endrer roller, fjerner medlemmer, lager ny kode og gir nytt navn. | Som redigerer |

- **Ingen sletter permanent.** Å slette betyr å sette `deleted_at`.
- **Kasser og medlemskap endres bare gjennom databasefunksjoner** (`create_group`, `join_group` …). De sjekker hvem du er med `auth.uid()`.
- **Beløp lagres i øre** (`amount_ore`, heltall), så summer aldri får avrundingsfeil. Datoer er `YYYY-MM-DD`.

## Tester

| Lag | Hvor | Kjøres med |
|---|---|---|
| Enhetstester | `src/lib/**/*.test.ts` | `npm test` |
| Komponent- og rutetester | `src/**/*.test.tsx` (jsdom, Supabase mocket) | `npm test` |
| Databasetester (pgTAP) | [supabase/tests/](supabase/tests/) | SQL Editor, se under |

### Databasetestene
1. Sjekk at SQL Editor er åpen i **samme prosjekt** som `VITE_SUPABASE_URL` i `.env` (prosjekt-ID-en står i adressen til dashboardet).
2. Lim inn hele testfilen og trykk **Run**:
   - [01_kasser_test.sql](supabase/tests/01_kasser_test.sql) tester kasser, medlemskap, RPC-er, injeksjonsforsøk og katalogsjekker.
   - `02_rls_entries_test.sql` tester tilgangen til pantelapper og utgifter. Den kommer i steg 7.
3. Første linje i resultatet sier om alle testene bestod. Under står én linje per test.

Hver fil kjører i én transaksjon som avsluttes med `rollback`. Testbrukerne og testkassene forsvinner igjen, og ingen ekte data endres. Med Supabase CLI kan de samme filene kjøres med `supabase test db`.

## Merk: gratisprosjekter settes på pause

Supabase pauser gratisprosjekter etter rundt en uke uten aktivitet (f.eks. i ferier).
Gjenopprett prosjektet fra dashboardet. Dataene blir ikke borte.
