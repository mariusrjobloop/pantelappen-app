-- =====================================================================
-- Migrering del A: kasser per gruppe (bare tillegg)
--
-- Trygg å kjøre mens den gamle appen er i produksjon:
--   * Ingen eksisterende regler (RLS) eller rettigheter endres.
--   * pant_entries/expenses får en kolonne group_id som kan være tom.
--     Den har en standardverdi (klassens kasse), så rader den gamle appen
--     lager før overgangen (steg 7), havner også i klassens kasse.
--
-- Kjør hele filen i SQL Editor. Den kan kjøres på nytt uten å lage
-- duplikater. Siste spørring viser en kontroll av resultatet.
--
-- Del B (2026-11-30_2_cutover.sql) bytter tilgangsreglene i steg 7.
--
-- Sikkerhetsregler (se docs/plan/2026-11-30-kasser-plan.md):
--   * Ingen dynamisk SQL i funksjoner.
--   * SECURITY DEFINER bare med search_path = '' og fulle navn.
--   * Hvem som kaller, hentes alltid fra auth.uid(), aldri fra parametere.
--   * Hjelpefunksjoner for RLS ligger i schema private, som API-et ikke viser.
--   * Tabellene groups/group_members kan bare leses; alle endringer går via
--     funksjonene under.
-- =====================================================================

begin;

create extension if not exists pgcrypto with schema extensions;


-- ---------------------------------------------------------------------
-- Roller i en kasse
-- ---------------------------------------------------------------------
do $$
begin
  create type public.group_role as enum ('owner', 'editor', 'viewer');
exception
  when duplicate_object then null;
end
$$;


-- ---------------------------------------------------------------------
-- Schema private: brukes av RLS-reglene, men kan ikke kalles via
-- /rest/v1/rpc fordi PostgREST bare viser schema public.
-- ---------------------------------------------------------------------
create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;


-- Invitasjonskode: 8 tegn fra et alfabet uten 0/O/1/I.
-- Alfabetet har 32 tegn, så «byte % 32» gir like stor sjanse for hvert tegn.
-- Tilfeldighet fra gen_random_bytes (kryptografisk), ikke random().
create or replace function private.generate_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(r.bytes, i) % 32) + 1, 1),
    '' order by i
  )
  from (select extensions.gen_random_bytes(8) as bytes) as r,
       generate_series(0, 7) as i;
$$;

revoke execute on function private.generate_invite_code() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- Kasser
-- ---------------------------------------------------------------------
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null
              check (char_length(name) between 1 and 60 and name = btrim(name)),
  invite_code text not null unique
              default private.generate_invite_code()
              check (invite_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists groups_set_updated_at on public.groups;
create trigger groups_set_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- Medlemmer: hvem som er med i hvilken kasse, og med hvilken rolle
-- ---------------------------------------------------------------------
create table if not exists public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.group_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Primærnøkkelen dekker oppslag på (group_id, user_id).
-- Denne dekker «hvilke kasser er jeg med i?».
create index if not exists group_members_user_idx
  on public.group_members (user_id);


-- ---------------------------------------------------------------------
-- Hjelpefunksjoner for RLS (private)
-- SECURITY DEFINER så de kan lese group_members uten at RLS kaller seg
-- selv i ring. De tar bare kassens id; brukeren er alltid auth.uid().
-- ---------------------------------------------------------------------
create or replace function private.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members as m
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.can_write_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members as m
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'editor')
  );
$$;

create or replace function private.is_group_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members as m
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  );
$$;

revoke execute on function private.is_group_member(uuid) from public, anon;
revoke execute on function private.can_write_group(uuid) from public, anon;
revoke execute on function private.is_group_owner(uuid)  from public, anon;
grant  execute on function private.is_group_member(uuid) to authenticated;
grant  execute on function private.can_write_group(uuid) to authenticated;
grant  execute on function private.is_group_owner(uuid)  to authenticated;


-- ---------------------------------------------------------------------
-- RLS og rettigheter for groups og group_members
-- Bare lesing. Opprette, bli med, endre roller osv. skjer via funksjonene.
-- ---------------------------------------------------------------------
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;

-- Du ser kassene du er medlem av
drop policy if exists "kasser: les egne" on public.groups;
create policy "kasser: les egne"
  on public.groups for select
  to authenticated
  using (private.is_group_member(id));

-- Du ser bare dine egne medlemskap. Andre medlemmer vises via
-- get_group_members(), som ikke gir ut e-post.
drop policy if exists "medlemmer: les egne" on public.group_members;
create policy "medlemmer: les egne"
  on public.group_members for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.groups, public.group_members from anon, authenticated;
