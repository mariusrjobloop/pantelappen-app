-- =====================================================================
-- pgTAP: kasser, medlemmer og RPC-er (migrering del A)
--
-- Kjør hele filen i SQL Editor etter 2026-11-30_1_kasser.sql.
-- Krever utvidelsen pgtap (Database → Extensions).
--
-- Alt skjer i én transaksjon som avsluttes med ROLLBACK, så testbrukerne
-- og testkassene forsvinner igjen. Ingen ekte data endres.
--
-- Resultat: første linje sier om alle testene bestod. Under står én linje
-- per test («ok …» eller «not ok …» med forklaring).
--
-- Rollebesetning:
--   A  eier av kasse 1        B  eier av kasse 2
--   C  leser i kasse 1        D  redigerer i kasse 1
--   E  utenforstående (ikke med i noen kasse)
--   anon  ikke innlogget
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
-- NULL = rollen «authenticated», men uten bruker-id.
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

select pg_temp.t(plan(63));

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@pgtap.invalid', '{"full_name": "Anna Eier"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@pgtap.invalid', '{"full_name": "Bjørn Eier"}'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@pgtap.invalid', '{"full_name": "Cecilie Leser"}'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@pgtap.invalid', '{"name": "David Redigerer"}'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@pgtap.invalid', '{}');


