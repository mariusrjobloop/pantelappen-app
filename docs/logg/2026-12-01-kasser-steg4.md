# Logg: steg 4, rutevakter og onboarding (1. desember 2026)

> Fortsettelse av [2026-11-30-kasser-steg2-3.md](2026-11-30-kasser-steg2-3.md).
> Plan: [docs/plan/2026-11-30-kasser-plan.md](../plan/2026-11-30-kasser-plan.md).

## 1. Status

| Steg | Innhold | Status |
|---|---|---|
| 1–3 | Google, database del A, kassetilstand | ✅ |
| 4 | Rutevakter, onboarding, komponenttester | ✅ Testet med to ekstra Google-kontoer. 99 tester, lint og build er grønne. |
| 5–8 | Se planen | ⏳ |

**Testet 1. desember (lokalt)**
- Konto 2 logget inn (etter at kontovelgeren ble lagt til), opprettet «Privatpant» og ble eier. Konto viste skrivetilgang.
- Å lagre pant i «Privatpant» ga «Du har ikke skrivetilgang». **Det er ventet til steg 7:** de gamle reglene på `pant_entries` lar bare `admins` skrive. Å åpne for skriving før steg 7 ville gjort pantelappene offentlige (anon kan lese) og fått dem til å telle med i klassens tall i produksjonsappen, som ikke filtrerer på kasse.
- En tredje Google-konto ble med i «Privatpant» med invitasjonslenken og fikk «Du kan se «Privatpant», men ikke registrere».

**Åpne punkter**
- [ ] Steg 7: logg inn som eieren av «Privatpant» og sjekk at det går å lagre pant der.
- [ ] Fra før: det andre Supabase-prosjektet, pantelappen på 12 kr, skolekonto og JSON-filen med client secret (se forrige logg).
- [ ] **Invitasjonskoden kan leses av alle medlemmer i databasen.** Appen viser den bare til eieren, men `groups.invite_code` er lesbar for alle som er med i kassen. En leser kan derfor dele koden videre. Vurder i steg 8: kolonnevis `select` på `groups` uten `invite_code`, og en egen RPC som bare gir koden til eieren.

## 2. Hva er nytt

### Rutene
| Hvem | Ruter | Vakt |
|---|---|---|
| Alle | `/`, `/logg-inn`, `/bli-med/:code`, ukjente adresser | ingen |
| Innlogget | `/kom-i-gang` | `RequireAuth` |
| Innlogget og med i en kasse | `/oversikt`, `/historikk`, `/utgifter`, `/registrer`, `/konto` | `RequireAuth` → `RequireGroup` |

- **Oversikten har flyttet fra `/` til `/oversikt`.** `/` sender innloggede dit. Gamle bokmerker virker derfor fortsatt.
- `/` har en enkel midlertidig forside med «Kom i gang» og «Logg inn». Hele forsiden kommer i steg 5.
- De offentlige sidene og `/kom-i-gang` har en egen ramme uten appmenyen (`PublicLayout`).
- **Vaktene styrer bare hva som vises.** Det er RLS i databasen som beskytter dataene. En vakt i nettleseren kan alltid omgås, men da får man bare tomme svar fra databasen.

### Sidene
- **`/logg-inn`** har bare Google-knappen. **Passordskjemaet og `signIn` er fjernet**, slik planen sier. Etter innloggingen kommer du tilbake til siden du prøvde å åpne. Stien sjekkes alltid med `safeReturnPath`.
  - Avbryter du hos Google, viser siden en fast feiltekst. Teksten fra adressen vises aldri, og feilen blir ikke med i «tilbake til»-stien (`loginRedirectFor`).
- **`/kom-i-gang`** har to skjemaer: «Opprett en kasse» (navn på 1–60 tegn) og «Bli med i en kasse» (kode). Her ligger også «Logg ut», fordi en bruker uten kasse ikke kommer til Konto-siden. Det hjelper hvis noen logger inn med feil Google-konto.
- **`/bli-med/:code`**:
  - Ugyldige koder gir en feilmelding og sendes aldri til databasen.
  - Utlogget: Google-knapp, og du kommer tilbake til invitasjonen etterpå.
  - Innlogget: du må trykke **«Bli med»**. Å bare åpne lenken endrer ingenting, så ingen kan melde deg inn i en kasse ved å få deg til å åpne en lenke.
  - Er du allerede med, får du «Gå til kassen» i stedet.
- **`/konto`** viser tilgangen din, kassevelger (hvis du er med i flere), invitasjonskode og lenke med «Kopier lenken» (bare for eieren), lenke til `/kom-i-gang` og «Logg ut».
- **`/registrer`** viser «ingen tilgang» for lesere. Menyen viser ikke Registrer for dem.

### Etter at du har opprettet eller blitt med i en kasse
`useCreateGroup` / `useJoinGroup` kaller `create_group` / `join_group`, velger den nye kassen og **venter til kasselisten er hentet på nytt** før du sendes til oversikten. Uten ventingen ville `RequireGroup` sett den gamle (tomme) listen og sendt deg tilbake til `/kom-i-gang`.

## 3. Legg til testbruker nr. 2 i Google
Google-appen står på «Testing». Da kan bare kontoer på listen over testbrukere logge inn.

