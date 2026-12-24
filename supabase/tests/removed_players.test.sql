begin;

create extension if not exists pgtap with schema extensions;
create temporary table tap_results (result text) on commit drop;
insert into tap_results select plan(8);

insert into auth.users (id, email) values ('11111111-9999-4111-8111-111111111111', 'remove-host@example.com');
insert into public.content_admin_roles (user_id) values ('11111111-9999-4111-8111-111111111111');
insert into public.picture_caption_templates (id, created_by_user_id, name, picture_url, official_caption) values ('33333333-9999-4333-8333-333333333333', '11111111-9999-4111-8111-111111111111', 'Remove', 'https://example.com/picture.jpg', 'Official');
select public.create_party('11111111-9999-4111-8111-111111111111', gen_random_uuid(), 0);
create temporary table party on commit drop as select id, code, current_game_session_id as session_id from public.parties where host_id='11111111-9999-4111-8111-111111111111';
create temporary view revision as select revision as value from public.game_sessions where id=(select session_id from party);
select public.open_party_lobby('11111111-9999-4111-8111-111111111111', (select id from party), gen_random_uuid(), 0);
select public.join_party('22222222-9999-4222-8222-222222222222', (select code from party), 'Ada', gen_random_uuid(), 0);
select public.join_party('33333333-9999-4333-8333-333333333334', (select code from party), 'Bea', gen_random_uuid(), 0);
select public.join_party('44444444-9999-4444-8444-444444444444', (select code from party), 'Cid', gen_random_uuid(), 0);
select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 0) from public.party_members where party_id=(select id from party);
select public.add_picture_caption_round('11111111-9999-4111-8111-111111111111', (select id from party), '33333333-9999-4333-8333-333333333333', gen_random_uuid(), (select value from revision), 120, 90, 75);
select public.start_picture_caption_session('11111111-9999-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision));
create temporary view round as select * from public.picture_caption_rounds where game_session_id=(select session_id from party) and state='active';

select public.submit_picture_caption('22222222-9999-4222-8222-222222222222', (select code from party), gen_random_uuid(), (select id from round), 'One');
select public.submit_picture_caption('33333333-9999-4333-8333-333333333334', (select code from party), gen_random_uuid(), (select id from round), 'Two');
select public.set_party_member_access('11111111-9999-4111-8111-111111111111', (select id from party), (select id from public.party_members where nickname='Cid' and party_id=(select id from party)), gen_random_uuid(), (select value from revision), 'removed');
insert into tap_results select is((select count(*)::integer from public.picture_caption_round_members where round_id=(select id from round)), 2, 'a removed Player is no longer waited for');
insert into tap_results select ok((select captioning_deadline <= now() + interval '5 seconds' from round), 'and the countdown is cut short');

select public.set_party_member_access('11111111-9999-4111-8111-111111111111', (select id from party), (select id from public.party_members where nickname='Cid' and party_id=(select id from party)), gen_random_uuid(), (select value from revision), 'joined');
insert into tap_results select is((select count(*)::integer from public.picture_caption_round_members where round_id=(select id from round)), 3, 'a restored Player is expected again');
select public.set_party_member_access('11111111-9999-4111-8111-111111111111', (select id from party), (select id from public.party_members where nickname='Cid' and party_id=(select id from party)), gen_random_uuid(), (select value from revision), 'removed');
select public.close_picture_captioning('11111111-9999-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision), true);
create temporary view turn as select member.nickname, member.id as member_id from public.picture_caption_turn_order o join public.party_members member on member.id=o.party_member_id where o.round_id=(select id from round) and o.position=(select turn_index from round);
create temporary table first_turn on commit drop as select * from turn;
select public.set_party_member_access('11111111-9999-4111-8111-111111111111', (select id from party), (select member_id from first_turn), gen_random_uuid(), (select value from revision), 'removed');
insert into tap_results select isnt((select nickname from turn), (select nickname from first_turn), 'the turn of a removed Player passes on');
insert into tap_results select is((select phase from round), 'voting', 'the others keep voting');

select public.set_party_member_access('11111111-9999-4111-8111-111111111111', (select id from party), (select member_id from turn), gen_random_uuid(), (select value from revision), 'removed');
insert into tap_results select is((select phase from round), 'revealing', 'removing the last voter starts the Reveal');

insert into tap_results select is((select count(*)::integer from public.host_party_lobby_projection('11111111-9999-4111-8111-111111111111', (select id from party)) where access_status='removed'), 3, 'the Host still sees who was removed, so that they can come back');
insert into tap_results select is((select count(*)::integer from public.player_party_lobby_projection('22222222-9999-4222-8222-222222222222', (select code from party)) where access_status='removed'), 0, 'Players do not');
insert into tap_results select * from finish();
select result from tap_results;
rollback;