-- ---------------------------------------------------------------------
-- 1. Katalogsjekker (regler som gjelder alle funksjoner og tabeller)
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
  (select array_agg(p.oid::regprocedure::text order by 1)
   from pg_catalog.pg_proc as p
   join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private')
     and p.prosecdef
     and not coalesce('search_path=""' = any (p.proconfig), false)
     and not exists (select 1 from pg_catalog.pg_depend as d
                     where d.objid = p.oid and d.deptype = 'e')),
  null::text[],
  'Alle SECURITY DEFINER-funksjoner har search_path = '''''
));

select pg_temp.t(is(
  (select array_agg(p.oid::regprocedure::text order by 1)
   from pg_catalog.pg_proc as p
   join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private')
     and p.prosrc ~* '\mexecute\M'
     and not exists (select 1 from pg_catalog.pg_depend as d
                     where d.objid = p.oid and d.deptype = 'e')),
  null::text[],
  'Ingen funksjon i public/private bruker EXECUTE (dynamisk SQL)'
));

select pg_temp.t(is(
  (select array_agg(p.oid::regprocedure::text order by 1)
   from pg_catalog.pg_proc as p
   join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
   where n.nspname = 'private'
     and has_function_privilege('anon', p.oid, 'execute')),
  null::text[],
  'anon kan ikke kjøre noen funksjon i private'
));

select pg_temp.t(ok(
  not has_schema_privilege('anon', 'private', 'usage'),
  'anon har ikke tilgang til schema private'
));

select pg_temp.t(ok(
  not has_function_privilege('authenticated', 'private.generate_invite_code()', 'execute'),
  'Innloggede kan ikke lage koder selv (generate_invite_code)'
));

select pg_temp.t(is(
  (select array_agg(p.proname::text order by 1)
   from pg_catalog.pg_proc as p
   join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('create_group', 'join_group', 'get_group_members',
                       'set_member_role', 'remove_member',
                       'regenerate_invite_code', 'rename_group')
     and has_function_privilege('anon', p.oid, 'execute')),
  null::text[],
  'anon kan ikke kjøre noen av kasse-RPC-ene'
));

select pg_temp.t(ok(
  not has_table_privilege('anon', 'public.groups', 'select, insert, update, delete, truncate')
  and not has_table_privilege('anon', 'public.group_members', 'select, insert, update, delete, truncate'),
  'anon har ingen rettigheter på groups og group_members'
));

select pg_temp.t(ok(
  has_table_privilege('authenticated', 'public.groups', 'select')
  and has_table_privilege('authenticated', 'public.group_members', 'select')
  and not has_table_privilege('authenticated', 'public.groups', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'public.group_members', 'insert, update, delete, truncate'),
  'Innloggede kan bare lese groups og group_members'
));

select pg_temp.t(ok(
  not exists (
    select 1
    from pg_catalog.pg_proc as p, unnest(p.proargnames) as arg
    where p.oid = 'public.get_group_members(uuid)'::regprocedure
      and arg ilike '%mail%'
  ),
  'get_group_members har ingen e-postkolonne'
));


-- ---------------------------------------------------------------------
-- 2. Ikke innlogget
-- ---------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claim.sub', '', true),
       set_config('request.jwt.claims', '{"role": "anon"}', true);

select pg_temp.t(throws_ok(
  $$ select public.create_group('Anon-kasse') $$,
  '42501', null, 'anon kan ikke opprette kasse'
));

select pg_temp.t(throws_ok(
  $$ select public.join_group('ABCDEFGH') $$,
  '42501', null, 'anon kan ikke bli med i kasse'
));

select pg_temp.t(throws_ok(
  $$ select * from public.groups $$,
  '42501', null, 'anon kan ikke lese groups'
));

select pg_temp.t(throws_ok(
  $$ select private.is_group_member(gen_random_uuid()) $$,
  '42501', null, 'anon kan ikke kalle private.is_group_member'
));

-- Rollen er «authenticated», men uten bruker-id (sub)
reset role;
set local role authenticated;
select pg_temp.logg_inn(null);

select pg_temp.t(throws_ok(
  $$ select public.create_group('Uten bruker') $$,
  '42501', null, 'create_group krever en innlogget bruker (auth.uid())'
));


-- ---------------------------------------------------------------------
-- 3. Opprette kasse
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select pg_temp.t(lives_ok(
  $$ select set_config('test.g1', public.create_group('  Kasse 1  ')::text, true) $$,
  'A oppretter kasse 1'
));

select pg_temp.t(throws_ok(
  $$ select public.create_group('   ') $$,
  '23514', null, 'Tomt navn avvises'
));

select pg_temp.t(throws_ok(
  $$ select public.create_group(repeat('x', 61)) $$,
  '23514', null, 'Navn over 60 tegn avvises'
));

select pg_temp.logg_inn('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select set_config('test.g2', public.create_group('Kasse 2')::text, true);

reset role;

select pg_temp.t(is(
  (select m.role::text from public.group_members as m
   where m.group_id = current_setting('test.g1')::uuid
     and m.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'owner',
  'A er eier av kasse 1'
));

select pg_temp.t(is(
  (select g.name from public.groups as g where g.id = current_setting('test.g1')::uuid),
  'Kasse 1',
  'Navnet lagres uten mellomrom foran og bak'
));

select pg_temp.t(matches(
  (select g.invite_code from public.groups as g where g.id = current_setting('test.g1')::uuid),
  '^[A-HJ-NP-Z2-9]{8}$',
  'Invitasjonskoden har 8 tegn uten 0, O, 1 og I'
));

select set_config(
  'test.kode1',
  (select g.invite_code from public.groups as g where g.id = current_setting('test.g1')::uuid),
  true
);


-- ---------------------------------------------------------------------
-- 4. Bli med (join_group)
-- ---------------------------------------------------------------------
set local role authenticated;
select pg_temp.logg_inn('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

select pg_temp.t(throws_ok(
  $$ select public.join_group('AAAAAAAA') $$,
  'P0002', null, 'Feil kode gir feil'
));

select pg_temp.t(throws_ok(
  $$ select public.join_group(''' or ''1''=''1') $$,
  'P0002', null, 'Injeksjon i koden finner ingen kasse'
));

select pg_temp.t(is(
  public.join_group(current_setting('test.kode1')),
  current_setting('test.g1')::uuid,
  'C blir med i kasse 1 med koden'
));

select pg_temp.t(is(
  (select m.role::text from public.group_members as m
   where m.group_id = current_setting('test.g1')::uuid),
  'viewer',
  'C blir leser'
));

select public.join_group(current_setting('test.kode1'));

select pg_temp.t(is(
  (select count(*)::int from public.group_members as m
   where m.group_id = current_setting('test.g1')::uuid),
  1,
  'Å bli med to ganger gir ikke to rader'
));

select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select public.join_group(current_setting('test.kode1'));

select pg_temp.t(is(
  (select m.role::text from public.group_members as m
   where m.group_id = current_setting('test.g1')::uuid),
  'owner',
  'Eieren er fortsatt eier etter å ha brukt sin egen kode'
));

select pg_temp.logg_inn('dddddddd-dddd-4ddd-8ddd-dddddddddddd');
select public.join_group(current_setting('test.kode1'));


