# Logg: Pantebanken blir «kasser for alle», økt 30. november 2026

> Overlevering til neste økt. Hele planen ligger i [docs/plan/2026-11-30-kasser-plan.md](../plan/2026-11-30-kasser-plan.md).

## 1. Hva vi bestemte

| Beslutning | Hvorfor |
|---|---|
| **En egen kasse per gruppe** (klasse, lag, familie) | Alle skal kunne bruke appen, men klassen er fortsatt hovedbruken. |
| **Forside for de som ikke er logget inn**; oversikten flyttes til `/oversikt` bak innlogging | Hver gruppes data er bare for medlemmene. |
| **Konto og invitasjonskode** for de som bare ser | En lesbar delelenke uten konto er utsatt (reserveløsning). |
| **Bare Google-innlogging** | Supabase sin innebygde e-post sender bare til medlemmer av Supabase-teamet, og Google krever ingen SMTP. God erfaring med Google Cloud. |
| **Roller:** eier, redigerer og leser (`owner` / `editor` / `viewer`) | Den som blir med via kode, får lesetilgang. Eieren gir skrivetilgang. |
| **Sikkerhet og tester først** | Lite hobbyprosjekt med lite trafikk, så ingen skalering. SQL-injeksjon og tilgang skal være bevist med tester. |
| **To migreringer:** A legger bare til, B bytter tilgangsreglene | Appen i produksjon virker helt til vi bytter over (steg 7). |

## 2. Status

| Steg | Innhold | Status |
|---|---|---|
| 1 | Google-innlogging | ✅ Testet lokalt: Konto viste «Du har skrivetilgang». Google ble koblet til samme bruker, så admin-tilgangen er beholdt. |
| 2 | Database del A + pgTAP-test | ✅ Migreringen er kjørt i Supabase, og alle 63 pgTAP-testene bestod der. |
| 3 | Kassetilstand, data per kasse, testoppsett | ⏳ Neste |
| 3–8 | Se planen | ⏳ |

### Steg 2: database del A
**Filer**
- `supabase/migrations/2026-11-30_1_kasser.sql`: enum `group_role`, tabellene `groups` og `group_members`, schema `private` med tre hjelpefunksjoner, sju RPC-er, RLS og rettigheter (bare lesing for innloggede, ingenting for anon), og `group_id` på `pant_entries`/`expenses`. Klassens data flyttes inn i kassen «Klassekassa», og alle i `admins` blir eier.
- `supabase/tests/01_kasser_test.sql`: 63 pgTAP-tester. Første linje i resultatet sier «✅ Alle 63 testene bestod» eller hvor mange som feilet.

**Valg underveis**
- Klassens kasse har fast id `d955f930-63a6-4f0c-9e48-bbef38c957ff`. Den er også standardverdi for `group_id`, så pantelapper den gamle appen lagrer før steg 7, havner i riktig kasse. Del B fyller inn eventuelle tomme rader, fjerner standardverdien og gjør kolonnen påkrevd.
- `updated_at`-triggeren slås av mens `group_id` fylles inn, så «sist endret» ikke endres.
- Invitasjonskoden lages med `gen_random_bytes`. Alfabetet har 32 tegn, så `byte % 32` gir like stor sjanse for hvert tegn.
- `group_members` kan bare lese egne rader. Andre medlemmer vises via `get_group_members()`, som gir navn og rolle, aldri e-post.
- `set_member_role`/`remove_member` låser kassen (`for update`), så to eiere ikke kan degradere hverandre samtidig og etterlate kassen uten eier.
- Feilkoder til frontend: `42501` ingen tilgang, `P0002` ukjent kode eller ikke medlem, `P0001` siste eier, `23514` ugyldig navn.

