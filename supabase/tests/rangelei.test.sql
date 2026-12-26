begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000ab01', 'rangelei@example.com');

select lives_ok(
    $$ insert into public.rank_lists (host_id, title, entries)
       values ('00000000-0000-4000-8000-00000000ab01', 'Berge',
           '[{"id":"e1","name":"A","value":3},{"id":"e2","name":"B","value":2},{"id":"e3","name":"C","value":1}]') $$,
    'a list with three entries is fine');
select throws_ok(
    $$ insert into public.rank_lists (host_id, title, entries)
       values ('00000000-0000-4000-8000-00000000ab01', 'Kurz', '[{"id":"e1","name":"A","value":3}]') $$,
    '23514', null, 'a shorter one is not');
select ok(not has_table_privilege('anon', 'public.rank_lists', 'select'), 'nobody else reads the values');
select ok(not has_table_privilege('authenticated', 'public.rank_games', 'select'), 'nor the running game');

select * from finish();
rollback;