-- ---------------------------------------------------------------------
-- 5. Hver ser bare sine egne kasser
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select pg_temp.t(is(
  (select array_agg(g.id) from public.groups as g),
  array[current_setting('test.g1')::uuid],
  'A ser bare kasse 1'
));

select pg_temp.t(is(
  (select count(*)::int from public.group_members as m
   where m.user_id <> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0,
  'A ser bare sine egne medlemskap i group_members'
));

select pg_temp.logg_inn('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

select pg_temp.t(is(
  (select array_agg(g.id) from public.groups as g),
  array[current_setting('test.g2')::uuid],
  'B ser bare kasse 2'
));

select pg_temp.logg_inn('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

select pg_temp.t(is(
  (select count(*)::int from public.groups),
  0,
  'E (ikke med noe sted) ser ingen kasser'
));


-- ---------------------------------------------------------------------
-- 6. Direkte skriving i tabellene avvises, også for eieren
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select pg_temp.t(throws_ok(
  $$ insert into public.groups (name) values ('Direkte') $$,
  '42501', null, 'Kan ikke opprette kasse direkte i tabellen'
));

select pg_temp.t(throws_ok(
  $$ update public.groups set invite_code = 'AAAAAAAA' $$,
  '42501', null, 'Kan ikke endre kasse direkte i tabellen'
));

select pg_temp.t(throws_ok(
  format(
    $$ insert into public.group_members (group_id, user_id, role) values (%L, %L, 'owner') $$,
    current_setting('test.g2'), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ),
  '42501', null, 'Kan ikke melde seg inn i en annen kasse direkte i tabellen'
));

select pg_temp.t(throws_ok(
  $$ update public.group_members set role = 'owner' $$,
  '42501', null, 'Kan ikke endre roller direkte i tabellen'
));

select pg_temp.t(throws_ok(
  $$ delete from public.group_members $$,
  '42501', null, 'Kan ikke slette medlemmer direkte i tabellen'
));


-- ---------------------------------------------------------------------
-- 7. Endre roller (set_member_role)
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

select pg_temp.t(throws_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'editor') $$,
  '42501', null, 'Leser kan ikke endre roller'
));

select pg_temp.logg_inn('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

select pg_temp.t(throws_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'editor') $$,
  '42501', null, 'Eier av en annen kasse kan ikke endre roller i kasse 1'
));

select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select pg_temp.t(lives_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'editor') $$,
  'Eieren gjør D til redigerer'
));

select pg_temp.t(throws_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'viewer') $$,
  'P0001', 'Kassen må ha minst én eier', 'Den siste eieren kan ikke degraderes'
));

select pg_temp.t(throws_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'admin') $$,
  '22P02', null, 'Ukjent rolle avvises'
));

select pg_temp.t(throws_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'editor') $$,
  'P0002', null, 'Kan ikke gi rolle til en som ikke er med'
));

select pg_temp.t(lives_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'owner') $$,
  'Eieren gjør D til eier'
));

select pg_temp.t(lives_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'editor') $$,
  'Når det er to eiere, kan den ene degraderes'
));

select pg_temp.logg_inn('dddddddd-dddd-4ddd-8ddd-dddddddddddd');

select pg_temp.t(is(
  (select m.role::text from public.group_members as m
   where m.group_id = current_setting('test.g1')::uuid),
  'editor',
  'D er redigerer'
));

