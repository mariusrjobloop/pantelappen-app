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
| 1 | Google-innlogging | 🟡 Koden er ferdig og committet. Google-klienten og Supabase-provideren er satt opp. |
| 2 | Database del A + pgTAP-test | ⏳ Neste |
| 3–8 | Se planen | ⏳ |

### Gjenstår av steg 1 (gjør før steg 2)
- [ ] Supabase → **Authentication → URL Configuration**:
  - Site URL: `https://pantelappen-app.vercel.app`
  - Redirect URLs: `http://localhost:5173/**` og `https://pantelappen-app.vercel.app/**`
- [ ] Logg inn med Google på `localhost:5173/logg-inn` og noter hva Konto viser:
  - **«Du har skrivetilgang»**: samme bruker som før.
  - **«ingen skrivetilgang»** og en bruker-ID: ny bruker, som gjøres til eier i steg 2.
- [ ] Bestem hvilken Google-konto som skal eie klassens kasse: jobbkonto eller privat konto.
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
   Ferdig når: alle pgTAP-tester består, én kasse finnes, alle rader har group_id, og Google-kontoen min er owner.
   Utenfor scope: frontend (steg 3).
   Testet forrige steg: Google-innlogging <OK / feil + melding>. Konto viste «<skrivetilgang / ingen skrivetilgang>».
   pgtap aktivert: <ja/nei>.
   ```
