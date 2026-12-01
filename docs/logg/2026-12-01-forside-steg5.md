# Logg: steg 5, forsiden (1. desember 2026)

> Fortsettelse av [2026-12-01-kasser-steg4.md](2026-12-01-kasser-steg4.md).
> Plan: [docs/plan/2026-11-30-kasser-plan.md](../plan/2026-11-30-kasser-plan.md).

## 1. Status

| Steg | Innhold | Status |
|---|---|---|
| 1–4 | Google, database del A, kassetilstand, rutevakter | ✅ |
| 5 | Forsiden | ✅ Kode og tester ferdig. 108 tester, lint og build er grønne. Pushet på `feature/forside`. |
| 6–8 | Se planen | ⏳ |

**Endring i arbeidsflyten:** `feature/kasser` (steg 1–4) ble merget til `main` i PR #1, før steg 7 som planen sa. Steg 5 ligger på en ny branch, **`feature/forside`**, laget fra `main`.

Siden Vercel deployer `main`, er steg 1–4 i produksjon nå. Klassen trenger ikke appen i mellomtiden, så det er greit. Dette gjelder til steg 7:
- Bare testbrukere i Google kan logge inn, fordi appen står på «Testing».
- Det finnes ingen `vercel.json`, så direkte lenker som `/oversikt` og `/bli-med/…` kan gi 404 ved oppdatering.
- Nye kasser kan ikke lagre pant før migrering B er kjørt.

**Åpne punkter**
- [x] CLAUDE.md er oppdatert til den nye flyten: én branch per steg, merget til `main` med PR.
- [ ] Fra før: se åpne punkter i forrige logg (invitasjonskoden kan leses av alle medlemmer, det andre Supabase-prosjektet, med mer).

## 2. Hva er nytt

### Forsiden (`/`, utlogget)
Innloggede sendes fortsatt rett til `/oversikt`.

| Seksjon | Fil i `src/components/sections/landing/` | Innhold |
|---|---|---|
| Toppen | `HeroSection.tsx` + `ExampleBalanceCard.tsx` | Sidens eneste h1, «Kom i gang» og «Logg inn», og et oppdiktet saldokort for «7B» |
| Slik fungerer det | `HowItWorksSection.tsx` | Tre nummererte steg i en `<ol>` |
| Laget for klassen | `ForClassSection.tsx` | Fire fliser: alle ser det samme, bare noen registrerer, privat, påminnelse |
| Passer også for | `AlsoForSection.tsx` | Idrettslaget, korpset, speidergruppa, vennegjengen, familien, borettslaget |
| Til slutt | `FinalCtaSection.tsx` | Grønn flis med de samme to knappene |

Felles deler: `LandingSection.tsx` (seksjon med h2 og `aria-labelledby`) og `LandingCtas.tsx` (de to knappene).

- **All tekst ligger i [landing.ts](../../src/lib/content/landing.ts),** også eksempeltallene, som er i øre. Ikonene velges i komponentene ut fra `id`.
- **Eksempelkortet** er en `<figure>` med den skjulte bildeteksten «Eksempel: slik kan oversikten se ut». Det har ingen overskrifter og ingen lenker, så skjermlesere ikke tror det er ekte tall, og det blir ikke et tabstopp.
- **Nye knappevarianter** i `buttonStyles.ts`: `onBrand` og `onBrandOutline`, til knapper på den grønne flaten. Den vanlige primærknappen er grønn i mørkt tema og ville forsvunnet mot flisen. Fargeparene er de samme som før (RoundAction 10:1, mørkegrønt på grønt 7,6:1). Det trengs ingen nye fargetokens.
- **«Logg inn» i toppen er skjult under 640 px** (`PublicLayout`). På 360 px brøt knappen over to linjer og la seg over logoen. Alle offentlige sider har en egen vei til innlogging: forsiden har knapper, `/bli-med` har Google-knappen, og 404-siden lenker til forsiden.

### Tekster som først stemmer etter steg 7
- **«Privat for dere»:** frem til migrering B kan anon fortsatt lese pantelappene gjennom API-et. Forsiden når vanlige brukere samtidig med cutover, og da stemmer teksten.
- **«Bare noen registrerer»** lover med vilje ikke at eieren kan gi skrivetilgang i appen. Det kommer med kassesiden i steg 8.

## 3. Testene (108, var 99)

| Fil | Tester | Beskytter |
|---|---|---|
| `pages/landing.test.tsx` | 9 | Én h1 og h2-ene i riktig rekkefølge. Seksjonene har navn. «Slik fungerer det» er en `<ol>` med 3 steg. Alle «Kom i gang» går til `/kom-i-gang` og alle «Logg inn» til `/logg-inn`. Eksempelkortet er merket og kan ikke klikkes. Eksempeltallene går opp (pant inn − brukt = saldo). Ingen `img`, og alle ikoner er `aria-hidden`. Ingen kall til databasen. |
| `router.test.tsx` | (endret) | Tåler nå at «Kom i gang» står to steder på siden. |

**Testene kan feile.** Jeg svekket koden med vilje tre steder, én om gangen, og riktig test feilet hver gang:
- en knapp lenker til et annet domene
- eksempelkortet får en overskrift
- `<ol>` blir `<ul>`

**I nettleseren** (headless Chrome, 360 og 1280 px, lyst og mørkt tema):
- ingen vannrett rulling på 360 px
- ingen feil i konsollen
- skjermbildene ble sjekket for alle fire kombinasjoner

Merk: utviklingsserveren som allerede kjørte på 5173, fikk ikke med seg endringen i `buttonStyles.ts`, og knappene i den grønne flisen manglet farge der. Start `npm run dev` på nytt hvis du ser det samme.

## 4. Test steg 5 selv
1. Start `npm run dev` på nytt, og åpne `http://localhost:5173/` i et privat vindu, så du er utlogget.
2. Bla gjennom forsiden. Trykk «Kom i gang»: du sendes til innlogging og havner på `/kom-i-gang` etterpå.
3. Gjør vinduet smalt (eller bruk mobilvisning i DevTools, 360 px). Det skal ikke bli vannrett rulling, og logoen skal stå alene i toppen.
4. Logget inn i et vanlig vindu: `/` sender deg til `/oversikt`.

## 5. Start neste økt
```
Steg 6 i docs/plan/2026-11-30-kasser-plan.md: generelle tekster og dokumentasjon.
Branch: lag en ny fra main etter at feature/forside er merget.
Ferdig når: ingen «klassen»-tekster der kassenavnet eller nøytral tekst passer bedre, README og schema.sql er oppdatert, og testene er grønne.
Utenfor scope: migrering B (steg 7).
```
