begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(2);

select ok(not has_table_privilege('anon', 'public.wall_games', 'select'), 'a game is read through the server only');
select ok(not has_table_privilege('authenticated', 'public.wall_games', 'update'), 'and changed through it only');

select * from finish();
rollback;
