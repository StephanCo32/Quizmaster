begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000aa01', 'hammer@example.com');
insert into public.hammer_items (host_id, title, picture, value)
values ('00000000-0000-4000-8000-00000000aa01', 'Vase', 'https://example.invalid/vase.jpg', 40);
insert into public.hammer_games (host_id, title, state)
values ('00000000-0000-4000-8000-00000000aa01', 'Abend',
    '{"lot":{"picture":"https://example.invalid/lot.jpg"},"sold":[{"picture":"https://example.invalid/sold.jpg"}]}');

select set_has(
    $$ select * from public.picture_urls_in_use() $$,
    $$ values ('https://example.invalid/vase.jpg'), ('https://example.invalid/lot.jpg'), ('https://example.invalid/sold.jpg') $$,
    'pictures of items and of a running game are not cleaned up');
select throws_ok(
    $$ insert into public.hammer_items (host_id, title, value, stars)
       values ('00000000-0000-4000-8000-00000000aa01', 'Schief', 1, 3.3) $$,
    '23514', null, 'stars come in halves');
select lives_ok(
    $$ insert into public.hammer_items (host_id, title, value, stars)
       values ('00000000-0000-4000-8000-00000000aa01', 'Gut', 1, 3.5) $$, 'a half star is fine');
select ok(not has_table_privilege('anon', 'public.hammer_items', 'select'), 'nobody else reads the worth');
select ok(not has_table_privilege('authenticated', 'public.hammer_games', 'select'), 'nor the running game');

select * from finish();
rollback;
