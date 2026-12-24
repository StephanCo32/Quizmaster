begin;

create extension if not exists pgtap with schema extensions;
create temporary table tap_results (result text) on commit drop;
insert into tap_results select plan(4);

insert into auth.users (id, email) values ('11111111-acac-4111-8111-111111111111', 'pictures-host@example.com');
insert into public.content_admin_roles (user_id) values ('11111111-acac-4111-8111-111111111111');
insert into public.picture_caption_templates (id, created_by_user_id, name, picture_url, official_caption) values ('33333333-acac-4333-8333-333333333333', '11111111-acac-4111-8111-111111111111', 'In use', 'https://example.com/picture.jpg', 'Official');
select public.create_party('11111111-acac-4111-8111-111111111111', gen_random_uuid(), 0);
create temporary table party on commit drop as select id, code, current_game_session_id as session_id from public.parties where host_id='11111111-acac-4111-8111-111111111111';
create temporary view revision as select revision as value from public.game_sessions where id=(select session_id from party);
select public.open_party_lobby('11111111-acac-4111-8111-111111111111', (select id from party), gen_random_uuid(), 0);
select public.join_party('22222222-acac-4222-8222-222222222222', (select code from party), 'Ada', gen_random_uuid(), 0);
select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 0) from public.party_members where party_id=(select id from party);
select public.add_picture_caption_round('11111111-acac-4111-8111-111111111111', (select id from party), '33333333-acac-4333-8333-333333333333', gen_random_uuid(), (select value from revision), 120, 90, 75);
select public.start_picture_caption_session('11111111-acac-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision));
delete from public.picture_caption_templates where id='33333333-acac-4333-8333-333333333333';
insert into tap_results select ok(exists(select 1 from public.picture_urls_in_use() as used where used='https://example.com/picture.jpg'), 'a running round keeps the picture of a deleted template');
update public.game_sessions set state='finished' where id=(select session_id from party);
insert into tap_results select ok(not exists(select 1 from public.picture_urls_in_use() as used where used='https://example.com/picture.jpg'), 'a finished game releases it');
insert into public.picture_caption_templates (created_by_user_id, name, picture_url, official_caption) values ('11111111-acac-4111-8111-111111111111', 'Library', 'https://example.com/library.jpg', 'Official');
insert into tap_results select ok(exists(select 1 from public.picture_urls_in_use() as used where used='https://example.com/library.jpg'), 'library pictures are in use');
insert into tap_results select ok(not has_function_privilege('authenticated', 'public.picture_urls_in_use()', 'execute'), 'only the server may ask');
insert into tap_results select * from finish();
select result from tap_results;
rollback;
