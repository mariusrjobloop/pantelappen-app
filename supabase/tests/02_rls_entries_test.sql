-- =====================================================================
-- pgTAP: tilgang til pantelapper og utgifter (migrering del B)
--
-- Kjør hele filen i SQL Editor etter 2026-11-30_2_cutover.sql.
-- Tørrkjøring før del B: se loggen for steg 7 (del B + denne filen i én
-- transaksjon som avsluttes med rollback).
-- Krever utvidelsen pgtap (Database → Extensions).
--
-- Alt skjer i én transaksjon som avsluttes med ROLLBACK, så testbrukerne,
-- testkassene og testradene forsvinner igjen. Ingen ekte data endres.
--
-- Resultat: første linje sier om alle testene bestod. Under står én linje
-- per test («ok …» eller «not ok …» med forklaring).
--
-- Rollebesetning:
--   A  eier av kasse 1        B  eier av kasse 2
--   C  leser i kasse 1        D  redigerer i kasse 1
--   E  utenforstående (ikke med i noen kasse)
--   anon  ikke innlogget
--
-- Testrader:
--   kasse 1: p1 (aktiv), p2 (slettet), u1 (aktiv), u2 (slettet)
--   kasse 2: p3 (aktiv), u3 (aktiv)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Oppsett
-- ---------------------------------------------------------------------

-- SQL Editor viser bare siste resultat. Derfor samles alle testlinjene i
-- en midlertidig tabell og vises til slutt.
create temp table _tap (nr serial primary key, linje text not null);
grant all on table _tap to public;
grant all on sequence _tap_nr_seq to public;

create function pg_temp.t(p_linje text)
returns void
language sql
as $$
  insert into pg_temp._tap (linje) values (p_linje);
$$;

-- Later som brukeren er logget inn (det auth.uid() leser). Begge
-- innstillingene settes, fordi eldre og nyere auth.uid() leser hver sin.
create function pg_temp.logg_inn(p_bruker uuid)
returns void
language sql
as $$
  select
    set_config('request.jwt.claim.sub', coalesce(p_bruker::text, ''), true),
    set_config(
      'request.jwt.claims',
      json_strip_nulls(json_build_object('sub', p_bruker, 'role', 'authenticated'))::text,
      true
    );
$$;

select pg_temp.t(plan(46));

-- Testdata legges inn som administrator (SQL Editor), forbi RLS
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@pgtap.invalid', '{"full_name": "Anna Eier"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@pgtap.invalid', '{"full_name": "Bjørn Eier"}'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@pgtap.invalid', '{"full_name": "Cecilie Leser"}'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@pgtap.invalid', '{"full_name": "David Redigerer"}'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@pgtap.invalid', '{}');

insert into public.groups (id, name) values
  ('11111111-1111-4111-8111-111111111111', 'Testkasse 1'),
  ('22222222-2222-4222-8222-222222222222', 'Testkasse 2');

insert into public.group_members (group_id, user_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'owner'),
  ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'viewer'),
  ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'editor');