grant select on public.groups, public.group_members to authenticated;


-- ---------------------------------------------------------------------
-- RPC-er (public). Alle sjekker innlogging og tilgang selv, fordi
-- SECURITY DEFINER går forbi RLS.
--
-- Feilkoder frontend kan kjenne igjen:
--   42501  ikke innlogget eller ikke tilgang
--   P0002  ukjent kode, eller brukeren er ikke medlem
--   P0001  kassen må ha minst én eier
--   23514  ugyldig navn (fra CHECK på groups.name)
-- ---------------------------------------------------------------------

-- Oppretter en kasse og gjør den som kaller til eier, i samme transaksjon
create or replace function public.create_group(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_group_id uuid;
begin
  if v_uid is null then
    raise exception 'Ikke innlogget' using errcode = '42501';
  end if;

  insert into public.groups (name)
  values (btrim(p_name))
  returning id into v_group_id;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, v_uid, 'owner');

  return v_group_id;
end;
$$;

-- Blir med som leser. Er du allerede med, beholder du rollen du har.
create or replace function public.join_group(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_group_id uuid;
begin
  if v_uid is null then
    raise exception 'Ikke innlogget' using errcode = '42501';
  end if;

  select g.id into v_group_id
  from public.groups as g
  where g.invite_code = p_code;

  if v_group_id is null then
    raise exception 'Ukjent invitasjonskode' using errcode = 'P0002';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, v_uid, 'viewer')
  on conflict (group_id, user_id) do nothing;

  return v_group_id;
end;
$$;