1. Åpne [console.cloud.google.com](https://console.cloud.google.com) og velg prosjektet for Pantebanken i prosjektvelgeren øverst.
2. Gå til **Google Auth Platform → Audience** (Målgruppe).
3. Under **Test users**, trykk **+ Add users**, skriv inn Gmail-adressen til konto nr. 2 og trykk **Save**.
   - Det må være en Google-konto. Listen kan ha opptil 100 brukere.
   - Det kan ta noen minutter før det virker. Får du «Access blocked: … has not completed the Google verification process», er kontoen ikke på listen ennå, eller du logget inn med en annen konto.

### Bytte Google-konto
Første test: «Logg inn» gikk rett inn med kontoen nettleseren allerede var logget inn med. Det gikk ikke an å velge konto 2. Å logge ut av appen logger deg ikke ut av Google, og det skal det heller ikke gjøre.
- **Løsning:** `signInWithGoogle` sender nå `queryParams: { prompt: 'select_account' }`. Da viser Google alltid kontovelgeren, og der finnes også «Bruk en annen konto».
- Dette er nyttig for skoler også, der mange har både en skolekonto og en privat konto.
- `AuthProvider.test.tsx` sjekker at parameteren sendes, og at `redirectTo` aldri peker til et annet domene.

## 4. Test steg 4 (lokalt, `npm run dev`)
Innloggingen lagres per nettleserprofil. Bruk derfor et **privat vindu** (eller en annen Chrome-profil) for konto nr. 2.

1. **Deg (vanlig vindu):** gå til `http://localhost:5173/`. Du sendes til `/oversikt`, som fortsatt viser **370 kr**. Åpne **Konto** og kopier invitasjonslenken.
2. **Konto 2 (privat vindu):** lim inn lenken → «Logg inn med Google» → velg konto 2. Du kommer tilbake til invitasjonen. Trykk **«Bli med»**.
   - Forventet: oversikten for «Klassekassa» med 370 kr, og **ingen Registrer** i menyen.
   - Skriv `/registrer` i adressefeltet: «Du har ikke skrivetilgang …».
3. **Konto 2:** Konto → «Opprett eller bli med i en annen kasse» → opprett for eksempel «Testkasse».
   - Forventet: tom oversikt med «Testkasse» øverst, og en kassevelger på Konto.
   - **Å registrere pant i Testkasse feiler til steg 7.** De gamle reglene på `pant_entries` lar bare dem i `admins` skrive. Det er ventet.
4. **Utlogget (privat vindu, logg ut først):** `/oversikt` sender deg til `/logg-inn`, og etter innloggingen kommer du tilbake til `/oversikt`.

**Rydd opp etterpå (valgfritt), i SQL Editor i prosjektet `xnfm…`:**
```sql
-- Medlemskapene forsvinner med kassen (on delete cascade). Kassen er tom, så ingen pantelapper hindrer slettingen.
delete from public.groups where name = 'Testkasse';
```
La gjerne konto 2 være leser i Klassekassa. Den er nyttig når kassesiden testes i steg 8.

## 5. Testene (99, var 60)

| Fil | Tester | Beskytter |
|---|---|---|
| `router.test.tsx` | 15 | Utloggede sendes til innlogging og tilbake. Innlogget uten kasse havner på `/kom-i-gang`, men ikke når hentingen feiler. Ingen videresending til andre domener. Lesere får verken Registrer eller kode. Kassenavn med HTML vises som tekst. |
| `pages/onboarding.test.tsx` | 10 | Ugyldige koder og tomme navn når aldri databasen. Ingen innmelding uten klikk. Riktige argumenter til `create_group`/`join_group`. |
| `AuthProvider.test.tsx` | 2 | Google viser alltid kontovelgeren. `redirectTo` peker aldri til et annet domene. |
| `hooks/groupHooks.test.tsx` | 4 | Kasselisten hentes på nytt. Databasens feiltekst vises aldri, bare faste meldinger. |
| `groupName.test.ts`, `loginRedirect.test.ts`, `inviteCode.test.ts` (+1) | 4 + 3 + 1 | Navnelengde telt som i Postgres. Google-feil fjernes fra stien. Koden med bindestrek kan leses inn igjen. |

`src/test/renderRoute.tsx` tegner hele appen med de ekte rutene og faste verdier for innlogging og kasse.

**Testene kan feile.** Jeg svekket koden med vilje fem steder, én om gangen, og riktig test feilet hver gang:
- vakten slipper utloggede gjennom
- koden i adressen brukes uten sjekk
- `/logg-inn` stoler på router-state uten `safeReturnPath`
- `/registrer` uten rollesjekk
- kassenavnet vises som HTML

## 6. Start neste økt
```
Steg 5 i docs/plan/2026-11-30-kasser-plan.md: forsiden (landing.ts, seksjoner i components/sections/landing/) med render-test.
Ferdig når: utlogget / viser hele forsiden, og testene er grønne.
Utenfor scope: tekster (steg 6), migrering B (steg 7).
Testet forrige steg: konto 2 opprettet «Privatpant», konto 3 ble med som leser. Lagring i egen kasse venter på steg 7 (ventet).
```
