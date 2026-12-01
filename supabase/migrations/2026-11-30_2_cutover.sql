-- =====================================================================
-- Migrering del B: cutover til private kasser (steg 7)
--
-- Etter denne migreringen:
--   * Pantelapper og utgifter tilhører alltid en kasse (group_id not null).
--   * Bare medlemmer av kassen kan lese dem. Slettede rader ser bare de
--     med skrivetilgang (eier og redigerer).
--   * Bare eier og redigerer kan opprette og endre, og bare i egen kasse.
--   * Appen kan bare skrive enkelte kolonner: ingen kan flytte en rad til
--     en annen kasse, eller endre id/created_at. Ingen kan slette permanent.
--   * anon (ikke innlogget) har ingen tilgang.
--   * admins-tabellen og is_admin() er borte. Rollene i group_members
--     har tatt over.
--
-- FØR DU KJØRER:
--   1. Sjekk at SQL Editor er i samme prosjekt som VITE_SUPABASE_URL i
--      .env (prosjekt-id-en står i adressen til dashboardet).
--   2. Tørrkjør først: denne filen + 02_rls_entries_test.sql i én
--      transaksjon som avsluttes med rollback (se loggen for steg 7).
--
-- Filen kan kjøres på nytt. Den stopper med en feilmelding hvis den
-- kjøres i et prosjekt uten klassens kasse (del A er ikke kjørt der).
--
-- Sikkerhetsregler (se docs/plan/2026-11-30-kasser-plan.md):
--   * Ingen dynamisk SQL. Ingen nye funksjoner i denne filen.
--   * RLS-reglene bruker hjelpefunksjonene i schema private fra del A.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Riktig prosjekt? Klassens kasse fra del A må finnes.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from public.groups
    where id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff'
  ) then
    raise exception 'Fant ikke klassens kasse. Er SQL Editor i riktig prosjekt, og er del A kjørt?';
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 1. group_id blir påkrevd
-- Rader uten kasse (lagret av den gamle appen) flyttes først til klassens
-- kasse. updated_at-triggeren er av imens, så «sist endret» ikke endres.
-- ---------------------------------------------------------------------
alter table public.pant_entries disable trigger pant_entries_set_updated_at;
alter table public.expenses     disable trigger expenses_set_updated_at;

update public.pant_entries
set group_id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff'
where group_id is null;

update public.expenses
set group_id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff'
where group_id is null;

alter table public.pant_entries enable trigger pant_entries_set_updated_at;
alter table public.expenses     enable trigger expenses_set_updated_at;

alter table public.pant_entries alter column group_id drop default;
alter table public.expenses     alter column group_id drop default;
alter table public.pant_entries alter column group_id set not null;
alter table public.expenses     alter column group_id set not null;


-- ---------------------------------------------------------------------
-- 2. Nye RLS-regler (samme for begge tabellene)
-- De gamle reglene (anon kan lese, admins kan skrive) fjernes først.
-- ---------------------------------------------------------------------
drop policy if exists "pant: les"         on public.pant_entries;
drop policy if exists "pant: opprett"     on public.pant_entries;
drop policy if exists "pant: endre"       on public.pant_entries;
drop policy if exists "utgifter: les"     on public.expenses;
drop policy if exists "utgifter: opprett" on public.expenses;
drop policy if exists "utgifter: endre"   on public.expenses;

-- LES: medlemmer ser aktive rader. Eier og redigerer ser også slettede
-- (for «Angre» og gjenoppretting).
drop policy if exists "pant: les i egen kasse" on public.pant_entries;
create policy "pant: les i egen kasse"
  on public.pant_entries for select
  to authenticated
  using (
    private.is_group_member(group_id)
    and (deleted_at is null or private.can_write_group(group_id))
  );

drop policy if exists "utgifter: les i egen kasse" on public.expenses;
create policy "utgifter: les i egen kasse"
  on public.expenses for select
  to authenticated
  using (
    private.is_group_member(group_id)
    and (deleted_at is null or private.can_write_group(group_id))
  );