-- Medlemsliste for en kasse du er med i: navn og rolle, aldri e-post
create or replace function public.get_group_members(p_group_id uuid)
returns table (
  user_id      uuid,
  display_name text,
  role         public.group_role,
  joined_at    timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_group_member(p_group_id) then
    raise exception 'Ingen tilgang til kassen' using errcode = '42501';
  end if;

  return query
    select
      m.user_id,
      left(coalesce(u.raw_user_meta_data ->> 'full_name',
                    u.raw_user_meta_data ->> 'name'), 100),
      m.role,
      m.created_at
    from public.group_members as m
    join auth.users as u on u.id = m.user_id
    where m.group_id = p_group_id
    order by m.role, m.created_at;
end;
$$;

-- Eieren endrer rollen til et medlem. Den siste eieren kan ikke degraderes.
create or replace function public.set_member_role(
  p_group_id uuid,
  p_user_id  uuid,
  p_role     public.group_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.group_role;
begin
  if (select auth.uid()) is null or not private.is_group_owner(p_group_id) then
    raise exception 'Bare eieren kan endre roller' using errcode = '42501';
  end if;

  -- Lås kassen, så to eiere ikke kan degradere hverandre samtidig
  perform 1 from public.groups as g where g.id = p_group_id for update;

  select m.role into v_old
  from public.group_members as m
  where m.group_id = p_group_id
    and m.user_id = p_user_id;

  if not found then
    raise exception 'Brukeren er ikke med i kassen' using errcode = 'P0002';
  end if;

  if v_old = 'owner' and p_role <> 'owner' and (
    select count(*)
    from public.group_members as m
    where m.group_id = p_group_id
      and m.role = 'owner'
  ) = 1 then
    raise exception 'Kassen må ha minst én eier' using errcode = 'P0001';
  end if;

  update public.group_members as m
  set role = p_role
  where m.group_id = p_group_id
    and m.user_id = p_user_id;
end;
$$;

-- Eieren fjerner et medlem. Den siste eieren kan ikke fjernes.
create or replace function public.remove_member(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.group_role;
begin
  if (select auth.uid()) is null or not private.is_group_owner(p_group_id) then
    raise exception 'Bare eieren kan fjerne medlemmer' using errcode = '42501';
  end if;

  perform 1 from public.groups as g where g.id = p_group_id for update;

  select m.role into v_old
  from public.group_members as m
  where m.group_id = p_group_id
    and m.user_id = p_user_id;

  if not found then
    raise exception 'Brukeren er ikke med i kassen' using errcode = 'P0002';
  end if;

  if v_old = 'owner' and (
    select count(*)
    from public.group_members as m
    where m.group_id = p_group_id
      and m.role = 'owner'
  ) = 1 then
    raise exception 'Kassen må ha minst én eier' using errcode = 'P0001';
  end if;

  delete from public.group_members as m
  where m.group_id = p_group_id
    and m.user_id = p_user_id;
end;
$$;

-- Eieren lager en ny invitasjonskode. Den gamle slutter å virke.
create or replace function public.regenerate_invite_code(p_group_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if (select auth.uid()) is null or not private.is_group_owner(p_group_id) then
    raise exception 'Bare eieren kan lage ny kode' using errcode = '42501';
  end if;

  update public.groups as g
  set invite_code = private.generate_invite_code()
  where g.id = p_group_id
  returning g.invite_code into v_code;

  return v_code;
end;
$$;

-- Eieren gir kassen nytt navn
create or replace function public.rename_group(p_group_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_group_owner(p_group_id) then
    raise exception 'Bare eieren kan endre navnet' using errcode = '42501';
  end if;

  update public.groups as g
  set name = btrim(p_name)
  where g.id = p_group_id;
end;
$$;

-- Bare innloggede kan kalle RPC-ene
revoke execute on function public.create_group(text)                                 from public, anon;
revoke execute on function public.join_group(text)                                   from public, anon;
revoke execute on function public.get_group_members(uuid)                            from public, anon;
revoke execute on function public.set_member_role(uuid, uuid, public.group_role)     from public, anon;
revoke execute on function public.remove_member(uuid, uuid)                          from public, anon;
revoke execute on function public.regenerate_invite_code(uuid)                       from public, anon;
revoke execute on function public.rename_group(uuid, text)                           from public, anon;

grant execute on function public.create_group(text)                                  to authenticated;
grant execute on function public.join_group(text)                                    to authenticated;
grant execute on function public.get_group_members(uuid)                             to authenticated;
grant execute on function public.set_member_role(uuid, uuid, public.group_role)      to authenticated;
grant execute on function public.remove_member(uuid, uuid)                           to authenticated;
grant execute on function public.regenerate_invite_code(uuid)                        to authenticated;
grant execute on function public.rename_group(uuid, text)                            to authenticated;


-- ---------------------------------------------------------------------
-- Koble registreringene til en kasse
-- group_id kan være tom til del B, så den gamle appen virker som før.
-- ---------------------------------------------------------------------
alter table public.pant_entries
  add column if not exists group_id uuid references public.groups (id) on delete restrict;
alter table public.expenses
  add column if not exists group_id uuid references public.groups (id) on delete restrict;

create index if not exists pant_entries_group_date_idx
  on public.pant_entries (group_id, pant_date desc)
  where deleted_at is null;
create index if not exists expenses_group_date_idx
  on public.expenses (group_id, spent_date desc)
  where deleted_at is null;


-- ---------------------------------------------------------------------
-- Flytt klassens data inn i en egen kasse
-- Fast id, så filen kan kjøres på nytt og del B kan finne kassen.
-- Navnet kan endres senere (rename_group, steg 8).
-- ---------------------------------------------------------------------
insert into public.groups (id, name)
values ('d955f930-63a6-4f0c-9e48-bbef38c957ff', 'Klassekassa')
on conflict (id) do nothing;

-- Nye rader fra den gamle appen havner i klassens kasse frem til del B,
-- som fjerner standardverdien og gjør kolonnen påkrevd.
alter table public.pant_entries
  alter column group_id set default 'd955f930-63a6-4f0c-9e48-bbef38c957ff';
alter table public.expenses
  alter column group_id set default 'd955f930-63a6-4f0c-9e48-bbef38c957ff';

-- Slå av updated_at-triggeren mens vi fyller inn, så «sist endret» på
-- radene ikke endres av migreringen.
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

-- Alle som er admin i dag, blir eier av klassens kasse
insert into public.group_members (group_id, user_id, role)
select 'd955f930-63a6-4f0c-9e48-bbef38c957ff', a.user_id, 'owner'
from public.admins as a
on conflict (group_id, user_id) do nothing;

commit;

-- Be API-et (PostgREST) lese skjemaet på nytt, så de nye tabellene og
-- funksjonene kan brukes fra appen med en gang. Uten denne kan appen få
-- «Could not find the table 'public.group_members' in the schema cache».
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- Kontroll: forventet 1 kasse, 0 rader uten kasse, og eiere = admins
-- ---------------------------------------------------------------------
select
  (select count(*) from public.groups)                                  as kasser,
  (select name from public.groups
    where id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff')                  as klassens_kasse,
  (select count(*) from public.pant_entries)                            as pant_rader,
  (select count(*) from public.pant_entries where group_id is null)     as pant_uten_kasse,
  (select count(*) from public.expenses)                                as utgift_rader,
  (select count(*) from public.expenses where group_id is null)         as utgifter_uten_kasse,
  (select count(*) from public.admins)                                  as admins,
  (select count(*) from public.group_members
    where group_id = 'd955f930-63a6-4f0c-9e48-bbef38c957ff'
      and role = 'owner')                                               as eiere;
