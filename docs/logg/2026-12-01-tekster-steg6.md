# Logg: steg 6, generelle tekster og dokumentasjon (1. desember 2026)

> Fortsettelse av [2026-12-01-forside-steg5.md](2026-12-01-forside-steg5.md).
> Plan: [docs/plan/2026-11-30-kasser-plan.md](../plan/2026-11-30-kasser-plan.md).

## 1. Status

| Steg | Innhold | Status |
|---|---|---|
| 1–5 | Google, database del A, kassetilstand, rutevakter, forsiden | ✅ Merget til `main` (PR #1 og #2) |
| 6 | Generelle tekster og README | ✅ 111 tester, lint og build er grønne. Pushet på `feature/tekster`. |
| 7 | Cutover, nå også `schema.sql` | ⏳ |
| 8 | Kassesiden | ⏳ |

**Besluttet i dag:** oppdateringen av `supabase/schema.sql` er flyttet fra steg 6 til steg 7. Den skal beskrive tilstanden etter migrering A + B, og B skrives først i steg 7. Da skrives begge én gang og sjekkes mot de samme pgTAP-testene. Planen er oppdatert.

## 2. Hva er nytt

### Tekster
| Hvor | Før | Nå |
|---|---|---|
| Toppen på offentlige sider | Klassens pantepenger | Felles pantekasse |
| Bunnteksten | Pantepenger brukes til sosiale aktiviteter og nødvendige innkjøp. | Pantelapper inn, felles moro ut. |
| Oversikten, over tittelen | Hei, klassen! | Hei, {kassenavn}! |
| Oversikten, ingress | Slik står det til med klassens pantepenger. | Slik står det til med pantepengene. |
| Saldokortet, over «Saldo» | Klassekassa | {kassenavn} |
| 404-siden, knappen til `/` | Tilbake til oversikten | Tilbake til forsiden |
| Meta description | Oversikt over klassens pantepenger … | En felles kasse for pantelapper. Registrer pant og utgifter, og se saldoen sammen – for klassen, laget eller familien. |

`loginContent`, `authText` og `registerText.noPermission` ble allerede gjort generelle i steg 4.

Forsiden sier fortsatt «klassen» med vilje («Laget for klassen», «Inviter klassen»), fordi appen først og fremst er for klasser.

### README
Skrevet om for den nye appen:
- hva den er
- `npm test`
- Supabase-oppsett med `pgtap` og Google (Cloud Console, provider, URL-er)
- SQL-linjen for å gi en lærer skrivetilgang frem til steg 8
- tilgangstabell per rolle etter cutover
- hvordan databasetestene kjøres

Den har en tydelig «Midlertidig»-merknad om at `schema.sql` er den gamle utgaven til steg 7.

## 3. Testene (111, var 108)

| Fil | Nytt | Beskytter |
|---|---|---|
| `router.test.tsx` | 3 | Oversikten hilser med kassenavnet og viser det på saldokortet. Et kassenavn med HTML vises som tekst også der. 404-siden lenker til `/`. |

**Testene kan feile.** Med fast tekst «Klassekassa» tilbake på saldokortet feilet begge testene for oversikten.

## 4. Test steg 6 selv
1. `npm run dev` → logg inn → `/oversikt`. Over «Oversikt» står «Hei, Klassekassa!», og saldokortet viser «Klassekassa».
2. Bytt kasse på **Konto** (hvis du har flere). Hilsenen og saldokortet følger kassen.
3. Utlogget: åpne `/finnes-ikke`. Knappen heter «Tilbake til forsiden» og går til forsiden.

## 5. Start neste økt
```
Steg 7 i docs/plan/2026-11-30-kasser-plan.md: cutover.
Branch: ny fra main etter at feature/tekster er merget.
Først: sjekk om oppdatering av /historikk i produksjon gir 404 (vercel.json).
Skriv migrering B og schema.sql (endelig utgave A + B), 02_rls_entries_test.sql, og tørrkjøring med rollback før den ekte kjøringen.
Husk: sjekk at SQL Editor er i samme prosjekt som VITE_SUPABASE_URL.
```