-- OPPRETT: bare eier og redigerer, og bare i en kasse der de har den rollen
drop policy if exists "pant: opprett i egen kasse" on public.pant_entries;
create policy "pant: opprett i egen kasse"
  on public.pant_entries for insert
  to authenticated
  with check (private.can_write_group(group_id));

drop policy if exists "utgifter: opprett i egen kasse" on public.expenses;
create policy "utgifter: opprett i egen kasse"
  on public.expenses for insert
  to authenticated
  with check (private.can_write_group(group_id));

-- ENDRE (inkl. myk sletting via deleted_at): bare eier og redigerer.
-- using = hvilke rader du kan endre, with check = hvordan raden må se ut etterpå.
drop policy if exists "pant: endre i egen kasse" on public.pant_entries;
create policy "pant: endre i egen kasse"
  on public.pant_entries for update
  to authenticated
  using (private.can_write_group(group_id))
  with check (private.can_write_group(group_id));

drop policy if exists "utgifter: endre i egen kasse" on public.expenses;
create policy "utgifter: endre i egen kasse"
  on public.expenses for update
  to authenticated
  using (private.can_write_group(group_id))
  with check (private.can_write_group(group_id));

-- SLETT: ingen regel og ingen rettighet = permanent sletting er blokkert.


-- ---------------------------------------------------------------------
-- 3. Rettigheter: minst mulig, kolonnevis for skriving
-- RLS avgjør hvilke rader. Rettighetene avgjør hvilke kolonner.
-- ---------------------------------------------------------------------
revoke all on public.pant_entries, public.expenses from anon, authenticated;

grant select on public.pant_entries, public.expenses to authenticated;

grant insert (group_id, amount_ore, pant_date, note)
  on public.pant_entries to authenticated;
grant update (amount_ore, pant_date, note, deleted_at)
  on public.pant_entries to authenticated;

grant insert (group_id, amount_ore, spent_date, description)
  on public.expenses to authenticated;
grant update (amount_ore, spent_date, description, deleted_at)
  on public.expenses to authenticated;


-- ---------------------------------------------------------------------
-- 4. Den gamle admin-modellen fjernes
-- Etter reglene over er det ingen som bruker is_admin() lenger.
-- ---------------------------------------------------------------------
drop function if exists public.is_admin();
drop table if exists public.admins;


-- ---------------------------------------------------------------------
-- 5. Gamle indekser
-- Alle spørringer filtrerer nå på kasse, og bruker indeksene på
-- (group_id, dato) fra del A. Da blir databasen lik en ny installasjon.
-- ---------------------------------------------------------------------
drop index if exists public.pant_entries_date_idx;
drop index if exists public.expenses_date_idx;

commit;

-- Be API-et (PostgREST) lese skjemaet på nytt, så de nye reglene og
-- rettighetene gjelder med en gang.
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- Kontroll. Forventet:
--   rader_uten_kasse = 0, group_id_kan_vaere_tom = false,
--   anon_* = false, admins_finnes = false, is_admin_finnes = false,
--   og klassens pant som på oversikten (370 kr / 3 pantelapper 30.11.).
-- ---------------------------------------------------------------------
select
  (select count(*) from public.pant_entries where group_id is null)
  + (select count(*) from public.expenses where group_id is null)          as rader_uten_kasse,
  (select bool_or(is_nullable = 'YES')
     from information_schema.columns
    where table_schema = 'public'
      and table_name in ('pant_entries', 'expenses')
      and column_name = 'group_id')                                         as group_id_kan_vaere_tom,
  has_table_privilege('anon', 'public.pant_entries', 'select, insert, update, delete')
  or has_table_privilege('anon', 'public.expenses', 'select, insert, update, delete')
                                                                            as anon_har_tilgang,
  to_regclass('public.admins') is not null                                  as admins_finnes,
  to_regprocedure('public.is_admin()') is not null                          as is_admin_finnes,
  (select count(*) from public.pant_entries
    where group_id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff'
      and deleted_at is null)                                               as klassens_pantelapper,
  (select (coalesce(sum(amount_ore), 0) / 100.0)::numeric(12, 2) from public.pant_entries
    where group_id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff'
      and deleted_at is null)                                               as klassens_pant_kr;