**Testet lokalt** (Docker, `supabase/postgres:17.12.0.005`, med dagens `schema.sql` og liknende data)
- Migreringen kan kjøres to ganger uten duplikater, og `updated_at` er uendret.
- 63/63 pgTAP-tester består, og etter rollback finnes ingen testdata.
- Testen fanger svekket sikkerhet: med ekstra `insert`-rettighet, `join_group` åpnet for anon og manglende `search_path` feilet 3 tester.
- Gammel app: anon ser aktive pantelapper, admin ser også slettede, og nye rader uten `group_id` havner i klassens kasse.
- Bildet har en eldre `auth.uid()` som bare leser `request.jwt.claim.sub`. Testen setter derfor både den og `request.jwt.claims`.
- Containeren `pb-test-db` kan startes igjen med `docker start pb-test-db` for prøvekjøring av del B i steg 7.

**Gjør i Supabase (SQL Editor)**
- [x] Kjør `supabase/migrations/2026-11-30_1_kasser.sql`. Kontrollen nederst skal vise `kasser = 1`, `pant_uten_kasse = 0`, `utgifter_uten_kasse = 0` og `eiere = admins`.
- [x] Kjør `supabase/tests/01_kasser_test.sql`. Første linje skal være «✅ Alle 63 testene bestod».
- [ ] Åpne produksjonsappen og se at den viser det samme som før.

### Gjenstår av steg 1 (gjør før steg 2)
- [x] Supabase → **Authentication → URL Configuration**:
  - Site URL: `https://pantelappen-app.vercel.app`
  - Redirect URLs: `http://localhost:5173/**` og `https://pantelappen-app.vercel.app/**`
- [x] Logg inn med Google på `localhost:5173/logg-inn`: **«Du har skrivetilgang»** (samme bruker som før).
- [ ] Google Auth Platform → **Audience → Test users**: legg til kontoene som skal teste (maks 100). Appen står bevisst på «Testing» under utviklingen, og da kan bare testbrukere logge inn. Publisering flyttes til steg 7.
- [ ] Test med en elev- eller lærerkonto fra skolen. Skoler kan blokkere innlogging i andre apper.
- [ ] Slett den nedlastede JSON-filen med client secret.
- [ ] Til steg 2: aktiver `pgtap` under **Database → Extensions**.

## 3. Endret i koden (steg 1)
- `src/lib/auth/returnPath.ts`: `safeReturnPath()` slipper bare gjennom interne stier, så innloggingen ikke kan sende noen til et annet domene. Testes med 27 nye tester (`//evil.com`, `/\evil.com`, tab-triks, `javascript:` og flere).
- `src/lib/supabase.ts`: bruker **PKCE**. Supabase-biblioteket bruker «implicit» som standard i denne versjonen (2.119).
- `AuthProvider.tsx` / `AuthContext.ts`: ny `signInWithGoogle(returnTo)`.
- `LoginPage.tsx`: knappen «Logg inn med Google». Passordskjemaet beholdes til steg 4.
- Tester: 74 → 101. Lint og bygg er grønne.

## 4. Funn underveis
- Google viser «Fortsett til ‹prosjekt›.supabase.co» fordi appnavnet ikke er verifisert hos Google. Det gjelder bare utseendet.
- Google viser client secret bare én gang. Last ned JSON-filen, lim inn i Supabase, og slett filen.
- Feiltekst fra adressen (`?error_description=…`) vises aldri på siden, bare en fast melding. Ellers kunne hvem som helst lage en lenke med egen tekst på innloggingssiden.

## 5. Start neste økt
1. Start en **ny økt**, så den ikke drar med seg hele denne samtalen. `CLAUDE.md` leses automatisk.
2. Lim inn og fyll ut:
   ```
   Steg 2 i docs/plan/2026-11-30-kasser-plan.md: database del A + pgTAP-test 01_kasser_test.sql.
   Ferdig når: alle pgTAP-tester består, én kasse finnes, alle rader har group_id, og min eksisterende bruker (fra admins) er owner.
   Utenfor scope: frontend (steg 3).
   Testet forrige steg: Google-innlogging OK lokalt. Konto viste «Du har skrivetilgang» (samme bruker som før).
   pgtap aktivert: <ja/nei>.
   ```
