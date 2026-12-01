-- =====================================================================
-- Pantebanken – databaseskjema for Supabase (ny installasjon)
--
-- Kjør hele filen i Supabase-dashboardet: SQL Editor → New query → Run.
-- Filen kan kjøres på nytt uten å miste data (idempotent).
--
-- Dette er sluttilstanden etter migreringene i supabase/migrations/
-- (del A: kasser, del B: cutover). Det eksisterende prosjektet ble flyttet
-- dit med migreringene; denne filen er for nye prosjekter.
--
-- Tilgangsmodell:
--   * Alle kan logge inn og opprette en kasse (create_group) eller bli med
--     med en invitasjonskode (join_group, som leser).
--   * Roller per kasse: owner (eier), editor (kan registrere), viewer (leser).
--   * Bare medlemmer ser pantelapper og utgifter i kassen. Slettede rader ser
--     bare eier og redigerer. Bare eier og redigerer kan opprette og endre.
--   * Ingen kan slette rader permanent via appen. Sletting = sette `deleted_at`.
--   * anon (ikke innlogget) har ingen tilgang.
--
-- Beløp lagres i ØRE som heltall (amount_ore), så summer aldri får
-- avrundingsfeil. 150 kr = 15000.
--
-- Sikkerhetsregler (se docs/plan/2026-11-30-kasser-plan.md):
--   * Ingen dynamisk SQL i funksjoner.
--   * SECURITY DEFINER bare med search_path = '' og fulle navn.
--   * Hvem som kaller, hentes alltid fra auth.uid(), aldri fra parametere.
--   * Hjelpefunksjoner for RLS ligger i schema private, som API-et ikke viser.
--   * groups/group_members kan bare leses; endringer går via funksjonene.
--   * pant_entries/expenses har kolonnevise rettigheter for skriving.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;


-- Holder updated_at oppdatert ved hver endring
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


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
-- Pant: én rad per pantelapp, alltid i en kasse
-- ---------------------------------------------------------------------
create table if not exists public.pant_entries (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete restrict,
  amount_ore  integer not null check (amount_ore > 0 and amount_ore <= 10000000),
  pant_date   date not null default current_date,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create index if not exists pant_entries_group_date_idx
  on public.pant_entries (group_id, pant_date desc)
  where deleted_at is null;

drop trigger if exists pant_entries_set_updated_at on public.pant_entries;
create trigger pant_entries_set_updated_at
  before update on public.pant_entries
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- Utgifter: hva pengene er brukt på, alltid i en kasse
-- ---------------------------------------------------------------------
create table if not exists public.expenses (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete restrict,
  amount_ore  integer not null check (amount_ore > 0 and amount_ore <= 10000000),
  spent_date  date not null default current_date,
  description text not null check (char_length(description) between 1 and 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create index if not exists expenses_group_date_idx
  on public.expenses (group_id, spent_date desc)
  where deleted_at is null;

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- Row Level Security for pant_entries og expenses
-- (samme regler for begge tabellene)
-- ---------------------------------------------------------------------
alter table public.pant_entries enable row level security;
alter table public.expenses     enable row level security;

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

-- Rettigheter: RLS avgjør hvilke rader, rettighetene hvilke kolonner.
-- Ingen kan flytte en rad til en annen kasse eller endre id/created_at.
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


-- Be API-et (PostgREST) lese skjemaet på nytt
notify pgrst, 'reload schema';