insert into public.pant_entries (id, group_id, amount_ore, pant_date, note, deleted_at) values
  ('10000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 10000, '2026-11-01', 'p1', null),
  ('10000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 20000, '2026-11-02', 'p2', now()),
  ('10000000-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 30000, '2026-11-03', 'p3', null);

insert into public.expenses (id, group_id, amount_ore, spent_date, description, deleted_at) values
  ('20000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 5000, '2026-11-01', 'u1', null),
  ('20000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 6000, '2026-11-02', 'u2', now()),
  ('20000000-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 7000, '2026-11-03', 'u3', null);


-- ---------------------------------------------------------------------
-- 1. Katalogsjekker
-- ---------------------------------------------------------------------

select pg_temp.t(is(
  (select array_agg(c.relname::text order by c.relname)
   from pg_catalog.pg_class as c
   join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind in ('r', 'p')
     and not c.relrowsecurity),
  null::text[],
  'Alle tabeller i public har RLS (ellers listes de her)'
));

select pg_temp.t(is(
  (select array_agg(table_name::text order by table_name)
   from information_schema.columns
   where table_schema = 'public'
     and table_name in ('pant_entries', 'expenses')
     and column_name = 'group_id'
     and (is_nullable = 'YES' or column_default is not null)),
  null::text[],
  'group_id er påkrevd og har ingen standardverdi'
));

select pg_temp.t(ok(
  to_regclass('public.admins') is null
  and to_regprocedure('public.is_admin()') is null,
  'admins-tabellen og is_admin() er fjernet'
));

select pg_temp.t(ok(
  not has_table_privilege('anon', 'public.pant_entries', 'select, insert, update, delete, truncate')
  and not has_table_privilege('anon', 'public.expenses', 'select, insert, update, delete, truncate')
  and not has_any_column_privilege('anon', 'public.pant_entries', 'select, insert, update')
  and not has_any_column_privilege('anon', 'public.expenses', 'select, insert, update'),
  'anon har ingen rettigheter på pant_entries og expenses'
));

select pg_temp.t(is(
  (select array_agg(format('%s: %s', tablename, policyname) order by 1)
   from pg_catalog.pg_policies
   where schemaname = 'public'
     and tablename in ('pant_entries', 'expenses')
     and roles <> '{authenticated}'::name[]),
  null::text[],
  'Alle regler på pant_entries og expenses gjelder bare authenticated'
));

select pg_temp.t(ok(
  has_table_privilege('authenticated', 'public.pant_entries', 'select')
  and has_table_privilege('authenticated', 'public.expenses', 'select')
  and not has_table_privilege('authenticated', 'public.pant_entries', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'public.expenses', 'insert, update, delete, truncate'),
  'Innloggede kan lese, men ikke skrive eller slette på tabellnivå'
));

select pg_temp.t(is(
  (select array_agg(column_name::text order by column_name)
   from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'pant_entries'
     and grantee = 'authenticated' and privilege_type = 'INSERT'),
  array['amount_ore', 'group_id', 'note', 'pant_date'],
  'pant_entries: innloggede kan bare sette group_id, beløp, dato og notat ved opprettelse'
));

select pg_temp.t(is(
  (select array_agg(column_name::text order by column_name)
   from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'pant_entries'
     and grantee = 'authenticated' and privilege_type = 'UPDATE'),
  array['amount_ore', 'deleted_at', 'note', 'pant_date'],
  'pant_entries: innloggede kan bare endre beløp, dato, notat og deleted_at'
));

select pg_temp.t(is(
  (select array_agg(column_name::text order by column_name)
   from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'expenses'
     and grantee = 'authenticated' and privilege_type = 'INSERT'),
  array['amount_ore', 'description', 'group_id', 'spent_date'],
  'expenses: innloggede kan bare sette group_id, beløp, dato og beskrivelse ved opprettelse'
));

select pg_temp.t(is(
  (select array_agg(column_name::text order by column_name)
   from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'expenses'
     and grantee = 'authenticated' and privilege_type = 'UPDATE'),
  array['amount_ore', 'deleted_at', 'description', 'spent_date'],
  'expenses: innloggede kan bare endre beløp, dato, beskrivelse og deleted_at'
));


-- ---------------------------------------------------------------------
-- 2. Ikke innlogget
-- ---------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claim.sub', '', true),
       set_config('request.jwt.claims', '{"role": "anon"}', true);

select pg_temp.t(throws_ok(
  $$ select * from public.pant_entries $$,
  '42501', null, 'anon kan ikke lese pantelapper'
));

select pg_temp.t(throws_ok(
  $$ select * from public.expenses $$,
  '42501', null, 'anon kan ikke lese utgifter'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (group_id, amount_ore)
     values ('11111111-1111-4111-8111-111111111111', 100) $$,
  '42501', null, 'anon kan ikke registrere pant'
));


-- ---------------------------------------------------------------------
-- 3. Utenforstående (innlogget, men ikke med i noen kasse)
-- ---------------------------------------------------------------------
reset role;
set local role authenticated;
select pg_temp.logg_inn('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

select pg_temp.t(is(
  (select count(*) from public.pant_entries) + (select count(*) from public.expenses),
  0::bigint,
  'E ser ingen pantelapper eller utgifter (heller ikke ekte data)'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (group_id, amount_ore)
     values ('11111111-1111-4111-8111-111111111111', 100) $$,
  '42501', null, 'E kan ikke registrere pant i en kasse E ikke er med i'
));


-- ---------------------------------------------------------------------
-- 4. Eiere: hver ser bare sin egen kasse
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select pg_temp.t(is(
  (select array_agg(note order by note) from public.pant_entries),
  array['p1', 'p2'],
  'A ser bare kasse 1, også den slettede raden'
));

select pg_temp.t(lives_ok(
  $$ insert into public.expenses (group_id, amount_ore, description)
     values ('11111111-1111-4111-8111-111111111111', 1000, 'Eieren registrerer') $$,
  'Eieren kan registrere i egen kasse'
));

select pg_temp.logg_inn('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

select pg_temp.t(is(
  (select array_agg(note order by note) from public.pant_entries),
  array['p3'],
  'B ser bare kasse 2'
));

select pg_temp.t(is(
  (select array_agg(description order by description) from public.expenses),
  array['u3'],
  'B ser bare utgiftene i kasse 2'
));

-- B prøver å endre en rad i kasse 1. RLS skjuler raden, så ingenting endres.
update public.pant_entries
set note = 'endret av B'
where id = '10000000-0000-4000-8000-000000000001';


-- ---------------------------------------------------------------------
-- 5. Leser C i kasse 1
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

select pg_temp.t(is(
  (select array_agg(note order by note) from public.pant_entries),
  array['p1'],
  'C ser aktive pantelapper i kasse 1, men ikke slettede'
));

select pg_temp.t(is(
  (select array_agg(description order by description) from public.expenses),
  array['Eieren registrerer', 'u1'],
  'C ser aktive utgifter i kasse 1, men ikke slettede'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (group_id, amount_ore)
     values ('11111111-1111-4111-8111-111111111111', 100) $$,
  '42501', null, 'C kan ikke registrere pant'
));

select pg_temp.t(throws_ok(
  $$ insert into public.expenses (group_id, amount_ore, description)
     values ('11111111-1111-4111-8111-111111111111', 100, 'x') $$,
  '42501', null, 'C kan ikke registrere utgifter'
));

-- C prøver å endre og slette mykt. RLS (using) slipper ingen rader gjennom.
update public.pant_entries
set note = 'endret av C', deleted_at = now()
where id = '10000000-0000-4000-8000-000000000001';

reset role;

select pg_temp.t(is(
  (select note from public.pant_entries where id = '10000000-0000-4000-8000-000000000001'),
  'p1',
  'Verken B (annen kasse) eller C (leser) fikk endret p1'
));

select pg_temp.t(ok(
  (select deleted_at is null from public.pant_entries where id = '10000000-0000-4000-8000-000000000001'),
  'C fikk ikke slettet p1'
));


-- ---------------------------------------------------------------------
-- 6. Redigerer D i kasse 1
-- ---------------------------------------------------------------------
set local role authenticated;
select pg_temp.logg_inn('dddddddd-dddd-4ddd-8ddd-dddddddddddd');

select pg_temp.t(lives_ok(
  $$ insert into public.pant_entries (group_id, amount_ore, pant_date, note)
     values ('11111111-1111-4111-8111-111111111111', 4200, '2026-11-04', 'fra D') $$,
  'D kan registrere pant i kasse 1'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (group_id, amount_ore)
     values ('22222222-2222-4222-8222-222222222222', 100) $$,
  '42501', null, 'D kan ikke registrere pant i kasse 2'
));

select pg_temp.t(throws_ok(
  $$ insert into public.expenses (group_id, amount_ore, description)
     values ('22222222-2222-4222-8222-222222222222', 100, 'x') $$,
  '42501', null, 'D kan ikke registrere utgifter i kasse 2'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (id, group_id, amount_ore)
     values (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 100) $$,
  '42501', null, 'D kan ikke velge id selv'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (group_id, amount_ore, created_at)
     values ('11111111-1111-4111-8111-111111111111', 100, '2020-01-01') $$,
  '42501', null, 'D kan ikke forfalske created_at ved opprettelse'
));

select pg_temp.t(throws_ok(
  $$ update public.pant_entries set group_id = '22222222-2222-4222-8222-222222222222'
     where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'D kan ikke flytte en pantelapp til en annen kasse'
));

select pg_temp.t(throws_ok(
  $$ update public.expenses set group_id = '22222222-2222-4222-8222-222222222222'
     where id = '20000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'D kan ikke flytte en utgift til en annen kasse'
));

select pg_temp.t(throws_ok(
  $$ update public.pant_entries set id = gen_random_uuid()
     where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'D kan ikke endre id'
));

select pg_temp.t(throws_ok(
  $$ update public.pant_entries set created_at = '2020-01-01'
     where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'D kan ikke endre created_at'
));

select pg_temp.t(throws_ok(
  $$ delete from public.pant_entries where id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'D kan ikke slette permanent'
));

select pg_temp.t(throws_ok(
  $$ insert into public.pant_entries (group_id, amount_ore)
     values ('11111111-1111-4111-8111-111111111111', 0) $$,
  '23514', null, 'Beløp på 0 avvises (CHECK)'
));

select pg_temp.t(lives_ok(
  $$ update public.pant_entries set amount_ore = 12345, note = 'rettet av D'
     where id = '10000000-0000-4000-8000-000000000001' $$,
  'D kan rette beløp og notat'
));

select pg_temp.t(lives_ok(
  $$ update public.expenses set deleted_at = now()
     where id = '20000000-0000-4000-8000-000000000001' $$,
  'D kan slette en utgift mykt'
));

select pg_temp.t(is(
  (select array_agg(description order by description)
   from public.expenses where deleted_at is not null),
  array['u1', 'u2'],
  'D ser slettede utgifter i kasse 1 (for «Angre»)'
));

-- D prøver å endre en rad i kasse 2. RLS skjuler raden.
update public.pant_entries
set note = 'endret av D'
where id = '10000000-0000-4000-8000-000000000003';

-- Injeksjonsforsøk og HTML i notatet lagres som vanlig tekst
select pg_temp.t(lives_ok(
  $$ insert into public.pant_entries (group_id, amount_ore, note) values
       ('11111111-1111-4111-8111-111111111111', 100, $txt$'); drop table public.pant_entries; --$txt$),
       ('11111111-1111-4111-8111-111111111111', 100, '<img src=x onerror=alert(1)>') $$,
  'D lagrer notater med SQL og HTML'
));

select pg_temp.t(is(
  (select array_agg(note order by note) from public.pant_entries
   where note like '%drop table%' or note like '<img%'),
  array[$txt$'); drop table public.pant_entries; --$txt$, '<img src=x onerror=alert(1)>'],
  'Notatene er lagret som tekst, ikke kjørt'
));


-- ---------------------------------------------------------------------
-- 7. Etter D sine endringer
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

select pg_temp.t(is(
  (select array_agg(description order by description) from public.expenses),
  array['Eieren registrerer'],
  'C ser ikke utgiften D slettet'
));

select pg_temp.t(is(
  (select amount_ore from public.pant_entries where id = '10000000-0000-4000-8000-000000000001'),
  12345,
  'C ser beløpet D rettet'
));

reset role;

select pg_temp.t(is(
  (select note from public.pant_entries where id = '10000000-0000-4000-8000-000000000003'),
  'p3',
  'D fikk ikke endret en rad i kasse 2'
));

select pg_temp.t(is(
  (select group_id::text from public.pant_entries where note = 'fra D'),
  '11111111-1111-4111-8111-111111111111',
  'Pantelappen D registrerte, ligger i kasse 1'
));

select pg_temp.t(ok(
  to_regclass('public.pant_entries') is not null
  and to_regclass('public.expenses') is not null
  and to_regclass('public.groups') is not null
  and to_regclass('public.group_members') is not null,
  'Alle tabellene finnes fortsatt'
));


-- ---------------------------------------------------------------------
-- Resultat
-- ---------------------------------------------------------------------
select x.linje
from (
  select
    0 as nr,
    case
      when (select count(*) from pg_temp._tap where linje like 'not ok%') = 0
       and (select count(*) from pg_temp._tap where linje like 'ok %') = 46
      then '# ✅ Alle 46 testene bestod'
      else format(
        '# ❌ %s av 46 tester bestod',
        (select count(*) from pg_temp._tap where linje like 'ok %')
      )
    end as linje
  union all
  select t.nr, t.linje from pg_temp._tap as t
  union all
  select 100000, f.linje from finish() as f(linje)
) as x
order by x.nr;

rollback;
