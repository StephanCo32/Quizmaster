begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(3);

select ok(not has_table_privilege('anon', 'public.greetings', 'select'), 'nobody outside learns the names');
select ok(not has_table_privilege('anon', 'public.greeting_photos', 'select'), 'nor sees the photographs');
select ok(not has_table_privilege('authenticated', 'public.greeting_photos', 'select'), 'signed in or not');

select * from finish();
rollback;
