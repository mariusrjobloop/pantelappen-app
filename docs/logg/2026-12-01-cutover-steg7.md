# Logg: steg 7, cutover (1. desember 2026)

> Fortsettelse av [2026-12-01-tekster-steg6.md](2026-12-01-tekster-steg6.md).
> Plan: [docs/plan/2026-11-30-kasser-plan.md](../plan/2026-11-30-kasser-plan.md).

## 1. Status

| Steg | Innhold | Status |
|---|---|---|
| 1–6 | Google, database A, kassetilstand, rutevakter, forsiden, tekster | ✅ Merget til `main` (PR #1–#3) |
| 7 | Cutover | 🟡 Kode og SQL ferdig og testet lokalt, pushet på `feature/cutover`. **Venter på at du kjører migreringen** (se avsnitt 3). |
| 8 | Kassesiden | ⏳ |

## 2. Hva er nytt (branch `feature/cutover`)

| Fil | Innhold |
|---|---|
| `vercel.json` | SPA-rewrite, slik Vercel anbefaler for Vite. **Før:** `/historikk`, `/oversikt` og `/bli-med/…` ga 404 i produksjon. Bare `/` virket. |
| `supabase/migrations/2026-11-30_2_cutover.sql` | Migrering B (se under) |
| `supabase/tests/02_rls_entries_test.sql` | 46 pgTAP-tester for pantelapper og utgifter |
| `supabase/schema.sql` | Sluttilstanden (A + B) for nye prosjekter: ingen `admins`, ingen anon, ingen klassekasse |
| `src/types/database.ts` | `group_id` kan ikke være tom, og `admins`/`is_admin` er fjernet |
| `README.md` | «Midlertidig»-merknaden er fjernet, og test 02 er beskrevet |

### Migrering B
Hele migreringen kjører i én transaksjon og kan kjøres på nytt.

0. **Stopper** hvis klassens kasse `d955f930-…` ikke finnes. Det er et vern mot å kjøre den i feil prosjekt.
1. **Rader uten kasse** flyttes til klassens kasse. Deretter blir `group_id` påkrevd, uten standardverdi.
2. **Nye RLS-regler, bare for `authenticated`:**
   - Medlemmer leser.
   - Slettede rader ser bare eier og redigerer.
   - Eier og redigerer oppretter og endrer, og bare i egen kasse.
3. **Kolonnevise rettigheter:**
   - insert: `group_id`, beløp, dato og notat/beskrivelse
   - update: beløp, dato, notat/beskrivelse og `deleted_at`
   - **anon har ingenting.** Ingen har `delete`.
4. **`is_admin()` og `admins`** fjernes.
5. **De gamle datoindeksene** fjernes. Indeksene på `(group_id, dato)` har tatt over.

Til slutt: `notify pgrst` og en kontrollspørring.

### Sjekket
- **Grep:** ingen `.or(`/`.filter(` mot Supabase og ingen `dangerouslySetInnerHTML`.
- **Kolonnene:** skjemaene sender bare kolonner som har fått rettighet.
- **Lokalt, i `supabase/postgres:17.12.0.005` i Docker** (samme roller som Supabase: `anon`, `authenticated`, `auth.uid()`):
  - **Produksjonshistorikken spilt av:** gammel `schema.sql` + data → del A → test 01 (63/63) → en rad «fra den gamle appen» uten kasse.
  - **Tørrkjøring** (B + 02 + rollback): 46/46. Databasen var uendret etterpå.
  - **Testene kan feile.** Fire svekkelser av B ble fanget, én om gangen:
    - hele tabellen kan oppdateres (3 tester feilet)
    - lesere ser slettede rader (3)
    - innsetting uten kassesjekk (8)
    - anon kan lese (3)
  - **Ekte kjøring av B:** kontrollen viste 0 rader uten kasse, `group_id` påkrevd, ingen anon-tilgang og `admins` borte. 01: 63/63, 02: 46/46. B kjørt én gang til: like resultater.
  - **Ny installasjon:** `schema.sql` to ganger i en tom database → 01: 63/63, 02: 46/46.
  - **Migrert = ny installasjon:** regler, rettigheter (tabell og kolonne), kolonner, funksjoner med rettigheter, RLS og indekser er sammenlignet. Ingen forskjell (102 linjer).
- `npm test` (111), `npm run lint` og `npm run build` er grønne.

**Ikke testet lokalt:** API-et (PostgREST) foran databasen. Lagring og endring fra appen testes i produksjon (avsnitt 3, punkt 5).

## 3. Gå live: dette gjør du

### 1. Merge PR-en
Da kommer `vercel.json` ut. Frontend virker med både gamle og nye regler, så rekkefølgen mellom PR og migrering er ikke kritisk.

Sjekk etter deployen:
- Åpne `https://pantelappen-app.vercel.app/historikk` direkte og trykk F5. Det skal ikke bli 404.
- Forsiden skal ha farger og fonter. Da er filene i `/assets/` levert direkte, og ikke skrevet om til `index.html`.

### 2. Riktig prosjekt
Prosjekt-ID-en i adressen til Supabase-dashboardet må være den samme som i `VITE_SUPABASE_URL` i `.env` (`xnfm…`).

### 3. Tørrkjøring (ingenting lagres)
1. Åpne SQL Editor → New query.
2. Lim inn hele tørrkjøringsfilen og trykk **Run**. Filen er generert fra del B + 02, og ligger på `C:\Users\mariu\AppData\Local\Temp\claude\1c8c69a8170f4cbe\51a0d138-2365-4a35-8919-9f3777e4f1c3\scratchpad\torrkjoring-steg7.sql`.
3. **Forventet første linje:** `# ✅ Alle 46 testene bestod`.
4. Står det ❌, eller kommer det en feilmelding: stopp og send meg resultatet. Ingenting er endret.

### 4. Kjør migreringen
1. Lim inn hele `supabase/migrations/2026-11-30_2_cutover.sql` og trykk **Run**.
2. **Forventet kontroll:**
   - `rader_uten_kasse = 0`
   - `group_id_kan_vaere_tom = false`
   - `anon_har_tilgang = false`
   - `admins_finnes = false`
   - `is_admin_finnes = false`
   - `klassens_pant_kr` er det samme som oversikten viste før
3. Kjør `supabase/tests/01_kasser_test.sql` (forventet 63/63) og `supabase/tests/02_rls_entries_test.sql` (46/46).

### 5. Test i produksjon
- [ ] Du (eier): `/oversikt` viser klassens tall som før.
- [ ] Eieren av «Privatpant» (konto 2) lagrer en pantelapp. **Dette er det åpne punktet fra steg 4.** Retter og sletter den, og trykker «Angre».
- [ ] Leseren (konto 3): ser tallene, men ikke Registrer. `/registrer` gir «ingen tilgang».
- [ ] Utlogget: `/oversikt` sender deg til innlogging. Invitasjonslenken virker.

### 6. Security Advisor
Supabase → **Advisors → Security Advisor**. Det skal ikke være advarsler for våre tabeller og funksjoner. Send meg det som står der, hvis noe dukker opp.

### Når du vil, uavhengig av resten
- **Google Auth Platform → Audience → Publish app,** når andre enn testbrukerne skal kunne logge inn. Vanlige omfang krever ikke verifisering av appen.
- **Valgfritt:** skru av Email-provideren i Supabase. Ingen logger inn med passord lenger.

## 4. Åpne punkter
- [ ] Gå live (avsnitt 3).
- [ ] Fra steg 4: invitasjonskoden kan leses av alle medlemmer i databasen. Tas i steg 8.
- [ ] Fra før: det andre Supabase-prosjektet, skolekonto og JSON-filen med client secret (se tidligere logger).

## 5. Start neste økt
```
Steg 8 i docs/plan/2026-11-30-kasser-plan.md: kassesiden /kasse.
Branch: ny fra main.
Ta også det åpne punktet om invitasjonskoden (kolonnevis select på groups uten invite_code + RPC for eieren).
Testet forrige steg: <fyll inn resultatet av avsnitt 3>.
```