select pg_temp.t(throws_ok(
  $$ select public.set_member_role(current_setting('test.g1')::uuid,
       'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'owner') $$,
  '42501', null, 'Redigerer kan ikke gjøre seg selv til eier'
));


-- ---------------------------------------------------------------------
-- 8. Medlemsliste (get_group_members)
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

select pg_temp.t(throws_ok(
  $$ select * from public.get_group_members(current_setting('test.g1')::uuid) $$,
  '42501', null, 'Kan ikke se medlemmene i en kasse du ikke er med i'
));

select pg_temp.logg_inn('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

select pg_temp.t(is(
  (select count(*)::int from public.get_group_members(current_setting('test.g1')::uuid)),
  3,
  'Leser ser alle tre medlemmene i kassen'
));

select pg_temp.t(is(
  (select array_agg(x.display_name order by x.display_name)
   from public.get_group_members(current_setting('test.g1')::uuid) as x),
  array['Anna Eier', 'Cecilie Leser', 'David Redigerer'],
  'Medlemslisten viser navn (full_name eller name)'
));


-- ---------------------------------------------------------------------
-- 9. Fjerne medlem (remove_member)
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('dddddddd-dddd-4ddd-8ddd-dddddddddddd');

select pg_temp.t(throws_ok(
  $$ select public.remove_member(current_setting('test.g1')::uuid,
       'cccccccc-cccc-4ccc-8ccc-cccccccccccc') $$,
  '42501', null, 'Redigerer kan ikke fjerne medlemmer'
));

select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select pg_temp.t(throws_ok(
  $$ select public.remove_member(current_setting('test.g1')::uuid,
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  'P0001', 'Kassen må ha minst én eier', 'Den siste eieren kan ikke fjernes'
));

select pg_temp.t(lives_ok(
  $$ select public.remove_member(current_setting('test.g1')::uuid,
       'cccccccc-cccc-4ccc-8ccc-cccccccccccc') $$,
  'Eieren fjerner C'
));

select pg_temp.logg_inn('cccccccc-cccc-4ccc-8ccc-cccccccccccc');

select pg_temp.t(is(
  (select count(*)::int from public.groups),
  0,
  'C ser ikke kassen etter å ha blitt fjernet'
));


-- ---------------------------------------------------------------------
-- 10. Ny invitasjonskode (regenerate_invite_code)
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('dddddddd-dddd-4ddd-8ddd-dddddddddddd');

select pg_temp.t(throws_ok(
  $$ select public.regenerate_invite_code(current_setting('test.g1')::uuid) $$,
  '42501', null, 'Redigerer kan ikke lage ny kode'
));

select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select set_config(
  'test.kode1_ny',
  public.regenerate_invite_code(current_setting('test.g1')::uuid),
  true
);

select pg_temp.t(ok(
  current_setting('test.kode1_ny') <> current_setting('test.kode1')
  and current_setting('test.kode1_ny') ~ '^[A-HJ-NP-Z2-9]{8}$',
  'Eieren får en ny, gyldig kode'
));

select pg_temp.logg_inn('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

select pg_temp.t(throws_ok(
  format($$ select public.join_group(%L) $$, current_setting('test.kode1')),
  'P0002', null, 'Den gamle koden virker ikke lenger'
));

select pg_temp.t(is(
  public.join_group(current_setting('test.kode1_ny')),
  current_setting('test.g1')::uuid,
  'Den nye koden virker'
));


-- ---------------------------------------------------------------------
-- 11. Endre navn (rename_group)
-- ---------------------------------------------------------------------
select pg_temp.logg_inn('dddddddd-dddd-4ddd-8ddd-dddddddddddd');

select pg_temp.t(throws_ok(
  $$ select public.rename_group(current_setting('test.g1')::uuid, 'Hacket') $$,
  '42501', null, 'Redigerer kan ikke endre navnet'
));

select pg_temp.logg_inn('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select public.rename_group(current_setting('test.g1')::uuid, ' 7B 2026 ');

select pg_temp.t(is(
  (select g.name from public.groups as g where g.id = current_setting('test.g1')::uuid),
  '7B 2026',
  'Eieren endrer navnet'
));

select pg_temp.t(throws_ok(
  $$ select public.rename_group(current_setting('test.g1')::uuid, '') $$,
  '23514', null, 'Tomt navn avvises ved navnebytte'
));


-- ---------------------------------------------------------------------
-- 12. SQL-injeksjon og HTML lagres som vanlig tekst
-- ---------------------------------------------------------------------
select set_config(
  'test.g3',
  public.create_group('''); drop table public.pant_entries; --')::text,
  true
);
select set_config(
  'test.g4',
  public.create_group('<img src=x onerror=alert(1)>')::text,
  true
);

select pg_temp.t(is(
  (select g.name from public.groups as g where g.id = current_setting('test.g3')::uuid),
  $txt$'); drop table public.pant_entries; --$txt$,
  'Injeksjon i kassenavnet lagres som tekst'
));

select pg_temp.t(is(
  (select g.name from public.groups as g where g.id = current_setting('test.g4')::uuid),
  '<img src=x onerror=alert(1)>',
  'HTML i kassenavnet lagres som tekst (React viser det som tekst)'
));

reset role;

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
       and (select count(*) from pg_temp._tap where linje like 'ok %') = 63
      then '# ✅ Alle 63 testene bestod'
      else format(
        '# ❌ %s av 63 tester bestod',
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
